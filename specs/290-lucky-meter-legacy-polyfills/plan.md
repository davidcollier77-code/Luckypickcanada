# Plan — Spec 290

## Approach

1. Rebuild production from the task base and confirm the reported chunk
   (`2928-8ae291d6e5c705e1.js`) is reproduced byte-for-byte.
2. Inspect the chunk at the reported columns and identify the owning module: 7519 =
   `next/dist/build/polyfills/polyfill-module`, required by 83321 = `next/dist/client/app-globals`.
3. Read Next.js's effective browser target and confirm each reported method is native there.
4. Replace only that module during the Webpack build. `next.config.mjs` gains one
   `NormalModuleReplacementPlugin` that maps Next's own module to
   `app/lib/polyfills/polyfill-module-replacement.js`.
5. Add a Vitest guard that pins the plugin's scope (Next's own path only; `fetch` and
   `polyfill-nomodule` untouched) and points at an existing file.
6. The follow-up review found that the module also installs `URL.canParse`, above the declared
   target. Keep that single polyfill in the replacement and guard it with a test.
7. Rebuild, verify the chunk no longer contains the polyfill text, and confirm hydration and the
   Lucky Meter flows in Chromium.
8. Run the same mobile Lighthouse command, URL and build type before and after; record the raw runs.

## Matching scope follow-up

`NormalModuleReplacementPlugin` tests the unresolved request, and Next's client requires
`../build/polyfills/polyfill-module`. The first pattern, `/polyfill-module(?:[.]js)?$/`, matched any
file with that name. The pattern now accepts only that relative specifier and Next.js's own
`next/dist/build/polyfills/` path.

## Why a module replacement, not `IgnorePlugin`

The first attempt used `webpack.IgnorePlugin`. The resulting chunk still contained a runtime
`require('../build/polyfills/polyfill-module')`; the page then threw
`Cannot find module '../build/polyfills/polyfill-module'`, never hydrated, and stayed on the SSR
arrival screen. A real replacement module keeps the dependency graph intact and removed the error.
That intermediate build's Lighthouse runs are discarded.

## Preservation

- No file under `components/`, `app/lucky-meter/`, `app/lib/lucky-meter/`, `public/` or the seasonal
  palette modules changes.
- `next.config.mjs` headers, rewrites, redirects, images and CSP stay identical.
- The renderer, MSAA, resolution tiers, audio set and authored timing are untouched.

## Verification

- Focused Vitest, TypeScript, one production build, build-size check.
- Playwright: desktop finished-state composition, mobile-390 composition, mobile-390 arrival entry.
- Mobile Lighthouse, same command and server, three runs before and three after.
- CI owns the full suite, Application Verification and the visual shards.
