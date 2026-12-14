# Feature Specification: Arrival after the entry layer

**Feature Branch**: `fix/lucky-meter-arrival-under-entry`

**Created**: 2026-12-14

**Status**: Approved and implemented on this branch.

**Input**: Owner direction: the Lucky Meter arrival presentation must wait until the entry transition starts to leave, keeping PR #2167's layer, readiness checks, appearance and fade unchanged. Add a focused test, verify the homepage press on a slow phone profile, and open the pull request unmerged.

## Context

PR #2167 added the prepared entry: the homepage press starts preparation, one full-screen transition covers the navigation and the destination sets up underneath it, and the transition leaves only after the Resource-Readiness Hub and the destination's reveal signal agree.

That reveal signal is honest readiness, not visibility. `components/DailyResonance.tsx` reports the route revealed and opens the arrival gate as soon as the stage and the leaves report ready, while `components/LuckyMeterEntryTransition.jsx` keeps its opaque layer up until the whole hub settles. On a fast desktop the gap is short. On a slow phone the destination is ready long before the hub, so the authored introduction runs behind the layer and the visitor's first visible frame is its aftermath: the settled pile, an empty breeze and a Start gate.

Measured on the production build at 390 × 844, device pixel ratio 2, mobile, Save-Data 2G profile, 120 KB/s and 250 ms latency:

| Event | Time |
| --- | --- |
| Route reveal reported | 9.8 s |
| Leaf breeze | 10.6 s |
| Leaves gone | 13.1 s |
| Start gate ready | 13.8 s |
| Entry layer starts to leave | 17.0 s (`exit=timeout`, 6 of 8 settled) |

The visitor therefore never sees the introduction. This feature gates the introduction on the entry phase. It does not touch the layer, the readiness checks, the fade, the appearance or the authored timing.

## Scope boundaries

In scope:

- One arrival gate in the destination, driven by the entry transition's published phase.
- The entrance pile, the warm bloom and the bounded Start fallback use that gate.
- A focused test for the gate and the fallback.
- Verification of the homepage press on the slow phone profile.

Out of scope:

- Any change to `components/LuckyMeterEntryTransition.jsx`, `app/lib/lucky-meter/entry-transition.js` or `app/lib/lucky-meter/entry-readiness.js`.
- Any change to the readiness facts, the exit condition, the 340 ms fade, the wording, the maple leaf, the gold ring or the transition's layout.
- Any change to the meter, artwork, aurora, leaves, breeze, celebration, result panels, Spark, audio, selection or reveal order.
- A second preloader, a new timer that stands in for readiness, or a minimum display duration.
- A change to `data-arrival-pending`, the CSS reveal rule or `setArrivalReady`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The first visible frame is the introduction (Priority: P1)

A visitor on a slow phone presses the homepage Lucky Meter control. The entry transition covers the preparation and fades out. When it starts to leave, the destination begins the authored introduction: the leaves rest, the breeze moves them, and the Start gate follows. The visitor never sees the pile already settled or the gate already open.

**Why this priority**: This is the owner's only requirement. The introduction is the first impression of the experience, and on a slow entry it is currently lost.

**Independent Test**: On the production build at 390 × 844 with the slow phone profile, press the homepage control. The first frame that shows the meter shows the resting leaves and the closed Start gate, and the introduction runs in view after the layer starts to leave.

**Acceptance Scenarios**:

1. **Given** the entry transition is preparing, **When** the stage and the leaves report ready, **Then** the route reports revealed to the transition but does not start the leaf clock, the bloom or the Start fallback.
2. **Given** the entry transition starts to leave, **When** the visitor can see the page through the fade, **Then** the introduction starts from its first frame.
3. **Given** a direct visit to `/lucky-meter`, **When** no entry is preparing, **Then** the introduction starts exactly as it does today.
4. **Given** the compact widget, **When** it renders the instrument, **Then** the gate does not apply and no leaves, bloom or Start gate are introduced.
5. **Given** the arrival canvas cannot run at all, **When** the introduction has been visible for its full authored beat, **Then** the existing bounded Start fallback still opens the gate.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The destination MUST read the entry phase from the existing entry-transition module and subscribe to its changes; it MUST NOT prepare, wait or render an entry layer itself.
- **FR-002**: The arrival presentation MUST NOT start while the entry phase is `preparing`.
- **FR-003**: The arrival presentation MUST start when the entry phase becomes `revealing`, which is when the layer's fade begins.
- **FR-004**: A direct visit (`idle`) and the compact widget MUST behave exactly as before this change.
- **FR-005**: The bounded Start fallback MUST keep its existing duration and MUST NOT run while the layer covers the page.
- **FR-006**: The route MUST keep reporting revealed and keep `data-arrival-pending` unchanged, so PR #2167's readiness and exit decisions are untouched.
- **FR-007**: The layer, its fade, its wording, its maple leaf, its gold ring, its timing and its cancellation MUST remain unchanged.
- **FR-008**: The entry phase MUST NOT restart or rewind an introduction that has already started, including when the entry ends while the route is still mounted.

### Key Entities

- **Entry phase**: one of `idle`, `preparing` or `revealing`, published by `app/lib/lucky-meter/entry-transition.js`. It is the only new input to the arrival gate.
- **Arrival visible**: derived state, true for the compact widget or when the arrival ready gate is open and the entry is not preparing. It replaces the previous direct use of `arrivalReady` for the leaves, the bloom and the fallback.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the measured slow phone profile, the first visible meter frame after the press shows the resting leaves and the closed Start gate, not the settled pile.
- **SC-002**: The introduction's authored duration is not shortened by the entry wait: the leaf clock starts at the first `revealing` phase.
- **SC-003**: A direct visit and the compact widget produce the same arrival attributes, timing and appearance as the build before this change.
- **SC-004**: The focused test proves the hold, the start, the direct visit and the bounded fallback, and the production build stays strictly below 495 MiB.

## Assumptions

- The entry transition is the only opaque layer between the visitor and the destination, and its `preparing` phase is the correct cover signal.
- The phase is published before the fade starts, so `revealing` is early enough to start the introduction under the fade rather than after it.
- A restored result and the Start flow are not part of the entry and need no gate.
