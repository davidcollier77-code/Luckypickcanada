# Feature Specification: Site-wide Motion orchestration

**Feature Branch**: `244-motion-orchestration`

**Created**: 2026-11-30

**Status**: Implementation complete — prepared for owner review in a dedicated pull request

**Input**: Owner-authorized request to integrate the installed Motion library into one coherent, site-wide animation orchestration architecture for Lucky Pick Canada, building on PR #2081 and the existing graphics architecture.

## User Scenarios & Testing

### User Story 1 — One shared animation contract (Priority: P1)

A developer building a React/DOM experience has one documented way to describe its animation: shared duration, easing and stagger tokens, validated transitions, reduced-motion-safe entrances and exits, and a sequence bridge for cinematic coordination.

**Why this priority**: Motion currently exposes only a normalised reduced-motion hook and one entrance helper whose optional duration can silently resolve to `undefined`. Every new experience would otherwise invent its own timings and reduced-motion handling.

**Independent Test**: Import the shared modules in unit tests and assert defaults, validation, reduced-motion output, variants, ownership and milestone binding.

**Acceptance Scenarios**:

1. **Given** an omitted duration, **When** a transition is resolved, **Then** the documented default is used and the result is never `undefined`.
2. **Given** a supplied negative or non-numeric duration, **When** a transition is resolved, **Then** it is rejected rather than passed to Motion.
3. **Given** a reduced-motion visitor, **When** an entrance, exit or stagger is prepared, **Then** the final state paints immediately with zero duration and no spring.
4. **Given** two systems claiming the same animated target property, **When** the second is declared, **Then** the ownership conflict is rejected.

### User Story 2 — One authoritative timing source per sequence (Priority: P1)

Interface animation can follow a cinematic sequence through explicit milestones without creating a second clock, renderer, scheduler or event bus.

**Why this priority**: Motion and GSAP must not compete over the same animation, and the Lucky Meter's approved storyboard must remain the meter's only timing authority.

**Independent Test**: Bind a fake timeline to a sequence and assert that the timeline's positions, not a timer, advance the phase; assert that the meter's milestone list is derived from the existing storyboard constants.

**Acceptance Scenarios**:

1. **Given** a GSAP timeline and a milestone map, **When** the sequence is bound, **Then** each milestone is attached at the declared timeline position and unbinding kills only those callbacks.
2. **Given** the Lucky Meter storyboard, **When** its milestone list is read, **Then** positions match the existing storyboard constants and are strictly increasing.
3. **Given** an unknown phase, **When** it is entered at runtime, **Then** it is ignored and never thrown into an animation callback.

### User Story 3 — Lucky Meter coordination (Priority: P1)

The meter's surrounding interface, result number, tier plate and dock feel like one synchronized experience while the physical Three.js meter, cinematic WebGL stage, audio, persistence and fallbacks keep working exactly as before.

**Why this priority**: It is the highest-priority experience and the most complex coordination case.

**Independent Test**: Render the meter with its existing tests; assert the interface phase progression and the presence of Motion presentation props without changing storyboard timings or scene values.

**Acceptance Scenarios**:

1. **Given** a fresh reading, **When** the result lands, **Then** the result readout and tier plate settle into the scene once, without re-rendering the Three.js scene through React state.
2. **Given** the finished reading, **When** the dock arrives, **Then** Home and the countdown arrive together through one shared entrance.
3. **Given** reduced motion, **When** the result appears, **Then** it is presented in its final state immediately.

### User Story 4 — Crystal Ball, reveals, gift, card reveal and map (Priority: P1)

The remaining suitable experiences adopt the shared system where it genuinely improves presentation, each retaining its own personality.

**Independent Test**: Source and render tests assert the shared imports, the interface phase attribute and the specific transition surfaces; existing experience tests still pass.

**Acceptance Scenarios**:

