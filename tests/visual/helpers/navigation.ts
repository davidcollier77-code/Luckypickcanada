import type { Page } from '@playwright/test';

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
 * The browser suites share this loader so a spec cannot re-introduce the race by
 * copying the plain `page.goto` call instead.
 */
export async function visitRoute(page: Page, route: string) {
  try {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes('net::ERR_ABORTED')) throw error;
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.goto(route, { waitUntil: 'domcontentloaded' });
  }
}
