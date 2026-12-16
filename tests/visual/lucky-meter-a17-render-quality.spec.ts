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
  test('renders the meter at native-density class on a 4 GB, 3x phone', async ({
    browser,
  }) => {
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
        memory:
          (navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
          null,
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
      // The 3x software-WebGL canvas takes longer than 30 s on this host; the
      // budget is widened without changing any density or composition assertion.
      await expect(ring).toHaveAttribute('data-meter-renderer', 'three', {
        timeout: 60_000,
      });
      await expect(page.getByTestId('lucky-meter-fallback')).toHaveCount(0, {
        timeout: 60_000,
      });
      await expect(ring).toHaveAttribute('data-pointer', '7.5');
      await expect(ring).toHaveAttribute('data-chamber-count', '12');
      await expect(page.getByTestId('lucky-meter-pointer')).toHaveAttribute(
        'data-position',
        '7.5',
      );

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

  /**
   * A live density change with an unchanged canvas CSS box. Chromium does not
   * emit a JavaScript event for a CDP DPR override, so this test defines the
   * reported ratio and dispatches the window resize the stage listens to. It
   * proves the code path and the unchanged composition; it does not prove that
   * a browser emits the event on a real monitor move or zoom. Those cases need
   * physical-device verification.
   */
  test('follows a live density change without changing the composition', async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'en-CA',
    });

    const page = await context.newPage();
    try {
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

      const ring = page.getByTestId('lucky-meter-ring');
      await expect(ring).toHaveAttribute('data-meter-renderer', 'three', {
        timeout: 30_000,
      });
      await expect(page.getByTestId('lucky-meter-fallback')).toHaveCount(0, {
        timeout: 30_000,
      });
      await waitForStart(page);

      const measure = () =>
        page.evaluate(() => {
          const canvas = document.querySelector<HTMLCanvasElement>(
            '[data-testid="lucky-meter-canvas"]',
          );
          const meter = document.querySelector<HTMLElement>(
            '[data-testid="lucky-meter-ring"]',
          );
          if (!canvas || !meter) return null;
          return {
            dpr: window.devicePixelRatio,
            width: canvas.width,
            height: canvas.height,
            cssWidth: canvas.clientWidth,
            cssHeight: canvas.clientHeight,
            ratioX: canvas.width / Math.max(1, canvas.clientWidth),
            ratioY: canvas.height / Math.max(1, canvas.clientHeight),
            renderer: meter.getAttribute('data-meter-renderer'),
            chamberCount: Number(meter.getAttribute('data-chamber-count')),
            fallback: document.querySelectorAll(
              '[data-testid="lucky-meter-fallback"]',
            ).length,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
          };
        });

      // Align the buffer with the settled CSS box before the ratio changes, so
      // both measurements describe the same box.
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
      const before = await measure();
      expect(before).not.toBeNull();
      expect(before?.dpr).toBe(1);
      expect(before?.ratioX ?? 0).toBeGreaterThanOrEqual(0.95);
      expect(before?.ratioX ?? 0).toBeLessThanOrEqual(1.05);
      expect(before?.ratioY ?? 0).toBeGreaterThanOrEqual(0.95);
      expect(before?.ratioY ?? 0).toBeLessThanOrEqual(1.05);

      await page.evaluate(() => {
        Object.defineProperty(window, 'devicePixelRatio', {
          configurable: true,
          get: () => 2,
        });
        window.dispatchEvent(new Event('resize'));
      });

      await expect
        .poll(async () => (await measure())?.ratioX ?? 0, { timeout: 10_000 })
        .toBeGreaterThanOrEqual(1.9);

      const after = await measure();
      expect(after).not.toBeNull();
      expect(after?.ratioX ?? 0).toBeLessThanOrEqual(2.1);
      expect(after?.ratioY ?? 0).toBeGreaterThanOrEqual(1.9);
      expect(after?.ratioY ?? 0).toBeLessThanOrEqual(2.1);
      expect(
        Math.abs((after?.ratioX ?? 0) - (after?.ratioY ?? 0)),
      ).toBeLessThan(0.1);
      expect(after?.width ?? 0).toBeGreaterThanOrEqual(
        (before?.width ?? 0) * 1.8,
      );
      expect(after?.height ?? 0).toBeGreaterThanOrEqual(
        (before?.height ?? 0) * 1.8,
      );
      expect(after?.cssWidth).toBe(before?.cssWidth);
      expect(after?.cssHeight).toBe(before?.cssHeight);
      expect(after?.renderer).toBe('three');
      expect(after?.chamberCount).toBe(12);
      expect(after?.fallback).toBe(0);
      expect(after?.overflow).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });

  test('a constrained phone keeps the live Three scene, fixed pointer and twelve chambers', async ({
    browser,
  }) => {
    test.slow();
    const context = await browser.newContext({
      viewport: { width: 360, height: 780 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      locale: 'en-CA',
    });

    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', {
        value: 2,
        configurable: true,
      });
      Object.defineProperty(navigator, 'hardwareConcurrency', {
        value: 2,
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
    });

    const page = await context.newPage();
    try {
      await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });

      const environment = await page.evaluate(() => ({
        dpr: window.devicePixelRatio,
        innerWidth: window.innerWidth,
        memory:
          (navigator as Navigator & { deviceMemory?: number }).deviceMemory ??
          null,
        cores: navigator.hardwareConcurrency,
        saveData: (
          navigator as Navigator & { connection?: { saveData?: boolean } }
        ).connection?.saveData,
      }));
      expect(environment).toMatchObject({
        dpr: 2,
        innerWidth: 360,
        memory: 2,
        cores: 2,
        saveData: true,
      });

      const ring = page.getByTestId('lucky-meter-ring');
      // The constrained tier uses the reduced shaders and fewest lights, but
      // it still renders the real Three scene rather than the CSS fallback.
      await expect(ring).toHaveAttribute('data-meter-renderer', 'three', {
        timeout: 60_000,
      });
      await expect(page.getByTestId('lucky-meter-fallback')).toHaveCount(0, {
        timeout: 60_000,
      });
      await expect(ring).toHaveAttribute('data-pointer', '7.5');
      await expect(ring).toHaveAttribute('data-chamber-count', '12');
      await expect(page.getByTestId('lucky-meter-pointer')).toHaveAttribute(
        'data-position',
        '7.5',
      );
      await waitForStart(page);

      const state = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>(
          '[data-testid="lucky-meter-canvas"]',
        );
        const meter = document.querySelector<HTMLElement>(
          '[data-testid="lucky-meter-ring"]',
        );
        if (!canvas || !meter) return null;
        return {
          width: canvas.width,
          height: canvas.height,
          cssWidth: canvas.clientWidth,
          cssHeight: canvas.clientHeight,
          renderer: meter.getAttribute('data-meter-renderer'),
          pointer: meter.getAttribute('data-pointer'),
          chambers: Number(meter.getAttribute('data-chamber-count')),
          overflow: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      expect(state).not.toBeNull();
      expect(state?.renderer).toBe('three');
      expect(state?.pointer).toBe('7.5');
      expect(state?.chambers).toBe(12);
      expect(state?.cssWidth ?? 0).toBeGreaterThan(250);
      expect(state?.cssHeight ?? 0).toBeGreaterThan(250);
      // The 2x phone stays inside the established 3x ceiling and never gets an
      // upscale or an unreadable sub-1x buffer.
      const ratioX = (state?.width ?? 0) / (state?.cssWidth ?? 1);
      const ratioY = (state?.height ?? 0) / (state?.cssHeight ?? 1);
      expect(ratioX).toBeGreaterThanOrEqual(0.95);
      expect(ratioX).toBeLessThanOrEqual(2.1);
      expect(ratioY).toBeGreaterThanOrEqual(0.95);
      expect(ratioY).toBeLessThanOrEqual(2.1);
      expect(Math.abs(ratioX - ratioY)).toBeLessThan(0.1);
      expect(state?.overflow ?? 1).toBeLessThanOrEqual(1);
    } finally {
      await context.close();
    }
  });
});
