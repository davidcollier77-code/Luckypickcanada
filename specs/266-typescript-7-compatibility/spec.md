# Feature Specification: TypeScript 7 Lucky Meter Compatibility

**Feature Branch**: `266-typescript-7-compatibility`

**Created**: 2026-12-04

**Status**: Implemented; automated verification pending

**Input**: Repair the TypeScript 7.0.2 type-check failures reported on PR #2121 without changing Lucky Meter behaviour or its approved presentation.

## User Scenarios & Testing

### User Story 1 — Existing Lucky Meter continues to build (Priority: P1)

A visitor uses the Lucky Meter with the existing seasonal palettes, saved results, entrance transitions and reduced-motion behaviour. Moving the repository compiler to TypeScript 7 must not change those experiences.

**Why this priority**: The compiler upgrade must not block the production build or alter the visitor-facing experience.

**Independent Test**: Run the repository type check and production build with the pinned TypeScript 7 toolchain, then run the existing automated Lucky Meter browser coverage.

**Acceptance Scenarios**:

1. **Given** a valid local date, **When** the seasonal resolver returns a season, **Then** TypeScript recognizes the season name and colour palette.
2. **Given** any existing meter entrance preset, **When** its props are spread onto a Motion element, **Then** the returned initial, animate and transition values are compatible with Motion's public props.
3. **Given** reduced motion is enabled, **When** an entrance preset is created, **Then** the existing immediate initial state and transition behaviour remain unchanged.

## Requirements

### Functional Requirements

- **FR-001**: The seasonal resolver MUST expose a concrete JSDoc season-record type containing its existing name and colour properties.
- **FR-002**: The meter entrance helper MUST expose Motion-compatible types for initial, animate and transition using the installed Motion public type surface.
- **FR-003**: The repair MUST change type declarations only; it MUST NOT alter seasonal data, selection, persistence, animation values, timing, reduced-motion handling, visual assets or component behaviour.
- **FR-004**: TypeScript 7.0.2 MUST remain the target compiler for this upgrade; the fix MUST NOT hide the reported errors with suppressions or casts at the component call sites.

## Edge Cases

- Invalid date keys continue to return null from the seasonal resolver.
- An unknown Motion preset continues to throw the existing RangeError.
- Reduced-motion entrances continue to use initial false and the existing zero-duration transition returned by the shared helper.
- Previously saved colour records remain valid when their texture omits the later optional highlight value.

## Success Criteria

- **SC-001**: The standalone TypeScript check passes with the PR's TypeScript 7.0.2 dependency.
- **SC-002**: The Next.js production build and the required OpenNext build validation pass.
- **SC-003**: Existing Lucky Meter Playwright checks pass without updating or regenerating visual baselines.
- **SC-004**: The change adds no runtime logic, new dependency or production asset.

## Assumptions

- PR #2121 remains the delivery vehicle for the existing TypeScript 7.0.2 dependency update and its compatibility repair.
- Existing CI runs the authoritative Node.js 26 / pnpm 10.30.3 verification path.
- The seasonal palette values and Motion behaviours already in the repository are the intended behaviour and are not under redesign.
