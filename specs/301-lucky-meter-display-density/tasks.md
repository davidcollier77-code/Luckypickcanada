---
description: "Task list for the Lucky Meter live display-density watcher"
---

# Tasks: The Lucky Meter follows the display's live pixel density

**Input**: Design documents from `specs/301-lucky-meter-display-density/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`

**Tests**: Required. The owner asked for regression tests. Browser and physical-device
verification are explicit tasks; unrun tasks stay unmarked and are reported.

**Organization**: Tasks are grouped by user story so each can be implemented and tested alone.

## Phase 1: Setup and baseline

- [x] T001 Confirm the starting state: `main` contains Spec 300 at `e61bcbe`, and no `specs/301-*` directory exists before this one.
- [x] T002 Record the current trigger gap in `app/lib/graphics/stage.js`: the content-box `ResizeObserver` is the only trigger, and `window.resize` is registered only when `ResizeObserver` is absent.
- [x] T003 Record the comparison baseline from the merged Spec 300 production measurements at 390 × 844 DPR 3, 820 × 1180 DPR 2 and 1440 × 900 DPR 2 (canvas CSS size, buffer, effective ratio). No new three-profile capture was made here; the change may move density only.
- [x] T004 Record the scene inventory baseline from the merged Spec 300/289 facts: `data-meter-renderer`, `data-chamber-count="12"`, 136 draw calls, 128,612 triangles, 19 programs. The density path touches no scene object.

## Phase 2: Foundational — the watcher contract

**Purpose**: One shared detection contract that all stories use. Blocks every user story.

- [x] T005 Create `app/lib/graphics/surface-density.js` with `watchSurfaceDensity({ windowObject, documentObject, target, onMeasure })` returning an idempotent `stop()`.
- [x] T006 In `app/lib/graphics/surface-density.js`, observe the canvas with `box: 'device-pixel-content-box'` inside `try/catch`, and always observe the default content box as the Safari-safe fallback.
- [x] T007 In `app/lib/graphics/surface-density.js`, register `window.resize`, `document.visibilitychange`, `window.pageshow`, `document.fullscreenchange` and `window.orientationchange`; skip every API that is missing instead of throwing.
- [x] T008 In `app/lib/graphics/surface-density.js`, arm `matchMedia('(resolution: <dpr>dppx)')` with a `change` listener and re-arm it after every change; use `addEventListener` with an `addListener` fallback and remove the old listener.
- [x] T009 In `app/lib/graphics/surface-density.js`, add the `focus` / `pointerdown` ratio comparison that calls `onMeasure` only when `window.devicePixelRatio` differs from the last measured value.
- [x] T010 In `app/lib/graphics/surface-density.js`, remove every listener, disconnect both observers and cancel all pending work in `stop()`; make `stop()` safe to call twice and block callbacks afterwards.
- [x] T011 [P] Create `__tests__/graphics-surface-density.test.js` with the unit cases from `plan.md`: direct DPR change, re-arming, each event, unchanged-ratio gesture, missing APIs, throwing device-pixel observation and disposal.

## Phase 3: User Story 1 — A window moved between monitors stays sharp (P1)

**Goal**: A live DPR change with an unchanged CSS box refits the buffer without a reload.

**Independent Test**: 480 × 632 CSS at DPR 1 becomes 2× after a delivered density signal; the
composition attributes stay identical.

- [x] T012 [US1] In `app/lib/graphics/stage.js`, replace the conditional resize block with one `watchSurfaceDensity` call that invokes `handleResize`.
- [x] T013 [US1] In `app/lib/graphics/stage.js`, stop the density watcher in `dispose()` before releasing the renderer, and keep `resize()` public.
- [x] T014 [US1] In `app/lib/graphics/stage.js`, keep `resolvedQuality`, `pixelRatioCap`, `surfaceBudgetPixels` and `budget` fixed for the stage lifetime; assert no re-resolution path exists.
- [x] T015 [US1] In `app/lib/graphics/stage.js`, keep `measureCanvas` and `resolveSurfacePixelRatio` unchanged so the 2.2 MP budget, ladder and 3× ceiling still decide the ratio.
- [x] T016 [P] [US1] Create `__tests__/graphics-stage-density.test.js` with the DPR 1 → 2 change at 480 × 632, asserting `stage.size.pixelRatio === 2` and `setPixelRatio(2)`, using the `three` mock pattern from `__tests__/graphics-stage-context-restore.test.js`.
- [x] T017 [P] [US1] In `__tests__/graphics-stage-density.test.js`, assert that the tier, budget, materials and scene references are unchanged across the density change.
- [x] T018 [US1] In `__tests__/graphics-stage-density.test.js`, assert an unchanged measurement is a no-op: no second `setPixelRatio`, no extra `onFrame`, no draw.

## Phase 4: User Story 2 — Browser zoom and OS scaling stay correct (P1)

