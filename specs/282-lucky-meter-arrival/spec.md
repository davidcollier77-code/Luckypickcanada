# Feature Specification: Lucky Meter Arrival, Breeze and Entry

**Feature Branch**: `freebuff/8edb3450686b5132c9bc94cd`
**Created**: 2026-12-08
**Status**: Complete (implementation + local verification)
**Input**: Owner description — the Lucky Meter's home-page entry feels unresponsive after the
"Check Luck Generator" press, and the arrival should read as a calm Canadian scene: leaves already
resting, a peaceful moment, one soft breeze carrying them away with drift and fade, then Start.
Add a matching breeze soundscape, gate the arrival canvas to the shared Spec 281 cadence, investigate
the compact widget, and remove two obsolete tracked patch artifacts.

**Base precondition**: Spec 281 (PR #2137, "Enforce the shared frame cadence on high-refresh
displays") is merged into `main` at commit `3e4cc79`. This branch is based on that merge. No
implementation began before the precondition was verified.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The press is acknowledged immediately (Priority: P1)

A visitor presses the home-page "Check Luck Generator" button. The control must show that the press
was received on that frame, while the route's own JavaScript is still arriving, and the navigation
must not be delayed or intercepted.

**Why this priority**: This is the reported defect. The route transition measured 300–1500 ms on a
moderate link; with no feedback the press read as broken.

**Independent Test**: Press the CTA in a hydrated homepage and record `data-opening="true"` on the
pressed control before the destination commits; confirm the URL then changes without an added delay.

**Acceptance Scenarios**:

1. **Given** a hydrated homepage, **When** the visitor presses the CTA, **Then** the control reports
   `aria-busy`, keeps its pressed appearance and announces the wait, on the same frame.
2. **Given** the same press, **When** navigation completes, **Then** the destination is the Lucky
   Meter and no timing constant was added to the navigation.
3. **Given** a press before hydration, **When** the browser follows the link, **Then** it still
   navigates normally (a plain anchor navigation is never blocked).

### User Story 2 - The arrival is already resting, then a breeze clears it (Priority: P1)

The Lucky Meter appears with the maple leaves already settled around its base. The scene holds long
enough to be taken in, then a soft breeze lifts the pile, carries each leaf away with drift,
rotation and a gradual fade, and Start appears smoothly.

**Why this priority**: The previous introduction dropped the leaves into place in a rushed
pre-roll, which was the visual complaint.

**Independent Test**: Sample the pure leaf composition at `t = 0` and assert every leaf is settled,
fully opaque and at its authored position; sample through the hold, gust and fade and assert the
authored order, drift and monotonic alpha.

**Acceptance Scenarios**:

1. **Given** the scene's first frame, **Then** no leaf is above the pile and none is falling.
2. **Given** the calm hold, **Then** the pile only breathes (small sway and rotation), never moves.
3. **Given** the breeze, **Then** leaves lift at staggered times, drift in both directions, rotate,
   and fade to zero over a long window instead of vanishing.
4. **Given** reduced motion, **Then** one static frame is drawn, there is no breeze, and Start
   becomes available without the cinematic wait.

### User Story 3 - A breeze soundscape without fighting autoplay policy (Priority: P2)

The arrival carries a quiet breeze and leaf rustle. It plays only when the browser allows it; on a
direct visit or a constrained link it stays silent, and the visual arrival is unaffected.

**Why this priority**: Atmosphere was requested, but a blocked cue must never break the arrival.

**Independent Test**: Press the CTA on a capable, fast profile and observe the shared audio context
running and the two breeze layers starting together at the gust; load `/lucky-meter` directly and
observe no playback attempt.

**Acceptance Scenarios**:

1. **Given** a press that unlocks the shared context, **When** the gust reaches the pile, **Then**
   the breeze cue plays once.
2. **Given** a direct visit with no gesture, **Then** no cue is forced and the arrival stays silent.
3. **Given** mute, a blocked context, or reduced motion, **Then** no cue plays and no error surfaces.

### User Story 4 - The arrival canvas follows the shared cadence (Priority: P2)

The arrival's Canvas 2D drawing is gated to the resolved Spec 281 cadence, without a second
scheduler, and keeps elapsed-time movement, authored speed, visibility pause/resume, completion
timing and cleanup.

**Acceptance Scenarios**:

1. **Given** a high-refresh display, **Then** the arrival paints at the resolved cadence rather than
   on every callback.
2. **Given** a hidden tab, **Then** painting stops and no animation time passes; on return it
   resumes from the same moment.
3. **Given** unmount, **Then** the loop, timers and listeners are released.

### User Story 5 - The compact widget is only changed with evidence (Priority: P3)

The `/widget/daily-meter` route is investigated before any redesign.

**Outcome**: No usage evidence exists, and the site's own headers forbid third-party framing, so the
widget is not redesigned (see Requirements FR-009). The main `/lucky-meter` experience is unchanged
by widget-specific work.

### Edge Cases

- A press before hydration must not be intercepted or delayed.
- A blocked `AudioContext`, a refused `resume()`, or a mute preference must leave the arrival intact.
- A leaf that is still resting when the gust passes must remain resting until its own lift time.
- The tab may be hidden at any point in the hold, gust or fade.
- A direct visit or a hard reload has no unlocking gesture: the breeze is silent by design.
- Reduced motion must not wait for the full arrival before Start.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The CTA MUST acknowledge the press on the same frame, without delaying, intercepting or
  resolving the navigation early, and MUST expose the wait to assistive technology.
- **FR-002**: The arrival leaves MUST be settled on the first painted frame; there MUST be no
  assembly or drop phase.
- **FR-003**: The pile MUST hold in a calm breathing state before the breeze.
- **FR-004**: One breeze MUST lift the leaves at staggered times and carry them out with drift,
  rotation and a gradual fade.
- **FR-005**: Start MUST appear only after the crossing has finished, after the preserved quiet beat.
- **FR-006**: Every arrival duration MUST come from one storyboard source; no duplicate timing
  constants and no second animation system.
- **FR-007**: The arrival MUST add a breeze cue that reuses an existing shipped recording, respects
  mute and user activation, and stays silent when playback is unavailable.
- **FR-008**: The arrival canvas MUST use the existing shared adaptive frame loop (Spec 281) and
  preserve elapsed-time movement, authored speed, reduced motion, visibility pause/resume,
  completion timing and cleanup.
- **FR-009**: The compact widget MUST NOT be redesigned without verified usage. The investigated
  evidence (no embed references, not in `sitemap.xml`, and site-wide `frame-ancestors 'self'` with
  `X-Frame-Options: SAMEORIGIN` preventing third-party framing) does not support a redesign.
- **FR-010**: The two obsolete tracked patch artifacts (`components/DailyResonance.tsx.orig` and
  `components/DailyResonance.tsx.rej`) MUST be removed once confirmed orphaned and unreferenced.
- **FR-011**: The Milky Way artwork, meter design, seasonal palettes, reveal choreography, existing
  audio behaviour outside the new cue, accessibility and reduced-motion support MUST be preserved.

### Key Entities

- **Storyboard timing**: the single authored source for every introduction and reveal duration.
- **Arrival timeline**: the derived hold, breeze and Start values used by the pile, the instrument
  CSS and the tests.
- **Arrival leaf**: a settled composition entry plus its authored lift delay, flight time, drift,
  rise, spin, flutter and fade fraction.
- **Cue**: a named set of sound layers with rate, volume and jitter.

## Success Criteria *(mandatory)*

- **SC-001**: The pressed state is observable on the origin page for a hydrated homepage press on
  desktop, 390 px and 412 px.
- **SC-002**: The arrival canvas exists in its resting phase at the first observation after the
  transition, with no assembly phase in any code path.
- **SC-003**: The full arrival is 6.3 s (2.8 s hold + 2.8 s breeze + 0.7 s quiet beat) derived from
  the storyboard, with no independent timing values.
- **SC-004**: Reduced motion presents Start without the 6.3 s cinematic.
- **SC-005**: The breeze cue plays once at the gust on a capable profile and never on a blocked or
  reduced-motion path.
- **SC-006**: The arrival paints at the resolved shared cadence, not once per callback, and is fully
  cleaned up on unmount.
- **SC-007**: The production build stays strictly below 495 MiB.

## Assumptions

- Spec 281's shared frame loop and plan resolution are authoritative; the arrival does not add a
  scheduler or a timing source.
- "Immediate" means the press is acknowledged on the frame it happens; it does not mean the route is
  prefetched more aggressively or the authored arrival is shortened.
- The existing shipped whoosh and leaf recordings are suitable licensed resources for the breeze.
- Homepage navigation and the in-page arrival are separate timings: the ~6.3 s arrival is authored
  choreography, not navigation latency.
- The owner has not authorized visual-baseline updates, and no Lucky Meter arrival baseline exists.

## Out of Scope

- Celebration-surface prewarming (#9), resolution-governor, MSAA and 2× fallback work.
- Widget redesign without usage evidence.
- Any change to the prefetch policy or shared navigation beyond the press acknowledgment.
- New audio dependencies or paid audio services; visual-baseline regeneration.
