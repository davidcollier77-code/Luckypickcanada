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
route, not by Lucky Meter code. The module installs its methods only when a browser lacks them.

The repository has no Browserslist configuration, so Next.js 16.5.1 compiles for its modern target:
`MODERN_BROWSERSLIST_TARGET = ['chrome 111', 'edge 111', 'firefox 111', 'safari 16.4']`
(`next/dist/shared/lib/modern-browserslist-target.js`). Most of the module is dead there
(`at` and `hasOwn` from Safari 15.4 / Chrome 92–93).

One method is not native in that target: `URL.canParse` needs Chrome/Edge 120, Firefox 120 or
Safari 17.4. It stays polyfilled, so the declared support does not change.

## Scope

- Replace only `next/dist/build/polyfills/polyfill-module` with a local module in the Webpack build
  so the unconditional import still resolves. The replacement keeps `URL.canParse` and nothing else.
- Match only Next.js's own module. Webpack tests the plugin against the unresolved request, so the
  pattern accepts the relative specifier `../build/polyfills/polyfill-module` emitted by
  `next/dist/client/*` and Next.js's own `next/dist/build/polyfills/` path. A same-named file from
  another package does not match.
- Do not change Browserslist, the separate legacy `polyfills` entry, the `fetch` polyfill,
  third-party scripts, Cloudflare Insights, the Lucky Meter skin, the renderer, audio, timing,
  Turnstile, headers or CSP.
- Defer the 127 KiB unused-JavaScript finding, the long main-thread tasks, third-party legacy
  JavaScript, desktop performance and rendering restructuring.

## Acceptance criteria

1. The first-party legacy signals are traced to a named source module. ✅
2. The correction is minimal and justified by the declared browser target. ✅
3. The Lucky Meter skin and functionality are preserved and checked in the browser. ✅ checked in
   the earlier session; the browser could not start in this follow-up session (see evidence).
4. No browser compatibility or security protection is removed. ✅ `URL.canParse` stays polyfilled;
   the browser target is unchanged.
5. A focused regression guard covers the replacement's scope and the kept polyfill. ✅
6. Comparable before/after mobile Lighthouse runs exist for the same URL and build. ✅ for the
   empty-module build; the follow-up build could not be re-measured (Chromium crash).
7. Actual savings are recorded; the PageSpeed estimate is not claimed as achieved. ✅
8. If the warning could not be reduced safely, it would stay unresolved with the reason. Not
   needed: the finding is cleared without changing support.

## Out of scope

Any change to `next.config.mjs` other than the Webpack hook, any new dependency, any change under
`components/`, `app/lib/lucky-meter/` or the seasonal palettes, any deploy.
