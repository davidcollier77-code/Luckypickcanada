# Implementation Plan: Verification-report check run concurrency

**Feature**: `specs/241-report-check-run-concurrency` | **Branch**: `freebuff/79d97c8c051f4edad056a7f3-report-check-concurrency` | **Spec**: [spec.md](./spec.md)

**Scope**: one scheduling line in `.github/workflows/pr-verification-report.yml`, plus the task artifacts and Memory Bank records this repository requires. No checker script, category, threshold, permission or trigger changes.

## Root cause

`PR Verification Report` has three trigger families:

| Trigger | Runs attached to | Creates a check run on the PR head |
| --- | --- | --- |
| `pull_request_target` (opened, synchronize, reopened, edited) | the pull request head | yes |
| `issue_comment` (owner `/approve-…`) | the pull request head | yes |
| `workflow_run` (Visual QA, DevSkim, Validate OpenNext Repair, PR Scope Verification, Protected File Changes, Verification Integrity completed) | the default branch | no |

All three families share one concurrency group, `pr-verification-report-<head branch or PR number>`, with `cancel-in-progress: true`. When a sibling workflow finishes, its `workflow_run` refresh joins the group and cancels the in-flight head-attached run. The refresh then publishes the sticky report — so the comment is correct — but the head-attached run is already `cancelled`, and since only a head-attached run can write a check run to the head, nothing replaces that entry.

Observed on the open pull requests:

- **#2075, head `482a5c2b`.** At 23:10:23Z `PR Scope Verification`, `Verification Integrity` and `PR Verification Report` started from one `pull_request_target: edited` event. Scope and Verification Integrity completed `success`; the report run `46321832890` completed `cancelled`. No later report run is attached to that head, yet the sticky comment was republished at 23:11:33Z with all seven categories `PASSED` — published by a `workflow_run` refresh recorded against `main`.
- **#2076, head `32ca1ab`.** Same signature: run `46304207819` `cancelled`, comment `PASSED`, no head-attached replacement.
- **Re-running either cancelled run** (`attempt 2`) settles normally, which confirms the run itself is healthy and only the supersession was wrong.

Merge impact: the ruleset `Main Branch Protection` (`19646945`) declares `deletion`, `non_fast_forward` and `pull_request` rules and **no** `required_status_checks`, so the `cancelled` entry never blocked a merge. It is a misleading result, not a gate failure. Classic branch protection could not be read unauthenticated, and the repository's merge authority is the ruleset.

## Design decision

Set `cancel-in-progress: false` on the existing group and keep the group key unchanged.

- The head-attached run always finishes, so the head's check run settles with the report's real status.
- A refresh that arrives meanwhile waits in the same group and republishes when the current run ends, so one sticky comment stays current.
- GitHub retains one pending run per group, so a burst of six sibling completions collapses into the newest pending refresh instead of six queued publishers.

This mirrors the deliberate choice already documented in `.github/workflows/deploy-open-next.yml`, whose concurrency block states that `cancel-in-progress` must remain false so a newer run waits rather than replacing the running one.

## Alternatives considered

1. **Separate the concurrency group by event family** (`pr-…` for head runs, `refresh-…` for `workflow_run`). It also stops the cancellation, but the head run and a refresh could execute simultaneously and both upsert the same sticky comment, risking an out-of-order overwrite of a fresher report by an older one. Rejected: it trades a stale check for a stale comment.
2. **Remove the `workflow_run` triggers.** The report already performs a bounded 600 s wait for sibling checks, so most refreshes are redundant. Rejected: a sibling that finishes after the wait would leave the report describing incomplete evidence with no mechanism to correct it.
3. **Gate the workflow on `github.event_name` in the job `if:`.** It would skip refreshes entirely, which is alternative 2 with the same defect.
4. **Make the refresh run attach its check run to the head.** Not possible: `workflow_run` runs are recorded against the default branch.
5. **Do nothing and re-run cancelled checks by hand.** It leaves the defect in place for every future pull request.

## Implementation

`.github/workflows/pr-verification-report.yml`, `concurrency` block:

- `cancel-in-progress: true` → `cancel-in-progress: false`.
- The comment above the block now records why: only a head-attached run can turn the head's check green, a `workflow_run` refresh joins the same group, and cancelling the head run left the head entry `cancelled` (#2075, #2076).
- The `group` expression, triggers, permissions, job steps, timeout, category logic and status-enforcement step are unchanged.

## Verification design

- **Static**: `git diff` shows one behavioural line plus comments; the YAML still parses; `bash scripts/verify-speckit-task.sh` accepts the three task artifacts; `python3 -m unittest discover -s .github/scripts` stays green (it covers `pr_verification_report.py`, which is untouched).
- **Accepted behaviour**: the existing report tests already pin the seven categories, the `FAILED` exit path and the sticky-comment upsert. No test asserts the concurrency value, so none is weakened or rewritten.
- **Post-merge proof**: on the next pull request, the head's `PR verification report` check must conclude `success` (or `failure` for a real failure) and the sticky comment must remain single. The cancelled runs on #2075 and #2076 were re-run directly, which restores their heads without waiting for this change.

## Risks

- **Serialized refresh latency.** A refresh can wait for the running report to finish (15-minute job timeout). Accepted: the report is advisory evidence for the owner, not a merge gate, and the wait is bounded by that timeout.
- **A stale queued refresh.** The queue holds only the newest pending run, and every run re-reads the pull request and its checks, so a stale report body cannot be published from stale event data.
- **Registry drift.** If a future trigger family is added, the invariant to preserve is the one now documented in the workflow comment: never cancel the run whose check run lands on the head.
