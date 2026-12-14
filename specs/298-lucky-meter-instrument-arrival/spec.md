# Feature Specification: Lucky Meter instrument and arrival restoration

**Feature Branch**: `298-lucky-meter-instrument-arrival` (planned; this investigation is authored on `freebuff/53fef8a6b80af1a57e01d1d3`)

**Created**: 2026-12-14

**Status**: Implemented and verified locally on 2026-12-14. Physical Galaxy A17 verification remains outstanding. See [tasks.md](./tasks.md) for the evidence record.

**Input**: Owner direction: restore the complete, properly rendered Lucky Meter experience, including the full 3D instrument and the intended calm maple-leaf arrival, on mobile phones, tablets and desktops. Investigate the readiness race before recommending changes. Preserve the existing renderer, Resource-Readiness Hub, artwork, lighting, materials, reflections, animation and adaptive quality. Do not assume the geometry was deleted. Do not hide errors, lower quality or simply increase the five-second timeout. Work in Plan mode only for the investigation; the owner subsequently authorized Build mode for implementation.

## Context

The newer recording shows the “Preparing your Lucky Meter…” entry transition, then a heavily simplified instrument: a flat segmented colour wheel, a dark maple-leaf centre, a few gold outlines and a small transparent vessel. The older recording shows the complete composition: the ornate gold housing, the curved red “LUCKY METER” banner, twelve glass chambers with gold detailing, the central gold maple-leaf medallion, the fixed pointer and spout, the crystal receiving bowl, the Lucky Number plaque, the lower gold colour panel and the surrounding maple leaves.

The current production build still contains the complete 3D composition. A direct visit in this environment renders the full instrument with `data-meter-renderer="three"` on a 718 × 944 canvas (390 × 844 CSS px, DPR 2). The simplified art in the newer recording is the existing complete **CSS fallback**, not a partial 3D scene. This was confirmed by forcing WebGL unavailable and comparing the capture with the description: the same flat conic wheel, CSS maple leaf, gold arm/pointer outline and CSS vessel appear.

Two separate visual problems exist:

1. **The instrument can be permanently replaced by the CSS fallback because of timing.** The destination locks the fallback five seconds after mount if the stage has not reported ready. The scene defers creation by two animation frames, awaits the creative surface, then builds the instrument synchronously. The five-second timer includes the entry cover, the chunk fetch, scene construction, the first render and the 300 ms canvas fade. It can fire before the first visible frame. The scene also has a separate three-second first-frame watchdog that is not disarmed by the first produced frame. Either path can set the permanent CSS fallback.
2. **The authored arrival can be consumed before it is visible.** PR #2168 starts the introduction when the entry phase becomes `revealing`. That phase is published before the CSS fade is guaranteed to paint. A long main-thread task can hold the opaque layer for many seconds while the leaf clock runs. The visitor then sees the aftermath: no resting pile, scattered leaves and an already-open Start gate. The leaf resting composition is also too spread out: the captured pile reads as isolated confetti, not a settled mound around the meter.

The owner’s recordings are the visual reference, not a pixel-perfect target. The intended result is the complete instrument with a settled maple-leaf arrangement, one calm breeze and Start after the authored introduction.

## Scope boundaries

In scope:

- Correct the instrument readiness decision so a viable WebGL scene is not permanently replaced by the CSS fallback because of a timeout that includes covered preparation or normal construction.
- Correct the scene’s first-frame watchdog so a produced frame disarms it.
- Start the arrival only after the entry layer is actually removed, not merely when its fade begins.
- Refine the leaf resting composition into a settled mound and make the breeze one coherent gust, within the existing leaf canvas, palette, leaf artwork and storyboard timing.
- Add small, non-sensitive fallback diagnostics for field verification.
- Unit, component, Playwright and visual verification on mobile first, then tablet and desktop, including the existing Galaxy A17-class profile.
- Spec Kit artifacts and Memory Bank updates during implementation.

Out of scope:

- Rebuilding or replacing the meter geometry, materials, lighting, reflections, shaders, particle systems or adaptive quality.
- A second renderer, preloader, animation clock, readiness system or dependency.
- Changing the Resource-Readiness Hub, the entry transition’s appearance, wording, fade or readiness classification.
- Changing the twelve chambers, seasonal palettes, colour selection, wheel rotation, percentages, lucky numbers, persistence, reveal choreography, result panels, audio mix or sharing behaviour.
- Changing the storyboard durations (2,800 ms hold, 2,800 ms breeze, 900 ms lift spread, 700 ms Start delay).
- Pixel-matching the older recording or restoring an old snapshot.
- Updating committed visual baselines. The three committed baselines are homepage-only and should remain unchanged.
- Production deployment.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The complete 3D instrument appears on capable devices (Priority: P1)

