# Feature Specification: Motion Integration

**Feature Branch**: `243-motion-integration`

**Created**: 2026-11-30

**Status**: Complete — implementation prepared for a dedicated pull request

**Input**: Owner-authorized request to complete the repository's Motion integration with the latest stable, officially supported and repository-compatible release.

## User Scenarios & Testing

### User Story 1 — Current Motion package and import path (Priority: P1)

The repository uses the officially recommended Motion package and import path, so the animation runtime installed for the Lucky Card reveal is the one Motion currently documents and maintains.

**Why this priority**: The installed declaration (`framer-motion ^13.1.0`) is two major versions behind the published release and uses the pre-rename package name, so the integration is incomplete regardless of component code.

**Independent Test**: Inspect `package.json`, `pnpm-lock.yaml` and the reveal's imports; confirm `motion@14.14.0` is the resolved package and that React/DOM animation imports come from `motion/react`.

**Acceptance Scenarios**:

1. **Given** the repository dependency manifest, **When** the change is applied, **Then** `motion` is a direct dependency pinned to the verified stable release and `framer-motion` is no longer a direct dependency.
2. **Given** a React/DOM animation module, **When** it imports motion components or hooks, **Then** it imports them from `motion/react`.
3. **Given** the installed React 19.3.1, Next.js 16.4.6 and Node.js 26.x baseline, **When** the package is installed and built, **Then** the declared peer range and the production build accept it.

### User Story 2 — Reusable reduced-motion foundation (Priority: P1)

A shared module gives React/DOM reveals one reduced-motion contract instead of repeating the same ternary in every animated element.

**Why this priority**: The reveal already encodes reduced-motion behaviour by hand in more than a dozen places; centralising the contract keeps `initial`/`transition` handling consistent without changing any authored timing.

**Independent Test**: Import the foundation in a unit test and assert the reduced-motion and normal-motion outputs; inspect the reveal for the shared helper instead of repeated ternaries.

**Acceptance Scenarios**:

1. **Given** a motion-allowed visitor, **When** an entrance is prepared, **Then** the authored duration, delay and easing are returned unchanged.
2. **Given** a reduced-motion visitor, **When** an entrance is prepared, **Then** `initial` is `false` and the transition duration and delay are `0`, so the final state paints immediately.
3. **Given** the server render and the first client render, **When** Motion cannot yet measure the preference, **Then** the preference normalises to `false` and the authored entrance still applies.

### Edge Cases

- Motion's `useReducedMotion` returns `null` before the preference is measurable; treating `null` as "no preference" must match the existing behaviour, where the value was used directly in boolean contexts.
- Animated elements that are already unmounted under reduced motion keep that structure; the foundation does not mount extra animation layers.
- The custom reveal sequence (`useAnimate`) and canvas/audio choreography are not replaced, retimed or re-implemented by the foundation.

## Requirements

### Functional Requirements

- **FR-001**: `package.json` MUST declare the verified stable Motion release as a direct dependency and MUST NOT keep `framer-motion` as a direct dependency.
- **FR-002**: Every application import of React/DOM Motion components and hooks MUST use `motion/react`.
- **FR-003**: A shared module MUST expose the reduced-motion preference as a boolean and a reduced-motion-safe entrance helper for React/DOM reveals.
- **FR-004**: The shared entrance helper MUST preserve the authored duration, delay and easing when motion is allowed and MUST return `initial: false` with zero duration and delay when reduced motion is preferred.
- **FR-005**: The Lucky Card reveal MUST use the shared foundation without changing its animation timings, sequencing, markup structure, artwork, audio or user-facing behaviour.
- **FR-006**: Existing Three.js, GSAP, Canvas 2D/WebGL, Howler/Web Audio and confetti systems MUST remain untouched and authoritative for their current roles.
- **FR-007**: Existing cleanup of the reveal's animation controls on unmount and redraw MUST be preserved.
- **FR-008**: Tests MUST pin the new package/import path, the foundation contract and the preserved reveal timings.

## Success Criteria

- **SC-001**: The resolved dependency graph installs Motion 14.14.0 and the build succeeds with React 19.3.1.
- **SC-002**: No tracked application source imports `framer-motion` after the change; the reveal imports `motion/react`.
- **SC-003**: Reduced-motion entrances still resolve to an immediate final state and normal entrances keep their existing values.
- **SC-004**: The reveal's existing timing constants, audio cues and tier presentation values are unchanged.
- **SC-005**: The focused and full unit suites, TypeScript check and production build pass, and the build stays below 495 MiB.

## Assumptions

- The owner's request authorizes the package rename/import migration that `AGENTS.md` otherwise requires separate authorization for; this dedicated task is that authorization.
- Motion 14.14.0 remains the latest stable release and officially supports React 18+; the verified peer range includes React 19.3.1.
- Only the Lucky Card reveal currently renders React/DOM Motion; no other experience is migrated.
- `AGENTS.md` wording that names `framer-motion` is governance-owned and is not changed by this task.
