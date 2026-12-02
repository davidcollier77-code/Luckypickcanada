# Feature Specification: Lucky Meter Premium Construction and Reveal Presentation

**Feature Branch**: `freebuff/1fae88d6762b8bbe9bb83102`

**Created**: 2026-12-02

**Status**: Draft

**Input**: Owner instruction: "Significantly elevate the Lucky Meter's visual quality, dimensional construction and reveal presentation so it has the craftsmanship, depth and premium appearance demonstrated by the two attached reference images, while preserving Lucky Pick Canada's existing visual identity, dynamic seasonal colour system and functionality. Do not copy their colour palettes."

## Context

The Lucky Meter is one Three.js scene (`app/lib/lucky-meter/meter-scene.js`) built on the
shared `createCreativeSurface`, material library, light rig and particle field, with a complete
CSS composition as the first paint and permanent fallback. Its twelve seasonal chambers are
extruded wedge blocks with a gold frame and a fill shader; the crystal bowl is a single open
lathe shell with a Fresnel/facet shader; the centre well carries a gold maple relief and a
laurel wreath, with the percentage and tier rendered as DOM over the wheel centre. The colour
bar beneath the bowl currently prints the stored HEX beside the colour name and the season.

The two reference images are being used **only** for construction, proportions, detailing,
material response and presentation. Their palettes are deliberately not adopted: the existing
four seasonal palettes and `selection.js` continue to decide every colour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The meter reads as a crafted physical object (Priority: P1)

As a visitor, I see a substantial struck-gold instrument whose twelve glass chambers have real
rounded depth, whose metal has layered highlights, whose crystal bowl has thick curved glass,
and whose seasonal colours are rich and prominent, so the meter feels like an object rather
than a flat graphic.

**Why this priority**: The meter is the centrepiece of the experience and the owner's primary
request.

**Independent Test**: Capture a finished reading with the existing opt-in evidence spec and
compare the meter against the reference construction: twelve separated chambers, rounded glass
faces, a solid gold housing with multiple machined bands, a thick-walled faceted bowl.

**Acceptance Scenarios**:

1. **Given** any seasonal palette, **When** the meter is ready, **Then** all twelve chambers are
   filled with the palette's exact HEX values and read as separate rounded glass compartments in
   a solid gold plate.
2. **Given** the finished reading, **When** the bowl is full, **Then** the bowl shows a thick
   wall, a polished rim, cut facets, refracted highlights and a visible liquid column inside the
   glass.
3. **Given** the highest, balanced and constrained quality tiers, **When** the scene is built,
   **Then** each tier still renders, with detail reduced through the existing quality system.

### User Story 2 — The reading is presented without diagnostics (Priority: P1)

As a visitor, I see the selected seasonal colour by its readable name beneath the bowl, the
percentage and resonance in the centre, and the Lucky Number in its own black-and-gold plaque;
I never see a raw HEX value or an internal label.

**Why this priority**: The owner explicitly requires the colour name only, and a leaked HEX is a
visitor-facing diagnostic.

**Independent Test**: Read the colour panel after a reading and assert the readable colour name
is present and the stored HEX is absent.

**Acceptance Scenarios**:

1. **Given** a completed pour, **When** the colour panel appears, **Then** it names the selected
   colour and its season in readable words and contains no `#RRGGBB` string.
2. **Given** a legacy stored colour that is not in the active palette, **When** the reading is
   restored, **Then** the stored name is still shown and no HEX is displayed.
3. **Given** a screen-reader announcement, **When** the reading is announced, **Then** the
   announcement names the colour and does not read a HEX value.

### User Story 3 — The composition has a stronger mobile presence (Priority: P2)

As a visitor on a phone, I see a somewhat larger assembly positioned lower on the screen, with
the space above it kept clear for the meteor, lightning and fireworks presentations.

**Why this priority**: The owner asks for a more balanced mobile composition without crowding
the effects area.

**Independent Test**: Measure the stage box at 320, 360, 390, 412 and 430 px and confirm it is
larger than before, sits lower, stays inside the viewport and leaves the reserved space above.

**Acceptance Scenarios**:

1. **Given** a phone viewport, **When** the finished reading is shown, **Then** the stage is
   wider than the previous maximum and its top edge is lower, without clipping the colour bar or
   the number plaque.
2. **Given** a desktop viewport, **When** the finished reading is shown, **Then** the existing
   centred composition and proportions are unchanged.

### User Story 4 — The finale and the opening leaves feel intentional (Priority: P2)

As a visitor, I see the maple leaves gather into a layered pile, settle, and then lift on a
breeze; later the Little Spark arrives as a cinematic, lit moment rather than plain text.

**Why this priority**: Both are presentation improvements the owner named, and both must reuse
the existing animation rather than add a competing one.

