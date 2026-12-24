# Tasks: Expected test-mode Stripe session lookup logging

**Input**: Design documents from `/specs/338-stripe-test-session-log-noise/`

**Prerequisites**: `spec.md` and `plan.md`.

## Phase 1 — Investigation and specification

- [x] T001 Read current `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, all four Memory Bank files and the relevant Stripe/payment verification source and test files.
- [x] T002 Inspect current Cloudflare occurrences for GitHub issues #2244 and #2245; confirm request path, supplied test-mode identifier, response status, handled state and logging origin.
- [x] T003 Complete Spec 338 specification and implementation plan; confirm the scope is limited to the existing `/api/verify-session` error log and its regression tests.

## Phase 2 — Expected test-mode lookup logging (US1)

- [x] T004 Add an exact-match predicate for a missing `cs_test_` Checkout Session that uses the Stripe SDK's unprefixed `raw.message` when present and applies only to the session retrieval call.
- [x] T005 Emit a fixed informational message without the session ID or raw error for that expected retrieval failure, while retaining the existing HTTP 400 response.

## Phase 3 — Preserve genuine failures (US2)

- [x] T006 Extend `__tests__/lucky-reveal-persistence.test.js` to test a request-ID-bearing missing synthetic test-mode session, a missing live-mode session, unexpected Stripe network failures and a matching message thrown outside the retrieval call.
- [x] T007 Run the focused Vitest suite in Node.js 26.15.1 / pnpm 10.30.3. Passed: `__tests__/lucky-reveal-persistence.test.js` (16 tests); related `__tests__/lucky-reveal-counter.test.js` guard suite also passed (18 tests).

## Phase 4 — Verification and handoff

- [x] T008 Run configured Prettier on the changed supported source/test files. Passed: `prettier --write` and `prettier --check`.
- [x] T009 Run TypeScript and `./freebuff-verify.sh --pre-submit`. Passed: `pnpm exec tsc --noEmit`, and pre-submit with `SPEC_KIT_BASE_REF=a5c557bda4f6d06a71078842955b57e16a4cfb35` (whitespace, Spec Kit artifact gate, 454 Python QA checker tests).
- [ ] T010 **NOT RUN locally**: no production build or build-size measurement was performed locally. The trusted PR classifier requires the GitHub `Validate OpenNext build artifacts` check on the updated head.
- [x] T011 Reviewed the changed route, regression tests, Spec Kit artifacts and Memory Bank handoff against the narrow scope. Existing HTTP 400 fail-closed behavior is unchanged; paid status checks, reveal persistence, gift delivery, tally and Stripe configuration are untouched.
- [x] T012 Keep PR #2247 regular, non-draft, open and unmerged against `main`; push the reviewed fix and hand off the updated head for owner review.
- [x] T013 Addressed PR #2247 review findings by matching the Stripe SDK's unprefixed `raw.message`, limiting the predicate to the retrieval catch and adding regression coverage for both findings.

## Dependencies

- T001–T003 precede implementation.
- T004–T005 implement the expected test-mode case.
- T006 validates both the expected case and the preserved error cases.
- T007–T013 follow implementation.
