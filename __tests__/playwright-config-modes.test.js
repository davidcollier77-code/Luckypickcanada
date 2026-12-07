// @vitest-environment node
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import standardConfig from '../playwright.config.ts';
import swiftshaderConfig from '../playwright.swiftshader.config.ts';

const standardConfigSource = fs.readFileSync(
  new URL('../playwright.config.ts', import.meta.url),
  'utf8',
);

const SWIFTSHADER_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-gpu',
];

// Measured on Chromium 156.0.8078.4: none of these produced a capability that the
// committed three arguments do not already provide, and each weakens a browser
// safeguard or degrades the session. Keeping them out is the investigation result.
const REJECTED_SWIFTSHADER_ARGS = [
  '--disable-gpu',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-unsafe-webgpu',
  '--enable-webgpu-developer-features',
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--use-webgpu-adapter=swiftshader',
];

const packageJson = JSON.parse(
  fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);

describe('Playwright configuration modes', () => {
  it('keeps the standard configuration free of SwiftShader launch settings', () => {
    expect(standardConfig.use.channel).toBeUndefined();
    expect(standardConfig.use.launchOptions).toBeUndefined();
    expect(standardConfig.use.launchOptions?.args).toBeUndefined();
    expect(standardConfigSource).not.toMatch(/swiftshader/i);
  });

  it('forces the SwiftShader backend only in the opt-in configuration', () => {
    expect(swiftshaderConfig.use.launchOptions).toBeDefined();
    expect(swiftshaderConfig.use.launchOptions.args).toEqual(SWIFTSHADER_ARGS);
    expect(swiftshaderConfig.workers).toBe(1);
    expect(swiftshaderConfig.retries).toBe(0);
  });

  it('rejects unsafe and experimental graphics flags the probe found unnecessary', () => {
    for (const flag of REJECTED_SWIFTSHADER_ARGS) {
      expect(swiftshaderConfig.use.launchOptions.args).not.toContain(flag);
    }
  });

  it('exposes the documented SwiftShader package script', () => {
    expect(packageJson.scripts['test:visual']).toBe('playwright test');
    expect(packageJson.scripts['test:visual:swiftshader']).toBe(
      'playwright test --config=playwright.swiftshader.config.ts',
    );
  });

  it('runs viewport-independent specs only in the desktop project', () => {
    const desktop = standardConfig.projects?.find((project) => project.name === 'desktop');
    expect(desktop?.testIgnore).toBeUndefined();

    const mobile = standardConfig.projects?.filter((project) =>
      project.name.startsWith('mobile-'),
    );
    expect(mobile).toHaveLength(2);

    // These assert state, storage or HTTP contracts, or create their own browser
    // context with its own viewport and device hints, so they do not read the
    // project's layout and would otherwise repeat exactly in every project. Each
    // one must stay scoped; the list must not grow to a spec that depends on the
    // project's viewport.
    const expected = [
      'crystal-ball-daily-limit.spec.ts',
      'crystal-ball-follow-up-outage.spec.ts',
      'crystal-ball-greeting.spec.ts',
      'crystal-ball-interactions.spec.ts',
      'lucky-meter-a17-render-quality.spec.ts',
      'lucky-reveal-selection.spec.ts',
      'security-headers.spec.ts',
    ];
    expect(expected).toHaveLength(7);
    for (const project of mobile) {
      const ignored = (project.testIgnore ?? []).map((pattern) =>
        String(pattern).replace(/^\*\*\//, ''),
      );
      expect(ignored.sort()).toEqual(expected);
    }

    for (const spec of expected) {
      const source = fs.readFileSync(new URL(`../tests/visual/${spec}`, import.meta.url), 'utf8');
      expect(source, spec).not.toMatch(/page\.setViewportSize|testInfo\.project\.name/);
      expect(source, spec).not.toMatch(/test\.use\(\{\s*viewport/);
    }
  });

  it('inherits the standard test directory, web server and projects', () => {
    expect(swiftshaderConfig.testDir).toBe(standardConfig.testDir);
    expect(swiftshaderConfig.webServer).toEqual(standardConfig.webServer);
    expect(swiftshaderConfig.projects?.map((project) => project.name)).toEqual(
      standardConfig.projects?.map((project) => project.name),
    );
  });

});
