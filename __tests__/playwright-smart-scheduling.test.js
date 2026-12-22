import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  SPEC_DIRECTORY,
  buildFileFilter,
  discoverSpecFiles,
  loadShardPlan,
  planShards,
} from '../.github/scripts/plan-playwright-shards.mjs';
import { summarize } from '../.github/scripts/summarize-playwright-timings.mjs';
import {
  CINEMATIC_SPEC,
  NON_RENDERING_SCRIPTS,
  isNonRenderingPath,
  loadImpactMap,
  renderSummary,
  selectSpecs,
} from '../.github/scripts/select-visual-specs.mjs';
import { mergeTimings } from '../.github/scripts/update-playwright-shard-plan.mjs';

const root = process.cwd();
const workflow = readFileSync(
  join(root, '.github/workflows/visual-qa.yml'),
  'utf8',
);
const discovered = discoverSpecFiles(join(root, SPEC_DIRECTORY));

function assertExactCoverage(files, buckets) {
  const assigned = buckets.flatMap((bucket) => bucket.files);
  expect(assigned).toHaveLength(files.length);
  expect(new Set(assigned).size).toBe(files.length);
  expect([...assigned].sort()).toEqual([...files].sort());
}

describe('Playwright shard planning', () => {
  it('discovers every committed spec file and only specs', () => {
    expect(discovered).toHaveLength(29);
    expect(discovered.every((file) => file.endsWith('.spec.ts'))).toBe(true);
    expect(discovered).toContain('button-experience.spec.ts');
    expect(discovered).toContain('crystal-ball.spec.ts');
    expect(discovered).toContain('lucky-meter-arrival-entry.spec.ts');
    expect(discovered).toContain('lucky-card-reveal-vfx.spec.ts');
    expect(discovered).toContain('lucky-meter-audio-mix.spec.ts');
    expect(discovered).toContain('lucky-meter-evidence.spec.ts');
    expect(discovered).toContain('lucky-meter-resonance-card.spec.ts');
    expect(discovered).toContain('lucky-meter-resonance-card-sharing.spec.ts');
    expect(discovered).toContain('lucky-meter-resonance-card-recovery.spec.ts');
    expect(discovered).toContain('lucky-meter-resonance-card-fit.spec.ts');
    expect(discovered).toContain('mobile-accessibility.spec.ts');
  });

  it('assigns whole files to exactly one shard with no loss or duplication', () => {
    const buckets = planShards(discovered, { 'homepage.spec.ts': 90000 }, 6);
    expect(buckets).toHaveLength(6);
    assertExactCoverage(discovered, buckets);
    for (const bucket of buckets)
      expect(bucket.files.length).toBeGreaterThan(0);
  });

  it('is deterministic and balances by recorded weight', () => {
    // Seed every discovered spec so the equal-weight fallback cannot outweigh
    // the deliberately heavy files as the suite grows.
    const weights = Object.fromEntries(discovered.map((file) => [file, 1000]));
    weights['crystal-ball.spec.ts'] = 180000;
    weights['homepage.spec.ts'] = 120000;
    weights['gold-cta.spec.ts'] = 30000;
    const first = planShards(discovered, weights, 6);
    const second = planShards([...discovered].reverse(), weights, 6);
    expect(first).toEqual(second);
    const heaviest = first.reduce((a, b) =>
      a.estimated_ms > b.estimated_ms ? a : b,
    );
    expect(heaviest.files).toContain('crystal-ball.spec.ts');
    assertExactCoverage(discovered, first);
  });

  it('places per-project tasks by simulated two-worker makespan, not scalar sum', () => {
    // One spec is long only on desktop; the packed phone duration of the other
    // file must still leave each shard with the smaller two-worker critical path.
    const weights = {
      'desktop-heavy.spec.ts': { desktop: 500000, 'mobile-390': 10000 },
      'phone-pair.spec.ts': {
        desktop: 50000,
        'mobile-390': 240000,
        'mobile-412': 240000,
      },
    };
    const buckets = planShards(
      ['desktop-heavy.spec.ts', 'phone-pair.spec.ts'],
      weights,
      2,
      { workers: 2 },
    );
    expect(buckets).toHaveLength(2);
    expect(buckets.map((bucket) => bucket.files)).toEqual([
      ['phone-pair.spec.ts'],
      ['desktop-heavy.spec.ts'],
    ]);
    expect(buckets[0].makespan_ms).toBe(290000);
    expect(buckets[1].makespan_ms).toBe(500000);
    const combined = planShards(
      ['desktop-heavy.spec.ts', 'phone-pair.spec.ts'],
      weights,
      1,
      { workers: 2 },
    );
    // One shard runs all five tasks on two workers: the critical path is the
    // 240k + 240k + 50k worker, not the 500k desktop task alone.
    expect(combined[0].makespan_ms).toBe(530000);
  });

  it('refuses to plan empty or invalid shard sets', () => {
    expect(() => planShards([], {}, 2)).toThrow(/no Playwright spec files/);
    expect(() => planShards(discovered, {}, 0)).toThrow(/invalid shard count/);
  });

  it('falls back to equal weights when the committed plan is missing or invalid', () => {
    expect(
      loadShardPlan(join(root, 'tests/visual/absent.json')).problem,
    ).toMatch(/no shard plan/);
    const plan = JSON.parse(
      readFileSync(join(root, 'tests/visual/shard-plan.json'), 'utf8'),
    );
    expect(plan.version).toBe(2);
    expect(plan.shards).toBe(6);
    expect(plan.workers).toBe(2);
    expect(plan.weights_ms).toBeTypeOf('object');
  });

  it('uses the committed per-project green timings and keeps the six shards close', () => {
    const { weights, problem } = loadShardPlan(
      join(root, 'tests/visual/shard-plan.json'),
    );
    expect(problem).toBeNull();
    expect(Object.keys(weights).sort()).toEqual([...discovered].sort());
    // The workflow excludes the cinematic-only spec before planning the regular
    // shards, so plan the same non-cinematic set here.
    const shardFiles = discovered.filter((file) => file !== CINEMATIC_SPEC);
    const buckets = planShards(shardFiles, weights, 6);
    expect(buckets).toHaveLength(6);
    assertExactCoverage(shardFiles, buckets);
    const makespans = buckets.map((bucket) => bucket.makespan_ms);
    expect(Math.min(...makespans)).toBeGreaterThan(0);
    expect(Math.max(...makespans) / Math.min(...makespans)).toBeLessThan(1.1);
    const workerTotals = buckets.map((bucket) => bucket.estimated_ms);
    expect(Math.max(...workerTotals) / Math.min(...workerTotals)).toBeLessThan(
      1.2,
    );
    for (const bucket of buckets) {
      expect(bucket.files).not.toContain(CINEMATIC_SPEC);
    }
  });

  it('passes each shard as an anchored filter that cannot match a sibling spec', () => {
    const buckets = planShards(discovered, loadShardPlan().weights, 6);
    for (const bucket of buckets) {
      const filter = new RegExp(buildFileFilter(bucket.files));
      const matched = discovered
        .filter((file) => filter.test(`tests/visual/${file}`))
        .sort();
      expect(matched).toEqual([...bucket.files].sort());
    }
    expect(
      new RegExp(buildFileFilter(['gold-cta.spec.ts'])).test(
        'tests/visual/sitewide-gold-cta.spec.ts',
      ),
    ).toBe(false);
  });
});

