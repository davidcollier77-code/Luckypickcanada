# Implementation Plan: Trusted documentation updater governance exemption

**Branch**: `fix/docs-updater-governance-skip` | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/303-docs-updater-governance-skip/spec.md`

## Summary

The Spec Kit Gate already permits two narrow, trusted documentation-maintenance branch scopes to omit feature-development artifacts. The consolidated report's Governance category applies only the Dependabot exception, so a scheduled updater PR can pass the Spec Kit Gate while the consolidated report fails on non-applicable feature and submitter declarations. Add a shared fail-closed verifier to `.github/scripts/qa_skip.py`, apply its explicit authorized skip in `.github/scripts/pr_verification_report.py`, and cover positive and negative cases in the existing Python checker regression tests.

## Technical Context

**Language/Version**: Python 3, compatible with the repository's CI Python runtime.

**Primary Dependencies**: Python standard library only; reuse the existing `qa_skip` module.

**Storage**: N/A.

**Testing**: `.github/scripts/test_qa_skip.py` and `.github/scripts/test_pr_verification_report.py`, followed by the repository's Application Verification / Python QA-checker suite.

**Target Platform**: GitHub Actions report workflow on Ubuntu.

**Project Type**: Python QA-checker utilities and regression tests.

**Performance Goals**: Negligible; validation is a bounded pass over the PR's changed-file list.

**Constraints**:
- Match the exact author, branch and path allowlists already established in `scripts/verify-speckit-task.sh`.
- Require same-repository head/base with distinct commit SHAs, a non-empty complete file list, unique safe paths and exact `changed_files` count; validate both filenames for rename/copy records.
- Keep Dependabot validation unchanged.
- Do not skip any of the other five report categories or weaken protected-file and scope approvals.
- No new dependency, workflow, application or deployment change.
- Local project scripts and tests are not run in an environment that does not meet the prescribed startup preflight; GitHub CI remains the required executable verification for this change.

**Scale/Scope**: Two shared Python checker modules and their two existing regression files, plus this feature's three Spec Kit artifacts.

## Constitution Check

- Single source of truth: PASS — the helper mirrors the existing trusted updater allowlists in the Spec Kit Gate; no second branch/path policy is invented.
- Verify before acting: PASS — current `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the live report/scope/Spec Kit workflows, checker code and regression tests were inspected.
- Protect core systems: PASS — no payment, authentication, database, production application or deployment code changes.
- Resource conservation: PASS — Python standard library only; no install or paid service.
- QA integrity: PASS — only a verified non-applicable Governance category is skipped; the skip is explicit and the other gates remain active.

## Project Structure

### Documentation (this feature)

```text
specs/303-docs-updater-governance-skip/
├── spec.md
├── plan.md
└── tasks.md
```

### Source and tests

```text
.github/scripts/
├── qa_skip.py
├── test_qa_skip.py
├── pr_verification_report.py
└── test_pr_verification_report.py
```

**Structure Decision**: Extend the existing shared skip contract and current Governance report category; keep regression tests beside their existing modules. Do not add a new helper file or workflow.

## Phase 0 — Research

1. Confirmed the startup preflight and repository's ChatGPT operating boundary. Repository project scripts/tests are not run locally in the current environment.
2. Read the full current `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, four Memory Bank files and Spec Kit templates/constitution.
3. Inspected `.github/workflows/spec-kit-gate.yml`, `.github/workflows/pr-verification-report.yml`, `.github/workflows/pr-scope-verification.yml`, `.github/workflows/verification-integrity.yml`, `.github/scripts/qa_skip.py`, `pr_verification_report.py` and their tests.
4. Verified that `scripts/verify-speckit-task.sh` uses two trusted GitHub Actions updater scopes: `auto/docs-refresh` restricted to `.docs/**`, and `update/spec-kit` restricted to a short, exact `.specify/` manifest allowlist. The report's `governance_category` currently verifies Dependabot only.

## Phase 1 — Design

1. Add a dedicated authority to `qa_skip.py`; do not reuse or weaken the Dependabot authority.
2. Validate the PR actor as `github-actions[bot]` with bot type, same-repository head/base with distinct SHAs, exact established branch scope, a non-empty complete changed-file list, unique safe paths and the branch-specific allowlist. For rename/copy records, validate both the new path and `previous_filename`.
3. In Governance, when declarations are missing, first retain the existing Dependabot behavior; otherwise apply the new updater skip only when the shared verifier proves the precise maintenance scope.
4. When the verified updater skip applies, clear non-applicable artifact/reporting attention entries so they cannot turn the authorized skip into a warning; preserve the normal failure and warning logic for every other PR and all other report categories.
5. Add unit regressions for each accepted updater scope and each fail-closed boundary, then report-level tests proving the Governance skip appears only for verified scheduled updater evidence.

## Phase 2 — Implementation

Changes are limited to `.github/scripts/qa_skip.py`, `.github/scripts/pr_verification_report.py` and their existing regression modules. The exact authorized skip record is surfaced in the Governance category's `skipped` field and report details; the report must not claim that Spec Kit artifacts or human declarations were completed.

## Complexity Tracking

No constitution violations. No new abstraction beyond the existing shared skip helper and no new dependency or workflow.