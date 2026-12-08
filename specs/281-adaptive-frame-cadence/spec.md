# Feature Specification: Adaptive Frame Cadence Enforcement

**Feature Branch**: `freebuff/775fd1553bd6353850abf127`

**Created**: 2026-12-07

**Status**: Implementation in progress

**Input**: Owner request to preserve the Lucky Meter's high tier and 3× density on the Galaxy A17 5G
while eliminating rendering above the intended frame cadence. The shared adaptive frame loop's
60 FPS path currently uses a zero interval and paints every `requestAnimationFrame` callback.
Correct that, align the cadence with common display refresh rates, make the performance monitor
classify the emitted cadence accurately, and preserve the authored animation speed of every shared
consumer. Keep 2× as the first fallback only; do not implement it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A 90 Hz phone paints an even 45 FPS (Priority: P1)

As a visitor on a 90 Hz Galaxy A17 5G, I want the Lucky Meter to stop repainting at 90 FPS when the
product target is 60 FPS, so the GPU and battery do less work without losing the high tier, 3×
density, MSAA or any authored visual.

**Why this priority**: This is the reported defect and the only production rendering change
authorized in this task.

**Independent Test**: Run the shared frame loop against a deterministic 90 Hz timestamp series and
assert that it paints about 45 times per second, with every paint followed by one skipped callback,
instead of painting all 90 callbacks.

**Acceptance Scenarios**:

1. **Given** a 90 Hz display and a 60 FPS plan, **When** the loop runs, **Then** it paints on an even
   two-refresh cadence (about 45 FPS).
2. **Given** a 60 Hz display, **When** the loop runs, **Then** it paints every callback (60 FPS).
3. **Given** a 120 Hz display, **When** the loop runs, **Then** it paints every second callback
   (60 FPS).
4. **Given** a 144 Hz display, **When** the loop runs, **Then** it paints every third callback
   (48 FPS).
5. **Given** a 165 Hz display, **When** the loop runs, **Then** it paints every third callback
   (55 FPS).
6. **Given** a constrained 30 FPS plan, **When** the display is 60, 90 or 120 Hz, **Then** the loop
   paints about 30 FPS; at 144 and 165 Hz it paints about 28.8 and 27.5 FPS respectively.

---

### User Story 2 - The monitor recognises the emitted cadence (Priority: P1)

As a maintainer reading the performance diagnostics, I want a deliberately selected 45 FPS stream to
be reported as healthy against its 45 FPS target, not as strained against the nominal 60 FPS plan.

**Why this priority**: The cadence change is only trustworthy if the monitor does not immediately
mislabel its own output as degradation.

**Independent Test**: Feed the monitor 45 FPS samples with an emitted target of 45 and assert a
healthy classification, a `targetFps` of 45 and no `frame-rate-below-target` warning; feed the same
samples with a 60 FPS target and assert that they are still strained.

**Acceptance Scenarios**:

1. **Given** a shared loop emitting 45 FPS, **When** the monitor receives frames with the 45 FPS
   target, **Then** the source and aggregate snapshots report 45 as the target and classify the
   stream as healthy.
2. **Given** the same 45 FPS samples but a 60 FPS target, **When** the monitor classifies them,
   **Then** the stream is strained, preserving the existing policy.
3. **Given** a cadence change from 60 to 45 (or back), **When** the next frame arrives, **Then** the
   monitor resets its window with a `target-change` reason instead of mixing two cadences.
4. **Given** a raw source that does not declare an emitted cadence, **When** it records frames,
   **Then** the nominal plan target continues to apply.

---

### User Story 3 - Shared consumers keep their authored animation speed (Priority: P2)

As a visitor, I want the homepage starfield, twinkling stars, shooting stars, Aurora and homepage
ambient canvas to move at the same authored speed after the cadence cap, so the change reduces work
without making the site feel slower.

**Why this priority**: Several consumers advance per frame rather than by elapsed time. Skipping
callbacks without compensating would silently slow every effect by 25% at 45 FPS.

**Independent Test**: Run the deterministic loop at 60 and 45 FPS and confirm that the frame step
scale is 1.0 and 1.333 respectively; confirm each affected consumer multiplies its per-frame
increments by the scale supplied with the frame.

**Acceptance Scenarios**:

1. **Given** a 45 FPS cadence, **When** a consumer advances by one frame, **Then** its per-frame
   increments are scaled by the elapsed frame time so one second of motion advances the same amount
   as at 60 FPS.
2. **Given** a long interruption, **When** the loop resumes, **Then** the supplied delta is reset
   rather than applied as a multi-second jump.
3. **Given** reduced motion or a hidden page, **When** the plan pauses, **Then** the existing static
   frame and stop-scheduling behaviour is unchanged.

---

### User Story 4 - The refresh rate is detected, not assumed (Priority: P2)

As a maintainer, I want the cadence resolver to estimate the actual display refresh from
`requestAnimationFrame` timestamps and snap to common rates, so a 60 Hz phone is not treated as 90 Hz
and a 90 Hz phone is not treated as 60 Hz.

