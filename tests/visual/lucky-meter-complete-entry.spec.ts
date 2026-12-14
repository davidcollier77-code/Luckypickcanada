import { expect, test } from '@playwright/test';

/**
 * The complete prepared entry.
 *
 * The homepage press must prepare the whole reading, not only the arrival:
 * the celebration's wrapper chunk, the Spark's italic face and the sound cues
 * the reading can reach. These tests press Start and run the full reveal and
 * finale, then check what still had to load.
 *
 * A capable profile must start the reading with no new asset request at all.
 * A constrained profile may defer the six event-family cues to Start — the
 * existing fallback — but must still prepare both finale layers and finish.
 *
 * A skipped resource counts as settled, so `settled` alone cannot prove the
 * font warm-up ran. The transition reports the labels it skipped, and every
 * full-flow test requires the Spark face to be absent from that list.
 */

const SPARK_FONT_LABEL = 'lucky-meter sparkFont engine';

const CAPABLE_PROFILE = () => {
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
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
  Object.defineProperty(navigator, 'deviceMemory', { get: () => 2, configurable: true });
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true });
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
  'dragon-studio-whoosh-cinematic-376875.mp3',
  'mixkit-cinematic-impact.mp3',
  'mixkit-magical-impact.mp3',
  'mixkit-firework-crackle.mp3',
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
    };
    (window as Window & { __entryPrep?: typeof trace }).__entryPrep = trace;
    const scan = () => {
      const element = document.querySelector(
        '[data-testid="lucky-meter-entry-transition"]',
      );
      if (!element) return;
      trace.total = Math.max(trace.total, Number(element.getAttribute('data-entry-total')) || 0);
      trace.settled = Math.max(
        trace.settled,
        Number(element.getAttribute('data-entry-settled')) || 0,
      );
      // Only the final, fully settled frame describes what the entry really
      // prepared. Earlier frames still contain resources that are pending.
      if (trace.total > 0 && trace.settled >= trace.total) {
        trace.skipped = Number(element.getAttribute('data-entry-skipped')) || 0;
        trace.failed = Number(element.getAttribute('data-entry-failed')) || 0;
        trace.skippedLabels = (element.getAttribute('data-entry-skipped-labels') ?? '')
          .split(',')
          .map((label) => label.trim())
          .filter(Boolean);
      }
    };
    new MutationObserver(scan).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    setInterval(scan, 100);
  });
}

async function enterFromHomepage(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const cta = page
    .locator('#lucky-meter')
    .getByRole('link', { name: /Check Luck Generator/i })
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
  await expect(start).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
  return start;
}

async function runReading(page) {
  const requests = [];
  page.on('request', (request) => {
    requests.push({ at: Date.now(), url: request.url(), type: request.resourceType() });
  });

  await recordEntryPreparation(page);
  const start = await enterFromHomepage(page);
  const pressedAt = Date.now();
  await start.getByRole('button', { name: /Start My Lucky Meter/i }).click();

  // The Share control appears only when the Spark has finished and the dock is
  // ready: the real end of the reading and its finale.
  await expect(page.getByTestId('lucky-meter-share')).toBeVisible({ timeout: 180_000 });

  const afterStart = requests
    .filter((entry) => entry.at >= pressedAt)
    .filter((entry) => !entry.url.includes('/api/'))
    .filter((entry) => !entry.url.startsWith('data:'));
  const beforeStart = requests.filter((entry) => entry.at < pressedAt);
  const entryAudio = new Set(
    beforeStart
      .filter((entry) => entry.url.includes('/sounds/') || entry.url.endsWith('.mp3'))
      .map((entry) => entry.url),
  );

  const preparation = await page.evaluate(
    () =>
      (window as Window & {
        __entryPrep?: {
          total: number;
          settled: number;
          skipped: number;
          failed: number;
          skippedLabels: string[];
        };
      }).__entryPrep,
  );

  return { afterStart, entryAudio, preparation };
}

test.describe('Lucky Meter complete entry', () => {
  // The complete reading legitimately takes longer than the 90 s `test.slow()`
  // budget on a loaded CI runner, and the Share wait below allows 180 s.
  test.beforeEach(() => test.setTimeout(240_000));

  test('prepares the whole reading before Start', async ({ page }) => {
    test.slow();
    await page.addInitScript(CAPABLE_PROFILE);

    const { afterStart, entryAudio, preparation } = await runReading(page);

    // The ring counted the complete resource set: route, sky, artwork, audio and
    // the four engine chunks, including the Spark-face warm-up.
    expect(preparation?.total).toBe(8);
    expect(preparation?.settled).toBe(8);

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

  test.describe('tablet', () => {
    test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: false });

    test('prepares and completes at tablet size', async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'Tablet viewport runs once.');
      test.slow();
      await page.addInitScript(CAPABLE_PROFILE);

      const { afterStart, preparation } = await runReading(page);

      expect(preparation?.total).toBe(8);
      expect(afterStart).toEqual([]);
      expect(preparation?.skippedLabels).not.toContain(SPARK_FONT_LABEL);
    });
  });

  test.describe('constrained device', () => {
    test('keeps the finale ready and defers only the event cues', async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile-390', 'Constrained profile runs once.');
      test.slow();
      await page.addInitScript(CONSTRAINED_PROFILE);

      const { afterStart, entryAudio, preparation } = await runReading(page);

      expect(preparation?.total).toBe(8);
      // The Spark face is warmed on every tier, so a constrained run must not
      // settle it as skipped.
      expect(preparation?.skippedLabels).not.toContain(SPARK_FONT_LABEL);
      // Both finale layers are prepared even here.
      expect([...entryAudio].some((url) => url.includes('lucky-meter-finale-boom'))).toBe(true);
      expect([...entryAudio].some((url) => url.includes('fireworks-1-94483'))).toBe(true);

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

    test('stays static and still completes the reading', async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== 'mobile-390', 'Reduced motion runs once.');
      test.slow();
      await page.addInitScript(CAPABLE_PROFILE);

      await recordEntryPreparation(page);
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const cta = page
        .locator('#lucky-meter')
        .getByRole('link', { name: /Check Luck Generator/i })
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

      const overlay = page.getByTestId('lucky-meter-entry-transition');
      await expect(overlay).toBeVisible({ timeout: 60_000 });
      const motion = await overlay.evaluate((element) => {
        const style = getComputedStyle(element);
        return { animation: style.animationName, transition: style.transitionDuration };
      });
      expect(motion.animation).toBe('none');
      // Chromium reports a zero duration as 1e-06s.
      expect(Number.parseFloat(motion.transition) || 0).toBeLessThanOrEqual(0.001);

      await expect(overlay).toHaveCount(0, { timeout: 120_000 });
      const start = page.getByTestId('lucky-meter-start');
      await expect(start).toHaveAttribute('data-ready', 'true', { timeout: 60_000 });
      await start.getByRole('button', { name: /Start My Lucky Meter/i }).click();
      await expect(page.getByTestId('lucky-meter-share')).toBeVisible({ timeout: 180_000 });
    });
  });
});
