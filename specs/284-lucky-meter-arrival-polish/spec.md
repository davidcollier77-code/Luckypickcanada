# Feature Specification: Lucky Meter Arrival Polish

**Feature Branch**: `freebuff/540dc809b78f4bdc6741a9b4`
**Created**: 2026-12-09
**Status**: Implemented and locally verified; PR open and unmerged for owner review
**Input**: Owner description — the Lucky Meter introduction must open on a complete instrument with all 34 maple leaves already resting around it, carry a genuine Canadian woodland breeze and leaf rustle, and keep the full `/lucky-meter` experience from scrolling away while it is active.

**Base precondition**: Spec 283 is merged into the current history at `eaa0347` ("Gate the celebration and reveal to the resolved frame cadence (Spec 283) (#2142)"). This branch is based on that history. No Spec 283 work is replayed or excluded.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The complete scene is already there (Priority: P1)

A visitor opens `/lucky-meter`. The first visible introduction frame contains the complete Lucky Meter — wheel, pointer, stand, spout, vessel, red sign, gold plaques and every other intended component — with all 34 maple leaves already resting naturally around it. Nothing fades in after the wheel, and no leaf arrives late.

**Why this priority**: This is the reported visual defect. The previous entrance faded and scaled the whole scene, and the leaf canvas could paint after the meter was already visible.

**Independent Test**: Gate the stage and leaf canvas behind one readiness signal; assert the first visible frame has a ready renderer (`three` or the complete CSS fallback) and a resting 34-leaf canvas, and that the introduction clock starts only after both are revealed.

**Acceptance Scenarios**:

1. **Given** a WebGL-capable browser, **When** the route opens, **Then** the complete 3D scene is fully visible before the stage and leaves are revealed together.
2. **Given** no WebGL, **When** the route opens, **Then** the complete CSS fallback is revealed with the resting leaves.
3. **Given** a stalled WebGL scene, **When** the bounded wait expires, **Then** the complete CSS fallback is revealed instead of an empty or partial canvas.
4. **Given** the first visible frame, **Then** all 34 leaves are resting and fully opaque; no leaf is falling into place.
5. **Given** the introduction, **Then** the whole-scene opacity, translation and scaling entrance is absent; only the subtle light bloom remains.
6. **Given** the introduction clock, **Then** it starts when the complete meter and resting leaves are revealed, not when the component mounts.

### User Story 2 - A natural Canadian woodland breeze (Priority: P1)

The arrival carries a gentle natural wind through maple leaves, with a subtle dry-leaf rustle under it. The sound follows the actual gust, fades in and out naturally, finishes before Start appears, and stops if Start is pressed early.

**Why this priority**: The previous cue was a slowed cinematic whoosh with a sparkle under it. The owner requires a real recording, not a computer-generated substitute.

**Independent Test**: Inspect the cue layers and the two new recordings; assert the arrival cue uses only the natural wind and rustle sources, has no whoosh, fades in and out, and ends before the Start gate. Assert the whoosh remains in its other experience.

**Acceptance Scenarios**:

1. **Given** the gust reaches the pile, **Then** the natural wind and rustle layers start together and follow the leaf movement.
2. **Given** the arrival audio, **Then** it fades in and out and finishes before Start appears.
3. **Given** Start is pressed while arrival audio is still audible, **Then** the remaining arrival audio stops.
4. **Given** a direct visit with no user activation, **Then** no cue is forced and the visual arrival is unaffected.
5. **Given** reduced motion, **Then** the still scene has no breeze cue.
6. **Given** the existing wheel, pour, message, celebration and dock cues, **Then** their recordings, volumes and timing are unchanged.

### User Story 3 - The experience cannot scroll away (Priority: P1)

While the full `/lucky-meter` experience is active, vertical and horizontal scrolling cannot move the meter out of view or expose the closing note and site footer. The page starts at the top on entry and refresh, browser scroll restoration cannot land halfway down, and the previous `history.scrollRestoration` value is restored on leave. Scrolling unlocks at the finished dock and on unmount, so the closing note and footer become reachable.

**Why this priority**: The page is taller than the viewport; without a lock a visitor can scroll past the active meter and see the footer during the introduction or reading.

**Independent Test**: Open the route at 390×844, 412×915, 360×780 and 1440×900; assert the lock attribute, fixed body, zero scroll position, no horizontal overflow, and that the footer is not reachable. Seed a finished reading and assert the lock is gone and the footer is reachable. Navigate away and assert `history.scrollRestoration` is restored.

**Acceptance Scenarios**:

1. **Given** the route opens, **Then** the page is at the top and the body is locked with scrollbar compensation.
2. **Given** the introduction, reading or celebration, **Then** vertical and horizontal scrolling cannot move the meter out of view.
3. **Given** the active experience, **Then** the closing note and footer are not exposed.
4. **Given** the finished dock, **Then** scrolling unlocks and the note and footer are reachable.
5. **Given** the route unmounts, **Then** the lock is removed and the previous `history.scrollRestoration` value is restored.
6. **Given** pinch zoom, Home and Share, **Then** they continue to work normally.
7. **Given** any tested viewport, **Then** there is no horizontal overflow.

