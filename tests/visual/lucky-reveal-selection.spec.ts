import {
  test,
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';

/**
 * Browser-level verification for the customer-facing Lucky Reveal consolidation
 * (`specs/073-unified-lucky-reveal`, Phase 9, and `specs/084-lucky-reveal-counter`).
 *
 * These checks prove what a source inspection cannot: the homepage now shows a
 * single purchase card, the paid-reveal counter sits between that card and the
 * Tip Jar, the one popup captures both choices, the paid form posts the correct
 * type and game for all four combinations, and personal purchases send no
 * recipient data.
 *
 * The `/api/checkout` request is intercepted so no Stripe session is created and
 * no real charge can occur; the submitted form payload is inspected directly.
 */

const OPEN_LABEL = 'Choose Your Reveal';
const PAID_REVEAL_ROUTE = '/reveal/cs_test_paid_reveal_route';

const COMBINATIONS = [
  { game: '6', delivery: 'Personal Reveal', checkoutType: 'lucky_pick', amount: 'CAD $1.00' },
  { game: '7', delivery: 'Personal Reveal', checkoutType: 'lucky_pick', amount: 'CAD $1.00' },
  { game: '6', delivery: 'Gift Reveal', checkoutType: 'gift_package', amount: 'CAD $1.99' },
  { game: '7', delivery: 'Gift Reveal', checkoutType: 'gift_package', amount: 'CAD $1.99' },
];

async function mockHomepageCounters(page: Page) {
  await page.route('**/api/visits', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ visits: 12345 }) }),
  );
  // A known total proves the formatted counter value without depending on data.
  await page.route('**/api/lucky-reveals-count', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ total: 4321 }) }),
  );
}

async function openHomepage(page: Page) {
  await mockHomepageCounters(page);
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await expect(page.locator('main')).toBeVisible({ timeout: 30_000 });
}

async function openSelectionPopup(
  page: Page,
  beforeFirstOpen?: () => Promise<void>,
) {
  const button = page.locator('#personalized button.gold-3d-btn', { hasText: OPEN_LABEL });
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeVisible();
  if (beforeFirstOpen) await beforeFirstOpen();

  const dialog = page.getByRole('dialog', { name: 'Lucky Reveal' });

  // The modal is a lazily loaded client component, so on a slower mobile run the
  // first tap can land before React has hydrated and no handler runs yet. Retry
  // until the dialog actually appears rather than assuming the first tap worked.
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await button.click();
    }
    await expect(dialog).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000, intervals: [250, 500, 1_000] });

  return dialog;
}

