---
description: "Task list for Lucky Meter reviewer guardrails"
---

# Tasks: Lucky Meter Review Guardrails

**Input**: Design documents from `specs/274-lucky-meter-review-guardrails/`

**Prerequisites**: plan.md and spec.md

**Tests**: No application tests are added because this task changes reviewer guidance only. Existing CI workflows and the Spec Kit gate remain authoritative.

## Phase 1: Inspect and specify

- [x] T001 Read the current repository governance, Spec Kit templates, PR submission requirements and applicable QA workflows/checkers.
- [x] T002 Compare the tier-contract statements with `materials.js` and `meter-scene.js`, including shader detail, transmission/clear-coat and reduced-motion-aware sound reactivity.
- [x] T003 Review the Workbench parity guidance and confirm its named production exports, module direction and file patterns against the repository.

## Phase 2: Implement

- [x] T004 Correct `.agents/checks/lucky-meter-tier-contract.md` so each gate is stated separately and the constrained-only shader omissions are named precisely.
- [x] T005 Retain `.agents/checks/workbench-shares-production-values.md` without unrelated edits.
- [x] T006 Add the required feature specification, plan and task record under `specs/274-lucky-meter-review-guardrails/`.
- [x] T007 Prepare the PR description with the exact five-file scope declaration, pre-submission review declaration and honest verification statuses.

## Phase 3: Current-head verification and handoff

- [ ] T008 Run the current-head Spec Kit Gate and review its result.
- [ ] T009 Review Application Verification, PR Scope Verification, Protected File Changes, Verification Integrity, Governance and Workflow Verification, and Dependency Health & Vulnerability Review in the consolidated report for the exact current head.
- [ ] T010 Hand off PR #2130 open and unmerged; report any check that remains pending, failed, unavailable or not run.

## Verification boundary

The Library startup preflight reports Node.js 22.16.0 while the repository requires Node.js 26.x. Under ChatGPT-only Section 6 of `AGENTS.md`, repository scripts, tests, builds and local verification must not be run under Node 22. The local `freebuff-verify.sh --pre-submit` result is therefore blocked in this session; current-head GitHub Actions are the required executable verification source.