**Independent Test**: Sample the arrival composition and motion to confirm leaves accumulate,
settle and then lift inside the existing total duration; inspect the Spark finale's presentation
layers.

**Acceptance Scenarios**:

1. **Given** a fresh visit, **When** the arrival begins, **Then** leaves fall into a visible
   overlapping pile, hold briefly, and are carried away by the existing wind field within the
   existing `ARRIVAL_TOTAL_MS`.
2. **Given** the celebration has finished, **When** the Spark is written, **Then** the existing
   character schedule and the existing maple-leaf cursor are unchanged, and the finale gains
   arrival glow, depth and lighting without a new animation system.
3. **Given** reduced motion, **When** either sequence is shown, **Then** the calm presentation is
   used and nothing animates.

## Requirements *(mandatory)*

- **FR-001**: The twelve chambers MUST be rebuilt with larger, more clearly separated rounded
  glass construction — a bevel-rounded colour block, a glass face layer, a dark gasket and a
  raised gold frame — while reading each palette entry's exact HEX.
- **FR-002**: The gold housing MUST gain layered machined detail (additional polished bands,
  a studded plate border and tapered spokes) and MUST render as solid metal, not thin outlines.
- **FR-003**: The crystal bowl MUST be rebuilt as a closed thick-walled lathe with a real rim,
  cut facets, Fresnel/refraction response and a liquid body that stays inside the inner wall.
- **FR-004**: The centre well MUST keep the existing maple relief, its flip animation, the
  percentage readout and the tier plate, and MUST gain a fuller laurel wreath and an engraved
  well surface that improves the hierarchy without hiding the reading.
- **FR-005**: The colour panel MUST show the selected colour's readable name (and its seasonal
  name) and MUST NOT render any HEX value; the existing season behaviour is preserved.
- **FR-006**: The Lucky Number plaque, its result display and the independence of colour,
  percentage and number MUST be unchanged.
- **FR-007**: On viewports up to 640 px the stage MUST be somewhat larger and positioned lower,
  while the reserved vertical space above it is retained; desktop framing is unchanged.
- **FR-008**: The Lucky Spark finale MUST gain presentation-only depth, glow and arrival
  lighting, preserving the existing saved artwork, cursor, timing and choreography.
- **FR-009**: The opening leaves MUST accumulate into a visible layered pile, settle briefly and
  then lift on the existing wind, within the existing arrival duration and without a second
  animation system.
- **FR-010**: All rendering MUST reuse the existing Three.js surface, readiness system, quality
  tiers, light budget, particle field, CSS fallback, reduced-motion support and Milky Way
  background; no renderer, preloader or dependency may be added.
- **FR-011**: GPU efficiency MUST be respected: repeated static gold parts MUST use instanced
  geometry where they share a material, shader work MUST stay bounded per tier, and no per-frame
  allocation may be added to the animation loop.
- **FR-012**: Existing selection, persistence, reveal timing, audio, tier behaviour and effects
  MUST be unchanged, and the production build MUST stay strictly below 495 MiB.
- **FR-013**: Tests that assert a visitor-facing HEX MUST be replaced with assertions of the
  readable name and the absence of a HEX; no check may be skipped or weakened.

## Success Criteria *(mandatory)*

- **SC-001**: The focused Vitest suites and the full unit suite pass, including updated colour
  readout and arrival choreography coverage.
- **SC-002**: `tsc --noEmit` passes and `./freebuff-verify.sh` exits 0.
- **SC-003**: The production build is measured and remains strictly below 495 MiB.
- **SC-004**: The Playwright layout suite passes at desktop, tablet, landscape phone, 320 px and
  the four phone widths, with no clipping, overlap or horizontal overflow.

## Assumptions

- The reference images are construction references only; no palette, typography or artwork from
  them is copied.
- The world-space framing function stays the single source of alignment for the canvas, the DOM
  readout and the fallback; only the CSS size and mobile offset change.
- The opt-in `LUCKY_METER_CAPTURE` evidence pack is refreshed by the owner when needed; no
  committed screenshot baseline covers the meter, so none is updated.

## Follow-up — Seasonal palette ownership (2026-12-02)

- **FR-014**: The twelve chamber materials MUST be constructed from the season the visitor's
  local date resolves, so the scene's first rendered frame already wears that season's twelve
  Lucky Colours. The previous fixed highlight colour may remain only as the fallback used when
  no palette resolves at all.
- **FR-015**: The parent palette MUST keep replacing those colours through the existing state
  path, so the wheel continues to change with the seasons automatically.
- **FR-016**: The seasonal system itself MUST NOT change: four seasonal palettes, local-date
  resolution, selection, persistence and stored-HEX fidelity stay exactly as they are.

**SC-005**: The rendered wheel is checked against the palette the current date resolves, and
all twelve seasonal HEX values are present in the rendered instrument.
