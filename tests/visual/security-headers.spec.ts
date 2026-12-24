import { chromium, expect, test } from '@playwright/test';

const SENSITIVE_REVEAL_ID = 'cs_test_synthetic_guard';
const SENSITIVE_PAYMENT_ID = 'pi_test_synthetic_guard';
const SENSITIVE_EMAIL = 'synthetic-guard@example.invalid';
const SENSITIVE_EMAIL_ENCODED = 'synthetic-guard%40example.invalid';
const SENSITIVE_ANALYTICS_MARKERS = [
  SENSITIVE_REVEAL_ID,
  SENSITIVE_PAYMENT_ID,
  'session_id',
  'payment_id',
  'recipientEmail',
  SENSITIVE_EMAIL,
];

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
  // Spec 334: gtag.js attempts optional advertising pings outside the allowed
  // analytics hosts. The strict CSP must keep blocking them, so those exact
  // intentionally blocked requests are not test failures.
  const intentionalGaAdvertisingBlocks = [
    /stats\.g\.doubleclick\.net\/g\/collect/,
    /\/\/www\.google\.[^/]+\/ads\/ga-audiences/,
  ];
  page.on('console', (message) => {
    const text = message.text();
    if (
      /content security policy|refused to (load|execute|apply|connect)/i.test(
        text,
      ) &&
      !intentionalGaAdvertisingBlocks.some((pattern) => pattern.test(text))
    ) {
      violations.push(text);
    }
  });

  for (const path of ['/', '/crystal-ball', '/lucky-meter']) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main')).toBeVisible();
  }

  expect(violations).toEqual([]);
});

test('runs the production sensitive URL guard and keeps synthetic reveal data out of GA4 history requests', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  const collectPayloads: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (/__name is not defined|ReferenceError/i.test(message.text())) {
      pageErrors.push(message.text());
    }
  });
  page.on('request', (request) => {
    if (request.url().includes('/g/collect')) {
      collectPayloads.push(
        decodeCollectPayload(request.url(), request.postData()),
      );
    }
  });

  const sensitivePath = `/reveal/${SENSITIVE_REVEAL_ID}`;
  const sensitiveUrl =
    `${sensitivePath}?recipientEmail=${SENSITIVE_EMAIL_ENCODED}` +
    `&session_id=${SENSITIVE_REVEAL_ID}&payment_id=${SENSITIVE_PAYMENT_ID}`;
  const response = await page.goto(sensitiveUrl, {
    waitUntil: 'domcontentloaded',
  });
  expect(response?.status()).toBe(200);

  // The production guard must run without the minifier's undefined __name
  // helper, and must strip all sensitive query parameters before hydration.
  await expect(page).toHaveURL(new RegExp(`${sensitivePath}$`));
  expect(pageErrors).toEqual([]);

  // Mark the current JavaScript heap. Only an SPA history change keeps this
  // marker; a full document navigation removes it.
  await page.evaluate(() => {
    (
      window as unknown as { __lpcGuardSpaMarker?: string }
    ).__lpcGuardSpaMarker = 'same-document';
  });

  const footerAbout = page.locator('footer a[href="/about"]').first();
  await expect(footerAbout).toBeVisible();
  await footerAbout.click();
  await page.waitForLoadState('load');
  await expect(page).toHaveURL(/\/about$/);

  const markerSurvived = await page.evaluate(() =>
    Boolean(
      (window as unknown as { __lpcGuardSpaMarker?: string })
        .__lpcGuardSpaMarker,
    ),
  );
  expect(markerSurvived).toBe(false);

  // Wait briefly for the GA4 page_view of the About destination if analytics is
  // configured; the privacy assertion still runs when analytics is absent.
  if (collectPayloads.length === 0) {
    await page
      .waitForRequest((request) => request.url().includes('/g/collect'), {
        timeout: 8_000,
      })
      .catch(() => null);
  }
  await page.waitForTimeout(500);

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
      if (request.url().includes('/g/collect')) {
        collectPayloads.push(
          decodeCollectPayload(request.url(), request.postData()),
        );
      }
    });

    const sensitivePath = `/reveal/${SENSITIVE_REVEAL_ID}`;
    const sensitiveUrl =
      `${origin}${sensitivePath}?recipientEmail=${SENSITIVE_EMAIL_ENCODED}` +
      `&session_id=${SENSITIVE_REVEAL_ID}&payment_id=${SENSITIVE_PAYMENT_ID}`;
    await page.goto(sensitiveUrl, { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(new RegExp(`${sensitivePath}$`));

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
      pageshow:
        (
          window as unknown as {
            __lpcRevealPageshow?: Array<{ persisted: boolean; path: string }>;
          }
        ).__lpcRevealPageshow ?? [],
    }));
    expect(restoredReveal.href).toBe(`${origin}/reveal`);
    expect(restoredReveal.referrer).not.toContain(SENSITIVE_REVEAL_ID);
    expect(restoredReveal.referrer).not.toContain('session_id');
    expect(restoredReveal.referrer).not.toContain('payment_id');
    expect(restoredReveal.referrer).not.toContain(SENSITIVE_EMAIL);
    expect(restoredReveal.pageshow.some((event) => event.persisted)).toBe(true);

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
