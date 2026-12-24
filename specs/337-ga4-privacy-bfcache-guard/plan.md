# Implementation Plan: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Branch**: `freebuff/ec15ffabde0f4688647a51bc` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/337-ga4-privacy-bfcache-guard/spec.md`

## Summary

Fix the production-only `ReferenceError: __name is not defined` in the inline sensitive URL guard by replacing both serialized inline scripts (guard and GA initializer) with static script text, so Next.js production minification cannot inject an undefined `__name` helper. Preserve the guard's existing query cleanup, homepage payment history-state handoff and full-document click interception. Add bfcache-safe URL cleanup in the guard on `pageshow.persisted === true` using the native `history.replaceState` captured before gtag wraps history, and add `referrer: 'no-referrer'` metadata to the `/reveal/[revealId]` route so destinations and bfcache restores cannot receive a raw Stripe reveal URL as `document.referrer`. Keep the single GA4 loader/config, Enhanced Measurement history tracking, CSP, payment/reveal logic and ordinary bfcache behavior unchanged. Add Vitest source/contract tests and a genuine Playwright regression (including bfcache-enabled Chromium) to `tests/visual/security-headers.spec.ts`.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19, Next.js 16 App Router; Node.js 26.x, pnpm 10.30.3.
- **Primary Dependencies**: Existing `next/script`, native browser `URL`, `URLSearchParams`, `history.replaceState` and `pageshow`; no new dependency.
- **Testing**: Vitest + jsdom for helper/source contracts; Playwright Test in `tests/visual/security-headers.spec.ts` against the running app, with one test launching Chromium using `ignoreDefaultArgs: ['--disable-back-forward-cache']` and `channel: 'chromium'` for genuine bfcache verification.
- **Target Platform**: Cloudflare Workers via existing OpenNext adapter; browser verification runs against the production build locally and in CI Playwright.
- **Constraints**: No manual `page_view` tracking, no second GA4 loader/provider, no consent platform, no dependency, no advertising CSP origin, no GA property change, no `unload`/`beforeunload`, no site-wide bfcache disable, no protected file change (`next.config.mjs`, workflows, `package.json`, etc.), production build strictly below 495 MiB.
- **Scale/Scope**: `app/lib/google-analytics.js`, new `app/reveal/[revealId]/layout.js`, `__tests__/google-analytics.test.js`, `tests/visual/security-headers.spec.ts`, `tests/visual/impact-map.json`, Spec 337 artifacts, `.specify/feature.json`, Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, task groups, Memory Bank and the Spec Kit command definitions were read; no governance or protected file is changed.
- **Verify before acting**: Current `main` (`563889393044595aa5fc5b614be4116a31b19020`) was verified locally and with `origin/main`; live production was inspected with the real GA4 tag; the guard crash, click leak and bfcache behavior were reproduced before implementation.
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/337-ga4-privacy-bfcache-guard/`.
- **Protected systems**: No Stripe/payment processing, verification, database, authentication, security header, hosting, environment or secret configuration changes.
- **Resource constraints**: No assets, dependencies or paid services added; production build size will be measured and must stay strictly below 495 MiB.

## Investigation findings

1. Live `#sensitive-url-guard` includes `__name(c2, "c2")` inside the serialized function and throws `ReferenceError: __name is not defined`; the live `sanitize` initializer happened to avoid inner named function declarations and did not throw.
2. On live production, `/reveal/cs_...` initial GA `page_view` was sanitized to `dl=https://luckypickcanada.ca/reveal`, while the address bar kept `recipientEmail`, `session_id` and `payment_id`. Clicking footer `/about` then sent a client-side history `page_view` with `dr` containing the raw reveal URL and all three query values.
3. Real bfcache restores (`pageshow.persisted: true`) of reveal and home pages were reproduced with Chromium configured to keep bfcache enabled. gtag.js currently pushes no bfcache `historyChange-v2` event (only a Next.js same-URL `replaceState` event that Enhanced Measurement skips), so zero GA4 requests occur on restore. The gtag.js bfcache listener exists but is gated off for this property/configuration.
4. `gtag.js` wraps `history.replaceState` and uses it for `historyChange-v2`; the bfcache guard must therefore call the native captured method, not the wrapped one, to avoid creating a duplicate page view.
5. The existing Playwright default launch arguments disable bfcache; `channel: 'chromium'` with `ignoreDefaultArgs: ['--disable-back-forward-cache']` produced genuine `pageshow.persisted === true`.
6. `tests/visual/impact-map.json` has no rule for `app/lib/google-analytics.js`; an unmatched rendering path selects all specs. Add a precise rule mapping it to `security-headers.spec.ts` where the new genuine browser regression lives.

## Design Decisions

