# Implementation Plan: Adaptive Frame Cadence Enforcement

**Branch**: `freebuff/775fd1553bd6353850abf127` | **Date**: 2026-12-07 | **Spec**: `specs/281-adaptive-frame-cadence/spec.md`

**Input**: Feature specification from `specs/281-adaptive-frame-cadence/spec.md`

## Summary

Replace the shared frame loop's zero-interval 60 FPS path with an explicit integer-vsync cadence:
60 FPS at 60 Hz, 45 at 90 Hz, 60 at 120 Hz, 48 at 144 Hz and 55 at 165 Hz. Estimate the display
refresh from `requestAnimationFrame` timestamps instead of assuming 90 Hz, pass the resolved cadence
to the performance monitor per source, and scale every per-frame consumer increment by the elapsed
paint delta so the authored 60 FPS animation speed is preserved. Keep the high tier, 3× density,
MSAA and every visual asset untouched. Keep 2× as the documented first fallback only.

## Technical Context

**Language/Version**: JavaScript and TypeScript (Next.js 16.4.6 App Router, React 19.3.1,
TypeScript 7.0.2).

**Primary Dependencies**: The existing shared `adaptive-performance.js`, the graphics capability
layer, React and the existing Canvas 2D/WebGL surfaces. No new package or service.

**Storage**: None. No cookie, storage key, database or persisted setting.

**Testing**: Vitest unit/component tests with deterministic rAF schedulers; the existing Playwright
A17 density check remains unchanged and is not edited.

**Target Platform**: Every browser that runs the existing shared renderers. The A17 5G is the
reviewed 90 Hz device, but the rule is refresh-rate-driven, not device-specific.

**Performance Goals**: Remove roughly half of the shared-loop paints at 90 Hz (90 → 45) while the
plan still targets 60; preserve one second of authored motion at every cadence. No density, tier,
material, light, geometry, particle, colour or artwork change.

**Constraints**: No 2× cap, no tier downgrade, no quality-resolver change, no new renderer, no
forced GPU preference, no new dependency and no production setting beyond cadence. The production
build must remain strictly below 495 MiB.

**Scale/Scope**: One new pure module, the shared adaptive module, the monitor, five ambient
consumers, the reveal storyboard's state-update gate, tests, documentation and Memory Bank.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single Source of Truth**: `AGENTS.md` is authoritative; the graphics architecture contract and
  the graphics README remain the rendering documentation and are updated, not replaced.
- **Verify Before Acting**: The zero-interval path, the monitor's target coupling and each consumer's
  per-frame increments were read from the current tree before planning.
- **Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND → PLAN (this document) → IMPLEMENT →
  TEST → DOUBLE-CHECK → REPORT → PR.
- **Protect Core Systems**: No payment, authentication, database, deployment, secret or governance
  file is touched. `.specify/feature.json` is task state, not governance.
- **Resource Conservation**: No dependency, paid service or `.docs/` change.
- **Spec Kit**: specify → plan → tasks → implement, with all three artifacts under one feature
  directory.

Post-design re-check: the change is confined to the shared cadence layer, five ambient consumers,
one reveal state gate, tests and documentation. No gate violation.

## Phase 0: Research

No material unknown remains. The investigation established:

- `createAdaptiveFrameLoop` sets `interval = 0` at `plan.frameRate >= 60`, so every callback paints.
- The skip rule is `stamp - lastPaint < interval - 1`; at a 16.667 ms interval a 90 Hz callback series
  (11.111 ms) paints every second callback, i.e. 45 FPS.
- The monitor's `entry.targetFps` and `snapshot().targetFps`/`thresholds` are the nominal plan rate,
  so a deliberate 45 FPS stream would be strained against 50 FPS healthy.
- Five shared consumers advance per frame rather than by elapsed time: `Starfield`,
  `TwinklingStars`, `ShootingStars`, `Aurora` and the homepage canvas. The homepage ambient twinkle
  already uses `Date.now()`; its shooting stars do not.
- `DailyResonance.tsx` runs a raw rAF storyboard and calls `setMotion` (a React state setter) every
  callback; the values are computed from elapsed time, so the update frequency can be gated without
  changing the motion curve.
- The stage and Canvas 2D surface already use elapsed-time deltas; they need no change.
- The A17 browser check asserts a backing-store ratio of at least 2.4 and is independent of cadence.

No `research.md` is needed.

## Phase 1: Design

### The cadence module

`app/lib/frame-cadence.js` owns four pure decisions and one shared estimator:

- `resolveFrameCadence(targetFps, refreshHz)` —
  `divisor = max(1, ceil((refresh / target) × (1 − 0.06)))`, `fps = min(target, refresh / divisor)`,
  frozen result. The 6% margin keeps a noisy estimate just above a divisor boundary on the lower
  divisor, so it cannot halve the cadence; it can only lower a divisor. With no refresh estimate it
  returns the nominal target.
- `estimateRefreshRate(deltas)` — ignores deltas outside 2–50 ms, sorts, takes the 25th percentile so
  dropped callbacks do not look like a faster panel, converts to Hz, and snaps to the nearest of 60,
  90, 120, 144 or 165 within 8%. The band covers whole-millisecond timestamp quantization (16 ms →
  62.5 Hz, 8 ms → 125 Hz) and ordinary jitter while leaving 75/100 Hz unsnapped; it is deliberately
  below the 9.09% distance from 165 to 180 Hz, so a steady 180 Hz panel keeps divisor 3 and 60 FPS.
  Fewer than four samples returns `null`.
- `observeRefreshTimestamp(timestamp)` — a module-level rolling 24-sample estimator shared by every
  loop. Duplicate same-frame timestamps (within 1 ms) are ignored, a gap over 250 ms resets the
  window, and the estimate is recomputed from four or more samples.
