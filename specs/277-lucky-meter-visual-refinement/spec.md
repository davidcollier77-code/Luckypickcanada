# Feature Specification: Lucky Meter Visual Refinement

**Feature Branch**: `freebuff/ed32cd41a1036d4c2ff98f46`

**Created**: 2026-12-06

**Status**: Implementation in progress

**Input**: Owner review of the live Lucky Meter with two phone screenshots. The owner asked for one
cohesive refinement of four existing areas — the central maple leaf, the introduction
choreography, the Lucky Colour plaque, and the magical Lucky Number transfer — without redesigning
the meter, changing any selection or changing any post-Start timing.

## Production investigation (before any artwork change)

The owner stated the screenshots were taken on their own phone and show what they actually see, so
they were treated as valid evidence rather than a stale cache.

- **Production 3D path.** Chromium at 390 × 844 against `https://luckypickcanada.ca/lucky-meter`
  reported `data-meter-renderer="three"`, mounted no fallback, and rendered the red enamel
  Canadian 11-point medallion at the wheel centre. The 3D medallion is therefore already the
  genuine flag leaf and is **not** changed by this feature.
- **Production fallback path.** The same page in a Chromium context with WebGL disabled reported
  `data-meter-renderer="fallback"` and drew `.lucky-meter-fallback__leaf` through the 20-point
  `CSS_LEAF_CLIP` polygon: a gold generic star, matching the owner's screenshot exactly. The
  fallback pointer was the same 20-point star.
- **Conclusion.** The owner's device receives the complete CSS fallback composition (WebGL
  unavailable, blocked, or context lost). The offending generic star is the fallback silhouette,
  and that is the artwork this feature corrects. The fallback must remain the honest, complete
  composition for a device where the 3D scene cannot run.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — One recognizable maple leaf everywhere (Priority: P1)

As a visitor, whichever renderer my device receives, the meter's centre and pointer must show the
same recognizable Canadian maple leaf rather than a generic starburst.

**Why this priority**: The leaf is the identity of the instrument, and the owner's device sees the
fallback. This is the reported defect.

**Independent Test**: Render the CSS fallback and the 3D stage, inspect the centre and pointer
silhouettes, and confirm both are derived from the one shared Canadian outline with eleven points.

**Acceptance Scenarios**:

1. **Given** the CSS fallback is active, **When** the centre leaf and the pointer are inspected,
   **Then** both use the shared 11-point Canadian maple silhouette with ten notches, not the
   20-point star.
2. **Given** any viewport, **When** the fallback is drawn, **Then** the silhouette keeps the
   flag leaf's compact aspect and is not stretched.
3. **Given** the 3D scene is active, **When** the medallion is inspected, **Then** its artwork,
   red enamel, gold veins and flip are unchanged.

### User Story 2 — A deliberately composed arrival (Priority: P1)

As a visitor arriving at the page, I want the leaves, the instrument, its light and the Start
control to feel like one magical arrival, not separate pieces loading.

**Why this priority**: The owner explicitly asked that the instrument arrive and settle as a
complete composition before Start is presented.

**Independent Test**: Reload the page at 390 × 844 and 1440 × 900, capture the intro at several
times, and verify the instrument is fully composed while the pile rests, the light blooms with the
breeze, and Start appears only after the composed arrival.

**Acceptance Scenarios**:

1. **Given** the first paint, **When** the leaves fall into the pile, **Then** the instrument fades
   and settles into place in the same window, not later.
2. **Given** the pile has landed, **When** the hold begins, **Then** the instrument is complete,
   still and legible, and the warm light behind it is settled.
3. **Given** the breeze lifts the pile, **When** the last leaf leaves, **Then** the light blooms
   once with the gust and returns to rest before Start appears.
4. **Given** the arrival is over, **When** the quiet beat ends, **Then** Start fades and lifts into
   place exactly once.
5. **Given** reduced motion, **When** the page loads, **Then** the instrument and Start are
   presented without an entrance animation and the leaves remain static.
6. **Given** any arrival timing, **Then** every intro duration comes from the storyboard's one set
   of intro constants; no component keeps a private copy.
7. **Given** Start has been pressed, **Then** every post-Start storyboard anchor is unchanged.

### User Story 3 — A readable Lucky Colour plaque (Priority: P2)

As a visitor on a phone, I want the gold plaque under the bowl to show the full colour name and its
season comfortably, so I can read the reading without squinting.

**Why this priority**: The current plaque is 1.16 × 0.25 world units and the DOM text is forced to
8.6 px and 6.7 px inline; the longest names compete with the season in one line.

**Independent Test**: Render all 48 seasonal colour names and their seasons at 320, 390, 412 and
820 px wide and confirm no name is truncated, no text collides with the engraved caption, and the
plaque stays inside the stage.

**Acceptance Scenarios**:

1. **Given** any of the 48 colour names, **When** the plaque is presented at 320 px, **Then** the
   whole name is visible with no ellipsis and no clipping.
2. **Given** the same reading, **When** the season is presented, **Then** it is legible on its own
   line with the colour chip, clear of the engraved "YOUR LUCKY COLOUR" caption.
3. **Given** the plaque grows, **When** the bowl, stand, spout and wheel are inspected, **Then**
   they are unchanged and no geometry overlaps.
4. **Given** a desktop or tablet viewport, **When** the plaque is presented, **Then** it scales with
   the stage and stays concise rather than becoming oversized.

### User Story 4 — A visible magical transfer (Priority: P2)

