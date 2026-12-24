# Tasks: GA4 sensitive URL guard production fix and bfcache privacy hardening

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow investigation, the production guard fix and bfcache/privacy protection, regression coverage, then verification and handoff.

## Phase 1: Setup and investigation

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the four Memory Bank files, task-relevant `.freebuff/` groups, Playwright CLI skill references and Spec Kit command definitions; inspect Spec 334 and Spec 336 records without modifying them.
- [x] T002 Verify current `main` (`563889393044595aa5fc5b614be4116a31b19020`), inspect live production GA4 requests and the `#sensitive-url-guard`, reproduce the `__name` crash and synthetic reveal click leak, and reproduce real bfcache restore behavior on current production.
- [x] T003 Create `specs/337-ga4-privacy-bfcache-guard/` with `spec.md`, `checklists/requirements.md`, `plan.md` and `tasks.md`, and update `.specify/feature.json` to point to this feature directory.

## Phase 2: Production-safe guard and GA inline scripts (US1)

- [x] T004 [US1] Refactor `app/lib/google-analytics.js` so `buildSensitiveUrlGuardScript()` returns static browser script text with no `__name` dependency and no `.toString()` serialization; keep `applySensitiveUrlGuard(win)` running the same script for unit tests and preserve query cleanup, `/reveal/cs_...` path handling, homepage `payment=success` history-state handoff and same-origin click interception.
- [x] T005 [US1] Refactor `buildGoogleAnalyticsConfig()` to emit a static GA inline initializer with the sanitizer logic embedded as script text and only the validated measurement ID interpolated; preserve the single `gtag('js')`/config shape, sanitized `page_location`/`page_referrer` before config, and absence of manual `page_view`.

## Phase 3: Bfcache privacy hardening (US2)

- [x] T006 [US2] Add native `history.replaceState` capture and a `pageshow` persisted-only cleanup listener to the sensitive URL guard in `app/lib/google-analytics.js`, sanitizing sensitive reveal locations on bfcache restore without creating gtag history events or changing ordinary URLs.
- [x] T007 [US2] Add `app/reveal/[revealId]/layout.js` with `metadata = { referrer: 'no-referrer' }` and a pass-through layout so the sensitive reveal route emits a no-referrer policy; verify in a real browser that destination `document.referrer` is clean and adapt the guard only if the header overrides the meta.

## Phase 4: Regression coverage and preserved behaviour (US3)

- [x] T008 [US3] Extend `__tests__/google-analytics.test.js` to cover the static script contract (no `__name`, no serialized function `.toString()`), guard behavior, `pageshow.persisted` true/false cleanup, initial inline sanitizer behavior, reveal layout referrer metadata and unchanged GA4/CSP/Privacy Policy contracts.
- [x] T009 [US3] Add genuine browser regressions to `tests/visual/security-headers.spec.ts`: normal-project guard/click full-navigation privacy flow with `/g/collect` request checks, and a bfcache-enabled Chromium flow verifying `pageshow.persisted === true`, sanitized restored reveal URL, clean destination referrer, no sensitive GA parameters and preserved ordinary `/about`/`/crystal-ball` bfcache restore.
- [x] T010 [US3] Update `tests/visual/impact-map.json` so `app/lib/google-analytics.js` selects `security-headers.spec.ts`; review the complete diff to confirm no manual `page_view`, second GA4 loader/provider, dependency, CSP origin, protected file, checkout/Stripe/gift/verification logic or visual change is introduced.

## Phase 5: Verification, Memory Bank and handoff

