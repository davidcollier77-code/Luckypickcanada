# Tasks: Accurate PR Governance Declaration Parsing

**Input**: Design documents from specs/241-pr-governance-label-parser/

**Prerequisites**: spec.md and plan.md.

**Tests**: Required. The regression suite must cover the Purpose-section lookalike, the multiline Library table, valid label forms, and unchanged missing/placeholder rejection.

## Phase 1 — Confirmed failure and requirements

- [x] T001 Read AGENTS.md, PR_SUBMISSION.md, the four Memory Bank files, .docs/manifest.json, the PR template, Spec Kit templates/constitution, and the applicable report and QA workflows.
- [x] T002 Inspect failed run 46293641543 / job 141479225053 and live PR #2075 at HEAD 482a5c2bf5b811fc2be46436690fea3448356c08; verify the actual declarations are present and the parser misreads them.
- [x] T003 Define exact-label and multiline-block parsing without changing governance requirements or report semantics.

## Phase 2 — Implementation

- [x] T004 Replace the permissive matcher in .github/scripts/pr_verification_report.py with exact label recognition, preserving supported Markdown formats and normal list/blockquote prefixes.
- [x] T005 Read the following Markdown value block when a label has no inline value; stop at the next governance label or section boundary.
- [x] T006 Add report-level regressions in .github/scripts/test_pr_verification_report.py using the PR #2075-shaped body. Assert the real task-group paths and multiline Library table are reported, and the Purpose lookalike is ignored.
- [x] T007 Retain existing tests proving missing/empty and placeholder-only declarations still fail, and that all seven report categories and statuses stay unchanged.

## Phase 3 — Verification and handoff

- [ ] T008 Run the full Python checker unit suite and py_compile in Application Verification; record the actual CI result.
- [x] T009 Review the complete five-file diff: only the parser, its tests and the three Spec Kit artifacts changed. No workflow, application, dependency, deployment, visual or existing PR-description change; declarations remain submitter-reported.
- [ ] T010 Open one regular, non-draft PR against main, leave it open and unmerged, and hand off the refreshed report and owner governance approval command. Do not post the command on the owner's behalf.
