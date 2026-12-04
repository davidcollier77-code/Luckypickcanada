# Feature Specification: Lucky Meter Wheel and Material Language

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-wheel-materials`

**Created**: 2026-12-04

**Status**: Draft

**Input**: Owner instruction: "Use Creative Workbench to create and refine a separate replica of the 12-chamber Lucky Meter wheel. Experiment with the wheel's housing, bezel, metal and glass finishes, chamber details, lighting and reflections. Evaluate the design there, then implement the approved improvements in the production wheel. Do not connect the production scene to the Workbench or add the replica to the live website. The scope is the wheel and its material language only. The supporting components, Spark finale and animation/audio refinements remain separate future phases. Extend the shared material library without unintentionally changing existing presets for other experiences. Make sure the constrained tier genuinely avoids the high-tier-only shader paths, and strengthen the tests so they verify this rather than checking material properties alone. Preserve all four seasonal palettes and their exact 12 HEX values each. Cover all 48 colours in automated checks and capture each palette at both quality tiers, showing all 12 chambers. Also inspect the landing behaviour in both tiers. Create the new branch from the current updated origin/main after verifying that PR #2115 is included. Leave the merged PR branch untouched. Check protected-area requirements against every file that will change."

## Scope

This specification covers the twelve-chamber wheel — its housing, case, bezel, plate, spokes, compartment
band and the twelve seasonal cells — and the material language those parts wear: the metal layers, the
cavity enamel, the cell glass, and the reflections that light them. It also covers a development-only
Creative Workbench replica used to evaluate that language before the production wheel adopts it.

Out of scope, and reserved for later features: the fixed spout and pointer assembly, the receiving
crystal vessel, the Lucky Number plaque, the colour bar, the banner, the Little Spark finale, and any
animation, choreography or audio change. The production scene is not connected to the Workbench, and the
replica is never mounted by a visitor route.

## Context

The wheel is one `THREE.Group` inside `app/lib/lucky-meter/meter-scene.js`. Its twelve seasonal
compartments are already built from real geometry, and the selection maths, palettes and DOM hooks are
settled. What remains is its material language and the tier contract around it:

1. Four metal finishes are written inline in the scene (`gold`, `polishedGold`, `bronze`, `warmGold`),
   plus an inline gasket, an inline reading-well `MeshPhysicalMaterial` and an inline enamel inlay. Only
   the bare `gold()` preset comes from the shared library, so the wheel's finish family has no single
   home and cannot be reviewed or tuned in one place.
2. The shared library documents that glass transmission and clear-coat are high-tier only, but the
   wheel's clear-coated well and enamel inlay are created with `MeshPhysicalMaterial` at every tier.
   The constrained tier therefore compiles the physical material path the library claims to avoid.
3. The cell's two custom shaders are compiled from one source at every tier. Bubbles are disabled by a
   uniform on the constrained tier, but the fragment program that contains the bubble, refraction and
   twinkle paths is still the program it runs.
4. The compartment band is a run of inline magic numbers, and `METER_LAYOUT.wheel.outerRadius` (1.06)
   under-reports the housing lip the profile actually reaches (1.116), so the layout contradicts the
   geometry it is supposed to describe.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The wheel wears one coherent finish family (Priority: P1)

As a visitor, I see the wheel as one instrument: a warm cast housing, a polished lip and bezel, a deep
bronze case, satin compartment frames and glass cells that catch the same light, rather than a set of
differently-lit metal parts.

**Why this priority**: The owner's primary request is the wheel's material language.

**Independent Test**: Render the production wheel at desktop size and confirm the housing, lip, bezel,
spokes, frames and cells read as one family, with the four seasonal palettes unchanged.

**Acceptance Scenarios**:

1. **Given** the production wheel, **When** it is rendered, **Then** every wheel metal is created from
   the shared library's wheel finish family and no wheel metal is constructed inline.
2. **Given** the production wheel, **When** the seasonal palette changes, **Then** all twelve cells
   change together and keep their exact palette HEX.

### User Story 2 — The constrained tier runs only its own shader paths (Priority: P1)

As a visitor on a low-powered device, I get a wheel whose materials and shaders are genuinely the
reduced set, not the high-tier set with some effects multiplied by zero.

**Why this priority**: The owner asked for the tier contract to be real and tested.

**Independent Test**: Build the scene at each tier and inspect the created materials: the constrained
scene must contain no physical material and no shader source containing the high-only paths.

**Acceptance Scenarios**:

1. **Given** the constrained tier, **When** the wheel is built, **Then** the reading well and enamel
   inlay are standard materials with no clear-coat or transmission configuration at all.
2. **Given** the constrained tier, **When** the cell shaders are built, **Then** their fragment source
   omits refraction, bubble and twinkle paths, and the high and balanced tiers keep them.

### User Story 3 — A separate replica evaluates the language first (Priority: P2)

As the developer, I can mount a separate twelve-chamber wheel in the Creative Workbench, switch finish
studies, tiers and palettes, freeze a frame and capture it, so a material change is judged before the
production wheel changes.

**Why this priority**: The owner asked for the evaluation step, not only the result.

**Independent Test**: Open `/workbench/creative`, select the wheel replica, and capture each seasonal
palette at both quality tiers with all twelve chambers visible.

**Acceptance Scenarios**:

1. **Given** the Workbench, **When** the replica scene is selected, **Then** it renders twelve
   chambers, its housing, bezel and glass, and it offers finish studies, tiers and palettes.
2. **Given** the production build, **When** a visitor loads the Lucky Meter, **Then** the replica is
   not imported, not mounted and adds nothing to the visitor bundle graph.

### Edge Cases

- A palette with fewer than twelve entries leaves the remaining cells on their seeded colour rather
  than throwing.
- Reduced motion keeps the wheel, its landing position and its materials; the replica adds no motion.
- A tier whose quality object is missing resolves as balanced, as it does today.
- A capture whose canvas cannot be read back reports the reason instead of writing an empty image.

## Requirements *(mandatory)*

- **FR-001**: The shared material library MUST gain a wheel finish family (housing, polished, bronze,
  ornament, gasket, well, enamel) that the production wheel uses for every one of its surfaces.
- **FR-002**: The existing `gold`, `enamel`, `glass` and `glow` presets MUST keep their current
  behaviour and defaults, so other experiences are unaffected.
- **FR-003**: On the constrained tier, no wheel material may be a physical material, and clear-coat,
  transmission, thickness and IOR MUST be absent rather than disabled by value.
- **FR-004**: The twelve cell shaders MUST be built in a full and a reduced variant; the constrained
  tier MUST compile the reduced fragment source, which contains no refraction, bubble or twinkle path.
- **FR-005**: All four seasonal palettes MUST keep their twelve exact HEX values, and every one of the
  48 colours MUST reach both the opaque cell fill and its glass face unchanged.
- **FR-006**: The wheel's compartment band and housing lip MUST be described by named layout values
  instead of inline magic numbers, with identical geometry.
- **FR-007**: A development-only Workbench replica of the twelve-chamber wheel MUST exist, be
  registered through the existing catalogue and runtime, and never be imported by the production scene
  or a visitor route.
- **FR-008**: The production scene's selection, reveal, DOM hooks, palettes, audio and lifecycle MUST be
  unchanged, and the production build MUST remain strictly below 495 MiB.

## Success Criteria *(mandatory)*

- **SC-001**: Automated checks cover all 48 palette colours through the production scene's fill and
  glass uniforms at both the high and constrained tiers.
- **SC-002**: Automated checks prove the constrained tier avoids the physical material path and the
  high-only shader paths, by inspecting material class, configuration keys and fragment source rather
  than property values alone.
- **SC-003**: Each of the four palettes is captured at both quality tiers with all twelve chambers
  visible, and the wheel's landing behaviour is inspected at both tiers.
- **SC-004**: The full unit suite, `tsc --noEmit`, `./freebuff-verify.sh --pre-submit` and the affected
  Playwright suites pass.
- **SC-005**: The production build is measured and remains strictly below 495 MiB.

## Assumptions

- The Workbench replica is a development artefact; it is not a second production renderer and does not
  replace Playwright QA.
- The finish values evaluated in the replica are the ones the production wheel adopts; no separate
  "approved" record exists beyond this specification, the captures and the shared tokens.
- No committed screenshot baseline covers the meter, so no visual baseline is updated.
