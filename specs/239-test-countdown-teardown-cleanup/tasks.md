# Tasks: Stop the Shared Countdown Outliving the Test Environment

**Feature**: `specs/239-test-countdown-teardown-cleanup` | **Branch**: `freebuff/79d97c8c051f4edad056a7f3-test-teardown-cleanup`

**Input**: `spec.md`, `plan.md`

## Phase 1: Setup and evidence

- [X] T001 Confirm the worktree is clean, the branch is based on `origin/main` and no other task is in flight.
- [X] T002 Record the observed failure: a full run that exited 1 with three unhandled post-teardown errors attributed to `__tests__/crystal-ball-preview-client.test.jsx`, with the stack ending in the `components/daily-reset-countdown.js` timeout callback (`window is not defined` in React DOM's update-priority resolution).
- [X] T003 Measure the flake: 25 isolated runs of the preview file and 6 full-suite runs, all green, confirming the trigger is a race rather than a deterministic failure.
- [X] T004 Confirm React Testing Library auto-cleanup is inactive: `vitest.config.mts` sets `environment: 'jsdom'`, `setupFiles` and no `globals`.
- [X] T005 Confirm the store clears its timer only on the last unsubscribe and that the preview test never unmounts.
- [X] T006 Confirm no test renders in `beforeAll` and fourteen test files already call `cleanup()` themselves, so a global hook is safe and idempotent.

## Phase 2: User Story 1 — unmount what each test rendered (P1)

- [X] T007 [US1] Register `afterEach(() => cleanup())` in `vitest.setup.mts`, importing `cleanup` from `@testing-library/react` and `afterEach` from `vitest`, with a comment naming the post-teardown failure it prevents.
- [X] T008 [US1] Add the regression test to `__tests__/crystal-ball-preview-client.test.jsx` asserting the document is empty at the start of the next test.
- [X] T009 [US1] Prove the guard: with `vitest.setup.mts` stashed, the new test fails (`expect(element).toBeEmptyDOMElement()`); with the hook restored it passes.
- [X] T010 [US1] Run the focused file: 2 tests pass.

## Phase 3: User Story 2 — nothing else changes (P1)

- [X] T011 [US2] Confirm `components/daily-reset-countdown.js`, `vitest.config.mts`, every workflow, checker, dependency and application file are unchanged by the diff.
- [X] T012 [US2] Run the countdown contract test unchanged.
- [X] T013 [US2] Run the full unit suite: 114 files / 1,304 tests pass with no unhandled errors.
- [X] T014 [US2] Run `pnpm exec tsc --noEmit`.
- [X] T015 [US2] Run `./freebuff-verify.sh` and record the measured build size.

## Phase 4: Documentation and handoff

- [X] T016 Update the Memory Bank with the durable cause, repair and measurement.
- [X] T017 Prepare the PR body per `PR_SUBMISSION.md`, including the pre-submission declaration, QA scope JSON, Spec Kit and Library reporting and local results.
- [X] T018 Commit, push the branch and open one regular, non-draft PR for owner review.

## Dependencies and order

`T001–T006` (evidence) → `T007–T010` (repair and guard) → `T011–T015` (verification) →
`T016–T018` (handoff). The guard in `T009` must be demonstrated before the PR: a regression
test that passes without the fix proves nothing.
