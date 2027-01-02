import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  PENDING_CHECKOUT_SESSION_STATE_KEY,
  REVEAL_RECOVERY_STATE_KEY,
  applySensitiveUrlGuard,
  buildGoogleAnalyticsConfig,
  buildSensitiveUrlGuardScript,
  isValidGoogleAnalyticsMeasurementId,
  sanitizeAnalyticsUrl,
} from '../app/lib/google-analytics';

/**
 * Regression guards for the Google Analytics 4 restoration.
 *
 * The GA4 integration had been present in `app/layout.js` while production
 * served no analytics because the repository variable was unset, the deployment
 * workflow did not pass it into the OpenNext build and the CSP blocked the
 * collection host. These tests cover the configured, missing and malformed
 * scenarios for the helper and lock the deployment configuration so a future
 * change cannot silently omit GA4 again.
 */

const MEASUREMENT_ID = 'G-KJ761JL5FD';
const root = process.cwd();
const read = (...parts) => readFileSync(join(root, ...parts), 'utf8');

const layoutSource = read('app', 'layout.js');
const analyticsSource = read('app', 'lib', 'google-analytics.js');
const workflow = read('.github', 'workflows', 'deploy-open-next.yml');
const privacySource = read('app', 'privacy', 'page.js');
const nextConfigSource = read('next.config.mjs');
const homepageSource = read('app', 'homepage', 'HomePage.js');
const revealPageSource = read('app', 'reveal', '[revealId]', 'page.tsx');
const revealLayoutSource = read('app', 'reveal', '[revealId]', 'layout.js');
const giftDeliverySource = read('app', 'api', 'gift-delivery', 'route.js');
const verifySessionSource = read('app', 'api', 'verify-session', 'route.ts');

function runInlineScript(config, { href, referrer = '' }) {
  const dataLayer = [];
  const fakeWindow = { dataLayer, location: { href } };
  new Function('window', 'document', config.inlineScript)(fakeWindow, {
    referrer,
  });
  return dataLayer.map((entry) => Array.from(entry));
}

function createGuardWindow(href, { state = null } = {}) {
  const location = new URL(href);
  const calls = { replaceState: [], replace: [], assign: [], listeners: [] };
  const windowListeners = [];
  const win = {
    location: {
      get href() {
        return location.href;
      },
      get pathname() {
        return location.pathname;
      },
      get search() {
        return location.search;
      },
      get origin() {
        return location.origin;
      },
      assign(target) {
        calls.assign.push(target);
      },
      replace(target) {
        calls.replace.push(target);
      },
    },
    history: {
      state,
      replaceState(nextState, unused, url) {
        calls.replaceState.push({ state: nextState, url });
        win.history.state = nextState;
        location.href = url;
      },
    },
    document: {
      addEventListener(type, handler, capture) {
        calls.listeners.push({ type, handler, capture });
      },
    },
    addEventListener(type, handler, capture) {
      windowListeners.push({ type, handler, capture });
    },
  };
  return {
    win,
    calls,
    location,
    windowListeners,
    dispatchWindowEvent(type, event) {
      for (const listener of windowListeners) {
        if (listener.type === type) listener.handler(event);
      }
    },
  };
}

function workflowStep(name) {
  const start = workflow.indexOf(`      - name: ${name}`);
  expect(start, `workflow step: ${name}`).toBeGreaterThan(-1);
  const next = workflow.indexOf('\n      - name:', start + 1);
  return workflow.slice(start, next === -1 ? undefined : next);
}

