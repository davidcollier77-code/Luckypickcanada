# Feature Specification: Lucky Meter Page Composition and Containers

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487`

**Created**: 2026-12-04

**Status**: Draft

**Input**: Owner instruction: "Refine the Lucky Meter's overall page composition and containers to create a more premium, cohesive and carefully balanced presentation on both mobile and desktop. Pay particular attention to the spacing above the meter because the visual effects need sufficient room to appear. Position the overall composition slightly lower on the page without pushing it excessively down. Balance the upper effects area, main wheel and lower components so the page feels deliberate and visually cohesive. Refine the containers to achieve the premium, rounded, dimensional and polished appearance demonstrated in the reference images. The colour bar, Lucky Number area, message presentation and supporting containers should feel like parts of the same carefully designed experience rather than unrelated elements. Mobile and desktop must each receive deliberate attention. Preserve the Milky Way background, all functionality, component behaviour, DOM structure and test hooks. Keep this PR focused on page composition and containers."

## Scope

This specification covers the Lucky Meter page shell and its containers only. The wheel's
dimensional construction, the supporting component redesign, the Little Spark finale and any
animation or audio refinement belong to their own later features and are out of scope.

## Context

The Lucky Meter is one centred column: the corner controls (countdown, Home, Share), the Spark's
written line, the three-dimensional instrument, its colour bar and Lucky Number destinations, and
the closing note. The instrument itself is a Three.js scene built from `meter-layout.js` and has
just been rebuilt; its materials, chambers and assembly are not part of this work.

Two page-level problems remain visible in a browser at the committed sizes:

1. The phone composition grows with the viewport's height only by accident, and at 320 × 568 the
   colour bar is pushed below the fold.
2. The corner controls, the written band and the closing note are three unrelated treatments, so
   the page reads as separate pieces rather than one designed experience.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The page reads as one deliberate composition (Priority: P1)

As a visitor, I see the corner controls, the written line, the instrument and the closing note
arranged as one balanced column with consistent breathing room, so the page feels designed as a
whole rather than assembled from parts.

**Why this priority**: The owner's primary request is the overall composition.

**Independent Test**: Render the finished page at 390 × 844 and 1440 × 900 and confirm the blocks
are ordered, evenly spaced and inside the viewport with no horizontal overflow.

**Acceptance Scenarios**:

1. **Given** a finished reading on a phone, **When** the page is shown, **Then** the corner
   controls stop above the written band, the band above the instrument and the instrument above its
   two destinations, with one consistent beat between them.
2. **Given** a finished reading on desktop, **When** the page is shown, **Then** the same column is
   centred with the instrument as the visual anchor and the closing note below it.

### User Story 2 — Mobile reserves the effects area without clipping (Priority: P1)

As a visitor on a phone, I see enough space above the instrument for the meteor, lightning and
fireworks, the composition sits slightly lower, and both results remain inside the viewport even
on a short phone.

**Why this priority**: The owner names the effects area and both viewport sizes explicitly.

**Independent Test**: Measure the composition at 320 × 568, 360 × 640, 390 × 844, 412 × 915 and
430 × 932 and confirm the two destination panels are inside each viewport and the page does not
scroll sideways.

**Acceptance Scenarios**:

1. **Given** a 390 px or wider phone, **When** the finished reading is shown, **Then** the
   composition is slightly lower than before and the band above the instrument is preserved.
2. **Given** a short phone, **When** the finished reading is shown, **Then** the instrument is
   scaled from the remaining width so the colour bar and the Lucky Number stay above the fold.

### User Story 3 — The containers belong to one family (Priority: P2)

As a visitor, I see the corner controls, the written band and the closing note finished with the
same rounded, dark-enamel-inside-gold-hairline treatment, so they feel like parts of the same
experience as the instrument.

**Why this priority**: The owner names the containers as a cohesion problem.

**Independent Test**: Inspect the corner controls and the closing note at both sizes and confirm
one shared chip height, radius, hairline and typography rhythm.

**Acceptance Scenarios**:

1. **Given** a finished reading, **When** the corner controls appear, **Then** the countdown, Home
   and Share share one height, radius, hairline and padding rhythm.
2. **Given** the end of the page, **When** the closing note appears, **Then** it is a rounded panel
   of the same family rather than loose text.

### Edge Cases

- A refresh that restores a finished reading paints the same composition as a live run.
- Reduced motion keeps the complete composition; nothing is hidden and no new animation is added.
- The idle (no result) state keeps its own reserved height so Start is never clipped.
- A landscape phone below 561 px of height keeps its existing composition; this feature does not
  re-time it.

## Requirements *(mandatory)*

- **FR-001**: The page MUST keep one centred column whose order is the corner controls, the
  written band, the instrument, the colour bar and Lucky Number destinations, then the closing
  note, at every viewport size.
- **FR-002**: On phones, the band above the instrument MUST be reserved from the viewport height,
  and the finished composition MUST sit slightly lower than before on phones of 390 px and wider.
- **FR-003**: On short phones, the instrument MUST be scaled from the remaining width so the
  colour bar and the Lucky Number remain inside the viewport, with no horizontal overflow.
- **FR-004**: The corner controls (countdown, Home, Share), the written band and the closing note
  MUST share one container language: rounded, dark enamel inside a warm gold hairline, with one
  consistent chip height and padding rhythm.
- **FR-005**: The written band MUST gain a soft, boxless field that seats the line and the Spark
  without drawing a visible card.
- **FR-006**: The Milky Way artwork, the Aurora, the seasonal palettes, the selection and reveal
  behaviour, the audio, the persistence and every existing test hook MUST be unchanged.
- **FR-007**: No element may be added to or removed from the composition, and no component may be
  replaced; containers keep their existing hooks and text.
- **FR-008**: Tablet and desktop MUST keep the same column, growing only the instrument; the
  495 MiB production build limit still applies.

## Success Criteria *(mandatory)*

- **SC-001**: The responsive composition suite passes at desktop, tablet, landscape phone, 320 px
  and the four phone widths, with both destinations inside each viewport and no horizontal
  overflow.
- **SC-002**: The full unit suite, `tsc --noEmit` and `./freebuff-verify.sh --pre-submit` pass.
- **SC-003**: The production build is measured and remains strictly below 495 MiB.
- **SC-004**: A rendered before/after capture shows the same column, the reserved band above the
  instrument and the unified container family at phone and desktop sizes.

## Assumptions

- The reference images remain construction references only; no palette, artwork or copy is copied
  or changed.
- The instrument's world-space framing stays the single source of alignment; only the page shell
  and the CSS containers change.
- No committed screenshot baseline covers the meter, so no visual baseline is updated.
