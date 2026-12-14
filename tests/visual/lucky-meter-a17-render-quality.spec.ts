import { expect, test } from '@playwright/test';
import { waitForStart } from './helpers/lucky-meter-state';

/**
 * The reviewed handset: Samsung Galaxy A17 5G (SM-A176W), 1080 x 2340 Super
 * AMOLED, 360 x 780 CSS px at device pixel ratio 3, coarse pointer, eight cores
 * and 4 GB of RAM as the Device Memory API reports it.
 *
 * The committed mobile projects run at deviceScaleFactor 1, where the meter
 * already resolves the high tier at 1x, so they cannot see a phone whose 3x
 * density and memory hint used to force the balanced tier. This spec owns its
 * context and pins the two hints the browser cannot emulate, then measures the
 * drawing buffer the visitor would actually receive.
 *
 * It asserts selection and density only. Frame time, thermals and shader
 * compilation are hardware properties that require the physical phone; this
 * host renders WebGL in software.
 */
test.describe('Galaxy A17 5G render quality', () => {
  test('renders the meter at native-density class on a 4 GB, 3x phone', async ({ browser }) => {
    test.slow();
    const context = await browser.newContext({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'en-CA',
    });

    await context.addInitScript(() => {
      // Chromium desktop reports 8. The reviewed phone reports 4, and the
      // Device Memory API cannot express 6 either: it rounds to a power of two.
      Object.defineProperty(navigator, 'deviceMemory', {
        value: 4,
        configurable: true,
      });
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        value: 8,
        configurable: true,
      });
    });

    const page = await context.newPage();
    try {
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

      // The emulation must actually be the reviewed shape before its result is
      // trusted. A silent loss of deviceScaleFactor would turn this check into a
      // duplicate of the existing 1x mobile projects.
      const environment = await page.evaluate(() => ({
        dpr: window.devicePixelRatio,
        innerWidth: window.innerWidth,
        coarse: window.matchMedia('(pointer: coarse)').matches,
        memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
        cores: navigator.hardwareConcurrency,
      }));
      expect(environment).toMatchObject({
        dpr: 3,
        innerWidth: 360,
        coarse: true,
        memory: 4,
        cores: 8,
      });

      const ring = page.getByTestId('lucky-meter-ring');
      // Read the renderer and its diagnosis together. If a timing bound fires,
      // the failure names the fallback path instead of reporting only that the
      // renderer was not `three`.
      await expect
        .poll(
          () =>
            ring.evaluate((element) => ({
              renderer: element.getAttribute('data-meter-renderer'),
              reason: element.getAttribute('data-meter-renderer-reason'),
            })),
          { timeout: 30_000 },
        )
        .toEqual({ renderer: 'three', reason: null });
      await expect(page.getByTestId('lucky-meter-fallback')).toHaveCount(0, {
        timeout: 30_000,
      });

      // The arrival finishes here, so the stage is no longer mid-transform and
      // the width comparison below is a settled measurement rather than a frame
      // of the entrance.
      await waitForStart(page);

      const canvas = await page.evaluate(() => {
        const element = document.querySelector<HTMLCanvasElement>(
          '[data-testid="lucky-meter-canvas"]',
        );
        if (!element) return null;
        return {
          width: element.width,
          height: element.height,
          cssWidth: element.clientWidth,
          cssHeight: element.clientHeight,
        };
      });

      expect(canvas).not.toBeNull();
      expect(canvas?.cssWidth ?? 0).toBeGreaterThan(250);
      expect(canvas?.cssHeight ?? 0).toBeGreaterThan(250);

      const ratioX = (canvas?.width ?? 0) / (canvas?.cssWidth ?? 1);
      const ratioY = (canvas?.height ?? 0) / (canvas?.cssHeight ?? 1);

      // The regression was a 1.6x cap (a 1.875x upscale). Native-density class
      // is 2.4x or better even if a residual entrance transform shortens the
      // measured rectangle slightly.
      expect(ratioX).toBeGreaterThanOrEqual(2.4);
      expect(ratioX).toBeLessThanOrEqual(3.1);
      expect(ratioY).toBeGreaterThanOrEqual(2.4);
      expect(ratioY).toBeLessThanOrEqual(3.1);
      expect(Math.abs(ratioX - ratioY)).toBeLessThan(0.1);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });
});
