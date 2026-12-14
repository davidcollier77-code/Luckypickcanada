# Feature Specification: The complete live Lucky Meter on every screen

**Feature Branch**: `fix/lucky-meter-live-instrument`

**Created**: 2026-12-14

**Status**: Implemented on this branch; verification recorded in `tasks.md` and the pull request.

**Input**: Owner direction: restore the complete, correctly functioning premium 3D Lucky Meter on
mobile, tablet and desktop. The same instrument and reveal must appear on all three; only responsive
sizing and positioning may change. The five-second `stageFallbackLocked` timer in
`components/DailyResonance.tsx` must not turn a slow but working scene into a permanent CSS meter,
and the fix must not be a longer timeout. Reuse the Resource-Readiness Hub and the existing page
preload sequence, keep a complete fallback only for genuine WebGL unavailability, rendering failure
and context loss, and verify the live Three.js renderer and the synchronized reveal at
representative screen sizes.

## Context

Two elapsed-time limits and one capability-gated tier can replace the production instrument:

1. `components/DailyResonance.tsx` starts a 5,000 ms timer at mount. When `onReady` has not arrived,
   it sets `stageFallbackLocked`, which reaches `LuckyMeterStage` as `forceFallback`. That prop
   skips scene creation entirely, or disposes a scene that is already initializing through the
   effect's cleanup, and reports the complete CSS composition for the rest of the visit.
2. `app/lib/lucky-meter/meter-scene.js` arms a 3,000 ms first-frame watchdog after the surface
   starts. If the first rendered frame takes longer than that — a WebGL programme compile, a slow
   software host, a loaded phone — it stops the surface and reports `onUnavailable`, which is also
   permanent.
3. `resolveRenderQuality({ renderSurface })` required six or more threads and a canvas that fits
   2.2 MP at native density for the `high` profile. Every other device received `balanced`, which
   removes two of the four lights, the shadows, the coated well and part of the geometry. A saved
   surface also still honoured the constrained floor, so Save-Data, a 4 GB memory hint or a
   two-thread hint could reduce the instrument to one light.

Measured on this branch's production build in the repository's SwiftShader environment at
390 × 844: the complete scene reported ready at **13,051 ms** after mount. The 5,000 ms lock and the
3,000 ms watchdog would both have forced the CSS meter before that frame existed.

## Scope boundaries

In scope:

- Remove every elapsed-time path that can replace the live scene with the CSS meter.
- Keep the complete fallback for no WebGL, a rejected scene, a frame exception and context loss.
- A restored WebGL context returns the canvas only after a newly produced and presented frame.
- Make the measured canvas select drawing-buffer density only; the complete high-tier composition
  is granted on every screen category and hardware hint.
- Update the focused tests and the graphics contract documents to the corrected contract.
- Browser verification of the live renderer and the completed reading at phone, tablet and desktop
  sizes.

Out of scope:

- No geometry, material, lighting, shader, particle or effect redesign; no change to the colour
  palettes, the twelve seasonal chambers, the reveal storyboard, the audio set, persistence, the
  tier or number selection, accessibility or reduced-motion behaviour.
- No new preloader, renderer, animation clock, dependency or asset.
- No visual-regression baseline change.
- No entry-layer change; its readiness gate and 340 ms fade stay as merged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The complete instrument appears on a slow start (Priority: P1)

A visitor opens `/lucky-meter` on a phone. The Three.js scene takes several seconds to compile and
produce its first frame. The page keeps the complete CSS composition as the first paint, then hands
over to the full 3D instrument when the canvas has actually presented. No timer replaces it.

**Independent Test**: Load the production build with software WebGL and confirm
`data-meter-renderer="three"` and the CSS fallback removed after a first ready time beyond five
seconds.

**Acceptance Scenarios**:

1. **Given** a working scene that needs more than five seconds, **When** it presents its first
   frame, **Then** the canvas becomes visible and the CSS fallback is removed.
2. **Given** a working scene that needs more than three seconds for its first frame, **When** the
   frame is produced, **Then** no watchdog stops the surface.
3. **Given** no WebGL support, **When** the scene cannot be created, **Then** the complete CSS
   meter is the final renderer and the introduction still runs.
4. **Given** a frame exception or a lost context, **When** it is reported, **Then** the complete CSS
   meter returns until a restored context has presented a new frame.

