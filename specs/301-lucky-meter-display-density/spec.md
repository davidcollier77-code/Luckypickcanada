# Feature Specification: The Lucky Meter follows the display's live pixel density

**Feature Branch**: `fix/lucky-meter-display-density`

**Created**: 2026-12-15

**Status**: Draft — planning only. No application code is changed by this task. Owner approval is
required before implementation.

**Input**: Owner direction (2026-12-15): plan a new improvement so the Lucky Meter's 3D canvas
automatically uses the appropriate pixel density for the display it runs on, while the complete
visual experience stays identical across devices. Spec 300 (PR #2171) is merged; start from the
latest `main` and do not rebuild the density measurement it already provides. Use the actual
browser-reported device pixel ratio and the measured canvas size. Investigate whether a density
change with an unchanged CSS canvas size is detected. Keep the 2.2 MP budget and the density
limits as the baseline, and propose any adjustment separately for owner approval.

## Context

Spec 300 left one complete high-detail instrument on every screen and made the measured canvas
choose **drawing-buffer density only**. That part is correct and stays:

- `app/lib/lucky-meter/meter-scene.js` measures the canvas once and asks
  `resolveRenderQuality({ renderSurface })` for the complete `high` composition with a fitted
  `maxPixelRatio`.
- `app/lib/graphics/stage.js` re-measures `canvas.getBoundingClientRect()` and the live
  `window.devicePixelRatio` in `handleResize`, then refits the ratio with
  `resolveSurfacePixelRatio` against `SURFACE_GATES.cinematic3dPixels` (2.2 MP) and the 3× ceiling.
- `ResizeObserver(canvas)` calls `handleResize`. A `window.resize` listener exists only when
  `ResizeObserver` is missing.

The remaining gap is **triggering**, not fitting. A content-box `ResizeObserver` reports the canvas
CSS box. When the effective density changes but the canvas keeps the same CSS size, the content box
does not change, so the observer does not fire. Browser zoom, an operating-system scale change and
a window move between monitors commonly leave a capped stage at the same CSS size. In those cases
the drawing buffer keeps the old density until a reload.

Observed source behaviour to confirm and repair (no runtime measurement was taken in this planning
task; this is a code-path finding):

| Situation | Canvas CSS size changes? | Signal available today | Result today |
| --- | --- | --- | --- |
| Page load on a 1080p, 4K or high-DPI display | n/a | creation measurement reads the live DPR | Correct at load |
| Mobile, tablet and desktop loads at DPR 1, 2 and 3 | n/a | creation measurement | Correct at load |
| Browser zoom on a stage held at its CSS cap | Often no | none: content-box observer silent; `window.resize` not listened to | **Stale density** |
| Operating-system display scale changed while running | Often no | none | **Stale density** |
| Window moved between monitors of different density | Usually no | none | **Stale density** |
| Screen rotation | Yes | `ResizeObserver` | Refits |
| Viewport change that changes the stage size | Yes | `ResizeObserver` | Refits |
| Fullscreen transition with an unchanged stage box | Not always | none | **Stale density** |
| Tab hidden while the display changed, then shown | Not always | none unless the CSS box changed | **Stale density** |

The stage CSS cap is `min(34rem, 46vw)` (544 px) at ≥ 1024 px, `min(30rem, 68vw)` (480 px) from
768 px, and `min(27rem, 92vw)` (432 px) on phones, so a capped stage is common. Spec 300's
production captures measured 480 × 632 CSS px at 820 × 1180 and 1440 × 900.

## Scope boundaries

In scope:

- Detect a change in effective display density when the canvas CSS size is unchanged.
- Detect the same change when the CSS size does change, without duplicate work.
- Re-fit only the drawing-buffer density to the live DPR and the measured canvas, inside the
  existing 2.2 MP budget, ladder and 3× ceiling.
- Cover browser zoom, operating-system display scaling, a window move between monitors, screen
  rotation, viewport changes, fullscreen transitions, a hidden tab and a bfcache restore.
- Do not collapse the buffer when the canvas has no layout box (for example while hidden).
- Reduce redundant measurements and keep the work event-driven, with no polling.
- Regression tests, browser verification and the physical-device matrix needed to prove the
  behaviour.

Out of scope:

- No change to the 2.2 MP budget, the ratio ladder, the 3× ceiling or the fitted-quality
  contract. Any adjustment is proposed separately in `plan.md` for owner approval.
- No change to geometry, the twelve chambers, materials, the four-light rig, shadows, shaders,
  particles, leaves, reflections, effects, colours, palettes, reveal choreography or animation
  timing.
- No visual-quality tiers, no effect removal, no particle-count reduction, no slower animation,
  no resolution governor and no MSAA change.
- No change to the complete CSS fallback, readiness, context-loss recovery, reduced motion,
  audio, persistence or the Workbench.
- No new dependency, renderer, animation clock, preloader or asset.
- No visual-baseline change.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A window moved between monitors stays sharp (Priority: P1)

A visitor has a laptop screen at DPR 1 and an external 4K monitor at DPR 2 with the same browser
window size. They drag the window from one display to the other. The meter canvas keeps its CSS
size. Its drawing buffer must switch to the density of the display it is now on, without a reload
and without changing anything the scene draws.

**Why this priority**: This is the clearest case where the current content-box observer cannot
fire, and a monitor move is a normal desktop action.

**Independent Test**: Mount the finished meter at DPR 1, change the reported ratio to DPR 2 while
the canvas rectangle stays the same, and deliver the density-change event. Confirm the buffer
doubles in each dimension, the ratio is refitted inside 2.2 MP, and the composition attributes
and scene inventory are unchanged.

**Acceptance Scenarios**:

1. **Given** a 480 × 632 CSS canvas at DPR 1, **When** the window moves to a DPR 2 display and the
   density signal arrives, **Then** the drawing buffer becomes 960 × 1264 and the reported pixel
   ratio is 2, with no reload.
2. **Given** the same canvas at DPR 2 with a 2.2 MP budget, **When** the window returns to the DPR 1
   display, **Then** the buffer returns to 480 × 632 and the reported ratio is 1.
3. **Given** any density change, **When** the new buffer is applied, **Then** the chamber count,
   materials, lights, shadows, shaders, particles, leaves, reflections and effects are identical
   to before the change.

### User Story 2 - Browser zoom and operating-system scaling stay correct (Priority: P1)

A visitor zooms the page with Ctrl/Cmd and `+`/`-`, or changes the operating-system display scale.
The CSS canvas may keep its size because the stage is capped. The meter must re-render at the new
effective density and must not restart, blur or grow the buffer over 2.2 MP.

**Why this priority**: Zoom and OS scaling are routine, and they are the cases a resize-only
trigger misses.

**Independent Test**: At a capped stage size, change the reported ratio from 2 to 3 and deliver a
window resize. Confirm a 480 × 632 canvas refits from 2× (1.21 MP) to 2.5× (1.90 MP), never 3×
(2.73 MP), and that the scene clock and reveal timing are unchanged.

**Acceptance Scenarios**:

1. **Given** a 480 × 632 canvas at DPR 2, **When** the page is zoomed so the effective DPR becomes
   3 with no CSS size change, **Then** the ladder chooses 2.5× because 3× would exceed 2.2 MP.
2. **Given** a DPR 1.5 display, **When** the density is fitted, **Then** the existing ladder chooses
   1.25× (the highest step not above 1.5), unchanged by this feature.
3. **Given** a running reveal, **When** the density changes mid-reveal, **Then** the wheel angle,
   percentage, colour, chip, number and elapsed timing are unchanged; only canvas sharpness
   changes.

### User Story 3 - Rotation, viewport change and fullscreen stay correct (Priority: P2)

A visitor rotates a tablet, resizes the window, or enters and leaves fullscreen. Where the canvas
CSS size changes, the existing observer refits it. Where the CSS size does not change, the density
signal still refits it.

**Why this priority**: These are common layout changes; most are already covered, and the feature
must close the remaining cases without regressing the covered ones.

**Independent Test**: Rotate the viewport and toggle fullscreen with a stage held at its CSS cap,
then confirm the density matches the new effective DPR and the camera framing still matches the
CSS box.

**Acceptance Scenarios**:

1. **Given** a portrait tablet, **When** the device rotates, **Then** the canvas refits to the new
   CSS size and to the new effective density in one update.
2. **Given** a fullscreen transition that does not change the stage CSS size, **When** the
   transition completes, **Then** the density is re-checked and corrected if the DPR changed.
3. **Given** an unchanged display, **When** any lifecycle event fires, **Then** no buffer
   reallocation and no extra draw occur.

### User Story 4 - A hidden, restored or failing scene never goes blank (Priority: P2)

A visitor leaves the tab hidden, puts the device to sleep, restores a page from the back/forward
cache, or loses and restores the WebGL context. The density check must not measure a zero-size
canvas, must not collapse the buffer, and must not disturb the Spec 300 fallback and readiness
rules.

**Why this priority**: A density trigger that runs while the canvas has no layout box can destroy
the buffer; this story protects the live instrument.

**Independent Test**: While the canvas reports a zero rectangle, deliver a density signal and
confirm the buffer is unchanged. Restore the page from the bfcache and confirm one measurement.
Lose and restore the context and confirm the existing rules still apply.

**Acceptance Scenarios**:

1. **Given** a hidden canvas with no layout box, **When** a density signal arrives, **Then** the
   drawing buffer and pixel ratio are unchanged.
2. **Given** the tab becomes visible again, **When** the ratio changed while hidden, **Then** the
   density is refitted once before the next visible frame.
3. **Given** a lost context, **When** a density signal arrives, **Then** nothing is resized and the
   complete CSS fallback stays until a restored surface presents a new frame.

### Edge Cases

- Fractional DPR (1.1, 1.25, 1.5, 1.75, 2.25) and DPR below 1 after zooming out: the existing
  ladder and the 1× floor apply; no new rounding rule.
- A density change arrives while the surface is asleep: refit, then draw one frame so the settled
  image is not left at the old buffer size.
- Several signals fire for one change (resolution query, window resize, gesture re-check):
  the duplicate measurements must be no-ops.
- Rapid zoom steps or a drag across several monitors: each settled density is applied once; no
  queue, no timer, no polling.
- The canvas is removed or the stage is disposed during a density event: no callback may run after
  disposal.
- Reduced motion: a density change still produces the complete composed still frame.
- Device-pixel-content-box is unsupported: the feature must not throw and must keep working.
- A density change immediately after creation, before the first frame: the buffer may change, but
  readiness must still require a produced and presented frame.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The stage MUST detect a change in effective display density when the canvas CSS size
  does not change.
- **FR-002**: The effective density MUST come from the live browser-reported
  `window.devicePixelRatio` and the measured canvas CSS rectangle. Advertised screen resolution,
  `screen.width`, device model and user-agent MUST NOT decide density.
- **FR-003**: A density change MUST refit the drawing buffer through the existing
  `resolveSurfacePixelRatio` ladder, inside the existing 2.2 MP budget and 3× ceiling.
- **FR-004**: A density change MUST NOT change the resolved quality tier, materials, geometry,
  lights, shadows, shader programs, particles, leaves, reflections, effects, colours or draw
  passes.
- **FR-005**: A density change MUST NOT restart the scene, reset the clock, reload assets, repeat
  the introduction or retime the reveal.
- **FR-006**: The feature MUST NOT introduce visual-quality tiers or reduce any part of the
  composition to improve performance.
- **FR-007**: A canvas with no measurable layout box MUST NOT be resized or collapsed; the check
  MUST wait for a measurable box.
- **FR-008**: Detection MUST be event-driven. It MUST NOT poll, and it MUST NOT measure the canvas
  on a per-frame basis.
- **FR-009**: Every listener, observer and pending callback MUST be removed on `dispose`, and a
  callback MUST NOT run after disposal.
- **FR-010**: The complete CSS fallback, the presented-frame readiness rule, context-loss recovery
  and reduced motion MUST keep the behaviour merged in Spec 300.
- **FR-011**: An unchanged measurement MUST be a no-op: no `setPixelRatio`, no `setSize`, no extra
  draw.
- **FR-012**: The existing 2.2 MP budget, `PIXEL_RATIO_STEPS` and the 3× ceiling MUST remain the
  baseline. No limit change is part of this feature.
- **FR-013**: Browser zoom, operating-system display scaling, a window move between monitors,
  rotation, viewport resize, fullscreen, a hidden tab and a bfcache restore MUST each have a
  defined detection path.
- **FR-014**: The feature MUST degrade safely when a signal is unavailable (for example a browser
  without `device-pixel-content-box` or without `matchMedia` change listeners).
- **FR-015**: The change MUST be verified in a real browser and on physical devices for the
  signals that cannot be emulated; unverified signals MUST be reported as unverified.

### Key Entities *(include if data involved)*

This feature has no persisted data. The runtime facts it uses are:

- **Display ratio**: the live `window.devicePixelRatio`.
- **Surface box**: the canvas CSS width and height.
- **Fitted density**: the chosen ladder step and the resulting drawing-buffer size.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a real browser, with the canvas CSS rectangle unchanged, a DPR change from 1 to 2
  updates the buffer from 480 × 632 to 960 × 1264 within two animation frames of the delivered
  event.
- **SC-002**: A physical window move from a DPR 1 display to a DPR 2 display, and back, produces
  the matching buffer change without a reload.
- **SC-003**: Across a density change, the chamber count stays 12, `data-meter-renderer` stays
  `three`, the complete CSS fallback stays absent, and the scene inventory (lights, shadows,
  material count, particle count, program count) is identical.
- **SC-004**: A live reveal after a density change still lands on the stored chamber, percentage,
  colour, chip and number, with the authored timeline durations unchanged.
- **SC-005**: The drawing buffer never exceeds 2.2 MP at DPR 1, 2, 2.5 and 3 on the tested stage
  sizes, and honours the 1× floor.
- **SC-006**: No steady-state work is added: no timers, no interval, no per-frame DPR read, and the
  draw-call and triangle counts are unchanged.
- **SC-007**: The 390 × 844 DPR 3, 820 × 1180 DPR 2 and 1440 × 900 DPR 2 profiles keep the Spec 300
  renderer, composition and overflow results.

## Assumptions

- The browser can create a WebGL context. Without one, the complete CSS meter remains the correct
  final renderer, unchanged.
- The 2.2 MP budget and the ladder are accepted as the baseline; any change needs separate owner
  approval.
- Emulated DPR changes and synthetic events are acceptable for automated regression of the code
  path, but they do not prove browser behaviour. Physical verification is required and is listed
  in `plan.md`.
- The complete experience is already identical at a given density; changing density only
  re-rasterizes it. No scene property depends on the pixel ratio.
- No new dependency is needed; the required browser APIs are already available in the supported
  browsers or have safe fallbacks.
