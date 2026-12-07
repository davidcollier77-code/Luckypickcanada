# Feature Specification: Surface-Aware Render Quality

**Feature Branch**: `freebuff/e93ee229eb5b9c04b844e3b3`

**Created**: 2026-12-07

**Status**: Implementation in progress

**Input**: Owner request to make the Lucky Meter's 3D graphics crisp and rich on the Samsung
Galaxy A17 5G (SM-A176W) while preserving the full quality available to more capable devices. The
owner approved Phase 1 only: fix the quality-tier eligibility using the meter canvas's own backing
store and allow native-resolution rendering on the A17. The runtime governor and the MSAA change
remain deferred until device measurements exist.

## Investigation that defines the problem

The meter is already rendered by Three.js. The CSS meter is the first paint and the permanent
fallback for a browser without WebGL, a failed surface or a lost context; the quality tier never
selects it. What the reviewed phone receives is the lowest 3D tier (`balanced`), because
`resolveRenderQuality` reads the **page viewport** and the raw memory hint:

- `navigator.deviceMemory >= 6` can never be satisfied by a 4 GB or 6 GB phone: the Device Memory
  API reports a power of two (4 GB → 4, 6 GB → 4), so the rule silently means "8 GB only".
- `coarsePointer && pixelRatio >= 3` vetoes the high tier on any 1080p, 3× phone, even with 8 GB.

On the reviewed handset the meter canvas is about 331 × 436 CSS px. At the balanced tier it is
rasterized at 530 × 698 and upscaled 1.875× to the 993 × 1308 physical box, and it loses two of its
four lights, the wheel's clear-coated well and a large share of its geometric detail. The same
canvas at native density is only 1.30 MP — about half the 2.53 MP screen.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A mainstream 1080p phone gets the meter's full quality (Priority: P1)

As a visitor on a Galaxy A17 5G, I want the Lucky Meter to look crisp and rich — native-density
metal edges and the complete gold, enamel and lighting treatment — instead of a softened,
flatter version of the same instrument.

**Why this priority**: This is the reported defect and the owner-approved outcome.

**Independent Test**: Load `/lucky-meter` in a 360 × 780, DPR 3, coarse-pointer context with 4 GB /
8-core hints. The meter must render with Three.js and a canvas backing store at native-density
class, with no horizontal overflow.

**Acceptance Scenarios**:

1. **Given** a 4 GB, 8-core, 1080p phone with a coarse pointer, **When** the meter resolves its
   tier, **Then** it resolves the high tier without depending on the unreportable memory value.
2. **Given** the same phone, **When** the canvas is measured, **Then** it is rasterized at the
   device's native pixel ratio rather than 1.6×.
3. **Given** the high tier, **When** the instrument is drawn, **Then** the four-light rig, the
   coated well and the full geometric detail are present.
4. **Given** the phone viewport, **When** the page is composed, **Then** the meter, readout and
   plaque keep their current layout and no horizontal overflow appears.

### User Story 2 - Capable devices keep their quality and weak devices keep their protection (Priority: P1)

As a visitor on a desktop, tablet or genuinely constrained device, I want the change to leave my
experience exactly as it is: high-tier devices keep every effect, and constrained devices keep the
existing lower tier and fallback.

**Why this priority**: The change must be additive and must not reduce quality or remove a
safeguard anywhere else.

**Independent Test**: Resolve the tier through the unchanged viewport path for desktop, 4K,
Save-Data, 2 GB and 2-core profiles and confirm the existing results. Resolve through the surface
path for a large canvas and confirm it does not receive a higher budget than it fits.

**Acceptance Scenarios**:

1. **Given** no measured render surface, **When** the tier resolves, **Then** the current viewport
   gates and results are unchanged.
2. **Given** Save-Data, 2 GB of memory, 2 cores or the constrained profile, **When** the tier
   resolves through either path, **Then** it resolves `constrained`.
3. **Given** a canvas too large for the native-density budget, **When** the tier resolves, **Then**
   it steps down the pixel ratio rather than allocating the full native buffer.
4. **Given** a workbench or harness that forces a tier, **When** the meter mounts, **Then** the
   forced tier is used unchanged.

### User Story 3 - CI catches this class of regression (Priority: P2)

As a maintainer, I want an automated browser check shaped like the reviewed phone, so a future
change cannot quietly downgrade a mainstream phone again while the existing DPR-1 mobile projects
keep passing.

