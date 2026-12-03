import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * The Creative Workbench's own regression and accessibility suite.
 *
 * It runs only through `playwright.workbench.config.ts` — never through
 * `playwright.config.ts`, the shard planner, Visual QA, the accessibility
 * monitor or any PR checker. Its subject is the development sandbox, so adding
 * it to the visitor pipeline would make every unrelated pull request pay for it.
 *
 * What it protects: the published API surface (v3 with v2 intact), honest
 * capability reporting, real measurement of the Lucky Meter mix, preview tuning
 * that never reloads audio, comparison against the decoded recording, A/B
 * snapshots, recovery of shared resources, and an axe scan with no rules
 * disabled.
 *
 * Thresholds come from `AUDIO_QUALITY_TOLERANCES`; nothing here relaxes them. If
 * a machine cannot produce audio samples the measurement tests skip with the
 * exact reason and the thresholds stay unverified rather than being loosened.
 */

declare global {
  interface Window {
    __creativeWorkbench?: {
      version: number;
      ready: boolean;
      getState: () => Record<string, any>;
      listScenes: () => any[];
      audioQuality?: {
        capabilities: () => Promise<any>;
        measure: (name?: string, options?: Record<string, number>) => Promise<any>;
        preview: (name?: string, patch?: Record<string, number>) => Promise<any>;
        resetPreview: () => Promise<any>;
        captureSnapshot: (slot: string) => Promise<any>;
        compareSnapshots: () => any;
        compareReference: (name?: string) => Promise<any>;
        recovery: () => Promise<any>;
        report: () => any;
      };
      [key: string]: any;
    };
  }
}

const WORKBENCH_ROUTE = '/workbench/creative';
const OPEN_TIMEOUT = 90_000;
const MEASURE_TIMEOUT = 60_000;

const V2_METHODS = [
  'listScenes',
  'getState',
  'selectScene',
  'setStage',
  'setTier',
  'setSeed',
  'setReducedMotion',
  'setTime',
  'play',
  'pause',
  'playCue',
  'playHtml5Cue',
  'capture',
  'readCapture',
];

const V2_STATE_KEYS = [
  'ready',
  'sceneId',
  'stage',
  'stageSize',
  'label',
  'description',
  'tier',
  'seed',
  'time',
  'playing',
  'reducedMotion',
  'surface',
  'surfaceKind',
  'plan',
  'diagnostics',
  'envelope',
  'audio',
  'fps',
  'canvas',
  'capture',
  'error',
  'errors',
];

async function openWorkbench(page: Page) {
  await page.goto(WORKBENCH_ROUTE);
  await page.waitForFunction(
    () => Boolean(window.__creativeWorkbench) && window.__creativeWorkbench?.version === 3,
    undefined,
    { timeout: OPEN_TIMEOUT },
  );
  await page.waitForFunction(() => window.__creativeWorkbench?.ready === true, undefined, {
    timeout: OPEN_TIMEOUT,
  });
  await expect(page.getByRole('heading', { name: 'Creative Workbench', level: 1 })).toBeVisible();
}

/** Waits for the panel's latest measurement to exist. */
async function waitForMeasurement(page: Page) {
  await page.waitForFunction(
    () => window.__creativeWorkbench?.audioQuality?.report()?.sample != null,
    undefined,
    { timeout: MEASURE_TIMEOUT },
  );
}

