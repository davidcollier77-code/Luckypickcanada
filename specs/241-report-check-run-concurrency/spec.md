# Feature Specification: The verification-report check run must settle on the PR head

**Feature Branch**: `freebuff/79d97c8c051f4edad056a7f3-report-check-concurrency`

**Created**: 2026-11-29

**Status**: Implemented

**Input**: Owner request: "On #2075 and #2076 the PR verification report check run ends cancelled even though the report itself says all seven categories PASSED. Find out whether that cancelled check blocks merging and fix the cause so the report check finishes green on the current head."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The head check run reports the published result (Priority: P1)

A reviewer opens a pull request. The report publishes all seven categories, but the check run attached to the pull request head reads `cancelled`, so the reviewer cannot tell whether the report finished or was abandoned. The check run on the head must settle with the result the report actually published.

**Why this priority**: A check run that says `cancelled` while the comment says `PASSED` contradicts itself. Either the reviewer re-runs a check that already succeeded, or the reviewer learns to ignore the check, which is exactly how a real failure later goes unnoticed.

**Independent Test**: Open a pull request, let the report publish, then confirm the `PR verification report` check run on the head has a conclusion other than `cancelled` and matches the published report.

**Acceptance Scenarios**:

1. **Given** a pull request whose checks are still running, **When** the report run attached to the head finishes, **Then** its check run concludes with the report's own status instead of being cancelled by a later refresh.
2. **Given** a report published for head `H`, **When** a reviewer opens the check runs for `H`, **Then** the `PR verification report` entry is `success` or `failure` and never `cancelled`.
3. **Given** a sibling workflow completes after the report has published, **When** the refresh runs, **Then** the sticky report is updated in place and the head's check run keeps its settled result.

---

### User Story 2 - A refresh still keeps the one sticky report current (Priority: P2)

A sibling checker (Visual QA, DevSkim, PR Scope Verification, Protected File Changes, Validation or Verification Integrity) finishes after the report published. The single sticky report must still refresh against the current head.

**Why this priority**: The refresh triggers are the mechanism that keeps the report truthful when evidence lands late. A fix that silences the cancellation by disabling refreshes would trade one inaccuracy for another.

**Independent Test**: Complete a sibling workflow after the report published and confirm the sticky comment updates in place, still with exactly one report comment.

**Acceptance Scenarios**:

1. **Given** a completed sibling workflow, **When** the refresh runs, **Then** the same sticky report comment is updated rather than duplicated.
2. **Given** a refresh queued behind a running report, **When** it starts, **Then** it reports the current head SHA, not the SHA the queued event named.

---

### User Story 3 - No checker behaviour changes (Priority: P1)

The seven categories, their evidence sources, thresholds, statuses and the job's exit condition stay exactly as they are.

**Why this priority**: The defect is scheduling, not judgement. Any change to what the checker decides would be an unapproved redefinition of a gate.

**Independent Test**: Diff the workflow and confirm the only changed line is `cancel-in-progress`, with comments explaining it.

**Acceptance Scenarios**:

1. **Given** the changed workflow, **When** a category is `FAILED`, **Then** the job still exits 1 through the unchanged status-enforcement step.
2. **Given** the changed workflow, **When** any category passes, **Then** the same seven categories are published with the same evidence as before.

---

### Edge Cases

- **A push lands while a report run is in progress.** The run re-reads the pull request on every poll, so it follows the new head; the queued run that the push triggers publishes afterwards. Both describe a head SHA they actually read.
- **Several sibling workflows finish at once.** Each queues a refresh in the same group. GitHub keeps one pending run per group, so the newest refresh waits and no two refreshes publish simultaneously.
- **The queued run is replaced by a newer one.** Only the pending entry is replaced; the in-progress run is never cancelled, which is the whole point of the change.
- **A reviewer re-runs a cancelled run from before this change.** The re-run is a head-attached attempt and settles normally; it is not cancelled by sibling refreshes.
- **A branch name is reused by a second pull request.** The group is keyed by the head branch, as before; the change does not narrow or widen that key.
- **No required status checks exist.** The repository ruleset declares deletion protection, non-fast-forward protection and a pull-request rule only, so a `cancelled` report check never blocked a merge. This change fixes a misleading result, not a broken gate.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The report run whose check run attaches to the pull request head MUST NOT be cancelled by a `workflow_run`-triggered refresh.
- **FR-002**: A `workflow_run`-triggered refresh MUST still update the single sticky report in place, against the current head.
- **FR-003**: The report MUST continue to publish exactly the seven existing categories with their existing statuses and evidence.
- **FR-004**: The job's exit condition MUST be unchanged: the status-enforcement step still fails the job when any category is `FAILED`.
- **FR-005**: At most one report run per head branch or pull request may execute at a time, so two runs never publish concurrently.
- **FR-006**: The change MUST be confined to scheduling configuration in `.github/workflows/pr-verification-report.yml`; no checker script, threshold, trigger list, permission or category changes.

### Key Entities

- **Head-attached run**: a `pull_request_target` or `issue_comment` run of the report workflow, whose check run is attached to the pull request head and is the only one a reviewer sees there.
- **Refresh run**: a `workflow_run`-triggered run, attached to the default branch, which republishes the sticky report but cannot produce a head check run.
- **Concurrency group**: `pr-verification-report-<head branch or PR number>`, shared by both kinds of run.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a pull request opened after this change, the `PR verification report` check run on the head concludes `success` or `failure`, never `cancelled`.
- **SC-002**: The number of sticky report comments per pull request stays exactly one across every refresh.
- **SC-003**: The published report continues to name all seven categories with unchanged statuses for identical evidence.
- **SC-004**: A `FAILED` category still fails the workflow job, verified by the unchanged enforcement step and its existing tests.

## Assumptions

- GitHub's documented behaviour for `concurrency`: `cancel-in-progress: false` queues the newer run and lets the in-progress run finish; only one pending run per group is retained.
- `workflow_run`-triggered runs are recorded against the default branch, so their check runs never appear on the pull request head. This is why the cancellation, not the refresh itself, produced the `cancelled` head entry.
- The repository ruleset `Main Branch Protection` (19646945) remains the merge authority and continues to declare no required status checks.
- Repository Actions are free for this public repository, so a queued refresh has no billing cost.
