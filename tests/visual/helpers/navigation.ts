import type { Page } from '@playwright/test';

const describeError = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * Loads a route, tolerating the one navigation race the Next dev server owns.
 *
 * When a page compiles a server action for the first time, `next dev` sends a
 * full Fast Refresh reload to every connected page. If that reload lands while
 * Playwright is waiting for the document navigation, Chromium aborts the
 * navigation Playwright started and rejects `page.goto` with
 * `net::ERR_ABORTED`. The route itself is unaffected, so wait for the
 * superseding reload to settle and repeat the same document load once. Every
 * route assertion still runs against every route.
 *
 * Only the abort is tolerated. The settle wait and the second load are reported
 * with the abort that led to them, and their original error is kept as the
 * cause, so a page that never recovered or a genuine second failure is never
 * hidden behind a swallowed error or a bare retry error.
 *
 * The browser suites share this loader so a spec cannot re-introduce the race by
 * copying the plain `page.goto` call instead.
 */
export async function visitRoute(page: Page, route: string) {
  try {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    return;
  } catch (error) {
    const message = describeError(error);
    if (!message.includes('net::ERR_ABORTED')) throw error;

    try {
      await page.waitForLoadState('domcontentloaded');
    } catch (settleError) {
      throw new Error(
        `Navigation to ${route} was aborted (${message}) and the page never settled: ${describeError(settleError)}`,
        { cause: settleError },
      );
    }

    try {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
    } catch (retryError) {
      throw new Error(
        `Retry of ${route} failed after an aborted navigation (${message}): ${describeError(retryError)}`,
        { cause: asError(retryError) },
      );
    }
  }
}

/** Keeps the retry error itself as the cause, whether or not it is an Error. */
function asError(error: unknown) {
  return error instanceof Error ? error : new Error(String(error));
}
