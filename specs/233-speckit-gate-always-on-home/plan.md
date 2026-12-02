# Implementation Plan: An always-on home for the Spec Kit gate

**Branch**: `freebuff/aac87650d0ca949b03007e3b-speckit-gate` | **Date**: 2026-11-28
**Spec**: spec.md
**Stacked on**: PR #2068 (`freebuff/aac87650d0ca949b03007e3b-scheduler`)

## Summary

Add a small `pull_request` workflow that runs `scripts/verify-speckit-task.sh`
directly, and remove `.specify/feature.json` from the Updater Scheduler
pull-request path filter now that the gate has a home that does not depend on it.

## Design

### Why a new workflow rather than an existing one

- `pr-scope-verification.yml` is the natural governance home, but it is a
  `pull_request_target` workflow that deliberately never checks out or executes
  pull-request code. Running a repository script from the pull request head there
  would break that guarantee, and reading the gate's inputs from the API instead
  of `git` would mean rewriting the gate.
- `verification-integrity.yml` is also `pull_request_target` and is an auditor of
  other checks, not a place to add one.
- The remaining always-on workflows are the build and visual jobs, which install
  dependencies. The gate needs none: it is `git diff` plus three file checks.

A five-minute, install-free workflow is therefore both the smallest addition and
the only one that keeps the gate's trusted-execution model intact.

### What the workflow does

`pull_request` → `branches: [main]`, no `paths` or `paths-ignore`, read-only
`contents`, concurrency per pull request, `timeout-minutes: 5`:

1. Checkout the pull-request head with `fetch-depth: 0` and `filter: blob:none`,
   so the gate can compute `git diff <base>...HEAD` and read commit identities
   without a second fetch, while the clone skips file blobs that neither check
   reads. Full depth is required: a shallow clone truncates the ancestry the
   base-to-head enumeration and the provenance check depend on.
2. Run `bash scripts/verify-speckit-task.sh` with `SPEC_KIT_PR_AUTHOR` set from
   `github.event.pull_request.user.login` and `SPEC_KIT_PR_BRANCH` from
   `github.head_ref` — the same trusted author input the scheduler job forwards
   for the Dependabot exemption.
3. Run `bash scripts/test-verify-speckit-task.sh`, the gate's regression suite.
   The scheduler job that used to be its only caller is path-filtered and does
   not cover `scripts/`, so this step is the suite's only pull request home.

The repository's automation pull requests are exempted inside the gate instead of
at the job level. A job-level `if:` reports the check as skipped, which most
required-check configurations treat as satisfied, so it would hand the gate to
anything able to commit under that login and leave no trace in the pull request.
The exemption instead needs the forwarded author (`github-actions[bot]`) and
branch (`auto/docs-refresh`, `chore/devskim-report-update-*`,
`update/spec-kit`), a non-empty committed change set whose every path is inside
that branch's verified scope — `.docs/` snapshots, `devskim-alerts.md`, or the
Spec Kit updater's integration manifests — and the GitHub Actions bot author plus
GitHub web-flow committer on every commit in the change set.

### Why the scheduler trigger can drop `.specify/feature.json`

The gate reads changed `spec/plan/tasks.md` files only. The pointer is task state
that `check_qa_pr_scope.py` explicitly excludes from governance, and no scheduler
or updater code reads it. Keeping it in that filter made the 30-minute job run on
pull requests the gate does not need — and, for a pointer-only change, made the
gate fail for lack of artifacts, which is the opposite of protection.

## Verification

1. `bash scripts/test-verify-speckit-task.sh` — the new workflow-contract
   assertions pass, and the suite fails if the workflow gains a path filter, loses
   its gate or suite step, stops forwarding the author or branch, restores a
   job-level actor skip, or drops the full-history or blob-filtered checkout. The
   automation exemption itself is covered by accepted and rejected fixtures.
2. `bash scripts/verify-speckit-task.sh` on this branch — resolves Spec 233 and
   verifies all three artifacts.
3. `SPEC_KIT_BASE_REF=HEAD ./freebuff-verify.sh` — full local gate and build size.
4. After the pull request opens: the new `Spec Kit Task Artifacts` check appears,
   and the `Verify updater scheduler` job does not.

## Rollout and Rollback

The check is additive: nothing else depends on it, and the scheduler job still runs
its own copy of the gate. Reverting the two workflow edits and the contract
assertions restores the previous behaviour exactly; the gate script itself is
untouched, so no verification logic changes either way.

## Review revision — branch evidence must be forwarded, not ambient (2026-11-29)

- The review of #2069 showed `trusted_automation_exemption` resolving the branch as
  `local branch="${SPEC_KIT_PR_BRANCH:-${GITHUB_HEAD_REF:-}}"`, while the author check reads only
  `${SPEC_KIT_PR_AUTHOR:-}`. FR-004 asks for the *forwarded* author and branch, so the silent fallback
  was a contract deviation, and it was also a real fail-open surface: a runner exports `GITHUB_HEAD_REF`
  on every `pull_request` run, and `run_verify` cleared `SPEC_KIT_PR_BRANCH` but not `GITHUB_HEAD_REF`,
  so a fixture that omits branch evidence could inherit the ambient value and grant the exemption that
  the suite requires to fail whenever it runs from an automation-shaped branch.
- Repair: the gate reads `SPEC_KIT_PR_BRANCH` only and fails closed with
  "the head branch was not forwarded through SPEC_KIT_PR_BRANCH" when it is absent; the harness clears
  `GITHUB_HEAD_REF` beside the other trusted values; a new `automation-ambient-head-ref` fixture proves
  an ambient `GITHUB_HEAD_REF` cannot satisfy the requirement.
- Unchanged: the five agreement signals, the per-branch path scopes, the bot author plus web-flow
  committer provenance checks and the Dependabot exemption.
