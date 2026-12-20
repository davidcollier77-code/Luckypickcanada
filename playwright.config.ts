import { defineConfig } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configurePlaywrightFonts } from './tests/visual/playwright-fontconfig';

/**
 * Freebuff's workspace image ships none of Chromium's shared libraries and refuses
 * root, so `scripts/setup-chromium-libs.sh` unpacks them into `~/.local/chromium-libs`.
 * The browser process inherits this process's environment, so point it at that prefix
 * when it exists. Developer machines and CI runners with system libraries, where the
 * prefix is absent, are unchanged.
 */
function configureChromiumRuntime() {
  if (process.platform !== 'linux') return;

  const prefix =
    process.env.CHROMIUM_LIBS_PREFIX ??
    path.join(os.homedir(), '.local', 'chromium-libs');
  if (
    !fs.existsSync(
      path.join(prefix, 'usr', 'lib', 'x86_64-linux-gnu', 'libnspr4.so'),
    )
  )
    return;

  const libraryDirectories = [
    path.join(prefix, 'usr', 'lib', 'x86_64-linux-gnu'),
    path.join(prefix, 'lib', 'x86_64-linux-gnu'),
    path.join(prefix, 'usr', 'lib'),
    path.join(prefix, 'lib'),
  ].filter((directory) => fs.existsSync(directory));

  const currentDirectories = (process.env.LD_LIBRARY_PATH ?? '')
    .split(':')
    .filter(Boolean);
  const missingDirectories = libraryDirectories.filter(
    (directory) => !currentDirectories.includes(directory),
  );
  if (missingDirectories.length > 0) {
    process.env.LD_LIBRARY_PATH = [
      ...missingDirectories,
      ...currentDirectories,
    ].join(':');
  }

  // An inherited value is only trusted when it names something that exists. A
  // shell can carry FONTCONFIG_FILE/FONTCONFIG_PATH from another workspace, and
  // keeping a path that is gone would make fontconfig fail to load and drop the
  // fonts provisioned here.
  const usable = (candidate: string | undefined) =>
    Boolean(candidate && fs.existsSync(candidate));
  const fontConfigDirectory = path.join(prefix, 'etc', 'fonts');
  const fontConfigFile = path.join(fontConfigDirectory, 'lpc-fonts.conf');
  if (!usable(process.env.FONTCONFIG_FILE) && fs.existsSync(fontConfigFile)) {
    process.env.FONTCONFIG_FILE = fontConfigFile;
  }
  if (
    !usable(process.env.FONTCONFIG_PATH) &&
    fs.existsSync(fontConfigDirectory)
  ) {
    process.env.FONTCONFIG_PATH = fontConfigDirectory;
  }
}

configureChromiumRuntime();
configurePlaywrightFonts();

/**
 * Specs that assert state, storage or HTTP contracts and never read the
 * project's layout: they set no viewport and reference neither `viewport` nor
 * `testInfo.project.name`, or they create their own browser context and set the
 * viewport, device scale factor and device hints themselves. Running them once
 * per project repeated identical work three times — 473 s of the committed
 * per-shard weights — so the two mobile projects ignore them by path and the
 * desktop project remains their single run. `lucky-meter-responsive-composition`
 * sets its own explicit viewport in every layout test (1440, 820, 844 landscape,
 * 320, 360, 390, 412 and 430 widths), so the three projects repeated the
 * identical matrix three times; it also runs once here with every viewport
 * retained. That file keeps mobile emulation coverage with its own explicit
 * `isMobile`/`hasTouch` contexts, and when `LUCKY_METER_CAPTURE=1` refreshes the
 * project-specific evidence pack it runs in every project again. The homepage
 * matrix stays in `homepage.spec.ts` and still runs in every project.
 */
export const RESPONSIVE_COMPOSITION_SPEC =
  '**/lucky-meter-responsive-composition.spec.ts';

export const VIEWPORT_INDEPENDENT_SPECS = [
  '**/security-headers.spec.ts',
  '**/crystal-ball-daily-limit.spec.ts',
  '**/crystal-ball-follow-up-outage.spec.ts',
  '**/crystal-ball-greeting.spec.ts',
  '**/crystal-ball-interactions.spec.ts',
  '**/lucky-reveal-selection.spec.ts',
  '**/lucky-meter-a17-render-quality.spec.ts',
  RESPONSIVE_COMPOSITION_SPEC,
];

/**
 * Project-specific evidence captures write `testInfo.project.name` screenshots,
 * so opt-in capture mode runs the responsive spec in all three projects again.
 */
export function mobileProjectTestIgnore(
  capture = process.env.LUCKY_METER_CAPTURE === '1',
) {
  if (!capture) return VIEWPORT_INDEPENDENT_SPECS;
  return VIEWPORT_INDEPENDENT_SPECS.filter(
    (pattern) => pattern !== RESPONSIVE_COMPOSITION_SPEC,
  );
}

export const PORT = 3000;
export const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/visual',
  testMatch: '**/*.spec.ts',
  // Compiles every static route before the first test opens a page. `next dev`
  // reloads each connected page when it compiles a route, which destroyed the
  // other worker's execution context and produced retry-only passes that moved
  // from file to file. See tests/visual/global-setup.ts.
  globalSetup: './tests/visual/global-setup.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  fullyParallel: false,
  // Run independent spec files concurrently; keep tests within each file ordered.
  // The parallel unit is a (file, project) pair, so a third worker runs all
  // three projects of the long Lucky Meter spec at once: measured 587 s at two
  // workers and 409 s at three. On the four-CPU CI runner that oversubscribed
  // the heavy spec (three hard mobile failures, seven retry-only passes), so CI
  // keeps two workers. Local runs keep the default.
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  // The `github` reporter turns failures into check-run annotations so CI
  // results stay readable without downloading job logs or artifacts.
  reporter: process.env.CI
    ? [
        ['github'],
        ['html', { outputFolder: 'playwright-report', open: 'never' }],
        ['list'],
      ]
    : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    colorScheme: 'dark',
    locale: 'en-CA',
  },
  projects: [
    {
      name: 'desktop',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      },
    },
    {
      name: 'mobile-390',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
      testIgnore: mobileProjectTestIgnore(),
    },
    {
      name: 'mobile-412',
      use: {
        browserName: 'chromium',
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      },
      testIgnore: mobileProjectTestIgnore(),
    },
  ],
  webServer: {
    // CI serves the production build; only local runs use `next dev`. The dev
    // server compiles a route on its first request and pushes a Fast Refresh
    // reload to every connected page while it does. With two workers that reload
    // lands in the other worker's page and destroys its execution context, which
    // is what produced retry-only passes on three unrelated spec files. Warming
    // the route graph (tests/visual/global-setup.ts) removes the first-request
    // compile, but a server action compiled on first use still reloads connected
    // pages, so CI runs the same build the site deploys. `next dev` stays the
    // local default because it starts in a second instead of a build.
    command: process.env.CI
      ? `pnpm start --hostname 127.0.0.1 --port ${PORT}`
      : `pnpm dev --hostname 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
