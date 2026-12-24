# Implementation Plan: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Branch**: `freebuff/ec15ffabde0f4688647a51bc` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/337-ga4-privacy-bfcache-guard/spec.md`

## Summary

Fix the production-only `ReferenceError: __name is not defined` in the inline sensitive URL guard by replacing both serialized inline scripts (guard and GA initializer) with static script text, so Next.js production minification cannot inject an undefined `__name` helper. Preserve the guard's existing query cleanup, homepage payment history-state handoff and full-document click interception. Mask Stripe reveal paths to `/reveal` at startup before hydration and analytics load while storing the decoded reveal id in private `history.state.lpcRevealRecoveryId`, and recover the masked entry on reload through `location.replace('/reveal/<id>')` so server verification runs; clean any restored sensitive address on persisted `pageshow` using the native `history.replaceState` captured before gtag wraps history. Add `referrer: 'no-referrer'` metadata to the `/reveal/[revealId]` route so destinations and bfcache restores cannot receive a raw Stripe reveal URL as `document.referrer`. Keep the single GA4 loader/config, Enhanced Measurement history tracking, CSP, payment/reveal logic and ordinary bfcache behavior unchanged. Add Vitest source/contract tests and a genuine Playwright regression (including bfcache-enabled Chromium with adequate GA batch waits) to `tests/visual/security-headers.spec.ts`.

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
3. Real bfcache restores (`pageshow.persisted: true`) of reveal and home pages were reproduced with Chromium configured to keep bfcache enabled. The gtag.js bfcache auto-event remains inactive for this property, but gtag wraps `history.replaceState` and stores the URL that existed when it initialized. Masking the reveal path only on `pageshow` left gtag's stored previous URL as `/reveal/cs_...`; on restore Next.js called the wrapped `replaceState` with `/reveal`, producing a delayed Enhanced Measurement `page_view` whose `dr` leaked the raw reveal id. The earlier zero-request observation was a probe-timing artifact because GA4 batches these events for about 5-6 seconds.
4. Masking the reveal path at startup before hydration and analytics load makes gtag's initial stored URL `/reveal`; the Next.js restore `replaceState` then has equal clean old and new URLs (`/reveal`), so no sensitive history event or collect request occurs. A fresh real-tag probe waiting 7 seconds after restore confirmed zero new collect requests and a clean `replaceState` historyChange event.
5. The existing Playwright default launch arguments disable bfcache; `channel: 'chromium'` with `ignoreDefaultArgs: ['--disable-back-forward-cache']` produced genuine `pageshow.persisted === true`.
6. `tests/visual/impact-map.json` has no rule for `app/lib/google-analytics.js`; an unmatched rendering path selects all specs. Add a precise rule mapping it to `security-headers.spec.ts` where the new genuine browser regression lives.

## Design Decisions

