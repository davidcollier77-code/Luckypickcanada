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

- `next.config.mjs` replaces Next.js's `next/dist/build/polyfills/polyfill-module` with
  `app/lib/polyfills/polyfill-module-replacement.js` through one
  `NormalModuleReplacementPlugin`. Next.js's `next/dist/client/app-globals` requires that module on
  every App Router route.
- The pattern matches only Next.js's own module. Webpack tests the unresolved request, so it
  accepts `../build/polyfills/polyfill-module` and a `next/dist/build/polyfills/` path. A
  same-named file from another package cannot match.
- The replacement keeps the one method that the target browsers lack, `URL.canParse` (Chrome/Edge
  120, Firefox 120, Safari 17.4). The other methods are native in the modern target, so no browser
  support target changed.
- `__tests__/legacy-polyfills-config.test.js` pins the replacement's scope, proves that other
  `polyfill-module.js` files do not match, and proves the kept `URL.canParse` polyfill installs
  only when the method is absent.
- Pullfrog review findings 1 and 2 were both valid: the module also installs `URL.canParse`, and
  the first pattern was broader than its comment. Both are fixed.

## Verified

- Local production build reproduces the reported chunk and module 7519; the change removes its
  1,380 bytes. Final build: chunk 2928 245,038 → 243,653 B raw, 68,611 → 68,208 B gzip; the kept
  `URL.canParse` guard adds 127 B to the App Router entry, so the net saving is about 1.26 KB raw.
  Next's polyfill markers are absent from every client chunk. `.next` = 425.56 MiB.
- Lighthouse 13.0.1 mobile, same URL and server, three runs each: the legacy audit passes in all
  three after-build runs (was “Est savings of 12 KiB”). Scores 64/76/78 before and 66/73/64 after;
  the difference is run-to-run variance on this shared VM, so no score gain is claimed.
- Focused Vitest 4/4 (both review follow-ups covered), `tsc --noEmit`, production build pass.
- Playwright desktop finished-state composition, mobile-390 composition and 4 mobile arrival tests
  passed in the first session. In this follow-up session Chromium crashed on every page, including
  the homepage, so no new browser or Lighthouse run was possible; this is an environment failure,
  not a page result.

## Contract and scope

- No change under `components/`, `app/lucky-meter/`, `app/lib/lucky-meter/`, `public/`, the seasonal
  palettes, headers, CSP, Turnstile or third-party scripts. Cloudflare Insights is untouched.
- An `IgnorePlugin` attempt left a runtime `require` and broke hydration; it was replaced by the
  module replacement, and its Lighthouse runs were discarded.

## Verification still required / limitations

- The live PageSpeed result cannot be re-measured until the change is deployed.
- No physical phone, audible review or GPU measurement; the lab is software-rendered.
- CI Application Verification and the visual shards run after the pull request is opened.
