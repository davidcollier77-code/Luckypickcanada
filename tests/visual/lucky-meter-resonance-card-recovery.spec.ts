import { expect, test } from '@playwright/test';
import { seed } from './helpers/lucky-meter-state';
import {
  BOUNDARY_FIVE,
  CONTEXT_LOSS_ROUTE,
  CONTEXT_LOSS_WORKER_QUERY,
  EXPENSIVE_WORKER_QUERY,
  beginMainThreadProbe,
  expectHomeNavigationWithoutReload,
  fixDate,
  installCardWorkerTracker,
  installWorkerContextLossRoute,
  installWorkerExpensiveReadbackRoute,
  readCardWorkers,
  readMainThreadProbe,
  seedState,
  waitForWorkerStage,
} from './helpers/lucky-meter-resonance-card';

test.describe('Resonance Card', () => {
  test('cancels during preparation, aborts generation and leaves no offscreen host', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const originalLoad = document.fonts.load.bind(document.fonts);
      Object.defineProperty(document.fonts, 'load', {
        configurable: true,
        value: async (...args: Parameters<typeof document.fonts.load>) => {
          const result = await originalLoad(...args);
          await new Promise((resolve) => {
            setTimeout(resolve, 3000);
          });
          return result;
        },
      });
    });
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await share.click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('resonance-share-cancel')).toBeEnabled();
    await page.getByTestId('resonance-share-cancel').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.waitForTimeout(3300);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(share).toBeFocused();
  });

  test('keeps preparing past 15 seconds and succeeds within the 60 second window', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Slow-window timing runs once on desktop.',
    );
    test.setTimeout(150_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function delayedToBlob(
        this: HTMLCanvasElement,
        callback: BlobCallback,
        type?: string,
        quality?: any,
      ) {
        if (this.width === 1200 && this.height === 1500) {
          window.setTimeout(
            () => originalToBlob.call(this, callback, type, quality),
            12000,
          );
          return;
        }
        return originalToBlob.call(this, callback, type, quality);
      };
    });
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const startedAt = Date.now();
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const loading = page.getByTestId('resonance-share-loading');
    await expect(loading).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('resonance-share-cancel')).toBeEnabled();
    await expect(loading).toContainText(
      'Still preparing your Resonance Card…',
      { timeout: 40_000 },
    );
    expect(await loading.innerText()).not.toMatch(/\d+\s*%/);
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    const elapsedMs = Date.now() - startedAt;
    expect(elapsedMs).toBeGreaterThanOrEqual(15_000);
    expect(elapsedMs).toBeLessThan(60_000);
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('reports fonts, WebGL, asset and context-loss failures and recovers with Retry', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Stage-failure matrix runs on desktop.',
    );
    test.setTimeout(240_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const dialog = page.getByRole('dialog');
    const error = page.getByTestId('resonance-share-error');
    const image = page.getByTestId('resonance-share-image');

    await page.evaluate(() => {
      const fonts = document.fonts as any;
      const w = window as any;
      w.__originalFontLoad = fonts.load.bind(fonts);
      Object.defineProperty(fonts, 'load', {
        configurable: true,
        value: async () => {
          throw new Error('font blocked');
        },
      });
    });
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute('data-error-code', 'fonts-unavailable');
    await expect(error).toHaveAttribute('data-error-detail', /font blocked/);
    await expect(error).toContainText('The card fonts could not be loaded.');
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(image).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const fonts = document.fonts as any;
      Object.defineProperty(fonts, 'load', {
        configurable: true,
        value: (window as any).__originalFontLoad,
      });
    });
    await page.getByTestId('resonance-share-retry').click();
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(share).toBeFocused();

    await page.evaluate(() => {
      const w = window as any;
      w.__NativeWebGLRenderingContext = window.WebGLRenderingContext;
      Object.defineProperty(window, 'WebGLRenderingContext', {
        configurable: true,
        writable: true,
        value: undefined,
      });
    });
    await share.click();
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute('data-error-code', 'webgl-unavailable');
    await expect(error).toContainText(
      'The 3D card renderer is not available on this device.',
    );
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const w = window as any;
      Object.defineProperty(window, 'WebGLRenderingContext', {
        configurable: true,
        writable: true,
        value: w.__NativeWebGLRenderingContext,
      });
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.evaluate(() => {
      const w = window as any;
      const proto = HTMLImageElement.prototype;
      const original = Object.getOwnPropertyDescriptor(proto, 'src');
      w.__originalImageSrc = original;
      if (!original?.get || !original?.set) return;
      Object.defineProperty(proto, 'src', {
        configurable: true,
        get() {
          return original.get!.call(this);
        },
        set(value: string) {
          const text = String(value);
          if (
            text.includes('/images/lucky-meter-night-sky.webp') ||
            text.includes('/logo-official.svg') ||
            text.includes('/assets/golden-maple-leaf.svg')
          ) {
            window.setTimeout(() => {
              this.onerror?.(new Event('error'));
            }, 0);
            return;
          }
          original.set!.call(this, value);
        },
      });
    });
    await share.click();
    await expect(error).toBeVisible({ timeout: 15_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'assets-unavailable',
    );
    await expect(error).toHaveAttribute('data-error-detail', /Image failed/);
    await expect(error).toContainText('The card artwork could not be loaded.');
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      const w = window as any;
      if (w.__originalImageSrc) {
        Object.defineProperty(
          HTMLImageElement.prototype,
          'src',
          w.__originalImageSrc,
        );
      }
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Lose the real worker OffscreenCanvas WebGL context once, then confirm a
    // fresh worker and a clean Retry recover the card, and Home still works.
    await installCardWorkerTracker(page, {
      query: CONTEXT_LOSS_WORKER_QUERY,
    });
    await installWorkerContextLossRoute(page);
    await share.click();
    await expect(error).toBeVisible({ timeout: 30_000 });
    await expect(error).toHaveAttribute('data-error-code', 'context-lost');
    await expect(error).toContainText(
      'The 3D card renderer lost its graphics context.',
    );
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.unroute(CONTEXT_LOSS_ROUTE);
    await expect
      .poll(async () => {
        const workers = await readCardWorkers(page);
        return {
          count: workers.length,
          terminated: workers[0]?.terminated === true,
        };
      })
      .toEqual({ count: 1, terminated: true });
    await page.getByTestId('resonance-share-retry').click();
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect
      .poll(async () => {
        const workers = await readCardWorkers(page);
        return {
          count: workers.length,
          allTerminated: workers.every((worker) => worker.terminated),
          stages: workers.at(-1)?.stages || [],
        };
      })
      .toMatchObject({
        count: 2,
        allTerminated: true,
        stages: expect.arrayContaining(['scene', 'render', 'readback']),
      });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    const homeMs = await expectHomeNavigationWithoutReload(page);
    expect(homeMs).toBeLessThan(10_000);
  });

  test('keeps Close, Cancel and Home responsive while an expensive worker render is running', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    // The live decorative Lucky Meter scene is intentionally outside the card
    // render path. Under software WebGL its ambient animation wakes on pointer
    // movement and emits its own multi-second main-thread frames, which would
    // mask the card's responsiveness. Reduced motion keeps that scene static
    // while the production card still renders with a deliberately expensive
    // worker readback.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await installCardWorkerTracker(page, {
      query: EXPENSIVE_WORKER_QUERY,
    });
    await installWorkerExpensiveReadbackRoute(page);
    await beginMainThreadProbe(page);
    await page.evaluate(() => {
      const w = window as any;
      w.__cardOpenMark = null;
      const observer = new MutationObserver(() => {
        if (
          w.__cardOpenMark === null &&
          document.querySelector('[role="dialog"]')
        ) {
          w.__cardOpenMark = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
      });
    });
    const openStartedAt = await page.evaluate(() => {
      const button = document.querySelector(
        '[data-testid="lucky-meter-share"]',
      ) as HTMLButtonElement | null;
      const startedAt = performance.now();
      button?.click();
      return startedAt;
    });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 3_000 });
    const openMs = await page.evaluate(
      (startedAt) =>
        ((window as any).__cardOpenMark ?? performance.now()) - startedAt,
      openStartedAt,
    );
    expect(openMs).toBeLessThan(1_000);

    await waitForWorkerStage(page, 'render', 60_000);
    const closeStartedAt = Date.now();
    await page.getByRole('button', { name: 'Close Resonance Card' }).click({
      timeout: 2_000,
    });
    await expect(dialog).toBeHidden({ timeout: 2_000 });
    const closeMs = Date.now() - closeStartedAt;
    expect(closeMs).toBeLessThan(1_000);
    await expect
      .poll(
        async () => {
          const workers = await readCardWorkers(page);
          const worker = workers[0];
          return {
            count: workers.length,
            terminated: worker?.terminated === true,
            done: worker?.messages?.includes('done') ?? false,
            stages: worker?.stages || [],
          };
        },
        { timeout: 5_000 },
      )
      .toMatchObject({
        count: 1,
        terminated: true,
        done: false,
        stages: expect.arrayContaining(['render']),
      });
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);

    await page.evaluate(() => {
      (
        document.querySelector(
          '[data-testid="lucky-meter-share"]',
        ) as HTMLButtonElement | null
      )?.click();
    });
    await expect(dialog).toBeVisible({ timeout: 3_000 });
    await expect
      .poll(async () => (await readCardWorkers(page)).length, {
        timeout: 10_000,
      })
      .toBe(2);
    await waitForWorkerStage(page, 'render', 60_000);
    const cancelStartedAt = Date.now();
    await page.getByTestId('resonance-share-cancel').click({
      timeout: 2_000,
    });
    await expect(dialog).toBeHidden({ timeout: 2_000 });
    const cancelMs = Date.now() - cancelStartedAt;
    expect(cancelMs).toBeLessThan(1_000);
    await expect
      .poll(
        async () => {
          const workers = await readCardWorkers(page);
          const worker = workers.at(-1);
          return {
            count: workers.length,
            allTerminated: workers.every((entry) => entry.terminated),
            done: worker?.messages?.includes('done') ?? false,
            stages: worker?.stages || [],
          };
        },
        { timeout: 5_000 },
      )
      .toMatchObject({
        count: 2,
        allTerminated: true,
        done: false,
        stages: expect.arrayContaining(['render']),
      });
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-error')).toHaveCount(0);

    const probe = await readMainThreadProbe(page);
    const finishedWorkers = await readCardWorkers(page);
    const renderWindowStart = Math.min(
      ...finishedWorkers.map((worker) => worker.stageTimes.scene),
    );
    const renderWindowEnd = Math.max(
      ...finishedWorkers.map(
        (worker) => worker.terminatedAt ?? Number.MAX_SAFE_INTEGER,
      ),
    );
    const renderGaps = probe!.gaps.filter(
      (gap) => gap.t >= renderWindowStart && gap.t <= renderWindowEnd,
    );
    const maxRenderGap = renderGaps.reduce(
      (max, gap) => Math.max(max, gap.gap),
      0,
    );
    expect(probe).not.toBeNull();
    expect(probe!.maxLongtask).toBeLessThan(500);
    expect(maxRenderGap).toBeLessThan(500);
    expect(probe!.startedAt).toBeLessThanOrEqual(renderWindowStart);

    const homeMs = await expectHomeNavigationWithoutReload(page);
    expect(homeMs).toBeLessThan(5_000);
  });
});
