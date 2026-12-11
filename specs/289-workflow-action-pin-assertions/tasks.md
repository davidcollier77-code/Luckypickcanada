---
description: "Tasks for synchronizing verified workflow action pin expectations"
---

# Tasks: Workflow action pin assertion refresh

**Input**: Design documents from `/specs/289-workflow-action-pin-assertions/`

**Prerequisites**: spec.md and plan.md.

**Organization**: One focused regression-test repair grouped under a single user story.

## Phase 1: Specify and inspect

- [X] T001 Inspect #2153's failing Application Verification and updater-scheduler logs, current main workflow pins, #2153's target pins, the existing test and applicable governance / QA requirements.
- [X] T002 Verify checkout v7.0.1, setup-node v7.1.0 / v7.2.0 and setup-uv v10.4.0 / v10.4.2 against their official upstream GitHub tag refs.

## Phase 2: User Story 1 — Guard both verified branch states (Priority: P1)

**Goal**: The regression test recognizes the default branch's current pins and #2153's in-flight upgrade while rejecting unverified or mixed references.

**Independent Test**: Run the focused test on Node.js 26.x against both the default branch and the #2153 head.

- [X] T003 Replace the single-value setup-node expectation with exact allowed SHA/version pairs for main's v7.1.0 and #2153's v7.2.0; retain checkout v7.0.1.
- [X] T004 Add exact allowed SHA/version pairs for setup-uv v10.4.0 and #2153's v10.4.2.
- [X] T005 Require each eligible action's workflow references to use one consistent allowed pin; preserve full-SHA, version-comment, privileged checkout, Node.js 26, pnpm cache and reviewer exclusion assertions.
- [X] T009 Guard the failed allowlist lookup before constructing the pin identity, so an unknown or mismatched pin remains a clear assertion failure rather than causing a secondary `TypeError`.

## Phase 3: Verification and handoff

- [ ] T006 Run `pnpm exec vitest run __tests__/workflow-action-pins.test.js` under Node.js 26.x and confirm both allowed branch states pass.
- [ ] T007 Confirm Application Verification, Spec Kit Task Artifacts and PR Scope Verification pass on this PR's exact HEAD SHA.
- [ ] T008 Record CodeQL accurately for the patched current head; a missing, neutral or unrun result is not a pass.
- [ ] T010 Re-run the focused test and all required current-head PR checks after T009; record only results actually observed.

## Dependencies and Execution Order

- T001–T002 establish current and target pin identities.
- T003–T005 implement the allowlist and branch-consistency guard.
- T006–T008 are executable verification and handoff tasks; they remain open until current-head evidence exists.
