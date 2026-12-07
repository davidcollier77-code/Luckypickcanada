# Feature Specification: Permanent Winter Palette and Liquid Hue Fidelity

**Feature Branch**: `freebuff/279-winter-palette-liquid-hue`

**Created**: 2026-12-07

**Status**: Implemented and verified; PR handoff pending

**Input**: Owner instruction to complete Phase 2 as two independent workstreams: (1) replace the twelve winter colours with the owner's permanent palette and make the magical liquid reveal visibly match the selected colour, and (2) deliver the best A17 rendering the phone can reliably sustain. The runtime resolution governor and MSAA change remain gated by the approved on-device measurement plan, revision 6. No physical SM-A176W measurements are available in this environment.

## Context

Phase 1 (Spec 278, merged as `556a025`) made the Lucky Meter resolve its render tier from its own canvas and allowed the reviewed Galaxy A17 5G to render at native density. The owner now reports two separate problems:

1. **Winter colour identity.** The current winter palette is a pale ice/snow set. The owner has approved twelve permanent, richer winter colours and wants them to return automatically every winter. Historical saved results must not be reinterpreted.
2. **Liquid hue fidelity.** On the physical A17, the receiving bowl reads pale aqua regardless of the selected colour. The scene already applies `state.colour` to the inner liquid and stream, but the crystal bowl's fixed cool tints and its pale-blue rim light sit in front of and over that liquid; the surface, meniscus and sheen also add large lightness offsets. The result can wash out a green, red or blue selection.

The A17 performance work is a separate gate. The approved measurement plan requires physical frame-time, p95, long-frame, thermal, first-composite and Samsung Internet evidence before changing the governor or MSAA. The owner has no desktop computer, so USB/ADB-only evidence cannot be assumed. No governor or MSAA code may be added from emulated Chromium or SwiftShader results.

### Historical decision supersession

The owner has explicitly authorized replacing the winter palette only. This feature therefore
supersedes, for winter only, these historical requirements without deleting or rewriting them:

- **Spec 265, FR-005** (`specs/265-lucky-meter-wheel-materials/spec.md`): the wheel-material phase
  required all four palettes and all 48 colours to remain unchanged. That remains true for the
  48-colour count and for spring, summer and autumn; the twelve winter values are replaced.
- **Spec 277, FR-012** (`specs/277-lucky-meter-visual-refinement/spec.md`): the visual-refinement
  phase required all 48 seasonal colours to remain unchanged. The count, wheel, bowl, stand, spout,
  selection, number generation, audio, responsive breakpoints and storyboard timings remain
  unchanged; the winter values are replaced.

The original Spec 265 and Spec 277 files are intentionally left untouched. Keeping their text
preserves the historical decision, and the repository's Spec Kit gate permits only one feature
directory per task. This specification is the dated amendment that records the owner's winter-only
authorization.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The permanent winter palette returns every winter (Priority: P1)

As a visitor during a Canadian winter, I want the Lucky Meter to present the owner's richer twelve-colour winter palette, so the seasonal reading feels intentional and matches the approved colour identity.

**Why this priority**: This is the owner's exact colour decision and the primary visible content change.

**Independent Test**: Resolve the winter palette for dates in December, January and February across common and leap years; assert the exact twelve names and HEX values in the specified order, and assert the same palette on every winter date.

**Acceptance Scenarios**:

1. **Given** 1 December, **When** the season resolves, **Then** the winter palette is active and contains exactly the twelve approved colours.
2. **Given** 28 February in a common year, **When** the season resolves, **Then** winter is still active.
3. **Given** 29 February in a leap year, **When** the season resolves, **Then** winter is still active.
4. **Given** 1 March, **When** the season resolves, **Then** spring is active with its existing palette.
5. **Given** any winter date in a later year, **When** the palette resolves, **Then** the same twelve permanent colours return.
6. **Given** the spring, summer and autumn palettes, **When** they are compared with their approved values, **Then** their names, HEX values, order, finishes and dates are unchanged.

### User Story 2 — A saved winter result keeps its original colour (Priority: P1)

As a visitor with a saved winter reading from an earlier palette, I want the result card to keep the exact colour name and HEX that were stored, so the site never rewrites my reading as a colour I did not receive.

**Why this priority**: The colour is persisted visitor data, and a palette change must not corrupt or silently reinterpret it.

**Independent Test**: Validate stored results that use retired winter IDs and assert their stored names and HEX values survive; validate a new winter result and assert it uses only a new palette ID.

