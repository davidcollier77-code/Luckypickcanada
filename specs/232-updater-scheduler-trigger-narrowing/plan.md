# Implementation Plan: Updater Scheduler Verification Trigger Narrowing

**Branch**: `freebuff/aac87650d0ca949b03007e3b-scheduler` | **Date**: 2026-11-28
**Spec**: spec.md

## Summary

Remove the two `memory-bank/` entries from the `pull_request` path filter of
`.github/workflows/deploy-updater-scheduler.yml`, and assert the resulting filter
in `scripts/test-verify-speckit-task.sh` so it stays limited to paths that can
affect the scheduler or the updaters.

## Technical Context

- **Files**: `.github/workflows/deploy-updater-scheduler.yml` (trigger only) and
  `scripts/test-verify-speckit-task.sh` (contract assertion inside the Spec Kit
  test suite that `freebuff-verify.sh` already runs).
- **Testing**: `bash scripts/test-verify-speckit-task.sh`, then
  `./freebuff-verify.sh` for the full local gate.
- **Constraints**: no job, step, permission, concurrency, schedule, dispatch or
  deploy change; the workflow's own file path stays in the filter so a change to
  it is still verified.

## Design

The filter keeps the scheduler worker, `update-spec-kit-safely.sh`,
`rebase-speckit-customizations.sh`, its test, `.github/spec-kit/customizations/**`,
the three updater/scheduler workflows, `.github/workflows/verify-updater-dispatch-token.yml`,
and `.specify/feature.json`. Dropping `memory-bank/` matches the evidence that no
scheduler or updater code reads it.

The regression assertion extracts the `pull_request:` block with `awk` up to the
next two-space key, fails when that extraction is empty so the assertions cannot
pass vacuously, fails if any `memory-bank/` entry returns, and requires each
affecting path named above — including the three `.specify` task records and
`.specify/feature.json`.
It lives in `scripts/test-verify-speckit-task.sh` because that suite already
asserts the scheduler workflow's governance wiring and runs locally and in
`freebuff-verify.sh`.

## Verification

1. `bash scripts/test-verify-speckit-task.sh` — the new assertions pass.
2. `SPEC_KIT_BASE_REF=HEAD ./freebuff-verify.sh` — frozen install, Spec Kit gate,
   Python suites, TypeScript, full Vitest, documentation updater suite, build and
   the 495 MiB cap.
3. After the PR opens: confirm the workflow is absent for this pull request, since
   the change touches no scheduler or updater path.

## Rollout and Rollback

The filter is declarative; reverting the two removed lines restores the previous
behaviour. The assertion is a test, so reverting the workflow alone fails the
suite rather than silently regressing.
