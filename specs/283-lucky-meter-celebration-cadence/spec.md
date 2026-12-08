# Feature Specification: Lucky Meter Celebration Cadence, Evidence View and Reveal Gate

**Feature Branch**: `freebuff/8edb3450686b5132c9bc94cd-spec283`

**Created**: 2026-12-08

**Status**: Implementation complete; pull request open, unmerged

**Input**: Owner request to complete three Lucky Meter improvements as one coherent task: cap the
12-second celebration to the resolved cadence, add a deliberately gated on-device evidence overlay to
the real Lucky Meter route, and move the reveal's per-callback calculations inside its existing
frame gate.

**Base precondition**: `main` at `eb0deeb`. Spec 281's shared cadence contract (`app/lib/frame-cadence.js`
and `app/lib/adaptive-performance.js`) is merged and is the only cadence source this task consumes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The celebration paints at the resolved cadence (Priority: P1)

As a visitor on a 90 Hz or 120 Hz phone, the 12-second cosmic celebration should not run particle
simulation, buffer preparation, surface clears and WebGL drawing on every display callback when the
adaptive plan asks for 60 FPS. It must paint an even cadence instead, while the authored celebration
duration, events, cues and animation speed stay exactly as they are.

**Why this priority**: This is the reported waste. The celebration is the heaviest moment on the
route and still used a raw `requestAnimationFrame` callback for every expensive operation.

**Independent Test**: Drive `createCosmicEventEngine` with deterministic callback timestamps for 60,
90, 120, 144 and 165 Hz and assert that painted frames, not raw callbacks, are recorded, each paint
declares the resolved cadence as its monitor target, and the simulation delta covers the skipped
time; then run the constrained 30 FPS plan.

**Acceptance Scenarios**:

1. **Given** a 60 FPS plan on a 90 Hz display, **When** the celebration runs, **Then** it paints about
   45 FPS and never reports raw callbacks as rendered frames.
2. **Given** a 60 Hz or 120 Hz display, **When** the celebration runs, **Then** it paints 60 FPS.
3. **Given** a 144 Hz or 165 Hz display, **Then** it paints 48 or 55 FPS from the shared divisor rule.
4. **Given** the constrained 30 FPS plan, **Then** it paints 30 FPS on 60/90/120 Hz and 28.8/27.5 FPS
   on 144/165 Hz.
5. **Given** a skipped callback, **When** the next paint is due, **Then** the particle simulation
   advances by the time since the previous paint, not just one raw callback.

### User Story 2 - A gated on-device evidence panel (Priority: P1)

As a maintainer checking physical-device performance, I want a compact read-only evidence panel on
the real Lucky Meter route without opening the development Creative Workbench. It must appear only
when the visit deliberately asks for it with `?luckyMeterEvidence=1`, and it must never be part of the
normal visitor experience.

**Why this priority**: Physical-device performance cannot be inspected through a Workbench session,
and the existing diagnostics system is not exposed on the route.

**Independent Test**: Load the normal route and assert no diagnostics DOM exists; load the gated route
at desktop, 390 px, 412 px and a 360 CSS-pixel viewport and assert the panel is present, legible,
compact and pointer-transparent.

**Acceptance Scenarios**:

1. **Given** a normal visit, **Then** no evidence panel, timer or listener exists.
2. **Given** `?luckyMeterEvidence=1`, **Then** the panel shows the active tier and nominal plan rate,
   the measured display refresh, the resolved paint cadence and divisor, and separate cosmic-engine
   evidence: actual FPS, p95 frame time, long-frame ratio, sample count, evidence status and warnings.
3. **Given** missing measurements, **Then** the panel says warming, insufficient, unavailable, paused
   or stale; it never shows a missing rate as zero, healthy or verified.
4. **Given** the panel is active, **Then** it refreshes at a restrained rate only while the document is
   visible and removes its timer and listener completely on unmount.
5. **Given** a 360 CSS-pixel phone, **Then** the panel fits the viewport, stays legible and does not
   intercept touch or pointer input.

### User Story 3 - The reveal calculates only on due frames (Priority: P2)

As a visitor on a high-refresh display, the reveal's colour-wheel sampling, percentage sampling,
drain/pour/transfer derivation and choreography should run only when a new visual state will be
committed, not on every raw callback.

**Why this priority**: Spec 281 already gated the React commit, but the calculations still repeated
on every callback the scene skipped.

**Independent Test**: Drive the reveal with a controlled callback clock and spy on the sampling and
choreography functions: no calls on a non-due callback, one call on a due callback, and the exact
final state when completion falls between paint opportunities.

**Acceptance Scenarios**:

1. **Given** the first callback, **Then** the first visual state is committed immediately.
2. **Given** a callback that is not due at the resolved cadence, **Then** the storyboard calculations
   do not run.
3. **Given** a due callback, **Then** every derived value and the choreography run once and are
   committed.
