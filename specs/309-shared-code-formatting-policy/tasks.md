# Tasks: Shared Code Formatting Workflow

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: spec.md and plan.md.

## Phase 1 — Specify, inspect and plan

- [x] T001 Read the complete Library startup instructions, run the exact Library startup script, and inspect the live AGENTS.md, manifest, Spec Kit templates, Memory Bank, Prettier configuration, governance test and applicable QA/approval workflows.
- [x] T002 Specify the shared, path-scoped Prettier workflow and its exclusions, runtime fallback and acceptance criteria in [spec.md](spec.md).
- [x] T003 Document the placement, exact scope, governance requirements, regression test and verification boundary in [plan.md](plan.md).
- [x] T004 Define the implementation, regression coverage, Memory Bank update and submission tasks in this file.

## Phase 2 — Implement

- [x] T005 Add one concise Code formatting subsection to the shared 🟢 requirements in `AGENTS.md`; do not duplicate it in agent-only sections.
- [x] T006 Extend `__tests__/agent-governance-single-source.test.js` to assert shared-section placement, explicit Prettier write/check commands, exclusions and runtime/tooling safeguards; update the compact AGENTS.md line budget to the measured 213 lines.
- [x] T007 Update `.specify/feature.json` to point to Spec 309. Refresh the active task in `memory-bank/activeContext.md`, record the durable policy milestone in `memory-bank/progress.md`, and leave `projectBrief.md` and `techContext.md` unchanged after health review.
- [x] T008 Review the complete changed-file set against the dedicated AGENTS.md governance classifier, the exact QA-scope paths and the two independent owner-approval requirements.

## Phase 3 — Verify and submit

- [ ] T009 Run the governance regression and required local verification in an authorized Node.js 26.x environment, or rely on the corresponding GitHub Actions evidence. ChatGPT must not run project commands under an unsupported runtime.
- [x] T010 Prepare and submit one complete, regular, non-draft governance PR with exact changed paths, the code-quality declaration, governance reasons and protected-file Human Authorization declaration.
- [ ] T011 Inspect the consolidated six-category PR report for the live HEAD, provide the exact pending `/approve-governance` and `/approve-protected-files` commands to the owner, and leave the PR open and unmerged.

## Verification Boundary

The prescribed ChatGPT startup preflight completed. It reports Node.js 22.16.0 and no pnpm, while the repository requires Node.js 26.x for project execution. No Prettier command, repository script, test, dependency operation or build was run locally. PR-triggered GitHub Actions results remain pending until observed on the submitted PR head.