**Why this priority**: The defect exists only when the browser actually delivers more callbacks than
the target. The fix must not hard-code 90 Hz or punish a 60 Hz device.

**Independent Test**: Feed the estimator timestamp series for 60, 90, 120, 144 and 165 Hz, including
dropped callbacks, and assert the snapped rate and the resolved cadence.

**Acceptance Scenarios**:

1. **Given** at least four valid frame intervals, **When** the estimator resolves them, **Then** it
   snaps to the nearest common refresh rate within a small tolerance.
2. **Given** dropped callbacks that double or triple the interval, **When** the estimator resolves
   them, **Then** the lower-percentile interval still identifies the display rate.
3. **Given** fewer than four valid intervals, **Then** the loop uses the nominal 60 FPS target and
   does not invent a cap.
4. **Given** an uncommon refresh rate, **When** it is resolved, **Then** the integer-divisor rule
   still chooses the highest cadence not exceeding the target instead of failing open.

---

### User Story 5 - The reveal storyboard is assessed (Priority: P3)

As a maintainer, I want the separate raw `requestAnimationFrame` loop in `DailyResonance.tsx`
examined for unnecessary React updates during a reveal, without changing the reveal's authored
timing.

**Why this priority**: The shared canvas loop is the first priority, but the storyboard is the other
panel-rate loop on the same screen during the most expensive sequence.

**Independent Test**: Inspect the loop and its consumers; record whether it calls a React state
setter every callback. If it does, gate that state update to the resolved cadence while keeping the
elapsed-time calculations and completion timing unchanged.

**Acceptance Scenarios**:

1. **Given** a 90 Hz display during a reveal, **When** the storyboard runs, **Then** its React state
   updates no more often than the resolved cadence.
2. **Given** the same reveal, **Then** the motion values remain sampled from elapsed time and the
   completion, persistence and reduced-motion paths are unchanged.

---

### Edge Cases

- The first frames arrive before the refresh estimator has four samples: the loop uses the nominal
  target and starts capping once the estimate is available.
- A browser delivers 60 callbacks on a 90 Hz panel: the estimate is 60 and the loop paints 60, not
  45.
- A hidden tab or a long stall produces a multi-second timestamp gap: the estimator resets and the
  consumer delta is treated as a fresh start, never a multi-second animation jump.
- Multiple shared loops receive the same timestamp in one `requestAnimationFrame` turn: duplicate
  timestamps must not enter the estimator as zero-length intervals.
- A 30 Hz display: the integer-divisor rule paints 30 rather than trying to exceed the panel.
- An uncommon rate such as 75, 100, 180 or 240 Hz: the rule still selects the highest integer-divisor
  cadence at or below the target. A 75 Hz panel therefore paints 37.5 FPS and a 100 Hz panel 50 FPS;
  the even cadence is deliberately preferred over a juddering 60 FPS. A steady 180 Hz panel stays
  unsnapped and paints 60 FPS every third refresh.
- Whole-millisecond timestamps turn a 60 Hz stream into repeating 16/17/17 ms intervals (62.5 Hz)
  and a 120 Hz stream into 8/9 ms intervals (125 Hz): both are the same panel and MUST resolve to the
  same cadence as clean timestamps.
- Ordinary rAF jitter around a common rate MUST NOT flip the divisor or repeatedly change the
  emitted cadence and monitor target.
- A constrained 30 FPS plan on a 90 Hz display: the cadence is 30 (every third refresh), not 45.
- Reduced motion or a hidden document: no frames are scheduled; the existing pause semantics remain.
- A resize, orientation change or refresh-rate change: the cadence may change, and the monitor must
  reset its window rather than compare unlike frames.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The shared frame loop MUST NOT use a zero interval at the 60 FPS plan. It MUST compare
  elapsed time with the resolved cadence interval and skip callbacks that are too early.
- **FR-002**: A frame-cadence resolver MUST choose the highest integer-divisor cadence of the
  detected refresh rate that does not exceed the plan's nominal target. The divisor MUST carry a
  stability margin, `divisor = max(1, ceil((refresh / target) × (1 − 0.06)))`, and the emitted rate
  MUST be `fps = min(target, refresh / divisor)`. The margin absorbs estimation noise just above a
  divisor boundary so it cannot step the divisor and halve the cadence; it can only lower a divisor,
  never raise one.
- **FR-003**: The resolver MUST produce 60 FPS at 60 Hz, 45 at 90 Hz, 60 at 120 Hz, 48 at 144 Hz and
  55 at 165 Hz for a 60 FPS target, and 30/30/30/28.8/27.5 for a constrained 30 FPS target.
- **FR-004**: The refresh rate MUST be estimated from `requestAnimationFrame` timestamps, using a
  lower-percentile interval so dropped callbacks do not masquerade as a faster display, and MUST snap
  to the nearest of 60, 90, 120, 144 or 165 Hz within 8%. The tolerance MUST absorb whole-millisecond
  timestamp quantization (a 60 Hz stream measures 62.5 Hz) and ordinary rAF jitter; an uncommon rate
  stays unsnapped. The band MUST stay below the 9.09% distance from 165 to 180 Hz so a steady 180 Hz
  panel keeps divisor 3 and 60 FPS.