A visitor opens `/lucky-meter`, either from the homepage entry or directly. On a device where WebGL is available, the page shows the complete 3D instrument: the gold housing, the red banner, the twelve glass chambers, the medallion, the spout, the crystal bowl, the Lucky Number plaque and the colour panel. A slow fetch or a slow first render must not replace it with the simplified CSS composition.

**Why this priority**: The simplified wheel is the most visible regression. The complete instrument is the identity of the experience.

**Independent Test**: On the A17-class profile and the committed mobile/desktop projects, after the arrival starts, `[data-testid="lucky-meter-ring"]` has `data-meter-renderer="three"` and `[data-testid="lucky-meter-fallback"]` has count 0. A forced no-WebGL run still shows the complete CSS composition.

**Acceptance Scenarios**:

1. **Given** a WebGL-capable browser and a scene that needs 6 seconds to become visible, **When** the entry transition covers the preparation, **Then** the five-second mark does not lock the CSS fallback, and the complete 3D instrument is shown when the entry leaves.
2. **Given** a direct visit and a scene whose surface exists but whose first frame has not yet been produced, **When** the scene makes progress, **Then** the stage is not permanently locked by the five-second mount timer.
3. **Given** a first frame is produced just before the scene’s three-second watchdog deadline, **When** the watchdog deadline passes, **Then** the watchdog does not stop the surface; the canvas is still allowed to hand over.
4. **Given** WebGL is unavailable or the context is lost, **When** the stage cannot render, **Then** the complete CSS fallback is the final renderer and the reading remains usable.

---

### User Story 2 - The first visible frame is the intended arrival (Priority: P2)

A visitor presses the homepage Lucky Meter control. The entry transition covers the preparation and fades away. The first fully visible frame shows the complete instrument with the maple leaves resting around it. The pile holds, one breeze carries the leaves away, and Start appears after the authored beat.

**Why this priority**: The introduction is the first impression, and the owner explicitly requires a calm, deliberate arrival rather than disconnected particles.

**Independent Test**: On the homepage press at 390 × 844, wait for `data-entry-state="idle"`; the leaves canvas is present with `data-phase="resting"`, the stage has `data-arrival="true"`, and the first screenshot after the layer is removed shows the complete instrument and the settled pile. The pile remains for about 2.8 seconds before `data-phase="lifting"`.

**Acceptance Scenarios**:

1. **Given** the entry phase is `preparing` or `revealing`, **When** the stage and leaves report ready, **Then** the arrival clock, warm bloom and Start fallback do not start.
2. **Given** the entry phase becomes `idle` and the layer is removed, **When** the visitor can see the page, **Then** the arrival starts from its first frame with the resting pile and the complete instrument.
3. **Given** the introduction is running, **When** the hold ends, **Then** one gust crosses the pile in a primary direction, the leaves lift in a visible front and leave the frame, and no leaf moves before the hold ends.
4. **Given** the last leaf has gone, **When** the quiet beat ends, **Then** Start appears at the authored gate.

---

### User Story 3 - Fallbacks and existing behaviour remain safe (Priority: P3)

A visitor with reduced motion, no WebGL or a slow device still gets a complete, usable experience. The reading, audio, animation, persistence, sharing and result panels do not regress.

**Why this priority**: The correction must not trade a visual defect for an accessibility, reliability or functional defect.

**Independent Test**: Force `prefers-reduced-motion: reduce` and force WebGL unavailable in separate runs. Each run shows the complete instrument (3D or CSS), the resting pile, the Start gate and a usable reading, with no console errors.

**Acceptance Scenarios**:

1. **Given** reduced motion, **When** the arrival starts, **Then** the pile is drawn still for the authored hold, no breeze movement or breeze sound plays, the leaves clear, and Start appears.
2. **Given** WebGL unavailable, **When** the page loads, **Then** the CSS fallback, leaves and Start work, and the reading can be started and completed.
3. **Given** the normal reading flow, **When** Start is pressed, **Then** the twelve chambers, wheel, percentage, pour, number transfer, message, celebration, Spark, result panels, audio and sharing behave as before.

---

### Edge Cases