test.describe('Creative Workbench audio output quality', () => {
  test('publishes API version 3 and preserves the version 2 surface', async ({ page }) => {
    await openWorkbench(page);

    const surface = await page.evaluate(() => {
      const api = window.__creativeWorkbench!;
      const state = api.getState();
      return {
        version: api.version,
        stateVersion: state.version,
        missingMethods: [
          'listScenes',
          'getState',
          'selectScene',
          'setStage',
          'setTier',
          'setSeed',
          'setReducedMotion',
          'setTime',
          'play',
          'pause',
          'playCue',
          'playHtml5Cue',
          'capture',
          'readCapture',
        ].filter((name) => typeof (api as any)[name] !== 'function'),
        missingStateKeys: [
          'ready',
          'sceneId',
          'stage',
          'stageSize',
          'label',
          'description',
          'tier',
          'seed',
          'time',
          'playing',
          'reducedMotion',
          'surface',
          'surfaceKind',
          'plan',
          'diagnostics',
          'envelope',
          'audio',
          'fps',
          'canvas',
          'capture',
          'error',
          'errors',
        ].filter((key) => !(key in state)),
        audioKeys: Object.keys(state.audio ?? {}),
        qualityType: typeof api.audioQuality,
        missingQualityMethods: [
          'capabilities',
          'measure',
          'preview',
          'resetPreview',
          'captureSnapshot',
          'compareSnapshots',
          'compareReference',
          'recovery',
          'report',
        ].filter((name) => typeof api.audioQuality?.[name as never] !== 'function'),
      };
    });

    expect(surface.version).toBe(3);
    expect(surface.stateVersion).toBe(3);
    expect(surface.missingMethods).toEqual(V2_METHODS.filter(() => false));
    expect(surface.missingMethods).toEqual([]);
    expect(surface.missingStateKeys).toEqual(V2_STATE_KEYS.filter(() => false));
    expect(surface.missingStateKeys).toEqual([]);
    expect(surface.audioKeys).toEqual(
      expect.arrayContaining(['cue', 'analysing', 'html5Sources', 'html5Playing']),
    );
    expect(surface.qualityType).toBe('object');
    expect(surface.missingQualityMethods).toEqual([]);
  });

  test('reports measurement capability honestly before any cue has played', async ({ page }) => {
    await openWorkbench(page);

    const capability = await page.evaluate(async () =>
      window.__creativeWorkbench!.audioQuality!.capabilities(),
    );

    expect(capability.version).toBe(3);
    expect(capability.cues).toBe(12);
    expect(capability.cueNames).toHaveLength(12);
    expect(capability.tolerances).toMatchObject({
      levelDb: 4,
      clippingShare: 0.001,
      referenceFloorDb: -45,
      silenceFloorDb: -60,
      bandShare: 0.1,
      centroid: 0.25,
    });
    expect(typeof capability.measurement.supported).toBe('boolean');
    if (capability.measurement.supported) {
      expect(capability.measurement.reason).toBeNull();
    } else {
      expect(['no-graph', 'context-suspended', 'no-samples', 'unsupported']).toContain(
        capability.measurement.reason,
      );
    }
  });

  test('auditions every Lucky Meter cue and reports real output metrics', async ({ page }) => {
    test.setTimeout(300_000);
    await openWorkbench(page);

    // A real click both exercises the panel and satisfies a browser that still
    // wants a gesture before it starts an audio context.
    await page.getByRole('button', { name: 'Audition and measure' }).click();
    await waitForMeasurement(page);

    const first = await page.evaluate(() =>
      window.__creativeWorkbench!.audioQuality!.report(),
    );
    expect(first.cue).toBe('segmentOpen');
    expect(first.capability.measurement.fftSize === null || first.capability.measurement.fftSize === 2048).toBe(true);

    const capability = await page.evaluate(async () =>
      window.__creativeWorkbench!.audioQuality!.capabilities(),
    );
    const cueNames: string[] = capability.cueNames;
    expect(cueNames).toHaveLength(12);

    // `report()` is the panel's summary, not a per-cue measure result, so it is
    // asserted above and kept out of the comparison set below. The loop collects
    // exactly one comparable result per cue.
    const results: any[] = [];
    for (const cue of cueNames) {
      // Recover between cues: recovery stops every audition and releases the
      // Workbench's own tap, so each cue is measured from the same clean state a
      // single audition has. Without it a cue replayed in the same page can still
      // have a previous sound unwinding and read hot.
      const result = await page.evaluate(async (name) => {
        const api = window.__creativeWorkbench!.audioQuality!;
        await api.recovery();
        return api.measure(name);
      }, cue);
      results.push(result);
    }

    const measured = results.filter((result) => result?.ok);
    const unmeasured = results.filter((result) => !result?.ok);
    for (const result of unmeasured) {
      expect(['no-graph', 'context-suspended', 'no-samples', 'unsupported']).toContain(
        result.reason,
      );
    }

    if (measured.length === 0) {
      test.skip(
        true,
        `This environment produced no measurable audio (${[...new Set(unmeasured.map((r) => r.reason))].join(', ')}); the numeric thresholds are recorded as unverified.`,
      );
    }

    // A compact, text-only evidence line: the numbers this run actually
    // measured. Captures stay temporary; these few values are what a reviewer
    // needs to see, and they are printed rather than written into the repository.
    console.log(
      '[workbench] audio-quality',
      JSON.stringify({
        route: WORKBENCH_ROUTE,
        capability: capability.measurement,
        referenceDecoding: capability.reference,
        tolerances: capability.tolerances,
        cues: measured.map((result) => ({
          cue: result.cue,
          frames: result.sample.frames,
          framesWithSignal: result.sample.framesWithSignal,
          rmsDb: result.sample.metrics.rmsDb,
          peak: result.sample.metrics.peak,
          clippingShare: result.sample.metrics.clippingShare,
          bandShares: result.sample.metrics.bandShares,
          centroidHz: result.sample.metrics.centroidHz,
          referenceRmsDb: result.reference?.metrics?.rmsDb ?? null,
          comparisonPass: result.comparison?.pass ?? null,
        })),
        unmeasured: unmeasured.map((result) => ({ cue: result.cue, reason: result.reason })),
      }),
    );

    // The acceptance criterion: every cue that produced samples is within the
    // documented tolerances of its own recording, from a clean audition.
    const outOfTolerance = measured
      .filter((result) => result.comparison?.supported !== true || result.comparison?.pass !== true)
      .map((result) => ({
        cue: result.cue,
        reason: result.comparison?.reason ?? null,
        failed: (result.comparison?.checks ?? [])
          .filter((check: any) => check.pass === false)
          .map((check: any) => check.id),
      }));
    expect(outOfTolerance, JSON.stringify(measured.map((r) => r.comparison), null, 2)).toEqual([]);

    for (const result of measured) {
      const metrics = result.sample.metrics;
      expect(Number.isFinite(metrics.rmsDb)).toBe(true);
      // Digital full scale is 0 dBFS; a cue must never exceed it.
      expect(metrics.rmsDb).toBeLessThanOrEqual(0);
      expect(metrics.peak).toBeLessThanOrEqual(1.0001);
      expect(metrics.clippingShare).toBeLessThanOrEqual(capability.tolerances.clippingShare);
      expect(result.sample.framesWithSignal).toBeGreaterThan(0);
      expect(metrics.bandShares.low + metrics.bandShares.mid + metrics.bandShares.high).toBeCloseTo(1, 1);
    }
  });

  test('compares the measured output with the decoded recording within tolerance', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openWorkbench(page);

    await page.getByRole('button', { name: 'Audition and measure' }).click();
    await waitForMeasurement(page);

    const report = await page.evaluate(() => window.__creativeWorkbench!.audioQuality!.report());
    if (!report.sample?.supported) {
      test.skip(
        true,
        `No samples in this environment (${report.sample?.reason ?? report.capability?.measurement?.reason}); the tolerances stay unverified.`,
      );
    }

    const comparison = report.comparison;
    expect(comparison.supported, JSON.stringify(comparison)).toBe(true);
    expect(comparison.reason).toBeNull();
    expect(comparison.checks.map((check: any) => check.id)).toEqual(
      expect.arrayContaining(['level', 'clipping', 'band-shares', 'centroid']),
    );
    // The one assertion that matters: every documented tolerance holds.
    expect(comparison.pass, JSON.stringify(comparison, null, 2)).toBe(true);
  });

  test('tunes preview volume and rate on the loaded Howl without reloading audio', async ({
    page,
  }) => {
    await openWorkbench(page);

    const preview = await page.evaluate(() =>
      window.__creativeWorkbench!.audioQuality!.preview('segmentOpen', { volume: 0.5, rate: 1.25 }),
    );

    expect(preview.ok).toBe(true);
    expect(preview.cue).toBe('segmentOpen');
    // The same Howl served the change: nothing re-created, reloaded or decoded.
    expect(preview.reused).toBe(true);
    expect(preview.reloaded).toBe(false);
    expect(preview.decoded).toBe(false);
    expect(preview.howlsAfter).toBe(preview.howlsBefore);
    // segmentOpen is authored at 0.7; a 0.5 multiplier must land on 0.35.
    expect(preview.volume).toBeCloseTo(0.35, 3);
    expect(preview.rate).toBeCloseTo(1.25, 3);
    expect(preview.rateError).toBeNull();

    // Returning to 1x has to reach the loaded Howl: a measurement taken after
    // the round trip must compare at unit rate instead of measuring a stale
    // 1.25x signal while claiming rate 1.
    const afterRateReset = await page.evaluate(async () => {
      const api = window.__creativeWorkbench!.audioQuality!;
      await api.preview('segmentOpen', { volume: 0.5, rate: 1 });
      return api.measure('segmentOpen', { volume: 0.5, rate: 1 });
    });
    expect(afterRateReset.tuning.rate).toBe(1);
    if (!afterRateReset.sample?.supported) {
      test.skip(true, `No samples (${afterRateReset.reason}); the rate reset is unverified.`);
    }
    expect(afterRateReset.comparison.reason).not.toBe('non-unit-rate');
    expect(afterRateReset.comparison.pass).toBe(true);

    const reset = await page.evaluate(async () =>
      window.__creativeWorkbench!.audioQuality!.resetPreview(),
    );
    expect(reset.ok).toBe(true);
    const restored = reset.restored.find((entry: any) => entry.cue === 'segmentOpen');
    expect(restored?.volume).toBeCloseTo(0.7, 3);
    expect(restored?.rate).toBe(1);
  });

  test('reports A/B snapshot deltas for a preview volume change', async ({ page }) => {
    test.setTimeout(240_000);
    await openWorkbench(page);

    await page.getByRole('button', { name: 'Audition and measure' }).click();
    await waitForMeasurement(page);

    const snapshotA = await page.evaluate(async () =>
      window.__creativeWorkbench!.audioQuality!.captureSnapshot('A'),
    );
    expect(snapshotA.ok).toBe(true);

    const b = await page.evaluate(async () => {
      const api = window.__creativeWorkbench!.audioQuality!;
      const measured = await api.measure('segmentOpen', { volume: 0.5 });
      const snapshot = await api.captureSnapshot('B');
      const delta = await api.compareSnapshots();
      return { measured, snapshot, delta };
    });

    if (!b.measured.ok) {
      test.skip(true, `No samples in this environment (${b.measured.reason}); the delta is unverified.`);
    }

    expect(b.snapshot.ok).toBe(true);
    expect(b.delta.supported).toBe(true);
    expect(b.delta.sameCue).toBe(true);
    // Halving the preview multiplier is a 6.02 dB cut; allow the frame-to-frame
    // and window-alignment spread the measurement can have.
    expect(b.delta.delta.levelDeltaDb).toBeLessThan(0);
    expect(b.delta.delta.levelDeltaDb).toBeGreaterThanOrEqual(-9);
    expect(b.delta.delta.levelDeltaDb).toBeLessThanOrEqual(-3);
  });

  test('recovery restores authored tuning and releases only Workbench resources', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openWorkbench(page);

    const result = await page.evaluate(async () => {
      const api = window.__creativeWorkbench!.audioQuality!;
      await api.preview('segmentOpen', { volume: 0.5, rate: 1.5 });
      await api.measure('segmentOpen', { volume: 0.5, rate: 1 });
      const recovery = await api.recovery();
      const capability = await api.capabilities();
      const state = window.__creativeWorkbench!.getState();
      return { recovery, capability, audio: state.audio, envelope: state.envelope };
    });

    expect(result.recovery.ok, JSON.stringify(result.recovery.checks, null, 2)).toBe(true);
    const byId = Object.fromEntries(
      result.recovery.checks.map((check: any) => [check.id, check]),
    );
    expect(byId['authored-tuning'].pass).toBe(true);
    expect(byId['preview-stopped'].pass).toBe(true);
    expect(byId['workbench-resources-released'].pass).toBe(true);
    expect(byId['shared-sound-set-intact'].pass).toBe(true);
    expect(byId['no-leaked-howls'].pass).toBe(true);

    // The page keeps its shared sound set and its audio graph; only the
    // Workbench's own tap is gone.
    expect(result.capability.sharedSoundSet).toBe(true);
    expect(result.capability.measurement.supported).toBe(false);
    expect(result.capability.measurement.reason).toBe('no-graph');
    expect(result.audio.html5Sources).toBeGreaterThanOrEqual(0);
  });

  test('has no WCAG 2.2 A/AA accessibility violations', async ({ page }) => {
    test.setTimeout(180_000);
    await openWorkbench(page);

    // Measure once so the results, comparison and recovery regions are populated
    // while axe scans: an empty panel would hide a contrast or labelling defect.
    await page.getByRole('button', { name: 'Audition and measure' }).click();
    await waitForMeasurement(page);
    await page.getByRole('button', { name: 'Capture A' }).click();
    await page.getByRole('button', { name: 'Compare A/B' }).click();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
      .analyze();

    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
});
