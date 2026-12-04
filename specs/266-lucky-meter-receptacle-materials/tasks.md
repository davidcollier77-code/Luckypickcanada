---
description: "Task list for the Lucky Meter spout and vessel material language"
---

# Tasks: Lucky Meter Spout and Vessel Material Language

**Feature**: `specs/266-lucky-meter-receptacle-materials`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the specification's success criteria require automated checks (SC-001,
SC-002) and the repository's established material checks are unit tests.

**Organization**: Tasks are grouped by the three user stories so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify the branch, working tree, full HEAD SHA and live base; confirm the wheel branch and PR #2118 are untouched.
- [x] T002 Read the current spout and vessel construction, the crystal factory and the Workbench instrument before editing.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared finish family both stories consume.

- [x] T003 Add `RECEPTACLE_FINISHES`, `RECEPTACLE_FINISH_ROLES` and the role resolver to `app/lib/graphics/materials.js`, copying the current values exactly.
- [x] T004 Add `finish(role)`, `bore(role)`, `edge(role)` and `capabilities` to `app/lib/graphics/materials.js`; keep `gold`, `enamel`, `glass` and `glow` unchanged.
- [x] T005 [P] Name the spout and vessel groups and their surfaces in `app/lib/lucky-meter/meter-scene.js` so both subtrees can be inspected.

**Checkpoint**: The family exists and the two subtrees are inspectable.

---

## Phase 3: User Story 1 — The spout is one gold instrument (Priority: P1) 🎯 MVP

**Goal**: Every spout surface comes from the shared family; the pour glow stays behaviour.

**Independent Test**: Build the production scene and inspect `lucky-meter-spout`; each metal resolves
to the family's role and the channel's glow still follows the reveal.

- [x] T006 [US1] Build the spout socket, socket ring, tube, mouth and lip from `materials.finish('spout')` in `app/lib/lucky-meter/meter-scene.js`.
- [x] T007 [US1] Build the spout throat from `materials.bore('bore')` and keep the channel's reveal-driven material and update in `app/lib/lucky-meter/meter-scene.js`.

**Checkpoint**: The spout is complete and independently testable.

---

## Phase 4: User Story 2 — The vessel is cut crystal with one home (Priority: P1)

**Goal**: Every vessel surface comes from the family; the constrained tier compiles the reduced crystal.

**Independent Test**: Build at each tier and inspect `lucky-meter-vessel`; the constrained crystal
fragment source carries the reduced marker and no full-only path.

- [x] T008 [US2] Build the vessel glass, rim, foot and foot ring from the family and the glass edge from `materials.edge('rimEdge')` in `app/lib/lucky-meter/meter-scene.js`.
- [x] T009 [US2] Add the reduced crystal fragment source to `createCrystalMaterial` and select it from `capabilities.shaderDetail`, leaving the full source unchanged in `app/lib/lucky-meter/meter-scene.js`.
- [x] T010 [US2] Keep the crystal a `ShaderMaterial` at every tier and the full source on the high and balanced tiers in `app/lib/lucky-meter/meter-scene.js`.

**Checkpoint**: The vessel is complete and independently testable at every tier.

---

## Phase 5: User Story 3 — The existing Workbench evaluates the language (Priority: P2)

**Goal**: The existing instrument scene judges the same family and crystal, with no new replica.

**Independent Test**: Open `/workbench/creative`, select the Lucky Meter instrument and capture the
spout and vessel at both tiers; the production scene imports no Workbench module.

- [x] T011 [US3] Point `app/lib/lucky-meter/instrument-prototype.js` at the shared family and the exported crystal factory, and delete its duplicate crystal factory.
- [x] T012 [US3] Confirm `app/lib/graphics/workbench.js` and `app/lib/graphics/workbench-runtime.js` still offer exactly one `lucky-meter-instrument` scene and no new replica, route or catalogue entry.

**Checkpoint**: All three stories work independently.

---

## Phase 6: Verification

- [x] T013 [P] Add `__tests__/lucky-meter-receptacle-materials.test.js` covering every role, the crystal class at each tier, the reduced source marker and absent paths, and the stable names.
- [x] T014 [P] Add the Workbench adoption checks to `__tests__/lucky-meter-receptacle-materials.test.js`: the prototype reads the family, production imports no prototype, and one instrument scene remains.
- [x] T015 Run `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js`, `pnpm run test` and `pnpm exec tsc --noEmit`.
- [x] T016 Run `./freebuff-verify.sh --pre-submit`.
- [x] T017 Capture the Workbench spout and vessel at both tiers, inspect them and record `evidence.md` with the captures.
- [x] T018 Run the affected Playwright suites, then `pnpm build` and measure the production output strictly below 495 MiB.

---

## Dependencies & Execution Order

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup; blocks both P1 stories and the Workbench story.
- **User Story 1 (Phase 3)**: depends on the family and the names.
- **User Story 2 (Phase 4)**: depends on the family and the names; independent of User Story 1.
- **User Story 3 (Phase 5)**: depends on the family and the crystal factory; independent otherwise.
- **Verification (Phase 6)**: depends on all three stories.

## Parallel Example

```bash
# After the family and the names exist, the two P1 stories touch one file and run sequentially.
# The verification tests can be written together with the Workbench adoption:
Task: "Add the receptacle material checks"   # T013
Task: "Add the Workbench adoption checks"   # T014
```

## Implementation Strategy

Deliver the shared family first, then the spout (MVP), then the vessel and its tier contract, then the
Workbench adoption, then verification and the single PR. The finale, the flourish and Sky Writing CSS
are explicitly not part of this task.