describe('Google Analytics configuration helper', () => {
  it('builds one loader and one config call for a valid GA4 measurement ID', () => {
    const config = buildGoogleAnalyticsConfig(MEASUREMENT_ID);
    expect(config).not.toBeNull();
    if (!config) return;

    expect(config.measurementId).toBe(MEASUREMENT_ID);
    expect(config.scriptSrc).toBe(
      `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`,
    );
    expect(config.inlineScript).toContain(
      'window.dataLayer = window.dataLayer || [];',
    );
    expect(config.inlineScript).toContain(
      'function gtag(){window.dataLayer.push(arguments);}',
    );
    expect(config.inlineScript).toContain("gtag('js', new Date());");
    expect(config.inlineScript).toContain(
      "gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });",
    );
    expect(config.inlineScript).toContain(
      `gtag('config', '${MEASUREMENT_ID}');`,
    );
    // Consent defaults must precede js and the single config call so gtag.js
    // suppresses the optional Google Ads join beacons at their source.
    const consentIndex = config.inlineScript.indexOf(
      "gtag('consent', 'default'",
    );
    const jsIndex = config.inlineScript.indexOf("gtag('js', new Date());");
    const configIndex = config.inlineScript.indexOf(
      `gtag('config', '${MEASUREMENT_ID}');`,
    );
    expect(consentIndex).toBeGreaterThan(-1);
    expect(jsIndex).toBeGreaterThan(consentIndex);
    expect(configIndex).toBeGreaterThan(jsIndex);
    // GA4 Enhanced Measurement owns client-side page views, so the helper must
    // not disable the initial page view or add a manual page_view event.
    expect(config.inlineScript).not.toContain('page_view');
    expect(config.inlineScript).not.toContain('send_page_view');
    expect(config.inlineScript).toContain("gtag('set', 'page_location'");
    expect(config.inlineScript).toContain("gtag('set', 'page_referrer'");

    const entries = runInlineScript(config, {
      href: 'https://luckypickcanada.ca/reveal',
    });
    expect(entries[0]).toEqual([
      'consent',
      'default',
      {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'granted',
      },
    ]);
    expect(entries[1][0]).toBe('js');
    expect(entries.filter((entry) => entry[0] === 'config')).toEqual([
      ['config', MEASUREMENT_ID],
    ]);
  });

  it('emits static inline scripts that do not depend on minified function serialization', () => {
    const guardScript = buildSensitiveUrlGuardScript();
    const config = buildGoogleAnalyticsConfig(MEASUREMENT_ID);
    expect(config).not.toBeNull();
    if (!config) return;

    expect(guardScript).not.toMatch(/\b__name\b/);
    expect(config.inlineScript).not.toMatch(/\b__name\b/);
    expect(analyticsSource).not.toContain('applySensitiveUrlGuard.toString()');
    expect(analyticsSource).not.toContain('sanitizeAnalyticsUrl.toString()');
    expect(guardScript).toContain('window');
    expect(guardScript).toContain('addEventListener');
    expect(guardScript).toContain(REVEAL_RECOVERY_STATE_KEY);
  });

  it('does not configure Google Analytics when the measurement ID is missing or malformed', () => {
    const invalidValues = [
      undefined,
      null,
      '',
      '   ',
      'G-',
      'UA-12345-1',
      'G-<script>',
      'g-kj761jl5fd',
      'G-KJ761JL5FD;alert(1)',
    ];

    for (const value of invalidValues) {
      expect(
        isValidGoogleAnalyticsMeasurementId(value),
        `validity for ${JSON.stringify(value)}`,
      ).toBe(false);
      expect(
        buildGoogleAnalyticsConfig(value),
        `configuration for ${JSON.stringify(value)}`,
      ).toBeNull();
    }

    expect(isValidGoogleAnalyticsMeasurementId(` ${MEASUREMENT_ID} `)).toBe(
      true,
    );
    expect(
      buildGoogleAnalyticsConfig(` ${MEASUREMENT_ID} `)?.measurementId,
    ).toBe(MEASUREMENT_ID);
  });
});

describe('root layout Google Analytics wiring', () => {
  it('uses the build-time public variable through one validated loader/config pair', () => {
    expect(layoutSource).toMatch(
      /import \{[^}]*buildGoogleAnalyticsConfig[^}]*buildSensitiveUrlGuardScript[^}]*\} from '\.\/lib\/google-analytics';/s,
    );
    expect(layoutSource).toMatch(
      /buildGoogleAnalyticsConfig\(\s*process\.env\.NEXT_PUBLIC_GA_MEASUREMENT_ID,?\s*\)/,
    );
    expect(layoutSource).toContain('{googleAnalytics && (');
    expect(layoutSource).toContain('src={googleAnalytics.scriptSrc}');
    expect(layoutSource).toContain('{googleAnalytics.inlineScript}');
    expect(layoutSource).toContain('id="google-analytics"');
    expect(layoutSource.match(/<Script\b/g) ?? []).toHaveLength(2);
    // No manual route-change page-view event may be added alongside GA4's
    // automatic history tracking.
    expect(layoutSource).not.toContain('page_view');
    expect(layoutSource).not.toContain("gtag('event'");
  });
});

