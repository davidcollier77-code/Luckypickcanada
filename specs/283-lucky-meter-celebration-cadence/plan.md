# Implementation Plan: Lucky Meter Celebration Cadence, Evidence View and Reveal Gate

## Summary

Give the cosmic celebration the same due-frame discipline as the shared loop: the raw callback
stays the timebase, a small pure gate decides which callbacks may paint, and the simulation receives
the accumulated time since the previous paint. Add a temporary, opt-in evidence panel on the real
route that reuses the adaptive plan, performance monitor and a tiny engine diagnostic store. Move the
reveal's sampling and choreography math inside its existing due-frame branch.

## Technical Context

- **Framework**: Next.js App Router, React 19, JavaScript and TypeScript.
- **Existing systems reused**: `app/lib/frame-cadence.js` (`observeRefreshTimestamp`,
  `resolveFrameCadence`, `isFrameDue`), `app/lib/adaptive-performance.js` (`getAdaptivePlan`,
  `recordFrameSample`, `FRAME_SOURCES.COSMIC`, `getPerformanceDiagnostics`), the existing cosmic
  WebGL engine and the existing Playwright/Vitest setup.
- **Testing**: Vitest (pure gate simulation, a fake-WebGL engine harness, jsdom component tests) and
  Playwright (desktop 1440×900, mobile 390×844, mobile 412×915, plus a 360 CSS-pixel viewport inside
  the evidence spec).
- **Constraints**: no new dependency, no second animation loop or diagnostics framework, no palette,
  artwork, tier, density, MSAA, material or particle-count change, and a production build strictly
  below 495 MiB.

## Constitution Check

- One cadence source: the celebration and the reveal both consume `resolveFrameCadence` and
  `isFrameDue`; no local interval constant is introduced.
- One animation system per surface: the celebration keeps its existing single WebGL loop; the panel
  has no frame loop and polls on a timer only while visible.
- One diagnostics system: the monitor and adaptive plan are read, not duplicated. Engine state is a
  plain module record of numeric/boolean facts.
- Audio, reduced motion, visibility pause/resume, context-loss fallback and cleanup are untouched.
- No dependency, environment, secret or hosting change.

## Design

### 1. Celebration paint gate

`app/lib/lucky-meter/celebration-cadence.js` provides `createCelebrationCadence()`:

- `step({ timestamp, deltaMs, planFps, refreshRate, force })` accumulates `deltaMs`, resolves the
  cadence from the nominal plan and the measured refresh, and returns
  `{ due, cadence, paintDeltaMs }`.
- `paintDeltaMs` is the accumulated time since the previous paint, clamped to the engine's existing
  64 ms simulation step.
- `reset()` clears both the cadence anchor and the accumulated time at a visibility boundary.
- Importing the module does no work.

`components/cosmic-event-engine.js` keeps every raw callback for `observeRefreshTimestamp`,
`trackPerformance`, `elapsed`, spawning, cue dispatch and the finale. At the point where simulation
begins, it resolves `getAdaptivePlan().frameRate`, calls the gate, returns early when the callback is
not due, and otherwise runs simulation, buffer preparation, clears and drawing with
`paint.paintDeltaMs / 1000`. It records the painted frame with `paint.cadence.fps` as the monitor
target and publishes three painted-frame counters. Completion forces a paint and then finishes, so
the 12,000 ms duration, final fade and final paint are preserved. The local 42/18 FPS governor still
measures raw callback delivery, so cadence skips never step it down while genuine slowness still
does.

### 2. Engine diagnostic state and evidence panel

`app/lib/lucky-meter/engine-diagnostics.js` stores only non-sensitive engine facts: running,
event, quality step/scale, resolution scale, near/far surface availability, context loss, CSS stage
size, canvas backing-store size, device pixel ratio, painted frames, paint cadence and the last paint
delta, plus a reset reason. The engine updates it at start, resize, quality step, near-surface loss,
context loss, finish and destroy, and updates three counters per painted frame without allocating.

`components/LuckyMeterEvidence.jsx`:

- Reads `luckyMeterEvidence=1` from the URL. Any other value renders nothing.
- When absent, the effect returns before creating a timer or listener and the component returns
  `null`, so a normal visit has no panel DOM and no work.
- When present, it reads `getPerformanceDiagnostics()` plus the engine state immediately and every
  1,200 ms, only while `document.visibilityState` is visible. It stops the interval on hidden,
  restarts and re-reads on visible, and clears the interval and listener on unmount.
- Renders a fixed, compact, `pointer-events-none` monospace panel: plan tier and nominal rate,
  measured refresh, resolved paint cadence and divisor, viewport/DPR and canvas geometry, the
  separate cosmic source (status, FPS, p95, long-frame ratio, sample count, warnings, evidence
  state), and the engine quality/surface/painted state. Missing measurements render as
  `not measured`, `—` or a named warming/paused/stale state, never as zero or healthy.
- `app/lucky-meter-client/LuckyMeterClient.js` mounts it beside `DailyResonance`.

### 3. Reveal calculation gate

Inside the existing `step` callback, the cadence resolution and `isFrameDue` decision stay where
they are, on every callback. The colour-spin sample, percentage sample, drain/pour/transfer
derivation and `getChoreography` move inside the due branch, immediately before `setMotion`. The
elapsed-time read and the `REVEAL_COMPLETE_MS` completion check remain outside. The first callback is
due because `lastMotionPaintRef` starts at `-Infinity`; completion still calls `finish()` on every
callback, which commits the exact final state independently of paint availability.

## Test Strategy

- `__tests__/celebration-cadence.test.js`: cadence and paint counts at 60/90/120/144/165 Hz and the
  30 FPS plan, callback vs paint separation, accumulated delta, clamp, reset and a 12,000 ms forced
  final paint on every refresh rate.
- `__tests__/cosmic-event-engine-cadence.test.js`: a fake-WebGL harness drives the real engine and
  asserts painted-frame recording, emitted targets, accumulated paint delta, the 42/18 governor being
  unaffected by intentional skips, completion at 12,000 ms and hidden/resume behaviour.
- `__tests__/daily-resonance-frame-gate.test.jsx`: spies on the sampling and choreography functions
  and proves they are skipped on non-due callbacks, run on due callbacks, and that completion between
  paints commits the exact final state.
- `__tests__/lucky-meter-evidence.test.jsx`: absence without the flag, content with it, honest
  warming/paused/stale/unavailable states, visible-only polling and cleanup.
- `tests/visual/lucky-meter-evidence.spec.ts`: normal-route absence, gated presence, compactness,
  pointer transparency and 360 px containment at every existing project.

## Verification Order

1. Focused Vitest suites for the four new files and the existing cosmic, reveal, adaptive and monitor
   suites.
2. `tsc --noEmit`.
3. Production build and the `.next` + `public` size measurement.
4. Playwright evidence spec at all three projects.
5. `./freebuff-verify.sh --pre-submit`, a full-diff review, then the PR handoff.

## Preserved Behaviour

- Celebration duration 12,000 ms, tier selection, spawn plans, particle counts, effects, colours,
  cues, final fade, reduced motion, visibility pause/resume, context-loss fallback, safety completion
  and cleanup.
- Reveal choreography, selected values, wheel behaviour, persistence, phase hand-offs and audio.
- Lucky Meter palettes, artwork, meter tier, density, MSAA, materials and the arrival experience.
- No new dependency, renderer, preloader, storage, analytics or network path.
