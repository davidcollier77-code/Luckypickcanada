// @vitest-environment node
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import standardConfig, {
  RESPONSIVE_COMPOSITION_SPEC,
  mobileProjectTestIgnore,
} from '../playwright.config.ts';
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
    const desktop = standardConfig.projects?.find(
      (project) => project.name === 'desktop',
    );
    expect(desktop?.testIgnore).toBeUndefined();

    const mobile = standardConfig.projects?.filter((project) =>
      project.name.startsWith('mobile-'),
    );
    expect(mobile).toHaveLength(2);

    // State/storage/HTTP specs create their own context or never read the
    // project's layout, so they do not depend on the project viewport. The
    // responsive composition spec is different: every layout test sets its
    // own explicit viewport matrix and its mobile-emulation test creates its
    // own mobile contexts, so running it under the mobile projects repeated
    // the identical matrix three times. Both groups run once; the list must
    // not grow to a spec that silently depends on the project's viewport.
    const stateSpecs = [
      'crystal-ball-daily-limit.spec.ts',
      'crystal-ball-follow-up-outage.spec.ts',
      'crystal-ball-greeting.spec.ts',
      'crystal-ball-interactions.spec.ts',
      'lucky-meter-a17-render-quality.spec.ts',
      'lucky-reveal-selection.spec.ts',
      'security-headers.spec.ts',
    ];
    const explicitViewportSpec = 'lucky-meter-responsive-composition.spec.ts';
    const expected = [...stateSpecs, explicitViewportSpec].sort();
    expect(expected).toHaveLength(8);
    for (const project of mobile) {
      const ignored = (project.testIgnore ?? []).map((pattern) =>
        String(pattern).replace(/^\*\*\//, ''),
      );
      expect(ignored.sort()).toEqual(expected);
      expect(mobileProjectTestIgnore(false)).toEqual(
        expect.arrayContaining(expected.map((spec) => `**/${spec}`)),
      );
    }

    for (const spec of stateSpecs) {
      const source = fs.readFileSync(
        new URL(`../tests/visual/${spec}`, import.meta.url),
        'utf8',
      );
      expect(source, spec).not.toMatch(
        /page\.setViewportSize|testInfo\.project\.name/,
      );
      expect(source, spec).not.toMatch(/test\.use\(\{\s*viewport/);
    }

    // The responsive composition spec must keep every explicit viewport it
    // covers even though it now runs once.
    const responsive = fs.readFileSync(
      new URL(`../tests/visual/${explicitViewportSpec}`, import.meta.url),
      'utf8',
    );
    expect(responsive).toContain('await page.setViewportSize');
    expect(responsive).not.toMatch(/test\.use\(\{\s*viewport/);
    for (const width of [1440, 820, 844, 320, 360, 390, 412, 430]) {
      expect(responsive, `missing explicit viewport width ${width}`).toContain(
        `width: ${width}`,
      );
    }
    // Removing duplicate project runs must not drop mobile emulation or the
    // opt-in project-specific evidence captures.
    expect(responsive).toContain('isMobile: true');
    expect(responsive).toContain('hasTouch: true');
    expect(responsive).toContain('testInfo.project.name');
    expect(mobileProjectTestIgnore(true).sort()).toEqual(
      stateSpecs.map((spec) => `**/${spec}`).sort(),
    );
    expect(mobileProjectTestIgnore(true)).not.toContain(
      RESPONSIVE_COMPOSITION_SPEC,
    );
    expect(mobileProjectTestIgnore(false)).toContain(
      RESPONSIVE_COMPOSITION_SPEC,
    );
  });

  it('inherits the standard test directory, web server and projects', () => {
    expect(swiftshaderConfig.testDir).toBe(standardConfig.testDir);
    expect(swiftshaderConfig.webServer).toEqual(standardConfig.webServer);
    expect(swiftshaderConfig.projects?.map((project) => project.name)).toEqual(
      standardConfig.projects?.map((project) => project.name),
    );
  });
});
