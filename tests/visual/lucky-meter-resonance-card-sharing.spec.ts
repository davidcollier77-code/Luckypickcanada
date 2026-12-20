import { expect, test } from '@playwright/test';
import { seed } from './helpers/lucky-meter-state';
import {
  BOUNDARY_FIVE,
  ENTERTAINMENT_DISCLAIMER,
  SHARE_URL,
  buildShareText,
  expectPreviewAlt,
  fixDate,
  installCardWorkerTracker,
  openShareOnSeededPage,
  readCardWorkers,
  seedState,
} from './helpers/lucky-meter-resonance-card';

test.describe('Resonance Card', () => {
  test('shares the image file natively, preserves cancellation, and supports text sharing', async ({
    page,
  }, testInfo) => {
    test.setTimeout(360_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const w = window as any;
      w.__shareMode = 'resolve';
      w.__canShare = true;
      w.__shareCalls = [];
      w.__canShareCalls = [];
      w.__copied = null;
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: (data: any) => {
          w.__canShareCalls.push({
            hasFiles: Array.isArray(data?.files),
            count: data?.files?.length || 0,
          });
          if (w.__canShare === 'throw') throw new Error('canShare failed');
          return w.__canShare === true;
        },
      });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (payload: any) => {
          w.__shareCalls.push({
            title: payload.title,
            text: payload.text,
            url: payload.url,
            files: (payload.files || []).map((file: File) => ({
              name: file.name,
              type: file.type,
              size: file.size,
            })),
          });
          if (w.__shareMode === 'cancel') {
            const error = new Error('Share canceled');
            error.name = 'AbortError';
            throw error;
          }
          if (w.__shareMode === 'fail') throw new Error('No share target');
        },
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__copied = text;
          },
        },
      });
    });

    const { image } = await openShareOnSeededPage(page);
    expectPreviewAlt(await image.getAttribute('alt'), BOUNDARY_FIVE);
    await expect(page.getByTestId('resonance-share-primary')).toHaveText(
      /Share image/,
    );
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    for (const testId of [
      'resonance-share-primary',
      'resonance-share-save',
      'resonance-share-text',
    ]) {
      const box = await page.getByTestId(testId).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Cancellation keeps the preview open, with no error and no clipboard write.
    await page.evaluate(() => {
      (window as any).__shareMode = 'cancel';
    });
    const callsBeforeCancel = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await page.getByTestId('resonance-share-primary').click();
    await expect
      .poll(async () =>
        page.evaluate(() => (window as any).__shareCalls.length),
      )
      .toBe(callsBeforeCancel + 1);
    await expect(page.getByTestId('resonance-share-primary')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByTestId('resonance-share-image')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    const cancelledShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(cancelledShare.files).toHaveLength(1);

    // A confirmed native image share receives the exact file and closes.
    await page.evaluate(() => {
      (window as any).__shareMode = 'resolve';
    });
    await page.getByTestId('resonance-share-primary').click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    const imageShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(imageShare.title).toBe('My Daily Resonance');
    expect(imageShare.url).toBe(SHARE_URL);
    expect(imageShare.text).toBe(
      buildShareText(seedState(BOUNDARY_FIVE).result),
    );
    expect(imageShare.files).toHaveLength(1);
    expect(imageShare.files[0].name).toBe('resonance-card-2027-07-15.png');
    expect(imageShare.files[0].type).toBe('image/png');
    expect(imageShare.files[0].size).toBeGreaterThan(10_000);
    const canShareCalls = await page.evaluate(
      () => (window as any).__canShareCalls,
    );
    expect(canShareCalls.at(-1)).toEqual({ hasFiles: true, count: 1 });

    // Unsupported file sharing offers Save PNG and a separately labelled
    // Share as text action without auto-switching or copying.
    await page.evaluate(() => {
      (window as any).__canShare = false;
      (window as any).__shareMode = 'resolve';
      (window as any).__copied = null;
    });
    await openShareOnSeededPage(page);
    await expect(page.getByTestId('resonance-share-primary')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-save')).toHaveClass(
      /resonance-share-action--primary/,
    );
    const textAction = page.getByTestId('resonance-share-text');
    await expect(textAction).toHaveText('Share as text');
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    const callsBeforeText = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await textAction.click();
    await expect(page.getByRole('dialog')).toBeHidden();
    expect(await page.evaluate(() => (window as any).__shareCalls.length)).toBe(
      callsBeforeText + 1,
    );
    const textShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(textShare.files).toEqual([]);
    expect(textShare.text).toBe(
      buildShareText(seedState(BOUNDARY_FIVE).result),
    );
    expect(textShare.url).toBe(SHARE_URL);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);

    // A throwing capability check is treated as unsupported image sharing.
    await page.evaluate(() => {
      (window as any).__canShare = 'throw';
    });
    await openShareOnSeededPage(page);
    await expect(page.getByTestId('resonance-share-primary')).toHaveCount(0);
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);

    // A non-Abort image-share failure reports the outcome, keeps the preview
    // usable and never copies or switches to text sharing automatically.
    await page.evaluate(() => {
      (window as any).__canShare = true;
      (window as any).__shareMode = 'fail';
      (window as any).__copied = null;
    });
    await openShareOnSeededPage(page);
    const callsBeforeFailure = (await page.evaluate(
      () => (window as any).__shareCalls.length,
    )) as number;
    await page.getByTestId('resonance-share-primary').click();
    await expect(page.getByTestId('resonance-share-status')).toHaveText(
      "Couldn't share the image. Save the PNG or share the text instead.",
    );
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    expect(await page.evaluate(() => (window as any).__shareCalls.length)).toBe(
      callsBeforeFailure + 1,
    );
    const failedShare = await page.evaluate(() =>
      (window as any).__shareCalls.at(-1),
    );
    expect(failedShare.files).toHaveLength(1);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(page.getByTestId('resonance-share-image')).toBeVisible();
    await expect(page.getByTestId('resonance-share-save')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-primary')).toBeEnabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
  });

  test('shows an actionable stage-specific error with Retry and explicit Share as text when card generation fails', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    await page.evaluate(() => {
      const w = window as any;
      w.__copied = null;
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function patchedToBlob(
        callback: BlobCallback,
        type?: string,
        quality?: any,
      ) {
        if (this.width === 1200 && this.height === 1500) {
          callback(null);
          return;
        }
        return originalToBlob.call(this, callback, type, quality);
      };
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(navigator, 'canShare', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__copied = text;
          },
        },
      });
    });

    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await share.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const error = page.getByTestId('resonance-share-error');
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute('data-error-code', 'encode-failed');
    await expect(error).toHaveAttribute('data-error-stage', 'encode-failed');
    await expect(error).toHaveAttribute(
      'data-error-detail',
      /PNG encoder returned no data/,
    );
    await expect(error).toContainText("We couldn't prepare the card preview.");
    await expect(error).toContainText('The card PNG could not be encoded.');
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toHaveText(
      'Share as text',
    );
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__copied)).toBeNull();
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('resonance-share-status')).toHaveText('');

    await page.getByTestId('resonance-share-text').click();
    await expect(page.getByTestId('resonance-share-status')).toHaveText(
      'Text copied.',
    );
    const copied = await page.evaluate(() => (window as any).__copied);
    expect(copied).toContain('My Daily Resonance is 5%');
    expect(copied).toContain('Lucky Number: 5');
    expect(copied).toContain(SHARE_URL);
    expect(copied).toContain(ENTERTAINMENT_DISCLAIMER);
    await expect(error).toBeVisible();
    await expect(page.getByTestId('resonance-share-image')).toHaveCount(0);
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
  });

  test('reports File creation and preview decoding failures and revokes preview URLs', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'File and preview failure stages run on desktop.',
    );
    test.setTimeout(240_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    const dialog = page.getByRole('dialog');
    const error = page.getByTestId('resonance-share-error');
    await page.evaluate(() => {
      const w = window as any;
      w.__NativeFile = window.File;
      (window as any).File = class ThrowingFile {
        constructor() {
          throw new Error('File blocked');
        }
      };
      w.__cardUrls = { created: [] as string[], revoked: [] as string[] };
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
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'file-create-failed',
    );
    await expect(error).toHaveAttribute('data-error-detail', /File blocked/);
    await expect(error).toContainText('The card file could not be created.');
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    expect(
      await page.evaluate(() => (window as any).__cardUrls.created.length),
    ).toBe(0);
    await page.evaluate(() => {
      (window as any).File = (window as any).__NativeFile;
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.evaluate(() => {
      const w = window as any;
      w.__originalDecode = HTMLImageElement.prototype.decode;
      (HTMLImageElement.prototype as any).decode = function (
        this: HTMLImageElement,
      ) {
        if (String(this.src).startsWith('blob:')) {
          return Promise.reject(new Error('preview decode blocked'));
        }
        return w.__originalDecode.call(this);
      };
    });
    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(error).toBeVisible({ timeout: 60_000 });
    await expect(error).toHaveAttribute(
      'data-error-code',
      'preview-decode-failed',
    );
    await expect(error).toHaveAttribute(
      'data-error-detail',
      /preview decode blocked/,
    );
    await expect(error).toContainText(
      'The generated card PNG could not be decoded for preview.',
    );
    await expect(page.getByTestId('resonance-share-retry')).toBeEnabled();
    await expect(page.getByTestId('resonance-share-text')).toBeEnabled();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const w = window as any;
          return {
            created: w.__cardUrls.created.length,
            revoked: w.__cardUrls.revoked.length,
            unrevoked: w.__cardUrls.created.filter(
              (url: string) => !w.__cardUrls.revoked.includes(url),
            ).length,
          };
        }),
      )
      .toMatchObject({ created: 1, revoked: 1, unrevoked: 0 });
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.evaluate(() => {
      HTMLImageElement.prototype.decode = (window as any).__originalDecode;
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('generates once on repeated Share activation and cleans up workers, hosts and object URLs across reopen', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await fixDate(page, BOUNDARY_FIVE.dateKey);
    await seed(page, seedState(BOUNDARY_FIVE));
    const share = page.getByTestId('lucky-meter-share');
    await expect(share).toBeVisible({ timeout: 45_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => {
      const w = window as any;
      w.__cardMainWebgl = [] as any[];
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
          w.__cardMainWebgl.push(context);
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
    await page.evaluate(() => {
      const button = document.querySelector(
        '[data-testid="lucky-meter-share"]',
      ) as HTMLButtonElement | null;
      button?.click();
      button?.click();
    });
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(dialog).toHaveCount(1);
    const image = page.getByTestId('resonance-share-image');
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const w = window as any;
          return {
            created: w.__cardUrls.created.length,
            mainContexts: w.__cardMainWebgl.length,
          };
        }),
      )
      .toEqual({ created: 1, mainContexts: 0 });
    const urlState = () =>
      page.evaluate(() => {
        const w = window as any;
        return {
          created: w.__cardUrls.created.length,
          revoked: w.__cardUrls.revoked.length,
          unrevoked: w.__cardUrls.created.filter(
            (url: string) => !w.__cardUrls.revoked.includes(url),
          ).length,
        };
      });
    await expect
      .poll(async () => {
        const workers = await readCardWorkers(page);
        const worker = workers[0];
        return {
          count: workers.length,
          terminated: workers.every((entry) => entry.terminated),
          error: worker?.error ?? null,
          stages: worker?.stages || [],
        };
      })
      .toMatchObject({
        count: 1,
        terminated: true,
        error: null,
        stages: expect.arrayContaining([
          'scene',
          'artwork',
          'render',
          'readback',
        ]),
      });
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(urlState, { timeout: 15_000 }).toEqual({
      created: 1,
      revoked: 1,
      unrevoked: 0,
    });

    await share.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await expect(image).toBeVisible({ timeout: 60_000 });
    await expect
      .poll(async () =>
        image.evaluate((node: HTMLImageElement) => node.naturalWidth),
      )
      .toBe(1200);
    await expect
      .poll(async () => {
        const workers = await readCardWorkers(page);
        return {
          count: workers.length,
          allTerminated: workers.every((entry) => entry.terminated),
          stages: workers[1]?.stages || [],
        };
      })
      .toMatchObject({
        count: 2,
        allTerminated: true,
        stages: expect.arrayContaining(['render', 'readback']),
      });
    await expect.poll(urlState, { timeout: 15_000 }).toEqual({
      created: 2,
      revoked: 1,
      unrevoked: 1,
    });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.locator('[data-resonance-card-host]')).toHaveCount(0);
    await expect.poll(urlState, { timeout: 15_000 }).toEqual({
      created: 2,
      revoked: 2,
      unrevoked: 0,
    });
    expect(
      await page.evaluate(() => (window as any).__cardMainWebgl.length),
    ).toBe(0);
  });
});