- **FR-005**: When no reliable estimate exists, the loop MUST use the nominal target and MUST NOT
  assume a 90 Hz display.
- **FR-006**: The loop MUST supply the elapsed paint delta (clamped for interruptions) and the
  resolved cadence to the draw callback without changing the callback's existing first argument.
- **FR-007**: Every shared consumer that advances by a per-frame increment MUST scale that increment
  by the supplied delta so its authored 60 FPS speed is preserved at 45, 48 or 55 FPS.
- **FR-008**: The performance monitor MUST accept an optional expected cadence per recorded source,
  store it as that source's target, and scale its thresholds to it; 45 FPS against 45 MUST be
  healthy, while 45 against 60 remains strained.
- **FR-009**: A change in the expected cadence for a source MUST reset that source's sample window
  with a `target-change` reason.
- **FR-010**: The nominal plan, its `frameRate` value, the constrained 30 FPS plan, visibility pause
  and reduced-motion pause MUST remain. The plan MUST additionally report the detected refresh rate
  and resolved cadence for diagnostics.
- **FR-011**: The high tier, 3× density, MSAA, materials, lights, geometry, particle counts, winter
  colours, artwork and animations MUST NOT change. No 2× cap, tier downgrade or quality-resolver
  change is permitted.
- **FR-012**: Spec 278's SC-001 (high at 3×), SC-003 (ratio at least 2.4) and
  `tests/visual/lucky-meter-a17-render-quality.spec.ts` MUST remain unchanged.
- **FR-013**: The separate `DailyResonance.tsx` raw `requestAnimationFrame` loop MUST be inspected;
  if it updates React state every callback, gate that update to the resolved cadence without changing
  the elapsed-time motion values, completion timing, persistence or reduced-motion behaviour. The gate
  MUST use the rAF callback timestamp, not a `performance.now()` sample taken at callback start, so
  variable callback latency cannot hold an available frame.
- **FR-014**: Automated tests MUST cover cadence selection, the five common refresh rates, frame
  skipping, monitor classification and target changes, the refresh estimator, and the delta step used
  by shared consumers.
- **FR-015**: The production build MUST remain strictly below 495 MiB, and the PR MUST carry the
  Spec Kit artifacts, QA scope declaration and verification results.

### Key Entities

- **Frame cadence**: the nominal target (60 or 30 FPS), the detected refresh rate, the integer
  divisor, and the emitted FPS.
- **Frame sample**: the paint timestamp and the expected cadence attributed to one rendering source.
- **Frame step scale**: the ratio of an actual paint delta to the 60 FPS reference period, clamped so
  an interruption cannot produce a multi-second animation jump.

## Success Criteria *(mandatory)*

- **SC-001**: Deterministic simulations show about 60 paints/second at 60 and 120 Hz, 45 at 90 Hz, 48
  at 144 Hz and 55 at 165 Hz; constrained 30 FPS shows 30/30/30/28.8/27.5.
- **SC-002**: A 45 FPS sample stream with a 45 FPS expected cadence is classified healthy; the same
  stream with a 60 FPS target is strained; no `frame-rate-below-target` warning appears in the first
  case.
- **SC-003**: The refresh estimator correctly identifies 60, 90, 120, 144 and 165 Hz from timestamp
  series with dropped callbacks, and returns no estimate from fewer than four samples.
- **SC-004**: The five shared consumers use the supplied frame delta; at 45 FPS their per-frame
  increments are 1.333× the 60 FPS increments, preserving one second of authored motion.
- **SC-005**: The A17 3× browser check and its 2.4× assertion are unchanged; no file in the quality
  resolver or meter scene is modified by this task.
- **SC-006**: The focused suites, full Vitest suite, TypeScript, the pre-submission gate and a
  production build below 495 MiB pass; any local environment limitation is reported exactly.
- **SC-007**: Whole-millisecond timestamp streams for 60, 90, 120, 144 and 165 Hz resolve to the same
  cadence as clean streams, and a 20-second jitter stream at 60/90/120/144/165 Hz keeps one divisor
  and averages within 2.5 FPS of its target.
- **SC-008**: The reveal commit gate uses the rAF timestamp; the storyboard values and completion
  still use elapsed time.

## Assumptions

- The browser delivers `requestAnimationFrame` at or near the display refresh rate when it can keep
  up; the estimator verifies this rather than assuming 90 Hz.
- The 1 ms tolerance in `isFrameDue` is the paint-skip rule; it is separate from the estimator's
  8% common-rate snap band, which also covers timestamp quantization and stays below the 165/180 Hz gap.
- Uncommon 75 and 100 Hz panels accept 37.5/50 FPS rather than a non-integer cadence; the even
  integer-vsync cadence is the approved priority.
- The constrained plan remains 30 FPS; no new 30/45/60 user setting is introduced.
- The separate cinematic engine and other raw loops keep their existing targets; only the shared
  adaptive loop and the reveal storyboard are in scope.
- The 2× density option remains a documented fallback and is not implemented or exercised by this
  task.
