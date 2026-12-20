#!/usr/bin/env node
/**
 * Select the Playwright specs a change can plausibly affect.
 *
 * Fail-closed:
 *  - any unmapped changed path selects every spec;
 *  - any discovered spec that is not reachable from a rule is reported and
 *    selects every spec (a new spec can never be silently excluded);
 *  - known non-rendering paths (the same paths the classifier proves cannot
 *    render) are ignored only when at least one rendering path remains and
 *    they do not match an explicit impact-map rule (such as app/api/oracle/**);
 *    an all-non-rendering change set still selects every spec;
 *  - the impact map itself is loaded from the current checkout, so its path is
 *    not treated as an unmapped source change; a map-only change set still
 *    selects every spec through the empty-set rule;
 *  - a changed visual spec file selects itself;
 *  - an unrecognised mode selects every spec;
 *  - shadow mode (the library default) reports the affected specs and the job
 *    still runs every spec; subset mode is the decision CI uses;
 *  - full-sweep runs (merge group, dispatch, weekly) always select everything.
 *
 * The selection also decides whether the cinematic Lucky Meter suite is
 * required. Every fail-closed branch selects that spec, so an unknown change
 * always keeps the cinematic job.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { discoverSpecFiles } from './plan-playwright-shards.mjs';

export const DEFAULT_MAP_PATH = 'tests/visual/impact-map.json';
export const DEFAULT_MODE = 'shadow';
const SELECTION_CONFIG_PATHS = new Set([DEFAULT_MAP_PATH]);
// Exact reviewed maintenance, tooling, test and diagnostic scripts. None is
// imported by the application, production build or visual QA browser job;
// Application Verification still runs their unit tests. Mirrored in
// classify-visual-changes.sh and pr_applicability.py (BUILD_EXEMPT_PATHS), and
// regression tests guard their parity. New or renamed scripts fail closed.
export const NON_RENDERING_SCRIPTS = [
  'scripts/act/install-act.sh',
  'scripts/act/run-act.sh',
  'scripts/apply-optimizations.js',
  'scripts/bootstrap-node.sh',
  'scripts/bootstrap-pnpm.sh',
  'scripts/cloudflare/workers-issues-to-github-setup.sh',
  'scripts/inspect-media.py',
  'scripts/optimize-fb.js',
  'scripts/optimize-images.js',
  'scripts/playwright-cli.sh',
  'scripts/prepare-docs-refresh-baseline.js',
  'scripts/rebase-speckit-customizations.sh',
  'scripts/refresh-docs.js',
  'scripts/setup-chromium-libs.sh',
  'scripts/setup-media-tools.sh',
  'scripts/setup-playwright-agent.sh',
  'scripts/test-rebase-speckit-customizations.sh',
  'scripts/test-refresh-docs-e2e.js',
  'scripts/test-refresh-docs.js',
  'scripts/test-support/mock-refresh-https.js',
  'scripts/test-verify-speckit-task.sh',
  'scripts/update-spec-kit-safely.sh',
  'scripts/verify-deployed-lucky-meter-css.mjs',
  'scripts/verify-speckit-task.sh',
  'scripts/verify-startup.sh',
];
const NON_RENDERING_SCRIPT_SET = new Set(NON_RENDERING_SCRIPTS);
// The one spec that runs in its own dedicated job. The regular shards exclude
// it, so the selection decides whether that job is required.
export const CINEMATIC_SPEC = 'lucky-meter-daily-resonance.spec.ts';
export const SELECTION_MODES = ['shadow', 'subset'];

export function cinematicRequired(specs) {
  return Array.isArray(specs) && specs.includes(CINEMATIC_SPEC);
}

export function loadImpactMap(path = DEFAULT_MAP_PATH) {
  if (!existsSync(path))
    return { map: null, problem: `no impact map at ${path}` };
  try {
    const payload = JSON.parse(readFileSync(path, 'utf8'));
    if (
      !payload ||
      typeof payload !== 'object' ||
      !Array.isArray(payload.rules)
    ) {
      return {
        map: null,
        problem: 'impact map must be an object with a rules array',
      };
    }
    return { map: payload, problem: null };
  } catch (error) {
    return {
      map: null,
      problem: `impact map is not valid JSON: ${error.message}`,
    };
  }
}

export function isNonRenderingPath(path) {
  if (typeof path !== 'string' || !path) return false;
  // Root-level maintenance shell scripts only; scripts/** stays visual.
  if (!path.includes('/') && path.endsWith('.sh')) return true;
  // Only the exact reviewed scripts are non-rendering. Every other scripts/**
  // path, including new or renamed scripts, remains fail-closed.
  if (NON_RENDERING_SCRIPT_SET.has(path)) return true;
  if (path.endsWith('.md')) return true;
  if (
    path.startsWith('specs/') ||
    path.startsWith('memory-bank/') ||
    path.startsWith('.docs/')
  )
    return true;
  if (path.startsWith('.agents/skills/')) return true;
  if (
    path === '.specify/feature.json' ||
    path.startsWith('.github/') ||
    path.startsWith('app/api/') ||
    path.startsWith('pages/api/') ||
    path === 'open-next.config.ts'
  ) {
    return true;
  }
  // All unit tests, helpers and fixtures under __tests__/; the application and
  // production build never import this directory and Vitest runs separately.
  if (path.startsWith('__tests__/')) return true;
  // Standalone Playwright configurations are not used by the CI visual job.
  if (
    /^playwright\..*\.config\.ts$/.test(path) ||
    /^playwright-.*\.config\.ts$/.test(path)
  ) {
    return true;
  }
  return false;
}

function globToRegExp(pattern) {
  const escaped = String(pattern)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\u0000/g, '.*');
  return new RegExp(`^${escaped}$`);
}

export function selectSpecs(
  changedPaths,
  map,
  discovered,
  { mode = DEFAULT_MODE, fullSweep = false } = {},
) {
  const all = [...new Set(discovered)].sort();
  const everything = (reason) => ({
    mode: 'all',
    specs: all,
    cinematic_required: cinematicRequired(all),
    reason,
  });
  if (!SELECTION_MODES.includes(mode)) {
    return everything(
      `the selection mode '${mode}' is not recognised; fail-closed`,
    );
  }
  if (fullSweep)
    return everything('a full Playwright sweep is required for this event');
  if (!map) return everything('the impact map is unavailable; fail-closed');
  if (!Array.isArray(changedPaths) || changedPaths.length === 0) {
    return everything('the change set is empty or unreadable; fail-closed');
  }
  const candidatePaths = changedPaths.filter(
    (path) => !SELECTION_CONFIG_PATHS.has(path),
  );
  const renderingPaths = candidatePaths.filter(
    (path) => !isNonRenderingPath(path),
  );
  if (renderingPaths.length === 0) {
    return everything(
      'the change set contains only non-rendering paths; fail-closed',
    );
  }

  const always = new Set(
    (map.always_run || []).filter((name) => typeof name === 'string'),
  );
  const selected = new Set(always);
  // A spec is reachable when the map references it anywhere (always_run or a
  // rule), not only when this change selects it. A spec outside the map is a
  // coverage hole and must select every spec.
  const referenced = new Set(always);
  for (const rule of map.rules) {
    if (rule.specs === 'all') continue;
    for (const spec of rule.specs || []) referenced.add(spec);
  }
  const unreachable = all.filter((spec) => !referenced.has(spec));
  if (unreachable.length) {
    return everything(
      `spec(s) unreachable from the impact map (${unreachable.join(', ')}); fail-closed`,
    );
  }
  let unmatched = false;
  let selectAll = false;

  for (const path of candidatePaths) {
    const isRendering = !isNonRenderingPath(path);
    let matched = false;
    if (isRendering) {
      const visualSpec = path.startsWith('tests/visual/')
        ? path.slice('tests/visual/'.length)
        : null;
      if (visualSpec && all.includes(visualSpec)) {
        matched = true;
        selected.add(visualSpec);
      }
    }
    for (const rule of map.rules) {
      const patterns = Array.isArray(rule.match) ? rule.match : [];
      if (!patterns.some((pattern) => globToRegExp(pattern).test(path)))
        continue;
      matched = true;
      if (rule.specs === 'all') {
        selectAll = true;
        continue;
      }
      for (const spec of rule.specs || []) {
        selected.add(spec);
      }
    }
    if (isRendering && !matched) unmatched = true;
  }

  if (selectAll)
    return everything('a changed path affects shared chrome or global styling');
  if (unmatched)
    return everything(
      'a changed path is not mapped to any visual spec; fail-closed',
    );
  const specs = all.filter((spec) => selected.has(spec));
  if (specs.length === 0)
    return everything('the selection is empty; fail-closed');
  if (mode !== 'subset') {
    return {
      mode: 'shadow',
      specs: all,
      would_run: specs,
      cinematic_required: cinematicRequired(all),
      reason: 'shadow mode reports the selection but runs every spec',
    };
  }
  return {
    mode: 'subset',
    specs,
    cinematic_required: cinematicRequired(specs),
    reason: `selected ${specs.length} of ${all.length} spec file(s)`,
  };
}

export function renderSummary(selection, discovered) {
  const lines = [
    `Visual spec selection: **${selection.mode}** — ${selection.reason}`,
    '',
  ];
  if (selection.would_run) {
    const affected = selection.would_run;
    lines.push(
      `Affected specs (${affected.length}/${discovered.length}): ${affected.length ? affected.join(', ') : 'none'}`,
      `Shadow mode: all ${selection.specs.length} specs still run.`,
    );
  } else {
    lines.push(
      `Specs (${selection.specs.length}/${discovered.length}): ${selection.specs.join(', ')}`,
    );
  }
  lines.push(
    '',
    `Cinematic Lucky Meter suite (${CINEMATIC_SPEC}): ${selection.cinematic_required ? 'required' : 'not required'}`,
  );
  return lines;
}

function parseArguments(argv) {
  const options = {
    files: null,
    map: DEFAULT_MAP_PATH,
    mode: DEFAULT_MODE,
    fullSweep: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--files') options.files = argv[++index];
    else if (argument === '--map') options.map = argv[++index];
    else if (argument === '--mode') options.mode = argv[++index];
    else if (argument === '--full-sweep') options.fullSweep = true;
    else throw new Error(`unknown argument: ${argument}`);
  }
  return options;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  if (!options.files) throw new Error('--files is required');
  const changed = readFileSync(options.files, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const discovered = discoverSpecFiles();
  if (!discovered.length)
    throw new Error('no Playwright spec files were discovered');
  const { map, problem } = loadImpactMap(options.map);
  if (problem) console.warn(`::warning::Visual spec selection: ${problem}`);
  const selection = selectSpecs(changed, map, discovered, {
    mode: options.mode,
    fullSweep: options.fullSweep,
  });
  const lines = renderSummary(selection, discovered);
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `mode=${selection.mode}\n`);
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `specs=${selection.specs.join(' ')}\n`,
    );
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `cinematic_required=${selection.cinematic_required ? 'true' : 'false'}\n`,
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(`::error::Visual spec selection failed: ${error.message}`);
    process.exit(1);
  }
}
