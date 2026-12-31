import { expect, test } from '@playwright/test';

/**
 * The complete prepared entry.
 *
 * The homepage press must prepare the whole reading, not only the arrival:
 * the celebration's wrapper chunk, the Spark's italic face and the sound cues
 * the reading can reach. These tests press Start and run the full reveal and
 * finale, then check what still had to load.
 *
 * The entry ring counts only the seven entry-critical resources (sky, route,
 * artwork, four engine chunks). The sound set is reported as one deferred
 * resource: it may still be loading or failed without holding the entry, while
 * a capable profile still completes it before Start and makes no new asset
 * request there.
 *
 * A capable profile must start the reading at the earliest actionable Start
 * with no new asset request at all. Its live audio-ready state is recorded at
 * that boundary and must be true by the end of the reading: audio is deferred,
 * so it may still be settling at Start without blocking entry. The overlay
 * trace records the entry-critical resources required at dismissal.
 * A constrained profile may defer the six event-family cues to Start — the
 * existing fallback — but must still prepare both finale layers and finish.
 *
 * A skipped resource counts as settled, so `settled` alone cannot prove the
 * font warm-up ran. The transition reports the labels it skipped, and every
 * full-flow test requires the Spark face to be absent from that list.
 */

const SPARK_FONT_LABEL = 'lucky-meter sparkFont engine';
const CRITICAL_TOTAL = 7;
const DEFERRED_TOTAL = 1;

const CAPABLE_PROFILE = () => {
  Object.defineProperty(navigator, 'deviceMemory', {
    get: () => 8,
    configurable: true,
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    get: () => 8,
    configurable: true,
  });
  Object.defineProperty(navigator, 'connection', {
    get: () => ({
      downlink: 30,
      rtt: 30,
      effectiveType: '4g',
      saveData: false,
      addEventListener() {},
      removeEventListener() {},
    }),
    configurable: true,
  });
};

const CONSTRAINED_PROFILE = () => {
  Object.defineProperty(navigator, 'deviceMemory', {
    get: () => 2,
    configurable: true,
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', {
    get: () => 2,
    configurable: true,
  });
  Object.defineProperty(navigator, 'connection', {
    get: () => ({
      downlink: 0.6,
      rtt: 400,
      effectiveType: '2g',
      saveData: true,
      addEventListener() {},
      removeEventListener() {},
    }),
    configurable: true,
  });
};

const EVENT_CUE_FILES = [
  'lucky-meter-meteor-whoosh.wav',
  'lucky-meter-meteor-sizzle.wav',
  'lucky-meter-meteor-burn.wav',
  'lucky-meter-lightning-strike.wav',
  'lucky-meter-silver-burst.wav',
  'lucky-meter-willow-crackle.wav',
  'mixkit-firework-whistle.mp3',
  'lucky-meter-thunder-rumble.wav',
];

function recordEntryPreparation(page) {
  return page.addInitScript(() => {
    const trace = {
      total: 0,
      settled: 0,
      skipped: 0,
      failed: 0,
      skippedLabels: [] as string[],
      deferredTotal: 0,
      deferredSettled: 0,
      deferredPending: 0,
      deferredFailed: 0,
    };
    (window as Window & { __entryPrep?: typeof trace }).__entryPrep = trace;
    const scan = () => {
      const element = document.querySelector(
        '[data-testid="lucky-meter-entry-transition"]',
      );
      if (!element) return;
      trace.total = Math.max(
        trace.total,
        Number(element.getAttribute('data-entry-total')) || 0,
      );
      trace.settled = Math.max(
        trace.settled,
        Number(element.getAttribute('data-entry-settled')) || 0,
      );
      trace.deferredTotal = Math.max(
        trace.deferredTotal,
        Number(element.getAttribute('data-entry-deferred-total')) || 0,
      );
      // Only the final, fully settled frame describes what the entry really
      // prepared. Earlier frames still contain resources that are pending.
      if (trace.total > 0 && trace.settled >= trace.total) {
        trace.skipped = Number(element.getAttribute('data-entry-skipped')) || 0;
        trace.failed = Number(element.getAttribute('data-entry-failed')) || 0;
        trace.skippedLabels = (
          element.getAttribute('data-entry-skipped-labels') ?? ''
        )
          .split(',')
          .map((label) => label.trim())
          .filter(Boolean);
        // Keep the latest snapshot's deferred values: a pre-press hover run
        // can briefly report audio skipped, and the committed entry then
        // widens it to pending before it settles. The final frame before the
        // overlay leaves is the honest settled state.
        trace.deferredSettled =
          Number(element.getAttribute('data-entry-deferred-settled')) || 0;
        trace.deferredPending =
          Number(element.getAttribute('data-entry-deferred-pending')) || 0;
        trace.deferredFailed =
          Number(element.getAttribute('data-entry-deferred-failed')) || 0;
      }
    };
    new MutationObserver(scan).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    const interval = window.setInterval(scan, 100);
    window.addEventListener('pagehide', () => window.clearInterval(interval), {
      once: true,
    });
  });
}

