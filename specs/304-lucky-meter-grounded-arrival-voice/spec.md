# Feature Specification: Grounded Lucky Meter arrival and welcome voice

**Feature Branch**: `freebuff/47412b5da96c912ab5031fe3`

**Created**: 2026-12-15

**Status**: Complete

**Input**: Owner direction (2026-12-15): refine the existing Lucky Meter opening so all 34 maple leaves begin resting naturally on the ground around the base of the meter, stay stationary during the 2.8 s hold, and then lift and clear on the existing breeze; add a locally bundled prerecorded friendly voice saying “Welcome to your Lucky Meter.” while the existing “Preparing your Lucky Meter…” loading transition is displayed.

## Context

The existing arrival leaf composition and canvas renderer are preserved. Two defects were
reported by the owner from the latest rendition:

- `app/lib/lucky-meter/arrival-leaves.js` places leaves from `FLANK_BANDS` at `y` fractions
  from `0.555` to `0.78`. On desktop the two outer leaves can therefore begin suspended beside
  the meter body instead of on the foreground ground around its base.
- `sampleArrivalLeaf()` adds a resting “breath” (horizontal sway and rotation) before the
  breeze arrives, so the opening hold is not stationary.

The implementation moved every authored leaf band (both the mound layers and the outer
flank leaves) into one foreground ground strip (`GROUND_FLOOR = 0.835`,
`GROUND_CEILING = 0.955`), removed the resting breath, and added the locally bundled welcome
voice through the existing entry transition, Howler audio module and lifecycle. The entry
transition, audio lifecycle and arrival storyboard were reused unchanged in timing.

## Scope boundaries

In scope:

- Correct the leaf starting coordinates and renderer/composition logic so all 34 leaves rest
  on the ground around the meter base on the first visible frame, on desktop and mobile.
- Make every leaf exactly stationary during the existing 2.8 s opening hold.
- Preserve the existing 2.8 s hold, gentle breeze, staggered lift, tumble/swirl/fade,
  2.8 s breeze, Start timing, wind/rustle synchronisation and complete clearing.
- Add one locally bundled prerecorded voice asset for “Welcome to your Lucky Meter.”, document
  its source and licence, and play it once when the visitor commits to the homepage Lucky
  Meter CTA while the existing entry loading screen is displayed.
- Integrate the voice with the existing gesture-unlocked Howler audio module and lifecycle;
  keep `LuckyMeterEntryTransition` presentation-only.
- Extend the existing Vitest and Playwright coverage for grounding, stationary hold, breeze
  clearing, viewports (`1440×900` desktop, `390×844`, `412×915`, `360×780`), voice one-shot
  entry behaviour, direct/cancelled entry silence and voice asset failure.
- Complete the Spec Kit workflow and update the feature pointer and Memory Bank.

Out of scope:

- Rebuilding the arrival, meter, Sky, seasonal palettes, numbers, results, celebrations,
  navigation or existing audio.
- A new preloader, renderer, animation clock, scheduler, audio player, remote speech service,
  paid runtime dependency or browser-native speech synthesis.
- Changing existing approved visual baselines, weakening checkers, or altering unrelated
  Lucky Meter behaviour.
- Voice lines or sound changes outside the single welcome phrase.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Every leaf begins grounded on the first frame (Priority: P1)

A visitor opens the Lucky Meter. On the very first visible frame, all 34 maple leaves rest
naturally on the ground in the foreground around the base of the meter, with overlap, varied
rotation, depth, contact shadows and seasonal colours. No leaf hangs beside the glass bowl,
wheel, number plaque or colour display.

**Why this priority**: The owner identified elevated starting leaves as the visible defect
that makes the pile look like floating particles.

**Independent Test**: Build the 34-leaf composition at desktop and phone sizes, sample the
initial state and inspect the canvas first frame: every leaf's starting `y` is inside the
foreground ground band and the canvas has no leaf pixels above the ground line.

**Acceptance Scenarios**:

1. **Given** the 34-leaf composition at `1440×900`, **When** the first visible frame is drawn,
   **Then** every leaf is grounded in the foreground mound/loose ground band around the meter
   base, with none at elevated flank heights.
2. **Given** the 34-leaf composition at `390×844`, `412×915` and `360×780`, **When** the
   first visible frame is drawn, **Then** every leaf stays inside the lower phone composition
   and does not move into the copy or Start control.
3. **Given** any supported starting frame, **When** leaves are drawn, **Then** the existing
   overlapping depth order, rotation variation, contact shadows and seasonal colours remain.

### User Story 2 - The hold is stationary and the breeze clears every leaf (Priority: P1)

After the first frame, all 34 leaves hold completely still for the existing 2.8 seconds.
Then the gentle breeze arrives, lifts the leaves at staggered delays, tumbles and swirls them
away with the wind/rustle cues, and every leaf clears before the Start control is shown.

**Why this priority**: The opening must still feel like real leaves resting on the ground and
then caught by a natural breeze.

