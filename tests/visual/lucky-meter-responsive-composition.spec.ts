import { expect, test } from '@playwright/test';
import {
  SEASONS,
  SEASON_DATES,
  STORAGE_KEY,
  buildState,
  pinNoon,
  seasonColour,
  seed,
  startReveal,
  waitForStart,
} from './helpers/lucky-meter-state';

/**
 * Daily Resonance composition coverage: every measured viewport (desktop,
 * tablet, landscape phone, 320 px and the common phone widths) plus the opt-in
 * visual-evidence capture.
 *
 * Each layout test sets its own viewport with `page.setViewportSize`, so this
 * file runs its explicit viewport matrix once on the desktop project and does
 * not depend on the cinematic suite. One self-contained check creates mobile
 * contexts with `isMobile`/`hasTouch` so mobile emulation coverage is retained
 * without repeating the entire matrix for every project. Opt-in capture mode
 * (`LUCKY_METER_CAPTURE=1`) runs this file in every project so each project's
 * visual-evidence screenshots are still written.
 */
test.describe('production responsive composition', () => {
  test('desktop finished state keeps both destinations on the instrument', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('.lucky-meter-content')).toHaveCSS(
      'flex-direction',
      'column',
    );

    const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
    const colour = await page.getByTestId('lucky-colour-panel').boundingBox();
    const number = await page.getByTestId('lucky-number-panel').boundingBox();
    expect(stage).not.toBeNull();
    expect(colour).not.toBeNull();
    expect(number).not.toBeNull();
    // The plaque is its own destination beside the bowl, never stacked under it,
    // and both readings stay inside the viewport.
    expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
    expect(number!.x + number!.width).toBeLessThanOrEqual(1440);
    expect(colour!.x).toBeGreaterThanOrEqual(0);
    expect(colour!.y + colour!.height).toBeLessThanOrEqual(900);
    expect(number!.y + number!.height).toBeLessThanOrEqual(900);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(1440);
  });

  test('tablet finished state keeps one readable column without overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('.lucky-meter-content')).toHaveCSS(
      'flex-direction',
      'column',
    );

    const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
    const colour = await page.getByTestId('lucky-colour-panel').boundingBox();
    const number = await page.getByTestId('lucky-number-panel').boundingBox();
    expect(stage).not.toBeNull();
    expect(stage!.width).toBeGreaterThanOrEqual(400);
    expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
    expect(colour!.y + colour!.height).toBeLessThanOrEqual(1180);
    expect(number!.y + number!.height).toBeLessThanOrEqual(1180);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(820);
  });

  test('landscape phone keeps both destinations inside the short viewport', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('.lucky-meter-content')).toHaveCSS(
      'flex-direction',
      'column',
    );

    const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
    const colour = await page.getByTestId('lucky-colour-panel').boundingBox();
    const number = await page.getByTestId('lucky-number-panel').boundingBox();
    expect(stage).not.toBeNull();
    expect(colour).not.toBeNull();
    expect(number).not.toBeNull();
    // Both readings are reachable without scrolling: the colour and the number
    // sit inside the 390 px viewport, the instrument itself ends above the fold,
    // and the two destinations stay side by side rather than stacked.
    expect(colour!.y).toBeGreaterThanOrEqual(0);
    expect(number!.y).toBeGreaterThanOrEqual(0);
    expect(colour!.y + colour!.height).toBeLessThanOrEqual(390);
    expect(number!.y + number!.height).toBeLessThanOrEqual(390);
    expect(stage!.y + stage!.height).toBeLessThanOrEqual(390);
    expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
    expect(colour!.x).toBeGreaterThanOrEqual(stage!.x);
    expect(number!.x + number!.width).toBeLessThanOrEqual(
      stage!.x + stage!.width,
    );
    expect(colour!.y).toBeGreaterThanOrEqual(stage!.y);
    expect(stage!.width).toBeLessThanOrEqual(844);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(844);
  });

  test('320 px phone stacks the instrument without clipping or overlap', async ({
    page,
  }) => {
    // This test waits up to 15 s for the arrival gate and then up to 20 s for
    // the Spark, so its own waits can reach 35 s before it measures anything.
    // A loaded shard put it over the default 30 s budget while it was still
    // reading boxes (run 46766742555), so it carries its own budget instead of
    // failing mid-measurement. No wait or assertion is shortened.
    test.slow();
    await page.setViewportSize({ width: 320, height: 568 });
    await pinNoon(page);
    await seed(page, buildState({ tierId: 'high', started: true }));

    await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator('.lucky-meter-content')).toHaveCSS(
      'flex-direction',
      'column',
    );
    // The Spark is part of the finished dock; wait for it before measuring.
    await expect(page.getByTestId('lucky-spark-finale')).toBeVisible({
      timeout: 20_000,
    });

    const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
    const colour = await page.getByTestId('lucky-colour-panel').boundingBox();
    const number = await page.getByTestId('lucky-number-panel').boundingBox();
    const dock = await page.getByTestId('lucky-meter-dock').boundingBox();
    const spark = await page.getByTestId('lucky-spark-finale').boundingBox();
    expect(stage).not.toBeNull();
    expect(dock).not.toBeNull();
    expect(spark).not.toBeNull();
    expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
    expect(stage!.x).toBeGreaterThanOrEqual(0);
    expect(stage!.x + stage!.width).toBeLessThanOrEqual(320);
    // The corner controls stop above the Spark, and the Spark above the meter.
    expect(spark!.y).toBeGreaterThanOrEqual(dock!.y + dock!.height);
    expect(stage!.y).toBeGreaterThan(spark!.y + spark!.height);
    // The short phone keeps both destinations above the fold: the instrument
    // is scaled from the remaining width, so neither reading is ever clipped.
    expect(colour!.y).toBeGreaterThanOrEqual(0);
    expect(number!.y).toBeGreaterThanOrEqual(0);
    expect(colour!.y + colour!.height).toBeLessThanOrEqual(568);
    expect(number!.y + number!.height).toBeLessThanOrEqual(568);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
  });

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 412, height: 915 },
    { width: 430, height: 932 },
  ]) {
    test(`${viewport.width} px phone keeps both destinations inside the viewport`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await pinNoon(page);
      await seed(page, buildState({ tierId: 'high', started: true }));

      await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.locator('.lucky-meter-content')).toHaveCSS(
        'flex-direction',
        'column',
      );

      const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
      const colour = await page.getByTestId('lucky-colour-panel').boundingBox();
      const number = await page.getByTestId('lucky-number-panel').boundingBox();
      expect(stage).not.toBeNull();
      expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
      expect(number!.y + number!.height).toBeLessThanOrEqual(viewport.height);
      expect(colour!.y + colour!.height).toBeLessThanOrEqual(viewport.height);
      expect(stage!.x).toBeGreaterThanOrEqual(0);
      expect(stage!.x + stage!.width).toBeLessThanOrEqual(viewport.width);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(viewport.width);
    });
  }

  test('mobile-emulated 390 and 412 px contexts keep both destinations inside the viewport', async ({
    browser,
  }) => {
    test.slow();
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 412, height: 915 },
    ]) {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        colorScheme: 'dark',
        locale: 'en-CA',
      });
      const page = await context.newPage();
      try {
        await pinNoon(page);
        await seed(page, buildState({ tierId: 'high', started: true }));

        await expect(page.getByTestId('lucky-meter-home')).toBeVisible({
          timeout: 15_000,
        });
        await expect(page.locator('.lucky-meter-content')).toHaveCSS(
          'flex-direction',
          'column',
        );

        const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
        const colour = await page
          .getByTestId('lucky-colour-panel')
          .boundingBox();
        const number = await page
          .getByTestId('lucky-number-panel')
          .boundingBox();
        expect(stage).not.toBeNull();
        expect(colour).not.toBeNull();
        expect(number).not.toBeNull();
        expect(number!.x).toBeGreaterThan(colour!.x + colour!.width);
        expect(number!.y + number!.height).toBeLessThanOrEqual(viewport.height);
        expect(colour!.y + colour!.height).toBeLessThanOrEqual(viewport.height);
        expect(stage!.x).toBeGreaterThanOrEqual(0);
        expect(stage!.x + stage!.width).toBeLessThanOrEqual(viewport.width);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(viewport.width);
      } finally {
        await context.close();
      }
    }
  });
});

