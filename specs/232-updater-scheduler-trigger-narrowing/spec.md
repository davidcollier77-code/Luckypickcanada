# Feature Specification: Updater Scheduler Verification Trigger Narrowing

**Feature Branch**: `freebuff/aac87650d0ca949b03007e3b-scheduler`
**Created**: 2026-11-28
**Status**: Implemented — local gate passing; the workflow is pending on the PR
**Input**: Owner request to stop the `Deploy Updater Scheduler` verification job running its expensive job on pull requests that only touch memory-bank files, while keeping every path that can affect the scheduler or the updaters.

## Problem Statement

`.github/workflows/deploy-updater-scheduler.yml` runs a `Verify updater scheduler`
job on pull requests. That job installs dependencies, exercises the real safe Spec
Kit upgrade, runs `./freebuff-verify.sh` (all checker suites, TypeScript, the full
Vitest suite, the Next.js build) and performs a Wrangler dry run, with a
30-minute timeout.

Its `pull_request` path filter included `memory-bank/activeContext.md` and
`memory-bank/progress.md`. `AGENTS.md` requires every task to read and update both
files, so the filter matched almost every pull request: the workflow has **1,032
runs** and 85 failures, and the failure investigated in PR #2067 was this job's
governance step, not the scheduler.

No scheduler or updater code reads `memory-bank/`: the scheduler worker
(`workers/updater-scheduler/`), `scripts/update-spec-kit-safely.sh`,
`scripts/rebase-speckit-customizations.sh`, `scripts/refresh-docs.js`,
`.github/workflows/update-spec-kit.yml` and `.github/workflows/refresh-docs.yml`
contain no reference to it. The scheduled Spec Kit and document updaters therefore
cannot be affected by a memory-bank-only change.

## Requirements

- **FR-001** A pull request that only changes `memory-bank/` MUST NOT start the
  scheduler verification workflow.
- **FR-002** Every path that can affect the scheduler or one of the updaters MUST
  keep triggering it: the scheduler worker, both updater scripts and their rebase
  test, the Spec Kit customization directory, and the scheduler, Spec Kit updater,
  refresh and dispatch-canary workflows.
- **FR-003** The workflow's jobs, steps, permissions, concurrency, schedule,
  dispatch preflight, canary and deploy behaviour MUST NOT change.
- **FR-004** The narrow filter MUST be enforced by a regression test so a later
  edit cannot silently reintroduce a non-affecting path or drop an affecting one.
  The test MUST assert every retained path that can affect the scheduler or an
  updater, including the `.specify` task records, and MUST fail when the trigger
  block it reads cannot be extracted, so a layout change cannot turn those
  assertions into a vacuous pass.

## Out of Scope

- `.specify/feature.json` remains in the filter. It cannot affect the scheduler or
  the updaters either, but it is the only CI home of the Spec Kit governance gate:
  `freebuff-verify.sh` runs only here and in the scheduled `Update Spec Kit`
  workflow, so removing the pointer would leave ordinary pull requests without
  that gate. That trade-off needs an owner decision.
- Any change to the scheduler's schedule, dispatch token, canary or deploy job.

## Success Criteria

- **SC-001** A memory-bank-only pull request does not create a
  `Verify updater scheduler` check.
- **SC-002** A pull request touching any scheduler or updater path still does.
- **SC-003** `scripts/test-verify-speckit-task.sh` fails if `memory-bank/` returns
  to the filter or if any required scheduler/updater path is dropped.
