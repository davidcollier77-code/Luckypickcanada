# Tasks: DevSkim False-Positive Alert Disposition

**Input**: `spec.md` and `plan.md`
**Prerequisites**: `spec.md`, `plan.md`
**Tests**: Required CI verification through the existing DevSkim and PR verification workflows.

## Phase 1: Evidence and triage

- [x] T001 Read all five current `devskim-alerts.md` rows and identify their rule ids, source paths, line numbers and stable ids.
- [x] T002 Verify that the four `DS173237` source literals were replaced by runtime-generated synthetic fixture values.
- [x] T003 Verify that the subsequent main-branch report update added no new `DS173237` entries and identify the remaining `DS172411` note.
- [x] T004 Trace the countdown timer: callable local arrow callback; numeric delay derived from `Date.now()`; no request or string input reaches `setTimeout`.
- [x] T005 Consult Microsoft DevSkim's inline suppression documentation and confirm the suppression comment belongs at the end of the flagged source line.

## Phase 2: Correct the source and ledger

- [x] T006 Move the existing `DS172411` directive to the end of the exact countdown timer source line without changing executable code.
- [x] T007 Remove the four historical `DS173237` rows and the remediated `DS172411` row from `devskim-alerts.md`; preserve its heading, explanation and append marker.
- [x] T008 Add this specification, plan and task record, move the Spec Kit feature pointer and update the Memory Bank.

## Phase 3: Verification and handoff

- [ ] T009 Observe the PR DevSkim scanner, suppression regression suite, real-SARIF replay and Security upload. Do not report these as passed before the workflow result is available.
- [ ] T010 Observe Application Verification, both applicable Playwright shards, OpenNext build validation and the consolidated seven-category report on the exact PR head.
- [ ] T011 After merge, confirm the next main-branch DevSkim scan closes the historical Code Scanning alerts. The alert status is not asserted by this change before that scan.

## Verification Boundary

- The source change is a comment-position correction only; executable callback and delay expressions are unchanged.
- No local Node.js project command, build or test is claimed.
- The DevSkim workflow and the PR's current-head verification report remain authoritative for CI results.
- The pull request remains open and unmerged for owner review.
