# Feature Specification: Lucky Meter render path and arrival bundle

**Feature Branch**: `freebuff/e98d6a2f5e27d7fc443546f5`

**Created**: 2026-12-11

**Status**: Implemented — pending owner review

**Input**: Owner direction: improve the whole Lucky Meter page on desktop and mobile in one
coordinated task, without reducing visual quality, animation smoothness or audio; use the existing
Resource-Readiness Hub and graphics architecture; keep one preparation period; do not add a second
wait at Start; verify with comparable Lighthouse laboratory runs and report before/after metrics.

## Context

The December 11 PageSpeed reports returned desktop 52 and mobile 53, with no CrUX field data. The
prior merged work (Spec 288) prepared audio, artwork and the responsive sky correctly, but the local
Lighthouse laboratory still reproduced a mobile score of 54. The investigation for this feature
found three independent causes in the render path, not in preparation:

1. `LuckyMeterStage` created the complete Three.js scene immediately in a mount timer. Creating it
   is the largest single task in the arrival (~4–5 s of blocking in the trace). Because it started
   before the server-rendered composition had been presented, a phone could not show the initial
   composition until that task released the main thread. Mobile TBT was ~2.0 s.
2. `Aurora` rebuilt four full-screen radial gradients and evaluated them at the full device pixel
   ratio on every frame. The layer is four low-frequency, soft light bands; the extra backing-store
   pixels cannot add detail to it.
3. `CosmicEventStage` (the celebration engine) and `LuckyMeterSkyWriting` (the finale) were static
   imports in the route bundle even though neither is mounted before Start.

The 3D scene is also the readiness gate for the complete composed arrival, so LCP remains around
5 s in the simulated mobile laboratory. Removing that gate would change the authored arrival; this
feature does not do so.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The arrival shows its first composition sooner (Priority: P1)

A visitor opens `/lucky-meter` on a phone. The server-rendered meter composition and the resting
leaf pile are presented before the Three.js scene starts its one long creation task. The visitor
sees the designed scene, then the same arrival, with less main-thread blocking.

**Why this priority**: This is the largest measured bottleneck and the only change that produced a
repeatable lighthouse improvement.

**Independent Test**: Run the mobile Lighthouse profile against a production build on the same
machine and compare TBT, FCP and the score with the baseline build.

**Acceptance Scenarios**:

1. **Given** a cold direct visit, **When** the document has painted, **Then** the scene is created
   after two animation frames, not in the first mount task.
2. **Given** React Strict Mode's first throw-away mount, **When** the component unmounts before the
   two frames run, **Then** both frames and the creation timer are cancelled and no WebGL context
   is created.
3. **Given** the normal arrival, **When** Start is pressed, **Then** no new loading screen, modal
   or preparation wait appears.

---

### User Story 2 — The Aurora looks the same and costs less (Priority: P1)

The soft aurora behind the meter keeps the same colour, gradient falloff, placement and motion,
while its per-frame drawing no longer rebuilds gradients or renders at unnecessary density.

**Independent Test**: Compare screenshots of the arrival at the same viewport before and after, and
read the wisp geometry: the sprite uses the same 1 / 0.4 / 0 endpoints and the same radial mapping.

**Acceptance Scenarios**:

1. **Given** any viewport, **When** the aurora draws, **Then** each wisp is a cached 256 px sprite
   blitted with the frame's position, rotation, size and opacity.
2. **Given** a high-density display, **When** the aurora backing store is created, **Then** it is
   CSS resolution; the browser's bilinear filtering reproduces the soft gradient.
3. **Given** reduced motion, **When** the aurora paints, **Then** it still paints its authored
   static composition.

---

### User Story 3 — The route carries only what the arrival needs (Priority: P2)

The celebration engine and the finale writing load when their components mount, after Start, not
as part of the initial route bundle.

**Independent Test**: Compare the initial script transfer size and confirm neither component is
mounted during the arrival.

**Acceptance Scenarios**:

1. **Given** the arrival, **When** the route scripts load, **Then** the celebration and finale
   chunks are not requested.
2. **Given** a completed reading, **When** the celebration or finale mounts, **Then** its chunk
   loads then and renders normally.

---

### User Story 4 — The experience is not reduced (Priority: P1)

