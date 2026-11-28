# Tasks: An always-on home for the Spec Kit gate

**Input**: spec.md and plan.md
**Prerequisites**: plan.md and spec.md

## Phase 1: Evidence

- [x] T001 Traced every invocation of the gate: `freebuff-verify.sh` calls `scripts/verify-speckit-task.sh`, and `freebuff-verify.sh` runs only in the `Verify updater scheduler` job and the scheduled `Update Spec Kit` workflow.
- [x] T002 Read the gate: it resolves the task from changed `spec/plan/tasks.md`, rejects more than one feature directory, requires all three artifacts to be changed and non-empty, and never reads `.specify/feature.json`.
- [x] T003 Confirmed `check_qa_pr_scope.py` treats `.specify/feature.json` as task state, not governance.
- [x] T004 Rejected `pr-scope-verification.yml` and `verification-integrity.yml` as homes: both are `pull_request_target` and never check out or execute pull-request code.
- [x] T005 Established that the repository's automation pull requests are authored by `github-actions[bot]` (docs refresh, DevSkim ledger, Spec Kit updater) and that Dependabot has an existing proven exemption driven by the forwarded author.

## Phase 2: Implementation

- [x] T006 Add `.github/workflows/spec-kit-gate.yml`: `pull_request` to `main`, no path filter, read-only contents, five-minute timeout, full-history checkout, and one step that runs the existing gate.
- [x] T007 Forward `SPEC_KIT_PR_AUTHOR` from `github.event.pull_request.user.login`, matching the scheduler job.
- [x] T008 Skip `github-actions[bot]` pull requests at the job level.
- [x] T009 Remove `.specify/feature.json` from the Updater Scheduler pull-request path filter.

## Phase 3: Contract coverage

- [x] T010 Assert in `scripts/test-verify-speckit-task.sh` that the new workflow exists, has a `pull_request` block, carries no `paths` or `paths-ignore`, runs the gate, forwards the author and skips automation.
- [x] T011 Assert that `.specify/feature.json` is no longer in the scheduler trigger, and drop it from the required-path list.
- [x] T012 Keep the existing guarantee that the scheduler job still forwards the GitHub-reported author for its own copy of the gate.

## Phase 4: Verification and handoff

- [x] T013 Run `bash scripts/verify-speckit-task.sh`, `bash scripts/test-verify-speckit-task.sh` and `SPEC_KIT_BASE_REF=HEAD ./freebuff-verify.sh`; each of the two new contract guards was also proven to fail when its wiring was temporarily undone.
- [x] T014 Open one regular, non-draft pull request stacked on #2068 and record the branch-protection step for the owner.