**Independent Test**: Sample each leaf across the hold and verify identical pose values; sample
the gust timeline to verify staggered lifting, movement, fading and complete clearing. In the
browser, capture the canvas during the hold and breeze, verify unchanged hold pixels, upward
motion and canvas removal at completion.

**Acceptance Scenarios**:

1. **Given** a leaf at rest, **When** time advances from `0` to `restMs - 1`, **Then** its
   position, rotation, scale and alpha are identical to its resting pose.
2. **Given** the same leaf after `restMs`, **When** its lift delay elapses, **Then** it lifts,
   drifts, rotates, flutters and fades gradually to clear.
3. **Given** the complete 34-leaf composition, **When** the full storyboard window elapses,
   **Then** every leaf is gone by the storyboard deadline and Start remains on the existing
   2.8 s hold + 2.8 s breeze + Start-delay schedule.

### User Story 3 - Welcome voice plays once during homepage entry loading (Priority: P1)

A visitor deliberately presses the homepage Lucky Meter CTA. While the existing “Preparing
your Lucky Meter…” loading transition is displayed, a friendly locally bundled voice says
exactly “Welcome to your Lucky Meter.” once.

**Why this priority**: The welcome line is the requested companion to the refined opening.

**Independent Test**: Click the homepage CTA in the browser while the entry overlay is
visible and record audio asset requests and decoded playback starts; assert one voice start
for the committed entry and none for direct visits, hover/focus, cancelled presses or Start.

**Acceptance Scenarios**:

1. **Given** a visitor on the homepage, **When** they deliberately click the Lucky Meter CTA,
   **Then** the loading overlay appears and the welcome voice plays exactly once while it is
   displayed, using the existing gesture-unlocked Howler architecture.
2. **Given** the same entry, **When** React re-renders or the transition component remounts,
   **Then** the voice does not play again for that entry.
3. **Given** a direct `/lucky-meter` visit, hover, focus, a cancelled press or a Start press,
   **When** the visitor interacts, **Then** the welcome voice does not play.
4. **Given** the voice asset is unavailable or fails to load or play, **When** the visitor
   enters from the homepage, **Then** the transition still reaches the meter and Start
   without waiting for the voice, and audio readiness for the existing cues is unaffected.

### User Story 4 - Verification and preservation (Priority: P2)

The existing Lucky Meter visuals, audio and QA coverage keep working, and new coverage proves
the refined opening and welcome voice at desktop and phone viewports.

**Why this priority**: The refinement must not introduce unrelated regressions or weaken QA.

**Independent Test**: Run the focused and existing Vitest tests, the arrival Playwright spec,
the type check and the production build size check; review the diff for scope and baseline
protection.

**Acceptance Scenarios**:

1. **Given** the complete change, **When** Vitest and the arrival Playwright spec run,
   **Then** all 34 leaves are grounded and stationary on first frame, the breeze clears them
   and the voice behaviours pass.
2. **Given** the production build, **When** the build output and static assets are measured,
   **Then** the total is strictly below 495 MiB.
3. **Given** the final diff, **When** it is inspected, **Then** no approved visual baselines
   or checkers were weakened and no unrelated Lucky Meter improvements are included.

### Edge Cases

- Extreme random values within the composition bands still keep every leaf grounded.
- Resizing during the opening re-composes the same leaves at the new fractions without lifting
  them early.
- Hidden tabs pause the arrival through the existing visibility-aware frame loop.
- Reduced motion keeps the existing static hold/clear policy and does not add motion.
- A pointer press that is cancelled (`pointercancel`, pointer-up outside the link, context menu
  or Back) ends the entry without ever playing the welcome voice.
- A keyboard Enter on the CTA fires a click without a pointerdown and still plays once.
- Both the link's own handler and the delegated hub listener report the same click; the
  one-shot latch plays the voice only once.
- A missing/404/blocked voice file, a Howler load error, a rejected audio context resume or a
  release during load all leave the transition and readiness unaffected.
- Audio is not unlocked or played by preparation; the click gesture resumes the shared Howler
  context.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: All 34 leaves MUST start inside the foreground ground composition around the
  meter base on desktop and mobile, with elevated `FLANK_BANDS` heights removed; the outer
  loose leaves MUST use grounded foreground bands.
- **FR-002**: The first visible frame MUST show every leaf resting on the ground; no leaf may
  begin suspended beside the bowl, wheel, number plaque or colour display.
- **FR-003**: Existing leaf overlap, varied rotation, depth ordering, contact shadows and
  seasonal colours MUST be preserved.
- **FR-004**: Every leaf MUST be exactly stationary for the full `restMs` opening hold: resting
  `x`, `y`, `rotation`, `scaleX`, `scaleY` and `alpha` MUST not depend on elapsed time before
  the breeze reaches that leaf.
- **FR-005**: The existing storyboard timings MUST be preserved: 2.8 s hold, 2.8 s breeze with
  staggered lift spread, existing Start delay and total arrival window; all leaves clear by
  the end and wind/rustle cues stay synchronised with the visual breeze.
