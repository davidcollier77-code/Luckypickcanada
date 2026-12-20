import { test, expect, type Page } from '@playwright/test';

/**
 * Browser verification for `specs/287-consistent-button-experience`.
 *
 * The explicit viewport matrix runs once on the desktop project so that 360,
 * 768 and 1440 are measured under the same browser. The interaction checks run
 * on every project, which adds the committed 390 and 412 mobile emulations.
 *
 * Physical iOS/Safari and Android devices were not available in this workspace;
 * these results are Chromium emulation only. A CDP `touchStart` probe showed that
 * this headless build never sets `:active` for a synthetic touch, so the touch
 * press itself remains a physical-device check. The same `:active` rule is
 * exercised below with mouse and keyboard, and touch target sizes are measured.
 */

const VIEWPORTS = [
  { name: 'phone', width: 360, height: 780 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction(
    (target) => {
      const element = document.querySelector(target);
      if (!element) return false;
      return Object.keys(element).some((key) => key.startsWith('__react'));
    },
    selector,
    { timeout: 30_000 },
  );
}

async function openHomepage(page: Page) {
  await page.route('**/api/visits', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ visits: 12345 }),
    }),
  );
  await page.route('**/api/lucky-reveals-count', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ total: 4321 }),
    }),
  );
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await expect(page.locator('main')).toBeVisible({ timeout: 30_000 });
  // Measure a settled element: the site's smooth scroll can otherwise move the
  // target between the box measurement and the press.
  await page.addStyleTag({
    content: 'html, body { scroll-behavior: auto !important; }',
  });
  await waitForHydration(page, '#faq-btn-0');
}

async function boxOf(locator: ReturnType<Page['locator']>) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box, 'element should have a measurable box').not.toBeNull();
  return box!;
}

async function boxNow(locator: ReturnType<Page['locator']>) {
  const box = await locator.boundingBox();
  expect(box, 'element should have a measurable box').not.toBeNull();
  return box!;
}

async function pointAt(locator: ReturnType<Page['locator']>) {
  // Centre the control and let any smooth scroll settle before measuring. A
  // stale box after a viewport change was pressing the wrong element at 768.
  await locator.evaluate((element) =>
    element.scrollIntoView({ block: 'center', inline: 'center' }),
  );
  await locator.page().waitForTimeout(250);
  const box = await boxOf(locator);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const hit = await locator.evaluate((element, target) => {
    const top = document.elementFromPoint(target.x, target.y);
    return {
      inside: Boolean(top && (top === element || element.contains(top))),
      tag: top?.tagName ?? null,
      id: top?.id ?? null,
      cls: String(top?.className ?? '').slice(0, 120),
      text: top?.textContent?.slice(0, 80) ?? null,
      point: target,
      scrollY: window.scrollY,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      box: element.getBoundingClientRect().toJSON(),
    };
  }, point);
  expect(hit.inside, JSON.stringify(hit)).toBe(true);
  return point;
}

async function readPressedStyle(locator: ReturnType<Page['locator']>) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      transform: style.transform,
      translate: style.translate,
      scale: style.scale,
      boxShadow: style.boxShadow,
      filter: style.filter,
      cursor: style.cursor,
    };
  });
}

async function waitForPressedStyle(
  locator: ReturnType<Page['locator']>,
  settled: (style: Awaited<ReturnType<typeof readPressedStyle>>) => boolean,
  message: string,
) {
  // Press styles transition in 60 ms, but a loaded CI renderer can delay the
  // style update past any fixed sleep. Poll the computed style while the key or
  // pointer is still held instead of sampling one arbitrary frame.
  await expect
    .poll(async () => settled(await readPressedStyle(locator)), {
      message,
      timeout: 5_000,
      intervals: [50, 100, 150, 250],
    })
    .toBe(true);
  return readPressedStyle(locator);
}

