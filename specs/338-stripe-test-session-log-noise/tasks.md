# Tasks: Expected test-mode Stripe session lookup logging

**Input**: Design documents from `/specs/338-stripe-test-session-log-noise/`

**Prerequisites**: `spec.md` and `plan.md`.

## Phase 1 — Investigation and specification

- [x] T001 Read current `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, all four Memory Bank files and the relevant Stripe/payment verification source and test files.
- [x] T002 Inspect current Cloudflare occurrences for GitHub issues #2244 and #2245; confirm request path, supplied test-mode identifier, response status, handled state and logging origin.
- [x] T003 Complete Spec 338 specification and implementation plan; confirm the scope is limited to the existing `/api/verify-session` error log and its regression tests.

## Phase 2 — Expected test-mode lookup logging (US1)

- [x] T004 Add an exact-match predicate for a missing `cs_test_` Checkout Session whose error message matches the supplied session ID.
- [x] T005 Emit a fixed informational message without the session ID or raw error for that expected case, while retaining the existing HTTP 400 response.

## Phase 3 — Preserve genuine failures (US2)

- [x] T006 Extend `__tests__/lucky-reveal-persistence.test.js` to test a missing synthetic test-mode session, a missing live-mode session and an unexpected Stripe network failure.
- [ ] T007 **BLOCKED in ChatGPT**: run the focused Vitest suite in the authorized Node.js 26.x / pnpm 10.30.3 environment. Startup reports Node.js 22.16.0 and pnpm unavailable; no test result is claimed.

## Phase 4 — Verification and handoff

- [ ] T008 **BLOCKED in ChatGPT**: run configured Prettier on the changed supported source/test files. The pinned pnpm toolchain is unavailable and repository project commands cannot run under Node.js 22.
- [ ] T009 **BLOCKED in ChatGPT**: run TypeScript and `./freebuff-verify.sh --pre-submit` in the required Node.js 26 environment. Neither was run; GitHub PR checks remain pending.
- [ ] T010 **NOT RUN**: no production build or build-size measurement was performed. The changed paths are a backend API route, unit test and documentation; the trusted PR classifier must determine build applicability.
- [x] T011 Reviewed the changed route, regression tests, Spec Kit artifacts and Memory Bank handoff against the narrow scope. Existing HTTP 400 fail-closed behavior is unchanged; paid status checks, reveal persistence, gift delivery, tally and Stripe configuration are untouched.
- [ ] T012 Open one regular non-draft PR against `main` with all unavailable local checks explicitly marked BLOCKED/NOT RUN and PR-triggered checks PENDING; leave it open and unmerged for owner review.

## Dependencies

- T001–T003 precede implementation.
- T004–T005 implement the expected test-mode case.
- T006 validates both the expected case and the preserved error cases.
- T007–T012 follow implementation.
