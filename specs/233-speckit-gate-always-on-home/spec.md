# Feature Specification: An always-on home for the Spec Kit gate

**Feature Branch**: `freebuff/aac87650d0ca949b03007e3b-speckit-gate`
**Created**: 2026-11-28
**Status**: Implemented — local gate passing; the new workflow is pending its first run
**Input**: Owner request to work out how the Spec Kit governance gate could get an always-on home so `.specify/feature.json` can leave the Updater Scheduler pull-request trigger.

## Problem Statement

`scripts/verify-speckit-task.sh` is the gate that requires one feature directory's
`spec.md`, `plan.md` and `tasks.md` to be changed, present and non-empty for a
repository-changing pull request. It was invoked only from `freebuff-verify.sh`,
and that script ran only in two places: the `Verify updater scheduler` job of
`deploy-updater-scheduler.yml` and the scheduled `Update Spec Kit` workflow.

So a pull request was gated only when it matched the scheduler workflow's
`pull_request` path filter. That filter carried `.specify/feature.json`, which
looked like the reason task pull requests were gated at all. It is not: the gate
resolves the task from the changed `spec/plan/tasks.md` artifacts and never reads
the pointer, and `check_qa_pr_scope.py` treats `.specify/feature.json` as task
state rather than governance. The entry was a proxy for "this is a task pull
request", and a poor one — it is why every task pull request paid for a
30-minute scheduler verification job regardless of what it touched, and why
removing it without a replacement would leave the gate with no always-on home.

## Requirements

- **FR-001** The Spec Kit task-artifact gate MUST run on every pull request that
  targets `main`, in a workflow with no path filter and no dependency install,
  TypeScript or production build; the workflow also runs the gate's own
  regression suite.
- **FR-002** The gate's behaviour MUST NOT change: same script, same fail-closed
  rules, same single-feature-directory rule, same partial-artifact rejection,
  same non-empty requirement.
- **FR-003** `.specify/feature.json` MUST leave the Updater Scheduler
  pull-request trigger, because no scheduler or updater path depends on it and
  the gate does not read it.
- **FR-004** The repository's own automation pull requests MUST neither be
  blocked by the new workflow nor bypass it: those authored by
  `github-actions[bot]` (scheduled documentation refresh, DevSkim ledger update,
  Spec Kit updater) are exempted inside the gate, which always runs and reports
  the verified exemption instead of being skipped. The exemption requires the
  author and branch the workflow forwards as `SPEC_KIT_PR_AUTHOR` and
  `SPEC_KIT_PR_BRANCH`; neither may be satisfied by an ambient variable (a
  runner exports `GITHUB_HEAD_REF` on every pull-request run), the exemption
  fails closed when either forwarded value is absent, and it also requires a
  non-empty committed change set whose every path
  belongs to that branch's verified scope, and the GitHub Actions bot author plus
  GitHub web-flow committer on every commit. Dependabot pull requests keep the
  gate's existing proven maintenance exemption.
- **FR-005** The wiring and the exemption MUST be enforced by the existing Spec Kit
  contract suite, run inside the new workflow, so a later edit cannot re-add a
  path filter, drop the gate or suite step, stop forwarding the author or branch,
  restore a job-level actor skip, drop the full-history or blob-filtered checkout,
  or put `.specify/feature.json` back in the scheduler trigger.

## Out of Scope

- Making the new check required in branch protection. That is a repository
  setting only the owner can change; this change makes the check always run and
  reports the exact name to require.
- Adding the new check to `REQUIRED_CHECKS` in
  `.github/scripts/verify_pr_verification_status.py`. Doing so would make every
  already-open pull request fail Verification Integrity for a check its head
  cannot contain.
- Removing `./freebuff-verify.sh` from the scheduler job. The full local gate
  still runs there for changes that can affect the scheduler, and this change
  only gives the Spec Kit step an always-on home.

## Success Criteria

- **SC-001** A task pull request that touches no scheduler or updater path still
  gets the Spec Kit gate, in about ten seconds and without a 30-minute job.
- **SC-002** A memory-bank-only, Spec-Kit-only or `.specify/feature.json`-only
  change no longer starts the scheduler verification job.
- **SC-003** The scheduled documentation refresh, the DevSkim ledger update, the
  Spec Kit updater and Dependabot pull requests are all unaffected.
- **SC-004** The contract suite fails if any of that wiring is undone.
