# Tasks: Trusted documentation updater governance exemption

**Input**: Design documents from `specs/303-docs-updater-governance-skip/`

**Prerequisites**: spec.md and plan.md.

**Tests**: Required. Unit tests must prove the trusted updater boundaries and fail-closed conditions; report tests must prove the six-category Governance result.

## Phase 1: Confirmed failure and requirements

- [x] T001 Read the current governance, submission, Spec Kit templates, Memory Bank and manifest instructions.
- [x] T002 Inspect the live report workflow, Spec Kit Gate, Governance report implementation, shared skip helper and regression tests.
- [x] T003 Compare the current report behavior with the existing scheduled updater branch and path allowlists; isolate the missing trusted updater authority.

## Phase 2: Implementation

- [x] T004 Add a distinct scheduled-documentation-updater authority and strict PR/branch/file-scope verifier to `.github/scripts/qa_skip.py`.
- [x] T005 Add unit coverage for both accepted updater scopes and fail-closed cases to `.github/scripts/test_qa_skip.py`.
- [x] T006 Apply the verified authority to Governance only when normal declarations are missing, without changing Dependabot behavior, in `.github/scripts/pr_verification_report.py`.
- [x] T007 Add report-level positive and negative regressions to `.github/scripts/test_pr_verification_report.py`.

## Phase 3: Review and verification

- [x] T008 Review the complete seven-file diff and verify the new skip is narrower than, and consistent with, the established Spec Kit updater allowlists.
- [ ] T009 Run the Python QA-checker suite, including the two modified test modules, in an authorized GitHub Actions environment. Local execution was not authorized by the startup preflight.
- [ ] T010 Confirm Application Verification, Spec Kit Task Artifacts, PR Scope Verification, Protected File Changes, Verification Integrity, and the consolidated report on this PR's exact current HEAD SHA.
- [ ] T011 Hand off one regular, non-draft PR against main, open and unmerged; do not post an owner approval command or merge it.

## Acceptance

- The report labels a verified scheduled updater's Governance reporting as `SKIPPED — NOT APPLICABLE`.
- Any human-authored, forked, misrouted, incomplete or mixed-scope PR continues to fail normal Governance checks.
- The existing Dependabot maintenance exemption and all other checker categories remain unchanged.