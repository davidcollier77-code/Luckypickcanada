import { expect, test } from '@playwright/test';
import { seed } from './helpers/lucky-meter-state';
import {
  BOUNDARY_FIVE,
  MOBILE_REAL_VISITOR,
  REAL_VISITORS,
  SEASONAL_SEEDS,
  expectCompleteInstrument,
  expectPreviewAlt,
  expectRealVisitorCard,
  fixDate,
  installCardWorkerTracker,
  installFixedDate,
  measureCard,
  openShare,
  readCardWorkers,
  savePng,
  seedCardOnPage,
  seedState,
} from './helpers/lucky-meter-resonance-card';

test.describe('Resonance Card', () => {
  test('generates each card from that fresh visitor’s completed reading', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(360_000);
    const projectName = testInfo.project.name;
    const mobileVisitor = MOBILE_REAL_VISITOR[projectName];
    const visitors =
      projectName === 'desktop'
        ? REAL_VISITORS
        : REAL_VISITORS.filter((visitor) => visitor.name === mobileVisitor);
    expect(visitors.length).toBeGreaterThan(0);

    const observed = [];
    for (const visitor of visitors) {
      observed.push(
        await expectRealVisitorCard(browser, visitor, projectName, testInfo),
      );
    }

    expect(new Set(observed.map((entry) => entry.hash)).size).toBe(
      observed.length,
    );
    if (observed.length > 1) {
      expect(new Set(observed.map((entry) => entry.percentage)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.luckyNumber)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.colourName)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.sparkId)).size).toBe(4);
      expect(new Set(observed.map((entry) => entry.season)).size).toBe(4);
      for (const entry of observed) {
        expect(entry.alt).toContain(`${entry.percentage}%`);
        expect(entry.alt).toContain(`Lucky Number ${entry.luckyNumber}`);
        expect(entry.alt).toContain(entry.colourName);
        expect(entry.alt).not.toMatch(/#[0-9a-f]{6}/i);
        expect(entry.previewHash).toBe(entry.hash);
      }
    }
  });

  test('renders the 5% / 5 boundary fixture, saves the exact PNG and closes cleanly', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180_000);
    const { share, image } = await openShare(page, BOUNDARY_FIVE);
    expectPreviewAlt(await image.getAttribute('alt'), BOUNDARY_FIVE);
    await expect(page.getByTestId('resonance-share-preview')).toHaveAttribute(
      'aria-busy',
      'false',
    );

    const isPhone = testInfo.project.name.startsWith('mobile');

    if (isPhone) {
      const viewport = page.viewportSize()!;
      const dialogBox = await page.getByRole('dialog').boundingBox();
      const imageBox = await image.boundingBox();
      expect(dialogBox).not.toBeNull();
      expect(imageBox).not.toBeNull();
      expect(dialogBox!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(imageBox!.width).toBeGreaterThanOrEqual(viewport.width - 2);
      expect(imageBox!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(imageBox!.height / imageBox!.width).toBeCloseTo(1.25, 2);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
      const actionTestIds = ['resonance-share-save', 'resonance-share-text'];
      if ((await page.getByTestId('resonance-share-primary').count()) > 0) {
        actionTestIds.unshift('resonance-share-primary');
      }
      for (const testId of actionTestIds) {
        const box = await page.getByTestId(testId).boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(44);
      }
      const closeBox = await page
        .getByRole('button', { name: 'Close Resonance Card' })
        .boundingBox();
      expect(closeBox).not.toBeNull();
      expect(closeBox!.width).toBeGreaterThanOrEqual(44);
      expect(closeBox!.height).toBeGreaterThanOrEqual(44);
      const scale = imageBox!.width / 1200;
      expect(48 * scale).toBeGreaterThanOrEqual(15);
      expect(32 * scale).toBeGreaterThanOrEqual(10);
      expect(48 * scale).toBeGreaterThanOrEqual(15);
      expect(96 * scale).toBeGreaterThanOrEqual(31);
      expect(32 * scale).toBeGreaterThanOrEqual(10);
    }

    const buffer = await savePng(page, BOUNDARY_FIVE.dateKey);
    const measurements = await measureCard(
      buffer,
      BOUNDARY_FIVE.palette,
      BOUNDARY_FIVE.colour.hex,
    );
    expectCompleteInstrument(measurements);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect(share).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe(
      'hidden',
    );
  });

  test('renders all four seasons and boundary readings on desktop', async ({
    browser,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Representative seasonal renders run on desktop.',
    );
    test.setTimeout(300_000);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    try {
      await installFixedDate(page);
      for (let index = 0; index < SEASONAL_SEEDS.length; index += 1) {
        const seedSpec = SEASONAL_SEEDS[index];
        await seedCardOnPage(page, seedSpec, index === 0);
        const share = page.getByTestId('lucky-meter-share');
        await expect(share).toBeVisible({ timeout: 45_000 });
        await page.waitForTimeout(3000);
        await share.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible({ timeout: 10_000 });
        const image = page.getByTestId('resonance-share-image');
        await expect(image).toBeVisible({ timeout: 60_000 });
        await expect
          .poll(async () =>
            image.evaluate((node: HTMLImageElement) => node.naturalWidth),
          )
          .toBe(1200);
        await expect
          .poll(async () =>
            image.evaluate((node: HTMLImageElement) => node.naturalHeight),
          )
          .toBe(1500);
        expectPreviewAlt(await image.getAttribute('alt'), seedSpec);
        const buffer = await savePng(page, seedSpec.dateKey);
        const measurements = await measureCard(
          buffer,
          seedSpec.palette,
          seedSpec.colour.hex,
        );
        expectCompleteInstrument(measurements);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });

  test('uses the main-thread still fallback when OffscreenCanvas WebGL is unavailable and releases its canvas context', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'Main-thread fallback compatibility runs on desktop.',
    );
    test.setTimeout(180_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => {
      const w = window as any;
      w.OffscreenCanvas = undefined;
      w.__cardWebgl = [] as any[];
      w.__cardUrls = { created: [] as string[], revoked: [] as string[] };
      const originalGetContext = HTMLCanvasElement.prototype.getContext;
      (HTMLCanvasElement.prototype as any).getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...args: any[]
      ) {
        const context = (originalGetContext as any).call(this, type, ...args);
        if (
          String(type).startsWith('webgl') &&
          context &&
          this.parentElement?.dataset?.resonanceCardHost === 'true' &&
          !(this as any).__lpcCardTracked
        ) {
          (this as any).__lpcCardTracked = true;
          const entry: {
            lost: boolean;
            ctx: any;
            canvas: HTMLCanvasElement | null;
            onLost: (() => void) | null;
          } = {
            lost: false,
            ctx: context,
            canvas: this,
            onLost: null,
          };
          entry.onLost = () => {
            entry.lost = true;
          };
          w.__cardWebgl.push(entry);
          this.addEventListener('webglcontextlost', entry.onLost);
        }
        return context;
      };
      const originalCreate = URL.createObjectURL.bind(URL);
      const originalRevoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = ((value: any) => {
        const url = originalCreate(value);
        if (value instanceof Blob && value.type === 'image/png') {
          w.__cardUrls.created.push(url);
        }
        return url;
      }) as any;
      URL.revokeObjectURL = ((url: string) => {
        w.__cardUrls.revoked.push(url);
        return originalRevoke(url);
      }) as any;
    });
    await installCardWorkerTracker(page);
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    expect((await readCardWorkers(page)).length).toBe(0);
    await expect
      .poll(
        async () =>
          page.evaluate(() => {
            const w = window as any;
            return {
              contexts: w.__cardWebgl.length,
              allReleased: w.__cardWebgl.every((entry: any) =>
                Boolean(entry.lost || entry.ctx?.isContextLost?.()),
              ),
              created: w.__cardUrls.created.length,
              unrevoked: w.__cardUrls.created.filter(
                (url: string) => !w.__cardUrls.revoked.includes(url),
              ).length,
            };
          }),
        { timeout: 15_000 },
      )
      .toMatchObject({
        contexts: 1,
        allReleased: true,
        created: 1,
        unrevoked: 0,
      });
    await page.evaluate(() => {
      const w = window as any;
      for (const entry of w.__cardWebgl || []) {
        entry.canvas?.removeEventListener('webglcontextlost', entry.onLost);
        entry.canvas = null;
        entry.onLost = null;
      }
    });
  });
});