test.describe('Unified Lucky Reveal selection', () => {
  test('homepage shows one reveal card with the paid-reveal counter directly below it', async ({ page }) => {
    await openHomepage(page);

    const section = page.locator('#personalized');
    await expect(section.locator('article.homepage-offer')).toHaveCount(1);
    await expect(section.getByRole('button', { name: OPEN_LABEL })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Gift the Gift Edition' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Choose Lucky Reveal' })).toHaveCount(0);

    // The paid-reveal counter replaces the previously reserved map slot, so it
    // sits between the reveal section and the Tip Jar and shows the real total.
    const counter = page.locator('#lucky-reveals-counter');
    await expect(counter).toHaveCount(1);
    await expect(counter).toContainText('LUCKY REVEALS CREATED TO DATE');
    await expect(counter).toContainText('4,321');
    await expect(page.locator('#lucky-map')).toHaveCount(0);

    const layout = await page.evaluate(() => {
      const reveal = document.getElementById('personalized')!;
      const counterElement = document.getElementById('lucky-reveals-counter')!;
      const tipJar = document.getElementById('tip-jar-section')!;
      const follows = (first: Element, second: Element) =>
        Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

      return {
        afterRevealInDom: follows(reveal, counterElement),
        beforeTipJarInDom: follows(counterElement, tipJar),
        revealBottom: reveal.getBoundingClientRect().bottom + window.scrollY,
        counterTop: counterElement.getBoundingClientRect().top + window.scrollY,
        tipJarTop: tipJar.getBoundingClientRect().top + window.scrollY,
      };
    });

    expect(layout.afterRevealInDom).toBe(true);
    expect(layout.beforeTipJarInDom).toBe(true);
    expect(layout.counterTop).toBeGreaterThanOrEqual(layout.revealBottom - 1);
    expect(layout.counterTop).toBeLessThan(layout.tipJarTop);
  });

  for (const combination of COMBINATIONS) {
    test(`${combination.game} Pick + ${combination.delivery} posts the correct checkout payload`, async ({ page }) => {
      await openHomepage(page);
      const dialog = await openSelectionPopup(page);

      await dialog.getByRole('radio', { name: `${combination.game} Pick` }).check();
      await dialog.getByRole('radio', { name: new RegExp(combination.delivery) }).check();

      // The popup itself states the amount that will be charged.
      await expect(dialog.locator('.checkout-modal-summary')).toContainText(combination.amount);

      if (combination.delivery === 'Gift Reveal') {
        await dialog.getByLabel(/Recipient name/i).fill('Test Recipient');
        await dialog.getByLabel(/Recipient email/i).fill('recipient@example.com');
      } else {
        await expect(dialog.getByLabel(/Recipient email/i)).toHaveCount(0);
      }

      let payload: URLSearchParams | null = null;
      await page.route('**/api/checkout', async (route) => {
        payload = new URLSearchParams(route.request().postData() ?? '');
        // Stop here: no Stripe session, no charge, no email.
        await route.fulfill({ status: 303, headers: { location: '/?payment=cancelled' }, body: '' });
      });

      await dialog.getByRole('button', { name: /Continue to secure checkout/i }).click();

      await expect.poll(() => payload, { timeout: 15_000 }).not.toBeNull();
      const submitted = payload as unknown as URLSearchParams;
      expect(submitted.get('checkoutType')).toBe(combination.checkoutType);
      expect(submitted.get('luckyPickGame')).toBe(combination.game);

      if (combination.delivery === 'Gift Reveal') {
        expect(submitted.get('recipientEmail')).toBe('recipient@example.com');
        expect(submitted.get('recipientName')).toBe('Test Recipient');
      } else {
        // A personal purchase carries no gift recipient data, so nothing can
        // hand it to the email delivery path.
        expect(submitted.get('recipientEmail')).toBeNull();
        expect(submitted.get('recipientName')).toBeNull();
      }
    });
  }

  test('keyboard controls choose both options and Escape closes the popup', async ({ page }) => {
    await openHomepage(page);

    const firstDialog = await openSelectionPopup(page);
    await page.keyboard.press('Escape');
    await expect(firstDialog).toHaveCount(0);

    const dialog = await openSelectionPopup(page);

    // Arrow keys move through the game group and select 7 Pick.
    const sixPick = dialog.getByRole('radio', { name: '6 Pick' });
    await sixPick.focus();
    await expect(sixPick).toBeChecked();
    await page.keyboard.press('ArrowDown');
    await expect(dialog.getByRole('radio', { name: '7 Pick' })).toBeChecked();

    // Arrow keys move through the delivery group and select the Gift Reveal.
    const personal = dialog.getByRole('radio', { name: /Personal Reveal/ });
    await personal.focus();
    await expect(personal).toBeChecked();
    await page.keyboard.press('ArrowDown');
    const gift = dialog.getByRole('radio', { name: /Gift Reveal/ });
    await expect(gift).toBeChecked();
    await expect(dialog.getByLabel(/Recipient email/i)).toBeVisible();
    await expect(dialog.locator('.checkout-modal-summary')).toContainText('CAD $1.99');

    // The paid submit control is reachable and activatable by keyboard alone.
    let payload: URLSearchParams | null = null;
    await page.route('**/api/checkout', async (route) => {
      payload = new URLSearchParams(route.request().postData() ?? '');
      await route.fulfill({ status: 303, headers: { location: '/?payment=cancelled' }, body: '' });
    });

    await dialog.getByLabel(/Recipient name/i).fill('Keyboard Recipient');
    await dialog.getByLabel(/Recipient email/i).fill('keyboard@example.com');

    const submit = dialog.getByRole('button', { name: /Continue to secure checkout/i });
    await submit.focus();
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BUTTON');
    await page.keyboard.press('Enter');

    await expect.poll(() => payload, { timeout: 15_000 }).not.toBeNull();
    const submitted = payload as unknown as URLSearchParams;
    expect(submitted.get('checkoutType')).toBe('gift_package');
    expect(submitted.get('luckyPickGame')).toBe('7');
  });

  test('reduced motion keeps the selection popup fully usable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHomepage(page);

    const dialog = await openSelectionPopup(page);
    await dialog.getByRole('radio', { name: /Gift Reveal/ }).check();
    await expect(dialog.getByLabel(/Recipient email/i)).toBeVisible();
    await expect(dialog.locator('.checkout-modal-summary')).toContainText('CAD $1.99');

    // Chromium reports a sub-microsecond value for a removed transition, so the
    // durations are compared numerically instead of as formatted strings.
    const durations = await page
      .locator('.checkout-delivery-option')
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    const seconds = durations.split(',').map((value) => Number.parseFloat(value));
    expect(seconds.length).toBeGreaterThan(0);
    expect(seconds.every((value) => Number.isFinite(value) && value <= 0.001)).toBe(true);
  });

  test('selection popup offers no free preview or payment bypass', async ({ page }) => {
    await openHomepage(page);
    const dialog = await openSelectionPopup(page);

    await expect(dialog.getByRole('button', { name: /Preview Reveal/i })).toHaveCount(0);
    await expect(dialog.getByText(/no payment is taken/i)).toHaveCount(0);
    await expect(dialog.locator('.checkout-modal-preview')).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: /Continue to secure checkout/i })).toBeVisible();
  });

  test('paid reveal popup keeps the reveal and drops the Little Luck Map invitation', async ({ page }) => {
    await page.route('**/api/verify-session**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          game: '6',
          metadata: { checkoutType: 'lucky_pick' },
          reveal: {
            game: '6',
            numbers: [3, 9, 14, 22, 31, 45],
            luckyColor: 'Star Gold',
            luckyDay: 'Friday',
          },
        }),
      }),
    );

    await openHomepage(page);
    await page.goto('/?payment=success&session_id=cs_test_paid_reveal', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });

    const reveal = page.getByRole('dialog', { name: 'Your lucky reveal is here' });
    await expect(reveal).toBeVisible({ timeout: 15_000 });
    await expect(reveal.getByRole('button', { name: /Little Luck Map/i })).toHaveCount(0);
    await expect(reveal.getByRole('button', { name: /Close lucky reveal/i })).toBeVisible();
    await expect(reveal.getByRole('group', { name: 'Share your reveal' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(reveal).toHaveCount(0);
  });

  test('paid reveal close button is clickable at 1280x720', async ({ browser }, testInfo) => {
    // This spec is in VIEWPORT_INDEPENDENT_SPECS, so it uses its own browser
    // context to pin the reviewed 1280x720 viewport.
    const context = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      colorScheme: 'dark',
      locale: 'en-CA',
    });
    const page = await context.newPage();

    try {
      await page.route('**/api/verify-session**', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            game: '6',
            metadata: { checkoutType: 'lucky_pick' },
            reveal: {
              game: '6',
              numbers: [3, 9, 14, 22, 31, 45],
              luckyColor: 'Star Gold',
              luckyDay: 'Friday',
            },
          }),
        }),
      );

      await openHomepage(page);
      await page.goto('/?payment=success&session_id=cs_test_paid_reveal', {
        waitUntil: 'domcontentloaded',
        timeout: 60_000,
      });

      const reveal = page.getByRole('dialog', { name: 'Your lucky reveal is here' });
      await expect(reveal).toBeVisible({ timeout: 15_000 });
      const closeButton = reveal.getByRole('button', { name: /Close lucky reveal/i });
      await expect(closeButton).toBeVisible();

      await closeButton.click();
      await expect(reveal).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});

