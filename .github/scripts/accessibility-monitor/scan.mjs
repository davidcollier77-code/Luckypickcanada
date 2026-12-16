/**
 * Browser scanning for the weekly accessibility monitor.
 *
 * Playwright and axe-core are the repository's existing dependencies: the same
 * Chromium build and the same `@axe-core/playwright` package the pull-request
 * accessibility suite uses, so the monitor adds no browser, no scanner and no
 * dependency. Scans run sequentially to keep the load on the production site
 * small and predictable.
 */

import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import { countViolationNodes } from './findings.mjs';
import { routeUrl, THIRD_PARTY_EXCLUSIONS, WCAG_22_AA_TAGS } from './pages.mjs';

const NAVIGATION_TIMEOUT_MS = 45_000;
const STEP_TIMEOUT_MS = 10_000;
const SETTLE_MS = 250;
const NEXT_ERROR_DOCUMENT_SELECTOR = '#__next_error__';

function messageOf(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/g, ' ').slice(0, 400);
}

/** Loads a URL once, retrying once when the navigation itself was aborted. */
async function navigate(page, url) {
  let response;
  const attempt = async () => {
    response = await page.goto(url, {
      waitUntil: 'load',
      timeout: NAVIGATION_TIMEOUT_MS,
    });
  };
  try {
    await attempt();
  } catch (error) {
    const message = messageOf(error);
    const retryable = /ERR_ABORTED|Timeout|net::ERR_/i.test(message);
    if (!retryable) throw error;
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await attempt();
  }

  const status = response?.status?.();
  const finalUrl = response?.url?.() || url;
  if (typeof status === 'number' && status >= 400) {
    throw new Error(`Navigation returned HTTP ${status} for ${finalUrl}.`);
  }

  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(SETTLE_MS);

  const hasErrorDocument = await page.evaluate(
    (selector) => document.querySelector(selector) !== null,
    NEXT_ERROR_DOCUMENT_SELECTOR,
  );
  if (hasErrorDocument) {
    throw new Error(
      `Navigation rendered the Next.js error document ${NEXT_ERROR_DOCUMENT_SELECTOR} for ${finalUrl}.`,
    );
  }
}

/** Applies one declared interactive state with ordinary visitor actions. */
async function applyState(page, steps) {
  for (const step of steps) {
    if (step.action === 'click') {
      await page
        .locator(step.selector)
        .first()
        .click({ timeout: STEP_TIMEOUT_MS });
    } else if (step.action === 'waitFor') {
      await page.locator(step.selector).first().waitFor({
        state: 'visible',
        timeout: STEP_TIMEOUT_MS,
      });
    } else {
      throw new Error(`Unknown state step: ${step.action}`);
    }
  }
}

function summarizeViolations(violations) {
  return violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact ?? 'unknown',
    help: violation.help,
    description: violation.description,
    helpUrl: violation.helpUrl,
    tags: violation.tags,
    nodes: violation.nodes.map((node) => ({
      target: node.target,
      html: node.html,
      failureSummary: node.failureSummary,
    })),
  }));
}

async function scanJob(context, job, origin) {
  const startedAt = Date.now();
  const page = await context.newPage();
  page.setDefaultTimeout(STEP_TIMEOUT_MS);

  try {
    await navigate(page, routeUrl(job.route, origin));
    try {
      await applyState(page, job.steps);
    } catch (error) {
      if (job.optional) {
        return {
          ...scanIdentity(job),
          status: 'skipped',
          reason: `The interactive state was not reachable this run (${messageOf(error)}).`,
          durationMs: Date.now() - startedAt,
          violations: [],
        };
      }
      throw error;
    }

    let audit = new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS);
    for (const selector of THIRD_PARTY_EXCLUSIONS)
      audit = audit.exclude(selector);
    const results = await audit.analyze();

    return {
      ...scanIdentity(job),
      status: 'scanned',
      durationMs: Date.now() - startedAt,
      violations: summarizeViolations(results.violations),
    };
  } catch (error) {
    return {
      ...scanIdentity(job),
      status: 'failed',
      reason: messageOf(error),
      durationMs: Date.now() - startedAt,
      violations: [],
    };
  } finally {
    await page.close().catch(() => {});
  }
}

function scanIdentity(job) {
  return {
    route: job.route,
    label: job.label,
    state: job.state,
    stateLabel: job.stateLabel,
    viewport: job.viewport,
  };
}

/**
 * Scans every job against `origin`.
 *
 * `onProgress` receives one line per finished scan so a local run and the
 * workflow log show the same progress.
 */
export async function scanPageInventory(
  jobs,
  { origin, onProgress = () => {} } = {},
) {
  const browser = await chromium.launch({ headless: true });
  const scans = [];

  try {
    const contexts = new Map();
    for (const job of jobs) {
      if (!contexts.has(job.viewport)) {
        contexts.set(
          job.viewport,
          await browser.newContext({
            viewport: job.viewportOptions.viewport,
            isMobile: job.viewportOptions.isMobile,
            hasTouch: job.viewportOptions.hasTouch,
            colorScheme: 'dark',
            locale: 'en-CA',
            reducedMotion: 'reduce',
          }),
        );
      }

      const scan = await scanJob(contexts.get(job.viewport), job, origin);
      scans.push(scan);
      const count = countViolationNodes(scan.violations);
      const detail =
        scan.status === 'scanned'
          ? `${count} finding(s) in ${scan.durationMs} ms`
          : `${scan.status}: ${scan.reason}`;
      onProgress(`${scan.route} [${scan.state}, ${scan.viewport}] — ${detail}`);
    }

    for (const context of contexts.values())
      await context.close().catch(() => {});
  } finally {
    await browser.close().catch(() => {});
  }

  return scans;
}