As a visitor, I want to see the Lucky Number carried to its plaque along a real illuminated path,
with the travelling numeral as the focus and a clean hand-off into the plaque.

**Why this priority**: The scene already computes `beam` progress but no mesh draws it; the number
currently disappears before the plaque's DOM value appears.

**Independent Test**: Run the complete reveal and capture the transfer at several progress points;
confirm a continuous light path grows from the selected cup to the plaque, the numeral is the
brightest moving object, the plaque receives it, and the number is readable every frame of the
hand-off.

**Acceptance Scenarios**:

1. **Given** the transfer begins, **When** the token leaves the selected cup, **Then** an
   illuminated path extends from that cup along the existing transfer curve to the token's head.
2. **Given** the middle of the transfer, **When** the frame is inspected, **Then** the numeral is
   fully opaque and the carrier plate and halo stay subordinate to it.
3. **Given** the token reaches the plaque, **When** the 700 ms settle runs, **Then** the numeral
   stays legible in the recess and the plaque's own light rises.
4. **Given** the settle ends, **When** the DOM value mounts, **Then** the 3D numeral is removed in
   the same frame with no blank gap and no double number.
5. **Given** reduced motion or the CSS fallback, **Then** the reading still appears complete and
   no new animation is required.
6. **Given** the complete transfer, **Then** its 2,200 ms window, 700 ms settle and every
   storyboard anchor are unchanged.

### Edge Cases

- A device with WebGL unavailable or a lost context keeps the fallback; it must show the genuine
  maple and a complete reading, not a generic star.
- A restored reading skips the intro and must not replay the arrival animation.
- A resize during the intro re-composes the leaves but must not restart the instrument's arrival.
- A very narrow phone (320 px) must keep the plaque text inside the gold frame and the stage.
- The transfer may be interrupted by a refresh; the existing resume behaviour is unchanged.
- The reduced-motion path presents the complete result with no beam, no token and no entrance.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The CSS fallback's centre leaf and pointer MUST use one CSS polygon derived from
  `CANADIAN_MAPLE_OUTLINE`; the 20-point star polygon MUST be removed.
- **FR-002**: The 3D medallion's silhouette, enamel, veins and `medallionFlip` MUST be unchanged.
- **FR-003**: Every intro duration MUST come from one authoritative source: the storyboard's intro
  constants consumed by the arrival module. No duplicate leaf/breeze/hold constants may remain.
- **FR-004**: The instrument MUST fade and settle into place during the pile's assembly window,
  hold complete while the pile rests, and receive one warm light bloom with the breeze.
- **FR-005**: Start MUST appear only after the leaves have cleared and the composed arrival has
  settled, using the existing `startDelayMs` beat.
- **FR-006**: Reduced motion MUST present the instrument and Start without the entrance animation
  and keep the leaves static.
- **FR-007**: The Lucky Colour plaque's gold frame MUST be enlarged (not the bowl, stand or spout)
  and its DOM text MUST be re-laid out with responsive, legible type that shows the full name and
  the season without truncation at 320 px.
- **FR-008**: The transfer MUST draw a visible illuminated path along the existing
  `numberTransferPath`, growing with `beam`, and MUST NOT add a renderer, dependency or image.
- **FR-009**: The travelling numeral MUST remain the brightest, fully opaque element; the plate,
  halo and trail MUST stay subordinate.
- **FR-010**: The 3D numeral MUST remain seated and legible in the plaque through the settle, and
  the DOM value MUST mount in the frame the 3D numeral is removed.
- **FR-011**: The plaque's own light MUST rise on arrival and settle without changing the plate's
  artwork or the number's position.
- **FR-012**: All 48 seasonal colours, selection, lucky-number generation, the 12-chamber wheel,
  bowl, stand, spout, audio cues, responsive breakpoints and every post-Start storyboard timing
  MUST be unchanged.
- **FR-013**: The production build MUST remain strictly below 495 MiB and the change MUST add no
  dependency.
- **FR-014**: The PR MUST carry its Spec Kit artifacts, an exact QA scope declaration and the
  required verification results.

### Key Entities

- **Maple clip**: The CSS `polygon()` projection of the shared Canadian outline.
- **Arrival timeline**: The single set of intro beats consumed by the leaves, the instrument
  entrance and the Start gate.
- **Beam presence**: The pure length/opacity envelope of the illuminated transfer path.
- **Number hand-off**: The exact frame where the seated 3D numeral yields to the DOM value.

## Success Criteria *(mandatory)*

- **SC-001**: The fallback centre and pointer render the shared 11-point outline at every tested
  viewport, and no 20-point star polygon remains in the shipped code.
- **SC-002**: Intro captures at 390 × 844 and 1440 × 900 show a complete instrument during the
  pile's hold and Start only after the composed arrival.
- **SC-003**: All 48 colour names and their seasons render fully inside the plaque at 320 px with
  no truncation, ellipsis or collision.
- **SC-004**: Transfer captures show a continuous path from cup to plaque, a dominant numeral, and
  no blank frame at the hand-off.
- **SC-005**: Focused suites, the full unit suite, TypeScript, the pre-submission gate and the
  production build pass, with combined output strictly below 495 MiB.

## Assumptions

- The existing Three.js scene, `createParticleField`, `numberTransferPath` and `medallionFlip`
  remain the production systems.
- The owner's device may continue to receive the CSS fallback; the fallback is therefore treated
  as a first-class composition rather than a diagnostic.
- Playwright remains authoritative for rendered composition; captures are temporary and are not
  committed.
