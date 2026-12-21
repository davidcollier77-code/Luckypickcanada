# Tasks: Memory Bank health and context consolidation

**Input**: `specs/329-memory-bank-health/spec.md`, `plan.md`

## Phase 1 — Audit and guardrails

- [x] T001 Read the complete Library startup instructions and execute the exact Library startup script.
- [x] T002 Read the current `AGENTS.md`, `.docs/manifest.json`, relevant reference material, Spec Kit templates/constitution and `PR_SUBMISSION.md`.
- [x] T003 Read and health-check all four Memory Bank files; verify current `main`, recent PRs and merged state from GitHub.
- [x] T004 Measure the current Memory Bank and Spec Kit evidence collection; inspect exact binary duplicate groups and references.

## Phase 2 — Memory Bank consolidation

- [x] T005 Rewrite `memory-bank/activeContext.md` as a dated, main-SHA-anchored snapshot without stale PR or branch state.
- [x] T006 Consolidate `memory-bank/techContext.md` into verified architecture, current source entry points and durable QA context.
- [x] T007 Consolidate `memory-bank/progress.md` into grouped, durable milestones with Spec Kit pointers.
- [x] T008 Preserve `memory-bank/projectBrief.md` unchanged because its scope and role are already healthy.

## Phase 3 — Spec Kit record

- [x] T009 Create the Spec 329 specification, plan, tasks, checklist and evidence measurement.
- [x] T010 Update `.specify/feature.json` to reference the Spec 329 feature directory.
- [x] T011 Verify every new source path and referenced feature directory exists in the live repository tree.

## Phase 4 — Review and handoff

- [x] T012 Review the complete proposed content for stale PR status, duplicated transcripts, unnecessary complexity and loss of durable context.
- [x] T013 Record the startup/runtime limitation and distinguish local checks from GitHub PR checks.
- [ ] T014 Run `./freebuff-verify.sh --pre-submit` and local Spec Kit regression tests when a compatible Node.js 26 / pnpm 10.30.3 repository environment is available. **Blocked in this session**: the required Library startup reported Node.js 22.16.0 and pnpm unavailable; no project script or runtime setup was run under that environment.
- [ ] T015 Inspect all six published PR verification categories and advisory reviewer findings for the final current PR head; report remaining failures or approvals without merging.