**Goal**: Zoom and scale changes refit within the budget and never exceed it.

**Independent Test**: 480 × 632 at DPR 3 chooses 2.5× (1.90 MP), not 3× (2.73 MP); a 544 × 716
stage at DPR 2.5 stays at 2×.

- [x] T019 [US2] In `__tests__/graphics-stage-density.test.js`, cover DPR 3 at 480 × 632 → 2.5×, and assert the buffer is ≤ 2.2 MP.
- [x] T020 [US2] In `__tests__/graphics-stage-density.test.js`, cover DPR 1.5 on 544 × 716 → 1.25× (the unchanged ladder), and 544 × 716 at DPR 3 → 2×.
- [x] T021 [US2] In `app/lib/graphics/stage.js`, keep the 1× floor and the fractional-DPR handling; add a test case in `__tests__/graphics-stage-density.test.js` for a DPR below 1 and for an unchanged fractional DPR.
- [x] T022 [US2] Verify the mid-reveal case with the existing focused suite (`__tests__/lucky-meter-cinematic-lifecycle.test.jsx`) and confirm the clock is not reset by a density change. The mid-reveal test runs a live `createThreeStage` stage over a mocked WebGL renderer during generation, changes DPR 1 → 2 with the canvas CSS box unchanged and dispatches `resize`, asserts the stage drawing-buffer ratio moves from 1 to 2, checks the phase, wheel angle, percentage and vessel fill are unchanged immediately, then verifies the original clock reaches `landed` and `revealed` with the stored result unchanged. Added a stage clock-continuity test confirming `Timer.reset` is not called and elapsed time continues across a density change.

## Phase 5: User Story 3 — Rotation, viewport change and fullscreen (P2)

**Goal**: Existing CSS-size refits keep working and fullscreen no longer leaves stale density.

**Independent Test**: A rotation refits once; a fullscreen transition with an unchanged box still
re-checks; an unchanged display causes no allocation.

- [x] T023 [US3] In `__tests__/graphics-surface-density.test.js`, cover `orientationchange` and `fullscreenchange` reaching `onMeasure` exactly once per event.
- [x] T024 [US3] In `__tests__/graphics-stage-density.test.js`, cover a CSS resize through the content-box observer and assert the camera aspect, buffer and framing agree.
- [x] T025 [US3] In `__tests__/graphics-stage-density.test.js`, cover a fullscreen event with an unchanged rectangle and an unchanged DPR, and assert no allocation and no extra frame.

## Phase 6: User Story 4 — A hidden, restored or failing scene never goes blank (P2)

**Goal**: A density signal cannot collapse or disturb a scene without a layout box, and the Spec 300
fallback rules stay intact.

**Independent Test**: A zero-size rectangle leaves the buffer unchanged; `dispose()` blocks later
callbacks; a lost context still uses the complete CSS fallback.

- [x] T026 [US4] In `app/lib/graphics/stage.js`, make `handleResize` return without changing `size` when the measured rectangle width or height is not greater than zero; keep the creation-time clamp.
- [x] T027 [US4] In `__tests__/graphics-stage-density.test.js`, deliver a density event with a zero rectangle and assert the ratio and buffer are unchanged.
- [x] T028 [US4] In `__tests__/graphics-stage-density.test.js`, cover `visibilitychange` after the ratio changed while hidden: one refit before the next visible frame.
- [x] T029 [US4] In `__tests__/graphics-stage-density.test.js`, cover `pageshow` with `persisted: true`: exactly one measurement.
- [x] T030 [US4] In `__tests__/graphics-stage-density.test.js`, cover disposal during a pending signal: no callback after `dispose()`, no throw.
- [x] T031 [P] [US4] Run the existing `__tests__/graphics-stage-context-restore.test.js` and `__tests__/lucky-meter-stage.test.jsx` and confirm the fallback and readiness rules are unchanged.

## Phase 7: Polish, documentation and verification

