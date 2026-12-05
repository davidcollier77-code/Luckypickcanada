---
description: "Task list for the shared systems and the workbench preview"
---

# Tasks: One Finale, Shared Systems and a Workbench Preview

**Feature**: `specs/271-lucky-meter-shared-systems-workbench`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the registry plan, the map selection, the live tuning and the preview
branch are observable contracts.

**Organization**: Tasks are grouped by user story so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify the branch base is `main` at `e3c6ada0` (the merged Spec 270, PR #2126) and reset the
      task branch onto it; the local `origin/main` ref is stale and `FETCH_HEAD` is the true base.
- [x] T002 Read the existing registry descriptor, impact map, scene module, finale component and
      workbench page before editing; confirm no second scene, audio system or route is needed.
- [x] T003 Confirm this PR needs no protected-file change and no governance change.

---

## Phase 2: User Story 1 — The shared systems describe the finale (Priority: P1)

**Goal**: The registry advertises the live mix and the impact map selects the finale's four specs.

**Independent Test**: Resolve the `lucky-meter` plan and select the map for a finale and a Daily
Resonance change; assert the four specs, no Turnstile/map/stories spec and the unchanged fail-closed
paths.

- [x] T004 [P] [US1] Add `reactiveAudio: true` to the `lucky-meter` descriptor in
      `app/lib/graphics/experiences.js` through the existing requirements logic.
- [x] T005 [P] [US1] Add the exact-path finale rule to `tests/visual/impact-map.json` for
      `components/LuckyMeterSkyWriting*` and `components/DailyResonance*`.
- [x] T006 [US1] Add the finale and Daily Resonance selection tests in
      `__tests__/playwright-smart-scheduling.test.js`.

**Checkpoint**: The registry and the map describe the finale without changing a visitor frame.

---

## Phase 3: User Story 2 — One finale to tune, live (Priority: P1) 🎯 MVP

**Goal**: The four sky properties scale live, clamped, on one loop and one reactive object.

**Independent Test**: Write a scaled patch, assert the clamped hooks and the identity default, push a
live patch and assert the loop and reactive object are unchanged; mount the finale with the prop.

- [x] T007 [US2] Add the tuning bands, identity default and clamped normaliser to
      `app/lib/lucky-meter/sky-audio-scene.js`.
- [x] T008 [US2] Scale each written band and add `setTuning` without restarting the loop or the
      reactive object.
- [x] T009 [US2] Add `audioTuning`, the scene ref and the separate tuning effect to
      `components/LuckyMeterSkyWriting.tsx`.
- [x] T010 [P] [US2] Add the scaling, clamping and live-patch tests in
      `__tests__/lucky-meter-sky-audio-scene.test.js`.
- [x] T011 [P] [US2] Add the prop-threading test in `__tests__/lucky-meter-sky-writing.test.jsx`.

**Checkpoint**: The developer can tune the real seam and the default is the production response.

---

## Phase 4: User Story 3 — A development-only preview of the real finale (Priority: P2)

**Goal**: `/workbench/creative` mounts the real finale with four live controls and no canvas.

**Independent Test**: Select the finale scene, assert the real component, no canvas or builder, the
four sliders and the refused capture; switch scenes and assert the canvas returns.

- [x] T012 [US3] Add the finale scene descriptor with `preview: 'sky-writing'` and renderer `dom` to
      `app/lib/graphics/workbench.js`.
- [x] T013 [US3] Mount the real `LuckyMeterSkyWriting` in the existing stage frame and clear the
      surface/builder/capture refs in `components/graphics/CreativeWorkbench.jsx`.
- [x] T014 [US3] Add `setAudioTuning`, four live sliders, the capture guard and the `getState()`
      tuning field; keep the cue control and hide the clock and Play/Pause.
- [x] T015 [P] [US3] Accept the `dom` renderer and assert the finale descriptor in
      `__tests__/graphics-creative-workbench.test.js`.

**Checkpoint**: The workbench shows the real component and never becomes a visitor route.

---

## Phase 5: Verification

- [x] T016 Run the four focused suites and `pnpm exec tsc --noEmit`.
- [x] T017 Run `pnpm run test`.
- [ ] T018 Run `SPEC_KIT_BASE_REF=e3c6ada0 ./freebuff-verify.sh --pre-submit`.
- [ ] T019 Run `pnpm build` and measure the combined `.next` + `public` strictly below 495 MiB.
- [ ] T020 Update the Memory Bank and record the verification evidence.
- [x] T022 Address the automated review findings: promote the preview finale to `written` and import
      the scene module's own tuning bands/default/normaliser; re-run every check and update the
      evidence.
- [ ] T021 Prepare the PR against `main` (after the merged #2126) with the complete description, exact
      paths and per-file purposes.

---

## Dependencies & Execution Order

- **Setup**: no dependencies.
- **User Story 1**: depends on Setup; registry and map are independent files.
- **User Story 2**: depends on Setup; the scene seam precedes the finale prop and the preview controls.
- **User Story 3**: depends on the scene seam and the finale prop; independent of the registry and map.
- **Verification**: depends on every story.
- **PR**: after verification, against `main` after the merged #2126; the merged work is not rewritten.

## Implementation Strategy

Deliver the registry and map first (accurate shared systems), then the clamped live tuning seam and the
finale prop (MVP), then the development-only preview, then verification. The three PRs are stacked in
the approved order: this PR 1, then the high-tier 3D meter, then the constrained-tier equivalent.
