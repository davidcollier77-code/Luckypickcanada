# Manual check trigger for automation-opened pull requests

**Feature**: `250-manual-check-trigger`
**Status**: Implemented
**Date**: 2026-12-01

## Problem

The three always-required verification workflows are triggered by
`pull_request`:

| Check name | Workflow | Job |
| --- | --- | --- |
| `Application Verification` | `visual-qa.yml` | `verify` |
| `DevSkim scan and Security upload` | `devskim.yml` | `lint` |
| `Validate OpenNext build artifacts` | `validate-open-next-repair.yml` | `validate` |

When a pull request is created or updated by an automation token
(`GITHUB_TOKEN`), GitHub creates its `pull_request` runs in the
approval-required state. Those runs execute no jobs, produce no check runs, and
are invisible to `gh pr checks` and to the current-head audit. A pull request
opened through a GitHub App was observed with no `pull_request` run at all.

Either way the three required checks never exist at the head, so
`verify_pr_verification_status.py` reports them as NOT RUN and
`Verification Integrity` fails after its full 1800-second wait. Nothing about
the pull request's code is wrong; the verification simply never ran, and the
only existing remedies are unavailable for an already-open pull request:
`workflow_dispatch` exists only on `validate-open-next-repair.yml`, and a new
push does not create runs when the push itself is made by the same automation.

## Requirements

- **FR-001** — Each of the three workflows SHALL accept an `issue_comment`
  event with the `created` activity type.
- **FR-002** — The new event SHALL be accepted only when the comment is on a
  pull request and the commenter is the repository owner.
- **FR-003** — The command SHALL be `/run-checks <40-character lowercase
  commit sha>` on a line of its own.
- **FR-004** — The requested sha SHALL equal the pull request's current head;
  a stale or arbitrary revision is rejected with a message naming the current
  head.
- **FR-005** — The pull request head SHALL belong to the repository itself. A
  fork head is refused and pointed at GitHub's own
  `Approve workflows to run` banner, because this path runs with the base
  repository's token rather than a fork's read-only token.
- **FR-006** — Every job that verifies pull request code SHALL check out the
  resolved head, and no job SHALL check out a revision the resolver did not
  authorize.
- **FR-007** — Every other event SHALL be unchanged: the same triggers, the
  same check names, the same jobs, the same default checkout, the same
  classifier behaviour and, for `DevSkim`, the same report-update job that still
  runs only on `push` to `main` and on the schedule.
- **FR-008** — The authorization rules SHALL live in one reviewed script, so the
  three workflows cannot drift apart.

## Scenarios

1. **Owner starts the checks on an automation-opened pull request.** The owner
   comments `/run-checks <current head>` on #2088. All three workflows resolve
   that head, check the same code the pull request shows, and publish
   `Application Verification`, `DevSkim scan and Security upload` and
   `Validate OpenNext build artifacts` at that commit.
2. **Stale sha.** The owner comments a sha the branch has moved past. Every
   workflow fails immediately with an error naming the current head; no job
   verifies the older revision.
3. **Someone else comments the command.** The resolver fails with
   `Only the repository owner can start checks with /run-checks`.
4. **The command is commented on an issue.** The resolver fails; nothing runs.
5. **A fork pull request.** The resolver refuses and names the approval banner,
   so fork code never runs in the base repository's token context.
6. **Normal pull request.** Nothing changes: no `issue_comment` outputs are
   produced, no API call is made by the resolver, and every job keeps its
   existing default checkout and inputs.

## Success criteria

- A single owner comment starts all three required checks on a head that GitHub
  never scheduled, and each check is reported against that exact commit.
- Removing the owner gate, the current-head comparison or the same-repository
  restriction makes `__tests__/run-checks-trigger.test.js` fail.
- `pull_request`, `push`, `schedule`, `merge_group` and `workflow_dispatch`
  behaviour is unchanged, including the `DevSkim` report-update job's
  main/schedule-only condition.
- No dependency, lockfile, permission escalation, secret, new workflow file or
  deployment change is introduced.

## Out of scope

Making GitHub itself run `pull_request` workflows for automation-opened pull
requests (that is the approval gate and the token choice, both outside this
repository), adding a manual trigger to any other workflow, changing the
`DevSkim` report-update job, and any change to the consolidated report's
categories or to `AGENTS.md`.

## Limitations

This is a manual remedy. It starts verification only when the owner asks, and it
cannot retroactively create the runs GitHub refused to schedule. The underlying
cause stays with the pull request's creating token: opening agent pull requests
with a personal access token or a GitHub App installation token makes
`pull_request` workflows run without any prompt.