**Why this priority**: The existing mobile Playwright projects run at `deviceScaleFactor: 1`, where
the meter resolves the high tier at 1×. They cannot see the phone's real 3×/4 GB path.

**Independent Test**: Run the new visual spec; it fails if the meter's canvas stops rendering at
native-density class in the A17 context.

**Acceptance Scenarios**:

1. **Given** the visual suite, **When** it collects specs, **Then** the A17 spec is discovered,
   reachable from the impact map and assigned one shard.
2. **Given** an A17-shaped context, **When** the meter is ready, **Then** the spec asserts Three.js,
   a canvas backing store of at least 2.4× its CSS size and no horizontal overflow.
3. **Given** a change to the shared capability layer or the meter, **When** the visual selector
   runs, **Then** the A17 spec is selected.

### Edge Cases

- A zero-sized canvas (hidden stage, server render, jsdom) must fall back to the unchanged viewport
  path, never to an invalid pixel ratio.
- A canvas too large for the native-density budget must step down the pixel ratio and stay on the
  balanced tier.
- Reduced motion still selects Three.js with one composed frame; it is not a quality downgrade.
- A lost context still falls back to the complete CSS meter and restores when the context returns.
- The resolved cap is fixed when the scene is created; a later resize re-measures the drawing
  buffer but does not re-resolve the tier. This limitation is recorded, not hidden.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `resolveRenderQuality` MUST accept an optional measured render surface in CSS pixels.
- **FR-002**: With a render surface, the density decision MUST use the canvas's own backing store,
  not the page viewport.
- **FR-003**: The high tier on the surface path MUST require: not constrained, at least six
  hardware threads, and a canvas that fits the native-density 3D pixel budget.
- **FR-004**: The surface path MUST NOT use the `deviceMemory >= 6` rule, which the Device Memory
  API cannot satisfy below 8 GB.
- **FR-005**: The surface path MUST choose its pixel ratio from a bounded ladder, capped at the
  device ratio and at 3×, selecting the highest step that fits the same budget. A scene that earns
  the high tier MAY spend that fitted native density; a device that does not earn the high tier
  MUST keep the balanced profile's existing 1.6× cap rather than gaining native density through its
  bounded canvas.
- **FR-006**: Without a render surface, every current rule and result MUST be unchanged, including
  the viewport backing-store gate, the coarse-pointer gate and the memory rule.
- **FR-007**: The constrained floor MUST remain unchanged for Save-Data, ≤2 GB, ≤2 cores and the
  constrained profile on both paths.
- **FR-008**: The Lucky Meter MUST pass its measured canvas size when it resolves its own tier; a
  caller-supplied (forced) tier MUST bypass the surface path.
- **FR-009**: Render-budget diagnostics MUST report the canvas surface and name `canvas-surface`
  when it is the limiter, plus `capability` when known sub-six-core hardware also selects the
  balanced tier, without changing the existing viewport report.
- **FR-010**: The visual suite MUST contain an A17-emulated check that asserts Three.js, a native-
  density-class backing store and no horizontal overflow, and it MUST be reachable from the impact
  map, planned into one shard and included in the discovered spec count.
- **FR-011**: The change MUST add no renderer, graphics system, dependency, device-identity branch
  or forced GPU preference, and MUST preserve the CSS fallback, readiness hub, storyboard,
  animation choreography and audio.
- **FR-012**: The production build MUST remain strictly below 495 MiB, and the PR MUST carry its
  Spec Kit artifacts, exact QA scope declaration and verification results.

## Success Criteria *(mandatory)*

- **SC-001**: The reviewed A17 profile (4 GB reported, 8 cores, 360 × 780, DPR 3, coarse pointer,
  ~331 × 436 canvas) resolves the high tier at 3×.
- **SC-002**: Desktop, 4K, Save-Data, 2 GB and 2-core profiles resolve exactly as they did before.
- **SC-003**: The A17 browser check passes with `data-meter-renderer="three"`, an effective canvas
  ratio of at least 2.4 and no horizontal overflow; it fails at the previous 1.6 cap.
- **SC-004**: The full unit suite, TypeScript, the pre-submission gate and a production build pass;
  the measured build stays below 495 MiB.
- **SC-005**: The visual suite discovers 19 specs, every one is reachable from the impact map, and
  the two committed shards remain within the existing balance tolerance.