test.describe('ready state Start visibility across viewports', () => {
  test('laptop ready state keeps Start visible, focusable and usable at 1280×720 and 1366×768', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1366, height: 768 },
    ]) {
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 1,
        colorScheme: 'dark',
        locale: 'en-CA',
      });
      const page = await context.newPage();
      try {
        await pinNoon(page);
        await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
        const start = await waitForStart(page);
        const slot = page.getByTestId('lucky-meter-start');

        await expect(start).toBeVisible();
        await expect(start).toBeEnabled();
        await expect(start).toHaveAttribute('tabindex', '0');
        await expect(slot).toBeInViewport();

        const box = await start.boundingBox();
        expect(
          box,
          `${viewport.width}×${viewport.height} Start box`,
        ).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);

        await expect(page.locator('html')).toHaveAttribute(
          'data-lucky-meter-scroll-locked',
          'true',
        );
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(viewport.width);

        await start.focus();
        await expect(start).toBeFocused();
        await startReveal(page);
      } finally {
        await context.close();
      }
    }
  });

  test('ready layout stays intact on larger desktops and phones', async ({
    browser,
  }) => {
    test.setTimeout(360_000);
    const desktops = [
      { width: 1024, height: 768, stageWidth: 429.4, stageY: 104.5 },
      { width: 1440, height: 900, stageWidth: 512, stageY: 116.2 },
      { width: 1920, height: 1080, stageWidth: 512, stageY: 206.2 },
    ];
    for (const viewport of desktops) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        colorScheme: 'dark',
        locale: 'en-CA',
      });
      const page = await context.newPage();
      try {
        await pinNoon(page);
        await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
        const start = await waitForStart(page);
        const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
        const box = await start.boundingBox();
        expect(stage).not.toBeNull();
        expect(box).not.toBeNull();
        expect(
          Math.abs(stage!.width - viewport.stageWidth),
        ).toBeLessThanOrEqual(1.5);
        expect(Math.abs(stage!.y - viewport.stageY)).toBeLessThanOrEqual(2);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
        await expect(page.locator('html')).toHaveAttribute(
          'data-lucky-meter-scroll-locked',
          'true',
        );
      } finally {
        await context.close();
      }
    }

    const phones = [
      { width: 390, height: 844, stageWidth: 358.8, stageY: 208.8 },
      { width: 412, height: 915, stageWidth: 379, stageY: 210.7 },
    ];
    for (const viewport of phones) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        colorScheme: 'dark',
        locale: 'en-CA',
      });
      const page = await context.newPage();
      try {
        await pinNoon(page);
        await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
        const start = await waitForStart(page);
        const stage = await page.getByTestId('lucky-meter-ring').boundingBox();
        const box = await start.boundingBox();
        expect(stage).not.toBeNull();
        expect(box).not.toBeNull();
        expect(
          Math.abs(stage!.width - viewport.stageWidth),
        ).toBeLessThanOrEqual(2);
        expect(Math.abs(stage!.y - viewport.stageY)).toBeLessThanOrEqual(2);
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(viewport.width);
      } finally {
        await context.close();
      }
    }
  });
});

