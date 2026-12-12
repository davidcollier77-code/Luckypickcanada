# Active Context — Lucky Meter legacy polyfills (Spec 290)

**Updated:** 2026-12-12

**Base:** main at 173067d.

**Task branch:** freebuff/969f291aa95d1de46e7cbced

**Spec Kit feature:** specs/290-lucky-meter-legacy-polyfills

## Current task

Reduce the first-party part of the PageSpeed mobile “Legacy JavaScript” finding on
`https://luckypickcanada.ca/lucky-meter` with one small, measured change, without touching the
Lucky Meter skin, functionality, audio or timing.

## Implemented

- `next.config.mjs` now replaces only `next/dist/build/polyfills/polyfill-module` with
  `app/lib/polyfills/native-browser-polyfills.js` through one `NormalModuleReplacementPlugin`.
  Next.js's `next/dist/client/app-globals` imports that module on every App Router route; it
  installs `Array.prototype.at/flat/flatMap`, `Object.fromEntries/hasOwn` and
  `String.prototype.trimStart/trimEnd` only when a browser lacks them.
- The project has no Browserslist configuration, so Next.js compiles for its modern target
  (Chrome 111, Edge 111, Firefox 111, Safari 16.4). Every method is native there, so no browser
  support target changed.
- `__tests__/legacy-polyfills-config.test.js` pins the replacement's scope: the module only, a real
  file target, and no match for the `fetch` polyfill or `polyfill-nomodule`.

## Verified

- Local production build reproduces the reported chunk and module 7519; the change removes its
  1,380 bytes. Chunk 2928: 245,038 → 243,653 B raw, 68,611 → 68,209 B gzip.
- Lighthouse 13.0.1 mobile, same URL and server, three runs each: the legacy audit passes in all
  three after-build runs (was “Est savings of 12 KiB”). Scores 64/76/78 before and 66/73/64 after;
  the difference is run-to-run variance on this shared VM, so no score gain is claimed.
- Focused Vitest 2/2, `tsc --noEmit`, production build (426.07 MiB `.next`), Playwright desktop
  finished-state composition, mobile-390 composition and 4 mobile arrival tests pass.
- Hydration probe: no page errors; only the expected WebGL and autoplay warnings.

## Contract and scope

- No change under `components/`, `app/lucky-meter/`, `app/lib/lucky-meter/`, `public/`, the seasonal
  palettes, headers, CSP, Turnstile or third-party scripts. Cloudflare Insights is untouched.
- An `IgnorePlugin` attempt left a runtime `require` and broke hydration; it was replaced by the
  module replacement, and its Lighthouse runs were discarded.

## Verification still required / limitations

- The live PageSpeed result cannot be re-measured until the change is deployed.
- No physical phone, audible review or GPU measurement; the lab is software-rendered.
- CI Application Verification and the visual shards run after the pull request is opened.