- **FR-006**: The welcome voice MUST be a locally bundled prerecorded asset in `public/sounds/`
  saying exactly “Welcome to your Lucky Meter.”; its source and licence MUST be documented in
  `public/sounds/`.
- **FR-007**: The welcome voice MUST NOT use a remote speech service, a paid runtime
  dependency or browser-native `speechSynthesis`.
- **FR-008**: The welcome voice MUST play once per deliberately committed homepage entry,
  triggered on the committed click (including keyboard activation), while the existing entry
  loading screen is displayed; it MUST NOT play on pointerdown alone, hover, focus, cancelled
  presses, direct `/lucky-meter` visits or Start presses.
- **FR-009**: A module-level per-entry one-shot guard MUST prevent duplicate playback from
  React rendering, remounting or duplicate press reports for the same entry.
- **FR-010**: The welcome voice MUST use the existing gesture-unlocked Howler audio module and
  lifecycle cleanup; `LuckyMeterEntryTransition` MUST remain presentation-only and no second
  audio player or preloader may be introduced.
- **FR-011**: Voice loading/playback MUST be non-blocking: a missing, failing or slow voice
  asset MUST NOT reject entry preparation, delay readiness, block transition exit or change the
  existing opening audio readiness state; failures must be caught and logged as warnings.
- **FR-012**: `releaseLuckyMeterAudio()` and route unmount cleanup MUST stop and unload the
  welcome voice along with the existing sound set.
- **FR-013**: Existing visuals and functionality (Milky Way, housing, bowl, wheel, lighting,
  reflections, colours, numbers, percentages, selection, reveal, results, celebrations,
  navigation, controls and existing audio) MUST remain unchanged.
- **FR-014**: Existing Vitest and Playwright coverage MUST be extended to verify all 34 initial
  grounded positions, no airborne first-frame leaves, stationary hold, breeze lift/removal,
  desktop plus `390×844`, `412×915` and `360×780` viewports, voice exactly once, direct and
  cancelled silence, and failure-safe transition.
- **FR-015**: Existing approved visual baselines and QA checkers MUST NOT be changed or
  weakened.

### Key Entities

- **Arrival leaf**: Pure composition record (`x`, `y`, `size`, `rotation`, `tilt`, `colour`,
  `depth`, `liftDelay`, `flightMs`, drift/rise/spin/flutter fields). Initial `x`/`y` are
  viewport fractions; no breathing/sway pose will be applied while resting.
- **Welcome voice asset**: `public/sounds/lucky-meter-welcome-voice.wav`, mono 16-bit PCM at
  24 kHz, 1.568 s, 75,296 bytes, with source and licence metadata in
  `public/sounds/lucky-meter-welcome-voice-sources.md`.
- **Entry transition state**: phase (`idle`, `preparing`, `revealing`), trigger, generation
  and route-reveal signal; existing bounds and presentation remain unchanged. The voice
  one-shot latch is keyed to the entry generation.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 34 of 34 leaves start inside the single foreground ground strip (`y` authored
  within `0.835–0.955`; phones keep the same strip and scale leaf size) across viewport sizes
  and random seeds, and no strong leaf pixels appear above the `0.80` viewport line on the
  first visible frame.
- **SC-002**: Leaf pose samples are identical at every hold timestamp from `0` to `restMs - 1`;
  canvas pixels do not change during the hold; after `restMs` leaves lift and all are cleared
  by the storyboard deadline.
- **SC-003**: One voice buffer start (75,296-byte WAV) is observed for a committed homepage
  entry while the entry overlay is displayed; zero voice plays occur on direct visits,
  hover/focus, cancelled presses and Start presses, and zero extra plays occur on rerender.
- **SC-004**: With the voice route returning 404, the entry overlay still exits through its
  existing ready/bounded path and Start remains reachable; existing `data-audio-ready`
  readiness is unaffected (verified against the production build).
- **SC-005**: Focused Vitest suites and the updated arrival Playwright spec pass; TypeScript
  check passes; production build is strictly below 495 MiB; `./freebuff-verify.sh --pre-submit`
  passes.
- **SC-006**: The PR is regular, non-draft, open and unmerged with the required Spec Kit,
  Library, Memory Bank and QA scope declarations.

## Assumptions

- “Grounded” means inside the single foreground ground strip around the meter base:
  `GROUND_FLOOR = 0.835` to `GROUND_CEILING = 0.955`. The mound layers use
  `y 0.835–0.865`, `0.855–0.89`, `0.88–0.92` and `0.9–0.94`; both loose flank bands use
  `y 0.845–0.93`. Mobile keeps the same strip and only scales leaf size by `0.68`.
- The voice asset is an offline-produced prerecorded synthetic voice recording with a
  permissive licence; cloud/remote TTS at runtime is excluded by the request.
- The existing entry overlay is visible when the click starts the load and remains visible
  while the short voice loads/plays on a normal entry; voice failure or a ready asset never
  gates the overlay exit.
- A later deliberate homepage entry is a new entry generation and may play the welcome voice
  once again; the one-shot guarantee is per entry.
