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

1. Checkout the pull-request head with `fetch-depth: 0`, so the gate can compute
   `git diff <base>...HEAD` and read commit identities without a second fetch.
2. Run `bash scripts/verify-speckit-task.sh` with `SPEC_KIT_PR_AUTHOR` set from
   `github.event.pull_request.user.login` — the same trusted input the scheduler
   job forwards for the Dependabot exemption.

The job is skipped for `github-actions[bot]`, the author of the three repository
automation pull requests, which carry no feature-development artifacts. This is
the existing `actor-inapplicable` idea rather than a new approval model, and it
cannot be claimed by an ordinary contributor.

### Why the scheduler trigger can drop `.specify/feature.json`

The gate reads changed `spec/plan/tasks.md` files only. The pointer is task state
that `check_qa_pr_scope.py` explicitly excludes from governance, and no scheduler
or updater code reads it. Keeping it in that filter made the 30-minute job run on
pull requests the gate does not need — and, for a pointer-only change, made the
gate fail for lack of artifacts, which is the opposite of protection.

## Verification

1. `bash scripts/test-verify-speckit-task.sh` — the new workflow-contract
   assertions pass, and the suite fails if the workflow gains a path filter, loses
   its gate step, stops forwarding the author or stops skipping automation.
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