**Acceptance Scenarios**:

1. **Given** a stored result with retired ID `winter-snowfall`, name `Snowfall` and HEX `#F4F7FA`, **When** it is validated, **Then** the same ID, name and HEX are returned.
2. **Given** a stored result with retained ID `winter-evergreen`, name `Evergreen` and old HEX `#2C4A3B`, **When** it is validated, **Then** the old HEX is preserved rather than replaced by the new Evergreen value.
3. **Given** an exact historical id and HEX match, **When** the wheel is presented, **Then** that reading uses its original retired twelve-colour palette read-only, so the stored colour is still in its original chamber under the pointer.
4. **Given** a new winter result, **When** it is created, **Then** its colour is one of the twelve new winter entries and it uses the new winter palette.
5. **Given** the twelve-chamber wheel, **When** a new result lands, **Then** its selected chamber is the index of its new colour and the Lucky Number still emerges from that same chamber.
6. **Given** a retired colour ID, **When** a future winter result is drawn, **Then** the retired ID is not selected.

### User Story 3 — The pour and bowl wear the selected colour (Priority: P1)

As a visitor, I want the liquid in the receiving crystal bowl to read as the colour I selected — green for Evergreen, red for Ruby Red, blue for Sapphire — throughout the pour and after it settles, instead of a pale aqua that ignores the reading.

**Why this priority**: The mismatch is the owner's reported visual defect and undermines the meaning of the Lucky Colour.

**Independent Test**: For every new winter colour, drive the production scene at both high and constrained tiers and inspect the liquid body, surface, meniscus, sheen, stream, droplets, spout channel, crystal tints and liquid light; assert each retains the selected hue within a small tolerance and the bowl no longer carries a fixed pale-cyan cast.

**Acceptance Scenarios**:

1. **Given** Evergreen is selected, **When** the pour begins, **Then** the stream, liquid body and finished bowl visibly read green.
2. **Given** Ruby Red is selected, **When** the bowl fills, **Then** the liquid and crystal read red rather than aqua.
3. **Given** Sapphire is selected, **When** the bowl fills, **Then** the liquid and crystal read blue at the selected hue.
4. **Given** any of the twelve winter colours, **When** the scene updates, **Then** the liquid body, surface, meniscus, sheen, crystal tints and liquid light share that colour's hue; only highlights may lift luminance.
5. **Given** the high tier, **When** the bowl is full, **Then** crystal facets, reflections, transparency and the magical glow remain visible.
6. **Given** the constrained tier, **When** the bowl is full, **Then** the reduced crystal shader still carries the selected hue.
7. **Given** the number reveal, **When** the selected chamber drains, **Then** the number still emerges progressively from that chamber and is carried by the existing golden beam to the permanent Lucky Number display, never into the bowl.
8. **Given** reduced motion, **When** the reading is shown, **Then** the selected hue is present in the single composed frame.

### User Story 4 — Performance changes wait for physical evidence (Priority: P2)

As the owner, I want the runtime resolution governor and MSAA decision grounded in measurements from the actual SM-A176W, so the site never lowers quality or adds complexity from emulated data.

**Why this priority**: The measurement plan is the agreed gate; implementing either change without evidence would violate the owner's instruction and the plan's thresholds.

**Independent Test**: Review the approved measurement plan, record the evidence available from the phone and the app's existing diagnostics, and confirm no governor or MSAA code changed.

**Acceptance Scenarios**:

1. **Given** no physical frame-time, p95, long-frame, thermal, first-composite or Samsung Internet evidence, **When** Phase 2 is implemented, **Then** no runtime governor or MSAA change is added.
2. **Given** the existing page diagnostics, **When** the owner opens `/lucky-meter` on the A17, **Then** the renderer and visible palette can be confirmed without a desktop.
3. **Given** the remaining measurement needs, **When** the task is reported, **Then** the precise blocker and the evidence required to proceed are named.

### Edge Cases

