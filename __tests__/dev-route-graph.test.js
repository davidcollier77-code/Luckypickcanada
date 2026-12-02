// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import standardConfig, { BASE_URL } from '../playwright.config.ts';
import { discoverStaticRoutes } from '../tests/visual/helpers/dev-route-graph.ts';

const temporaryDirectories = [];

function makeFixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lpc-route-graph-'));
  temporaryDirectories.push(root);
  for (const file of files) {
    const target = path.join(root, 'app', file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, 'export default function Page() { return null; }\n');
  }
  return path.join(root, 'app');
}

afterAll(() => {
  for (const directory of temporaryDirectories) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe('dev route graph', () => {
  it('maps page files to their URLs and folds route groups away', () => {
    const appDir = makeFixture([
      'page.tsx',
      '(marketing)/pricing/page.tsx',
      'about/page.js',
      'map/page.js',
      'widget/daily-meter/page.js',
    ]);

    expect(discoverStaticRoutes(appDir)).toEqual([
      '/',
      '/about',
      '/map',
      '/pricing',
      '/widget/daily-meter',
    ]);
  });

  it('skips dynamic, private and intercepted segments that have no single address', () => {
    const appDir = makeFixture([
      'page.tsx',
      'reveal/[revealId]/page.tsx',
      '_components/page.js',
      '(.)photo/page.js',
      'blog/[...slug]/page.js',
    ]);

    expect(discoverStaticRoutes(appDir)).toEqual(['/']);
  });

  it('fails loudly when the App Router directory is missing', () => {
    expect(() => discoverStaticRoutes(path.join(os.tmpdir(), 'lpc-route-graph-missing'))).toThrow(
      /App Router directory not found/,
    );
  });

  it('discovers every routable page in this repository', () => {
    // A page added to app/ is warmed automatically; this list is the record that
    // the discovery step and the tree agree, dynamic routes excluded.
    expect(discoverStaticRoutes(path.join(process.cwd(), 'app'))).toEqual([
      '/',
      '/about',
      '/crystal-ball',
      '/crystal-ball/preview',
      '/lucky-map-of-canada',
      '/lucky-meter',
      '/map',
      '/privacy',
      '/reveal',
      '/terms',
      '/where-luck-has-been-found-in-canada',
      '/widget/daily-meter',
      '/workbench/creative',
    ]);
  });

  it('warms every route the browser specs address literally', () => {
    const routes = new Set(discoverStaticRoutes(path.join(process.cwd(), 'app')));
    const specDirectory = path.join(process.cwd(), 'tests', 'visual');
    const addressed = new Set();

    for (const entry of fs.readdirSync(specDirectory, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.spec.ts')) continue;
      const source = fs.readFileSync(path.join(specDirectory, entry.name), 'utf8');
      for (const match of source.matchAll(/(?:visitRoute\(page, |\.goto\()'(\/[^']*)'/g)) {
        addressed.add(match[1].split('?')[0]);
      }
    }

    expect(addressed.size).toBeGreaterThan(0);
    for (const route of addressed) {
      expect(routes, `route ${route} is addressed by a spec`).toContain(route);
    }
  });

  it('runs the warmer before every Playwright run in both configurations', () => {
    expect(standardConfig.globalSetup).toBe('./tests/visual/global-setup.ts');
    expect(standardConfig.webServer.url).toBe(BASE_URL);
    expect(BASE_URL).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  });
});
