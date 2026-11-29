# Feature Specification: Checker Responsibility Separation and Scanner Attribution

**Feature Branch**: `freebuff/aac87650d0ca949b03007e3b`
**Created**: 2026-11-28
**Status**: Implemented — local suites passing; the PR-triggered workflows are pending
**Input**: Owner request to improve the reliability and efficiency of the repository's security automation, the seven-category PR verification and Playwright Visual QA, with one authoritative owner per check and no duplicate counting.

## Problem Statement

The seven checker categories are defined in `PR_SUBMISSION.md`, but two defects
made their published results inaccurate and left a second reporting path alive.

### 1. Code-scanning alerts were attributed to DevSkim whatever the scanner

`.github/workflows` on `main` has no CodeQL workflow file, yet CodeQL is active:
GitHub's code-scanning **default setup** is `configured` (languages `actions`,
`javascript`, `javascript-typescript`, `python`, `typescript`; weekly schedule;
last updated 2026-11-03). Analyses for the current pull request head carry the
tool name `CodeQL`, and DevSkim analyses carry the tool name `devskim` from
`.github/workflows/devskim.yml`. Both scanners are therefore live and distinct.

`devskim_category()` in `.github/scripts/pr_verification_report.py` read the whole
`code-scanning/alerts?pr=` list, grouped it only by severity and reported it as
DevSkim's result. A CodeQL alert would have been published as a DevSkim finding,
with a summary that named only DevSkim.

### 2. Two checker modes duplicated the consolidated report and nothing called them

`checker_suite.py` carried `security-summary` (all open code-scanning alerts) and
`browser-summary` (Visual QA check results). A repository-wide search shows the
module is only compiled and unit-tested by `.github/workflows/visual-qa.yml`; no
workflow invokes either mode, and `pr_verification_report.py` only imports
`review_test_quality` and `review_performance`. Both modes restated evidence the
consolidated report already owns, so they were a dormant second reporting path.

### 3. A verification workflow referenced a file that does not exist

`.github/workflows/deploy-updater-scheduler.yml` listed `PR_SUMMARY.md` in its
`pull_request` path filter. No `PR_SUMMARY.md` exists in the repository; the
canonical submission reference is `PR_SUBMISSION.md`. The stale entry could never
match and is removed so the trigger list describes the real repository.

## Requirements

- **FR-001** Every open code-scanning alert MUST be attributed to the scanner that
  produced it, using the top-level SARIF tool name the alert carries
  (`tool.name`), never a field the alerts API does not emit and never a
  rule-nested substitute.
- **FR-002** Each alert MUST be counted exactly once, in one category only. The
  DevSkim category remains the single owner of code-scanning alerts; CodeQL still
  gets no eighth category.
- **FR-003** High and critical alerts MUST keep failing that category whatever
  scanner produced them; attribution must not weaken the gate.
- **FR-004** `checker_suite.py` MUST own only test quality and performance, the two
  modes the consolidated report uses, and MUST reject the retired modes.
- **FR-005** The seven category names, their order and the single sticky report
  MUST NOT change.
- **FR-006** Visual QA and both Playwright shards MUST remain supporting evidence
  inside QA Checker.
- **FR-007** The scheduler verification workflow MUST NOT claim a path that does not
  exist; the production scheduler, its schedule, its dispatch guard and its deploy
  job MUST NOT change.

## Out of Scope

- The DevSkim `action_required` runs on `auto/docs-refresh` and `update/spec-kit`.
  PR #2065 established that the post-merge `main` push scan covers those trees, and
  changing the workflow approval model needs an owner decision.
- Removing, adding or re-weighting a Playwright shard; splitting a long spec;
  enabling subset selection. Spec 211 measured these and deferred them to the owner.
- Any change to Dependabot, which PR #2065 verified as unchanged and healthy.

## Success Criteria

- **SC-001** A CodeQL alert renders with `CodeQL` named in the DevSkim category's
  evidence and summary, and is never described as a DevSkim finding.
- **SC-002** Two alerts from two scanners report a total of two, one per scanner.
- **SC-003** `checker_suite.py` exposes only `test-quality` and `performance`, and
  its CLI exits non-zero for a retired mode.
- **SC-004** The existing seven-category, sticky-comment and supporting-result tests
  keep passing unchanged.
