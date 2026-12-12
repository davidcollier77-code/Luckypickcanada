# Evidence — Spec 290

## Source identification

| Item | Value |
| --- | --- |
| Reported file | `_next/static/chunks/2928-8ae291d6e5c705e1.js` (PageSpeed, 12 Dec 2026) |
| Reproduced | Same chunk hash in a local production build of the task base |
| Owning module | Webpack module 7519 = `next/dist/build/polyfills/polyfill-module.js` |
| Importer | Webpack module 83321 = `next/dist/client/app-globals.js` (App Router client) |
| Required by Lucky Meter code? | No. No route, component or dependency imports it. |
| Effective boot target | Next.js 16.5.1 `MODERN_BROWSERSLIST_TARGET`: chrome 111, edge 111, firefox 111, safari 16.4 |
| Methods installed | `trimStart`, `trimEnd`, `Symbol.prototype.description`, `flat`, `flatMap`, `fromEntries`, `at`, `hasOwn`, `Promise.prototype.finally`, `URL.canParse` |
| Native support | All except `URL.canParse`: `at` Safari 15.4/Chrome 92, `hasOwn` Safari 15.4/Chrome 93, `flat`/`flatMap` Safari 12/Chrome 69, `trimStart`/`trimEnd` Safari 12/Chrome 66, `fromEntries` Safari 12.1/Chrome 73, `description` Safari 12.1, `finally` Safari 11.1 |
| Above the target | `URL.canParse`: Chrome/Edge 120, Firefox 120, Safari 17.4 |
| Browser-support change | None. `URL.canParse` stays polyfilled; no Browserslist file or field was added or changed. |

## Replacement scope

Webpack's `NormalModuleReplacementPlugin` tests its pattern against the unresolved request, so an
absolute-path-only pattern would never match. The request is `../build/polyfills/polyfill-module`,
as emitted by `next/dist/client/app-globals.js` and `next/dist/client/index.js`.

The pattern therefore accepts only:

- `../build/polyfills/polyfill-module` (optional `.js`), the specifier Next's own client uses, or
- a path containing `next/dist/build/polyfills/polyfill-module` (optional `.js`).

`__tests__/legacy-polyfills-config.test.js` proves that `./polyfill-module.js`,
`../polyfills/polyfill-module.js`, `/app/polyfills/polyfill-module.js`,
`…/other-package/polyfills/polyfill-module.js` and
`…/other-package/dist/build/polyfills/polyfill-module.js` do not match, and that the `fetch` and
`polyfill-nomodule` entries stay unmatched. The same file also proves the replacement installs
`URL.canParse` when it is absent and leaves a native one unchanged.

## Actual size change

| Measurement | Before | After | Delta |
| --- | --- | --- | --- |
| Chunk 2928 raw | 245,038 B | 243,653 B | −1,385 B (−0.57 %) |
| Chunk 2928 gzip | 68,611 B | 68,208 B | −403 B (−0.59 %) |
| Kept `URL.canParse` guard | — | 127 B in the App Router entry chunk | +127 B |
| Net route JavaScript | — | — | about −1,258 B raw |
| `.next` total | — | 446,227,229 B = 425.56 MiB | limit 495 MiB |

Next's polyfill markers (`"trimStart"in String.prototype`, `Object.fromEntries||`,
`Array.prototype.at||`) are absent from every client chunk. The only remaining polyfill is the
127-byte `URL.canParse` guard in `main-app-*.js`.

The 12 KiB audit estimate is Lighthouse's generic core-js-size estimate. The real removed source is
Next.js's 1,380-byte hand-written module, so the achieved saving is the size difference above.

## Lighthouse

| Run | Score | TBT (ms) | LCP (ms) | Legacy JavaScript |
| --- | --- | --- | --- | --- |
| before 1 | 64 | 1,110 | 4,073 | Est savings of 12 KiB |
| before 2 | 76 | 442 | 4,072 | Est savings of 12 KiB |
| before 3 | 78 | 376.5 | 4,066 | Est savings of 12 KiB |
| after 1 | 66 | 817.5 | 4,221 | none (audit passes) |
| after 2 | 73 | 574 | 4,071 | none (audit passes) |
| after 3 | 64 | 1,096 | 4,072 | none (audit passes) |

The “after” runs measured the empty replacement module. The follow-up build could not be
re-measured: Chromium 159 crashed on every page in this session, including the homepage
(`page.goto: Target page, context or browser has been closed`). This is an environment failure, not
a page result. Lighthouse 13's legacy detector has no `URL.canParse` signature in
`core/lib/legacy-javascript/polyfill-module-data.json` (88 entries, zero matches), so the kept
127-byte guard should not restore the audit. Not re-measured, so not claimed.

## Review findings (Pullfrog, review 6312646250)

| Finding | Valid? | Disposition |
| --- | --- | --- |
| 1. The module also installs `URL.canParse`, which is above the declared target. | Yes. Confirmed in `node_modules/next/dist/build/polyfills/polyfill-module.js`. | Kept only that polyfill in the replacement module, so browser support is unchanged. Test added. |
| 2. `/polyfill-module(?:[.]js)?$/` matches any module with that file name. | Yes. | Pattern now accepts only Next's own relative specifier and `next/dist/build/polyfills/` path. Test proves non-matching same-named files. |

## Other checks

- `next.config` + replacement guard: 4 tests passed.
- `tsc --noEmit`: pass.
- Production build: success. `.next` = 425.56 MiB (limit 495 MiB).
- Browser and Lighthouse re-checks: not available in this session; Chromium crashed on the homepage
  as well. The earlier session's Playwright composition and hydration checks remain the latest
  browser evidence for the code path, which the kept polyfill does not change.
- Security: headers, CSP, Turnstile and rate limiting are unchanged; no third-party script was
  touched. Cloudflare Insights remains.

## Limits

- The live PageSpeed result cannot be re-measured until the change is deployed.
- No physical phone was available; SwiftShader/host software rendering was the intended lab
  renderer, but Chromium did not start in this session.
- Full CI (Application Verification, visual shards) runs after the pull request is updated.
