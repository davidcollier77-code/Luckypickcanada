import { test, expect, type Locator } from '@playwright/test';
import { expectRecognizedCrystalBallGreeting } from './crystal-ball-greeting-assertions';

test('Crystal Ball serves transparent AVIF artwork with WebP and PNG fallbacks at 420w, 576w and 716w', async ({ page }) => {
  await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });

  const artwork = page.locator('picture img[alt="Canadian crystal ball with a jeweled maple leaf, emerald clover, sapphire pendant, and ornate gold pedestal"]');
  await expect(artwork).toBeVisible({ timeout: 10_000 });
  await expect.poll(() => artwork.evaluate((element) => {
    const image = element as HTMLImageElement;
    return image.complete && /crystal-ball-pedestal(-420w|-576w)?\.(avif|webp|png)$/.test(image.currentSrc);
  })).toBe(true);

  const metrics = await page.evaluate(() => {
    const image = document.querySelector('picture img[alt="Canadian crystal ball with a jeweled maple leaf, emerald clover, sapphire pendant, and ornate gold pedestal"]') as HTMLImageElement | null;
    const picture = image?.closest('picture');
    const wrapper = picture?.parentElement;
    const glow = wrapper?.querySelector('[class*="ballInnerGlow"]') as HTMLElement | null;
    if (!image || !picture || !wrapper || !glow) return null;
    const imageBox = image.getBoundingClientRect();
    const wrapperBox = wrapper.getBoundingClientRect();
    const glowBox = glow.getBoundingClientRect();
    return {
      imageWidth: image.naturalWidth,
      imageHeight: image.naturalHeight,
      declaredWidth: image.getAttribute('width'),
      declaredHeight: image.getAttribute('height'),
      imageRatio: imageBox.width / imageBox.height,
      isConnected: image.isConnected,
      currentSrc: image.currentSrc,
      sources: Array.from(picture.querySelectorAll('source')).map((source) => ({
        type: source.type,
        srcSet: source.srcset,
      })),
      fallbackSrc: image.getAttribute('src'),
      fetchPriority: image.getAttribute('fetchpriority'),
      wrapperTop: wrapperBox.top,
      wrapperHeight: wrapperBox.height,
      glowTop: glowBox.top,
      glowWidth: glowBox.width,
      glowHeight: glowBox.height,
    };
  });

  expect(metrics).not.toBeNull();
  if (!metrics) throw new Error('Crystal Ball artwork or glow element is missing.');
  expect(metrics.isConnected).toBe(true);
  // These projects all run at DPR 1, where the 75vw/420px slot needs at most
  // 420 source px, so the 420w AVIF is selected. DPR 1.75 portrait selection
  // (576w) and DPR 3 selection (716w) are covered below. naturalWidth is
  // density-corrected, so only its positive value and aspect ratio are fixed.
  expect(metrics.currentSrc).toMatch(/crystal-ball-pedestal(-420w|-576w)?\.(avif|webp|png)$/);
  expect(metrics.currentSrc).toMatch(/\/assets\/crystal-ball-pedestal-420w\.avif$/);
  expect(metrics.imageWidth).toBeGreaterThan(0);
  expect(metrics.imageHeight / metrics.imageWidth).toBeCloseTo(875 / 716, 1);
  expect(metrics.declaredWidth).toBe('716');
  expect(metrics.declaredHeight).toBe('875');
  expect(metrics.imageRatio).toBeCloseTo(716 / 875, 2);
  expect(metrics.sources).toEqual([
    {
      type: 'image/avif',
      srcSet:
        '/assets/crystal-ball-pedestal-420w.avif 420w, /assets/crystal-ball-pedestal-576w.avif 576w, /assets/crystal-ball-pedestal.avif 716w',
    },
    {
      type: 'image/webp',
      srcSet:
        '/assets/crystal-ball-pedestal-420w.webp 420w, /assets/crystal-ball-pedestal-576w.webp 576w, /assets/crystal-ball-pedestal.webp 716w',
    },
  ]);
  expect(metrics.fallbackSrc).toBe('/assets/crystal-ball-pedestal.png');
  expect(metrics.fetchPriority).toBe('high');

  expect(Math.abs(metrics.glowWidth - metrics.glowHeight)).toBeLessThanOrEqual(1);
  const glowCenterY = metrics.glowTop + metrics.glowHeight / 2;
  const expectedGlowCenterY = metrics.wrapperTop + metrics.wrapperHeight * 0.32;
  expect(Math.abs(glowCenterY - expectedGlowCenterY)).toBeLessThanOrEqual(1.5);

  await expect(page.getByText('LUCKYPICKCANADA.CA', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Generate My Fortune/i })).toBeVisible();
  const greeting = page.getByTestId('crystal-ball-greeting');
  await expect(greeting).toBeVisible();
  await expectRecognizedCrystalBallGreeting(page, greeting.locator('.sr-only'));
  // The shared footer links to the Lucky Meter, so scope the lookup to the footer
  // navigation check to the shared footer navigation instead of matching both.
  await expect(
    page.getByRole('navigation', { name: 'Footer navigation' }).getByRole('link', { name: 'Lucky Meter' }),
  ).toBeVisible();
});

