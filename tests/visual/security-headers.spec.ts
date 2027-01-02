import { chromium, expect, test, type Page } from '@playwright/test';

test.describe.configure({ timeout: 120_000 });

const SENSITIVE_REVEAL_ID = 'cs_test_synthetic_guard';
const SENSITIVE_ENCODED_REVEAL_ID = '%63s_test_synthetic_guard';
const SENSITIVE_PAYMENT_ID = 'pi_test_synthetic_guard';
const SENSITIVE_EMAIL = 'synthetic-guard@example.invalid';
const SENSITIVE_EMAIL_ENCODED = 'synthetic-guard%40example.invalid';
const SENSITIVE_ANALYTICS_MARKERS = [
  SENSITIVE_REVEAL_ID,
  SENSITIVE_ENCODED_REVEAL_ID,
  SENSITIVE_PAYMENT_ID,
  'session_id',
  'payment_id',
  'recipientEmail',
  SENSITIVE_EMAIL,
];

const GA4_COLLECT_ENDPOINT =
  /^https:\/\/(?:www\.google-analytics\.com|region1\.google-analytics\.com|analytics\.google\.com|region1\.analytics\.google\.com)\/g\/collect(?:\?|$)/;
const ADVERTISING_REQUEST_PATTERN =
  /stats\.g\.doubleclick\.net\/g\/collect|\/ads\/ga-audiences/;

function isAllowedGa4CollectUrl(url: string) {
  return GA4_COLLECT_ENDPOINT.test(url);
}

function isAdvertisingRequest(url: string) {
  return ADVERTISING_REQUEST_PATTERN.test(url);
}

function decodeCollectPayload(url: string, postData: string | null) {
  const raw = `${url}\n${postData ?? ''}`;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function expectNoSensitiveAnalyticsData(payloads: string[]) {
  for (const payload of payloads) {
    for (const marker of SENSITIVE_ANALYTICS_MARKERS) {
      expect(
        payload.toLowerCase(),
        `GA4 payload must not expose ${marker}`,
      ).not.toContain(marker.toLowerCase());
    }
  }
}

async function isAnalyticsConfigured(page: Page) {
  return page.evaluate(() => {
    if (document.querySelector('script#google-analytics-src')) return true;
    return Array.from(
      document.querySelectorAll('link[rel="preload"][as="script"]'),
    ).some((link) =>
      /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-[A-Z0-9]+$/.test(
        link.getAttribute('href') ?? '',
      ),
    );
  });
}

async function waitForAnalyticsPageView(
  page: Page,
  payloads: string[],
  startIndex: number,
  timeoutMs = 12_000,
) {
  if (!(await isAnalyticsConfigured(page))) return false;

  const pageViewPattern = /(?:^|[&\r\n])en=page_view(?:[&\r\n]|$)/;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (
      payloads
        .slice(startIndex)
        .some((payload) => pageViewPattern.test(payload))
    ) {
      return true;
    }
    await page.waitForTimeout(150);
  }
  return false;
}

async function expectAnalyticsPageView(
  page: Page,
  payloads: string[],
  startIndex: number,
  timeoutMs = 12_000,
) {
  expect(
    await waitForAnalyticsPageView(page, payloads, startIndex, timeoutMs),
    'expected a GA4 page_view on an allowed collection endpoint',
  ).toBe(true);
}

/**
 * Browser guard for `specs/156-security-headers-hardening`.
 *
 * The unit contract lives in `__tests__/security-headers.test.js`. This spec
 * checks the headers a real response carries and proves the tightened policy
 * does not break rendering, React events or the public experiences.
 */

function directivesOf(csp: string) {
  return Object.fromEntries(
    csp
      .split(';')
      .map((directive) => directive.trim())
      .filter(Boolean)
      .map((directive) => {
        const [name, ...sources] = directive.split(/\s+/);
        return [name, sources];
      }),
  );
}