test.describe('press response', () => {
  test('gold and plain buttons press 2 px with reduced shadow at 360, 768 and 1440', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'The explicit viewport matrix runs once.',
    );
    await openHomepage(page);

    const gold = page.locator('.homepage-experience button.gold-3d-btn', {
      hasText: 'Open the tip jar',
    });
    const plain = page.locator('#faq-btn-0');

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await expect(gold).toBeVisible();

      // Plain buttons use the shared `translate` press so their own transform
      // (centring, hover lift) is untouched. Run these before the Tip Jar,
      // whose completed click opens its modal.
      const plainRest = await readPressedStyle(plain);
      expect(plainRest.translate).toBe('none');
      const plainPoint = await pointAt(plain);
      await page.mouse.move(plainPoint.x, plainPoint.y);
      await page.mouse.down();
      const plainPressed = await waitForPressedStyle(
        plain,
        (style) =>
          style.translate.replace(/\s+/g, ' ') === '0px 2px' &&
          style.boxShadow.includes('inset'),
        `plain ${viewport.name} should settle into its pressed state`,
      );
      await page.mouse.up();
      expect(
        plainPressed.translate.replace(/\s+/g, ' '),
        `plain ${viewport.name}`,
      ).toBe('0px 2px');
      expect(plainPressed.boxShadow).toContain('inset');

      // Keyboard activation must show the same press state. Use a different
      // FAQ row so its open/closed state is independent of the mouse probe.
      const keyboardPlain = page.locator('#faq-btn-1');
      await keyboardPlain.evaluate((element) =>
        element.scrollIntoView({ block: 'center' }),
      );
      await page.waitForTimeout(100);
      await keyboardPlain.focus();
      await page.keyboard.down('Space');
      const keyboardPressed = await waitForPressedStyle(
        keyboardPlain,
        (style) => style.translate.replace(/\s+/g, ' ') === '0px 2px',
        `keyboard ${viewport.name} should settle into its pressed state`,
      );
      await page.keyboard.up('Space');
      expect(
        keyboardPressed.translate.replace(/\s+/g, ' '),
        `keyboard ${viewport.name}`,
      ).toBe('0px 2px');

      // Gold keeps its machined shape, drops its shadow and moves down 2 px.
      const goldRest = await readPressedStyle(gold);
      expect(goldRest.cursor).toBe('pointer');
      const goldPoint = await pointAt(gold);
      await page.mouse.move(goldPoint.x, goldPoint.y);
      await page.mouse.down();
      const goldPressed = await waitForPressedStyle(
        gold,
        (style) => {
          const matrix = style.transform.match(/matrix\(([^)]+)\)/);
          if (!matrix) return false;
          const translateY = Number(matrix[1].split(',')[5]);
          return (
            Math.abs(translateY - 2) < 0.05 &&
            style.boxShadow !== goldRest.boxShadow &&
            style.boxShadow.includes('inset')
          );
        },
        `gold ${viewport.name} should settle 2 px down with an inset shadow`,
      );
      await page.mouse.up();

      const matrix = goldPressed.transform.match(/matrix\(([^)]+)\)/);
      expect(
        matrix,
        `gold ${viewport.name} should keep a transform`,
      ).not.toBeNull();
      const values = matrix![1].split(',').map(Number);
      expect(
        values[5],
        `gold ${viewport.name} should move down 2 px`,
      ).toBeCloseTo(2, 1);
      expect(goldPressed.boxShadow).not.toBe(goldRest.boxShadow);
      expect(goldPressed.boxShadow).toContain('inset');

      // The completed click opens the Tip Jar modal; close it before the next
      // viewport so its focus trap cannot own the next keyboard probe. Wait for
      // the lazy modal to mount before closing it.
      const tipDialog = page.getByRole('dialog', { name: 'Leave a tip' });
      await expect(tipDialog).toBeVisible({ timeout: 5_000 });
      await page.waitForTimeout(400);
      await page.keyboard.press('Escape');
      await expect(tipDialog).toHaveCount(0, { timeout: 5_000 });

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `no horizontal overflow at ${viewport.width}`,
      ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }
  });

  test('reduced motion keeps a static, darker pressed state', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Runs once.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHomepage(page);
    const gold = page.locator('.homepage-experience button.gold-3d-btn', {
      hasText: 'Open the tip jar',
    });
    const point = await pointAt(gold);
    await page.mouse.move(point.x, point.y);
    await page.waitForTimeout(120);
    const rest = await readPressedStyle(gold);
    await page.mouse.down();
    const pressed = await waitForPressedStyle(
      gold,
      (style) => style.filter !== rest.filter,
      'reduced-motion gold should settle into its pressed state',
    );
    await page.mouse.up();
    expect(pressed.transform).toBe(rest.transform);
    expect(pressed.scale).toBe(rest.scale);
    expect(['none', '1']).toContain(pressed.scale);
    expect(pressed.filter).not.toBe(rest.filter);
  });
});