test('a restored Crystal Ball fortune shows an accessible Share This Reading control that fits mobile widths', async ({ page }) => {
  const fortune = 'A restored reading is ready to share from the glass.';
  await page.addInitScript(
    ({ key, reading }) => {
      const now = new Date();
      const date = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      ].join('-');
      window.localStorage.setItem(
        key,
        JSON.stringify({
          date,
          fortuneUsed: true,
          fortune: reading,
          followUpUsed: false,
        }),
      );
    },
    { key: 'luckyPickCanada:crystalBallDailyFortune:v1', reading: fortune },
  );

  await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });

  const shareReading = page.getByRole('button', { name: 'Share This Reading' });
  await expect(shareReading).toBeVisible({ timeout: 10_000 });
  await expect(shareReading).toBeEnabled();
  await expect(shareReading).toHaveAccessibleName('Share This Reading');
  await expect(page.getByRole('button', { name: 'Share the Crystal Ball' })).toBeVisible();
  await expect(page.locator('div[class*="fortunePanel"] .sr-only')).toHaveText(fortune);

  // The fortune panel's entrance scales the whole box briefly; wait for the
  // button to reach its settled 44 px minimum touch target before measuring.
  await expect
    .poll(async () => (await shareReading.boundingBox())?.height ?? 0, {
      timeout: 5_000,
      intervals: [50, 100, 150],
    })
    .toBeGreaterThanOrEqual(44);

  const layout = await shareReading.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const panel = element.closest('[class*="fortunePanel"]');
    const panelRect = panel?.getBoundingClientRect();
    return {
      tag: element.tagName,
      type: element.getAttribute('type'),
      width: rect.width,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      panelLeft: panelRect?.left ?? null,
      panelRight: panelRect?.right ?? null,
      viewportWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });

  expect(layout.tag).toBe('BUTTON');
  expect(layout.type).toBe('button');
  expect(layout.width).toBeGreaterThanOrEqual(44);
  expect(layout.height).toBeGreaterThanOrEqual(44);
  expect(layout.left).toBeGreaterThanOrEqual(0);
  expect(layout.right).toBeLessThanOrEqual(layout.viewportWidth + 0.5);
  expect(layout.panelLeft).not.toBeNull();
  expect(layout.panelRight).not.toBeNull();
  expect(layout.left).toBeGreaterThanOrEqual((layout.panelLeft ?? 0) - 1);
  expect(layout.right).toBeLessThanOrEqual((layout.panelRight ?? 0) + 1);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.viewportWidth + 1);
});

