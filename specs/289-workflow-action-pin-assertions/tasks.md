---
description: "Tasks for synchronizing the workflow action pin regression expectations"
---

# Tasks: Workflow action pin assertion refresh

**Input**: Design documents from `/specs/289-workflow-action-pin-assertions/`

**Prerequisites**: spec.md and plan.md.

**Organization**: One focused test-maintenance change grouped under a single user story.

## Phase 1: Specify and inspect

- [X] T001 Inspect the #2153 Application Verification failure, current workflow action references, existing pin test, and applicable governance / QA requirements.
- [X] T002 Verify the setup-node v7.2.0 and setup-uv v10.4.2 tag refs against their official upstream repositories.

## Phase 2: User Story 1 — Align the regression guard (Priority: P1)

**Goal**: The regression test asserts the current verified action release pins without weakening any existing security or runtime guard.

**Independent Test**: Run the focused workflow action pin test on Node.js 26.x.

- [X] T003 Update `VERIFIED_PINS` in `__tests__/workflow-action-pins.test.js` for setup-node v7.2.0 and setup-uv v10.4.2; retain checkout v7.0.1.
- [X] T004 Update the test's explanatory verification comment to identify the three verified action pins and their release provenance while keeping the existing tests and trust assertions intact.

## Phase 3: Verification and handoff

- [ ] T005 Run `pnpm exec vitest run __tests__/workflow-action-pins.test.js` under Node.js 26.x and confirm it passes.
- [ ] T006 Confirm the full Application Verification, Spec Kit Task Artifacts and PR Scope Verification checks pass on this PR's exact HEAD SHA.
- [ ] T007 Record the CodeQL result accurately; a neutral default-setup result is not a pass and remains a separate settings-side issue.

## Dependencies and Execution Order

- T001–T002 establish the failure and trusted expected release identities.
- T003–T004 implement the test-only repair.
- T005–T007 are post-change verification and handoff tasks; they must not be marked complete until their current-head evidence exists.