1. **Given** a generated fortune, **When** the reading and follow-up panels change, **Then** they transition through Motion while character typing, audio and daily allowance stay unchanged.
2. **Given** a paid reveal, **When** the dialog opens, **Then** the overlay and dialog animate in; the authored number, card and celebration animation stay as authored.
3. **Given** the gift delivery page, **When** the gift banner is shown or dismissed, **Then** it slides/fades through Motion with the authored 0.45 s curve.
4. **Given** a province or the story form on the Lucky Map, **When** the interface changes, **Then** the province panel and modal transition while the map artwork, marker transforms and pagination keep their ownership.
5. **Given** the Lucky Card reveal, **When** it charges and presents, **Then** its existing `useAnimate` sequence remains authoritative and the shared phase mirror reports the interface phase.

### Edge Cases

- Motion returns `null` for reduced motion before measurement; `null` must normalise to "no preference" so server and first client render agree.
- An experience must not animate a property a CSS keyframe or transition already owns (the meter's Start slot, the reveal's authored card/number animation, Crystal Ball's fortune-panel entrance, map marker transforms).
- A sequence may be disposed while a timeline is still running; unbinding and `enter()` afterwards must be safe no-ops.
- A subscriber that throws must not break other subscribers or the experience.
- A replay or stored-state resume must not replay one-shot interface entrances unnecessarily; the phase mirror is idempotent.

## Requirements

### Functional Requirements

- **FR-001**: A shared Motion module MUST provide duration, easing and stagger tokens, validated transition resolution, entrance/exit helpers, stagger variants, a reduced-motion preference hook and a sequence-phase hook.
- **FR-002**: A shared helper MUST NOT produce an undefined animation duration; it MUST apply a documented default or reject invalid input.
- **FR-003**: A shared sequence bridge MUST record explicit milestones and MUST NOT start a timer, frame loop, scheduler, event bus or renderer.
- **FR-004**: The bridge MUST bind GSAP timeline positions and MUST allow explicit ownership claims that reject two owners for one target property.
- **FR-005**: The Lucky Meter's storyboard MUST remain its single timing authority; Motion MUST NOT drive Three.js scene values or the cinematic engine's frames.
- **FR-006**: The Lucky Meter result, tier plate and dock MUST use the shared Motion contract; existing timings, audio, persistence, fallbacks and reduced motion MUST be preserved.
- **FR-007**: Crystal Ball MUST integrate greeting/result presentation and follow-up transitions through the shared contract while preserving typing, audio and daily-allowance logic.
- **FR-008**: The paid reveal, the gift delivery page, the Lucky Card reveal and the Lucky Map MUST use the shared contract for their suitable DOM transitions without replacing their existing engines or authored animation.
- **FR-009**: Every integrated experience MUST respect reduced motion and MUST clean up subscriptions on unmount.
- **FR-010**: The graphics architecture and usage guide MUST document the contract, ownership boundaries, sequence bridge and audit outcome.
- **FR-011**: Tests MUST cover the shared contract, sequence coordination, ownership, reduced motion and the affected experiences.
- **FR-012**: No new animation library or renderer may be added, and the production build MUST stay strictly below 495 MiB.
- **FR-013**: The `AGENTS.md` `framer-motion` wording discrepancy MUST be documented in the handoff; the protected governance file MUST NOT be edited without separate authorization.

### Key Entities

- **Motion contract**: tokens, transitions, variants and hooks in `app/lib/motion.js`.
- **Sequence coordinator**: phases, milestones, subscribers, ownership and timeline binding in `app/lib/motion-sequence.js`.
- **Meter milestone map**: storyboard-derived phases and positions in `app/lib/lucky-meter/motion-presentation.js`.

## Success Criteria

- `pnpm run test`, `tsc --noEmit` and the production build pass; the measured `.next + public` size is below 495 MiB.
- Existing Lucky Meter, Crystal Ball, reveal, Lucky Card and Lucky Map tests keep passing.
- New tests pin the shared contract, the sequence bridge, ownership, reduced motion and the integration of every affected experience.
- The complete diff preserves artwork, palette, copy, layout, audio, effects, timings, persistence, security and fallbacks.

## Out of Scope

- Dependency-health investigation, dependency upgrades, a new animation package or a renderer migration.
- Visual baseline updates without the owner's `/approve-visual-baselines` approval.
- Editing protected governance files, including `AGENTS.md`.
- Redesigning any experience to demonstrate Motion.
