import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';
import standardConfig from './playwright.config';

/**
 * The Creative Workbench's own Playwright configuration.
 *
 * This suite exists to protect the development sandbox and its audio-quality
 * tools, not the visitor site. It is therefore deliberately separate from the
 * automated PR pipeline:
 *
 *   - it is selected only by `pnpm exec playwright test
 *     --config=playwright.workbench.config.ts` (or `pnpm run test:workbench`);
 *   - its specs live in `tests/workbench`, which is outside the standard
 *     `testDir: './tests/visual'`, so `playwright.config.ts`, the shard planner
 *     (`SPEC_DIRECTORY = 'tests/visual'`), the impact map, the shard plan and
 *     the smart-scheduling contract never see it;
 *   - no workflow, classifier or `freebuff-verify.sh` path references it.
 *
 * It inherits the standard projects' browser setup (fontconfig, Chromium
 * runtime libraries) through `playwright.config.ts`, then narrows it to one
 * desktop project: a measurement harness that reproduces its own numbers does
 * not need three viewports, and audio analysis wants a single worker so two
 * graphs never compete for the audio thread.
 *
 * The two launch arguments are what make a headless audio measurement possible:
 * `--autoplay-policy=no-user-gesture-required` lets the page create and resume
 * Howler's context under automation, and `--mute-audio` silences the OS output
 * while leaving the Web Audio graph — the thing being measured — running.
 */
export const WORKBENCH_PORT = 3100;
export const WORKBENCH_BASE_URL = `http://127.0.0.1:${WORKBENCH_PORT}`;
/** Captures and traces for this run; outside the repository, see capture-store.ts. */
export const WORKBENCH_OUTPUT_DIR = path.join(
  os.tmpdir(),
  'lucky-pick-workbench',
  'playwright-output',
);

/** Playwright's `webServer.env` wants plain strings; drop inherited `undefined`s. */
function webServerEnv(): Record<string, string> {
  const inherited: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === 'string') inherited[key] = value;
  }
  // The route gate: the Workbench answers normally in development, and this is
  // the documented opt-in for a production-like review environment.
  return { ...inherited, CREATIVE_WORKBENCH: '1' };
}

export default defineConfig({
  ...standardConfig,
  testDir: './tests/workbench',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/workbench/workbench-global-setup.ts',
  globalTeardown: './tests/workbench/workbench-global-teardown.ts',
  outputDir: WORKBENCH_OUTPUT_DIR,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  projects: [
    {
      name: 'workbench-desktop',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      },
    },
  ],
  use: {
    ...standardConfig.use,
    baseURL: WORKBENCH_BASE_URL,
    // A measurement run keeps no traces or screenshots: the numbers are the
    // evidence, and a retained trace is exactly the kind of capture that would
    // otherwise accumulate in the workspace.
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    launchOptions: {
      ...standardConfig.use?.launchOptions,
      args: [
        ...(standardConfig.use?.launchOptions?.args ?? []),
        '--autoplay-policy=no-user-gesture-required',
        '--mute-audio',
      ],
    },
  },
  webServer: {
    command: `pnpm dev --hostname 127.0.0.1 --port ${WORKBENCH_PORT}`,
    url: WORKBENCH_BASE_URL,
    // A Workbench run must not adopt an unrelated dev server: it needs its own
    // `CREATIVE_WORKBENCH=1` environment and its own port.
    reuseExistingServer: false,
    timeout: 180_000,
    env: webServerEnv(),
  },
});