- A saved result whose stored colour is a retired winter ID must remain valid even though that ID is no longer selectable, and must still find its original chamber.
- A new reading that reuses `winter-evergreen` or `winter-cranberry` must use the new palette; only an exact old id+HEX match may select the retired display.
- A saved result that reuses `winter-evergreen` or `winter-cranberry` must keep its stored historical name and HEX, not inherit the new values. If such a historical record omitted its HEX, it must fall back to the retired record, because every new reading stores a HEX; it must not move to the new palette's chamber.
- When midnight clears the reading, the now-empty READY vessel must return to its authored crystal, rim-edge, rim-light and liquid-light finish instead of retaining yesterday's selected hue. The first reading after that clear must start at its own hue, not interpolate from the cleared hue.
- A palette with fewer than twelve entries must leave the remaining chambers on their seeded colour rather than throwing.
- A colour outside the current palette must not select a chamber or move the pointer to a different colour.
- A zero-size or unavailable canvas keeps the existing fallback and does not attempt liquid colour work.
- A lost WebGL context keeps the complete CSS fallback; the liquid change must not alter that path.
- The scene's construction-time colour is gold; the first frame after a reading mounts must already carry the selected colour.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `app/lib/lucky-meter/sparks-and-seasonal-colours.js` MUST replace the twelve winter entries with exactly these values, in this order: Evergreen `#145A32`, Ruby Red `#B5122B`, Sapphire `#174A8B`, Amethyst `#633A7D`, Champagne Gold `#C6A15B`, Cranberry `#7A1732`, Pine Green `#176B45`, Burgundy `#681C35`, Midnight Blue `#172B55`, Teal `#087E83`, Copper `#A6532A`, Silver Frost `#AAB7C4`.
- **FR-002**: The winter palette MUST contain exactly twelve entries; no old pale winter colour, thirteenth colour or separate Christmas palette may remain.
- **FR-003**: Winter MUST keep the existing 1 December through 28/29 February local-calendar range and the leap-year behaviour. The seasonal switching logic and the other three date ranges MUST NOT change.
- **FR-004**: Spring, summer and autumn MUST keep their exact existing twelve names, HEX values, order, finishes and boundaries.
- **FR-005**: Existing winter IDs that still describe an approved new colour (`winter-evergreen`, `winter-cranberry`) SHOULD be retained. New IDs MUST be added for the new names. Released IDs MUST remain recognised through an explicit retired-colour record.
- **FR-006**: Stored results MUST keep their original stored name and HEX. A retired ID MUST NOT be silently mapped to a different new colour. `normalizeStoredColour` MUST fall back to a current or retired canonical record only when a stored field is missing; for a retained id with two canonical records, a missing HEX MUST use the retired historical record because new readings always store a HEX. When a stored result's exact id and HEX match a retired winter record, the wheel MUST render that retired twelve-colour palette read-only for that reading, so the stored colour remains in its original chamber; the active palette MUST remain the new twelve colours and retired records MUST remain unselectable.
- **FR-007**: Future colour draws MUST use only the active twelve-colour seasonal palette; retired winter IDs MUST NOT be selectable again.
- **FR-008**: The twelve-chamber wheel, the selected-chamber index, the pointer landing and the Lucky Number's origin chamber MUST remain unchanged for new results.
- **FR-009**: In `app/lib/lucky-meter/meter-scene.js`, the selected colour MUST drive the liquid body, surface disc, meniscus, sheen, stream, stream glow, droplet, splash, spout channel and liquid light.
- **FR-010**: The receiving crystal bowl's `uTint`, `uTintDeep`, its rim material tints and its rim light MUST follow the selected hue rather than retaining a fixed pale-cyan/aqua cast.
- **FR-011**: Luminance-only highlights and specular terms MAY brighten the liquid, but the selected hue MUST remain the dominant visible hue in the pour and finished bowl.
- **FR-012**: The existing crystal facets, transparency, reflections, glow, gold spout, bowl geometry, surrounding scene, reveal choreography, transfer beam, audio, reduced motion and fallback paths MUST be preserved.
- **FR-013**: The number MUST continue to emerge from the selected chamber, travel by the existing golden energy and particles to the permanent Your Lucky Number display, and never enter the receiving bowl. Number-selection logic and timing MUST NOT change.
- **FR-014**: Automated checks MUST cover the exact winter values and order, every-season date activation, the unchanged other three palettes, retired-result preservation, all twelve winter colours reaching wheel fill/glass, and the selected hue reaching the liquid materials at both high and constrained tiers.
- **FR-015**: The Playwright visual coverage MUST exercise the new winter palette and selected-colour presentation while preserving the fail-closed impact map and existing visual QA behaviour.
- **FR-016**: The runtime resolution governor and MSAA change MUST NOT be implemented unless physical SM-A176W evidence meets the approved measurement plan's criteria. Emulated Chromium and SwiftShader results MUST NOT be reported as Mali-G68 performance.
- **FR-017**: No new renderer, competing palette registry, preloader, animation engine, duplicate seasonal-date logic or dependency may be added. The production build MUST remain strictly below 495 MiB.
- **FR-018**: Temporary screenshots or captures MUST NOT be committed to the repository. Evidence must follow the existing storage rules.
- **FR-019**: An explicit cleared colour (for example after the local midnight reset) MUST restore the authored crystal, rim-edge, rim-light and liquid-light colours and intensities, so an empty READY vessel cannot retain a previous reading's hue. The first selection after a clear MUST seed the current colour at the new target rather than interpolating from the cleared reading.
- **FR-020**: The selected-hue vessel tuning MUST have one production export shared with the Creative Workbench replica; the replica MUST use the same values, including surface/meniscus opacity, instead of repeating stale surface, crystal or rim literals.

