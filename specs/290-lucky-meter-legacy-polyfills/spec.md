# Spec 290 — Lucky Meter first-party legacy JavaScript

**Task group:** performance (`.freebuff/deep-dive.md`, `.freebuff/testing.md` reviewed)

## Problem

Google PageSpeed Insights (mobile, 12 December 2026) reports 22 KiB of estimated savings under
“Legacy JavaScript”. The first-party part is 11.7 KiB in
`_next/static/chunks/2928-8ae291d6e5c705e1.js`. The reported signals are `Array.prototype.at`,
`Array.prototype.flat`, `Array.prototype.flatMap`, `Object.hasOwn`,
`String.prototype.trimEnd` and `String.prototype.trimStart`.

The owner limits this task to that first-party finding and requires the recently completed Lucky
Meter skin, functionality, audio and timing to stay unchanged.

## Evidence

A local production build reproduces the same chunk hash. Module 7519 of that chunk is
`next/dist/build/polyfills/polyfill-module.js` (1,380 bytes of source). Module 83321, which requires
it, is `next/dist/client/app-globals.js`; that module is imported by the App Router client on every
route, not by Lucky Meter code. The module installs those methods only when a browser lacks them.

The repository has no Browserslist configuration, so Next.js 16.5.1 compiles for its modern target:
`MODERN_BROWSERSLIST_TARGET = ['chrome 111', 'edge 111', 'firefox 111', 'safari 16.4']`
(`next/dist/shared/lib/modern-browserslist-target.js`). Every one of those browsers implements every
method in the module natively (`at` and `hasOwn` from Safari 15.4 / Chrome 92–93). The module is
therefore dead feature checks for every declared target, and the finding does not come from Lucky
Meter source, a route dependency or a required browser-support rule.

## Scope

- Replace only `next/dist/build/polyfills/polyfill-module` with an empty local module in the Webpack
  build so the unconditional import still resolves.
- Do not change Browserslist, the separate legacy `polyfills` entry, the `fetch` polyfill, third-party
  scripts, Cloudflare Insights, the Lucky Meter skin, the renderer, audio, timing, Turnstile, headers
  or CSP.
- Defer the 127 KiB unused-JavaScript finding, the long main-thread tasks, third-party legacy
  JavaScript, desktop performance and rendering restructuring.

## Acceptance criteria

1. The first-party legacy signals are traced to a named source module. ✅
2. The correction is minimal and justified by the declared browser target. ✅
3. The Lucky Meter skin and functionality are preserved and checked in the browser. ✅
4. No browser compatibility or security protection is removed. ✅ (browser target unchanged)
5. A focused regression guard covers the replacement's scope. ✅
6. Comparable before/after mobile Lighthouse runs exist for the same URL and build. ✅
7. Actual savings are recorded; the PageSpeed estimate is not claimed as achieved. ✅
8. If the warning could not be reduced safely, it would stay unresolved with the reason. Not
   needed: the finding is cleared without changing support.

## Out of scope

Any change to `next.config.mjs` other than the Webpack hook, any new dependency, any change under
`components/`, `app/lib/lucky-meter/` or the seasonal palettes, any deploy.