1. **Static inline scripts**: Replace `applySensitiveUrlGuard.toString()` and `sanitizeAnalyticsUrl.toString()` interpolation with static script strings in `app/lib/google-analytics.js`. `buildSensitiveUrlGuardScript()` returns the static guard source. `applySensitiveUrlGuard(win)` executes the same static source for existing unit tests. `buildGoogleAnalyticsConfig()` embeds the same sanitizer logic directly as static script text and still injects only the validated `G-...` measurement ID. Keep exported `sanitizeAnalyticsUrl` for unit tests and behavior parity.
2. **Guard behavior and recovery**: Initial cleanup removes `session_id`, `payment_id` and `recipientemail` query parameters with exact name matching (not inherited object keys), hands `/?payment=success&session_id=...` into `history.state.lpcCheckoutSessionId`, masks `/reveal/(cs_|pi_)...` paths (including percent-encoded prefixes, decoded for classification) to `/reveal`, stores the decoded reveal id in `history.state.lpcRevealRecoveryId`, and intercepts same-origin anchor clicks from remaining sensitive locations to force full document navigation. When `/reveal` loads with a validated recovery id, the guard calls `location.replace('/reveal/<id>')` so the server verifies the paid reveal again; ordinary `/reveal` visits have no recovery state and continue to show the daily card. Server-rendered route params still reach the client after the pre-hydration URL mask, and Next.js preserves the private state key during hydration.
3. **Bfcache URL cleanup**: At guard startup capture `var nativeReplaceState = win.history && win.history.replaceState;`. Startup masking runs before Next.js and gtag wrap history. Register a window `pageshow` listener (capture, runs before analytics listeners because the inline head guard executes first). When `event.persisted` is true, compute the sanitized URL (stripping sensitive query parameters and masking `/reveal/(cs_|pi_)...` to `/reveal`), preserve a reveal recovery id, and if the URL differs call `nativeReplaceState.call(win.history, nextState, '', cleanUrl)`. Ordinary URLs are unchanged; no bfcache disable or unload handler is added.
4. **Reveal referrer metadata**: Add `app/reveal/[revealId]/layout.js` with `export const metadata = { referrer: 'no-referrer' };` and a pass-through layout. This puts `<meta name="referrer" content="no-referrer">` on sensitive reveal documents so outgoing navigations and destination `document.referrer` values cannot contain the raw reveal URL. Verify in a real browser that the meta tag is emitted and `document.referrer` on the destination is empty; if the header overrides the meta in Chromium, fall back to cleaning the current reveal URL with native `history.replaceState` before navigation in the close/click paths and record the evidence.
5. **Vitest coverage**: Extend `__tests__/google-analytics.test.js` to (a) assert static script source has no `__name` reference and helper source does not serialize functions with `.toString()`, (b) verify startup reveal masking and repair state, reload recovery and ordinary `/reveal` behavior, encoded prefixes, inherited-key handling, click interception, and persisted/non-persisted `pageshow` cleanup on a location that becomes sensitive after startup, (c) verify initial sanitized GA `page_location`/`page_referrer` behavior, reveal layout metadata and unchanged CSP/privacy contract.
6. **Genuine Playwright regression**: Extend `tests/visual/security-headers.spec.ts` with (a) a test against the normal project page verifying the inline guard runs without `__name` errors, masks a synthetic reveal URL to `/reveal` with recovery state, still calls `/api/verify-session` for the original and encoded ids, and produces no sensitive `/g/collect` `dl`/`dr` values while waiting for each navigation's page_view; (b) a bfcache-enabled Chromium test (manual launch with `channel: 'chromium'`, `ignoreDefaultArgs: ['--disable-back-forward-cache']`) verifying real `pageshow.persisted === true` restore of the synthetic reveal (clean `/reveal` address, recovery state, clean destination referrer, delayed GA batch wait with no sensitive values), reload recovery with a new verify-session request, and preserved ordinary `/about` ⇄ `/crystal-ball` bfcache restore. The test tolerates absent GA configuration locally while still asserting guard/privacy behavior; CI's configured production build exercises the real tag.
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
app/lib/google-analytics.js              # static guard/GA text, startup mask + recovery, native replaceState pageshow cleanup
app/reveal/[revealId]/layout.js          # no-referrer metadata for sensitive reveal route
__tests__/google-analytics.test.js       # source, guard, recovery, encoded prefix, pageshow, inline initializer and layout contracts
tests/visual/security-headers.spec.ts    # genuine browser guard, verification, bfcache and reload-recovery privacy regression
tests/visual/impact-map.json             # map google-analytics helper to security-headers browser spec
.specify/feature.json                    # active feature pointer
memory-bank/activeContext.md             # current task handoff
memory-bank/techContext.md               # durable analytics/privacy facts
memory-bank/progress.md                  # Spec 337 milestone
```

**Structure Decision**: Keep all changes inside the existing analytics helper, one small route metadata layout, the existing unit test and existing security-headers Playwright spec, plus the impact map. No new dependency, provider, route, style or protected configuration change is introduced.

## Post-implementation review remediation

- Fixed valid reviewer findings: masked-reveal reload recovery through private history state; percent-encoded Stripe prefix decoding in sanitizer, click guard and recovery; exact-match inline GA sanitizer lookup so inherited keys are not sensitive; and corrected bfcache documentation/PR claims. No code change was made for the invalid Amazon Q launch-failure concern.
- Fixed the bfcache `dr` leak discovered by a slower real-tag probe: startup masking now runs before hydration and analytics load, so gtag never stores the raw reveal path and Next.js's restore `replaceState` has equal clean old/new `/reveal` URLs.
- Final verification: Vitest `google-analytics` + `security-headers` 28 tests passed; `pnpm exec tsc --noEmit` passed; fresh production build excluding `.next/cache` measured `104,031,154` bytes total (`.next` 60,460,638 + `public` 43,570,516), about 99.2 MiB, below 495 MiB; `tests/visual/security-headers.spec.ts` passed 5/5 and reveal-route tests in `tests/visual/lucky-reveal-selection.spec.ts` passed 2/2 against the production build; real-tag probe recorded 13 `/g/collect` requests all 204, one `page_view` per recorded phase, zero sensitive hits, empty `pageErrors`, and bfcache restore with zero new collect requests after 7 seconds and a clean equal-URL historyChange event.
- Second review round: fixed HeyDeer's valid Medium maintainability finding by adding `%63s_test_synthetic_guard` to `SENSITIVE_ANALYTICS_MARKERS` in `tests/visual/security-headers.spec.ts`, so an encoded reveal id that survives single URL decoding in a `/g/collect` URL or POST body fails the browser privacy assertions. `tests/visual/security-headers.spec.ts` passed 5/5 again against the production build; `pnpm exec tsc --noEmit` and Prettier passed.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
