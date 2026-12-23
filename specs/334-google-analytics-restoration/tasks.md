# Tasks: Google Analytics 4 restoration

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow the three user stories, then verification and handoff.

## Phase 1: Setup and investigation

- [x] T001 Read the governance and task context: `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the four Memory Bank files, `.freebuff/ci.md`, `.freebuff/seo.md`, `.freebuff/security.md`, `.freebuff/testing.md`, `.freebuff/deep-dive.md` and the Playwright CLI skill references.
- [x] T002 Inspect Git history (`git log -S NEXT_PUBLIC_GA_MEASUREMENT_ID`, `app/layout.js`, `.github/workflows/deploy-open-next.yml`) and establish that the integration arrived with the re-rooted history and was never forwarded by the deploy workflow.
- [x] T003 Inspect GitHub repository variables, create `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-KJ761JL5FD`, and verify it by reading it back.
- [x] T004 Fetch live `https://luckypickcanada.ca/` and `/lucky-meter`, inspect the CSP, build and serve the current code with the measurement ID, and intercept real GA4 requests to identify the blocked `region1.analytics.google.com` collection host and the automatic history-tracking behaviour.
- [x] T005 Create the Spec Kit artifacts in `specs/334-google-analytics-restoration/{spec.md,plan.md,tasks.md,checklists/requirements.md}` and update `.specify/feature.json`.

## Phase 2: User Story 1 - Existing GA4 property connected in production (Priority: P1)

- [x] T006 [US1] Add `app/lib/google-analytics.js` with `isValidGoogleAnalyticsMeasurementId` and `buildGoogleAnalyticsConfig`, returning one loader URL and one inline `gtag` initializer only for a valid `G-...` ID and `null` when missing or malformed.
- [x] T007 [US1] Update `app/layout.js` to use the validated helper with `process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID` and render one loader and one inline config.
- [x] T008 [US1] Update `.github/workflows/deploy-open-next.yml`: add the pre-build measurement-ID guard, pass `NEXT_PUBLIC_GA_MEASUREMENT_ID` from `vars` into the OpenNext build, and verify the compiled `.open-next` output contains the loader and config, preserving all existing safeguards.
- [x] T009 [US1] Add `__tests__/google-analytics.test.js` covering configured, missing and malformed IDs, layout wiring, workflow forwarding, guard ordering, compiled-output verification and preserved deployment safeguards.

## Phase 3: User Story 2 - Accurate page views recorded once (Priority: P1)

- [x] T010 [US2] Confirm from intercepted GA4 requests that the existing property's Enhanced Measurement history tracking sends one `page_view` per genuine navigation (including back/forward) with the correct title and URL, and keep manual route tracking out of the implementation.
- [x] T011 [US2] Verify the final production build in a real browser: initial page view, client-side navigation, back/forward, titles and locations, engagement events, single gtag initialization and CSP-permitted GA4 collection (gtag's optional advertising pings remain blocked by CSP).

## Phase 4: User Story 3 - Privacy and security accurate (Priority: P2)

- [x] T012 [US3] Update the Content Security Policy in `next.config.mjs` to allow `https://analytics.google.com` and `https://region1.analytics.google.com` in `img-src` and `connect-src`, preserving every other directive and origin.
- [x] T013 [US3] Update `app/privacy/page.js` to describe Google Analytics 4 data collection, first-party cookies, Google's processing role and cookie controls, with the updated date.
- [x] T014 [US3] Extend `__tests__/security-headers.test.js`, `tests/visual/security-headers.spec.ts` and `__tests__/google-analytics.test.js` to cover the GA4 origins and the Privacy Policy disclosure.

## Phase 5: Verification and handoff

- [x] T015 Format the new files with Prettier and check them clean; existing edited files retain pre-existing Prettier deviations (not reformatted wholesale) and `git diff --check` passes.
- [x] T016 Run the focused Vitest files, `tsc --noEmit`, and `./freebuff-verify.sh --pre-submit` (after refreshing the stale local `origin/main` tracking ref).
- [x] T017 Run the clean production build with the measurement ID (initial 445.26 MiB; after review remediation 445.83 MiB, below 495 MiB), run the OpenNext build and its GA compiled-output checks against `.open-next`, and confirm the served production HTML includes the GA4 markup.
- [x] T018 Update the Memory Bank, commit and push the branch, and prepare the complete `PR_SUBMISSION.md` body with the protected-file declaration for the unmerged PR.

## Phase 6: Review remediation - protect sensitive URLs from GA4

- [x] T019 Confirm the valid reviewer finding: raw checkout/reveal URLs and recipient emails can reach GA4 as page locations or referrers, and Enhanced Measurement history page views ignore `config`/`gtag('set')` page overrides and send raw previous URLs.
- [x] T020 Add `PENDING_CHECKOUT_SESSION_STATE_KEY`, `sanitizeAnalyticsUrl`, `applySensitiveUrlGuard` and `buildSensitiveUrlGuardScript` to `app/lib/google-analytics.js`; render the guard in `app/layout.js` before hydration and set sanitized `page_location`/`page_referrer` before the single `gtag('config', ...)` call.
- [x] T021 Update `app/homepage/HomePage.js` to read the pending session id from the URL or history state, preserve it during suggestion cleanup and clear it with a same-URL `replaceState`; update `app/api/gift-delivery/route.js`, `app/api/verify-session/route.ts` and `app/reveal/[revealId]/page.tsx` so gift-banner email comes from verified metadata and reveal close uses full document navigation; update `app/privacy/page.js`.
- [x] T022 Extend `__tests__/google-analytics.test.js` with sanitizer, inline initializer, guard cleanup/link-interception, self-contained script and source-contract regression tests.
- [x] T023 Re-run focused Vitest (54 passed across 4 files), `tsc --noEmit`, clean production build (445.83 MiB), and the production-build Playwright probe: payment return, gift reveal, sensitive-link guard and ordinary routes all recorded sanitized locations/referrers, one `page_view` per ordinary navigation, preserved gift banner and cleared close state.
- [x] T024 Re-run `./freebuff-verify.sh --pre-submit`, OpenNext build and workflow grep checks, commit and push the remediation to the same branch, refresh the PR description and QA scope JSON, and leave the PR unmerged for owner review and protected-file approval.

## Dependencies and execution order

- T005 precedes implementation.
- T006 blocks T007 and T009.
- T008 and T009 are independent of T007.
- T012 and T013 are independent; T014 covers both.
## Phase 7: Review follow-up - paid-reveal close button at 1280x720

- [x] T025 Confirm the close button hit-test failure at 1280x720: the fixed `z-50` overlay inside `.lucky-site-shell` is trapped by its `isolation: isolate` below the homepage hero's sibling `z-10` layer while Escape works independently.
- [x] T026 Portal `app/lucky-reveal-popup.js` to `document.body` after mount so the modal paints in the root stacking context above the homepage header without changing its visuals or Escape path.
- [x] T027 Add a Playwright regression test in `tests/visual/lucky-reveal-selection.spec.ts` that sets 1280x720, opens the mocked paid reveal, performs a real click on `Close lucky reveal`, and asserts the dialog is removed.
- [x] T028 Run the focused paid-reveal Playwright tests, `tsc --noEmit`, production build with measurement ID (453.46 MiB, below 495 MiB), browser hit-stack probe, `./freebuff-verify.sh --pre-submit`, and update PR scope/evidence before pushing.

## Dependencies and execution order

- T015-T017 follow all code, workflow and test edits; T018 follows verification.
- T028 follows T025-T027.
