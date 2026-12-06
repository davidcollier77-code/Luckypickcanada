# Feature Specification: Lucky Meter Spark Writing

**Feature Branch**: `freebuff/851578259f129238c4ad4e3d-spec-276`

**Created**: 2026-12-06

**Status**: Implementation in progress

**Input**: Owner review of the Spark finale: the existing 38 gold dust motes (18 constrained) are
not visibly recognizable as part of the finale — the sprite is roughly half a CSS pixel and the
meter scene is asleep by the time the Spark writes — and the message glyphs fade in rather than
reading as golden ink being written by the maple cursor.

## Scope

One focused change to the existing Spark writing moment. No message, typography, timing, spacing,
layout, tier, storage or selection change.

1. **Dust accompaniment.** Keep the existing `createParticleField` Points object, seed and counts,
   but give it a runtime soft radial sprite, a size derived from the canvas so a mote is a real
   5.5 CSS px sprite with a visible core, a writing-era lift/forward/widening envelope that raises
   the field into the upper band of the instrument, extra brightness, and a horizontal lean that
   follows the measured writing pen. Wake the settled scene for the writing window and hold it
   through the Spark's settling beat.
2. **Glyph ink wipe.** Replace the global `luckySkyChar` opacity/translate/scale fade for revealed
   glyphs with a directional left-to-right golden clip wipe of the same 300 ms, with a clipped wet
   edge at the ink front. Revealed glyphs keep their exact box, so no layout changes.

The maple cursor, its comet trail, the character schedule, the flourish, the hold, reduced motion,
the CSS fallback and the tier contract are unchanged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The dust is visibly part of the writing (Priority: P1)

As a visitor watching the Spark, I want the gold dust around the meter to rise and brighten while
the sentence is being written, so the finale reads as one lit event instead of a frozen instrument
under a typographic effect.

**Why this priority**: The dust already exists but is below the threshold of perception; making it
visible is the owner's first correction.

**Independent Test**: Capture the writing midpoint and the hold at 1440 × 900 and 390 × 844, then
measure the sprite's projected size, the number of distinct visible motes, their brightness and
their vertical/horizontal distribution.

**Acceptance Scenarios**:

1. **Given** the Spark is writing, **When** the midpoint frame is captured, **Then** at least 20 of
   the 38 motes (10 of 18 on the constrained tier) are distinct visible sprites, not a single-pixel
   column.
2. **Given** the writing has completed and the line is held, **When** the hold frame is captured,
   **Then** at least 14 of 38 motes (7 of 18) remain distinct and the field is still recognizably
   the same dust rather than a hard cut to nothing.
3. **Given** the lifted field, **When** its distribution is measured, **Then** at least six motes sit
   in the top 20 % of the stage, the horizontal span covers at least 80 % of the stage and no mote
   sits below 55 % of its height.
4. **Given** any viewport or device pixel ratio, **When** the field is drawn, **Then** the sprite is
   approximately 5.5 CSS px with a core of at least 2.5 CSS px.
5. **Given** the writing has finished and the hold has elapsed, **When** the meter settles, **Then**
   it returns to its existing sleeping behaviour.

### User Story 2 — The letters read as golden ink (Priority: P1)

As a visitor, I want each letter to appear as if a brush of gold ink is being pulled across the sky
by the maple leaf, instead of a soft fade.

**Why this priority**: The fade is the second correction and the line is the subject of the finale.

**Independent Test**: Inspect a revealed glyph mid-animation and confirm a partial clip (part of the
glyph visible, part hidden), a wet edge at the front, and unchanged glyph boxes.

**Acceptance Scenarios**:

1. **Given** a glyph is revealed, **When** 30–60 % of its 300 ms window has elapsed, **Then** a
   partial clip is visible and the remainder of the glyph is hidden.
2. **Given** the same glyph, **When** the wipe completes, **Then** the full glyph and its glow are
   released and nothing is permanently clipped.
3. **Given** any glyph state, **When** the line is measured, **Then** its boxes, wrapping and word
   reservation are identical to the current implementation.
4. **Given** reduced motion, **When** the message is presented, **Then** it appears complete with no
   wipe, no wet edge and no cursor.

### Edge Cases

- A refresh resumes mid-writing: already-written glyphs stay inert with no replay, and the probe's
  pen starts at the resumed glyph.
- The field's pen offset is bounded so the dust can never leave the stage.
- The scene may already have stopped when writing begins; the wake path must restart the surface
  without touching a failed surface.
- A constrained tier keeps 18 motes and adds no material, light, analyser or shader path.
- Resize during writing recomputes the sprite's world size from the new CSS height.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The dust MUST remain the existing `createParticleField` Points object with 38 (18
  constrained) motes, seed 23 and the existing drift.
- **FR-002**: During Spark writing the field MUST interpolate to a lifted, forwarded, widened and
  brightened writing pose, and MUST return to its authored resting pose afterwards.
- **FR-003**: The mote sprite MUST be a soft round sprite generated at runtime (no committed image
  asset) whose projected size is approximately 5.5 CSS px with a core of at least 2.5 CSS px.
- **FR-004**: The field MUST lean horizontally toward the live writing pen, bounded inside the
  stage.
- **FR-005**: The scene MUST wake for the writing window and hold for 2.8 s after writing ends
  before resuming its existing settle stop.
- **FR-006**: Revealed glyphs MUST use a left-to-right clip wipe over the existing 300 ms window,
  with a clipped wet edge at the front, and MUST NOT change layout.
- **FR-007**: The character schedule, cursor, comet trail, flourish, hold, message, typography,
  spacing, storage, selection, tier contract, fallback and reduced motion MUST be unchanged.
- **FR-008**: The PR MUST carry its Spec Kit artifacts and an exact QA scope declaration.

## Success Criteria *(mandatory)*

- **SC-001**: Midpoint captures at both viewports show at least 20/38 distinct motes (10/18
  constrained) with the sprite at 5.5 ± 1 CSS px and a core of at least 2.5 px.
- **SC-002**: Hold captures retain at least 14/38 (7/18) distinct motes.
- **SC-003**: At least six motes sit in the top 20 %, the horizontal span is at least 80 % and no
  mote sits below 55 % of the stage height.
- **SC-004**: Mid-wipe glyph captures show a partial clip, and the line's layout boxes match the
  committed baseline.
- **SC-005**: Focused suites, the full unit suite, TypeScript, the pre-submission gate and the
  production build pass, with combined output strictly below 495 MiB.

## Key Entities

- **Dust writing pose**: The blended lift, forward offset, scale, sprite size and intensity.
- **Writing probe**: The ref carrying `active`, `penX` and `progress` from the writer to the scene.
- **Ink wipe**: The clip-path keyframe and its wet-edge pseudo-element.

## Assumptions

- The existing Three.js meter scene and `createParticleField` remain the renderer.
- The 5.5 CSS px target is a projected size, independent of device pixel ratio.
- CI Visual QA remains authoritative for rendered composition.