test.describe('Crystal Ball actions', () => {
  test('keeps compact Share and Home at the top and removes the two shortcuts', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== 'desktop',
      'The explicit viewport matrix runs once.',
    );

    await page.goto('/crystal-ball', { waitUntil: 'domcontentloaded' });
    await expect(
      page.getByRole('heading', { name: 'Crystal Ball' }),
    ).toBeVisible({ timeout: 30_000 });
    // Let the greeting typewriter finish; it re-renders the scene and can detach
    // a node between a scroll request and its box measurement.
    await page.waitForTimeout(1_800);
    const share = page.getByRole('button', { name: 'Share the Crystal Ball' });
    const home = page.getByRole('link', { name: 'Return to Home' });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await expect(share).toBeVisible();
      await expect(home).toBeVisible();
      const shareBox = await boxNow(share);
      const homeBox = await boxNow(home);

      expect(shareBox.x, `${viewport.name}: Share is left`).toBeLessThan(
        homeBox.x,
      );
      expect(
        Math.abs(shareBox.y - homeBox.y),
        `${viewport.name}: one row`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(shareBox.height - homeBox.height),
        `${viewport.name}: one scale`,
      ).toBeLessThanOrEqual(2);
      expect(
        shareBox.height,
        `${viewport.name}: compact height`,
      ).toBeGreaterThanOrEqual(30);
      expect(
        shareBox.height,
        `${viewport.name}: compact height`,
      ).toBeLessThanOrEqual(46);
      expect(homeBox.width, `${viewport.name}: compact width`).toBeLessThan(
        160,
      );

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `${viewport.name}: no horizontal overflow`,
      ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }

    // The Lucky Meter Home is the agreed reference; compare the rendered scale.
    const meter = await page.context().newPage();
    try {
      await meter.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
      const meterHome = meter.getByTestId('lucky-meter-home');
      await expect(meterHome).toBeVisible({ timeout: 20_000 });
      const meterBox = await meterHome.boundingBox();
      const crystalBox = await home.boundingBox();
      expect(meterBox).not.toBeNull();
      expect(crystalBox).not.toBeNull();
      // The meter dock adds a 0.35rem block padding to the shared pill, so the
      // reference and Crystal Ball differ by about 3.4 px at 1440. Both remain
      // in the same compact 30-46 px band and use the same `.lucky-home-btn`.
      expect(
        Math.abs(crystalBox!.height - meterBox!.height),
      ).toBeLessThanOrEqual(5);
    } finally {
      await meter.close();
    }

    await expect(
      page.getByRole('navigation', { name: 'Crystal Ball navigation' }),
    ).toHaveCount(0);
    const topActions = share.locator('xpath=..');
    await expect(
      topActions.getByRole('link', { name: 'Community Map' }),
    ).toHaveCount(0);
    await expect(
      topActions.getByRole('link', { name: 'Luck Generator' }),
    ).toHaveCount(0);

    // Share must report a result without navigating away.
    await page
      .context()
      .grantPermissions(['clipboard-read', 'clipboard-write'])
      .catch(() => {});
    page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
    await page.setViewportSize({ width: 360, height: 780 });
    await share.click();
    const status = page
      .locator('[role="status"]')
      .filter({ hasText: /copied|Share panel|Copy the link|Unable/ });
    await expect(status.first()).toBeVisible({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/crystal-ball$/);

    // Home keeps working.
    await home.click();
    await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
  });

  test('has no broken X link in the footer', async ({ page }) => {
    await openHomepage(page);
    await expect(
      page.locator('footer a[href*="x.com"], footer a[href*="twitter.com"]'),
    ).toHaveCount(0);
    await expect(
      page
        .locator(
          'footer a[href*="facebook.com"], footer a[href*="instagram.com"], footer a[href*="tiktok.com"]',
        )
        .first(),
    ).toBeVisible();
  });

  test('legacy map URLs keep their query string when redirecting to /map', async ({
    request,
  }) => {
    for (const source of [
      '/lucky-map-of-canada',
      '/where-luck-has-been-found-in-canada',
    ]) {
      const response = await request.get(`${source}?story=1&ref=legacy`, {
        maxRedirects: 0,
      });
      expect(response.status(), source).toBe(308);
      expect(response.headers()['location'], source).toContain(
        '/map?story=1&ref=legacy',
      );
    }
  });
});