- The scene surface is created after the five-second mark but before the entry leaves.
- The scene surface is created, then the first frame takes longer than three seconds.
- The entry reaches its outer bound before the scene is ready.
- The entry is cancelled by Back, a scroll or a modified press.
- The route is opened directly with a cold chunk cache.
- A restored, finished reading skips the arrival.
- The compact widget renders without the full-route gate.
- The tab is hidden during the entry or the arrival.
- Reduced motion is enabled at the operating-system level.
- WebGL is available but the context is lost after the canvas is visible.
- The viewport rotates between portrait and landscape during the entry.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The complete 3D instrument MUST render on every device where a supported WebGL context is created and a first frame is produced.
- **FR-002**: A fixed wall-clock timeout that starts at destination mount MUST NOT permanently select the CSS fallback while the entry transition covers the page or while the scene is still making normal progress.
- **FR-003**: While the entry phase is `preparing`, no time-based stage fallback may lock. The entry transition’s existing outer bound owns the covered preparation.
- **FR-004**: When the entry phase leaves `preparing` and the stage has not reported ready, the page MUST show the complete CSS fallback and open the arrival gate. It MUST NOT remain blank or `data-arrival-pending` after the cover is gone.
- **FR-005**: On a direct visit, the stage MUST have a bounded wait for a renderer to start. The bound MUST be cancelled when the scene reports that its drawing surface exists.
- **FR-006**: The scene’s first-frame watchdog MUST be disarmed by the first produced frame. It may report unavailable only when no frame was produced inside its window.
- **FR-007**: `onReady` MUST still mean the complete meter is visible: the 3D canvas is opaque, the CSS fallback is the final renderer, or the parent has locked the bounded fallback.
- **FR-008**: The arrival clock, warm bloom and Start fallback MUST start only after the entry layer is removed (`idle`), not merely when its fade begins (`revealing`).
- **FR-009**: The first fully visible arrival frame MUST contain the resting leaf composition and the complete instrument. No part of the introduction may be consumed while the entry covers the page.
- **FR-010**: The leaf resting composition MUST read as one settled mound around the meter’s base: overlapping leaves, back-to-front depth, a narrower crown and a wider base, and no isolated edge confetti.
- **FR-011**: The breeze MUST read as one gust crossing the pile in a primary direction, with a visible lift front and bounded per-leaf variation. No leaf may move before the authored hold ends.
- **FR-012**: The authored timing MUST remain one source (`STORYBOARD_TIMING`). No second duration, clock or animation system may be added.
- **FR-013**: Reduced motion MUST keep a still resting pile for the authored hold, play no breeze movement or breeze audio, then clear and show Start.
- **FR-014**: WebGL unavailable, surface creation failure, context loss, a frame error or a no-frame watchdog MUST keep the complete CSS fallback, the reading, audio, sharing and completion timing usable.
- **FR-015**: The instrument geometry, materials, lighting, reflections, chamber count, seasonal palettes, selection, wheel rotation, percentages, lucky numbers, persistence, reveal choreography, result panels, audio and sharing MUST NOT change.
- **FR-016**: The Resource-Readiness Hub, the entry transition’s appearance, fade, wording and readiness classification, the graphics runtime and the existing renderer MUST NOT be replaced or duplicated.
- **FR-017**: A non-sensitive diagnostic MUST identify the chosen fallback reason (`webgl-unavailable`, `surface-unavailable`, `frame-watchdog`, `frame-error`, `context-lost`, `start-bound`, `entry-exit`) without exposing data.
- **FR-018**: The fix MUST add no dependency, renderer, preloader, animation clock or quality downgrade.
- **FR-019**: The experience MUST be verified mobile first, then tablet and desktop, through the existing Playwright projects and the A17-class profile.
- **FR-020**: The production build MUST remain strictly below 495 MiB. TypeScript, the focused unit suite and the applicable visual specs MUST pass.
- **FR-021**: A local-midnight rollover MUST clear the previous day’s final fallback lock, its reason and the entry-coverage record, so the new day can choose its renderer again. The clear MUST run whether or not a reading was started. Readiness that describes the still-mounted scene MUST be preserved, so an already-complete scene is not given a start bound it cannot cancel. Releasing a final fallback MUST keep the complete CSS composition visible until a replacement scene reports ready.

### Key Entities