test.describe('Daily Resonance visual evidence', () => {
  // Opt-in only. Set LUCKY_METER_CAPTURE=1 to refresh the before/after pack.
  test.skip(
    process.env.LUCKY_METER_CAPTURE !== '1',
    'Set LUCKY_METER_CAPTURE=1 to write visual evidence screenshots.',
  );

  test('captures the arrival and each seasonal result', async ({
    page,
  }, testInfo) => {
    // Four complete seasonal rituals run in one capture; each is close to a
    // minute, so the default timeout cannot cover the set. This is a fixed
    // capture budget, not untrusted input.
    test.setTimeout(330_000);
    const directory = 'test-results/lucky-meter-dimensional-20261123/after';
    const prefix = testInfo.project.name;

    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'true',
      {
        timeout: 12_000,
      },
    );
    await page.screenshot({ path: `${directory}/${prefix}-welcome.png` });

    for (const season of SEASONS) {
      const colour = seasonColour(season, 6);
      const dateKey = SEASON_DATES[season].slice(0, 10);
      await page.clock.setFixedTime(new Date(SEASON_DATES[season]));
      await page.addInitScript(
        ([key, value]) => window.localStorage.setItem(key, value),
        [
          STORAGE_KEY,
          JSON.stringify(
            buildState({
              tierId: 'medium',
              season,
              colour,
              started: true,
              dateKey,
            }),
          ),
        ],
      );
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(page.getByTestId('lucky-spark-finale')).toHaveAttribute(
        'data-state',
        'written',
      );
      await expect(page.getByTestId('lucky-colour-panel')).toContainText(
        colour.name,
      );
      await expect(page.getByTestId('lucky-colour-panel')).not.toContainText(
        colour.hex,
      );
      await page.screenshot({ path: `${directory}/${prefix}-${season}.png` });
    }
  });

  test('captures the dimensional meter beats', async ({ page }, testInfo) => {
    test.slow();
    const directory = 'test-results/lucky-meter-dimensional-20261123';
    const prefix = testInfo.project.name;

    await pinNoon(page);
    await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'true',
      {
        timeout: 30_000,
      },
    );
    await page.screenshot({ path: `${directory}/${prefix}-arrival.png` });

    await startReveal(page);

    await page.waitForFunction(
      () => {
        const vessel = document.querySelector(
          '[data-testid="lucky-colour-panel"]',
        );
        return (
          vessel?.getAttribute('data-vessel-phase') === 'filling' &&
          Number(vessel.getAttribute('data-vessel-fill') ?? 0) >= 0.35
        );
      },
      null,
      { timeout: 30_000 },
    );
    await page.screenshot({ path: `${directory}/${prefix}-fill.png` });

    await page.waitForFunction(
      () => {
        const vessel = document.querySelector(
          '[data-testid="lucky-colour-panel"]',
        );
        const ring = document.querySelector('[data-testid="lucky-meter-ring"]');
        const reveal = Number(ring?.getAttribute('data-number-reveal') ?? 0);
        return (
          vessel?.getAttribute('data-vessel-phase') === 'transferring' &&
          reveal > 0.25 &&
          reveal < 0.95
        );
      },
      null,
      { timeout: 30_000 },
    );
    await page.screenshot({ path: `${directory}/${prefix}-transfer.png` });

    await expect(page.getByTestId('lucky-meter-dock')).toBeVisible({
      timeout: 90_000,
    });
    // The clock chip lands with the Spark's final line, a few seconds after
    // the dock itself; the capture waits for that beat instead of racing it.
    await expect(page.getByTestId('lucky-meter-countdown')).toBeVisible({
      timeout: 60_000,
    });
    await page.screenshot({ path: `${directory}/${prefix}-dock.png` });
  });
});
