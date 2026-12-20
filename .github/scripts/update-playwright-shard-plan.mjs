#!/usr/bin/env node
/**
 * Refresh tests/visual/shard-plan.json from green Playwright timing artifacts.
 *
 * Owner-run, never automatic: the resulting weights file is reviewed like
 * code. Reads one or more timings.json files (the compact artifact written by
 * summarize-playwright-timings.mjs), keeps one duration per spec and project,
 * and takes the median across artifacts. Rows with any failed test are skipped
 * so a failed run cannot supply a weight, and failed retry attempts are already
 * excluded by the summarizer.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function mergeTimings(files) {
  const samples = new Map();
  for (const path of files) {
    if (!existsSync(path)) continue;
    let payload;
    try {
      payload = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      continue;
    }
    const perRow = new Map();
    for (const row of payload.rows || []) {
      if (!row.file) continue;
      if (Number(row.failed) > 0) continue;
      const duration = Number(row.duration_ms);
      if (!Number.isFinite(duration) || duration <= 0) continue;
      const key = `${basename(row.file)}\u0000${row.project || 'default'}`;
      perRow.set(key, (perRow.get(key) || 0) + duration);
    }
    for (const [key, duration] of perRow) {
      if (!samples.has(key)) samples.set(key, []);
      samples.get(key).push(duration);
    }
  }
  const grouped = new Map();
  for (const key of [...samples.keys()].sort()) {
    const [file, project] = key.split('\u0000');
    if (!grouped.has(file)) grouped.set(file, {});
    grouped.get(file)[project] = Math.max(
      1,
      Math.round(median(samples.get(key))),
    );
  }
  const weights = {};
  for (const file of [...grouped.keys()].sort()) {
    const projects = grouped.get(file);
    weights[file] = Object.fromEntries(
      Object.keys(projects)
        .sort()
        .map((project) => [project, projects[project]]),
    );
  }
  return weights;
}

function main() {
  const args = process.argv.slice(2);
  const files = [];
  let source = '';
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--source') source = args[++index] || '';
    else if (args[index].startsWith('--')) {
      console.error(`unknown argument: ${args[index]}`);
      process.exit(2);
    } else files.push(args[index]);
  }
  if (!files.length) {
    console.error(
      'usage: update-playwright-shard-plan.mjs [--source <label>] <timings.json> [...]',
    );
    process.exit(2);
  }
  const weights = mergeTimings(files);
  if (!Object.keys(weights).length) {
    console.error(
      'no passing timing rows were found; the plan was not changed',
    );
    process.exit(1);
  }
  const plan = {
    version: 2,
    shards: 6,
    workers: 2,
    generated_from: source
      ? [source]
      : files.map((file) => file.split(/[\\/]/).pop()),
    note: 'Weights are per-project pass durations measured in an all-green Visual QA run (desktop, mobile-390 and mobile-412 as each spec ran). The planner simulates the two-worker makespan from them. Refresh with .github/scripts/update-playwright-shard-plan.mjs from the compact run timings artifacts.',
    weights_ms: weights,
  };
  writeFileSync(
    'tests/visual/shard-plan.json',
    JSON.stringify(plan, null, 2) + '\n',
  );
  console.log(
    `Updated tests/visual/shard-plan.json with ${Object.keys(weights).length} weight(s).`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