### User Story 2 - One instrument on phone, tablet and desktop (Priority: P1)

A visitor on a phone, a tablet and a desktop receives the same banner, gold housing, twelve glass
chambers, medallion, spout, vessel, plaques and effects. Only the stage's responsive scale and the
drawing-buffer density differ.

**Independent Test**: Load the finished reading at 390 × 844 DPR 3, 820 × 1180 DPR 2 and
1440 × 900 DPR 2 and compare the renderer, the chamber count and the composition.

**Acceptance Scenarios**:

1. **Given** any of the three sizes, **When** the scene resolves its quality, **Then** it receives
   the complete high-tier composition.
2. **Given** a 4 GB or two-thread device hint, **When** the canvas is measured, **Then** the detail
   is unchanged and only the density ladder applies.
3. **Given** a large canvas, **When** its native density exceeds the 2.2 MP budget, **Then** the
   drawing buffer steps down and no light, shadow, material or effect is removed.

### User Story 3 - One synchronized reveal (Priority: P2)

The wheel slows and stops on the selected chamber. The percentage reaches the stored result. The
colour name, the colour plaque, the vessel's liquid and the number plaque all show the same reading,
and the number arrives in its own plaque.

**Independent Test**: Walk one live reveal, then compare the wheel angle with the selected index,
the DOM percentage with the stored percentage, the colour id and name with the stored colour, and
the number in the plaque with the stored number.

**Acceptance Scenarios**:

1. **Given** the reveal has landed, **When** the angle is read, **Then** it equals
   `225 − index × 30` degrees and does not change again.
2. **Given** the reveal completed, **When** the reading is read, **Then** the colour id, colour
   name, chip, vessel hue and lucky number match the stored result.
3. **Given** the selected colour is dark, **When** the vessel fills, **Then** its liquid and rim
   use that hue rather than the authored crystal tint.

### Edge Cases

- A scene that takes longer than any former limit: still allowed to present.
- A context lost after the reveal, then restored: the CSS meter holds until a new frame is
  presented.
- A canvas with no measurable size: keeps the viewport decision, as before.
- A visitor with reduced motion: still receives the complete instrument, presented calmly.
- Midnight rollover: unchanged; it clears the reading without arming a fallback.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: No elapsed-time limit may replace a working or still-initializing 3D scene with the
  CSS meter.
- **FR-002**: `onReady` MUST require a produced frame and its presentation, not module loading,
  resource download or surface creation.
- **FR-003**: The complete CSS meter MUST remain the fallback for no WebGL, a rejected scene, a frame
  error and context loss.
- **FR-004**: A restored context MUST NOT retire the fallback before a new frame is presented.
- **FR-005**: A measured canvas MUST receive the complete high-tier composition on every screen;
  only its drawing-buffer density may step down.
- **FR-006**: Pointer type, screen category, memory hints and core count MUST NOT remove visual
  detail from the metered scene.
- **FR-007**: The introduction MUST still reveal the instrument and the leaf layer together, after
  the entry layer starts leaving.
- **FR-008**: The wheel, percentage, colour plaque, vessel hue and number plaque MUST show the same
  stored reading.
- **FR-009**: The four seasonal palettes, their twelve colours, the selection, tier and persistence
  logic MUST NOT change.
- **FR-010**: Audio, reduced motion, context-loss recovery, Home, Share and the closing note MUST
  keep working.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 390 × 844 DPR 3, 820 × 1180 DPR 2 and 1440 × 900 DPR 2 the production build
  reports `data-meter-renderer="three"`, no fallback element, and a canvas drawing buffer of at
  least 2× the CSS size where the budget allows.
- **SC-002**: A first ready time beyond five seconds still yields the live canvas (measured 13,051 ms
  on the software host).
- **SC-003**: The wheel angle, percentage, colour and number at the end of a live reveal all match
  the stored reading.
- **SC-004**: The reading is inside the instrument at every size, with no horizontal overflow.

## Assumptions

- The browser can create a WebGL context; when it cannot, the complete CSS meter is the correct
  outcome and is covered by existing tests.
- The measured density ladder and the runtime frame monitor remain the only performance
  adaptations; hardware detail parity is the owner's requirement.
- Physical-device frame time and GPU thermals are outside this environment and remain outstanding.