test('delivers exactly one hardened policy with the required origins', async ({
  request,
}) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);

  const headers = response.headers();
  const csp = headers['content-security-policy'];
  expect(csp, 'content-security-policy').toBeTruthy();

  const directives = directivesOf(csp);
  expect(directives['script-src']).toContain("'unsafe-inline'");
  expect(directives['script-src-attr']).toEqual(["'none'"]);
  expect(directives['script-src']).toEqual(
    expect.arrayContaining([
      'https://challenges.cloudflare.com',
      'https://www.googletagmanager.com',
      'https://static.cloudflareinsights.com',
    ]),
  );
  expect(directives['img-src']).toEqual(
    expect.arrayContaining([
      'https://www.google-analytics.com',
      'https://analytics.google.com',
      'https://region1.analytics.google.com',
    ]),
  );
  expect(directives['connect-src']).toEqual(
    expect.arrayContaining([
      'https://www.google-analytics.com',
      'https://region1.google-analytics.com',
      'https://analytics.google.com',
      'https://region1.analytics.google.com',
    ]),
  );
  expect(directives['style-src']).not.toContain('https://fonts.googleapis.com');
  expect(directives['font-src']).toEqual(["'self'"]);
  expect(directives['img-src']).not.toContain('https://images.pexels.com');
  expect(directives['form-action']).toContain('https://checkout.stripe.com');

  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['x-xss-protection']).toBeUndefined();
  expect(headers['strict-transport-security']).toContain('includeSubDomains');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('SAMEORIGIN');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');
});

test('loads the public experiences without CSP violations', async ({
  page,
}) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (
      /content security policy|refused to (load|execute|apply|connect)/i.test(
        text,
      )
    ) {
      violations.push(text);
    }
  });

  for (const path of ['/', '/reveal', '/crystal-ball', '/lucky-meter']) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main')).toBeVisible();
  }

  expect(violations).toEqual([]);
});

test('does not attempt optional Google advertising beacons when analytics is configured', async ({
  page,
}) => {
  const advertisingViolations: string[] = [];
  const collectPayloads: string[] = [];
  const advertisingRequests: string[] = [];
  page.on('request', (request) => {
    if (isAdvertisingRequest(request.url())) {
      advertisingRequests.push(request.url());
    }
    if (isAllowedGa4CollectUrl(request.url())) {
      collectPayloads.push(
        decodeCollectPayload(request.url(), request.postData()),
      );
    }
  });
  page.on('console', (message) => {
    const text = message.text();
    if (
      /content security policy|refused to (load|execute|apply|connect)/i.test(
        text,
      ) &&
      isAdvertisingRequest(text)
    ) {
      advertisingViolations.push(text);
    }
  });

  const firstRoute = await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(firstRoute?.status()).toBe(200);
  await expect(page.locator('main')).toBeVisible();
  test.skip(
    !(await isAnalyticsConfigured(page)),
    'Google Analytics is not configured in this build.',
  );
  await expectAnalyticsPageView(page, collectPayloads, 0);
  await page.waitForTimeout(750);

  for (const path of ['/reveal', '/crystal-ball', '/lucky-meter']) {
    const pageViewStart = collectPayloads.length;
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main')).toBeVisible();
    await expectAnalyticsPageView(page, collectPayloads, pageViewStart);
    await page.waitForTimeout(750);
  }

  expect(advertisingViolations).toEqual([]);
  expect(advertisingRequests).toEqual([]);
});