- [x] T032 [P] Extend `tests/visual/lucky-meter-a17-render-quality.spec.ts` with the synthetic density-change test (DPR 1 → 2 by defining the ratio and dispatching `resize`), asserting the doubled buffer, `three` renderer, 12 chambers, no fallback and no overflow.
- [x] T033 Record in the test or evidence note that a live CDP DPR change fires no JavaScript event, so the browser test proves the code path only; physical verification is required.
- [x] T034 Update `docs/graphics-rendering-architecture.md` with the live-density watcher, its re-armed resolution query, the Safari limitation and the unmeasured-box rule.
- [x] T035 Update `app/lib/graphics/README.md` with the same contract in the existing "Rules the toolkit enforces" section.
- [x] T036 Run `pnpm exec tsc --noEmit`.
- [x] T037 Run the focused Vitest set: `graphics-capabilities`, `graphics-surface-density`, `graphics-stage-context-restore`, `graphics-stage-density`, `lucky-meter-stage`, `lucky-meter-dimensional-renderers` and `lucky-meter-cinematic-lifecycle`.
- [ ] T038 Run the Playwright selection for `app/lib/graphics/**` from `tests/visual/impact-map.json`, including the Lucky Meter specs, and compare against the unchanged baselines. **PARTIAL** — `tests/visual/lucky-meter-a17-render-quality.spec.ts` passed both tests on the production build (`CI=1`, 58.3 s), including the new live-density test. The full impact-map selection was not run locally; Visual QA remains PENDING.
- [x] T039 Run the production build and record the actual `.next` + `public` size; it must stay strictly below 495 MiB.
- [ ] T040 Run the physical-device matrix in `plan.md` (Windows mixed scale, 4K at 150 %/200 %, macOS Retina + external, Galaxy A17, iPad, iPhone) and record pass / fail / unverified with measured values. **NOT RUN** — no physical device is attached to this environment.
- [x] T041 Update `memory-bank/activeContext.md`, `memory-bank/techContext.md` and `memory-bank/progress.md` with the verified facts and the remaining physical-device gaps.
- [x] T042 Review the complete diff for any unintentional change to geometry, materials, lighting, shadows, shaders, particles, leaves, reflections, effects, palettes, reveal choreography or timing, and confirm none exists.

## Limit decisions (owner approval, no task)

- [x] T-DEC A1 Keep the 2.2 MP budget, the ladder and the 3× ceiling as the baseline. Owner approved 2026-12-15.
- [ ] T-DEC A2 Add `1.5` to `PIXEL_RATIO_STEPS`.
- [ ] T-DEC A3 Raise the surface budget to 2.8 MP.
- [ ] T-DEC A4 Raise the 3× ceiling.

A1 is approved. A2–A4 are not approved and remain proposals; the budget, ladder and 3× ceiling stay unchanged. These are recorded in `plan.md`. Approval is required before any of them becomes a task.

## Dependencies and execution order

- Phase 1 has no dependencies.
- Phase 2 blocks every user story.
- Phase 3 (US1) is the MVP: it delivers the monitor-move fix and the first end-to-end test.
- US2, US3 and US4 depend on Phase 2; US2 also needs T012 (US1).
- Phase 7 depends on all selected stories. T038 and T039 require the implementation to be complete.
- T040 is physically required for the claims this feature makes; it cannot run in the Cloud VM.

## Parallel opportunities

- T011 (watcher tests) can be written in parallel with T005–T010 once the signature is fixed.
- T016, T017 and T031 touch different test files and can run in parallel.
- T032 (Playwright) can be prepared while T019–T030 are still running.
- T034 and T035 are separate documents and can run in parallel.

## Implementation strategy

1. Complete Phase 1 and record the before-state.
2. Build the watcher and its unit tests (Phase 2).
3. Wire the stage and prove the monitor-move case (US1, MVP).
4. Add zoom, then rotation/fullscreen, then resilience (US2–US4).
5. Update documents, run the focused and visual suites, build and measure.
6. Run the physical matrix or report every unrun row as unverified.
7. Do not change the budget, the ladder or the ceiling without owner approval.

## Verification results (2026-12-15)

- Focused Vitest: 7 files, 150 tests pass. Full suite: 161 files, 1,944 tests pass. TypeScript:
  PASS.
- A17 Playwright on the production build (`CI=1`): 2/2 tests pass in 55.4 s, including the new
  live-density test with horizontal and vertical ratio and height-growth assertions.
- Production build: `.next` + `public` = 414.93 MiB, below 495 MiB (clean build).
- `./freebuff-verify.sh --pre-submit`: PASS (435 Python checker tests, Spec Kit gate, whitespace).
- Review repairs: composer size sync after a live density change; skipped hidden-canvas measurement
  retry on gesture; A17 vertical ratio/height assertions; active-context status title.
- Second review repairs (2026-12-15): T022's lifecycle test now drives a live stage drawing-buffer
  refit during the reveal (pixel ratio 1 → 2 with the CSS box unchanged) rather than relying only
  on the CSS fallback; `hasMeasurableCanvasBox` honors an explicit zero measured rectangle even
  when `clientWidth`/`clientHeight` remain nonzero (new stage regression test); the gesture-retry
  comment now matches the skipped-measurement retry. Focused Vitest: 7 files / 151 tests pass,
  including 13 stage integration tests and 17 lifecycle tests; `tsc --noEmit` passes.
- Physical devices: NOT RUN. No phone, tablet or Retina desktop is attached.
- T003/T004 baseline values are the merged Spec 300 measurements, not a new capture. T022 is
  covered by the mid-reveal lifecycle test and the stage clock-continuity test; a mid-reveal GPU
  density change on physical hardware is still unverified.
