# Feature Specification: Lucky Meter Core Cinematics

**Feature Branch**: `freebuff/851578259f129238c4ad4e3d-spec-275`

**Created**: 2026-12-06

**Status**: Implemented; current-head CI verification pending

**Input**: Owner review of a recorded Lucky Meter run, with three requested corrections: a smoother,
more natural wheel spin and deceleration; a recognizable Canadian 11-point maple leaf as the large
central medallion with a dimensional gold finish and a convincing flip; and the Lucky Number itself
travelling visibly from its chamber into the plaque instead of a blank gold tile.

## Scope

PR 1 of a two-pull-request refinement. It changes only the production meter scene and its pure
motion modules:

1. **Wheel motion.** Replace the `1 − (1−t)⁵` dial curve with a kinematic profile (short spin-up,
   sustained sweep, decelerating settle) and remove the scene's second, frame-rate-dependent
   wheel smoothing pass. The reveal's own elapsed-time sampler stays the single clock.
2. **Central medallion.** Give the large centre maple leaf a Canadian 11-point silhouette, a
   shared-relief gold construction (bevel, dome, cupped lobes), a recessed enamel inlay, raised gold
   veins derived from the outline, and a pure flip profile with anticipation, weight and settle.
3. **Number transfer.** Make the numeral plane sit clearly in front of the plate's true bevelled
   front face, fill the plate, and stay the brightest element while the plate's glow and halo are
   held below it. The transfer path, destination and timing are unchanged.

The small external pointer leaf and the falling arrival leaves keep their existing outlines and
animations. Pointer selection, tier contracts, storyboard timings, storage, daily-use rules,
accessibility and reduced motion are unchanged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — A wheel that accelerates and settles like a mechanism (Priority: P1)

As a visitor, I want the wheel to keep turning through the middle of its spin and then slow
convincingly into the selected chamber, instead of racing to its answer and creeping.

**Why this priority**: The wheel is the first sustained motion of the ritual and its timing is the
clearest defect in the reviewed recording.

**Independent Test**: Sample `dialEase` and `sampleColourSpin` at 30, 60 and 120 Hz and compare the
angle at the same wall-clock time; inspect the curve's sustained middle and short decelerating tail.

**Acceptance Scenarios**:

1. **Given** the wheel window, **When** half the window has elapsed, **Then** roughly half of the
   total sweep has been covered — not more than two thirds.
2. **Given** the final 15 % of the window, **When** it elapses, **Then** it covers a small,
   continuously decelerating part of the sweep.
3. **Given** any display refresh rate, **When** the reveal samples the wheel, **Then** the same
   elapsed time produces the same angle and the exact landing.
4. **Given** the landing frame, **When** the wheel stops, **Then** the selected colour is under the
   fixed 7:30 pointer and the five full turns are intact.

### User Story 2 — A medallion that reads as a struck Canadian maple leaf (Priority: P1)

As a visitor, I want the large centre leaf to look like a real Canadian maple leaf medal, with a
solid gold body, believable lighting and a weighted flip.

**Why this priority**: The centre medallion is the identity of the meter and currently reads as a
flat cut-out with an irregular silhouette.

**Independent Test**: Inspect the shared outline and flip helpers, and render the production scene
at the existing desktop and mobile viewports.

**Acceptance Scenarios**:

1. **Given** the medallion outline, **When** its points are measured, **Then** it has exactly one
   apex and five balanced lobe pairs (11 points) and is symmetric around the vertical.
2. **Given** the flip window, **When** progress runs 0 → 1, **Then** the blade winds back, turns
   through π, lifts and shrinks to its resting ornament position, and ends exactly at that pose.
3. **Given** any tier, **When** the medallion is built, **Then** it uses the shared wheel finish
   family and the shared relief machinery, with no new material path below the high tier.

### User Story 3 — The number itself travels (Priority: P1)

As a visitor, I want to watch the actual Lucky Number move from its chamber into the plaque, rather
than a blank gold tile with the number appearing only at the end.

