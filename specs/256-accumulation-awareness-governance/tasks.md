# Tasks: Shared Accumulation Awareness

**Input**: Design documents from `/specs/256-accumulation-awareness-governance/`

**Prerequisites**: plan.md, spec.md

## Phase 1: Governance text

- [x] T001 Add `### Accumulation awareness and collection maintenance` to `AGENTS.md`, inside `## 🟢 SHARED REPOSITORY REQUIREMENTS` and after the Memory Bank maintenance section.
- [x] T002 Label it `[BOTH — CHATGPT AND FREEBUFF]` and cover measurement, early action, deliberate preservation, temporary captures, permanent-evidence justification, reporting, separate authorization and history-vs-tree size.
- [x] T003 Keep the text consistent with the existing "no arbitrary byte or line limits" rule by refusing arbitrary caps explicitly.

## Phase 2: Anchoring

- [x] T004 Assert in `__tests__/agent-governance-single-source.test.js` that the section lies between the 🟢 and 🔵 headings and carries the `[BOTH — CHATGPT AND FREEBUFF]` label.
- [x] T005 Assert the section's clauses: measurement from the repository, no arbitrary cap, temporary captures ignored or CI-only, overwrite-on-repeat, approved baselines preserved, separate authorization, no separate task.
- [x] T006 Raise the compact-document budget from 200 to 215 lines with the reason recorded in the test.

## Phase 3: Verification

- [x] T007 Run the governance test and the full unit suite.
- [x] T008 Run `.github/scripts/agents_md_protection.py` against this change set and confirm `dedicated`.
- [ ] T009 PR-triggered checks (Protected File Authorization, consolidated report) — PENDING, run after PR creation.
