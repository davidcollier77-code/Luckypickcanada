#!/usr/bin/env node
/**
 * Plan one Playwright shard from committed per-project duration weights.
 *
 * Every spec file is assigned to exactly one shard, so a file's ordered tests
 * stay together and every committed baseline is still compared. The planner
 * always discovers the spec files itself; the plan file only supplies weights.
 * A missing, invalid or stale plan degrades to equal weights, never to a
 * dropped spec. Any discovery failure exits non-zero, which fails the job
 * rather than silently shrinking coverage. The shard is passed to Playwright
 * as an anchored regular expression: Playwright treats positional arguments as
 * regex filters, so a bare filename could also match a longer sibling spec.
 *
 * Each spec contributes one task per project (desktop, mobile-390, mobile-412)
 * and the planner estimates the wall-clock time of those tasks on the proven
 * two-worker CI runner with a longest-processing-time simulation. It chooses
 * the shard that keeps that two-worker critical path smallest, instead of
 * balancing only the summed worker time. A scene that is short on desktop but
 * long on a phone project therefore no longer hides behind an average.
 *
 * ``--select`` narrows the planner to the spec files a change was proven to
 * affect. A selected name that is not discovered is refused, exactly like an
 * unknown ``--exclude``, so a typo or a rename can never shrink the run. A
 * shard that receives no selected file reports ``spec_count=0`` and an empty
 * filter, which the workflow uses to skip its install, build and browser run
 * instead of launching an empty shard.
 */
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SPEC_DIRECTORY = 'tests/visual';
export const PLAN_PATH = 'tests/visual/shard-plan.json';
export const SPEC_SUFFIX = '.spec.ts';
export const DEFAULT_SHARDS = 6;
export const DEFAULT_WORKERS = 2;

export function discoverSpecFiles(directory = SPEC_DIRECTORY) {
  const found = [];
  const walk = (current, prefix) => {
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch (error) {
      throw new Error(
        `cannot read spec directory ${current}: ${error.message}`,
      );
    }
    for (const entry of entries) {
      if (entry.name === '__screenshots__' || entry.name === 'node_modules')
        continue;
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(join(current, entry.name), relative);
      } else if (entry.isFile() && entry.name.endsWith(SPEC_SUFFIX)) {
        found.push(relative);
      }
    }
  };
  walk(directory, '');
  return found.sort();
}

function normalizeWeightEntry(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? { default: value } : null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const projects = {};
  for (const key of Object.keys(value).sort()) {
    const numeric = Number(value[key]);
    if (Number.isFinite(numeric) && numeric > 0) projects[key] = numeric;
  }
  return Object.keys(projects).length ? projects : null;
}

export function loadShardPlan(path = PLAN_PATH) {
  if (!existsSync(path))
    return { weights: {}, problem: `no shard plan at ${path}` };
  let payload;
  try {
    payload = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return {
      weights: {},
      problem: `shard plan is not valid JSON: ${error.message}`,
    };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { weights: {}, problem: 'shard plan must be a JSON object' };
  }
  const raw = payload.weights_ms;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { weights: {}, problem: 'shard plan has no weights_ms object' };
  }
  const cleaned = {};
  for (const [file, value] of Object.entries(raw)) {
    const entry = normalizeWeightEntry(value);
    if (entry) cleaned[file] = entry;
  }
  return { weights: cleaned, problem: null };
}

/** Longest-processing-time greedy assignment. Deterministic for equal input. */
export function buildFileFilter(files) {
  const names = [...new Set(files)]
    .sort()
    .map((file) => file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!names.length)
    throw new Error('no Playwright spec files were supplied for the filter');
  return `(?:^|/)(?:${names.join('|')})$`;
}