1. **Static inline scripts**: Replace `applySensitiveUrlGuard.toString()` and `sanitizeAnalyticsUrl.toString()` interpolation with static script strings in `app/lib/google-analytics.js`. `buildSensitiveUrlGuardScript()` returns the static guard source. `applySensitiveUrlGuard(win)` executes the same static source for existing unit tests. `buildGoogleAnalyticsConfig()` embeds the same sanitizer logic directly as static script text and still injects only the validated `G-...` measurement ID. Keep exported `sanitizeAnalyticsUrl` for unit tests and behavior parity.
2. **Guard behavior preserved**: Initial cleanup removes `session_id`, `payment_id` and `recipientemail` query parameters, keeps the `/reveal/cs_...` path, hands `/?payment=success&session_id=...` into `history.state.lpcCheckoutSessionId`, and intercepts same-origin anchor clicks from sensitive locations to force full document navigation.
3. **Bfcache URL cleanup**: At guard startup capture `var nativeReplaceState = win.history && win.history.replaceState;`. Register a window `pageshow` listener (capture, runs before analytics listeners because the inline head guard executes first). When `event.persisted` is true, compute the sanitized URL (stripping sensitive query parameters and masking `/reveal/(cs_|pi_)...` to `/reveal`), and if it differs, call `nativeReplaceState.call(win.history, win.history.state, '', cleanUrl)`. Ordinary URLs are unchanged; no bfcache disable or unload handler is added.
4. **Reveal referrer metadata**: Add `app/reveal/[revealId]/layout.js` with `export const metadata = { referrer: 'no-referrer' };` and a pass-through layout. This puts `<meta name="referrer" content="no-referrer">` on sensitive reveal documents so outgoing navigations and destination `document.referrer` values cannot contain the raw reveal URL. Verify in a real browser that the meta tag is emitted and `document.referrer` on the destination is empty; if the header overrides the meta in Chromium, fall back to cleaning the current reveal URL with native `history.replaceState` before navigation in the close/click paths and record the evidence.
5. **Vitest coverage**: Extend `__tests__/google-analytics.test.js` to (a) assert static script source has no `__name` reference and helper source does not serialize functions with `.toString()`, (b) simulate `pageshow.persisted` true/false on sensitive and ordinary fake windows, (c) verify initial sanitized GA `page_location`/`page_referrer` behavior, click interception, history-state handoff, reveal layout metadata and unchanged CSP/privacy contract.
6. **Genuine Playwright regression**: Extend `tests/visual/security-headers.spec.ts` with (a) a test against the normal project page verifying the inline guard runs without `__name` errors, strips sensitive query parameters on a synthetic reveal URL, and forces a full document navigation on a footer click (a window marker survives only SPA navigation), while capturing `/g/collect` requests and asserting no sensitive `dl`/`dr` values; (b) a bfcache-enabled Chromium test (manual launch with `channel: 'chromium'`, `ignoreDefaultArgs: ['--disable-back-forward-cache']`) verifying real `pageshow.persisted === true` restore of the synthetic reveal (sanitized `/reveal` address, clean destination referrer, no sensitive GA params) and preserved ordinary `/about` ⇄ `/crystal-ball` bfcache restore. The test tolerates absent GA configuration locally while still asserting guard/privacy behavior; CI's configured production build exercises the real tag.
7. **Impact-map update**: Add `app/lib/google-analytics.js` to the `security-headers.spec.ts` rule so Visual QA selects the relevant browser spec instead of failing closed to the full suite.
8. **Verification**: Build locally with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`, run the production server, run the new Playwright regression against it, rerun a genuine live/production-build GA probe capturing all `/g/collect` requests (including CRLF batches), compare sensitive URLs on initial and bfcache flows, run focused Vitest tests, `pnpm exec tsc --noEmit`, Prettier on changed/new supported files, `./freebuff-verify.sh --pre-submit`, and measure `.next` + `public` below 495 MiB.

## Project Structure

### Documentation (this feature)

```text
specs/337-ga4-privacy-bfcache-guard/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/lib/google-analytics.js              # static guard/GA inline script text, native replaceState bfcache cleanup
app/reveal/[revealId]/layout.js          # no-referrer metadata for sensitive reveal route
__tests__/google-analytics.test.js       # source, guard, pageshow, inline initializer and layout contracts
tests/visual/security-headers.spec.ts    # genuine browser guard/click/bfcache privacy regression
tests/visual/impact-map.json             # map google-analytics helper to security-headers browser spec
.specify/feature.json                    # active feature pointer
memory-bank/activeContext.md             # current task handoff
memory-bank/techContext.md               # durable analytics/privacy facts
memory-bank/progress.md                  # Spec 337 milestone
```

**Structure Decision**: Keep all changes inside the existing analytics helper, one small route metadata layout, the existing unit test and existing security-headers Playwright spec, plus the impact map. No new dependency, provider, route, style or protected configuration change is introduced.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