async function enterFromHomepage(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const cta = page
    .locator('#lucky-meter')
    .getByRole('link', { name: /Check the Lucky Meter/i })
    .first();
  await expect(cta).toBeVisible();
  await expect
    .poll(
      () =>
        cta.evaluate((element) =>
          Object.keys(element).some((key) => key.startsWith('__reactProps')),
        ),
      { timeout: 60_000 },
    )
    .toBe(true);
  await cta.click();
  await page.waitForSelector('[data-testid="lucky-meter-entry-transition"]', {
    state: 'detached',
    timeout: 120_000,
  });
  const start = page.getByTestId('lucky-meter-start');
  await expect(start).toHaveAttribute('data-ready', 'true', {
    timeout: 60_000,
  });
  return start;
}

async function runReading(page) {
  const requests = [];
  page.on('request', (request) => {
    requests.push({
      at: Date.now(),
      url: request.url(),
      type: request.resourceType(),
    });
  });

  await recordEntryPreparation(page);
  // Click as soon as Start is actionable; never wait for deferred audio first.
  const start = await enterFromHomepage(page);
  const experience = page.locator('.lucky-meter-experience');
  const audioReadyAtStart = await experience.getAttribute('data-audio-ready');
  const pressedAt = Date.now();
  await start.getByRole('button', { name: /Start My Lucky Meter/i }).click();

  // The Share control appears only when the Spark has finished and the dock is
  // ready: the real end of the reading and its finale.
  await expect(page.getByTestId('lucky-meter-share')).toBeVisible({
    timeout: 180_000,
  });
  const audioReadyAfterReading =
    await experience.getAttribute('data-audio-ready');

  const afterStart = requests
    .filter((entry) => entry.at >= pressedAt)
    .filter((entry) => !entry.url.includes('/api/'))
    .filter((entry) => !entry.url.startsWith('data:'));
  const beforeStart = requests.filter((entry) => entry.at < pressedAt);
  const entryAudio = new Set(
    beforeStart
      .filter(
        (entry) => entry.url.includes('/sounds/') || entry.url.endsWith('.mp3'),
      )
      .map((entry) => entry.url),
  );

  const preparation = await page.evaluate(
    () =>
      (
        window as Window & {
          __entryPrep?: {
            total: number;
            settled: number;
            skipped: number;
            failed: number;
            skippedLabels: string[];
            deferredTotal: number;
            deferredSettled: number;
            deferredPending: number;
            deferredFailed: number;
          };
        }
      ).__entryPrep,
  );

  return {
    afterStart,
    entryAudio,
    preparation,
    audioReadyAtStart,
    audioReadyAfterReading,
  };
}

