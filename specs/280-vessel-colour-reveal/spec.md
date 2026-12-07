# Feature Specification: Vessel Colour Reveal

**Feature Branch**: `freebuff/280-vessel-colour-reveal`

**Created**: 2026-12-07

**Status**: Implemented, verified and handed off in [PR #2136](https://github.com/davidcollier77-code/Luckypickcanada/pull/2136) (open, unmerged).

**Input**: Owner instruction to implement the smallest correction for the Lucky Meter's receiving bowl: keep it authored-neutral until liquid begins, then blend it to the selected result colour with the existing vessel-fill progress. The selected result must remain available early for the wheel, a zero-fill regression test is required, and the work must be delivered as a PR.

## Context

Spec 279 made the selected Lucky Colour drive the liquid, crystal, rim, edge and lights. The selected result is chosen before the wheel spins so the wheel can land on it. The scene receives that colour immediately, and its crystal/rim/light uniforms were applied without regard to whether any liquid had arrived. The bowl could therefore read the selected hue during anticipation and percentage generation, before the pour.

The owner supplied still frames showing the bowl tinted while the displayed percentage was still intermediate: 84% for Meteor and 99%/4% for Lightning. The intended sequence is: authored-neutral through anticipation and number generation; neutral after the wheel lands and before liquid; then the selected colour as the bowl fills.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The bowl reveals its colour with the liquid (Priority: P1)

As a visitor, I want the empty receiving bowl to remain its authored neutral crystal until the liquid starts arriving, then blend to the colour I received, so the colour reveal feels caused by the pour rather than announced before it.

**Why this priority**: This is the owner-reported visual timing defect and the complete scope of this task.

**Independent Test**: Drive the production scene with a selected colour while `vesselFill` is zero and assert the crystal, rim, glass edge, rim light and liquid light still equal their authored values. Increase the fill and assert those values blend, with the selected finish at full fill.

**Acceptance Scenarios**:

1. **Given** a selected result and zero vessel fill, **When** the scene updates during anticipation or generation, **Then** the bowl's crystal, rim, edge, rim light and liquid light retain their authored values.
2. **Given** a selected result and a partially filled vessel, **When** the scene updates, **Then** those ambient vessel values sit between the authored and selected values according to the existing fill.
3. **Given** a full vessel, **When** the scene updates, **Then** those values equal the selected-hue finish and the liquid retains the selected hue.
4. **Given** reduced motion, **When** the completed reading is composed, **Then** the filled bowl shows the selected hue.
5. **Given** the reading is cleared at local midnight, **When** the empty READY bowl is shown, **Then** it returns to the authored finish.
6. **Given** the Creative Workbench instrument preview, **When** it starts at READY and fills, **Then** its bowl is authored-neutral at zero fill and follows the same fill gate as production.

### Edge Cases

- The selected result is already known while the wheel is spinning; this MUST NOT tint the empty bowl.
- A fill value of exactly zero MUST be authored-neutral, not a near-zero blend.
- A full fill MUST reach the same selected-hue finish used by the pour and result.
- The selected colour arriving after a cleared reading must not reintroduce yesterday's hue.
- The CSS fallback and the no-WebGL path already gate their liquid by fill and stream by pour; they MUST remain unchanged.
- No new timer, renderer, animation system or material may be added.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `DailyResonance.tsx` MUST continue to make the selected result available before the wheel spin so the wheel lands on the already-selected colour.
- **FR-002**: At zero `vesselFill`, the Three.js bowl's crystal `uTint`/`uTintDeep`, rim `uTint`/`uTintDeep`, `vessel-glass-rim`, `vessel-rim-light` and `bowl-liquid-light` MUST equal their authored empty-vessel values even when a selected colour is present.
- **FR-003**: As `vesselFill` rises, those ambient vessel values MUST blend from the authored values toward the selected-hue values using the existing fill progress, without a second timer.
- **FR-004**: At full `vesselFill`, those values MUST reach the selected-hue finish, and the liquid body MUST continue to carry the selected hue.
- **FR-005**: The selected-hue offsets, opacities and intensities in `VESSEL_COLOUR_TUNING` MUST remain the one production tuning source.
- **FR-006**: The existing wheel, number selection, storyboard timings, audio, reduced motion, historical readings, midnight reset, rendering tiers and CSS fallback MUST remain unchanged.
- **FR-007**: A regression test MUST cover the zero-fill neutral state with a selected colour present.
- **FR-008**: The Creative Workbench instrument preview MUST use the same exported blend helpers and authored light definitions (colour, intensity, distance, decay, placement and fill-follow), so its empty bowl is authored-neutral and its fill follows the production gate instead of a private blend.

### Key Entities

- **Authored vessel finish**: The crystal, rim, edge, rim-light and liquid-light values captured after scene construction.
- **Vessel fill**: The existing `state.vesselFill` progress used by the liquid body.
- **Selected result colour**: `state.colour`, chosen before the wheel spin and retained for the finished reading.

## Success Criteria *(mandatory)*

- **SC-001**: With `vesselFill: 0` and a selected colour, every ambient vessel value equals its authored value.
- **SC-002**: With `vesselFill: 1`, every ambient vessel value reaches the selected-hue finish and the selected result remains visible on the wheel and liquid.
- **SC-003**: Focused and full unit tests, TypeScript, the pre-submission gate and the affected browser checks pass; the production build remains strictly below 495 MiB.
- **SC-004**: The final diff contains no change to `DailyResonance.tsx`, the storyboard, palette, wheel, number selection or audio.
- **SC-005**: The Creative Workbench instrument preview starts authored-neutral and reaches the selected finish as its fill completes, using the production blend exports.

## Assumptions

- `state.vesselFill` is already the single authoritative arrival progress; no new reveal signal is needed.
- A linear blend from authored to selected over the fill is the intended timing; no easing curve or threshold is requested.
- The selected hue remains the correct finished state; only its onset is being delayed.

## Out of Scope

- Any change to the wheel, number generation, animation choreography, audio, palette or historical results.
- Any new timer, renderer, animation system, dependency or CSS fallback change.
- Any performance governor or MSAA work.
