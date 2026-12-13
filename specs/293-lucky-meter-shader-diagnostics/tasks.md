---
description: "Task list for Lucky Meter shader diagnostic cost"
---

# Tasks: Lucky Meter shader diagnostic cost

**Input**: Design documents from `/specs/293-lucky-meter-shader-diagnostics/`

**Prerequisites**: plan.md (required), spec.md (required)

**Organization**: One isolated optimization. The phases record traceability, not separate delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = less blocking, US2 = failures still reported, US3 = shared stage, US4 = unchanged scene

## Phase 1: Setup

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the relevant `.freebuff/`
  groups, the Memory Bank and the Spec 289/292 artifacts
- [x] T002 Confirm the only renderer creation point is `app/lib/graphics/stage.js`
- [x] T003 Confirm the Three.js r187 diagnostic order and read path from the library source
- [x] T004 Build the unchanged production baseline and record clean-tree state

---

## Phase 2: Foundational

**Purpose**: Fix the comparison method before touching code.

- [x] T005 Use the existing Lighthouse 13.8 harness on the local production server, with the
  desktop preset, the default mobile profile and the 820 × 1180 tablet profile
- [x] T006 Record at least two baseline runs per profile with the same machine, flags and page
- [x] T007 Capture baseline arrival screenshots at desktop, mobile and tablet sizes after the scene
  is ready

---

## Phase 3: User Story 1 — Less blocking (Priority: P1) 🎯

- [x] T008 [US1] Add `gateSuccessfulShaderDiagnostics(context)` to
  `app/lib/graphics/stage.js`; status first, log only on failure
- [x] T009 [US1] Install it in `createThreeStage` only when
  `process.env.NODE_ENV === 'production'`, after renderer creation
- [x] T010 [US1] Measure desktop, mobile and tablet again with the same profiles and compare medians

**Checkpoint**: The production build no longer reads a successful information log; the arrival and
scene readiness are unchanged.

---

## Phase 4: User Story 2 — Failures stay visible (Priority: P1)

- [x] T011 [US2] Keep `renderer.debug.checkShaderErrors` untouched and verify the Three.js error
  path still runs
- [x] T012 [US2] Extend `__tests__/graphics-three-toolkit.test.js` with a failed compile, a failed
  link and an unknown-status fallback
- [x] T013 [US2] Probe the running production build with a deliberately broken shader and confirm
  the real log is returned

**Checkpoint**: A real shader failure still produces its driver message in production.

---

## Phase 5: User Story 3 — Shared installation (Priority: P2)

- [x] T014 [US3] Confirm the gate is installed at the single shared stage point and fails open on a
  context that cannot be wrapped

**Checkpoint**: Every existing experience gets the same behaviour without per-scene work.

---

## Phase 6: User Story 4 — Preservation and verification (Priority: P1)

- [x] T015 [US4] Run the focused Vitest file and `pnpm exec tsc --noEmit`
- [x] T016 [US4] Run a clean production build and record the output size
- [x] T017 [US4] Compare arrival screenshots with the baseline at three viewports
- [x] T018 [US4] Run the existing Lucky Meter arrival flow on the final build and collect console
  errors
- [x] T019 [US4] Review the complete diff for scope, duplicate work and accidental visual, timing,
  audio or renderer change
- [x] T020 [US4] Write `evidence.md` and update the Memory Bank

## Dependencies & Execution Order

- T005–T007 must complete before T008 so the baseline is measured on the unchanged build.
- T008–T009 must complete before T010, T013, T016–T018.
- T011–T012 are independent of the measurement and can run with the unit checks.
- T015 and T016 need both source files final.
- Owner review owns the merge decision; the implementation never merges itself.

## Implementation Strategy

One build, one PR, one source change and one focused test. No dependency, asset, scene, shader,
layout, audio or configuration change. The comparison reports every run and the median, and states
that the software-renderer cost is an upper bound for real hardware.
