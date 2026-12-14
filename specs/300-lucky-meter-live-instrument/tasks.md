---
description: "Task list for the complete live Lucky Meter on every screen"
---

# Tasks: The complete live Lucky Meter on every screen

**Input**: Design documents from `/specs/300-lucky-meter-live-instrument/`

**Prerequisites**: `plan.md`, `spec.md`

**Status**: Implemented; verification recorded below.

## Phase 1: Baseline

- [x] T001 Confirm the production source paths: the 5,000 ms `stageFallbackLocked` timer in `components/DailyResonance.tsx`, the 3,000 ms first-frame watchdog in `app/lib/lucky-meter/meter-scene.js`, and the six-thread / 2.2 MP / constrained-floor rules on the `renderSurface` path in `app/lib/graphics-capabilities.js`.
- [x] T002 Read the closed PRs #2169 and #2170 for their reviewer findings; start from `main` at `1c12733` without carrying either change.

## Phase 2: Readiness lifecycle

- [x] T003 Remove `READY_WATCHDOG_MS`, `armReadyWatchdog`, the watchdog stop and its restart path from `meter-scene.js`; keep the produced-frame → two-frame presentation hand-off.
- [x] T004 Make context loss clear readiness and report the failure, and make a restore re-announce only through a newly produced and presented frame.
- [x] T005 Remove `forceFallback` from `LuckyMeterStage.jsx` and its branches; the scene is created once per mount and only genuine failures hand over to the CSS composition.
- [x] T006 Remove the retirement poll's elapsed bound so the CSS fallback is retired only by the canvas reaching full opacity.
- [x] T007 Remove `stageFallbackLocked` and its 5 s timer from `DailyResonance.tsx`; keep the stage/leaves reveal gate and the entry-phase gate.

## Phase 3: One complete instrument

- [x] T008 Evaluate `renderSurface` before the constrained floor and return the complete `high` profile with the fitted `maxPixelRatio`.
- [x] T009 Remove capability and policy causes from the surface path's diagnostics; name only the measured canvas.
- [x] T010 Update the graphics contract documents (`docs/graphics-rendering-architecture.md`, `app/lib/graphics/README.md`) to the density-only surface policy and the presented-frame readiness rule.

## Phase 4: Focused tests

- [x] T011 Replace the watchdog expectations with "no elapsed-time fallback" and "re-announce only after a restored frame" in `__tests__/lucky-meter-dimensional-renderers.test.js`.
- [x] T012 Replace the forced-fallback test in `__tests__/lucky-meter-stage.test.jsx` with the still-initializing state; require a second ready before the canvas returns after a restore.
- [x] T013 Update the surface matrix in `__tests__/graphics-capabilities.test.js` to one detail tier with density-only variation.

## Phase 5: Verification

- [x] T014 `pnpm exec tsc --noEmit` passes.
- [x] T015 Focused Vitest: `graphics-capabilities`, `lucky-meter-stage`, `lucky-meter-dimensional-renderers` and `lucky-meter-arrival-entry-cover` — 4 files, 114 tests pass.
- [x] T016 Clean production build completes; `.next` + `public` measured for the size gate in the PR.
- [x] T017 Finished reading at 390 × 844 DPR 3: `data-meter-renderer="three"`, no fallback, canvas 1077 × 1416 for 359 × 472 CSS (3.0×), colour "Pine Green" and number 44 on their own plaques, no overflow.
- [x] T018 Finished reading at 820 × 1180 DPR 2: renderer three, canvas 960 × 1264 for 480 × 632 CSS (2.0×), same plaques and reading, no overflow.
- [x] T019 Finished reading at 1440 × 900 DPR 2: renderer three, canvas 960 × 1264 for 480 × 632 CSS (2.0×), same plaques and reading, no overflow.
- [x] T020 Live reveal at 390 × 844: wheel stops at 225 − 11 × 30 = 255° and does not move again; percentage 19, colour Silver Frost (#AAB7C4), chip `rgb(170, 183, 196)` and Lucky Number 50 all match Local Storage; the number plaque shows 50.
- [x] T021 Hue sweep at 390 × 844: Evergreen, Ruby Red and Sapphire seed the vessel's liquid, rim and spout glow to their own hue.
- [x] T022 First ready time on the software host: 13,051 ms at 390 × 844 DPR 3 and 9,663 ms at DPR 1; both are beyond the removed 5 s and 3 s limits and now hand over to the live canvas.
- [ ] T023 Physical-device frame time, GPU thermals, audible review and Samsung Internet behaviour: BLOCKED — no device is attached.
- [ ] T024 The pour stream's mid-reveal frame: attempted at DPR 1; the stalled software host did not expose a committed intermediate fill value in the capture window. The stream path is unit-covered and unchanged; visual confirmation of that one frame remains open.
