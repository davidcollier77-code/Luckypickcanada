# Feature Specification: Capability-Based Render Quality

**Feature Branch**: `spec-299-capability-based-render-quality`

**Created**: 2026-12-14

**Status**: Implementation in progress

**Input**: Owner request to deliver the Lucky Meter's complete premium 3D experience on phones,
tablets and desktops without assigning a lower visual tier because a device is identified as a
Samsung Galaxy A17 or another lower-tier device. The A17 is one compatibility target, not the
quality policy. Prepare the experience with the existing preload system instead of reducing the
instrument. Prefer density and frame cadence before any visual detail.

## Investigation that defines the problem

Spec 278 (PR #2134) already removed the A17's original downgrade on the **instrument**: the meter
scene measures its own canvas, so a 331 × 436 CSS canvas at 3× is 1.30 MP, fits the 2.2 MP surface
budget and resolves the `high` tier at 3×. The memory hint, the coarse pointer and the page viewport
no longer decide the meter's tier. No code branches on a device model, vendor or user-agent string.

Two defects remain in the same class.

1. **The surface budget decides the detail tier, not only the density.** On the surface path the
   `high` tier requires `nativeSurfacePixels <= 2,200,000`. When a capable device's canvas is
   larger than that, the resolver returns the whole `balanced` profile, which removes two of the
   four lights, shadows, the wheel's coated well, the full shader detail and the larger spark
   budget. This is the opposite of the required order: a larger surface should reduce density, not
   visual design. Measured on the current resolver with eight hardware threads:

   | Canvas | Native pixels | Current result | Consequence |
   | --- | --- | --- | --- |
   | 331 × 436 at 3× (A17 instrument) | 1.30 MP | `high` at 3× | Correct |
   | 544 × 716 at 3× (tablet-shaped) | 3.51 MP | `balanced` at 1.6× | Lighting and effects lost for a buffer-size reason |
   | 700 × 800 at 2× (desktop-shaped) | 2.24 MP | `balanced` at 1.6× | Same loss at a buffer only 2% over the budget |
   | 360 × 780 at 3× (full-screen leaf layer) | 2.53 MP | `balanced` at 1.6× | Soft introduction pile |

2. **The arrival leaf pile still resolves from the page viewport.** `LuckyMeterArrivalLeaves` calls
   `getRenderQuality()` without a measured surface. On the A17 profile that is the legacy viewport
   path, which the 4 GB memory hint and the coarse-pointer 3× gate send to `balanced`. The pile is
   painted at 1.6× (1.875× upscale) and is visibly softer than the 3× instrument beside it at the
   first visible frame. The layer's own canvas is a bounded full-screen buffer: at 360 × 780 the
   ladder fits 2.5× (1.755 MP) inside the same 2.2 MP budget.

The 4 GB Device Memory report and the coarse pointer are not used on the surface path; they still
decide callers that do not measure a canvas. Removing those legacy gates is not part of this work.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every capable device keeps the complete instrument (Priority: P1)

As a visitor on a phone, tablet or desktop with six or more hardware threads, I want the complete
gold, glass, lighting, reflection and effect treatment, even when my canvas is large enough that it
cannot be drawn at full native density.

**Why this priority**: This is the owner's stated outcome and the defect above.

**Independent Test**: Resolve the tier for the A17 instrument, a 544 × 716 tablet canvas at 3× and a
700 × 800 desktop canvas at 2×, each with eight hardware threads. All three must resolve `high`; the
density must be the highest ladder step that fits the 2.2 MP budget, not the balanced 1.6× cap.

**Acceptance Scenarios**:

1. **Given** an eight-thread device and a canvas larger than 2.2 MP at native density, **When** the
   tier resolves, **Then** it resolves `high` and its pixel ratio is the highest fitting ladder step.
2. **Given** the same device and a canvas that fits at native density, **When** the tier resolves,
   **Then** it resolves `high` at native density, capped at 3×.
3. **Given** a four- or five-thread device, **When** the tier resolves through a measured surface,
   **Then** it keeps the `balanced` profile and the 1.6× density cap.
4. **Given** Save-Data, ≤ 2 GB, ≤ 2 threads or the constrained profile, **When** the tier resolves,
   **Then** it resolves `constrained` exactly as before.

### User Story 2 - The introduction matches the instrument (Priority: P1)

As a visitor, I want the resting leaf pile at the first visible frame to be as sharp as the
instrument it surrounds, not a softened layer that is replaced by a sharper scene.

**Why this priority**: The introduction is the first impression and must not be a temporary
inferior presentation.

**Independent Test**: Load the A17 profile and compare the leaf canvas backing ratio with the ladder
result for its own CSS size. It must be 2.5× (the budget fit), not the 1.6× viewport cap.

**Acceptance Scenarios**:

1. **Given** the A17 profile, **When** the arrival leaves mount, **Then** they resolve from the
   measured leaf canvas and paint at 2.5×.
2. **Given** a four-thread device, **When** the arrival leaves mount, **Then** they keep the
   balanced 1.6× density.
3. **Given** a zero-sized canvas (hidden stage, server render, jsdom), **When** the leaves resolve,
   **Then** the unchanged viewport path applies.
4. **Given** the leaves finish, **When** they remove themselves, **Then** the instrument's own
   surface is unchanged.

### User Story 3 - The policy is guarded and explained (Priority: P2)

As a maintainer, I want the detail/density split and its limits pinned by tests and documented, so a
future change cannot re-conflate them or quietly reintroduce a device-class downgrade.

**Why this priority**: The previous defect was a policy error, not a rendering error.

**Independent Test**: The unit matrix covers phone, tablet, desktop and large-surface profiles; the
diagnostics name `canvas-surface` when density is stepped down and `capability` when sub-six-thread
hardware selects `balanced`.

**Acceptance Scenarios**:

1. **Given** a capable device with a density step-down, **When** the budget is described, **Then**
   `canvas-surface` is named and the report states the native and fitted values.
2. **Given** a four-thread surface, **When** the budget is described, **Then** both
   `canvas-surface` and `capability` are named when both apply.
3. **Given** the A17 instrument canvas, **When** the budget is described, **Then** it is reported as
   fully granted.

### Edge Cases

- A missing or zero-sized surface keeps the unchanged viewport path.
- Unknown hardware hints never restrict a device; they resolve `high` on the surface path.
- The pixel ratio never exceeds the device ratio, the 3× ladder ceiling or the 2.2 MP budget.
- The cap is fixed when the surface is created; a later resize re-measures the buffer without
  re-resolving the tier.
- Reduced motion, WebGL loss, the CSS fallback, the readiness hub and the storyboard are unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On the surface path, the detail tier MUST be selected by hardware capability alone:
  the unchanged constrained floor first, then `high` when threads are unknown or at least six,
  otherwise `balanced`.
- **FR-002**: On the surface path, the pixel ratio MUST be selected by the measured canvas and the
  2.2 MP budget through `resolveSurfacePixelRatio`, and MUST NOT select the detail tier.
- **FR-003**: A `high` result MUST use the fitted density for its `maxPixelRatio`; a `balanced`
  result MUST keep the balanced profile's existing 1.6× cap.
- **FR-004**: The `deviceMemory >= 6` rule, the coarse-pointer gate and the viewport backing-store
  gate MUST remain only on the no-surface viewport path.
- **FR-005**: The constrained floor MUST remain unchanged on both paths.
- **FR-006**: `LuckyMeterArrivalLeaves` MUST pass its measured canvas size when it resolves its
  quality, with the viewport path when the canvas has no layout size.
- **FR-007**: The meter scene's existing measured-surface call MUST keep resolving the A17
  instrument at `high` and 3×.
- **FR-008**: `describeRenderBudget` MUST name `canvas-surface` whenever the fitted density is below
  native density, and `capability` when known sub-six-thread hardware selects `balanced`.
- **FR-009**: The change MUST add no renderer, preloader, animation clock, dependency, device
  identity branch, forced GPU preference or new visual asset.
- **FR-010**: The four seasonal palettes and their twelve colours, number selection, tier logic,
  animations, audio, persistence, accessibility and fallback behaviour MUST be unchanged.
- **FR-011**: The production build MUST remain strictly below 495 MiB, and the PR MUST carry its
  Spec Kit artifacts, exact QA scope declaration and verification evidence.

## Success Criteria *(mandatory)*

- **SC-001**: The A17 instrument resolves `high` at 3×. The A17 leaf layer resolves `high` at 2.5×.
- **SC-002**: A 544 × 716 canvas at 3× and a 700 × 800 canvas at 2×, each with eight threads, resolve
  `high` at 2× and 1.6× respectively instead of `balanced` at 1.6×.
- **SC-003**: A four-thread surface still resolves `balanced` at 1.6×; every constrained case still
  resolves `constrained`.
- **SC-004**: The viewport path returns byte-identical results for every existing profile.
- **SC-005**: Focused unit tests, TypeScript, the pre-submission gate and a production build pass;
  the build stays below 495 MiB.
- **SC-006**: The production rendering path is measured on phone, tablet and desktop browser
  contexts; the A17 is one of them. Physical-device limits are recorded separately.
