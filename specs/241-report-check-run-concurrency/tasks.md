# Tasks: Verification-report check run concurrency

**Feature**: `specs/241-report-check-run-concurrency` | **Branch**: `freebuff/79d97c8c051f4edad056a7f3-report-check-concurrency`

**Input**: `spec.md`, `plan.md`

## Phase 1: Evidence

- [X] T001 Read `.github/workflows/pr-verification-report.yml` in full: three trigger families, one concurrency group, `cancel-in-progress: true`, seven-category renderer and the status-enforcement step.
- [X] T002 Confirm from the Actions run history for `482a5c2b` that the `pull_request_target` report run `46321832890` completed `cancelled`, that no later report run is attached to that head, and that the sticky comment was nonetheless republished at 23:11:33Z with all seven categories `PASSED`.
- [X] T003 Confirm the same signature on #2076 head `32ca1ab` (run `46304207819` `cancelled`, comment `PASSED`), and that re-running either cancelled run as `attempt 2` settles normally.
- [X] T004 Establish merge impact: ruleset `Main Branch Protection` (`19646945`) declares `deletion`, `non_fast_forward` and `pull_request` rules and no `required_status_checks`; classic branch protection is not readable unauthenticated and the ruleset is the repository's merge authority.
- [X] T005 Confirm nothing pins the old value: a repository-wide search finds no test, script or fixture asserting `cancel-in-progress` for this workflow, and `deploy-open-next.yml` already documents the same `false` choice for the same reason.

## Phase 2: User Story 1 — the head check settles (P1)

- [X] T006 Change `cancel-in-progress` to `false` for the existing `pr-verification-report-<branch|PR>` group, leaving the group expression unchanged.
- [X] T007 Record above the block why it must stay `false`: only a head-attached run writes a check run to the head, a `workflow_run` refresh shares the group, and cancelling the head run left #2075 and #2076 `cancelled`.

## Phase 3: User Story 2 — refreshes stay current (P2)

- [X] T008 Keep every `workflow_run` trigger, the `issue_comment` refresh and the `pull_request_target` triggers unchanged, so the sticky report still updates in place when sibling evidence lands.
- [X] T009 Confirm the queue behaviour relied on: GitHub keeps one pending run per group, so a burst of sibling completions collapses into the newest pending refresh and two runs never publish at once.

## Phase 4: User Story 3 — no checker behaviour changes (P1)

- [X] T010 Confirm by diff that the only behavioural change is the concurrency value; triggers, permissions, timeout, categories, evidence sources, renderer and the exit-1 enforcement step are untouched.
- [X] T011 Run `bash scripts/verify-speckit-task.sh`, `bash scripts/verify-startup.sh` and `python3 -m unittest discover -s .github/scripts`; the checker suites cover `pr_verification_report.py`, which this change does not modify.
- [X] T012 Parse the edited workflow as YAML to prove the file is still valid.

## Phase 5: Handoff

- [X] T013 Prepare the PR body per `PR_SUBMISSION.md`: declarations, QA scope JSON with the exact paths, Spec Kit and Library reporting, local results and the merge-impact finding.
- [X] T014 Commit, push the branch and open one regular, non-draft PR against `main`.

## Dependencies and order

`T001–T005` (evidence) → `T006–T007` (the fix) → `T008–T009` (refreshes preserved) → `T010–T012` (verification) → `T013–T014` (handoff). The evidence tasks are recorded because the fix's justification is entirely behavioural: without the run history, `cancel-in-progress: false` looks like an arbitrary preference rather than the correction of a specific defect.
