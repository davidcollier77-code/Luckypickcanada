---
description: "Tasks for aligning trusted Spec Kit updater allowlists with installed managed outputs"
---

# Tasks: Spec Kit updater managed-output scope

**Input**: Design documents from `/specs/307-spec-kit-managed-output-scope/`

**Prerequisites**: `spec.md` and `plan.md`.

**Tests**: Required. The shell gate, Python updater verifier and consolidated report must all cover the observed managed runtime-script path and retain negative fail-closed cases.

## Phase 1: Specify and inspect

- [x] T001 Read the current repository governance, PR submission requirements, Spec Kit templates/constitution, manifest and four Memory Bank files.
- [x] T002 Inspect PR #2185's actual changed paths, approval record, failing Actions log, installed Spec Kit integration manifest and the two trusted-updater verifiers.
- [x] T003 Inspect the shell, Python helper and report-level regression suites; confirm the missing managed-output path family.

## Phase 2: Implement the narrow managed-output contract

- [x] T004 Extend the `update/spec-kit` path matcher in `scripts/verify-speckit-task.sh` with the exact paths from the installed Spec Kit manifest plus the exact state/manifest files; reject all unlisted paths and retain the original trust conditions.
- [x] T005 Update `scripts/test-verify-speckit-task.sh` with positive coverage for every exact installed path and negative cases for nested outputs, a force-added feature pointer, and direct unlisted scripts/templates/manifests.
- [x] T006 Align `_is_spec_kit_updater_path` in `.github/scripts/qa_skip.py` with the same explicit exact-path set without changing documentation-refresh or Dependabot authorities.
- [x] T007 Update `.github/scripts/test_qa_skip.py` to exercise every exact accepted path and reject unlisted direct scripts, templates and manifests as well as existing nested cases.
- [x] T008 Extend `.github/scripts/test_pr_verification_report.py` so verified Spec Kit maintenance containing `.specify/scripts/bash/common.sh` receives only the existing Governance not-applicable skip.
- [x] T009 Update the relevant Memory Bank current context, technical context and durable progress record; preserve unrelated history.

## Phase 3: Review and verification

- [x] T010 Review the full diff and confirm shell/Python path families match; arbitrary `.specify/` paths and all original identity checks remain rejected when appropriate.
- [ ] T011 Run the shell gate regression, Python QA checker regressions and `./freebuff-verify.sh --pre-submit` in an authorized Node.js 26 repository environment. Local execution is blocked by the startup preflight's runtime boundary; GitHub Actions must execute the tests.
- [ ] T012 Confirm Application Verification, Spec Kit Task Artifacts and its regression suite, PR Scope Verification, Protected File Changes, Verification Integrity and the six-category report on the exact PR head. Record build/browser applicability from trusted classifiers rather than assumptions.
- [ ] T013 Leave the dedicated repair PR open, regular, non-draft and unmerged for owner review. The scheduled updater PR #2185 remains dependent on this fix being merged; re-evaluate its current-head checks after the owner merges this repair.

## Acceptance

- The observed `.specify/scripts/bash/common.sh` change is accepted by the shell and Python trusted-updater verifiers when all trust evidence is valid.
- Both verifiers share the same exact managed-output path families.
- Negative regressions retain fail-closed behavior for unrelated, nested, malformed, mixed-scope and untrusted updater changes.
- The existing updater workflow and the six-category report contract remain unchanged.