- `frameStepScale(deltaMs)` — `delta / 16.667`, clamped to 0.25–3.0; a missing or non-positive delta
  returns 1.0. This is the one conversion every per-frame consumer uses.
- `isFrameDue(lastPaintAt, now, fps)` — the same `interval - 1 ms` rule the loop uses, so the
  storyboard and the loop cannot drift apart.

`resetDisplayRefreshRate()` exists for deterministic tests and a deliberate visibility reset.

### The shared loop

`createAdaptiveFrameLoop({ requestFrame, cancelFrame, refreshRate })` gains an optional fixed refresh
rate for tests. Production resolves the live estimate. Each callback:

1. reads the plan and stops on hidden/reduced-motion;
2. observes the rAF timestamp (unless a fixed test rate was supplied);
3. resolves the cadence;
4. skips if `!isFrameDue(lastPaint, stamp, cadence.fps)`;
5. paints with `draw(stamp, { delta, fps, refreshRate, divisor })`, where `delta` is the elapsed paint
   gap clamped to 250 ms and reset to 0 after a longer interruption;
6. records the sample with the emitted cadence: `recordFrameSample(stamp, SHARED, cadence.fps)`.

The nominal `plan.frameRate` remains 60 or 30. At 60 Hz it paints 60; at 90 Hz it paints 45; at
120 Hz 60; at 144 Hz 48; at 165 Hz 55. A constrained 30 FPS plan paints 30/30/30/28.8/27.5.

### The monitor

`recordFrameSample(timestamp, source, targetFps)` and the monitor's `record` gain an optional
expected cadence. The source entry stores it; a change resets the window with `target-change`. The
snapshot's aggregate `targetFps` and `thresholds` use the driver source's target, so 45 FPS against
45 is healthy. Sources that do not declare a cadence (the cinematic engine) keep the nominal plan
target. The plan also reports `refreshRate` and `cadence` for diagnostics, but the monitor does not
use the plan's cadence to reclassify a source that already declared its own.

### The consumers

The loop's second argument carries `delta`. `Starfield`, `TwinklingStars`, `ShootingStars`, `Aurora`
and the homepage canvas compute `step = frameStepScale(frame?.delta)` and multiply every per-frame
increment by it. At 45 FPS the increments are 1.333× the 60 FPS values, so one second of motion is
unchanged. The homepage ambient twinkle remains `Date.now()`-based. The stage and Canvas 2D surface
keep their own elapsed-time clocks and ignore the new argument.

### The reveal storyboard

`DailyResonance.tsx`'s raw rAF loop keeps computing every motion value from `elapsedMs`, but calls
`setMotion` only when `isFrameDue(lastMotionPaint, stamp, cadence.fps)`, where `stamp` is the
vsync-aligned rAF callback timestamp rather than a `performance.now()` sample taken at callback
start. The cadence comes from the adaptive plan's nominal target and the live refresh estimate. The
completion check, persistence, reduced-motion path and all motion values are unchanged; only the
React update frequency is capped.

### Preserved behaviour and the 2× fallback

The high tier, 3× density, MSAA, materials, lights, geometry, particle counts, winter colours,
artwork, CSS fallback, readiness hub, audio and reveal choreography are untouched. Spec 278's
SC-001, SC-003 and the A17 2.4× assertion are not edited. 2× remains a documented first fallback and
1.6× the lower fallback; neither is implemented.

### Verification

- New `__tests__/frame-cadence.test.js`: the five refresh rates at 60 and 30 FPS, snapping, dropped
  callbacks, insufficient samples, duplicate timestamps, gap reset, step scale and due rule.
- `__tests__/adaptive-performance.test.js`: deterministic loop counts at 60/90/120/144/165, the
  constrained 30 FPS path, delta supply, interruption reset and the unchanged preservation guards.
- `__tests__/performance-monitor.test.js`: 45 vs 45 healthy, 45 vs 60 strained, target-change reset
  and the updated source wiring assertion.
- Full Vitest, TypeScript, `./freebuff-verify.sh --pre-submit` and the production build with the
  495 MiB check. Playwright's automated shards remain PR-triggered.

## Project Structure

### Documentation

```text
specs/281-adaptive-frame-cadence/
├── spec.md
├── plan.md
├── tasks.md
└── evidence.md            # after verification
```

### Source code

```text
app/lib/frame-cadence.js                  # new pure cadence + refresh estimator
app/lib/adaptive-performance.js           # loop enforcement + plan + monitor target
components/Starfield.tsx                  # delta-scaled twinkle
components/TwinklingStars.tsx             # delta-scaled phase
components/ShootingStars.tsx              # delta-scaled motion/fade/spawn
components/Aurora.tsx                     # delta-scaled time/easing
app/homepage/HomePage.js                  # delta-scaled shooting stars
components/DailyResonance.tsx             # cadence-gated setMotion
__tests__/frame-cadence.test.js           # new
__tests__/adaptive-performance.test.js    # loop cadence coverage
__tests__/performance-monitor.test.js     # emitted-cadence coverage
docs/graphics-rendering-architecture.md   # cadence contract
app/lib/graphics/README.md                # shared-loop contract
memory-bank/*.md                          # durable task facts
```

## Complexity Tracking

No constitution violations. The change adds one small pure module and one optional parameter to two
existing APIs; it does not add a renderer, dependency or second scheduler. The reveal gate reuses the
same cadence rule as the shared loop rather than introducing a separate timer.

## Verification Order

1. Focused cadence, adaptive-loop and monitor suites.
2. Full Vitest suite.
3. `pnpm exec tsc --noEmit`.
4. `./freebuff-verify.sh --pre-submit`.
5. Production build and the combined build-size measurement.
6. Diff review against the QA scope, protected-file and Spec Kit gates; PR.
