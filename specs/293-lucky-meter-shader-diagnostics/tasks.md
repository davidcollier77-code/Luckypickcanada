---
description: "Task list for Lucky Meter shader diagnostic cost"
---

# Tasks: Lucky Meter shader diagnostic cost

**Input**: Design documents from `/specs/293-lucky-meter-shader-diagnostics/`

**Prerequisites**: plan.md (required), spec.md (required)

**Organization**: One isolated optimization. The phases record traceability, not separate delivery.
**Status**: Reverted on 2026-12-13. The checked implementation tasks record work that was performed;
the gate and its tests are no longer in the tree. The measurements remain in `evidence.md`.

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

**Checkpoint**: The production build no longer reads a successful information log. Scene readiness
was measured later and did not improve; see the acceptance outcomes in `spec.md`.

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

---

## Phase 7: Follow-up verification and honest reporting

- [x] T021 Add `__tests__/graphics-stage-diagnostics-mode.test.js`; run the real stage creation
  path in development and production, and prove the gate is not installed in development
- [x] T022 Instrument both paths in one same-build A/B: native shader/program logs versus native
  compile/link status queries, with call counts and per-call timings
- [x] T023 Measure desktop (reduced motion) and mobile (normal motion, 4× CPU) with three runs per
  variant and a fresh browser profile per run
- [x] T024 Establish the exact SC-002 readiness marker (`meter-ready`), compare baseline and final
  mobile runs, and record Start-gate reachability
- [x] T025 Record every success criterion as passed, failed or not verified in `spec.md` and
  `evidence.md`
- [x] T026 Correct the overstated "0.45–0.56 s saved" wording to "time inside the original log
  calls", and report the net difference including replacement status queries
- [x] T027 Update the PR reporting, the file list and the Memory Bank with the corrected facts
- [x] T028 Rank the next performance opportunities from the current trace evidence; do not
  implement any of them
- [x] T029 Revert the gate and its tests after the paired probe found no net saving and the tablet
  TBT median did not improve
- [x] T030 Close PR #2164 unmerged, retain the evidence and hand off the parallel shader
  compilation experiment as a separate task (Spec 294)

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