type OverlayViewport = {
  name: string;
  width: number;
  height: number;
  mobile: boolean;
};

const OVERLAY_VIEWPORTS: OverlayViewport[] = [
  { name: 'desktop 1280x720', width: 1280, height: 720, mobile: false },
  { name: 'mobile 360x780', width: 360, height: 780, mobile: true },
];

async function openOverlayContext(
  browser: Browser,
  testInfo: TestInfo,
  viewport: OverlayViewport,
) {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    locale: 'en-CA',
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
  });
  const page = await context.newPage();
  return { context, page };
}

async function mockPaidRevealSession(page: Page, holdUntil?: Promise<void>) {
  await page.route('**/api/verify-session**', async (route) => {
    if (holdUntil) await holdUntil;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        game: '6',
        metadata: { checkoutType: 'lucky_pick' },
        reveal: {
          game: '6',
          numbers: [3, 9, 14, 22, 31, 45],
          luckyColor: 'Star Gold',
          luckyDay: 'Friday',
        },
      }),
    });
  });
}

async function readScrollLockState(page: Page) {
  return page.evaluate(() => ({
    documentOverflow: document.documentElement.style.overflow,
    bodyOverflow: document.body.style.overflow,
    documentOverscroll: document.documentElement.style.overscrollBehavior,
    bodyOverscroll: document.body.style.overscrollBehavior,
    bodyPaddingRight: document.body.style.paddingRight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  }));
}

async function readRevealInertState(page: Page) {
  return page.evaluate(() => {
    const main = document.getElementById('main-content') as
      | (HTMLElement & { inert: boolean })
      | null;
    const skipLink = document.querySelector('.skip-link') as
      | (HTMLElement & { inert: boolean })
      | null;
    return {
      mainConnected: Boolean(main),
      skipLinkConnected: Boolean(skipLink),
      mainInert: main?.inert ?? null,
      skipLinkInert: skipLink?.inert ?? null,
    };
  });
}

async function readActiveDialogFocus(page: Page) {
  return page.evaluate(() => {
    const dialog = document.querySelector(
      '[role="dialog"][aria-labelledby="lucky-reveal-title"]',
    );
    const active = document.activeElement;
    return {
      inside: Boolean(dialog && active && dialog.contains(active)),
      tagName: active?.tagName ?? null,
      label: active?.getAttribute('aria-label') ?? active?.textContent?.trim().slice(0, 80) ?? null,
    };
  });
}

/** Real touch drag through the mobile Chromium CDP input domain. */
async function touchSwipe(
  context: BrowserContext,
  page: Page,
  gesture: { x: number; y: number; yDistance: number },
) {
  const client = await context.newCDPSession(page);
  const steps = 10;
  const { x, y, yDistance } = gesture;
  const nextFrame = () =>
    page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );

  try {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    });
    for (let step = 1; step <= steps; step += 1) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + (yDistance * step) / steps, id: 1 }],
      });
      await nextFrame();
    }
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await nextFrame();
  } finally {
    await client.detach();
  }
}

