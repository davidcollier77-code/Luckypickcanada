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

- [x] T006 Add `.github/workflows/spec-kit-gate.yml`: `pull_request` to `main`, no path filter, read-only contents, five-minute timeout, full-history blob-filtered checkout, and steps that run the existing gate and its regression suite.
- [x] T007 Forward `SPEC_KIT_PR_AUTHOR` from `github.event.pull_request.user.login` and `SPEC_KIT_PR_BRANCH` from `github.head_ref`.
- [x] T008 Exempt trusted `github-actions[bot]` automation inside the gate — author, branch (which selects the path scope), non-empty committed change set, and bot/web-flow provenance on every commit — so the check always runs and reports the verified exemption instead of being skipped.
- [x] T009 Remove `.specify/feature.json` from the Updater Scheduler pull-request path filter.

## Phase 3: Contract coverage

- [x] T010 Assert in `scripts/test-verify-speckit-task.sh` that the new workflow exists, has a `pull_request` block, carries no `paths` or `paths-ignore`, runs the gate and the suite, forwards the author and branch, carries no job-level actor skip, and keeps the full-history blob-filtered checkout; cover the exemption with accepted and rejected fixtures.
- [x] T011 Assert that `.specify/feature.json` is no longer in the scheduler trigger, and drop it from the required-path list.
- [x] T012 Keep the existing guarantee that the scheduler job still forwards the GitHub-reported author for its own copy of the gate.

## Phase 4: Verification and handoff

- [x] T013 Run `bash scripts/verify-speckit-task.sh`, `bash scripts/test-verify-speckit-task.sh` and `SPEC_KIT_BASE_REF=HEAD ./freebuff-verify.sh`; each of the two new contract guards was also proven to fail when its wiring was temporarily undone.
- [x] T014 Open one regular, non-draft pull request stacked on #2068 and record the branch-protection step for the owner.

## Phase 5: Review revision

- [x] T015 Move the `github-actions[bot]` exemption out of the workflow's job-level `if:` and into `scripts/verify-speckit-task.sh`, with per-branch path scopes verified from the automation workflows' recent committed changes, and remove the job-level skip.
- [x] T016 Run `bash scripts/test-verify-speckit-task.sh` in the always-on workflow as a separate step, and add `filter: blob:none` while keeping `fetch-depth: 0`.
- [x] T017 Verify: shell syntax of both scripts, the suite (47 PASS), both new structural guards proven to fail when broken, the Dependabot exemption under a `blob:none` partial clone, the gate against the pull request's base, and the workflow YAML.
- [x] T018 (review fix, 2026-11-29) Require the branch to come from `SPEC_KIT_PR_BRANCH` alone, fail closed with a dedicated blocker when it is absent, clear `GITHUB_HEAD_REF` in the regression harness, and add the `automation-ambient-head-ref` fixture proving that an ambient head ref cannot grant the exemption.