test('runs the production sensitive URL guard and keeps synthetic reveal data out of GA4 history requests', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const collectPayloads: string[] = [];
  const verifySessionRequests: string[] = [];
  const advertisingRequests: string[] = [];
  const advertisingViolations: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    const text = message.text();
    if (/__name is not defined|ReferenceError/i.test(text)) {
      pageErrors.push(text);
    }
    if (
      /content security policy|refused to (load|execute|apply|connect)/i.test(
        text,
      ) &&
      isAdvertisingRequest(text)
    ) {
      advertisingViolations.push(text);
    }
  });
  page.on('request', (request) => {
    if (isAdvertisingRequest(request.url())) {
      advertisingRequests.push(request.url());
    }
    if (isAllowedGa4CollectUrl(request.url())) {
      collectPayloads.push(
        decodeCollectPayload(request.url(), request.postData()),
      );
    }
    if (request.url().includes('/api/verify-session')) {
      verifySessionRequests.push(request.url());
    }
  });

  const sensitivePath = `/reveal/${SENSITIVE_REVEAL_ID}`;
  const sensitiveUrl =
    `${sensitivePath}?recipientEmail=${SENSITIVE_EMAIL_ENCODED}` +
    `&session_id=${SENSITIVE_REVEAL_ID}&payment_id=${SENSITIVE_PAYMENT_ID}`;
  const revealStart = collectPayloads.length;
  const response = await page.goto(sensitiveUrl, {
    waitUntil: 'domcontentloaded',
  });
  expect(response?.status()).toBe(200);
  const analyticsEnabled = await isAnalyticsConfigured(page);

  // The production guard must run without the minifier's undefined __name
  // helper, mask the reveal path and strip all sensitive query parameters
  // before hydration, and keep the reveal id recoverable in private state.
  await expect(page).toHaveURL(/\/reveal$/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window.history.state as { lpcRevealRecoveryId?: string } | null)
            ?.lpcRevealRecoveryId ?? '',
      ),
    )
    .toBe(SENSITIVE_REVEAL_ID);
  expect(pageErrors).toEqual([]);

  // The server-rendered paid reveal must still verify the original session id
  // after the address has been masked.
  await expect
    .poll(() =>
      verifySessionRequests.some((url) =>
        url.includes(`/api/verify-session?session_id=${SENSITIVE_REVEAL_ID}`),
      ),
    )
    .toBe(true);
  if (analyticsEnabled) {
    await expectAnalyticsPageView(page, collectPayloads, revealStart);
    await page.waitForTimeout(750);
  }

  const aboutStart = collectPayloads.length;
  const footerAbout = page.locator('footer a[href="/about"]').first();
  await expect(footerAbout).toBeVisible();
  await footerAbout.click();
  await page.waitForLoadState('load');
  await expect(page).toHaveURL(/\/about$/);
  if (analyticsEnabled) {
    await expectAnalyticsPageView(page, collectPayloads, aboutStart);
    await page.waitForTimeout(750);
  }

  // A percent-encoded Stripe prefix must still be recognized, masked and
  // stored as the decoded reveal id, so verification and analytics both stay
  // clean on that route too.
  const encodedPath = '/reveal/%63s_test_synthetic_guard';
  const encodedUrl =
    `${encodedPath}?recipientEmail=${SENSITIVE_EMAIL_ENCODED}` +
    `&session_id=${SENSITIVE_REVEAL_ID}&payment_id=${SENSITIVE_PAYMENT_ID}`;
  const verifyCountBeforeEncoded = verifySessionRequests.length;
  const encodedStart = collectPayloads.length;
  const encodedResponse = await page.goto(encodedUrl, {
    waitUntil: 'domcontentloaded',
  });
  expect(encodedResponse?.status()).toBe(200);
  await expect(page).toHaveURL(/\/reveal$/);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window.history.state as { lpcRevealRecoveryId?: string } | null)
            ?.lpcRevealRecoveryId ?? '',
      ),
    )
    .toBe(SENSITIVE_REVEAL_ID);
  await expect
    .poll(() =>
      verifySessionRequests
        .slice(verifyCountBeforeEncoded)
        .some((url) =>
          url.includes(`/api/verify-session?session_id=${SENSITIVE_REVEAL_ID}`),
        ),
    )
    .toBe(true);
  expect(pageErrors).toEqual([]);
  if (analyticsEnabled) {
    await expectAnalyticsPageView(page, collectPayloads, encodedStart);
    await page.waitForTimeout(750);
  }

  const encodedAboutStart = collectPayloads.length;
  const encodedFooterAbout = page.locator('footer a[href="/about"]').first();
  await expect(encodedFooterAbout).toBeVisible();
  await encodedFooterAbout.click();
  await page.waitForLoadState('load');
  await expect(page).toHaveURL(/\/about$/);
  if (analyticsEnabled) {
    await expectAnalyticsPageView(page, collectPayloads, encodedAboutStart);
    await page.waitForTimeout(750);
    expect(collectPayloads.length).toBeGreaterThan(0);
    expect(advertisingRequests).toEqual([]);
    expect(advertisingViolations).toEqual([]);
  } else {
    expect(collectPayloads).toEqual([]);
  }
  expectNoSensitiveAnalyticsData(collectPayloads);
  expect(collectPayloads.join('\n')).not.toContain('\/reveal\/cs_');
});