/** Per-project task durations for one spec weight entry. */
export function taskDurations(entry) {
  if (typeof entry === 'number') {
    return Number.isFinite(entry) && entry > 0 ? [entry] : [];
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
  return Object.keys(entry)
    .sort()
    .map((key) => Number(entry[key]))
    .filter((value) => Number.isFinite(value) && value > 0);
}

export function totalWeight(entry) {
  return taskDurations(entry).reduce((sum, value) => sum + value, 0);
}

/**
 * Simulate a shard's (file, project) tasks on its worker pool. Tasks run in
 * longest-first order, which is how Playwright schedules a shard's groups.
 */
export function simulateWorkers(tasks, workers = DEFAULT_WORKERS) {
  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error(`invalid worker count: ${workers}`);
  }
  const loads = Array.from({ length: workers }, () => 0);
  const ordered = [...tasks].sort((left, right) => right - left);
  for (const duration of ordered) {
    let target = 0;
    for (let index = 1; index < loads.length; index += 1) {
      if (loads[index] < loads[target]) target = index;
    }
    loads[target] += duration;
  }
  return Math.max(0, ...loads);
}

export function planShards(
  files,
  weights = {},
  shards = DEFAULT_SHARDS,
  options = {},
) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error(
      'no Playwright spec files were discovered; refusing to plan empty shards',
    );
  }
  if (!Number.isInteger(shards) || shards < 1) {
    throw new Error(`invalid shard count: ${shards}`);
  }
  const workers = options.workers ?? DEFAULT_WORKERS;
  if (!Number.isInteger(workers) || workers < 1) {
    throw new Error(`invalid worker count: ${workers}`);
  }
  const known = files
    .map((file) => totalWeight(weights[file]))
    .filter((value) => value > 0);
  const conservative = known.length ? Math.max(...known) : 1;
  const ordered = [...new Set(files)].sort((left, right) => {
    const delta = totalWeight(weights[right]) - totalWeight(weights[left]);
    return delta !== 0 ? delta : left.localeCompare(right);
  });

  const buckets = Array.from({ length: shards }, (_, index) => ({
    index: index + 1,
    files: [],
    tasks: [],
    estimated_ms: 0,
    makespan_ms: 0,
    workers,
  }));
  for (const file of ordered) {
    const durations = taskDurations(weights[file]);
    const tasks = durations.length ? durations : [conservative];
    const weight = tasks.reduce((sum, value) => sum + value, 0);
    let best = null;
    for (const bucket of buckets) {
      const candidateTasks = [...bucket.tasks, ...tasks];
      const makespan = simulateWorkers(candidateTasks, workers);
      const estimated = bucket.estimated_ms + weight;
      if (
        !best ||
        makespan < best.makespan ||
        (makespan === best.makespan && estimated < best.estimated) ||
        (makespan === best.makespan &&
          estimated === best.estimated &&
          bucket.index < best.bucket.index)
      ) {
        best = { bucket, makespan, estimated, tasks: candidateTasks };
      }
    }
    best.bucket.files.push(file);
    best.bucket.tasks = best.tasks;
    best.bucket.estimated_ms = best.estimated;
    best.bucket.makespan_ms = best.makespan;
  }
  for (const bucket of buckets) {
    bucket.files.sort();
    delete bucket.tasks;
  }

  const assigned = buckets.flatMap((bucket) => bucket.files);
  const unique = new Set(assigned);
  const missing = files.filter((file) => !unique.has(file));
  if (
    missing.length ||
    unique.size !== files.length ||
    assigned.length !== files.length
  ) {
    throw new Error(
      `shard plan guard failed: ${missing.length ? `${missing.join(', ')} missing` : 'a spec file was dropped or duplicated'}`,
    );
  }
  return buckets;
}