test('the greeting sits above the title and the page carries no separate Canadian quote', async ({ page }) => {
  await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });

  const greeting = page.getByTestId('crystal-ball-greeting');
  const title = page.getByRole('heading', { level: 1, name: 'Crystal Ball' });
  await expect(greeting).toBeVisible({ timeout: 10_000 });
  await expect(title).toBeVisible();

  // Read both boxes in one evaluation so a typing re-render cannot detach a
  // handle between two separate Playwright calls.
  const positions = await page.evaluate(() => {
    const greetingElement = document.querySelector('[data-testid="crystal-ball-greeting"]');
    const titleElement = document.querySelector('h1');
    return {
      greetingTop: greetingElement?.getBoundingClientRect().top ?? null,
      titleTop: titleElement?.getBoundingClientRect().top ?? null,
    };
  });
  if (positions.greetingTop === null || positions.titleTop === null) {
    throw new Error('Greeting or title has no layout box.');
  }
  expect(positions.greetingTop).toBeLessThan(positions.titleTop);

  // The Lucky Generator keeps its quote collection; the Crystal Ball must not
  // repeat one of those quotes as a second, competing reading.
  await expect(
    page.getByText('Like the Northern Lights dancing across the sky, your luck is uniquely yours today.'),
  ).toHaveCount(0);
  await expect(page.getByText(/^“.*”$/)).toHaveCount(0);
});

const ARTWORK_SELECTOR =
  'picture img[alt="Canadian crystal ball with a jeweled maple leaf, emerald clover, sapphire pendant, and ornate gold pedestal"]';

async function currentArtworkPath(locator: Locator) {
  return locator.evaluate((element) => {
    const image = element as HTMLImageElement;
    return image.complete && image.currentSrc
      ? new URL(image.currentSrc).pathname
      : '';
  });
}