- [x] T011 Run focused Vitest tests (`google-analytics`, `security-headers`, related reveal/analytics suites), `pnpm exec tsc --noEmit`, and Prettier checks on changed/new supported files; record exact results.
- [x] T012 Build locally with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`, inspect the served inline guard for `__name`, run the new Playwright regression against the production server, and run a genuine browser verification with the real Google tag and measurement ID recording initial load, client-side navigation, Back/Forward page_view counts, batched `/g/collect` parsing, response/CSP/browser-error evidence and sensitive URL privacy.
- [x] T013 Run `./freebuff-verify.sh --pre-submit`, measure the fresh production build size to confirm it is strictly below 495 MiB, and record any check that could not run.
- [x] T014 Health-check and update relevant Memory Bank files (`activeContext.md`, `techContext.md`, `progress.md`; keep `projectBrief.md` stable), mark Spec 337 tasks complete, update Spec status, measure accumulation, review the final diff and confirm a clean worktree.
- [x] T015 Commit and push the branch, open one regular non-draft PR against `main` following `PR_SUBMISSION.md`, and report exact evidence, limitations (including Google-side Realtime owner verification), source branch, base and full HEAD SHA; leave the PR open and unmerged.

## Phase 6: PR review remediation (PR #2246)

- [x] T016 Verify all reviewer findings from Amazon Q, HeyDeer and Pullfrog. Valid findings: masked-reveal reload recovery, percent-encoded Stripe prefix bypass, inline sanitizer inherited-key lookup (`constructor`/`__proto__`), and an overclaimed bfcache test result. Invalid finding: Amazon Q's `browser.close()` launch-failure note (launch precedes `try`, so `finally` is not entered); no code change.
- [x] T017 Add `REVEAL_RECOVERY_STATE_KEY`, decode reveal path segments consistently, recover a reloaded masked reveal through `location.replace('/reveal/<id>')`, and replace the inline GA sanitizer's object lookup with an exact-match array.
- [x] T018 Reproduce the delayed bfcache `dr` leak with a slower real-tag probe; fix it by masking sensitive reveal paths at startup before hydration and analytics load while storing the decoded id in private history state, so gtag never stores the raw reveal path and Next.js's restore `replaceState` has equal clean `/reveal` old/new URLs.
- [x] T019 Extend `__tests__/google-analytics.test.js` (20 tests) and `tests/visual/security-headers.spec.ts` (5 tests) for startup masking/recovery, encoded prefixes, inherited keys, original/encoded session verification, delayed GA page_view checks, bfcache restore without sensitive data, and reload recovery; rerun TypeScript and Prettier.
- [x] T020 Rebuild fresh with `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`; verify `tests/visual/security-headers.spec.ts` 5/5, reveal-route tests in `tests/visual/lucky-reveal-selection.spec.ts` 2/2, and a real gtag probe (13 `/g/collect` requests all 204, one `page_view` per recorded phase, zero sensitive hits, empty `pageErrors`, bfcache restore with zero new requests after 7 seconds and clean equal-URL historyChange, reload recovery verified). Measure fresh build excluding `.next/cache`: `104,031,154` bytes total (about 99.2 MiB), below 495 MiB.
- [x] T021 Update Spec 337 documents, Memory Bank and PR body to replace the old zero-request claim with the corrected bfcache diagnosis and final evidence; run `./freebuff-verify.sh --pre-submit`, commit and push, and leave PR #2246 open and unmerged for owner review.
- [x] T022 Fix second-round HeyDeer review finding (Medium maintainability): add `SENSITIVE_ENCODED_REVEAL_ID` (`%63s_test_synthetic_guard`) to `SENSITIVE_ANALYTICS_MARKERS` so a single-decoded encoded reveal path in a GA4 collect URL or POST body fails the browser assertions; rerun `tests/visual/security-headers.spec.ts` (5/5 passed), `pnpm exec tsc --noEmit` and Prettier.

## Dependencies and execution order

- T003 precedes implementation.
- T004-T005 fix the production guard and inline initializer; T006-T007 add bfcache and referrer protection.
- T008-T010 follow the implementation and verify the contracts.
- T011-T015 follow all edits and verification.
- T016-T022 follow PR review and supersede the earlier bfcache masking approach with startup masking and reload recovery; T022 adds the encoded reveal marker to the GA4 browser payload assertions.
