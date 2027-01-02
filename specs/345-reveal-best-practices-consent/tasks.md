# Tasks: Reveal mobile Best Practices advertising-request suppression

**Input**: Design documents from `/specs/345-reveal-best-practices-consent/`

**Prerequisites**: plan.md, spec.md

## Phase 1 — Setup and evidence

- [x] T001 [P] Confirm the report URL, audit IDs and score weights: `https://luckypickcanada.ca/reveal` (Baseline Features source entries; canonical/live URL, no suffix), Lighthouse 13.9.1 mobile Moto G Power 412x823 DPR 1.75, `redirects-http` weight 0, failed `errors-in-console` and `inspector-issues` weight 1 each (24/26 = 0.92); record unscored `csp-xss`, `trusted-types-xss`, `baseline` as out of scope and the PSI API 429 limitation.
- [x] T002 [P] Create the Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`) and point `.specify/feature.json` at `specs/345-reveal-best-practices-consent`.
- [x] T003 [P] Reproduce the live production failure and evaluate Google configurations with real gtag.js: baseline 92 with both advertising requests; `allow_google_signals: false` and related flags do not remove them; Consent Mode defaults (ads denied, analytics granted) remove both while keeping page views and engagement; capture Google's June 15, 2026 data-control explanation.

## Phase 2 — Implementation (User Stories 1 & 2)

- [x] T004 [US1] [US2] Add the Consent Mode default command (`ad_storage`, `ad_user_data`, `ad_personalization` denied; `analytics_storage` granted) to `GOOGLE_ANALYTICS_INLINE_SCRIPT` in `app/lib/google-analytics.js` before `gtag('js', new Date())` and the single `gtag('config', ...)` call; keep layout, CSP, workflow, guard, Enhanced Measurement and loader/config count unchanged.
- [x] T005 [US1] Update `__tests__/google-analytics.test.js` to assert the consent defaults, values and ordering before `js`/`config`, and keep the existing static-script, config, sanitizer, guard, workflow, Privacy Policy and CSP tests intact.
- [x] T006 [US1] [US2] Update `tests/visual/security-headers.spec.ts`: remove the intentional GA advertising block exception, add `/reveal` to the CSP-violation route loop, and keep/extend real-browser checks for 204 `/g/collect` page views, navigation and clean sensitive payloads.

## Phase 3 — Verification

- [x] T007 [US1] Run matched Lighthouse 13.9.1 mobile runs against the local production build before and after the change (same Moto G Power 412x823 DPR 1.75, same port/chrome flags); confirm Best Practices 100, `errors-in-console` and `inspector-issues` pass, and zero advertising beacon attempts.
- [x] T008 [US2] Run a production-build Chromium probe with real gtag.js and `G-KJ761JL5FD`: initial `/reveal` page_view once, client-side navigation page_view once, browser Back/Forward page_view once each, scroll engagement event, no `stats.g.doubleclick.net/g/collect` or `www.google.*/ads/ga-audiences` requests, zero sensitive markers in payloads.
- [x] T009 [US1] [US3] Run focused Vitest, `pnpm exec tsc --noEmit`, Prettier write/check on changed supported files, focused Playwright `tests/visual/security-headers.spec.ts` against a fresh production build, measure `.next` + `public` below 495 MiB, review the full diff, update Memory Bank and run `SPEC_KIT_BASE_REF=a2b2c04ef8f86cda88aaff17f31ca3ea9eee9551 ./freebuff-verify.sh --pre-submit`.

## Phase 4 — PR handoff

- [x] T010 [P] Commit the scoped change, push the branch, open one regular non-draft PR with complete `PR_SUBMISSION.md` declarations and QA scope JSON, inspect the PR verification report and report final measurements, limitations and whether the 100 target was reached.
- [x] T011 [US1] [US2] [US3] Address PR #2273 advisory findings: synchronize on GA4 `page_view` before advertising assertions, make the advertising-beacon browser test explicitly skip when analytics is not configured, assert page-view results when configured, limit core collection tracking to allowed GA4 hosts, preserve no-GA CSP/guard coverage, align the Spec 345 host wording, and rerun configured/no-GA browser checks plus local verification.

## Dependencies

- T001–T003 precede implementation.
- T004 implements the config; T005–T006 add/update regression coverage.
- T007–T009 verify; T010 hands off to the owner; T011 records the owner-directed review follow-up.
