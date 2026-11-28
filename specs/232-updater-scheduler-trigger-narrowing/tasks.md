# Tasks: Updater Scheduler Verification Trigger Narrowing

**Input**: spec.md and plan.md
**Prerequisites**: plan.md and spec.md

## Phase 1: Evidence

- [x] T001 Read the `pull_request` path filter of `.github/workflows/deploy-updater-scheduler.yml`: 16 entries including `memory-bank/activeContext.md` and `memory-bank/progress.md`.
- [x] T002 Confirmed `AGENTS.md` requires every task to edit both memory-bank files, so the filter matches nearly every pull request; the workflow has 1,032 runs and 85 failures.
- [x] T003 Grepped the scheduler worker, both updater scripts, the refresh script and the three updater/scheduler workflows for `memory-bank`: no reference exists, so no scheduler or updater behaviour can depend on it.
- [x] T004 Established the job's cost: dependency install, the real safe Spec Kit upgrade, `./freebuff-verify.sh` (checker suites, TypeScript, full Vitest, Next.js build), the 495 MiB size gate and a Wrangler dry run, under a 30-minute timeout.
- [x] T005 Found that `freebuff-verify.sh` runs only in this workflow and the scheduled `Update Spec Kit` workflow, which is why `.specify/feature.json` cannot be removed without a separate owner decision.

## Phase 2: Implementation

- [x] T006 Removed the two `memory-bank/` entries from the `pull_request` path filter.
- [x] T007 Kept every path that can affect the scheduler or the updaters: the worker, `update-spec-kit-safely.sh`, `rebase-speckit-customizations.sh`, its test, the Spec Kit customizations, and the scheduler, Spec Kit updater, refresh and dispatch-canary workflows.
- [x] T008 Left the jobs, steps, permissions, concurrency, schedule, dispatch preflight, canary and deploy behaviour untouched.

## Phase 3: Regression test

- [x] T009 Added an `awk`-based extraction of the `pull_request:` block to `scripts/test-verify-speckit-task.sh`, failing if any `memory-bank/` entry returns.
- [x] T010 Required each affecting path in the same assertion, so dropping one also fails.
- [x] T011 Printed `PASS: deploy-updater-scheduler.yml triggers only on scheduler and updater paths`.

## Phase 4: Verification and handoff

- [x] T012 Run `scripts/test-verify-speckit-task.sh` and `SPEC_KIT_BASE_REF=HEAD ./freebuff-verify.sh`.
- [x] T013 Open one regular, non-draft PR and record the scheduler trigger decision for the owner.

## Phase 5: Review repairs

- [x] T014 Fail the assertion when the `pull_request:` block extracts empty, and end the `awk` block at the next two-space key rather than only at `push:`, so a renamed or reordered key cannot make every assertion pass vacuously.
- [x] T015 Assert the three `.specify` task records and `.specify/feature.json` as required paths, so the contract covers every retained entry instead of only the code and workflow paths.
- [x] T016 Confirm the exclusion of `PR_SUMMARY.md` from the required list is deliberate: that entry is nonexistent and is removed by the sibling PR.