/** Reports which element paints on top at the close button, dialog and header. */
async function readCheckoutStack(dialog: Locator) {
  return dialog.evaluate((element) => {
    const backdrop = element.closest('.checkout-modal-backdrop');
    const dialogBox = element.getBoundingClientRect();
    const close = element.querySelector('.checkout-modal-close');
    const closeBox = close?.getBoundingClientRect();
    const topAt = (x: number, y: number) => {
      const stack = document.elementsFromPoint(x, y);
      const top = stack[0] ?? null;
      return {
        topTag: top?.tagName ?? null,
        topIsBackdrop: Boolean(top?.closest('.checkout-modal-backdrop')),
        topIsDialog: Boolean(top?.closest('.checkout-modal')),
        topIsClose: Boolean(top?.closest('.checkout-modal-close')),
        stackTags: stack.slice(0, 6).map((node) => node.tagName),
      };
    };

    return {
      backdropParentTag: backdrop?.parentElement?.tagName ?? null,
      insideShell: Boolean(element.closest('.lucky-site-shell')),
      backdropZIndex: backdrop ? getComputedStyle(backdrop).zIndex : null,
      closePoint: closeBox
        ? topAt(closeBox.left + closeBox.width / 2, closeBox.top + closeBox.height / 2)
        : null,
      dialogPoint: topAt(
        dialogBox.left + dialogBox.width / 2,
        dialogBox.top + dialogBox.height / 2,
      ),
      headerPoint: topAt(10, 10),
    };
  });
}

/** Attempts wheel and keyboard scrolling over the backdrop at the current scroll offset. */
async function attemptWheelAndKeyboardScroll(page: Page) {
  await page.mouse.move(10, 10);
  await page.mouse.wheel(0, 900);
  await page.keyboard.press('PageDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Home');
  await page.mouse.wheel(0, -900);
}