**Why this priority**: The transfer is the moment the reading becomes concrete; the recorded run
shows the wrong object as the focal point.

**Independent Test**: Check the token's layer geometry (the numeral plane's Z against the plate's
extruded front face) and the presence curve across the transfer window.

**Acceptance Scenarios**:

1. **Given** the token's construction, **When** its layers are measured, **Then** the numeral plane
   sits clearly in front of `depth + bevel`, the plate's real front face.
2. **Given** the middle of the flight, **When** the token is drawn, **Then** the numeral is fully
   opaque while the plate's emissive and halo are well below it.
3. **Given** the end of the transfer, **When** the trail is sampled, **Then** it has faded before
   the plaque so no ghost is left beside the settled number.

### Edge Cases

- Reduced motion jumps every scalar to its target; the new helpers must remain finite and exact.
- A paused tab resumes with a large elapsed gap; the frame delta is clamped, never unbounded.
- The constrained tier must not gain a physical material, extra light, analyser or shader path.
- The medallion's back face is seen after the flip and keeps its mirrored gold veins.
- A stored reading restored on refresh jumps to the settled state; nothing replays.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `dialEase` MUST sustain velocity through the middle of the window and decelerate to an
  exact landing at 1, without overshoot.
- **FR-002**: `sampleColourSpin` MUST remain a pure function of elapsed time and keep five turns,
  twelve segments, the 225° pointer and the never-reveal-before-landing rule.
- **FR-003**: The meter scene MUST NOT apply a second per-frame smoothing pass to `wheelAngle` or to
  the leaf-exit progress.
- **FR-004**: Remaining per-frame smoothing MUST be a function of real elapsed seconds, with the
  frame delta clamped.
- **FR-005**: The medallion MUST use a Canadian 11-point outline and the shared maple-relief
  construction, with a recessed enamel inlay and outline-derived raised veins.
- **FR-006**: The medallion's flip MUST be a pure function of the storyboard's leaf-exit progress
  with anticipation, a weighted turn and a damped settle, ending exactly at π, 0.37 lift and 0.55
  scale.
- **FR-007**: The numeral plane MUST sit in front of `plate.depth + plate.bevel` and fill the
  plate's face.
- **FR-008**: During the transfer the numeral MUST be fully opaque while the plate's emissive and
  halo stay below it; the trail MUST be gone before the plaque.
- **FR-009**: The external pointer leaf, the falling leaves, the tier contract, the storyboard
  timings, storage, selection and reduced-motion behaviour MUST be unchanged.
- **FR-010**: The PR MUST carry its three Spec Kit artifacts and an exact QA scope declaration.

## Success Criteria *(mandatory)*

- **SC-001**: The wheel covers 50–68 % of its sweep by the halfway point and a 2–8 % tail in the
  final 15 % of the window, with an exact landing.
- **SC-002**: The medallion outline measures 11 tips, symmetric, 1.55–1.85 wide and 1.55–1.85 tall.
- **SC-003**: The numeral plane's clearance above the plate's front face is at least 0.005 world
  units, and it is larger than the plate's height.
- **SC-004**: Across the whole flight the numeral opacity is 1 and the plate emissive is at most
  0.33.
- **SC-005**: Focused suites, the full unit suite, TypeScript, the pre-submission gate and the
  production build all pass, with combined production output strictly below 495 MiB.

## Key Entities

- **Dial profile**: The normalised rotation curve for the 4,400 ms wheel window.
- **Medallion flip**: The pure turn/lift/scale/tilt/glint profile over the 900 ms leaf exit.
- **Number token**: The plate and numeral-plane layering, and its in-flight presence curve.
- **Frame delta**: The clamped elapsed seconds used by every remaining smoothing pass.

## Assumptions

- The existing Three.js/WebGL meter scene, shared material library, light rig and runtime remain the
  production renderer.
- The owner's recorded review is the visual reference; the repo has no committed recording.
- CI Visual QA remains authoritative for rendered composition; local Playwright availability is
  reported honestly.