4. **Given** elapsed time crosses the reveal boundary between paints, **Then** completion still
   commits the exact final state without waiting for a paint.
5. **Given** reduced motion or a refresh mid-reveal, **Then** the existing calm and resumed paths are
   unchanged.

### Edge Cases

- The tab may be hidden during any celebration callback; the loop must stop and the first callback
  after resume must paint immediately with no suspended simulation time.
- A WebGL context loss must still stop work, fall back and report the fallback without a new loop.
- A long callback stall must clamp the simulation delta instead of teleporting particles.
- The 30 FPS plan may be active on a 144 Hz or 165 Hz panel; the emitted cadence must be 28.8 or
  27.5 FPS, not a rounded 30.
- The celebration must still complete at exactly 12,000 ms on every tier and force one final paint.
- The evidence flag is a visibility gate only; it must never be treated as authentication and must not
  expose device, GPU or thermal guesses.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The celebration engine MUST keep the raw `requestAnimationFrame` callback as its
  timebase for refresh measurement, event spawning, cue dispatch, elapsed time, visibility handling
  and the existing local 42/18 FPS quality governor.
- **FR-002**: Particle simulation, buffer preparation, surface clears and WebGL drawing MUST run only
  on frames due at the resolved plan cadence.
- **FR-003**: The simulation MUST advance by the accumulated time since the previous painted frame,
  clamped to the existing 64 ms step, so authored speed is preserved.
- **FR-004**: `recordFrameSample` MUST be called only for painted frames, with the resolved cadence as
  the source target; raw callbacks are never reported as rendered frames.
- **FR-005**: The celebration MUST remain exactly 12,000 ms for every tier, preserve the final fade,
  force a final paint, and preserve tier selection, spawn plans, particle counts, effects, colours,
  audio cues, reduced motion, hidden-tab pause/resume, context-loss fallback, safety completion and
  cleanup.
- **FR-006**: The evidence panel MUST be absent from normal visits and render only when the URL
  carries `luckyMeterEvidence=1`; the flag is a visibility gate, never authentication.
- **FR-007**: The panel MUST reuse the existing adaptive plan, performance monitor and engine
  diagnostic state, and MUST NOT create another loop, renderer, diagnostics framework, analytics
  path, network request or persistent storage.
- **FR-008**: The panel MUST distinguish measured, warming, insufficient, unavailable, paused and
  stale states; missing measurements are never shown as zero, healthy or verified.
- **FR-009**: The panel MUST refresh at a restrained rate only while active and visible, with complete
  cleanup, and MUST be legible, compact and pointer-transparent at 360 CSS pixels.
- **FR-010**: `DailyResonance` MUST keep the elapsed-time read, the due decision, the completion check
  and lifecycle handling on every callback, while moving `sampleColourSpin`,
  `sampleGenerationPercentage`, drain/pour/transfer derivation and `getChoreography` inside the due
  branch.
- **FR-011**: The reveal MUST still commit its first visual state immediately and completion MUST NOT
  be delayed waiting for an unnecessary paint.
- **FR-012**: Storyboard timing, selected values, wheel behaviour, result persistence, audio cues,
  phase hand-offs and reduced motion MUST be preserved.
- **FR-013**: No new dependency, renderer, scheduler, preloader, palette, artwork or unrelated
  functionality may be added; the production build MUST stay strictly below 495 MiB.

### Key Entities

- **Paint gate**: the pure due-frame decision and accumulated paint delta for the celebration.
- **Engine diagnostic state**: non-sensitive engine facts (quality step, surfaces, canvas geometry,
  painted cadence) read by the opt-in panel.
- **Evidence panel**: the read-only, opt-in diagnostics surface on the real Lucky Meter route.
- **Cadence contract**: `resolveFrameCadence`, `isFrameDue` and the shared refresh estimator from
  `app/lib/frame-cadence.js`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Deterministic 2 s callback streams paint 120/90/120/96/110 frames at 60/90/120/144/165 Hz
  for a 60 FPS plan, and 60/60/60/58/56 for the 30 FPS plan, while every recorded sample declares the
  resolved cadence.
- **SC-002**: A revealed result completes at exactly 12,000 ms, with one forced final paint, on every
  tested refresh rate.
- **SC-003**: The normal Lucky Meter route contains zero evidence-panel elements at every tested
  viewport; the gated route shows a panel no wider than the viewport and no taller than 60% of it.
- **SC-004**: The focused unit suites, the full Vitest suite, the TypeScript check, the pre-submission
  gate and the production build all pass, and the measured build remains below 495 MiB.

## Assumptions

- Spec 281's cadence contract, monitor per-source target and existing Playwright projects are the
  agreed foundation; no revision of those systems is in scope.
- The evidence panel is a diagnostic tool for the owner and maintainers, not a permanent
  visitor-facing feature, so it may be styled for legibility rather than for the site's visual
  identity.
- Physical-device measurement remains the owner's action; this task supplies the panel and automated
  coverage but cannot produce a phone FPS or thermal result.
