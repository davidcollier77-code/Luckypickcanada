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

## Phase 6: Post-submission review repair (owner-directed)

**Goal**: Fix the valid PR #2175 review findings without changing trusted
checker scripts or the owner approval path.

**Independent Test**: Inspect the exact concurrency and job-condition
assertions, and verify the integrity workflow fails closed when the live head
differs from the classified head.

- [x] T016 [US1] In `.github/workflows/verification-integrity.yml`, record the classified head SHA from `pr.json` as the `classified_head` output before running `compute-applicability.sh`, pass it to the audit step, and fail closed with a NOT VERIFIED summary if the live head differs after the audit or no classified head exists.
- [x] T017 [P] [US1] Tighten `__tests__/checker-suite-workflows.test.js` to compare the complete active concurrency entries and the complete normalized folded owner-gate condition, and to pin the classified-head binding and its placement before summary publication.
- [x] T018 [US3] Record the review repair in `specs/302-checker-concurrency-isolation/spec.md`, `plan.md`, `tasks.md` and the Memory Bank; confirm no `.github/scripts/**` path changes.
- [x] T019 Run the focused workflow tests: `pnpm exec vitest run __tests__/checker-suite-workflows.test.js __tests__/verification-applicability.test.js`.
- [x] T020 Run `./freebuff-verify.sh --pre-submit` after the review repair and record the exact result.
- [x] T021 Update the PR #2175 body with the added verification results and push the repair.

## Phase 7: Second review repair (owner-directed)

**Goal**: Bind the integrity audit to the audited report SHA and the
classification-relevant PR inputs as well as the classified head, and pin the
guard ordering in the workflow test.

- [x] T022 In `.github/workflows/verification-integrity.yml`, fingerprint the classification inputs (`head`, `base`, `body`) as `classified_metadata`, request the auditor's `--json` report, and fail closed after the auditor returns unless the audited report head, final live head and live metadata fingerprint all match the classified snapshot.
- [x] T023 Tighten `__tests__/checker-suite-workflows.test.js` to assert the report JSON, audited head and metadata comparisons, and that the guard follows the captured auditor exit status and precedes summary publication.
- [x] T024 Record the second repair in Spec 302 artifacts and the Memory Bank.
- [x] T025 Run the focused workflow tests and `./freebuff-verify.sh --pre-submit` after the second repair.
- [x] T026 Update the PR #2175 body with the final repaired scope, head and verification results, and push the repair.

## Phase 8: Third review repair (owner-directed)

**Goal**: Bind the changed-file list used by applicability to the classified
snapshot and fail closed when either the initial or final file list differs.

- [x] T027 In `.github/workflows/verification-integrity.yml`, fingerprint the canonical sorted changed-file paths from `files.json` as `classified_files`, pass it to the audit step, re-fetch the live file list after the audit, and fail closed unless the live file-list fingerprint matches the classified snapshot.
- [x] T028 Tighten `__tests__/checker-suite-workflows.test.js` to assert the file-list fingerprint capture/output/env, live file-list refetch, and the exact guard condition.
- [x] T029 Record the third repair in Spec 302 artifacts and the Memory Bank.
- [x] T030 Run the focused workflow tests and `./freebuff-verify.sh --pre-submit` after the third repair.
- [x] T031 Commit and push the third repair, then update the PR #2175 body with the final repaired scope, head and verification results.

## Phase 9: Merge-conflict resolution (owner-directed)

**Goal**: Bring current `main` into the branch so PR #2175 can merge cleanly
without changing the Spec 302 workflow or test behavior.

- [x] T032 Merge `main` at `48d73dc` (including merged PR #2174, PR #2176 and PR #2178) into `fix/pr-checker-concurrency-isolation` and resolve the conflicts in `.specify/feature.json`, `memory-bank/activeContext.md` and `memory-bank/progress.md`, preserving the Spec 302 changes and the merged Spec 301/303 records.
- [x] T033 Re-run the focused workflow tests and `./freebuff-verify.sh --pre-submit` after resolving the conflicts.

## Verification results (2026-12-15)

- Baseline pre-review focused Vitest: 2 files / 26 tests pass at the original
  PR head.
- Post-review focused Vitest: 2 files / 27 tests pass
  (`checker-suite-workflows` 19, `verification-applicability` 8), run with
  Node.js v26.15.0 and pnpm 10.30.3. The added test pins exact active
  concurrency settings, the complete folded owner condition and the
  classified-head fail-closed guard.
- `./freebuff-verify.sh --pre-submit` after the review repair: PASS — whitespace
  check, Spec Kit task artifacts (spec, plan, tasks) and all 435 Python
  QA-checker tests passed.
- Second review repair: focused Vitest 2 files / 27 tests pass
  (`checker-suite-workflows` 19, `verification-applicability` 8),
  `./freebuff-verify.sh --pre-submit` passes, and the workflow contract test
  now pins the classified head, classification-input fingerprint, audited
  report head, final live head, guard placement after the auditor returns and
  summary publication after the guard. The trusted checker script remains
  unchanged.
- Third review repair: focused Vitest 2 files / 27 tests pass and
  `./freebuff-verify.sh --pre-submit` passes. The workflow now also fingerprints
  the canonical changed-file list before classification, re-fetches and
  fingerprints it after the audit, and fails closed unless it matches the
  classified snapshot. The trusted checker script remains unchanged.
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
- Merge conflict resolution (2026-12-15): merged current `main` (`48d73dc`, including merged PR #2174 and PR #2178) into the branch and resolved conflicts in `.specify/feature.json`, `memory-bank/activeContext.md` and `memory-bank/progress.md` while preserving the Spec 302 workflow changes and current main records. Focused Vitest 2 files / 27 tests and `./freebuff-verify.sh --pre-submit` pass after the merge (445 Python checker tests after main's added suites). PR #2174 was merged separately by the owner; this task did not edit, close or merge it.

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