## Success Criteria *(mandatory)*

- **SC-001**: The winter palette returns exactly the twelve approved name/HEX pairs in the specified order, and the total seasonal count remains 48.
- **SC-002**: Date checks pass for 1 December, 31 December, 1 January, 28 February, 29 February in a leap year and 1 March; later winters return the same twelve values.
- **SC-003**: Spring, summer and autumn match their exact prior values, and no seasonal boundary changes.
- **SC-004**: A stored `winter-snowfall` reading and a stored old `winter-evergreen` reading survive validation with their original names and HEX values; a retained-id record with a missing HEX resolves to the retired record and chamber; an exact historical match keeps its retired wheel palette and original chamber; new winter results use only new palette IDs.
- **SC-009**: Clearing the reading restores the authored crystal/rim/liquid-light finish and the next reading starts at its own hue; the Workbench replica consumes the same production vessel tuning and opacity export.
- **SC-005**: All twelve winter colours reach both the wheel fill and glass uniforms.
- **SC-006**: At both high and constrained tiers, every winter colour's hue reaches the liquid body, surface, meniscus, sheen, stream and liquid light within a 0.02 HSL-hue tolerance; the bowl crystal no longer exposes the fixed `#DFFCFF`/`#9FC6FF` cast.
- **SC-007**: Focused tests, the full unit suite, TypeScript, the pre-submission gate and the affected Playwright suites pass; the production build is measured below 495 MiB.
- **SC-008**: The final report states the actual A17 performance evidence collected or the precise remaining blocker. No governor or MSAA code is present without that evidence.

## Assumptions

- The owner's twelve values are complete replacements, not additions; finishes may be chosen from the existing finish set because the owner specified names and HEX only.
- The existing seasonal dates are authoritative and are not edited.
- Stored results include name and HEX by contract; the retired-colour record is a fallback for incomplete historical data and for recognising old IDs.
- Physical A17 measurements are unavailable in this environment. The performance workstream therefore stops at an evidence report, not a speculative code change.
- The owner's still screenshots are supplied separately from the original videos. No claim is made about viewing the videos.

## Record of the Superseded Winter Values

For audit and for the retired-id fallback, the replaced winter palette is:

| Retained id | Name | HEX |
| --- | --- | --- |
| `winter-snowfall` | Snowfall | `#F4F7FA` |
| `winter-glacier-white` | Glacier White | `#E6EEF3` |
| `winter-frost-blue` | Frost Blue | `#BFD8E8` |
| `winter-ice-blue` | Ice Blue | `#8FBFD9` |
| `winter-northern-sky` | Northern Sky | `#3B5C8A` |
| `winter-aurora-green` | Aurora Green | `#4E9E7E` |
| `winter-aurora-violet` | Aurora Violet | `#6D5BA8` |
| `winter-evergreen` | Evergreen | `#2C4A3B` |
| `winter-pine-shadow` | Pine Shadow | `#233A30` |
| `winter-berry` | Winter Berry | `#9E2F3D` |
| `winter-cranberry` | Cranberry | `#7E2836` |
| `winter-wool-red` | Wool Red | `#B4463F` |

These values remain in `RETIRED_WINTER_COLOURS` for historical result compatibility and are never
selectable again. `winter-evergreen` and `winter-cranberry` are reused by the new palette; a stored
result keeps its own historical HEX rather than inheriting the new value.

## Out of Scope

- Any runtime resolution governor or MSAA change.
- Any change to spring, summer or autumn colours or dates.
- Any redesign of the wheel, bowl, spout, medallion, number transfer, audio or layout.
- Any new palette registry, renderer, preloader, animation engine or dependency.
