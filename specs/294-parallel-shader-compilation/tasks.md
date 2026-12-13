---
description: "Task list for the parallel shader compilation experiment"
---

# Tasks: Parallel shader compilation for the Lucky Meter

**Input**: Design documents from `/specs/294-parallel-shader-compilation/`

**Prerequisites**: plan.md (required), spec.md (required)

**Status**: Not started. These tasks are for the future experiment; no implementation is included in
the planning task.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = lower blocking, US2 = unsupported path, US3 = failures visible, US4 = scene unchanged

## Phase 1: Setup and support research

- [x] T001 Read the Spec 293 evidence and confirm the measured wait, the reverted gate and the
  SwiftShader limitation — completed; the measured values and the closed branch commit are recorded
  in `spec.md` and `plan.md`
- [x] T002 Inspect Three.js 0.187 `renderer.compileAsync`, `WebGLProgram.isReady` and the extension
  gate; record the exact polling and fallback behaviour — completed against the installed
  `three@0.187.0`; recorded in `plan.md`
- [ ] T003 [P] Probe `KHR_parallel_shader_compile` on desktop Chrome on hardware and record the
  WebGL 2 extension list and renderer
- [ ] T004 [P] Probe the extension on one real Android Chrome or iOS Safari browser on a phone or
  tablet; record every target as eligible, unsupported or inconclusive. A failed WebGL 2 context is
  inconclusive: retry it or replace it with another sample of the same class. The target matrix is
  in `evidence.md`; supplemental samples do not satisfy it.
- [ ] T005 Decide whether the experiment can proceed. Eligibility needs `webgl2.khr: true` on a
  required target. If both required targets have conclusive results and neither is eligible, stop
  and record the experiment as not applicable

**Checkpoint**: Device support is known. Do not write code before this checkpoint passes. The
2026-12-13 SwiftShader probe does not pass it; see `evidence.md`. A pass is technical eligibility;
owner direction is still required before Phase 2.

---

## Phase 2: Experiment spike (behind a development switch)

Starts only after the Phase 1 device-support checkpoint passes.

- [ ] T006 [US1] Add the build-time switch and the `?parallelCompile=off|await|defer` selection for
  the comparison build; record the path in `data-parallel-compile` and one `parallel-compile:path`
  log line. A normal production build keeps the switch unset.
- [ ] T007 [US1] Expose the existing renderer's compile support and a bounded wait from the shared
  stage; do not add a renderer or capability layer
- [ ] T008 [US1] Implement variant A: await `compileAsync` before `surface.start()` in
  `app/lib/lucky-meter/meter-scene.js`
- [ ] T009 [US1] Implement variant B: gate the stage `draw()` so no 3D frame is rendered until the
  compile wait settles or the bound expires, schedule one draw when the gate opens (including
  reduced motion), and keep `noteProducedFrame()` tied to a draw that ran
- [ ] T010 [US2] Add the fail-open path: a live-surface timeout or rejection runs the current path;
  context loss cancels the wait and leaves resumption to the restoration handler; disposal cancels,
  clears timers and never touches a disposed renderer
- [ ] T011 [US4] Keep `debug.checkShaderErrors` and every failure log unchanged

**Checkpoint (only after the Phase 1 device-support checkpoint passes)**: Both variants build and
the scene starts on the current path when the experiment is off or unsupported.

---

## Phase 3: Verification

- [ ] T012 [P] [US1] Add focused Vitest coverage with a fake renderer: extension present, absent,
  rejecting and timing out; a lost context that restores while the gate is closed; an unmount
  before the factory resolves; assert start, cancellation and no unhandled rejection
- [ ] T013 [US1] Run the flagged comparison build with `?parallelCompile=off`, `await` and `defer`,
  with at least three fresh-profile runs per variant on an eligible target
- [ ] T014 [US1] Record longest main-thread task, TBT, `meter-surface`, `meter-started`, `meter-ready`,
  Start visibility, console output, `data-parallel-compile` and time inside `compileAsync`
- [ ] T015 [US3] Drive a deliberately broken shader on each variant and confirm the real driver log
  and the error path
- [ ] T016 [US4] Capture arrival screenshots at desktop, mobile and tablet sizes; compare layout and
  composition
- [ ] T017 [US2] Force the extension off and confirm the current path and timing are unchanged
- [ ] T018 [US4] Record the build size if the build changes; confirm it is strictly below 495 MiB

**Checkpoint**: Every success criterion has a measured result, including failures and limitations.

---

## Phase 4: Decision and handoff

- [ ] T019 Extend `evidence.md` with every experiment run, median, device, extension result and
  limitation
- [ ] T020 Apply the decision rule: adopt only if SC-001 to SC-007 pass; otherwise close the
  experiment or report the trade-off to the owner
- [ ] T021 If adopted, remove the experiment switch and open a new implementation PR; this planning
  task does not deploy or merge anything

## Dependencies & Execution Order

- T003–T005 block all code tasks. Without an eligible target, the experiment stops. Closing it as
  not applicable needs both required targets recorded.
- T006–T009 need the support result and the Three.js behaviour.
- T010–T011 are independent of the measurement and can run with the unit checks.
- T012–T018 need both variants final.
- T019–T021 need every verification result; owner review owns adoption.

## Implementation Strategy

One narrow experiment behind one switch. No worker, second renderer, shader-source change, asset,
dependency or production deployment. The comparison reports every run and every device; a result
from SwiftShader alone cannot justify adoption.