test.describe('dialog containment', () => {
  test('checkout keeps focus inside, has a 44 px close target and restores the opener', async ({
    page,
  }) => {
    await openHomepage(page);
    const opener = page.locator('#personalized button.gold-3d-btn', {
      hasText: 'Choose Your Reveal',
    });
    await opener.scrollIntoViewIfNeeded();
    await opener.click();

    const dialog = page.getByRole('dialog', { name: 'Lucky Reveal' });
    await expect(dialog).toBeVisible({ timeout: 10_000 });

    const close = dialog.getByRole('button', {
      name: 'Close checkout options',
    });
    const closeBox = await close.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(closeBox!.width).toBeGreaterThanOrEqual(44);
    expect(closeBox!.height).toBeGreaterThanOrEqual(44);

    // Confirm the close button, not the overlapping kicker, receives a centre tap.
    await pointAt(close);
    await close.click();
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(dialog).toBeVisible({ timeout: 10_000 });

    for (let index = 0; index < 24; index += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]')),
      );
      expect(inside, `Tab ${index + 1} should stay in the checkout`).toBe(true);
    }

    await page.evaluate(() =>
      document.querySelector<HTMLAnchorElement>('footer a')?.focus(),
    );
    const afterBackgroundFocus = await page.evaluate(() =>
      Boolean(document.activeElement?.closest('[role="dialog"]')),
    );
    expect(afterBackgroundFocus).toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('collection binder is a named dialog with initial focus, containment and restoration', async ({
    page,
  }) => {
    await page.goto('/reveal', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });
    const opener = page
      .getByRole('button', { name: /View Collection/i })
      .first();
    await expect(opener).toBeVisible({ timeout: 30_000 });
    const dialog = page.getByRole('dialog', { name: 'Series 1 Binder' });

    // The reveal route renders its shell before hydration; a first tap can be
    // lost. Retry until the real click opens the portal.
    await expect(async () => {
      if (!(await dialog.isVisible())) {
        await opener.click();
      }
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000, intervals: [250, 500, 1_000] });
    await expect(
      dialog.getByRole('button', { name: 'Close collection binder' }),
    ).toBeFocused();

    for (let index = 0; index < 20; index += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]')),
      );
      expect(inside, `Tab ${index + 1} should stay in the binder`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('map form contains focus and the filters expose their selected state', async ({
    page,
  }) => {
    const response = await page.goto('/map', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });
    test.skip(
      !response || response.status() >= 400,
      'The map route is unavailable in this environment.',
    );
    await expect(page.locator('#lucky-story-map')).toBeVisible({
      timeout: 30_000,
    });

    const allTime = page.getByRole('button', { name: 'All-Time' });
    const lastDay = page.getByRole('button', { name: 'Last 24 Hours' });
    await expect(allTime).toHaveAttribute('aria-pressed', 'true');
    await expect(lastDay).toHaveAttribute('aria-pressed', 'false');

    // Province markers must use the same 60 ms press response as the other
    // families, while keeping their centring transform.
    const marker = page.locator('.province-marker').first();
    const markerBox = (await marker.isVisible().catch(() => false))
      ? await marker.boundingBox()
      : null;
    if (markerBox) {
      await page.mouse.move(
        markerBox.x + markerBox.width / 2,
        markerBox.y + markerBox.height / 2,
      );
      await page.mouse.down();
      await page.waitForTimeout(50);
      const markerDuration = await marker.evaluate(
        (element) => getComputedStyle(element).transitionDuration,
      );
      await page.mouse.up();
      expect(markerDuration.split(',')[0].trim()).toBe('0.06s');
    }

    // The map is a heavy client route; a fast mobile tap can arrive before its
    // handlers attach. A repeated idempotent tap is safe.
    await expect(async () => {
      await lastDay.click();
      await expect(allTime).toHaveAttribute('aria-pressed', 'false', {
        timeout: 2_000,
      });
      await expect(lastDay).toHaveAttribute('aria-pressed', 'true', {
        timeout: 2_000,
      });
    }).toPass({ timeout: 20_000, intervals: [250, 500, 1_000] });

    const opener = page
      .locator('button.gold-3d-btn', { hasText: 'Share your lucky story' })
      .first();
    const dialog = page.getByRole('dialog', { name: 'Community Stories' });
    await expect(async () => {
      if (!(await dialog.isVisible())) {
        await opener.click();
      }
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000, intervals: [250, 500, 1_000] });

    for (let index = 0; index < 20; index += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]')),
      );
      expect(inside, `Tab ${index + 1} should stay in the story form`).toBe(
        true,
      );
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('Lucky Meter hides the footer from the keyboard while the intro is locked', async ({
    page,
  }) => {
    await page.goto('/lucky-meter', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });
    await expect(page.locator('html')).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
      {
        timeout: 20_000,
      },
    );

    const state = await page.evaluate(() => {
      const footer = document.querySelector<HTMLElement>('footer');
      const note = document.querySelector<HTMLElement>('.lucky-meter-note');
      const link = footer?.querySelector('a');
      link?.focus();
      return {
        footerInert: footer?.inert === true,
        noteInert: note?.inert === true,
        footerVisibility: footer ? getComputedStyle(footer).visibility : null,
        focusedFooterLink: Boolean(link && document.activeElement === link),
      };
    });

    expect(state.footerInert).toBe(true);
    expect(state.noteInert).toBe(true);
    expect(state.footerVisibility).toBe('hidden');
    expect(state.focusedFooterLink).toBe(false);
  });
});

