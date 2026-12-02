# Feature Specification: Shared Animation and Image-Delivery Standards

**Feature Branch**: `242-animation-image-delivery-guidance`

**Created**: 2026-11-30

**Status**: Complete — implementation prepared for a dedicated governance pull request

**Input**: Owner-authorized request to add concise, shared animation and raster-image delivery rules to `AGENTS.md`.

## User Scenarios & Testing

### User Story 1 — Consistent visual implementation (Priority: P1)

ChatGPT and Freebuff consult one shared standard before creating or polishing visual experiences. Each agent can identify the intended roles of Framer Motion, Three.js, GSAP, CSS, Canvas and WebGL without introducing competing systems or replacing working effects.

**Why this priority**: A single shared rule prevents inconsistent animation choices and protects the site's established rendering architecture.

**Independent Test**: Inspect the shared graphics section in `AGENTS.md` and run the existing governance test that reads this section.

**Acceptance Scenarios**:

1. **Given** either agent creates or polishes a React/DOM interaction, **When** an animation library is appropriate, **Then** the guidance prefers the existing Framer Motion dependency without authorizing an unapproved major upgrade or import migration.
2. **Given** a feature uses Three.js or an existing GSAP timeline, **When** the guidance is applied, **Then** those systems retain their established responsibilities and are not replaced by Framer Motion.
3. **Given** an effect already uses CSS, Canvas 2D or WebGL, **When** it remains suitable, **Then** it is preserved rather than moved to a competing renderer or runtime.
4. **Given** raster imagery is delivered, **When** AVIF is suitable, **Then** AVIF remains preferred with WebP fallback and the original artwork, quality, transparency and sizing are preserved.

### Edge Cases

- A task requires a renderer-specific effect or a complex timeline; use the existing suitable engine rather than forcing Framer Motion onto it.
- A browser or device cannot use an accelerated animation path; preserve a usable fallback and do not claim GPU acceleration is guaranteed.
- A source image is unsuitable for AVIF conversion or has format-specific transparency/quality requirements; retain an appropriate format and fallback rather than blindly converting it.
- An existing experience depends on exact animation timing, artwork, sound or layout; preserve it unless the owner authorizes that specific change.

## Requirements

### Functional Requirements

- **FR-001**: `AGENTS.md` MUST add the animation and image-delivery guidance within the existing 🟢 shared `Graphics and creative work` section and explicitly label it `[BOTH — CHATGPT AND FREEBUFF]`.
- **FR-002**: The guidance MUST prefer the existing `framer-motion` dependency for suitable React/DOM UI animations, while prohibiting an unapproved duplicate package, major upgrade or import migration.
- **FR-003**: The guidance MUST retain Three.js for 3D rendering and the existing GSAP system for complex timelines and cinematic choreography; Framer Motion MUST NOT be described as their replacement.
- **FR-004**: The guidance MUST preserve suitable CSS, Canvas 2D and WebGL effects and prohibit competing renderers, runtimes or timelines.
- **FR-005**: The guidance MUST recommend suitable compositor-friendly properties without guaranteeing GPU acceleration and MUST preserve reduced-motion, adaptive-quality, lifecycle-cleanup and fallback behavior.
- **FR-006**: The guidance MUST retain AVIF-first raster delivery with WebP fallback through the existing image pipeline, while preserving quality, transparency, sizing and source artwork.
- **FR-007**: The guidance MUST prohibit unapproved changes to existing visual identity, artwork, animation timing, audio and image assets.
- **FR-008**: The existing governance regression test MUST assert the shared classification and the key animation, rendering, performance, preservation and image-delivery requirements.
- **FR-009**: `AGENTS.md` MUST remain within its existing 200-line governance limit.

## Success Criteria

- **SC-001**: The shared subsection explicitly applies to both ChatGPT and Freebuff.
- **SC-002**: The responsibilities of Framer Motion, Three.js, GSAP, CSS, Canvas and WebGL are distinct and do not authorize wholesale replacement.
- **SC-003**: AVIF-first delivery and WebP fallback are retained without mandating unsuitable conversion.
- **SC-004**: Existing artwork, visuals, animation timing, audio and asset preservation remain explicit.
- **SC-005**: The governance regression test contains assertions for the new shared standards.
- **SC-006**: The final `AGENTS.md` remains at or below 200 lines.

## Assumptions

- The existing Framer Motion dependency remains the intended UI-animation option; this task does not upgrade it.
- The current graphics toolkit, renderer selection, resource-readiness hub and existing cinematic engines remain authoritative.
- The existing AVIF/WebP delivery approach remains in place; this task changes governance wording only.
- No application code, dependency, asset, image, visual baseline, workflow or production behavior needs to change.
