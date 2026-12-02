import path from 'node:path';
import { request } from '@playwright/test';
import { BASE_URL } from '../../playwright.config';
import { discoverStaticRoutes } from './helpers/dev-route-graph';

/**
 * Compiles the whole static route graph before the first test opens a page.
 *
 * `next dev` compiles a route on its first request and, while it does, pushes a
 * Fast Refresh reload to every page already connected. With two Playwright
 * workers that reload lands in the *other* worker's page, the execution context
 * is destroyed, and a test that was reading a settled screen fails and passes on
 * retry. It is a race in the dev server, not in the assertions, and it moved
 * from file to file between runs.
 *
 * Requesting every static route here - through an API request context, so no
 * page is connected to be reloaded - leaves nothing for a dev-server run to
 * compile. CI serves the production build instead (see `webServer` in
 * playwright.config.ts), where there is nothing to compile at all, so this also
 * acts as a preflight that every route answers before a browser opens. The
 * routes are discovered from `app/` rather than listed, so a new page is warmed
 * automatically; the finished set is recorded in the log, which makes a route
 * that answered slowly visible next to the timings.
 *
 * A route that answers 5xx is a real break in the application and fails the run
 * here, before a browser opens, instead of surfacing as a confusing browser
 * timeout. Redirects are followed: `next dev` compiles the target, which is the
 * route the tests actually assert.
 */
export default async function warmDevRouteGraph() {
  const routes = discoverStaticRoutes(path.join(process.cwd(), 'app'));
  const context = await request.newContext({ baseURL: BASE_URL, timeout: 180_000 });

  try {
    for (const route of routes) {
      const startedAt = Date.now();
      const response = await context.get(route);
      const status = response.status();
      console.log(`warm ${route} -> ${status} (${Date.now() - startedAt} ms)`);
      if (status >= 500) {
        throw new Error(
          `Warming ${route} returned HTTP ${status}; the route is broken before any test runs.`,
        );
      }
    }
  } finally {
    await context.dispose();
  }
}
