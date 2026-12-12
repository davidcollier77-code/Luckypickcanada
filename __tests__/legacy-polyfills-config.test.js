import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config.mjs';

/**
 * Guard for the Lucky Meter legacy-JavaScript correction.
 *
 * `next/dist/client/app-globals` imports Next.js's `polyfill-module`
 * unconditionally. This project compiles for Next.js's modern browser target,
 * which already implements every method that module installs, so the module is
 * replaced with an empty local file. These checks keep the replacement scoped
 * to that one module and point it at a real file, so the import still resolves:
 * the `fetch` polyfill and the legacy `polyfills` entry must stay untouched.
 */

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
  it('replaces only the modern-target polyfill module', () => {
    const { result, plugins } = runWebpackConfig();
    expect(result).toBeDefined();
    expect(plugins).toHaveLength(1);

    const [{ resourceRegExp, newResource }] = plugins;
    expect(resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/polyfill-module.js')).toBe(
      true
    );
    expect(resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/polyfill-module')).toBe(
      true
    );
    expect(resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/fetch/index.js')).toBe(
      false
    );
    expect(
      resourceRegExp.test('/app/node_modules/next/dist/build/polyfills/polyfill-nomodule.js')
    ).toBe(false);

    expect(path.isAbsolute(newResource)).toBe(true);
    expect(newResource.endsWith(path.join('app', 'lib', 'polyfills', 'native-browser-polyfills.js'))).toBe(
      true
    );
    expect(fs.existsSync(newResource)).toBe(true);
  });

  it('leaves the rest of the Webpack configuration and plugin list intact', () => {
    const { baseConfig, result } = runWebpackConfig();
    expect(result).toBe(baseConfig);
    expect(baseConfig.plugins).toHaveLength(1);
  });
});