### Edge Cases

- WebGL is unavailable, stalls, or loses its context during the arrival.
- The leaf canvas cannot get a 2D context or is slow to paint.
- The tab is hidden during the readiness wait or the introduction.
- A returning visitor has a stored finished or in-progress reading.
- The visitor presses Start while the arrival audio is still fading.
- The visitor uses reduced motion.
- The browser does not support `history.scrollRestoration`.
- The route is left through Home, browser Back, or a full reload.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The complete meter MUST be ready before the introduction is revealed.
- **FR-002**: The complete scene MUST include the wheel, pointer, stand, spout, vessel, red sign, gold plaques and every other intended component.
- **FR-003**: All 34 maple leaves MUST already rest naturally around the complete meter in the first visible introduction frame.
- **FR-004**: There MUST be no wheel-first reveal, no late leaf arrival, and no whole-scene opacity, translation or scaling entrance.
- **FR-005**: The subtle light bloom MUST remain.
- **FR-006**: The introduction clock MUST start when the complete meter and resting leaves are revealed together.
- **FR-007**: The complete CSS fallback MUST remain for unavailable WebGL, and a stalled WebGL scene MUST NOT leave an empty or incomplete meter.
- **FR-008**: The existing 2.8 s resting pause, 2.8 s breeze, 0.7 s quiet beat and Start gate MUST be preserved.
- **FR-009**: The arrival MUST use genuine natural wind and leaf-rustling recordings, layered tastefully and faded naturally.
- **FR-010**: The arrival MUST NOT use the cinematic whoosh, synthetic/robotic/electronic effects, or the sparkle recording as a substitute for wind.
- **FR-011**: The arrival audio MUST finish before Start appears, and any remaining arrival audio MUST stop when Start is pressed.
- **FR-012**: The existing Howler.js architecture and eager core loading MUST be used; no new audio system or dependency.
- **FR-013**: Every new sound asset MUST record artist/provider, source page, direct URL, licence, download date, original duration and processing.
- **FR-014**: The cinematic whoosh MUST remain available to its other experience.
- **FR-015**: The wheel sound cues and wheel timing MUST NOT change.
- **FR-016**: The full `/lucky-meter` route MUST lock vertical and horizontal scrolling during the introduction, reading and celebration.
- **FR-017**: The closing note and site footer MUST NOT be exposed while the experience is active.
- **FR-018**: The page MUST reset to the top on entry and refresh, and browser scroll restoration MUST be handled.
- **FR-019**: The previous `history.scrollRestoration` value MUST be restored when leaving the route.
- **FR-020**: The lock MUST use fixed-body or equivalent locking with scrollbar compensation, and MUST preserve pinch zoom, Home and Share.
- **FR-021**: Scrolling MUST unlock at the finished dock and on unmount.
- **FR-022**: The compact widget MUST NOT receive the route-specific scroll lock.
- **FR-023**: The four seasonal palettes, every colour value, number and percentage selection, tier rules, persistence and result behaviour MUST be preserved.
- **FR-024**: Wheel choreography, percentage progression, wheel/percentage synchronization and wheel sound cues MUST be preserved.

### Key Entities

- **Readiness gate**: the combined stage-ready and leaves-ready signal that reveals the first frame and starts the introduction clock.
- **Stage readiness**: the complete 3D scene is fully visible, or the complete CSS fallback is the final renderer.
- **Arrival cue**: the natural wind and rustle layers, with fade-in, fade-out and stop metadata.
- **Scroll lock**: the route-scoped body lock, scrollbar compensation, top reset and scroll-restoration record.

## Success Criteria *(mandatory)*

- **SC-001**: At 390×844, 412×915, 360×780 and 1440×900, the first visible introduction frame has a ready meter and a resting 34-leaf canvas.
- **SC-002**: No tested path reveals the wheel before the rest of the meter or paints leaves after the meter is visible.
- **SC-003**: The arrival cue contains only the two natural recordings, fades naturally, and ends before Start.
- **SC-004**: The arrival audio stops when Start is pressed.
- **SC-005**: The full route cannot scroll away from the active experience, and the footer is reachable after the finished dock.
- **SC-006**: `history.scrollRestoration` is restored on leave.
- **SC-007**: No horizontal overflow at any tested viewport.
- **SC-008**: The production build remains strictly below 495 MiB.

## Assumptions

- Spec 283 is merged and its frame-cadence behaviour is authoritative.
- The existing Canvas 2D leaf composition and the existing Three.js scene are the intended renderers; no new renderer is added.
- The existing CSS fallback is the complete no-WebGL composition; it is retained and bounded.
- Mixkit's Sound Effects Free License permits this integrated website use without attribution; provenance is recorded anyway.
- Subjective audio quality cannot be heard in the agent environment; the owner will perform the final listening review.

## Out of Scope

- Wheel choreography, wheel timing, wheel sound cues and percentage progression.
- Seasonal palettes, colour values, number selection, tier rules, persistence and result behaviour.
- A new audio system, dependency, renderer or preloader.
- Redesigning the compact widget.
- Visual-baseline updates.