test.describe('recorded click audio', () => {
  test('starts once from a real press, not on hover, and collapses rapid presses', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Web Audio instrumentation is Chromium-only.',
    );
    await page.addInitScript(() => {
      const target = window as typeof window & { __clickStarts?: number[] };
      target.__clickStarts = [];
      const proto = window.AudioBufferSourceNode?.prototype;
      if (!proto) return;
      const original = proto.start;
      proto.start = function patchedStart(
        this: AudioBufferSourceNode,
        ...args: Parameters<AudioBufferSourceNode['start']>
      ) {
        target.__clickStarts?.push(performance.now());
        return original.apply(this, args);
      };
    });

    await openHomepage(page);
    const first = page.locator('#faq-btn-0');
    const starts = () =>
      page.evaluate(
        () =>
          (window as typeof window & { __clickStarts?: number[] }).__clickStarts
            ?.length ?? 0,
      );

    // Hover is silent.
    await first.hover();
    await page.waitForTimeout(250);
    expect(await starts()).toBe(0);

    await first.click();
    await expect
      .poll(starts, {
        timeout: 5_000,
        message: 'the first press should load and start the sound',
      })
      .toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(300);

    const before = await starts();
    await page.evaluate(() => {
      const button = document.querySelector('#faq-btn-1');
      for (let index = 0; index < 3; index += 1) {
        if (button instanceof HTMLElement) button.click();
      }
    });
    await page.waitForTimeout(250);
    const after = await starts();
    expect(
      after - before,
      'three clicks inside 45 ms should start at most one sound',
    ).toBeLessThanOrEqual(1);
  });
});
