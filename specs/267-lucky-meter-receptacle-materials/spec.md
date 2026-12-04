# Feature Specification: Lucky Meter Spout and Vessel Material Language

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`

**Created**: 2026-12-04

**Status**: Draft

**Input**: Owner instruction: "This is Phase 3: supporting components. Keep Phase 4, the Lucky Spark finale, as a separate future phase. Do not combine them in Spec 266. Revise Spec 266 to cover only the spout and vessel material work. Remove the entire Spark finale workstream, including the flourish, Sky Writing CSS cleanup, component changes and related tests. We will address those separately in Phase 4. Keep the receptacle material requirements, constrained-tier shader requirements, mesh naming, and existing dev-only 'lucky-meter-instrument' evaluation approach. Use the existing Workbench workflow for material exploration; do not create another replica or integrate Workbench into production. In Build mode, begin by verifying the current branch, working tree, full HEAD SHA and freshest 'origin/main'. Do not touch PR #2118 or its branch. Then complete the Spec Kit specify, plan and tasks stages for Phase 3 before implementing it. Keep this to one focused Phase 3 PR against 'main', left open and unmerged. Preserve the existing functionality, wheel materials, seasonal palettes and all previously agreed constraints."

## Scope

This specification covers the Lucky Meter's two supporting components and the material language
they wear: the fixed 7:30 spout (socket, arm pipe, channel, mouth, throat and lip) and the
receiving crystal vessel (glass body, glass edge, rim, turned foot and foot ring). It also covers
the development-only evaluation of that language in the existing `lucky-meter-instrument` Creative
Workbench scene, and the constrained-tier shader contract for the vessel's crystal.

Out of scope, and reserved for Phase 4 or later phases: the Lucky Spark finale, the missing
`lucky-sky-writing__flourish`, any Sky Writing CSS cleanup, and the related finale tests. This
specification neither fixes nor claims that work. Also out of scope: the wheel and its material
family (owned by the open PR #2118 branch and not touched here), the Lucky Number plaque, the
colour bar, the banner, the selection maths, the reveal choreography, and any animation or audio
change. The liquid's colour stream and the pour glow stay the reveal's behaviour, not a finish.

## Context

1. The spout's metals are inline. The socket, socket ring, tube, mouth and lip each receive the
   scene's single warm `gold` object, and the throat is a one-off dark unlit material. No spout
   surface names a finish, so the pour cannot be reviewed or tuned in one place.
2. The vessel is inline too. Its glass and rim are two `createCrystalMaterial` shaders whose tint,
   facet and brightness values are written at the call site; the edge catch and the foot ring are
   one-off unlit materials. The vessel's finishes have no home and no names.
3. The crystal shader compiles one fragment source at every tier. On the constrained tier it still
   runs its refraction pick-up, its diamond-lattice hash and its twinkle path, which is the
   high-tier program wearing a lower tier's device.
4. The spout and the vessel are the only unnamed geometry in the meter. Every chamber, the number
   token and the liquid light carry names, so the receptacle's own materials cannot be inspected
   as one subtree by the tests or by the Workbench.
5. The existing `lucky-meter-instrument` Workbench scene builds its own gold and its own simple
   crystal, so the approved receptacle language is not the thing being judged there.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The spout reads as one poured gold instrument (Priority: P1)

As a visitor, I see the fixed 7:30 spout as one object: a warm cast socket, a continuous gold
arm, an open mouth with a dark bore and a lip that catches the same light, rather than a set of
differently-lit metal parts.

**Why this priority**: The spout is the meter's pointer and its pour; the owner's request is its
material language.

**Independent Test**: Build the production scene and inspect the named spout subtree: every metal
surface resolves to one finish role, the bore is cold and unlit, and the pour glow is still driven
by the reveal, not by a finish.

**Acceptance Scenarios**:

1. **Given** the production meter, **When** the spout is built, **Then** its socket, ring, tube,
   mouth and lip are created from the shared receptacle finish family and none constructs an inline
   material of its own.
2. **Given** a running pour, **When** the reveal advances, **Then** the channel's glow still follows
   the pour progress and the spout geometry and fixed 7:30 angle are unchanged.

---

### User Story 2 — The vessel is cut crystal with one material home (Priority: P1)

As a visitor, the receiving vessel is a single cut-crystal object: a thick wall, a bright rim, a
hard edge catch and a turned gold foot, all reading as one instrument at every quality tier.

**Why this priority**: The vessel is where the colour arrives; its material language is the second
half of the owner's request.

**Independent Test**: Build the scene at each tier and inspect the named vessel subtree: the glass
and rim come from the shared family, and the constrained tier compiles the reduced crystal program.

**Acceptance Scenarios**:

1. **Given** the production meter, **When** the vessel is built, **Then** its glass, rim, foot and
   foot ring come from the shared receptacle finish family, and the glass edge highlight does too.
2. **Given** the constrained tier, **When** the vessel is built, **Then** every vessel material is a
   standard, unlit or shader material — never a physical material — and the crystal fragment source
   contains no refraction, diamond-lattice hash, twinkle or reflected-strip path.
3. **Given** the high and balanced tiers, **When** the vessel is built, **Then** the full crystal
   fragment source is compiled and unchanged.

---

### User Story 3 — The existing Workbench scene evaluates the same language (Priority: P2)

As the developer, I can open the existing `lucky-meter-instrument` scene in the Creative Workbench,
switch tiers, freeze a frame and capture it, so the approved spout and vessel language is judged
before it reaches the visitor — with no second replica and no sandbox on the site.

**Why this priority**: The owner asked to keep the existing evaluation path, not to add another one.

**Independent Test**: Open `/workbench/creative`, select the Lucky Meter instrument, capture the
spout and vessel at both quality tiers, and confirm the production scene never imports the sandbox.

**Acceptance Scenarios**:

1. **Given** the Workbench, **When** the instrument scene is selected, **Then** its spout and vessel
   are built from the same shared finish family and the same crystal factory as production.
2. **Given** the production build, **When** a visitor loads the Lucky Meter, **Then** no Workbench
   module, replica or sandbox route is imported, and the catalogue still offers one instrument.

### Edge Cases

- A tier whose quality object is missing resolves as balanced, and the full crystal program is
  compiled; the constrained tier is the only reduced one.
- Reduced motion keeps the vessel and its materials; the Workbench captures at a frozen time rather
  than depending on animation.
- A finish role that does not exist falls back to the spout's gold rather than throwing.
- A capture whose canvas cannot be read back reports the reason instead of writing an empty image.

## Requirements *(mandatory)*

- **FR-001**: The shared material library MUST gain a receptacle finish family (spout, trim, bore,
  rim edge, vessel glass, vessel rim) that every spout and vessel surface uses, instead of inline
  materials at the call site.
- **FR-002**: The existing `gold`, `enamel`, `glass` and `glow` presets MUST keep their current
  behaviour and values, so the wheel, the plaque and other experiences are unaffected.
- **FR-003**: The vessel's crystal MUST remain a shader material at every tier and MUST never be
  constructed as a physical material at any tier.
- **FR-004**: The crystal shader MUST have a full and a reduced fragment source; the constrained
  tier MUST compile the reduced source, which contains no refraction, diamond-lattice hash,
  twinkle or reflected-strip path.
- **FR-005**: One shader-detail decision MUST select the crystal source, and the high and balanced
  tiers MUST compile the full source unchanged.
- **FR-006**: The spout and vessel groups and their surfaces MUST have stable names so their
  materials can be inspected as two subtrees.
- **FR-007**: The spout channel's pour glow MUST stay reveal-driven behaviour; no finish may take
  over its opacity.
- **FR-008**: The production scene's selection, reveal, DOM hooks, seasonal palettes, audio,
  lifecycle and the fixed 7:30 spout angle MUST be unchanged, and the production build MUST remain
  strictly below 495 MiB.
- **FR-009**: The existing development-only `lucky-meter-instrument` Workbench scene MUST evaluate
  the same finish family and crystal factory; no new replica, scene, route or catalogue entry may
  be added, and the production scene MUST never import the Workbench prototype.
- **FR-010**: The Lucky Spark finale, the flourish, the Sky Writing CSS and their tests MUST be
  left untouched by this task, as Phase 4 work.

## Success Criteria *(mandatory)*

- **SC-001**: Automated checks cover every receptacle finish role, proving each one is created from
  the shared library rather than inline.
- **SC-002**: Automated checks prove the constrained tier avoids the physical material path and the
  full-only crystal shader paths, by inspecting material class and fragment source rather than
  property values alone.
- **SC-003**: The Workbench spout and vessel are captured at both quality tiers and the captures are
  inspected before submission.
- **SC-004**: The full unit suite, `tsc --noEmit`, `./freebuff-verify.sh --pre-submit` and the
  affected Playwright suites pass.
- **SC-005**: The production build is measured and remains strictly below 495 MiB.

## Assumptions

- No committed screenshot baseline covers the Lucky Meter, so no visual baseline is updated.
- The Workbench instrument is a development artefact; it is not mounted by a visitor route and does
  not replace Playwright QA.
- The four seasonal palettes and all 48 colours are unchanged by this phase; the wheel phase owns
  their automated coverage.
- The liquid fill, surface and meniscus materials belong to the reveal's colour delivery and are not
  redefined here.
- The wheel's material family and PR #2118 are not read or edited by this task beyond the files it
  must share for a rebase.
