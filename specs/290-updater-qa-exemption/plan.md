# Implementation Plan: Narrow Spec Kit exemptions for the two scheduled document updaters

**Branch**: `fix/290-updater-qa-exemption` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Owner-approved feature specification in `spec.md`.

## Summary

Keep the Spec Kit task-artifact gate active for every pull request, but let the two established document updater branches pass the task-artifact check when GitHub identifies the PR author as `github-actions[bot]`, the expected branch is explicitly forwarded, and every changed path remains inside that updater's existing allowlist. Remove the incorrect raw commit author/committer identity test for these two paths only.

## Technical Context

**Language/Version**: Bash 3.2-compatible verifier and regression tests; GitHub Actions YAML comments.

**Dependencies**: Existing Git and Bash only for the focused gate test; no new package or service.

**Target**: The existing always-on `Spec Kit Gate` pull-request workflow.

## Constraints

- Preserve the Dependabot maintenance exemption and its separate author/committer checks.
- Preserve the updater PR author requirement, valid comparison base, non-empty committed change set, explicitly forwarded branch and branch-specific path allowlists.
- Keep the gate on every pull request and keep its regression suite in that same workflow.
- Do not change `.github/workflows/refresh-docs.yml` or `.github/workflows/update-spec-kit.yml`, their schedules, permissions, dispatch controls or review behavior.
- Keep all application, security, scope, protection, dependency and other PR checkers active.
- Do not add dependencies, installs, deployments or application changes.

## Design

1. **Verifier**: Remove raw author/committer identity enforcement only from `trusted_automation_exemption()`. Continue requiring the GitHub-reported PR author, comparison base, non-empty changed-path set, explicitly forwarded updater branch and exact path allowlist.
2. **Regression fixtures**: Match the actual identities used by the two updater implementations: direct docs workflow (Actions bot author and committer) and Spec Kit create-pull-request action (repository-owner author and Actions bot committer). Keep negative tests for human PR author, missing branch, unknown branch, mixed scope, unexpected paths, empty change set and missing base.
3. **Workflow comments**: Correct the explanation of the exemption and full-history checkout. Do not change workflow triggers, permissions, check steps or job conditions.

## QA and Preservation

- The Spec Kit gate remains active for every pull request.
- Only the Spec Kit task-artifact requirement changes for the two fixed updater branches.
- Existing `.docs/**` and `.specify` path allowlists remain unchanged.
- Dependabot's existing provenance checks remain unchanged.
- The two updater workflows, their schedules and permissions remain unchanged.
- No application source, dependency, deployment, secret, database, payment or security configuration changes.

## Project Structure

```text
specs/290-updater-qa-exemption/
├── spec.md
├── plan.md
└── tasks.md
scripts/
├── verify-speckit-task.sh
└── test-verify-speckit-task.sh
.github/workflows/
└── spec-kit-gate.yml
```

## Verification Plan

- Run `bash scripts/test-verify-speckit-task.sh` to exercise the narrow positive and fail-closed negative cases.
- Run `bash freebuff-verify.sh --pre-submit` where the repository checkout and prerequisites are available; its routine mode runs the task-artifact gate and Python QA-checker regression suite without a dependency install, build or browser run.
- GitHub Actions must prove the focused Spec Kit gate and regression suite on this PR's exact head.
- Observe the consolidated PR Verification Report's six categories and all applicable PR checks. No result is pre-filled or assumed.
- No production build or visual change is planned. Any conditional check remains governed by the trusted repository classifier.

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| A human feature PR bypasses Spec Kit | GitHub's PR author must still be the Actions bot, and the updater branch and exact allowed paths must all match. |
| A mixed updater/application change is exempted | Every committed path is checked against one branch-specific allowlist; one unexpected path rejects the exemption. |
| Legitimate Spec Kit updater metadata is rejected | The regression fixture reproduces the observed owner-author / Actions-bot-committer identity. |
| Other maintenance or security checks are skipped | No other workflow, checker or job-level condition is changed. |
| Dependabot behavior changes unintentionally | Leave its existing exemption and regression fixtures unchanged. |