test.describe('Lucky Meter complete entry', () => {
  // The complete reading legitimately takes longer than the 90 s `test.slow()`
  // budget on a loaded CI runner, and the Share wait below allows 180 s.
  test.beforeEach(() => test.setTimeout(240_000));

  test('prepares the whole reading before Start', async ({ page }) => {
    test.slow();
    await page.addInitScript(CAPABLE_PROFILE);

    const {
      afterStart,
      entryAudio,
      preparation,
      audioReadyAtStart,
      audioReadyAfterReading,
    } = await runReading(page);

    // The ring counted the complete entry-critical resource set: route, sky,
    // artwork and the four engine chunks, including the Spark-face warm-up.
    expect(preparation?.total).toBe(CRITICAL_TOTAL);
    expect(preparation?.settled).toBe(CRITICAL_TOTAL);
    // The sound set is one deferred resource. The overlay trace proves it was
    // declared without joining the critical ring; live state is valid at the
    // earliest Start and settles by the end of the reading without delaying it.
    expect(preparation?.deferredTotal).toBe(DEFERRED_TOTAL);
    expect(audioReadyAtStart).toMatch(/^(true|false)$/);
    expect(audioReadyAfterReading).toBe('true');

    // A skip also counts as settled. Nothing may settle that way here: the Spark
    // face really loaded, so this run did not pass on a skipped warm-up.
    expect(preparation?.skipped).toBe(0);
    expect(preparation?.failed).toBe(0);
    expect(preparation?.skippedLabels).toEqual([]);

    // The complete sound set is decoded before Start on a capable connection.
    expect(entryAudio.size).toBeGreaterThanOrEqual(14);

    // Nothing is fetched or decoded for the first time at Start. The
    // celebration still compiles its own shader programs there by design; a
    // temporary surface cannot hand them to the stage's context.
    expect(afterStart).toEqual([]);
  });

  test('keeps the entry unblocked while deferred audio never settles', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Pending-audio entry runs once.',
    );
    test.slow();
    await page.addInitScript(CAPABLE_PROFILE);
    await page.addInitScript(() => {
      const trace = {
        total: 0,
        settled: 0,
        deferredTotal: 0,
        deferredSettled: 0,
        deferredPending: 0,
        deferredFailed: 0,
        exitReason: null as string | null,
      };
      (
        window as Window & { __pendingAudioEntry?: typeof trace }
      ).__pendingAudioEntry = trace;
      const scan = () => {
        const element = document.querySelector(
          '[data-testid="lucky-meter-entry-transition"]',
        );
        if (!element) return;
        trace.total = Math.max(
          trace.total,
          Number(element.getAttribute('data-entry-total')) || 0,
        );
        trace.settled = Math.max(
          trace.settled,
          Number(element.getAttribute('data-entry-settled')) || 0,
        );
        trace.deferredTotal = Math.max(
          trace.deferredTotal,
          Number(element.getAttribute('data-entry-deferred-total')) || 0,
        );
        trace.deferredSettled =
          Number(element.getAttribute('data-entry-deferred-settled')) || 0;
        trace.deferredPending =
          Number(element.getAttribute('data-entry-deferred-pending')) || 0;
        trace.deferredFailed =
          Number(element.getAttribute('data-entry-deferred-failed')) || 0;
        trace.exitReason =
          element.getAttribute('data-entry-exit-reason') ?? trace.exitReason;
      };
      new MutationObserver(scan).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
      const interval = window.setInterval(scan, 50);
      window.addEventListener(
        'pagehide',
        () => window.clearInterval(interval),
        { once: true },
      );
    });

    // Every audio request stalls forever. Audio is deferred: the entry ring and
    // ready decision must still complete on the seven critical resources, reveal
    // the route and open the Start gate.
    await page.route(/\.(?:mp3|wav)(?:\?.*)?$/, () => {});
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const cta = page
      .locator('#lucky-meter')
      .getByRole('link', { name: /Check the Lucky Meter/i })
      .first();
    await expect(cta).toBeVisible();
    await expect
      .poll(
        () =>
          cta.evaluate((element) =>
            Object.keys(element).some((key) => key.startsWith('__reactProps')),
          ),
        { timeout: 60_000 },
      )
      .toBe(true);
    await cta.click();
    await page.waitForSelector('[data-testid="lucky-meter-entry-transition"]', {
      state: 'detached',
      timeout: 120_000,
    });
    const start = page.getByTestId('lucky-meter-start');
    await expect(start).toHaveAttribute('data-ready', 'true', {
      timeout: 60_000,
    });

    const trace = await page.evaluate(
      () =>
        (
          window as Window & {
            __pendingAudioEntry?: {
              total: number;
              settled: number;
              deferredTotal: number;
              deferredSettled: number;
              deferredPending: number;
              deferredFailed: number;
              exitReason: string | null;
            };
          }
        ).__pendingAudioEntry,
    );
    expect(trace?.total).toBe(CRITICAL_TOTAL);
    expect(trace?.settled).toBe(CRITICAL_TOTAL);
    expect(trace?.deferredTotal).toBe(DEFERRED_TOTAL);
    expect(trace?.deferredSettled).toBe(0);
    expect(trace?.deferredPending).toBe(DEFERRED_TOTAL);
    // The exit came from critical readiness, not the bounded timeout cap.
    expect(trace?.exitReason).toBe('ready');
  });

  test.describe('tablet', () => {
    test.use({
      viewport: { width: 820, height: 1180 },
      hasTouch: true,
      isMobile: false,
    });

    test('prepares and completes at tablet size', async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'desktop',
        'Tablet viewport runs once.',
      );
      test.slow();
      await page.addInitScript(CAPABLE_PROFILE);

      const {
        afterStart,
        preparation,
        audioReadyAtStart,
        audioReadyAfterReading,
      } = await runReading(page);

      expect(preparation?.total).toBe(CRITICAL_TOTAL);
      expect(preparation?.settled).toBe(CRITICAL_TOTAL);
      expect(preparation?.deferredTotal).toBe(DEFERRED_TOTAL);
      expect(audioReadyAtStart).toMatch(/^(true|false)$/);
      expect(audioReadyAfterReading).toBe('true');
      expect(afterStart).toEqual([]);
      expect(preparation?.skippedLabels).not.toContain(SPARK_FONT_LABEL);
    });
  });

  test.describe('constrained device', () => {
    test('keeps the finale ready and defers only the event cues', async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'mobile-390',
        'Constrained profile runs once.',
      );
      test.slow();
      await page.addInitScript(CONSTRAINED_PROFILE);

      const { afterStart, entryAudio, preparation } = await runReading(page);

      expect(preparation?.total).toBe(CRITICAL_TOTAL);
      expect(preparation?.settled).toBe(CRITICAL_TOTAL);
      expect(preparation?.deferredTotal).toBe(DEFERRED_TOTAL);
      // The Spark face is warmed on every tier, so a constrained run must not
      // settle it as skipped.
      expect(preparation?.skippedLabels).not.toContain(SPARK_FONT_LABEL);
      // Both finale layers are prepared even here.
      expect(
        [...entryAudio].some((url) => url.includes('lucky-meter-finale-boom')),
      ).toBe(true);
      expect(
        [...entryAudio].some((url) =>
          url.includes('lucky-meter-firework-burst'),
        ),
      ).toBe(true);

      // The only Start-time loads are the event-family cues the existing policy
      // defers on this device. No chunk, font or finale layer is fetched.
      for (const request of afterStart) {
        expect(
          EVENT_CUE_FILES.some((file) => request.url.includes(file)),
          request.url,
        ).toBe(true);
      }
    });
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('stays static and still completes the reading', async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== 'mobile-390',
        'Reduced motion runs once.',
      );
      test.slow();
      await page.addInitScript(CAPABLE_PROFILE);

      await recordEntryPreparation(page);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const cta = page
        .locator('#lucky-meter')
        .getByRole('link', { name: /Check the Lucky Meter/i })
        .first();
      await expect(cta).toBeVisible();
      await expect
        .poll(
          () =>
            cta.evaluate((element) =>
              Object.keys(element).some((key) =>
                key.startsWith('__reactProps'),
              ),
            ),
          { timeout: 60_000 },
        )
        .toBe(true);
      await cta.click();

      const overlay = page.getByTestId('lucky-meter-entry-transition');
      await expect(overlay).toBeVisible({ timeout: 60_000 });
      const motion = await overlay.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          animation: style.animationName,
          transition: style.transitionDuration,
        };
      });
      expect(motion.animation).toBe('none');
      // Chromium reports a zero duration as 1e-06s.
      expect(Number.parseFloat(motion.transition) || 0).toBeLessThanOrEqual(
        0.001,
      );

      await expect(overlay).toHaveCount(0, { timeout: 120_000 });
      const start = page.getByTestId('lucky-meter-start');
      await expect(start).toHaveAttribute('data-ready', 'true', {
        timeout: 60_000,
      });
      await start
        .getByRole('button', { name: /Start My Lucky Meter/i })
        .click();
      await expect(page.getByTestId('lucky-meter-share')).toBeVisible({
        timeout: 180_000,
      });
    });
  });
});