function parseArguments(argv) {
  const options = {
    shard: 1,
    shards: DEFAULT_SHARDS,
    workers: DEFAULT_WORKERS,
    directory: SPEC_DIRECTORY,
    plan: PLAN_PATH,
    summary: null,
    exclude: [],
    select: [],
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--shard') options.shard = Number(argv[++index]);
    else if (argument === '--shards') options.shards = Number(argv[++index]);
    else if (argument === '--workers') options.workers = Number(argv[++index]);
    else if (argument === '--dir') options.directory = argv[++index];
    else if (argument === '--plan') options.plan = argv[++index];
    else if (argument === '--summary') options.summary = argv[++index];
    else if (argument === '--exclude')
      options.exclude.push(
        ...String(argv[++index])
          .split(',')
          .map((name) => name.trim())
          .filter(Boolean),
      );
    else if (argument === '--select')
      options.select.push(
        ...String(argv[++index])
          .split(/[,\s]+/)
          .map((name) => name.trim())
          .filter(Boolean),
      );
    else throw new Error(`unknown argument: ${argument}`);
  }
  return options;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const discovered = discoverSpecFiles(options.directory);
  // A spec that runs in its own job is excluded here, never dropped: an
  // exclusion that matches nothing is a typo or a rename, so refuse it instead
  // of silently planning a shard without the file.
  const unknown = options.exclude.filter((name) => !discovered.includes(name));
  if (unknown.length) {
    throw new Error(
      `--exclude names files that are not discovered: ${unknown.join(', ')}; refusing to plan`,
    );
  }
  // A selection that names something the planner cannot find is a typo or a
  // stale map, not a reason to run less: refuse it instead of narrowing.
  const selection = [...new Set(options.select)];
  const unknownSelected = selection.filter(
    (name) => !discovered.includes(name),
  );
  if (unknownSelected.length) {
    throw new Error(
      `--select names files that are not discovered: ${unknownSelected.join(', ')}; refusing to plan`,
    );
  }
  const selectedNames = selection.length ? new Set(selection) : null;
  let files = discovered.filter((file) => !options.exclude.includes(file));
  if (selectedNames) {
    files = files.filter((file) => selectedNames.has(file));
  }
  if (!files.length) {
    // Nothing this run owns. Say so and report an empty filter so the job can
    // skip its dependency install, build and browser run explicitly.
    const empty = [
      `Shard ${options.shard}/${options.shards}: 0 selected spec file(s); nothing to run.`,
      '',
      selection.length
        ? `Selection: ${selection.join(', ')}`
        : 'Selection: every discovered spec',
      '',
      '::notice::No Playwright spec file is assigned to this run; its dependencies, build and browser suite are skipped.',
    ];
    console.log(empty.join('\n'));
    if (options.summary)
      appendFileSync(options.summary, empty.join('\n') + '\n');
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, 'filter=\n');
      appendFileSync(process.env.GITHUB_OUTPUT, 'estimated_ms=0\n');
      appendFileSync(process.env.GITHUB_OUTPUT, 'estimated_makespan_ms=0\n');
      appendFileSync(process.env.GITHUB_OUTPUT, 'spec_count=0\n');
    }
    return;
  }
  const { weights, problem } = loadShardPlan(options.plan);
  if (problem)
    console.warn(
      `::warning::Playwright shard planner: ${problem}; using equal weights.`,
    );
  const buckets = planShards(files, weights, options.shards, {
    workers: options.workers,
  });
  const selected = buckets.find((bucket) => bucket.index === options.shard);
  if (!selected) throw new Error(`shard ${options.shard} does not exist`);

  const makespans = buckets.map((bucket) => bucket.makespan_ms);
  const heaviest = Math.max(...makespans);
  const lightest = Math.min(...makespans);
  const spread = heaviest > 0 ? (heaviest - lightest) / heaviest : 0;
  const lines = [
    `Shard ${options.shard}/${options.shards}: ${selected.files.length} spec file(s), approx ${Math.round(selected.estimated_ms)} ms worker time, ${Math.round(selected.makespan_ms)} ms with ${selected.workers} workers`,
    '',
    `Files: ${selected.files.join(', ')}`,
    '',
    `| Shard | Spec files | Worker ms | ${selected.workers}-worker ms |`,
    '| --- | --- | --- | --- |',
    ...buckets.map(
      (bucket) =>
        `| ${bucket.index} | ${bucket.files.length} | ${Math.round(bucket.estimated_ms)} | ${Math.round(bucket.makespan_ms)} |`,
    ),
  ];
  if (spread > 0.2) {
    lines.push(
      '',
      `::warning::Playwright shard estimates are imbalanced by ${Math.round(spread * 100)}%; refresh the timing weights.`,
    );
  }
  console.log(lines.join('\n'));
  if (options.summary) appendFileSync(options.summary, lines.join('\n') + '\n');
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `filter=${selected.files.length ? buildFileFilter(selected.files) : ''}\n`,
    );
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `estimated_ms=${Math.round(selected.estimated_ms)}\n`,
    );
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `estimated_makespan_ms=${Math.round(selected.makespan_ms)}\n`,
    );
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `spec_count=${selected.files.length}\n`,
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
