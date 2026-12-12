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
| Native support | `at` Safari 15.4/Chrome 92, `hasOwn` Safari 15.4/Chrome 93, `flat`/`flatMap` Safari 12/Chrome 69, `trimStart`/`trimEnd` Safari 12/Chrome 66, `fromEntries` Safari 12.1/Chrome 73 |
| Browser-support change | None. No Browserslist file or field was added or changed. |

## Lighthouse mobile, same server, same URL, Lighthouse 13.0.1

Command (both sides): `npx lighthouse@13.0.1 http://127.0.0.1:3000/lucky-meter --only-categories=performance`.

| Run | Score | TBT (ms) | LCP (ms) | FCP (ms) | Legacy JavaScript |
| --- | --- | --- | --- | --- | --- |
| before 1 | 64 | 1,110 | 4,073 | 1,215 | Est savings of 12 KiB |
| before 2 | 76 | 442 | 4,072 | 1,215 | Est savings of 12 KiB |
| before 3 | 78 | 376.5 | 4,066 | 1,211 | Est savings of 12 KiB |
| after 1 | 66 | 817.5 | 4,221 | 1,214 | none (audit passes) |
| after 2 | 73 | 574 | 4,071 | 1,214 | none (audit passes) |
| after 3 | 64 | 1,096 | 4,072 | 1,215 | none (audit passes) |

The legacy audit's own row (before) was `wastedBytes: 12,444` with seven signals
(`Array.prototype.at`, `flat`, `flatMap`, `Object.fromEntries`, `Object.hasOwn`,
`String.prototype.trimStart`, `String.prototype.trimEnd`). After the change the audit scores 1 and
lists no items in all three runs.

## Actual size change

| Measurement | Before | After | Delta |
| --- | --- | --- | --- |
| Chunk 2928 raw | 245,038 B | 243,653 B | −1,385 B (−0.57 %) |
| Chunk 2928 gzip (`gzip -c`) | 68,611 B | 68,209 B | −402 B (−0.59 %) |
| Chunk 2928 Lighthouse transfer | 69,026 B | 68,573 B | −453 B (−0.66 %) |

The 12 KiB audit estimate is Lighthouse's generic core-js-size estimate. The real removed source is
Next.js's 1,380-byte hand-written polyfill module, so the achieved saving is the 1.4 KiB size
difference above, not 12 KiB. The score difference between the two sets is within run-to-run
variance on this shared VM; no score gain is claimed.

## Other checks

- `next.config` guard: 2 tests passed.
- `tsc --noEmit`: pass.
- Production build: success. `.next` = 446,769,379 B = 426.07 MiB (limit 495 MiB).
- Playwright, production server: desktop finished-state composition passed (10.1 s); mobile-390
  390 px composition passed (6.7 s); mobile-390 arrival entry 4 passed, 4 skipped (desktop-only).
- Hydration probe: no page errors; `data-arrival-pending` resolves to `false`; only expected WebGL
  and autoplay-policy warnings.
- Security: headers, CSP, Turnstile and rate limiting are unchanged; no third-party script was
  touched. Cloudflare Insights remains.

## Limits

- The live PageSpeed result cannot be re-measured until the change is deployed; this evidence uses
  the local production build under Lighthouse's mobile simulated throttling.
- No physical phone was available; SwiftShader/host software rendering is the lab renderer.
- Full CI (Application Verification, visual shards) runs after PR creation.
