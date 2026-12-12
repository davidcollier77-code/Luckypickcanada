import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '../next.config.mjs';

/**
 * Guard for the Lucky Meter legacy-JavaScript correction.
 *
 * `next/dist/client/app-globals` requires Next.js's `polyfill-module`
 * unconditionally. This project compiles for Next.js's modern browser target,
 * where all but one of the methods that module installs are native, so the
 * module is replaced with a local file. These checks keep the replacement
 * scoped to Next.js's own module and point it at a real file, so the import
 * still resolves: the `fetch` polyfill and the legacy `polyfills` entry must
 * stay untouched.
 */

const REPLACEMENT = path.join('app', 'lib', 'polyfills', 'polyfill-module-replacement.js');
const NEXT_RELATIVE_REQUEST = '../build/polyfills/polyfill-module';
const NEXT_ABSOLUTE_PATH = '/app/node_modules/next/dist/build/polyfills/polyfill-module.js';

function runWebpackConfig() {
  const plugins = [];
  class NormalModuleReplacementPlugin {
    constructor(resourceRegExp, newResource) {
      this.resourceRegExp = resourceRegExp;
      this.newResource = newResource;
      plugins.push(this);
    }
  }
  const baseConfig = { plugins: [] };
  const result = nextConfig.webpack(baseConfig, { webpack: { NormalModuleReplacementPlugin } });
  return { baseConfig, result, plugins };
}

describe('next.config webpack', () => {
  it('replaces only Next.js’s own polyfill module', () => {
    const { result, plugins } = runWebpackConfig();
    expect(result).toBeDefined();
    expect(plugins).toHaveLength(1);

    const [{ resourceRegExp, newResource }] = plugins;

    // Next.js's own module: the relative specifier its `dist/client` files use
    // and the resolved path inside the `next` package.
    expect(resourceRegExp.test(NEXT_RELATIVE_REQUEST)).toBe(true);
    expect(resourceRegExp.test(`${NEXT_RELATIVE_REQUEST}.js`)).toBe(true);
    expect(resourceRegExp.test(NEXT_ABSOLUTE_PATH)).toBe(true);
    expect(
      resourceRegExp.test(
        '/app/node_modules/.pnpm/next@16.5.1/node_modules/next/dist/build/polyfills/polyfill-module'
      )
    ).toBe(true);

    // Any other module that happens to use the same file name must not match.
    expect(resourceRegExp.test('./polyfill-module.js')).toBe(false);
    expect(resourceRegExp.test('../polyfills/polyfill-module.js')).toBe(false);
    expect(resourceRegExp.test('/app/polyfills/polyfill-module.js')).toBe(false);
    expect(
      resourceRegExp.test('/app/node_modules/other-package/polyfills/polyfill-module.js')
    ).toBe(false);
    expect(
      resourceRegExp.test('/app/node_modules/other-package/dist/build/polyfills/polyfill-module.js')
    ).toBe(false);
    expect(resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/fetch/index.js')).toBe(
      false
    );
    expect(
      resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/polyfill-nomodule.js')
    ).toBe(false);

    expect(path.isAbsolute(newResource)).toBe(true);
    expect(newResource.endsWith(REPLACEMENT)).toBe(true);
    expect(fs.existsSync(newResource)).toBe(true);
  });

  it('leaves the rest of the Webpack configuration and plugin list intact', () => {
    const { baseConfig, result } = runWebpackConfig();
    expect(result).toBe(baseConfig);
    expect(baseConfig.plugins).toHaveLength(1);
  });
});

describe('polyfill module replacement', () => {
  const nativeCanParse = URL.canParse;

  afterEach(() => {
    URL.canParse = nativeCanParse;
    vi.resetModules();
  });

  it('keeps URL.canParse for browsers below the modern target', async () => {
    delete URL.canParse;
    vi.resetModules();
    await import('../app/lib/polyfills/polyfill-module-replacement.js');
    expect(typeof URL.canParse).toBe('function');
    expect(URL.canParse('https://example.com/a')).toBe(true);
    expect(URL.canParse('/a', 'https://example.com')).toBe(true);
    expect(URL.canParse('not a url')).toBe(false);
  });

  it('leaves a native URL.canParse unchanged', async () => {
    vi.resetModules();
    await import('../app/lib/polyfills/polyfill-module-replacement.js');
    expect(URL.canParse).toBe(nativeCanParse);
  });
});