describe('Playwright shard selection', () => {
  const runPlanner = (args, environment = {}) => {
    const directory = mkdtempSync(join(tmpdir(), 'playwright-select-'));
    try {
      const output = join(directory, 'output');
      writeFileSync(output, '');
      const result = spawnSync(
        process.execPath,
        [join(root, '.github/scripts/plan-playwright-shards.mjs'), ...args],
        {
          encoding: 'utf8',
          env: { ...process.env, GITHUB_OUTPUT: output, ...environment },
        },
      );
      const outputs = Object.fromEntries(
        readFileSync(output, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((line) => [
            line.slice(0, line.indexOf('=')),
            line.slice(line.indexOf('=') + 1),
          ]),
      );
      return { ...result, outputs };
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  };

  const selected = [
    'crystal-ball.spec.ts',
    'crystal-ball-greeting.spec.ts',
    'homepage.spec.ts',
  ];

  it('assigns each selected spec exactly once across the shards', () => {
    const assigned = [];
    for (const shard of [1, 2, 3, 4, 5, 6]) {
      const result = runPlanner([
        '--shard',
        String(shard),
        '--select',
        selected.join(' '),
      ]);
      expect(result.status).toBe(0);
      if (result.outputs.spec_count === '0') continue;
      expect(Number(result.outputs.spec_count)).toBeGreaterThan(0);
      assigned.push(...result.stdout.match(/Files: (.*)/)[1].split(', '));
    }
    expect([...new Set(assigned)].sort()).toEqual([...selected].sort());
    expect(assigned).toHaveLength(selected.length);
  });

  it('reports the selected spec count and never plans a spec outside the selection', () => {
    const result = runPlanner(['--shard', '1', '--select', selected.join(' ')]);
    expect(result.status).toBe(0);
    expect(Number(result.outputs.spec_count)).toBeLessThan(selected.length);
    for (const spec of discovered.filter((file) => !selected.includes(file))) {
      expect(result.outputs.filter).not.toContain(spec);
    }
  });

  it('refuses a selected spec that is not discovered', () => {
    const result = runPlanner(['--shard', '1', '--select', 'absent.spec.ts']);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('absent.spec.ts');
    expect(result.stderr).toContain('refusing to plan');
  });

  it('still excludes the cinematic suite from a selection that names it', () => {
    const result = runPlanner([
      '--shard',
      '1',
      '--exclude',
      CINEMATIC_SPEC,
      '--select',
      CINEMATIC_SPEC,
    ]);
    expect(result.status).toBe(0);
    expect(result.outputs.spec_count).toBe('0');
    expect(result.outputs.filter).toBe('');
    expect(result.stdout).toContain('nothing to run');
  });

  it('reports an empty shard instead of failing or running everything', () => {
    const result = runPlanner([
      '--shard',
      '4',
      '--shards',
      '6',
      '--select',
      'homepage.spec.ts',
    ]);
    expect(result.status).toBe(0);
    expect(result.outputs.spec_count).toBe('0');
    // An empty filter would make Playwright run every spec, so it must be empty
    // and the workflow must gate the run on the count instead.
    expect(result.outputs.filter).toBe('');
    expect(workflow).toContain("steps.shard-plan.outputs.spec_count != '0'");
  });

  it('preserves the cinematic exclusion when no selection is supplied', () => {
    const result = runPlanner([
      '--shard',
      '1',
      '--exclude',
      CINEMATIC_SPEC,
      '--select',
      'homepage.spec.ts mobile-accessibility.spec.ts',
    ]);
    expect(result.status).toBe(0);
    expect(result.outputs.filter).not.toContain(CINEMATIC_SPEC);
  });
});

describe('Playwright timing plan refresh', () => {
  it('keeps per-project medians across artifacts and skips failed rows', () => {
    const directory = mkdtempSync(join(tmpdir(), 'playwright-timings-'));
    const write = (name, rows) => {
      const path = join(directory, name);
      writeFileSync(path, JSON.stringify({ rows }));
      return path;
    };
    try {
      const first = write('first.json', [
        {
          file: 'homepage.spec.ts',
          project: 'desktop',
          duration_ms: 100,
          failed: 0,
        },
        {
          file: 'homepage.spec.ts',
          project: 'mobile-390',
          duration_ms: 50,
          failed: 0,
        },
        {
          file: 'gold-cta.spec.ts',
          project: 'desktop',
          duration_ms: 200,
          failed: 0,
        },
        {
          file: 'broken.spec.ts',
          project: 'desktop',
          duration_ms: 999,
          failed: 1,
        },
      ]);
      const second = write('second.json', [
        {
          file: 'homepage.spec.ts',
          project: 'desktop',
          duration_ms: 300,
          failed: 0,
        },
      ]);
      expect(mergeTimings([first, second])).toEqual({
        'gold-cta.spec.ts': { desktop: 200 },
        'homepage.spec.ts': { desktop: 200, 'mobile-390': 50 },
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe('Playwright timing analysis', () => {
  const results = {
    suites: [
      {
        specs: [
          {
            file: 'tests/visual/homepage.spec.ts',
            title: 'homepage',
            tests: [
              {
                projectName: 'desktop',
                results: [{ status: 'passed', duration: 1200, retry: 0 }],
              },
              {
                projectName: 'mobile-390',
                results: [
                  { status: 'failed', duration: 800, retry: 0 },
                  { status: 'passed', duration: 900, retry: 1 },
                ],
              },
            ],
          },
        ],
        suites: [
          {
            specs: [
              {
                file: 'tests/visual/gold-cta.spec.ts',
                title: 'cta',
                tests: [
                  {
                    projectName: 'desktop',
                    results: [{ status: 'skipped', duration: 0, retry: 0 }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  it('aggregates per file and project, excluding the failed retry attempt', () => {
    const summary = summarize(results);
    expect(summary.rows).toHaveLength(3);
    const homepageDesktop = summary.rows.find(
      (row) =>
        row.file.endsWith('homepage.spec.ts') && row.project === 'desktop',
    );
    expect(homepageDesktop.duration_ms).toBe(1200);
    const retried = summary.rows.find((row) => row.project === 'mobile-390');
    expect(retried.duration_ms).toBe(900);
    expect(retried.failed).toBe(0);
    expect(retried.passed_on_retry).toBe(1);
    expect(retried.passed_on_retry_titles).toEqual(['homepage']);
    expect(summary.projects['desktop']).toBe(1200);
    expect(summary.projects['mobile-390']).toBe(900);
  });

  it('records no duration for a test whose last attempt failed', () => {
    const failed = summarize({
      suites: [
        {
          specs: [
            {
              file: 'tests/visual/homepage.spec.ts',
              title: 'fails',
              tests: [
                {
                  projectName: 'desktop',
                  results: [{ status: 'failed', duration: 7000, retry: 0 }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(failed.rows).toHaveLength(1);
    expect(failed.rows[0].duration_ms).toBe(0);
    expect(failed.rows[0].failed).toBe(1);
    expect(failed.total_ms).toBe(0);
  });

  it('handles empty or missing results without inventing a result', () => {
    expect(summarize({}).rows).toEqual([]);
    expect(summarize(null).rows).toEqual([]);
  });
});

describe('visual spec selection', () => {
  const { map } = loadImpactMap(join(root, 'tests/visual/impact-map.json'));

  it('keeps every discovered spec reachable from the map', () => {
    expect(map).not.toBeNull();
    const always = new Set(map.always_run);
    const mapped = new Set(
      map.rules.flatMap((rule) => (rule.specs === 'all' ? [] : rule.specs)),
    );
    for (const spec of discovered) {
      expect(always.has(spec) || mapped.has(spec), spec).toBe(true);
    }
  });

  it('runs everything in shadow mode even for a mapped change', () => {
    const selection = selectSpecs(
      ['app/crystal-ball/page.js'],
      map,
      discovered,
      {
        mode: 'shadow',
      },
    );
    expect(selection.mode).toBe('shadow');
    expect(selection.specs).toEqual([...discovered].sort());
    expect(selection.would_run.length).toBeLessThan(discovered.length);
    const summary = renderSummary(selection, discovered).join('\n');
    expect(summary).toContain(
      `Affected specs (${selection.would_run.length}/${discovered.length})`,
    );
    expect(summary).toContain('crystal-ball.spec.ts');
    expect(summary).not.toContain('Would run: all specs');
    expect(summary).toContain(`all ${discovered.length} specs still run`);
  });

  it('selects mapped specs only when subset mode is explicitly enabled', () => {
    const selection = selectSpecs(
      ['app/crystal-ball/page.js'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(selection.mode).toBe('subset');
    expect(selection.specs).toContain('crystal-ball.spec.ts');
    expect(selection.specs).not.toContain('turnstile-loading.spec.ts');
    expect(selection.specs).toContain('homepage.spec.ts');
  });

  it('routes Crystal Ball component changes to the Crystal Ball visual specs', () => {
    for (const path of [
      'app/components/CrystalBall/CrystalBall.tsx',
      'app/components/CrystalBall/CrystalBall.module.css',
    ]) {
      const selection = selectSpecs([path], map, discovered, {
        mode: 'subset',
      });
      expect(selection.mode, path).toBe('subset');
      expect(selection.specs, path).toEqual([
        'button-experience.spec.ts',
        'crystal-ball-daily-limit.spec.ts',
        'crystal-ball-follow-up-outage.spec.ts',
        'crystal-ball-greeting.spec.ts',
        'crystal-ball-interactions.spec.ts',
        'crystal-ball.spec.ts',
        'homepage-content-refresh.spec.ts',
        'homepage.spec.ts',
        'mobile-accessibility.spec.ts',
      ]);
      expect(selection.cinematic_required, path).toBe(false);
    }

    // A sibling directory with a similar name is still unknown and fail-closed.
    const unknown = selectSpecs(
      ['app/components/CrystalBallPreview/Widget.tsx'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(unknown.mode).toBe('all');
    expect(unknown.specs).toEqual([...discovered].sort());
    expect(unknown.cinematic_required).toBe(true);
  });

  it('fails closed to every spec for unmapped paths, shared chrome and full sweeps', () => {
    for (const [paths, options] of [
      [['data/unknown.bin'], {}],
      [['app/globals.css'], {}],
      [['README.md'], {}],
      [[], {}],
      [['app/crystal-ball/page.js'], { fullSweep: true }],
    ]) {
      const selection = selectSpecs(paths, map, discovered, {
        mode: 'subset',
        ...options,
      });
      expect(selection.mode, JSON.stringify(paths)).toBe('all');
      expect(selection.specs).toEqual([...discovered].sort());
    }
  });

  it('fails closed when a spec is unreachable or the map is missing', () => {
    const broken = { ...map, always_run: [] };
    const selection = selectSpecs(
      ['app/crystal-ball/page.js'],
      broken,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(selection.mode).toBe('all');
    expect(
      selectSpecs(['app/page.js'], null, discovered, { mode: 'subset' }).mode,
    ).toBe('all');
  });

  it('sends sound assets to the audio-mix spec without widening checkout or focus changes', () => {
    for (const path of [
      'public/sounds/lucky-meter-finale-boom.wav',
      'public/sounds/lucky-meter-firework-burst.wav',
      'public/sounds/lucky-meter-meteor-whoosh.wav',
    ]) {
      const sounds = selectSpecs([path], map, discovered, { mode: 'subset' });
      expect(sounds.mode, path).toBe('subset');
      expect(sounds.specs, path).toContain('lucky-meter-audio-mix.spec.ts');
      // Existing visual coverage for shipped sounds stays intact.
      expect(sounds.specs, path).toContain('homepage.spec.ts');
      expect(sounds.cinematic_required, path).toBe(false);
    }

    for (const path of ['app/checkout-modal.jsx', 'app/lib/focus-trap.js']) {
      const shared = selectSpecs([path], map, discovered, { mode: 'subset' });
      expect(shared.mode, path).toBe('subset');
      expect(shared.specs, path).not.toContain('lucky-meter-audio-mix.spec.ts');
      expect(shared.specs, path).toContain('homepage.spec.ts');
    }
  });

  it('decides the cinematic Lucky Meter suite from the selected set', () => {
    const crystalBall = selectSpecs(
      ['app/crystal-ball/page.js'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(crystalBall.cinematic_required).toBe(false);
    expect(crystalBall.specs).not.toContain(CINEMATIC_SPEC);

    const luckyMeter = selectSpecs(
      ['components/lucky-meter/Stage.jsx'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(luckyMeter.specs).toContain(CINEMATIC_SPEC);
    expect(luckyMeter.specs).toContain('lucky-meter-audio-mix.spec.ts');
    expect(luckyMeter.specs).toContain('lucky-meter-resonance-card.spec.ts');
    expect(luckyMeter.specs).toContain(
      'lucky-meter-resonance-card-sharing.spec.ts',
    );
    expect(luckyMeter.specs).toContain(
      'lucky-meter-resonance-card-recovery.spec.ts',
    );
    expect(luckyMeter.specs).toContain(
      'lucky-meter-resonance-card-fit.spec.ts',
    );
    // crystal-ball-daily-limit.spec.ts loads /lucky-meter and asserts its
    // "Next Reveal In" countdown, so a Lucky Meter change must run it too.
    expect(luckyMeter.specs).toContain('crystal-ball-daily-limit.spec.ts');
    expect(luckyMeter.cinematic_required).toBe(true);
  });

  it('requires the cinematic suite for every fail-closed selection', () => {
    for (const [paths, options] of [
      [['data/unknown.bin'], {}],
      [['app/lib/adaptive-performance.js'], {}],
      [[], {}],
      [['app/crystal-ball/page.js'], { fullSweep: true }],
      [['app/crystal-ball/page.js'], { mode: 'not-a-mode' }],
    ]) {
      const selection = selectSpecs(paths, map, discovered, {
        mode: 'subset',
        ...options,
      });
      expect(selection.mode, JSON.stringify(paths)).toBe('all');
      expect(selection.cinematic_required, JSON.stringify(paths)).toBe(true);
      expect(selection.specs).toContain(CINEMATIC_SPEC);
    }
  });

  it('selects the full suite for the shared modules imported across experiences', () => {
    // These modules are imported by the homepage, the reveal, the map and the
    // workbench, so a change to one can move every rendered experience.
    for (const path of [
      'app/lib/adaptive-performance.js',
      'app/lib/use-adaptive-plan.js',
      'app/lib/resource-readiness.js',
      'app/lib/audio.js',
      'app/lib/graphics/stage.js',
      'app/lib/graphics/canvas-surface.js',
      'middleware.ts',
    ]) {
      const selection = selectSpecs([path], map, discovered, {
        mode: 'subset',
      });
      expect(selection.mode, path).toBe('all');
      expect(selection.specs, path).toEqual([...discovered].sort());
    }
  });

  it('routes Lucky Card reveal changes to the real reveal VFX spec and reveal-adjacent coverage', () => {
    for (const path of [
      'app/lucky-card-reveal.js',
      'app/reveal/RevealClient.tsx',
    ]) {
      const selection = selectSpecs([path], map, discovered, {
        mode: 'subset',
      });
      expect(selection.mode, path).toBe('subset');
      expect(selection.specs, path).toContain('lucky-card-reveal-vfx.spec.ts');
      expect(selection.specs, path).toContain('lucky-reveal-selection.spec.ts');
      expect(selection.specs, path).toContain(
        'crystal-ball-daily-limit.spec.ts',
      );
      expect(selection.specs, path).toContain('homepage.spec.ts');
      expect(selection.cinematic_required, path).toBe(false);
    }
  });

  it('routes Lucky Card artwork asset changes to the real reveal VFX spec only', () => {
    const assetPaths = [
      'public/standard-card-number-seeker.png',
      'public/standard-card-iron-horseshoe.webp',
      'public/standard-card-emerald-four-leaf.avif',
      'public/standard-card-optimists-path.avif',
      'public/standard-card-cosmic-flow.webp',
      'public/standard-card-guiding-star.png',
      'public/premium-card-northern-lights.avif',
      'public/premium-card-coast-to-coast-tale.webp',
      'public/a_polished_high_detail_card_illustration_poster_i.avif',
      'public/flagship-card-golden-maple-clover.png',
      'public/flagship-card-lucky-golden-pick.webp',
      'public/IMG_20260728_220305_112042.avif',
    ];
    for (const path of assetPaths) {
      const selection = selectSpecs([path], map, discovered, {
        mode: 'subset',
      });
      expect(selection.mode, path).toBe('subset');
      expect(selection.specs, path).toContain('lucky-card-reveal-vfx.spec.ts');
      expect(selection.specs, path).toContain('homepage.spec.ts');
      expect(selection.specs, path).not.toContain('crystal-ball.spec.ts');
      expect(selection.specs, path).not.toContain(
        'lucky-reveal-selection.spec.ts',
      );
      expect(selection.cinematic_required, path).toBe(false);
    }
  });

  it('keeps the isolated map experience on its own specs', () => {
    // The pagination spec drives the real map component and its province feed,
    // so a map change selects it as well as the marker spec. Nothing else. The
    // match uses the committed directory name.
    const stories = selectSpecs(
      ['app/lucky-map-of-canada/panel.js'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(stories.mode).toBe('subset');
    expect(stories.specs).toContain('lucky-stories-pagination.spec.ts');
    expect(stories.specs).toContain('map-marker-interaction.spec.ts');
    expect(stories.specs).not.toContain('crystal-ball.spec.ts');
    expect(stories.cinematic_required).toBe(false);
  });

  it('recognizes only the exact reviewed maintenance scripts as non-rendering under scripts/', () => {
    expect(NON_RENDERING_SCRIPTS).toContain('scripts/bootstrap-node.sh');
    expect(NON_RENDERING_SCRIPTS).toContain('scripts/setup-chromium-libs.sh');
    expect(NON_RENDERING_SCRIPTS).toContain('scripts/playwright-cli.sh');
    expect(NON_RENDERING_SCRIPTS).toContain('scripts/refresh-docs.js');
    for (const path of NON_RENDERING_SCRIPTS) {
      expect(isNonRenderingPath(path), path).toBe(true);
    }
    for (const path of [
      'scripts/measure-performance.mjs',
      'scripts/verify-another-task.sh',
      'scripts/test-another-tool.mjs',
      'scripts/new-maintenance.sh',
      'scripts/act/new-helper.sh',
    ]) {
      expect(isNonRenderingPath(path), path).toBe(false);
    }
  });

  it('treats all unit tests, helpers and fixtures under __tests__/ as non-rendering', () => {
    for (const path of [
      '__tests__/homepage-content-refresh.test.js',
      '__tests__/components/fixture.tsx',
      '__tests__/test-support/setup.js',
      '__tests__/fixtures/request.json',
    ]) {
      expect(isNonRenderingPath(path), path).toBe(true);
    }
    expect(isNonRenderingPath('tests/visual/global-setup.ts')).toBe(false);
    expect(isNonRenderingPath('tests/visual/homepage.spec.ts')).toBe(false);
  });

  it('keeps the selector fail-closed when only non-rendering paths are supplied', () => {
    const selection = selectSpecs(
      [
        'scripts/verify-speckit-task.sh',
        'scripts/test-verify-speckit-task.sh',
        '.specify/feature.json',
        'specs/317-visual-qa-speckit-classification/spec.md',
      ],
      map,
      discovered,
      { mode: 'subset' },
    );
    // The workflow classifier skips the browser job for this exact all-non-rendering PR.
    // If the selector is invoked anyway, its existing fail-closed fallback remains intact.
    expect(selection.mode).toBe('all');
    expect(selection.specs).toEqual([...discovered].sort());
    expect(selection.cinematic_required).toBe(true);
  });

  it('ignores known non-rendering paths when a mapped visual change is present', () => {
    const selection = selectSpecs(
      [
        '.github/workflows/visual-qa.yml',
        'scripts/verify-speckit-task.sh',
        'scripts/test-verify-speckit-task.sh',
        'scripts/bootstrap-node.sh',
        'scripts/setup-chromium-libs.sh',
        '.specify/feature.json',
        '__tests__/homepage-content-refresh.test.js',
        '__tests__/components/fixture.tsx',
        '__tests__/test-support/setup.js',
        'app/api/unmapped/route.js',
        'app/lucky-map-of-canada/lucky-map-of-canada.js',
        'app/lucky-stories.js',
        'freebuff-verify.sh',
        'memory-bank/activeContext.md',
        'specs/315-community-stories-luck-copy/spec.md',
        'tests/visual/impact-map.json',
      ],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(selection.mode).toBe('subset');
    expect(selection.specs).toEqual([
      'button-experience.spec.ts',
      'homepage-content-refresh.spec.ts',
      'homepage.spec.ts',
      'lucky-stories-pagination.spec.ts',
      'map-marker-interaction.spec.ts',
      'mobile-accessibility.spec.ts',
    ]);
    expect(selection.cinematic_required).toBe(false);
  });

  it('honors explicit impact-map rules for non-rendering paths when a rendering path remains', () => {
    const selection = selectSpecs(
      [
        'app/api/oracle/route.js',
        'app/api/unmapped/route.js',
        'app/lucky-map-of-canada/lucky-map-of-canada.js',
      ],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(selection.mode).toBe('subset');
    for (const spec of [
      'button-experience.spec.ts',
      'crystal-ball.spec.ts',
      'crystal-ball-interactions.spec.ts',
      'crystal-ball-greeting.spec.ts',
      'crystal-ball-daily-limit.spec.ts',
      'crystal-ball-follow-up-outage.spec.ts',
      'lucky-stories-pagination.spec.ts',
      'map-marker-interaction.spec.ts',
    ]) {
      expect(selection.specs, spec).toContain(spec);
    }
    expect(selection.specs).not.toContain(
      'lucky-meter-daily-resonance.spec.ts',
    );
    expect(selection.cinematic_required).toBe(false);
  });

  it('keeps the all-non-rendering fallback for an API-only change even when the impact map names it', () => {
    const selection = selectSpecs(
      ['app/api/oracle/route.js'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(selection.mode).toBe('all');
    expect(selection.specs).toEqual([...discovered].sort());
    expect(selection.cinematic_required).toBe(true);
  });

  it('selects a changed visual spec itself but keeps unknown visual helpers fail-closed', () => {
    const changedSpecs = selectSpecs(
      [
        'tests/visual/lucky-stories-pagination.spec.ts',
        'tests/visual/map-marker-interaction.spec.ts',
      ],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(changedSpecs.mode).toBe('subset');
    expect(changedSpecs.specs).toEqual([
      'homepage-content-refresh.spec.ts',
      'homepage.spec.ts',
      'lucky-stories-pagination.spec.ts',
      'map-marker-interaction.spec.ts',
      'mobile-accessibility.spec.ts',
    ]);
    expect(changedSpecs.cinematic_required).toBe(false);

    const helper = selectSpecs(
      ['tests/visual/global-setup.ts'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(helper.mode).toBe('all');
    expect(helper.cinematic_required).toBe(true);
  });

  it('keeps shard-plan edits from widening selection beside a changed visual spec', () => {
    const selection = selectSpecs(
      [
        'tests/visual/shard-plan.json',
        'tests/visual/lucky-card-reveal-vfx.spec.ts',
      ],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(selection.mode).toBe('subset');
    expect(selection.specs).toEqual([
      'homepage-content-refresh.spec.ts',
      'homepage.spec.ts',
      'lucky-card-reveal-vfx.spec.ts',
      'mobile-accessibility.spec.ts',
    ]);
    expect(selection.cinematic_required).toBe(false);

    // A change set containing only the shard plan still runs the always-run specs.
    const planOnly = selectSpecs(
      ['tests/visual/shard-plan.json'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(planOnly.mode).toBe('subset');
    expect(planOnly.specs).toEqual([
      'homepage-content-refresh.spec.ts',
      'homepage.spec.ts',
      'mobile-accessibility.spec.ts',
    ]);
    expect(planOnly.cinematic_required).toBe(false);
  });

  it('sends a finale change to the finale specs and the cinematic suite', () => {
    // The finale and its daily-resonance wrappers are the components the four
    // specs exercise. They are not the isolated map experience and not the
    // shared Turnstile field, so the selection is narrow but still cinematic.
    const finale = selectSpecs(
      ['components/LuckyMeterSkyWriting.tsx'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(finale.mode).toBe('subset');
    expect(finale.specs).toContain('crystal-ball-daily-limit.spec.ts');
    expect(finale.specs).toContain('lucky-meter-daily-resonance.spec.ts');
    expect(finale.specs).toContain(
      'lucky-meter-daily-resonance-resume.spec.ts',
    );
    expect(finale.specs).toContain(
      'lucky-meter-responsive-composition.spec.ts',
    );
    expect(finale.specs).not.toContain('turnstile-loading.spec.ts');
    expect(finale.specs).not.toContain('map-marker-interaction.spec.ts');
    expect(finale.cinematic_required).toBe(true);
  });

  it('sends a Daily Resonance change to the finale specs, never the map or Turnstile suites', () => {
    const resonance = selectSpecs(
      ['components/DailyResonance.tsx'],
      map,
      discovered,
      { mode: 'subset' },
    );
    expect(resonance.mode).toBe('subset');
    for (const spec of [
      'crystal-ball-daily-limit.spec.ts',
      'lucky-meter-daily-resonance.spec.ts',
      'lucky-meter-daily-resonance-resume.spec.ts',
      'lucky-meter-responsive-composition.spec.ts',
    ]) {
      expect(resonance.specs, spec).toContain(spec);
    }
    expect(resonance.specs).not.toContain('turnstile-loading.spec.ts');
    expect(resonance.specs).not.toContain('map-marker-interaction.spec.ts');
    expect(resonance.cinematic_required).toBe(true);
  });

  it('does not narrow Turnstile code the repository shares with other pages', () => {
    // app/turnstile-field.jsx is imported by the homepage and the map page as
    // well as the Turnstile specs, so it is not an isolated component: no map
    // rule claims it and the change fails closed to the full suite.
    const turnstile = selectSpecs(
      ['app/turnstile-field.jsx'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    expect(turnstile.mode).toBe('all');
    expect(turnstile.specs).toEqual([...discovered].sort());
    expect(turnstile.cinematic_required).toBe(true);
  });

  it('reports the cinematic decision in the summary', () => {
    const selection = selectSpecs(
      ['app/crystal-ball/page.js'],
      map,
      discovered,
      {
        mode: 'subset',
      },
    );
    const summary = renderSummary(selection, discovered).join('\n');
    expect(summary).toContain('not required');
  });
});

describe('Playwright workflow wiring', () => {
  it('keeps every project, baseline, cache and required application check', () => {
    expect(workflow).toContain('name: Application Verification');
    expect(workflow).toContain('Verify committed visual baselines');
    expect(workflow).toContain('playwright install --with-deps chromium');
    // Chromium is provisioned unconditionally from the installed Playwright;
    // there is no custom cache validator or separate install-deps step.
    expect(workflow).not.toContain('playwright install-deps chromium');
    expect(workflow).not.toContain('Validate restored Playwright Chromium');
    expect(workflow).toContain('pnpm run test');
    expect(workflow).toContain('pnpm exec tsc --noEmit');
    expect(workflow).not.toContain('--update-snapshots');
  });

  it('plans shards, keeps the configured reporters and captures timings', () => {
    expect(workflow).toContain('plan-playwright-shards.mjs');
    expect(workflow).toContain('--forbid-only');
    expect(workflow).toContain(
      '--reporter=github --reporter=html --reporter=list --reporter=json',
    );
    expect(workflow).toContain('summarize-playwright-timings.mjs');
    expect(workflow).toContain(
      'select-visual-specs.mjs --files "$files" --mode subset',
    );
    // The one selection is computed in the changes job and published as job
    // outputs that both downstream jobs consume.
    expect(workflow).toContain(
      "selection_mode: ${{ steps.select.outputs.mode || 'all' }}",
    );
    expect(workflow).toContain(
      "cinematic_required: ${{ steps.select.outputs.cinematic_required || 'true' }}",
    );
    expect(workflow).toContain('steps.shard-plan.outputs.filter');
    expect(workflow).toContain('shard: [1, 2, 3, 4, 5, 6]');
    expect(workflow).toContain('--shards 6');
    expect(workflow).toContain(
      "if grep -Fxq -e 'tests/visual/impact-map.json'",
    );
    expect(workflow).toContain(
      'Selection inputs changed; requiring the cinematic suite to match the trusted audit.',
    );
  });

  it('runs the cinematic suite once, on its own single-worker job', () => {
    // Both shards exclude it, the dedicated job runs exactly it, and the
    // planner refuses an exclusion that names nothing, so the suite cannot run
    // twice or disappear.
    expect(workflow).toContain('name: Visual QA (cinematic)');
    expect(workflow).toContain('--exclude lucky-meter-daily-resonance.spec.ts');
    expect(workflow).toContain(
      'playwright test tests/visual/lucky-meter-daily-resonance.spec.ts',
    );
    expect(workflow).toContain('--workers=1');
    expect(workflow).toContain('playwright-visual-report-cinematic');
    expect(
      workflow.match(/--exclude lucky-meter-daily-resonance\.spec\.ts/g),
    ).toHaveLength(1);
    // The dedicated job runs only when the selection requires it.
    expect(workflow).toContain(
      "needs.changes.outputs.cinematic_required == 'true'",
    );
  });

  it('refuses an exclusion that matches no discovered spec', () => {
    const result = spawnSync(
      process.execPath,
      [
        join(root, '.github/scripts/plan-playwright-shards.mjs'),
        '--shard',
        '1',
        '--exclude',
        'absent.spec.ts',
      ],
      { encoding: 'utf8' },
    );
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('absent.spec.ts');
    expect(result.stderr).toContain('refusing to plan');
  });
});
