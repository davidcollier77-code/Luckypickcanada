---
description: "Task list for the high-tier sound response"
---

# Tasks: The Meter Answers the Sound (High Tier)

**Feature**: `specs/272-lucky-meter-high-tier-sound-response`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the tier request, the bound systems, the authored fallback and the
workbench descriptor are observable contracts.

**Organization**: Tasks are grouped by user story so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify the branch base is `main` at `7fc502a2` (the squash merge of PR #2127, Spec 271) and
      set the Spec 272 branch on it; the merged Spec 270 and PR 1 are not rewritten.
- [x] T002 Read the existing scene, runtime, stage component, workbench catalogue and page before
      editing; confirm no second renderer, analyser or route is needed.
- [x] T003 Confirm this PR needs no protected-file change, no governance change and no new dependency.

---

## Phase 2: User Story 1 — The high-tier meter answers the existing sound (Priority: P1)

**Goal**: The high tier binds the four approved systems to the existing shared envelope; the other
tiers and reduced motion keep the authored values.

**Independent Test**: Create the scene with a stubbed shared surface and a captured reactive object,
pump an envelope and assert the cell, vessel and mote values move while the medallion and wheel do
not; create it without high reactivity and assert nothing moved.

- [x] T004 [US1] Resolve one quality with `getRenderQuality` in `createLuckyMeterScene` and pass it to
      the shared surface.
- [x] T005 [US1] Request `reactiveAudio` only when that tier is `high`.
- [x] T006 [US1] Bind the cells, the selected chamber, the vessel, the light rig and the particle
      field to the shared reactive surface through the existing binding functions.
- [x] T007 [US1] Apply the holders inside the existing `update`, publishing the authored values when
      no reactive object exists.
- [x] T008 [US1] Release every binding in the existing `dispose` before the surface is disposed.
- [x] T009 [US1] Add the focused scene tests: high-only request and bindings, the authored other
      tiers, the envelope response, the unchanged medallion/wheel, the live tuning and the disposal.
- [x] T009a [US1] Add the optional `audioTuning` patch and `setAudioTuning` to the scene, normalised
      by the shared four-band normaliser, and scale the published responses by it.

---

## Phase 3: User Story 2 — One tier for the plan and the stage (Priority: P1)

**Goal**: An explicit quality reaches the shared surface, and the production component forwards it
only when it is given.

**Independent Test**: Mount the stage with an explicit quality and assert the scene factory received
it; mount it without one and assert the previous call shape.

- [x] T010 [US2] Add the optional `quality` prop to `LuckyMeterStage` and forward it to the scene.
- [x] T010a [US2] Add the optional `audioTuning` prop, pass its first value into creation and later
      ones through the live seam.
- [x] T011 [US2] Add the stage tests that the quality and tuning props are forwarded, and that the
      default call shape is unchanged.

---

## Phase 4: User Story 3 — The Workbench inspects the real meter (Priority: P2)

**Goal**: The existing Workbench mounts the production meter itself through the existing preview
mechanism, with the existing forced tier and reduced motion.

**Independent Test**: Read the catalogue and the page branch, and assert the real stage component is
selected with the workbench tier while the prototype descriptor is unchanged.

- [x] T012 [US3] Add the production-stage descriptor with `preview: 'lucky-meter-stage'` and the
      `three` renderer with its 3d dimension to the workbench catalogue.
- [x] T013 [US3] Mount the production stage in the existing stage frame for that descriptor, with the
      forced tier, reduced motion, a palette resolved after mount and the existing four sliders as its
      tuning patch.
- [x] T014 [US3] Keep capture refused for the descriptor and the route development-only.
- [x] T015 [US3] Add the workbench tests for the descriptor, the preview branch and the prototype's
      unchanged behaviour.

---

## Phase 5: Polish

- [x] T016 [P] Update `.specify/feature.json`, `memory-bank/activeContext.md` and
      `memory-bank/progress.md`.
- [ ] T017 Run the focused suites, TypeScript, the full suite, the pre-submission gate and the build;
      record the results in `evidence.md`.
- [ ] T018 Review the complete diff and the six-category report, then hand off the regular, non-draft
      PR against `main`.
