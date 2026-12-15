---
description: "Task list for isolating pull-request checker workflow concurrency"
---

# Tasks: Isolate pull-request checker concurrency

**Input**: Design documents from `specs/302-checker-concurrency-isolation/`

**Prerequisites**: `plan.md`, `spec.md`

**Tests**: Required. The task must pin the concurrency isolation and the
preserved owner-only comment gate.

**Organization**: Tasks are grouped by user story. US1 and US2 are implemented
in the same two workflow files and one test file; US3 records and verifies the
follow-up without touching PR #2174.

## Phase 1: Setup and baseline

- [x] T001 Confirm the base is `origin/main` at `e61bcbe`, create the separate branch `fix/pr-checker-concurrency-isolation`, and record the baseline in `specs/302-checker-concurrency-isolation/spec.md`.
- [x] T002 Inspect `.github/workflows/pr-scope-verification.yml`, `.github/workflows/verification-integrity.yml` and `__tests__/checker-suite-workflows.test.js`; record the shared-group cancellation cause in `specs/302-checker-concurrency-isolation/plan.md`.

## Phase 2: User Story 1 — Unrelated comments never cancel the current PR check (P1)

**Goal**: Separate `issue_comment` and `pull_request_target` runs in both
workflows while preserving cancellation of superseded PR runs.

**Independent Test**: Inspect the concurrency keys: the same PR must produce
different keys for `pull_request_target` and `issue_comment`, and two comment
IDs must produce different keys.

- [x] T003 [US1] Add the event name and comment-ID fallback to the concurrency group and add an explanatory comment in `.github/workflows/pr-scope-verification.yml`.
- [x] T004 [US1] Add the event name and comment-ID fallback to the concurrency group and add an explanatory comment in `.github/workflows/verification-integrity.yml`.
- [x] T005 [P] [US1] Assert in `__tests__/checker-suite-workflows.test.js` that both workflow concurrency groups include the event name and `github.event.comment.id || 'pr'`, keep the correct prefix, and keep `cancel-in-progress: true`.

## Phase 3: User Story 2 — Owner approval comments still trigger the checks (P2)

**Goal**: Preserve the owner-only `/approve-` comment trigger and all existing
workflow inputs.

**Independent Test**: The workflow job condition still skips non-owner,
non-approval and non-PR comments, and the regression test pins that condition.

- [x] T006 [US2] Confirm in `.github/workflows/pr-scope-verification.yml` and `.github/workflows/verification-integrity.yml` that triggers, permissions, timeouts, checkers and the owner `/approve-` job condition are unchanged.
- [x] T007 [US2] Assert in `__tests__/checker-suite-workflows.test.js` that both workflows keep the owner-only `/approve-` comment condition alongside the isolated concurrency group.

## Phase 4: User Story 3 — Existing checker guarantees stay intact (P3)

**Goal**: Complete Spec Kit and Memory Bank records, keep the change focused and
leave PR #2174 open and unmerged on its own branch.

**Independent Test**: Review the final diff and live PR state.

- [x] T008 Complete `specs/302-checker-concurrency-isolation/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`, and set `.specify/feature.json` to Spec 302.
- [x] T009 [P] [US3] Update `memory-bank/techContext.md` with the durable checker workflow concurrency contract.
- [x] T010 [P] [US3] Update `memory-bank/activeContext.md` with the Spec 302 follow-up and PR #2174 open/unmerged status.
- [x] T011 [P] [US3] Update `memory-bank/progress.md` with the concurrency isolation milestone and accumulation assessment.
- [x] T012 [US3] Review the final diff against `PR_SUBMISSION.md` and the QA checkers; confirm only the intended workflow, test, Spec Kit, feature-pointer and Memory Bank files changed, and PR #2174 was not modified.

## Phase 5: Verification and polish

- [x] T013 Run the focused workflow tests: `pnpm exec vitest run __tests__/checker-suite-workflows.test.js __tests__/verification-applicability.test.js`.
- [x] T014 Run `./freebuff-verify.sh --pre-submit` and record the exact result.
- [x] T015 Update `specs/302-checker-concurrency-isolation/tasks.md` and `spec.md` with the completed status and actual verification results.

## Verification results (2026-12-15)

- Focused Vitest: 2 files / 26 tests pass (`checker-suite-workflows` 18,
  `verification-applicability` 8), run with Node.js v26.15.0 and pnpm 10.30.3.
- `./freebuff-verify.sh --pre-submit`: PASS — whitespace check, Spec Kit task
  artifacts (spec, plan, tasks) and all 435 Python QA-checker tests passed.
- Clean production build (`pnpm run build` after removing `.next`): PASS;
  combined `.next` + `public` = 445,059,072 bytes (424.44 MiB), strictly below
  the 495 MiB limit.
- Full unit suite, TypeScript (covered by the build), OpenNext/Wrangler
  validation, CodeQL, Visual QA and PR-triggered workflows: CI-owned after PR
  creation; not run locally for this workflow/test-only change.
- Accumulation assessment (final tree): `specs/` holds 1,289 files
  (89,623,261 bytes, about 85.5 MiB) including 69 images (83,076,577 bytes,
  about 79.2 MiB) and one duplicate-image hash pair from older Spec 265
  evidence; Spec 302 adds four Markdown files and no images or binaries.
  Memory Bank holds 4 files (109,142 bytes) and no images or binaries. No
  cleanup was needed in this task; the older duplicate was left untouched as
  outside scope.
- PR #2174 was not edited, closed or merged; this task is on its own branch.

## Dependencies & Execution Order

- Phase 1 is complete before Phase 2.
- T003 and T004 are independent workflow edits; T005 depends on both.
- T006 and T007 verify and pin the preserved gate after T003–T004.
- T009–T011 touch separate Memory Bank files and can run in parallel.
- T013 and T014 follow the implementation; T015 records their results.

## Parallel Opportunities

- T003 and T004 touch different workflow files and can run in parallel.
- T009, T010 and T011 touch different Memory Bank files and can run in parallel.

## Implementation Strategy

1. Record the baseline and Spec 302 artifacts.
2. Isolate both workflow concurrency groups.
3. Pin the group expressions, cancellation flag and owner comment gate in the existing workflow test.
4. Update durable Memory Bank context.
5. Run focused tests and the pre-submit gate, review the complete diff, then submit a separate regular non-draft PR without touching PR #2174.
