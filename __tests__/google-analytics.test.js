import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildGoogleAnalyticsConfig,
  isValidGoogleAnalyticsMeasurementId,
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
const workflow = read('.github', 'workflows', 'deploy-open-next.yml');
const privacySource = read('app', 'privacy', 'page.js');
const nextConfigSource = read('next.config.mjs');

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
      `gtag('config', '${MEASUREMENT_ID}');`,
    );
    // GA4 Enhanced Measurement owns client-side page views, so the helper must
    // not disable the initial page view or add a manual page_view event.
    expect(config.inlineScript).not.toContain('page_view');
    expect(config.inlineScript).not.toContain('send_page_view');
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
    expect(layoutSource).toContain(
      "import { buildGoogleAnalyticsConfig } from './lib/google-analytics';",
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