test('keeps bfcache restore of a synthetic reveal URL clean and preserves ordinary bfcache', async ({
  baseURL,
}) => {
  const origin = (baseURL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  const browser = await chromium.launch({
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
  });

  try {
    const context = await browser.newContext({ baseURL: origin });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    const collectPayloads: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (/__name is not defined|ReferenceError/i.test(message.text())) {
        pageErrors.push(message.text());
      }
    });
    page.on('request', (request) => {
      if (isAllowedGa4CollectUrl(request.url())) {
        collectPayloads.push(
          decodeCollectPayload(request.url(), request.postData()),
        );
      }
    });

    const sensitiveUrl =
      `${origin}/reveal/${SENSITIVE_REVEAL_ID}?recipientEmail=${SENSITIVE_EMAIL_ENCODED}` +
      `&session_id=${SENSITIVE_REVEAL_ID}&payment_id=${SENSITIVE_PAYMENT_ID}`;
    const initialRevealStart = collectPayloads.length;
    await page.goto(sensitiveUrl, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(`${origin}/reveal`);
    const analyticsEnabled = await isAnalyticsConfigured(page);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window.history.state as { lpcRevealRecoveryId?: string } | null)
              ?.lpcRevealRecoveryId ?? '',
        ),
      )
      .toBe(SENSITIVE_REVEAL_ID);
    if (analyticsEnabled) {
      await expectAnalyticsPageView(page, collectPayloads, initialRevealStart);
    }

    await page.evaluate(() => {
      const state = window as unknown as {
        __lpcRevealPageshow?: Array<{ persisted: boolean; path: string }>;
      };
      state.__lpcRevealPageshow = [];
      window.addEventListener('pageshow', (event) => {
        state.__lpcRevealPageshow?.push({
          persisted: event.persisted,
          path: location.pathname,
        });
      });
    });

    // Full document navigation, matching the reveal page's Return Home path.
    const homeStart = collectPayloads.length;
    const returnHome = page.getByRole('button', { name: /return home/i });
    if (
      await returnHome
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await returnHome.first().click();
    } else {
      await page.evaluate(() => window.location.assign('/')).catch(() => {});
    }
    await page.waitForURL(`${origin}/`);
    await page.waitForLoadState('load');
    await page.waitForTimeout(500);
    if (analyticsEnabled) {
      await expectAnalyticsPageView(page, collectPayloads, homeStart);
    }
    const homeReferrer = await page.evaluate(() => document.referrer);
    expect(homeReferrer).not.toContain('/reveal/');
    expect(homeReferrer).not.toContain(SENSITIVE_REVEAL_ID);
    expect(homeReferrer).not.toContain('session_id');
    expect(homeReferrer).not.toContain('payment_id');
    expect(homeReferrer).not.toContain(SENSITIVE_EMAIL);

    await page.evaluate(() => {
      const state = window as unknown as {
        __lpcHomePageshow?: Array<{ persisted: boolean; path: string }>;
      };
      state.__lpcHomePageshow = [];
      window.addEventListener('pageshow', (event) => {
        state.__lpcHomePageshow?.push({
          persisted: event.persisted,
          path: location.pathname,
        });
      });
    });

    await page.waitForTimeout(300);
    const restoreStart = collectPayloads.length;
    await page.goBack({ waitUntil: 'commit', timeout: 3_000 }).catch(() => {});
    await page.waitForFunction(
      () =>
        window.location.pathname === '/reveal' &&
        ((window as unknown as { __lpcRevealPageshow?: unknown[] })
          .__lpcRevealPageshow?.length ?? 0) > 0,
      null,
      { timeout: 8_000 },
    );
    const restoredReveal = await page.evaluate(() => ({
      href: location.href,
      referrer: document.referrer,
      recoveryId:
        (window.history.state as { lpcRevealRecoveryId?: string } | null)
          ?.lpcRevealRecoveryId ?? '',
      pageshow:
        (
          window as unknown as {
            __lpcRevealPageshow?: Array<{ persisted: boolean; path: string }>;
          }
        ).__lpcRevealPageshow ?? [],
    }));
    expect(restoredReveal.href).toBe(`${origin}/reveal`);
    expect(restoredReveal.recoveryId).toBe(SENSITIVE_REVEAL_ID);
    expect(restoredReveal.referrer).not.toContain(SENSITIVE_REVEAL_ID);
    expect(restoredReveal.referrer).not.toContain('session_id');
    expect(restoredReveal.referrer).not.toContain('payment_id');
    expect(restoredReveal.referrer).not.toContain(SENSITIVE_EMAIL);
    expect(restoredReveal.pageshow.some((event) => event.persisted)).toBe(true);
    // Wait past the GA4 batch window so any delayed bfcache history event is
    // captured before the privacy assertion runs. A clean bfcache restore is
    // not expected to send a new page_view, so this is a bounded settle wait.
    if (analyticsEnabled) {
      await waitForAnalyticsPageView(
        page,
        collectPayloads,
        restoreStart,
        10_000,
      );
    }

    await page
      .goForward({ waitUntil: 'commit', timeout: 3_000 })
      .catch(() => {});
    await page.waitForFunction(
      () =>
        window.location.pathname === '/' &&
        ((window as unknown as { __lpcHomePageshow?: unknown[] })
          .__lpcHomePageshow?.length ?? 0) > 0,
      null,
      { timeout: 8_000 },
    );
    const restoredHome = await page.evaluate(() => ({
      href: location.href,
      referrer: document.referrer,
      pageshow:
        (
          window as unknown as {
            __lpcHomePageshow?: Array<{ persisted: boolean; path: string }>;
          }
        ).__lpcHomePageshow ?? [],
    }));
    expect(restoredHome.referrer).not.toContain('/reveal/');
    expect(restoredHome.referrer).not.toContain(SENSITIVE_REVEAL_ID);
    expect(restoredHome.pageshow.some((event) => event.persisted)).toBe(true);

    // Reloading the masked history entry must reopen the same paid reveal and
    // repeat server verification through private history state, while an
    // ordinary /reveal visit still opens the daily card experience.
    await page.goto(sensitiveUrl, { waitUntil: 'load' });
    await expect(page).toHaveURL(`${origin}/reveal`);
    await page.waitForTimeout(300);
    await page.evaluate(() => window.location.assign('/')).catch(() => {});
    await page.waitForURL(`${origin}/`);
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);
    await page.goBack({ waitUntil: 'commit', timeout: 3_000 }).catch(() => {});
    await page.waitForFunction(
      () =>
        window.location.pathname === '/reveal' &&
        Boolean(
          (window.history.state as { lpcRevealRecoveryId?: string } | null)
            ?.lpcRevealRecoveryId,
        ),
      null,
      { timeout: 8_000 },
    );
    const recoveryState = await page.evaluate(
      () =>
        (window.history.state as { lpcRevealRecoveryId?: string } | null)
          ?.lpcRevealRecoveryId ?? '',
    );
    expect(recoveryState).toBe(SENSITIVE_REVEAL_ID);

    const recoveryStart = collectPayloads.length;
    const verifyRequestPromise = page.waitForRequest(
      (request) =>
        request.url().includes('/api/verify-session') &&
        request.url().includes(SENSITIVE_REVEAL_ID),
      { timeout: 10_000 },
    );
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => null);
    const verifyRequest = await verifyRequestPromise;
    expect(verifyRequest.url()).toContain(`session_id=${SENSITIVE_REVEAL_ID}`);
    await expect(page).toHaveURL(`${origin}/reveal`);
    if (analyticsEnabled) {
      await expectAnalyticsPageView(page, collectPayloads, recoveryStart);
    }

    // Navigate from another document so the ordinary /reveal entry starts
    // without the private recovery state carried by the masked reveal entry.
    await page.goto(`${origin}/about`, { waitUntil: 'load' });
    await page.goto(`${origin}/reveal`, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(`${origin}/reveal`);
    await expect(
      page.getByRole('heading', { name: /Today.s Lucky Card/i }),
    ).toBeVisible();

    // Ordinary full-document pages must still be eligible for bfcache.
    await page.goto(`${origin}/about`, { waitUntil: 'load' });
    await page.evaluate(() => {
      const state = window as unknown as { __lpcAboutPersisted?: boolean };
      state.__lpcAboutPersisted = false;
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) state.__lpcAboutPersisted = true;
      });
    });
    await page.goto(`${origin}/crystal-ball`, { waitUntil: 'load' });
    await page.evaluate(() => {
      const state = window as unknown as { __lpcCrystalPersisted?: boolean };
      state.__lpcCrystalPersisted = false;
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) state.__lpcCrystalPersisted = true;
      });
    });
    await page.goBack({ waitUntil: 'commit', timeout: 3_000 }).catch(() => {});
    await page.waitForFunction(
      () =>
        window.location.pathname === '/about' &&
        Boolean(
          (window as unknown as { __lpcAboutPersisted?: boolean })
            .__lpcAboutPersisted,
        ),
      null,
      { timeout: 8_000 },
    );
    await page
      .goForward({ waitUntil: 'commit', timeout: 3_000 })
      .catch(() => {});
    await page.waitForFunction(
      () =>
        window.location.pathname === '/crystal-ball' &&
        Boolean(
          (window as unknown as { __lpcCrystalPersisted?: boolean })
            .__lpcCrystalPersisted,
        ),
      null,
      { timeout: 8_000 },
    );

    expect(pageErrors).toEqual([]);
    if (analyticsEnabled) {
      expect(collectPayloads.length).toBeGreaterThan(0);
    } else {
      expect(collectPayloads).toEqual([]);
    }
    expectNoSensitiveAnalyticsData(collectPayloads);
    expect(collectPayloads.join('\n')).not.toContain('\/reveal\/cs_');
  } finally {
    await browser.close();
  }
});

test('blocks inline event-handler attributes but keeps React events working', async ({
  page,
}) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const inlineHandlerRan = await page.evaluate(() => {
    const button = document.createElement('button');
    button.setAttribute('onclick', 'window.__inlineHandlerRan = true');
    document.body.appendChild(button);
    button.click();
    const ran = Boolean(
      (window as unknown as { __inlineHandlerRan?: boolean })
        .__inlineHandlerRan,
    );
    button.remove();
    return ran;
  });
  expect(inlineHandlerRan).toBe(false);

  // The homepage's client-rendered exploration control still responds.
  await expect(
    page.getByRole('button', { name: /explore your luck/i }),
  ).toBeVisible();
});
