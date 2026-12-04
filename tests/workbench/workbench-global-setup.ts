import { request } from '@playwright/test';
import { beginSession, resolveCaptureRoot } from './capture-store';
import { WORKBENCH_BASE_URL } from '../../playwright.workbench.config';

/**
 * Prepares one Workbench run.
 *
 * Two things happen here, in this order:
 *
 * 1. The capture session starts. `beginSession` resolves a root outside the
 *    repository, sweeps sessions it can prove are abandoned, and creates this
 *    run's directory. The teardown removes it again; a killed run is swept by the
 *    next startup.
 * 2. The two routes the suite needs are warmed through an API request context.
 *    `next dev` compiles a route on its first request and pushes a Fast Refresh
 *    reload to every connected page while it does — the exact race the standard
 *    `tests/visual/global-setup.ts` exists to remove. One worker does not make
 *    that reload harmless: it would destroy the page a measurement is running
 *    on.
 *
 * The warm requests go through the Workbench server, so `CREATIVE_WORKBENCH=1`
 * is part of the environment the page is actually served with.
 */
export default async function workbenchGlobalSetup() {
  const root = resolveCaptureRoot();
  const session = beginSession({ root });
  console.log(`[workbench] capture session: ${session.directory}`);

  const context = await request.newContext({ baseURL: WORKBENCH_BASE_URL, timeout: 180_000 });
  try {
    for (const route of ['/', '/workbench/creative']) {
      const startedAt = Date.now();
      const response = await context.get(route);
      const status = response.status();
      console.log(`[workbench] warm ${route} -> ${status} (${Date.now() - startedAt} ms)`);
      if (status >= 500) {
        throw new Error(
          `Warming ${route} returned HTTP ${status}; the Workbench route is broken before any test runs.`,
        );
      }
    }
  } finally {
    await context.dispose();
  }
}