- **Stage readiness**: `pending` → surface exists → `three` or `fallback`. The stage reports `onSurfaceReady`, `onReady` and `onUnavailable(reason)`.
- **Entry phase**: `idle`, `preparing` or `revealing`, published by the existing entry-transition module. The arrival waits for `idle`.
- **Arrival visibility**: entry removed AND stage ready AND leaves ready. It is the only switch for the leaf clock, the warm bloom and the bounded Start fallback.
- **Leaf mound and gust**: the pure composition in `arrival-leaves.js` and the shared timing in `storyboard.js`.
- **Fallback reason**: one non-sensitive label for the renderer decision, exposed for field verification.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the A17-class profile (360 × 780, DPR 3, 4 GB, eight cores), the 390 × 844 project and the 412 × 915 project, a WebGL-capable run shows `data-meter-renderer="three"` and no `lucky-meter-fallback` element after the arrival starts.
- **SC-002**: On a direct visit with a scene that reports its surface at 10 seconds and its ready canvas at 14 seconds, the stage is not forced to CSS; the CSS fallback is not locked by the five-second mount timer.
- **SC-003**: With the entry covering, a stage that becomes ready at 6 seconds is not locked at 5 seconds. If the entry reaches its outer bound and the stage is not ready, the CSS fallback is shown once the cover leaves.
- **SC-004**: At the first frame after `data-entry-state="idle"`, the leaves canvas is present with `data-phase="resting"`, the stage has `data-arrival="true"`, and the instrument is complete. The time from the arrival start to `data-phase="lifting"` is at least 2,700 ms.
- **SC-005**: On a normal-motion run, the leaves are gone and Start has `data-ready="true"` at 6,300 ms ± 250 ms after the arrival start.
- **SC-006**: In the pure leaf model, at least 80 % of leaves lie within x 0.20–0.80, at least 60 % within x 0.30–0.70, the crown half-width is smaller than the base half-width, and at least 60 % of leaves overlap another leaf’s bounding box. These metrics are a proxy; the owner’s visual review is the final check.
- **SC-007**: In the pure gust model, every leaf has `liftDelay` inside 0–900 ms, the lift order follows the crossing front, and at least 80 % of leaves share the primary drift direction. No leaf moves before the hold ends.
- **SC-008**: With reduced motion, the still pile is shown for the authored hold, no `arrival-breeze` cue plays, the leaves clear, and Start appears.
- **SC-009**: With WebGL unavailable, the renderer is `fallback`, the complete CSS composition is visible, the leaves rest and clear, Start appears, no console error is logged, and the reading can complete.
- **SC-010**: Both the homepage entry and a direct visit pass. The homepage’s first visible frame is not the aftermath.
- **SC-011**: The existing Lucky Meter functional coverage passes: twelve chambers, palettes, selection, wheel rotation, percentages, lucky numbers, persistence, reveal, result panels, audio and sharing.
- **SC-012**: TypeScript, the focused unit suite, the selected Playwright specs and the build-size gate pass; the build is strictly below 495 MiB.

## Assumptions

- The entry phase `idle` means the layer is removed from the page; `revealing` means the fade has begun but the layer may still be visible.
- `createCreativeSurface` can report when the Three.js surface exists, before the scene construction and first frame.
- The scene’s first produced frame is a reliable progress signal even when the canvas has not yet faded in.
- The existing A17-class Playwright profile is the correct stand-in for the owner’s phone class. Physical frame time, thermals and Samsung Internet behaviour remain unverified in this environment.
- The leaf artwork, palette, count, canvas renderer, adaptive loop and audio cues are suitable; only the resting arrangement and the gust choreography need refinement.
- No committed visual baselines need to change. If a baseline change becomes necessary, it requires separate owner approval.

## Dependencies

- Existing `app/lib/lucky-meter/entry-transition.js` and `entry-readiness.js`.
- Existing `components/LuckyMeterEntryTransition.jsx`.
- Existing `app/lib/graphics/runtime.js` and `components/LuckyMeterStage.jsx` lifecycle.
- Existing `app/lib/lucky-meter/meter-scene.js` scene construction and watchdog.
- Existing `app/lib/lucky-meter/arrival-leaves.js`, `leaf-wind.js` and `storyboard.js`.
- Existing Playwright projects, A17 render-quality spec and Visual QA selection.

## Outstanding verification (not available in this environment)

- Physical Galaxy A17 5G / SM-A176W, Samsung Internet, cold cache, Save-Data 2G: fallback reason, first visible frame and frame-time/thermal behaviour.
- Tablet at 768 × 1024 or 820 × 1180, and desktop at 1440 × 900.
- The production build size and the full visual suite, which CI owns.

## Evidence

The confirmed measurements, the PR comparison and the hypotheses are recorded in [plan.md](./plan.md#investigation-evidence). No production change is claimed or made by this specification.
