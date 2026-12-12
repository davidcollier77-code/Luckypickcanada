/**
 * Replacement for `next/dist/build/polyfills/polyfill-module`.
 *
 * `next/dist/client/app-globals` requires that module on every App Router page.
 * It installs Array.prototype.at/flat/flatMap, Object.fromEntries/hasOwn,
 * String.prototype.trimStart/trimEnd, Symbol.prototype.description and
 * Promise.prototype.finally only when a browser lacks them. This project has no
 * Browserslist override, so Next.js compiles for its modern target (Chrome 111,
 * Edge 111, Firefox 111, Safari 16.4), where every one of those is native.
 *
 * `URL.canParse` is the exception: it needs Chrome/Edge 120, Firefox 120 or
 * Safari 17.4, above that target. Keep that one polyfill here so the declared
 * browser support does not change. It is the same check Next.js ships.
 *
 * `next.config.mjs` replaces only Next.js's own module with this file. Remove
 * both if a Browserslist configuration below this baseline is added.
 */
if (!('canParse' in URL)) {
  URL.canParse = function canParse(url, base) {
    try {
      return Boolean(new URL(url, base));
    } catch {
      return false;
    }
  };
}

export {};