test.describe('Crystal Ball DPR 1.75 pedestal selection', () => {
  test.use({
    viewport: { width: 412, height: 823 },
    deviceScaleFactor: 1.75,
    isMobile: true,
    hasTouch: true,
  });

  test('selects the 576w AVIF without a duplicate pedestal request', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The DPR 1.75 context runs once in the desktop Chromium project.');
    await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const artwork = page.locator(ARTWORK_SELECTOR);
    await expect(artwork).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(() => currentArtworkPath(artwork), { timeout: 10_000 })
      .toBe('/assets/crystal-ball-pedestal-576w.avif');
    await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});

    const metrics = await page.evaluate(
      ({ selector }) => {
        const image = document.querySelector(selector) as HTMLImageElement | null;
        if (!image) return null;
        const box = image.getBoundingClientRect();
        const requests = performance
          .getEntriesByType('resource')
          .filter((entry) => /\/assets\/crystal-ball-pedestal/.test(entry.name))
          .map((entry) => {
            const resource = entry as PerformanceResourceTiming;
            return {
              path: new URL(resource.name).pathname,
              encodedBodySize: resource.encodedBodySize,
            };
          });
        return {
          path: new URL(image.currentSrc).pathname,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          boxWidth: box.width,
          boxHeight: box.height,
          fetchPriority: image.getAttribute('fetchpriority'),
          loading: image.getAttribute('loading'),
          fallbackSrc: image.getAttribute('src'),
          requests,
        };
      },
      { selector: ARTWORK_SELECTOR },
    );

    expect(metrics).not.toBeNull();
    if (!metrics) throw new Error('Crystal Ball artwork is missing.');
    expect(metrics.path).toBe('/assets/crystal-ball-pedestal-576w.avif');
    expect(metrics.naturalWidth).toBeGreaterThan(0);
    expect(metrics.naturalHeight / metrics.naturalWidth).toBeCloseTo(704 / 576, 1);
    expect(metrics.boxWidth).toBeCloseTo(309, 0);
    expect(metrics.boxWidth / metrics.boxHeight).toBeCloseTo(716 / 875, 2);
    expect(metrics.fetchPriority).toBe('high');
    expect(metrics.loading).toBe('eager');
    expect(metrics.fallbackSrc).toBe('/assets/crystal-ball-pedestal.png');
    expect(metrics.requests).toHaveLength(1);
    const [pedestalRequest] = metrics.requests;
    expect(pedestalRequest.path).toBe(
      '/assets/crystal-ball-pedestal-576w.avif',
    );
    // The path identifies the candidate; keep a byte band so a compatible
    // re-encode with a different encoder version does not break this check.
    expect(pedestalRequest.encodedBodySize).toBeGreaterThan(100_000);
    expect(pedestalRequest.encodedBodySize).toBeLessThan(150_000);
  });

  test('selects the expected candidate across representative mobile viewports', async ({ browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The DPR 1.75 matrix runs once in the desktop Chromium project.');
    test.setTimeout(120_000);
    const baseURL = testInfo.project.use.baseURL ?? 'http://127.0.0.1:3000';
    const viewports = [
      { width: 320, height: 568, expected: '/assets/crystal-ball-pedestal-420w.avif' },
      { width: 360, height: 640, expected: '/assets/crystal-ball-pedestal-576w.avif' },
      { width: 360, height: 780, expected: '/assets/crystal-ball-pedestal-576w.avif' },
      { width: 390, height: 844, expected: '/assets/crystal-ball-pedestal-576w.avif' },
      { width: 412, height: 823, expected: '/assets/crystal-ball-pedestal-576w.avif' },
      { width: 430, height: 932, expected: '/assets/crystal-ball-pedestal-576w.avif' },
      { width: 844, height: 390, expected: '/assets/crystal-ball-pedestal.avif' },
    ];

    for (const viewport of viewports) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: 1.75,
        isMobile: true,
        hasTouch: true,
        colorScheme: 'dark',
        locale: 'en-CA',
      });
      try {
        const page = await context.newPage();
        await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });
        const artwork = page.locator(ARTWORK_SELECTOR);
        await expect(artwork).toBeVisible({ timeout: 10_000 });
        await expect
          .poll(() => currentArtworkPath(artwork), { timeout: 10_000 })
          .toBe(viewport.expected);

        const layout = await page.evaluate(
          ({ selector }) => {
            const image = document.querySelector(selector) as HTMLImageElement | null;
            if (!image) return null;
            const box = image.getBoundingClientRect();
            const pictureBox = image.closest('picture')?.getBoundingClientRect();
            return {
              width: box.width,
              height: box.height,
              left: pictureBox?.left ?? box.left,
              right: pictureBox?.right ?? box.right,
              scrollWidth: document.documentElement.scrollWidth,
              fetchPriority: image.getAttribute('fetchpriority'),
              loading: image.getAttribute('loading'),
            };
          },
          { selector: ARTWORK_SELECTOR },
        );

        expect(layout).not.toBeNull();
        if (!layout) throw new Error('Crystal Ball artwork is missing.');
        const label = `${viewport.width}x${viewport.height}`;
        const slot = Math.min(420, Math.max(280, viewport.width * 0.75));
        expect(layout.width, label).toBeCloseTo(slot, 0);
        expect(layout.height / layout.width, label).toBeCloseTo(875 / 716, 2);
        expect(layout.left, label).toBeGreaterThanOrEqual(-0.5);
        expect(layout.right, label).toBeLessThanOrEqual(viewport.width + 0.5);
        expect(layout.scrollWidth, label).toBeLessThanOrEqual(viewport.width + 1);
        expect(layout.fetchPriority, label).toBe('high');
        expect(layout.loading, label).toBe('eager');
      } finally {
        await context.close();
      }
    }
  });
});

test.describe('Crystal Ball DPR 3 pedestal selection', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });

  test('keeps the 716w master for high-density displays', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The DPR 3 context runs once in the desktop Chromium project.');
    await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const artwork = page.locator(ARTWORK_SELECTOR);
    await expect(artwork).toBeVisible({ timeout: 10_000 });
    await expect
      .poll(() => currentArtworkPath(artwork), { timeout: 10_000 })
      .toBe('/assets/crystal-ball-pedestal.avif');
    expect(await artwork.getAttribute('fetchpriority')).toBe('high');
  });
});
