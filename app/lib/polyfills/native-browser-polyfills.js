/**
 * Placeholder for `next/dist/build/polyfills/polyfill-module`.
 *
 * `next/dist/client/app-globals` imports that module on every App Router page.
 * It installs Array.prototype.at/flat/flatMap, Object.fromEntries/hasOwn and
 * String.prototype.trimStart/trimEnd only when a browser lacks them. This
 * project has no Browserslist override, so Next.js compiles for its modern
 * target (Chrome 111, Edge 111, Firefox 111, Safari 16.4); every one of those
 * browsers already implements all of those methods. The module therefore ships
 * nothing but dead feature checks, and PageSpeed reports it as legacy
 * JavaScript in the Lucky Meter's shared chunk.
 *
 * `next.config.mjs` replaces only that module with this file, so the import
 * still resolves and bundles while the polyfills are not shipped. The separate
 * legacy `polyfills` entry and the `fetch` polyfill are untouched. Remove this
 * placeholder, and the replacement in `next.config.mjs`, if the project ever
 * adds a Browserslist configuration below that modern target.
 */
export {};