test.describe('Homepage modal layering and scroll lock (audit D1 and D3)', () => {
  test('checkout modal at 1280x720 portals above the hero, locks scrolling, preserves focus and form styling, and restores after close', async ({ browser }, testInfo) => {
    test.setTimeout(90_000);
    const viewport = OVERLAY_VIEWPORTS[0];
    const { context, page } = await openOverlayContext(browser, testInfo, viewport);

    try {
      await openHomepage(page);
      const opener = page.locator('#personalized button.gold-3d-btn', { hasText: OPEN_LABEL });
      await opener.scrollIntoViewIfNeeded();
      await expect(opener).toBeVisible();
      // Wait for hydration before touching inline document styles, so React
      // does not report a hydration attribute mismatch.
      await expect(page.locator('button[data-hydrated="true"]').first()).toBeVisible({ timeout: 30_000 });

      // Pre-existing inline overflow must be restored exactly, not cleared.
      await page.evaluate(() => {
        document.documentElement.style.overflow = 'auto';
        document.body.style.overflow = 'auto';
      });

      let scrollBeforeOpen = 0;
      const dialog = await openSelectionPopup(page, async () => {
        scrollBeforeOpen = await page.evaluate(() => window.scrollY);
      });
      await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeOpen);

      const stack = await readCheckoutStack(dialog);
      expect(stack.backdropParentTag).toBe('BODY');
      expect(stack.insideShell).toBe(false);
      expect(stack.backdropZIndex).toBe('31');
      expect(stack.closePoint?.topIsClose).toBe(true);
      expect(stack.dialogPoint?.topIsDialog).toBe(true);
      expect(stack.headerPoint?.topIsBackdrop).toBe(true);

      // Focus starts on the close control and Tab stays inside the portaled dialog.
      await expect(dialog.getByRole('button', { name: 'Close checkout options' })).toBeFocused();
      for (let index = 0; index < 12; index += 1) {
        await page.keyboard.press('Tab');
        const focusInside = await page.evaluate(() =>
          Boolean(document.activeElement?.closest('[role="dialog"]')),
        );
        expect(focusInside, `Tab ${index + 1} escaped the checkout dialog`).toBe(true);
      }

      // Selection works and the shell's field focus styling survives the portal.
      await dialog.getByRole('radio', { name: /Gift Reveal/ }).check();
      await expect(dialog.locator('.checkout-modal-summary')).toContainText('CAD $1.99');
      const recipientEmail = dialog.getByLabel(/Recipient email/i);
      await recipientEmail.focus();
      const readEmailStyle = () =>
        recipientEmail.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            boxShadow: style.boxShadow,
            borderColor: style.borderColor,
            transitionProperty: style.transitionProperty,
            focused: element.matches(':focus'),
          };
        });
      // The shell focus rule transitions over 180 ms; wait for its end state.
      await recipientEmail.evaluate((element) =>
        Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined))),
      );
      await expect
        .poll(async () => (await readEmailStyle()).boxShadow, { timeout: 2_000 })
        .toContain('rgba(92, 226, 190, 0.16) 0px 0px 0px 4px');
      const emailStyle = await readEmailStyle();
      expect(emailStyle.focused).toBe(true);
      expect(emailStyle.borderColor).toContain('255, 227, 129');
      expect(emailStyle.transitionProperty).toContain('border-color');

      // Wheel and keyboard scrolling cannot move the page or let the hero cover the dialog.
      await attemptWheelAndKeyboardScroll(page);
      expect((await readScrollLockState(page)).scrollY).toBe(scrollBeforeOpen);
      // Keyboard keys can scroll the dialog body itself; return its top to the
      // viewport and confirm the hero still cannot cover any modal control.
      await dialog.evaluate((element) => {
        element.scrollTop = 0;
      });
      const stackAfterScroll = await readCheckoutStack(dialog);
      expect(stackAfterScroll.closePoint?.topIsClose).toBe(true);
      expect(stackAfterScroll.dialogPoint?.topIsDialog).toBe(true);
      expect(stackAfterScroll.headerPoint?.topIsBackdrop).toBe(true);

      // Close remains clickable, focus returns to the opener and every style restores.
      await dialog.getByRole('button', { name: 'Close checkout options' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
      const restored = await readScrollLockState(page);
      expect(restored.documentOverflow).toBe('auto');
      expect(restored.bodyOverflow).toBe('auto');
      expect(restored.documentOverscroll).toBe('');
      expect(restored.bodyOverscroll).toBe('');
      expect(restored.bodyPaddingRight).toBe('');
      expect(restored.scrollY).toBe(scrollBeforeOpen);

      // The Tip Jar uses the same CheckoutModal and must stay layered and locked.
      const tipOpener = page.locator('#tip-jar-section button.gold-3d-btn', { hasText: 'Open the tip jar' });
      await tipOpener.scrollIntoViewIfNeeded();
      await expect(tipOpener).toBeVisible();
      const tipScrollBeforeOpen = await page.evaluate(() => window.scrollY);
      await tipOpener.click();
      const tipDialog = page.getByRole('dialog', { name: 'Leave a tip' });
      await expect(tipDialog).toBeVisible({ timeout: 10_000 });
      await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
      expect(await page.evaluate(() => window.scrollY)).toBe(tipScrollBeforeOpen);
      const tipStack = await readCheckoutStack(tipDialog);
      expect(tipStack.backdropParentTag).toBe('BODY');
      expect(tipStack.insideShell).toBe(false);
      expect(tipStack.closePoint?.topIsClose).toBe(true);
      expect(tipStack.headerPoint?.topIsBackdrop).toBe(true);
      await tipDialog.getByLabel(/Tip amount/i).fill('5.00');
      await expect(tipDialog.getByLabel(/Tip amount/i)).toHaveValue('5.00');
      await tipDialog.getByRole('button', { name: 'Close checkout options' }).click();
      await expect(tipDialog).toHaveCount(0);
      await expect(tipOpener).toBeFocused();
      const tipRestored = await readScrollLockState(page);
      expect(tipRestored.documentOverflow).toBe('auto');
      expect(tipRestored.bodyOverflow).toBe('auto');
      expect(tipRestored.documentOverscroll).toBe('');
      expect(tipRestored.bodyOverscroll).toBe('');
      expect(tipRestored.bodyPaddingRight).toBe('');
      expect(tipRestored.scrollY).toBe(tipScrollBeforeOpen);

      // Opening again after cleanup works and the paid form still posts its existing payload.
      const reopened = await openSelectionPopup(page);
      await reopened.getByRole('radio', { name: '7 Pick' }).check();
      await reopened.getByRole('radio', { name: /Gift Reveal/ }).check();
      await reopened.getByLabel(/Recipient name/i).fill('Portal Recipient');
      await reopened.getByLabel(/Recipient email/i).fill('portal@example.com');
      let payload: URLSearchParams | null = null;
      await page.route('**/api/checkout', async (route) => {
        payload = new URLSearchParams(route.request().postData() ?? '');
        await route.fulfill({ status: 303, headers: { location: '/?payment=cancelled' }, body: '' });
      });
      await reopened.getByRole('button', { name: /Continue to secure checkout/i }).click();
      await expect.poll(() => payload, { timeout: 15_000 }).not.toBeNull();
      const submitted = payload as unknown as URLSearchParams;
      expect(submitted.get('checkoutType')).toBe('gift_package');
      expect(submitted.get('luckyPickGame')).toBe('7');
      expect(submitted.get('recipientEmail')).toBe('portal@example.com');
    } finally {
      await context.close();
    }
  });

  test('checkout modal at 360x780 blocks touch and keyboard background scrolling while the long gift form scrolls independently and restores on close', async ({ browser }, testInfo) => {
    test.setTimeout(90_000);
    const viewport = OVERLAY_VIEWPORTS[1];
    const { context, page } = await openOverlayContext(browser, testInfo, viewport);

    try {
      await openHomepage(page);
      const opener = page.locator('#personalized button.gold-3d-btn', { hasText: OPEN_LABEL });
      await opener.scrollIntoViewIfNeeded();
      await expect(opener).toBeVisible();
      await expect(page.locator('button[data-hydrated="true"]').first()).toBeVisible({ timeout: 30_000 });
      await page.evaluate(() => {
        document.documentElement.style.overflow = 'auto';
        document.body.style.overflow = 'auto';
      });

      let scrollBeforeOpen = 0;
      const dialog = await openSelectionPopup(page, async () => {
        scrollBeforeOpen = await page.evaluate(() => window.scrollY);
      });
      await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeOpen);

      const stack = await readCheckoutStack(dialog);
      expect(stack.backdropParentTag).toBe('BODY');
      expect(stack.insideShell).toBe(false);
      expect(stack.closePoint?.topIsClose).toBe(true);
      expect(stack.headerPoint?.topIsBackdrop).toBe(true);

      // The gift form is taller than the dialog, so the dialog must scroll itself.
      await dialog.getByRole('radio', { name: /Gift Reveal/ }).check();
      const formMetrics = await dialog.evaluate((element) => ({
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        scrollTop: element.scrollTop,
      }));
      expect(formMetrics.scrollHeight).toBeGreaterThan(formMetrics.clientHeight);
      expect(formMetrics.scrollTop).toBe(0);

      // A touch drag inside the dialog scrolls the dialog only.
      await touchSwipe(context, page, { x: 30, y: 640, yDistance: -360 });
      await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      expect((await readScrollLockState(page)).scrollY).toBe(scrollBeforeOpen);

      // At the dialog boundary, more dialog and backdrop swipes chain nowhere.
      await dialog.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await touchSwipe(context, page, { x: 30, y: 650, yDistance: -420 });
      await touchSwipe(context, page, { x: 5, y: 650, yDistance: -420 });
      await touchSwipe(context, page, { x: 5, y: 200, yDistance: 420 });
      await attemptWheelAndKeyboardScroll(page);
      expect((await readScrollLockState(page)).scrollY).toBe(scrollBeforeOpen);

      // The bottom of the long form is reachable and its controls stay usable.
      const submit = dialog.getByRole('button', { name: /Continue to secure checkout/i });
      await submit.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          submit.evaluate((element) => {
            const box = element.getBoundingClientRect();
            return box.top >= 0 && box.bottom <= window.innerHeight;
          }),
        )
        .toBe(true);
      const submitHit = await submit.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return {
          insideViewport: box.top >= 0 && box.bottom <= window.innerHeight,
          hit: Boolean(top?.closest('button[type="submit"]')),
        };
      });
      expect(submitHit.insideViewport).toBe(true);
      expect(submitHit.hit).toBe(true);
      await dialog.getByLabel(/Recipient name/i).fill('Mobile Recipient');
      await expect(dialog.getByLabel(/Recipient name/i)).toHaveValue('Mobile Recipient');

      // Return to the top, tap close, and confirm styles, scroll and focus restore.
      await dialog.evaluate((element) => {
        element.scrollTop = 0;
      });
      await expect.poll(() => dialog.evaluate((element) => element.scrollTop)).toBe(0);
      const closeButton = dialog.getByRole('button', { name: 'Close checkout options' });
      await expect(closeButton).toBeVisible();
      await closeButton.tap();
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
      const restored = await readScrollLockState(page);
      expect(restored.documentOverflow).toBe('auto');
      expect(restored.bodyOverflow).toBe('auto');
      expect(restored.documentOverscroll).toBe('');
      expect(restored.bodyOverscroll).toBe('');
      expect(restored.bodyPaddingRight).toBe('');
      expect(restored.scrollY).toBe(scrollBeforeOpen);

      // The background scrolls again once the lock releases.
      await touchSwipe(context, page, {
        x: Math.round(viewport.width / 2),
        y: Math.round(viewport.height * 0.7),
        yDistance: -300,
      });
      await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(scrollBeforeOpen);
    } finally {
      await context.close();
    }
  });

  for (const viewport of OVERLAY_VIEWPORTS) {
    test(`paid reveal at ${viewport.name} locks background scrolling, closes by its button and restores overflow`, async ({ browser }, testInfo) => {
      test.setTimeout(90_000);
      const { context, page } = await openOverlayContext(browser, testInfo, viewport);

      try {
        let releaseVerification = () => {};
        const verificationGate = new Promise<void>((resolve) => {
          releaseVerification = resolve;
        });
        await mockPaidRevealSession(page, verificationGate);
        await openHomepage(page);
        await page.goto('/?payment=success&session_id=cs_test_modal_scroll_lock', {
          waitUntil: 'domcontentloaded',
          timeout: 60_000,
        });
        await expect(page.locator('main')).toBeVisible({ timeout: 30_000 });
        await expect(page.locator('button[data-hydrated="true"]').first()).toBeVisible({ timeout: 30_000 });

        // Hold the mocked verification response so the page has a known nonzero
        // scroll position before the paid reveal opens and locks the document.
        await page.evaluate(() => window.scrollTo({ top: 600, left: 0, behavior: 'instant' }));
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        const scrollBeforeOpen = await page.evaluate(() => ({
          x: window.scrollX,
          y: window.scrollY,
        }));
        expect(scrollBeforeOpen.y).toBeGreaterThan(0);
        releaseVerification();

        const reveal = page.getByRole('dialog', { name: 'Your lucky reveal is here' });
        await expect(reveal).toBeVisible({ timeout: 15_000 });
        await expect(reveal).toHaveAttribute('aria-modal', 'true');
        await expect(reveal).toHaveAttribute('aria-labelledby', 'lucky-reveal-title');
        await expect(page.locator('#lucky-reveal-title')).toBeVisible();
        const closeButton = reveal.getByRole('button', { name: /Close lucky reveal/i });
        await expect(closeButton).toBeFocused();

        const inertWhileOpen = await readRevealInertState(page);
        expect(inertWhileOpen.mainConnected).toBe(true);
        expect(inertWhileOpen.skipLinkConnected).toBe(true);
        expect(inertWhileOpen.mainInert).toBe(true);
        expect(inertWhileOpen.skipLinkInert).toBe(true);

        // Reverse tabbing from Close wraps to the last control in the reveal
        // body and brings it into view inside that scroller without moving the
        // locked page.
        const scroller = reveal.locator('.lucky-reveal-scroll');
        expect(
          await scroller.evaluate(
            (element) => element.scrollHeight > element.clientHeight,
          ),
        ).toBe(true);
        expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
        await page.keyboard.press('Shift+Tab');
        const downloadButton = reveal.getByRole('button', {
          name: 'Download the image',
          exact: true,
        });
        await expect(downloadButton).toBeFocused();
        await expect
          .poll(() =>
            downloadButton.evaluate((element) => {
              const box = element.getBoundingClientRect();
              const scrollRegion = element.closest('.lucky-reveal-scroll');
              if (!scrollRegion) return false;
              const clip = scrollRegion.getBoundingClientRect();
              return (
                box.height > 0 &&
                box.top >= Math.max(0, clip.top) &&
                box.bottom <= Math.min(window.innerHeight, clip.bottom)
              );
            }),
          )
          .toBe(true);
        expect(
          await scroller.evaluate((element) => element.scrollTop),
        ).toBeGreaterThan(0);
        expect(await page.evaluate(() => window.scrollY)).toBe(
          scrollBeforeOpen.y,
        );

        for (let index = 0; index < 16; index += 1) {
          await page.keyboard.press('Tab');
          expect(
            (await readActiveDialogFocus(page)).inside,
            `Tab ${index + 1} escaped the paid reveal at ${viewport.name}`,
          ).toBe(true);
        }
        for (let index = 0; index < 16; index += 1) {
          await page.keyboard.press('Shift+Tab');
          expect(
            (await readActiveDialogFocus(page)).inside,
            `Shift+Tab ${index + 1} escaped the paid reveal at ${viewport.name}`,
          ).toBe(true);
        }

        await page.evaluate(() => {
          const backgroundControl = document.querySelector<HTMLElement>(
            '#main-content button',
          );
          backgroundControl?.focus();
        });
        await expect.poll(async () => (await readActiveDialogFocus(page)).inside).toBe(true);

        await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');
        expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');
        expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeOpen.y);

        const portal = await reveal.evaluate((element) => ({
          overlayParentIsBody: element.parentElement?.parentElement === document.body,
          insideShell: Boolean(element.closest('.lucky-site-shell')),
          overlayZIndex: element.parentElement ? getComputedStyle(element.parentElement).zIndex : null,
        }));
        expect(portal.overlayParentIsBody).toBe(true);
        expect(portal.insideShell).toBe(false);
        expect(portal.overlayZIndex).toBe('50');

        // The paid reveal body keeps its own scroll while the page stays put.
        await scroller.evaluate((element) => {
          element.scrollTop = 180;
        });
        await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

        await page.mouse.move(6, Math.round(viewport.height / 2));
        await page.mouse.wheel(0, 900);
        await page.keyboard.press('PageDown');
        await page.keyboard.press('End');
        await page.keyboard.press('Home');
        await page.mouse.wheel(0, -900);
        if (viewport.mobile) {
          await touchSwipe(context, page, { x: 6, y: Math.round(viewport.height * 0.7), yDistance: -420 });
          await touchSwipe(context, page, { x: 6, y: Math.round(viewport.height * 0.3), yDistance: 420 });
          await touchSwipe(context, page, { x: 30, y: Math.round(viewport.height * 0.7), yDistance: -300 });
        }

        const locked = await readScrollLockState(page);
        expect(locked.scrollX).toBe(scrollBeforeOpen.x);
        expect(locked.scrollY).toBe(scrollBeforeOpen.y);
        expect(locked.documentOverflow).toBe('hidden');
        expect(locked.bodyOverflow).toBe('hidden');

        // The close control still receives real pointer input after the scroll attempts.
        await expect(closeButton).toBeVisible();
        const closeHit = await closeButton.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return Boolean(top?.closest('button[aria-label="Close lucky reveal"]'));
        });
        expect(closeHit).toBe(true);
        await closeButton.click();
        await expect(reveal).toHaveCount(0);
        const opener = page.locator('#personalized button.gold-3d-btn', { hasText: OPEN_LABEL });
        await expect(opener).toBeFocused();
        const inertAfterClose = await readRevealInertState(page);
        expect(inertAfterClose.mainInert).toBe(false);
        expect(inertAfterClose.skipLinkInert).toBe(false);
        await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('');
        const restored = await readScrollLockState(page);
        expect(restored.documentOverflow).toBe('');
        expect(restored.bodyOverflow).toBe('');
        expect(restored.documentOverscroll).toBe('');
        expect(restored.bodyOverscroll).toBe('');
        expect(restored.bodyPaddingRight).toBe('');
        expect(restored.scrollX).toBe(scrollBeforeOpen.x);
        expect(restored.scrollY).toBe(scrollBeforeOpen.y);

        // The homepage scrolls normally again after the paid reveal closes.
        if (viewport.mobile) {
          await touchSwipe(context, page, {
            x: Math.round(viewport.width / 2),
            y: Math.round(viewport.height * 0.7),
            yDistance: -300,
          });
        } else {
          await page.mouse.move(viewport.width / 2, viewport.height / 2);
          await page.mouse.wheel(0, 500);
        }
        await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBeGreaterThan(0);
      } finally {
        await context.close();
      }
    });
  }

  for (const viewport of OVERLAY_VIEWPORTS) {
    test(`paid reveal at ${viewport.name} closes once on Escape and restores the homepage opener`, async ({ browser }, testInfo) => {
      test.setTimeout(90_000);
      const { context, page } = await openOverlayContext(browser, testInfo, viewport);

      try {
        await mockPaidRevealSession(page);
        await openHomepage(page);
        await page.goto('/?payment=success&session_id=cs_test_paid_reveal_escape', {
          waitUntil: 'domcontentloaded',
          timeout: 60_000,
        });
        await expect(page.locator('main')).toBeVisible({ timeout: 30_000 });
        await expect(page.locator('button[data-hydrated="true"]').first()).toBeVisible({ timeout: 30_000 });

        const reveal = page.getByRole('dialog', { name: 'Your lucky reveal is here' });
        await expect(reveal).toBeVisible({ timeout: 15_000 });
        const closeButton = reveal.getByRole('button', { name: /Close lucky reveal/i });
        await expect(closeButton).toBeFocused();
        await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('hidden');

        const inertWhileOpen = await readRevealInertState(page);
        expect(inertWhileOpen.mainInert).toBe(true);
        expect(inertWhileOpen.skipLinkInert).toBe(true);

        await page.evaluate(() => {
          const testWindow = window as typeof window & { __lpcReplaceStateCount?: number };
          const originalReplaceState = window.history.replaceState.bind(window.history);
          testWindow.__lpcReplaceStateCount = 0;
          window.history.replaceState = (...args: Parameters<History['replaceState']>) => {
            testWindow.__lpcReplaceStateCount = (testWindow.__lpcReplaceStateCount ?? 0) + 1;
            return originalReplaceState(...args);
          };
        });

        await page.keyboard.press('Escape');
        await expect(reveal).toHaveCount(0);
        const opener = page.locator('#personalized button.gold-3d-btn', { hasText: OPEN_LABEL });
        await expect(opener).toBeFocused();

        const replaceStateCount = await page.evaluate(() => {
          const testWindow = window as typeof window & { __lpcReplaceStateCount?: number };
          return testWindow.__lpcReplaceStateCount ?? 0;
        });
        expect(replaceStateCount).toBe(1);

        const inertAfterClose = await readRevealInertState(page);
        expect(inertAfterClose.mainInert).toBe(false);
        expect(inertAfterClose.skipLinkInert).toBe(false);
        const restored = await readScrollLockState(page);
        expect(restored.documentOverflow).toBe('');
        expect(restored.bodyOverflow).toBe('');
        expect(restored.documentOverscroll).toBe('');
        expect(restored.bodyOverscroll).toBe('');
        expect(restored.bodyPaddingRight).toBe('');

        const urlAfterEscape = page.url();
        await page.keyboard.press('Escape');
        await expect(reveal).toHaveCount(0);
        await expect(opener).toBeFocused();
        expect(page.url()).toBe(urlAfterEscape);
        const replaceStateCountAfterSecondEscape = await page.evaluate(() => {
          const testWindow = window as typeof window & { __lpcReplaceStateCount?: number };
          return testWindow.__lpcReplaceStateCount ?? 0;
        });
        expect(replaceStateCountAfterSecondEscape).toBe(1);
      } finally {
        await context.close();
      }
    });
  }

  for (const viewport of OVERLAY_VIEWPORTS) {
    test(`reveal route at ${viewport.name} keeps focus contained and navigates home on close`, async ({ browser }, testInfo) => {
      test.setTimeout(90_000);
      const { context, page } = await openOverlayContext(browser, testInfo, viewport);

      try {
        await mockPaidRevealSession(page);
        await mockHomepageCounters(page);
        await page.goto(PAID_REVEAL_ROUTE, {
          waitUntil: 'domcontentloaded',
          timeout: 60_000,
        });

        const reveal = page.getByRole('dialog', { name: 'Your lucky reveal is here' });
        await expect(reveal).toBeVisible({ timeout: 15_000 });
        await expect(reveal).toHaveAttribute('aria-modal', 'true');
        const closeButton = reveal.getByRole('button', { name: /Close lucky reveal/i });
        await expect(closeButton).toBeFocused();

        const inertWhileOpen = await readRevealInertState(page);
        expect(inertWhileOpen.mainConnected).toBe(true);
        expect(inertWhileOpen.skipLinkConnected).toBe(true);
        expect(inertWhileOpen.mainInert).toBe(true);
        expect(inertWhileOpen.skipLinkInert).toBe(true);

        await closeButton.click();
        await page.waitForURL((url) => url.pathname === '/', { timeout: 30_000 });
        await expect(page.locator('main')).toBeVisible({ timeout: 30_000 });
        await expect(page.getByRole('dialog', { name: 'Your lucky reveal is here' })).toHaveCount(0);
        const inertAfterNavigation = await readRevealInertState(page);
        expect(inertAfterNavigation.mainInert).toBe(false);
        expect(inertAfterNavigation.skipLinkInert).toBe(false);
        const restored = await readScrollLockState(page);
        expect(restored.documentOverflow).toBe('');
        expect(restored.bodyOverflow).toBe('');
      } finally {
        await context.close();
      }
    });
  }
});