The visitor receives the same 3D wheel, lighting, reflections, materials, particles, animation
cadence and complete sound set as before.

**Independent Test**: Review the diff and spot-check the arrival, breeze, Start and finished states.

**Acceptance Scenarios**:

1. **Given** the change set, **When** the renderer is inspected, **Then** MSAA, resolution, DPR,
   particle counts, lights, reflections, shaders and cadence are unchanged.
2. **Given** the sound set, **When** Start is pressed, **Then** every cue, volume, sequence and
   timing is unchanged and preparation still happens before Start.

### Edge Cases

- A browser without a 2D canvas context: the aurora skips the sprite and keeps its canvas inert;
  the 3D scene fallback is unchanged.
- A hidden tab or a cancelled navigation before the two frames: all scheduled frames and timers
  are cancelled; no context is created.
- A slow device where the scene takes longer than the authored arrival: the existing readiness
  gate and fallback still own the reveal; this feature adds no new clock.
- A direct visit with a restored finished reading: the dynamic components mount only when their
  existing conditions are true.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `LuckyMeterStage` MUST defer scene creation until after two animation frames and
  MUST cancel both frames and the timer on unmount.
- **FR-002**: `Aurora` MUST cache each wisp gradient as one offscreen sprite and blit it under the
  frame transform, preserving the original geometry, endpoints and opacity.
- **FR-003**: `Aurora` MUST render its backing store at CSS resolution (ratio 1) on every display;
  sharp layers keep their own ratio.
- **FR-004**: `CosmicEventStage` and `LuckyMeterSkyWriting` MUST be dynamically imported and loaded
  only when mounted; they MUST remain absent from the initial route scripts.
- **FR-005**: The renderer quality, MSAA, canvas resolution and DPR, particle counts, lighting,
  reflections, materials, shaders and animation cadence MUST NOT change.
- **FR-006**: Audio sources, cue set, volume, sequence, timing and the single preparation period
  MUST NOT change; no new preloader, renderer or runtime may be added.
- **FR-007**: The Resource-Readiness Hub and the existing graphics runtime remain the only
  preparation and frame systems.
- **FR-008**: No new loading screen, modal or wait may appear when Start is pressed.

### Key Entities

- **Arrival composition**: the server-rendered meter, sky, dock and Start gate; it must paint
  before the scene creation task.
- **Wisp sprite**: a 256 × 256 offscreen radial-gradient image reused for every Aurora frame.
- **Deferred route chunk**: the celebration and finale modules loaded by `next/dynamic`.

## Success Criteria *(mandatory)*

- **SC-001**: Local mobile Lighthouse median score at least 63 (baseline 54); observed 66 across
  four valid runs (60, 63, 69, 70) on the original base. On the final base (current main plus this
  task) the observed range is 73–83 against 72–73 without the changes.
- **SC-002**: Mobile total blocking time at most 1.0 s (baseline ~2.0 s); observed 490–1,010 ms,
  median 650 ms on the original base (three of four runs at or below 1.0 s), and 710–1,720 ms against
  1,690–2,020 ms on the final base.
- **SC-003**: Mobile first contentful paint stays at or below 1.2 s; observed 1.2 s.
- **SC-004**: Initial script transfer at most 500 KB; observed 496 KB on the original base and
  487 KB on the final base (from 521 KB and 500 KB).
- **SC-005**: Pressing Start produces no loading screen, no console errors and a completed reading.
- **SC-006**: The arrival, breeze and finished states remain visually equivalent in a mobile
  screenshot review; the only intended pixel-level difference is the Aurora's resampling.
- **SC-007**: Local desktop Lighthouse remains at its fast baseline (97–100); the PageSpeed desktop
  52 could not be reproduced in this environment.

## Out of Scope

- Changing the authored arrival timing, the leaves, the Start gate or the 3D scene's quality.
- Disabling MSAA, lowering the 3D canvas resolution or DPR, reducing particles, or changing audio.
- Changing preparation priorities, the responsive sky, the artwork reuse or the hub contract.
- Fixing the PageSpeed desktop 52, which this environment cannot reproduce.
- Physical Samsung A17, Mali-G68, thermal and audible verification (unavailable here).