describe('analytics URL privacy', () => {
  it('removes checkout identifiers and recipient emails and masks Stripe reveal ids', () => {
    expect(
      sanitizeAnalyticsUrl(
        'https://luckypickcanada.ca/reveal/cs_live_SECRET?recipientEmail=person%40example.com',
      ),
    ).toBe('https://luckypickcanada.ca/reveal');
    expect(
      sanitizeAnalyticsUrl(
        'https://luckypickcanada.ca/reveal/cs_test_paid_reveal/',
      ),
    ).toBe('https://luckypickcanada.ca/reveal');
    expect(
      sanitizeAnalyticsUrl('https://luckypickcanada.ca/reveal/pi_123'),
    ).toBe('https://luckypickcanada.ca/reveal');
    expect(
      sanitizeAnalyticsUrl(
        'https://luckypickcanada.ca/?payment=success&session_id=cs_live_SECRET&keep=1#section',
      ),
    ).toBe('https://luckypickcanada.ca/?payment=success&keep=1#section');
    expect(
      sanitizeAnalyticsUrl(
        'https://luckypickcanada.ca/about?recipientEmail=person%40example.com&payment_id=pi_123&x=1',
      ),
    ).toBe('https://luckypickcanada.ca/about?x=1');
    expect(
      sanitizeAnalyticsUrl(
        'https://luckypickcanada.ca/about?constructor=1&__proto__=1',
      ),
    ).toBe('https://luckypickcanada.ca/about?constructor=1&__proto__=1');
    expect(
      sanitizeAnalyticsUrl('https://luckypickcanada.ca/reveal/abc?x=1'),
    ).toBe('https://luckypickcanada.ca/reveal/abc?x=1');
    expect(
      sanitizeAnalyticsUrl(
        'https://checkout.stripe.com/c/pay/cs_test_x?recipientEmail=a%40b.com',
      ),
    ).toBe('https://checkout.stripe.com/c/pay/cs_test_x');
    expect(sanitizeAnalyticsUrl('')).toBe('');
    expect(sanitizeAnalyticsUrl('not a url')).toBe('not a url');
  });

  it('sets sanitized page location and referrer before the single config call', () => {
    const config = buildGoogleAnalyticsConfig(MEASUREMENT_ID);
    expect(config).not.toBeNull();
    if (!config) return;

    const cleanEntries = runInlineScript(config, {
      href: 'https://luckypickcanada.ca/lucky-meter',
      referrer: '',
    });
    expect(cleanEntries.filter((entry) => entry[0] === 'config')).toEqual([
      ['config', MEASUREMENT_ID],
    ]);
    expect(cleanEntries.filter((entry) => entry[0] === 'set')).toEqual([]);

    const sensitiveEntries = runInlineScript(config, {
      href: 'https://luckypickcanada.ca/reveal/cs_live_SECRET?recipientEmail=person%40example.com',
      referrer:
        'https://luckypickcanada.ca/?payment=success&session_id=cs_live_PREV&recipientEmail=prev%40example.com',
    });
    expect(sensitiveEntries.filter((entry) => entry[0] === 'config')).toEqual([
      ['config', MEASUREMENT_ID],
    ]);
    expect(sensitiveEntries.filter((entry) => entry[0] === 'set')).toEqual([
      ['set', 'page_location', 'https://luckypickcanada.ca/reveal'],
      ['set', 'page_referrer', 'https://luckypickcanada.ca/?payment=success'],
    ]);
    const serialized = JSON.stringify(sensitiveEntries);
    expect(serialized).not.toContain('SECRET');
    expect(serialized).not.toContain('example.com');
    expect(serialized).not.toContain('page_view');
  });

  it('applies the same sanitization rules in the inline script and exported helper', () => {
    const config = buildGoogleAnalyticsConfig(MEASUREMENT_ID);
    expect(config).not.toBeNull();
    if (!config) return;

    const urls = [
      'https://luckypickcanada.ca/reveal/cs_live_SECRET?recipientEmail=person%40example.com',
      'https://luckypickcanada.ca/reveal/pi_123?session_id=cs_live_SECRET',
      'https://luckypickcanada.ca/reveal/abc?x=1&payment_id=pi_123',
      'https://luckypickcanada.ca/about?x=1&recipientEmail=person%40example.com',
      'https://luckypickcanada.ca/about?x=1&constructor=1&__proto__=1',
      'https://luckypickcanada.ca/reveal/abc?constructor=1&__proto__=1',
      'https://luckypickcanada.ca/lucky-meter',
    ];
    for (const href of urls) {
      const entries = runInlineScript(config, { href });
      const locationEntry = entries.find(
        (entry) => entry[0] === 'set' && entry[1] === 'page_location',
      );
      const expected = sanitizeAnalyticsUrl(href);
      if (expected === href) {
        expect(locationEntry, href).toBeUndefined();
      } else {
        expect(locationEntry, href).toEqual(['set', 'page_location', expected]);
      }
    }
  });

  it('cleans sensitive URLs before hydration and hands a payment return to history state', () => {
    const { win, calls, location } = createGuardWindow(
      'https://luckypickcanada.ca/?payment=success&session_id=cs_live_SECRET&suggested=1#top',
      { state: { keep: 'yes' } },
    );
    applySensitiveUrlGuard(win);

    expect(calls.replaceState).toHaveLength(1);
    expect(win.history.state).toEqual({
      keep: 'yes',
      [PENDING_CHECKOUT_SESSION_STATE_KEY]: 'cs_live_SECRET',
    });
    expect(location.href).toBe('https://luckypickcanada.ca/?suggested=1#top');

    const reveal = createGuardWindow(
      'https://luckypickcanada.ca/reveal/cs_live_SECRET?recipientEmail=person%40example.com#top',
    );
    applySensitiveUrlGuard(reveal.win);
    expect(reveal.location.href).toBe('https://luckypickcanada.ca/reveal#top');
    expect(reveal.calls.replaceState).toEqual([
      {
        state: { [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET' },
        url: 'https://luckypickcanada.ca/reveal#top',
      },
    ]);

    const inheritedKeys = createGuardWindow(
      'https://luckypickcanada.ca/about?constructor=1&__proto__=1',
    );
    applySensitiveUrlGuard(inheritedKeys.win);
    expect(inheritedKeys.location.href).toBe(
      'https://luckypickcanada.ca/about?constructor=1&__proto__=1',
    );
    expect(inheritedKeys.calls.replaceState).toHaveLength(0);
  });

  it('cleans a restored sensitive address on a persisted pageshow without calling the wrapped history method', () => {
    // Sensitive URLs are masked at startup; simulate a location that becomes
    // sensitive after startup (for example a pre-existing bfcache entry) to
    // verify the pageshow defense as well.
    const reveal = createGuardWindow('https://luckypickcanada.ca/about');
    applySensitiveUrlGuard(reveal.win);
    expect(reveal.calls.replaceState).toHaveLength(0);

    reveal.location.href =
      'https://luckypickcanada.ca/reveal/cs_live_SECRET?recipientEmail=person%40example.com&payment_id=pi_live_SECRET&session_id=cs_live_SECRET#top';

    // gtag.js wraps history.replaceState after load. The guard captured the
    // native method before that, so cleanup must not use the wrapped method.
    reveal.win.history.replaceState = () => {
      throw new Error('wrapped replaceState must not be called');
    };
    const pageshowListeners = reveal.windowListeners.filter(
      (listener) => listener.type === 'pageshow',
    );
    expect(pageshowListeners).toHaveLength(1);
    expect(pageshowListeners[0].capture).toBe(true);
    reveal.dispatchWindowEvent('pageshow', { persisted: true });
    expect(reveal.location.href).toBe('https://luckypickcanada.ca/reveal#top');
    expect(reveal.calls.replaceState).toHaveLength(1);
    expect(reveal.win.history.state).toEqual({
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });

    const freshReveal = createGuardWindow(
      'https://luckypickcanada.ca/reveal/cs_live_SECRET?payment_id=pi_live_SECRET',
    );
    applySensitiveUrlGuard(freshReveal.win);
    expect(freshReveal.location.href).toBe('https://luckypickcanada.ca/reveal');
    expect(freshReveal.win.history.state).toEqual({
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });
    freshReveal.dispatchWindowEvent('pageshow', { persisted: false });
    expect(freshReveal.location.href).toBe('https://luckypickcanada.ca/reveal');
    expect(freshReveal.calls.replaceState).toHaveLength(1);

    const ordinary = createGuardWindow('https://luckypickcanada.ca/about?x=1');
    applySensitiveUrlGuard(ordinary.win);
    ordinary.dispatchWindowEvent('pageshow', { persisted: true });
    expect(ordinary.location.href).toBe('https://luckypickcanada.ca/about?x=1');
    expect(ordinary.calls.replaceState).toHaveLength(0);
  });

  it('masks a paid reveal before hydration and recovers it through history state on reload without affecting ordinary /reveal visits', () => {
    const restored = createGuardWindow(
      'https://luckypickcanada.ca/reveal/cs_live_SECRET',
      { state: { keep: 'yes' } },
    );
    applySensitiveUrlGuard(restored.win);
    expect(restored.location.href).toBe('https://luckypickcanada.ca/reveal');
    expect(restored.win.history.state).toEqual({
      keep: 'yes',
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });
    expect(restored.calls.replaceState).toHaveLength(1);
    restored.dispatchWindowEvent('pageshow', { persisted: true });
    expect(restored.location.href).toBe('https://luckypickcanada.ca/reveal');
    expect(restored.calls.replaceState).toHaveLength(1);

    const recovered = createGuardWindow('https://luckypickcanada.ca/reveal', {
      state: restored.win.history.state,
    });
    applySensitiveUrlGuard(recovered.win);
    expect(recovered.calls.replace).toEqual(['/reveal/cs_live_SECRET']);
    expect(recovered.calls.replaceState).toHaveLength(0);

    const ordinaryReveal = createGuardWindow(
      'https://luckypickcanada.ca/reveal',
      { state: { keep: 'yes' } },
    );
    applySensitiveUrlGuard(ordinaryReveal.win);
    expect(ordinaryReveal.calls.replace).toEqual([]);
    expect(ordinaryReveal.calls.replaceState).toHaveLength(0);

    const forgedState = createGuardWindow('https://luckypickcanada.ca/reveal', {
      state: { [REVEAL_RECOVERY_STATE_KEY]: '../about' },
    });
    applySensitiveUrlGuard(forgedState.win);
    expect(forgedState.calls.replace).toEqual([]);

    const directReveal = createGuardWindow(
      'https://luckypickcanada.ca/reveal/cs_live_SECRET',
    );
    applySensitiveUrlGuard(directReveal.win);
    expect(directReveal.calls.replace).toEqual([]);
    expect(directReveal.location.href).toBe(
      'https://luckypickcanada.ca/reveal',
    );
    expect(directReveal.win.history.state).toEqual({
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });
  });

  it('recognizes percent-encoded Stripe reveal prefixes for startup masking, click interception and bfcache cleanup', () => {
    const encodedReveal = createGuardWindow(
      'https://luckypickcanada.ca/reveal/%63s_live_SECRET?recipientEmail=person%40example.com',
    );
    applySensitiveUrlGuard(encodedReveal.win);
    expect(encodedReveal.location.href).toBe(
      'https://luckypickcanada.ca/reveal',
    );
    expect(encodedReveal.win.history.state).toEqual({
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });
    expect(encodedReveal.calls.replaceState).toHaveLength(1);

    // Simulate a percent-encoded reveal URL that becomes current after the
    // guard initialized, so click interception and bfcache cleanup are still
    // exercised.
    const encodedClick = createGuardWindow('https://luckypickcanada.ca/');
    applySensitiveUrlGuard(encodedClick.win);
    encodedClick.location.href =
      'https://luckypickcanada.ca/reveal/%63s_live_SECRET?recipientEmail=person%40example.com';
    let encodedPrevented = false;
    let encodedStopped = false;
    encodedClick.calls.listeners[0].handler({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: {
        closest: () => ({
          target: '',
          hasAttribute: () => false,
          getAttribute: () => '/about',
          href: 'https://luckypickcanada.ca/about',
        }),
      },
      preventDefault() {
        encodedPrevented = true;
      },
      stopImmediatePropagation() {
        encodedStopped = true;
      },
    });
    expect(encodedPrevented).toBe(true);
    expect(encodedStopped).toBe(true);
    expect(encodedClick.calls.assign).toEqual([
      'https://luckypickcanada.ca/about',
    ]);

    encodedClick.dispatchWindowEvent('pageshow', { persisted: true });
    expect(encodedClick.location.href).toBe(
      'https://luckypickcanada.ca/reveal',
    );
    expect(encodedClick.win.history.state).toEqual({
      [REVEAL_RECOVERY_STATE_KEY]: 'cs_live_SECRET',
    });

    const malformed = createGuardWindow(
      'https://luckypickcanada.ca/reveal/%E0%A4%A',
    );
    applySensitiveUrlGuard(malformed.win);
    expect(malformed.location.href).toBe(
      'https://luckypickcanada.ca/reveal/%E0%A4%A',
    );
    expect(malformed.calls.replaceState).toHaveLength(0);
    let malformedPrevented = false;
    malformed.calls.listeners[0].handler({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: {
        closest: () => ({
          target: '',
          hasAttribute: () => false,
          getAttribute: () => '/about',
          href: 'https://luckypickcanada.ca/about',
        }),
      },
      preventDefault() {
        malformedPrevented = true;
      },
      stopImmediatePropagation() {},
    });
    expect(malformedPrevented).toBe(false);
  });

  it('builds a self-contained guard script that runs with only window', () => {
    const { win, location } = createGuardWindow(
      'https://luckypickcanada.ca/?payment=success&session_id=cs_live_SECRET',
    );
    new Function('window', buildSensitiveUrlGuardScript())(win);
    expect(win.history.state[PENDING_CHECKOUT_SESSION_STATE_KEY]).toBe(
      'cs_live_SECRET',
    );
    expect(location.href).toBe('https://luckypickcanada.ca/');
    expect(layoutSource).toContain('buildSensitiveUrlGuardScript');
    expect(layoutSource).toContain('id="sensitive-url-guard"');
    expect(layoutSource).toContain('dangerouslySetInnerHTML');
  });

  it('forces full document navigation for internal links on sensitive URLs', () => {
    const reveal = createGuardWindow('https://luckypickcanada.ca/');
    applySensitiveUrlGuard(reveal.win);
    reveal.location.href = 'https://luckypickcanada.ca/reveal/cs_live_SECRET';
    expect(reveal.calls.listeners).toHaveLength(1);
    expect(reveal.calls.listeners[0].capture).toBe(true);

    let prevented = false;
    let stopped = false;
    reveal.calls.listeners[0].handler({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: {
        closest: () => ({
          target: '',
          hasAttribute: () => false,
          getAttribute: () => '/about',
          href: 'https://luckypickcanada.ca/about',
        }),
      },
      preventDefault() {
        prevented = true;
      },
      stopImmediatePropagation() {
        stopped = true;
      },
    });
    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(reveal.calls.assign).toEqual(['https://luckypickcanada.ca/about']);

    const clean = createGuardWindow('https://luckypickcanada.ca/');
    applySensitiveUrlGuard(clean.win);
    let cleanPrevented = false;
    clean.calls.listeners[0].handler({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: {
        closest: () => ({
          target: '',
          hasAttribute: () => false,
          getAttribute: () => '/about',
          href: 'https://luckypickcanada.ca/about',
        }),
      },
      preventDefault() {
        cleanPrevented = true;
      },
      stopImmediatePropagation() {},
    });
    expect(cleanPrevented).toBe(false);
    expect(clean.calls.assign).toEqual([]);
  });
});

describe('deploy workflow Google Analytics configuration', () => {
  it('passes the repository variable into the OpenNext production build', () => {
    const buildStep = workflowStep(
      'Build OpenNext for Cloudflare (single deterministic build)',
    );
    expect(buildStep).toContain(
      'NEXT_PUBLIC_GA_MEASUREMENT_ID: ${{ vars.NEXT_PUBLIC_GA_MEASUREMENT_ID }}',
    );
    expect(buildStep).toContain('GITHUB_SHA: ${{ github.sha }}');
    expect(buildStep).toContain(
      'NEXT_PUBLIC_TURNSTILE_SITE_KEY: ${{ vars.NEXT_PUBLIC_TURNSTILE_SITE_KEY }}',
    );
    expect(buildStep).toContain('pnpm exec opennextjs-cloudflare build');
  });

  it('fails closed before building when the measurement ID is missing or invalid', () => {
    const guard = workflowStep('Verify Google Analytics measurement ID');
    expect(guard).toContain(
      'NEXT_PUBLIC_GA_MEASUREMENT_ID: ${{ vars.NEXT_PUBLIC_GA_MEASUREMENT_ID }}',
    );
    expect(guard).toContain('=~ ^G-[A-Z0-9]+$');
    expect(guard).toContain('exit 1');
    expect(guard).not.toContain('echo "$NEXT_PUBLIC_GA_MEASUREMENT_ID');

    const guardPosition = workflow.indexOf(
      '      - name: Verify Google Analytics measurement ID',
    );
    const buildPosition = workflow.indexOf(
      '      - name: Build OpenNext for Cloudflare (single deterministic build)',
    );
    expect(guardPosition).toBeGreaterThan(-1);
    expect(guardPosition).toBeLessThan(buildPosition);

    const guardPattern = /^G-[A-Z0-9]+$/;
    for (const value of ['', 'G-', 'UA-12345-1', 'G-<script>', 'not-an-id']) {
      expect(
        guardPattern.test(value),
        `guard rejects ${JSON.stringify(value)}`,
      ).toBe(false);
    }
    expect(guardPattern.test(MEASUREMENT_ID)).toBe(true);
  });

  it('verifies the compiled OpenNext output contains the loader and config', () => {
    const check = workflowStep('Verify Google Analytics in the compiled build');
    expect(check).toContain(
      'NEXT_PUBLIC_GA_MEASUREMENT_ID: ${{ vars.NEXT_PUBLIC_GA_MEASUREMENT_ID }}',
    );
    expect(check).toContain(
      'googletagmanager.com/gtag/js?id=${NEXT_PUBLIC_GA_MEASUREMENT_ID}',
    );
    expect(check).toContain(
      "gtag('config', '${NEXT_PUBLIC_GA_MEASUREMENT_ID}')",
    );
    expect(check).toContain('.open-next');
    expect(check).toContain('exit 1');

    expect(
      workflow.indexOf(
        '      - name: Verify Google Analytics in the compiled build',
      ),
    ).toBeGreaterThan(
      workflow.indexOf(
        '      - name: Build OpenNext for Cloudflare (single deterministic build)',
      ),
    );
  });

  it('preserves the deployment safeguards and verification steps', () => {
    expect(workflow).toContain('group: "cloudflare-deploy"');
    expect(workflow).toMatch(
      /concurrency:\s*\n\s*group: "cloudflare-deploy"\s*\n\s*cancel-in-progress: false/,
    );
    expect(workflow).toContain("node-version: '26'");
    expect(workflow).toContain('version: 10.30.3');
    expect(workflow).toContain('for delay in 60 120 180 300; do');
    expect(workflow).toContain('scripts/verify-deployed-lucky-meter-css.mjs');
  });
});

describe('Google Analytics URL privacy integration', () => {
  it('keeps recipient emails and checkout identifiers out of reveal URLs and analytics navigation', () => {
    expect(giftDeliverySource).not.toContain(
      "url.searchParams.set('recipientEmail'",
    );
    expect(giftDeliverySource).toContain(
      'new URL(`/reveal/${session.id}`, request.url)',
    );
    expect(verifySessionSource).toContain(
      "recipientEmail: checkoutType === 'gift_package' ? m.recipientEmail || '' : ''",
    );
    expect(revealPageSource).not.toContain('useSearchParams');
    expect(revealPageSource).toContain('metadata.recipientEmail');
    expect(revealPageSource).toContain("window.location.assign('/')");
    expect(revealPageSource).not.toContain("router.push('/')");
    expect(revealLayoutSource).toContain("referrer: 'no-referrer'");
    expect(revealLayoutSource).toContain('return children');
    expect(homepageSource).toContain('PENDING_CHECKOUT_SESSION_STATE_KEY');
    expect(homepageSource).toContain('window.location.replace(url.toString())');
    expect(privacySource).toContain(
      'remove payment identifiers and recipient email addresses from the page URLs and referrers sent to Google Analytics',
    );
  });
});

describe('Google Analytics CSP and privacy disclosure', () => {
  it('allows the exact GA4 collection hosts without wildcards', () => {
    expect(nextConfigSource).toContain(
      "img-src 'self' data: blob: https://www.google-analytics.com https://analytics.google.com https://region1.analytics.google.com;",
    );
    expect(nextConfigSource).toContain(
      "connect-src 'self' https://challenges.cloudflare.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://region1.analytics.google.com;",
    );
  });

  it('describes Google Analytics 4 data collection and cookies accurately', () => {
    expect(privacySource).toContain('Google Analytics 4');
    expect(privacySource).toContain('_ga');
    expect(privacySource).toContain('_ga_KJ761JL5FD');
    expect(privacySource).toContain('policies.google.com/privacy');
    expect(privacySource).toContain('Last Updated: December 23, 2026');
    expect(privacySource).not.toContain('non-identifying analytics data');
  });
});
