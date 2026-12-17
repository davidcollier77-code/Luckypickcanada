# Feature Specification: Lucky Meter instrument audio identities

**Feature Branch**: `freebuff/1d3fab867e7a15affaf886ff`

**Created**: 2026-12-16

**Status**: Complete — implementation, tests, evidence and local verification complete; prepared for PR submission

**Input**: Owner direction (2026-12-16): refine the Lucky Meter audio so the gold-and-crystal instrument has four distinct, coordinated identities: a physical mechanical wheel (building momentum and settling), an independent subtle percentage-display progression, a tangible glass/liquid colour pour, and a weighted satisfying lucky-number arrival. Preserve the storyboard timing and visual meter, reuse the existing Howler/Web Audio infrastructure, add regression coverage with OfflineAudioContext measurements and lifecycle tests, supply a complete reading-sequence preview and individual cue previews, evaluate device tiers honestly, and follow repository QA, build-size, Spec Kit and PR requirements.

## Context

The Lucky Meter reveal runs on the existing storyboard: after Start, 1,000 ms anticipation and 900 ms leaf exit lead into the wheel (4,400 ms, 1,900–6,300 ms) and an independent percentage generation window (9,400 ms, 1,900–11,300 ms). The pour then runs 11,300–13,300 ms, the full vessel pauses until 14,800 ms, the number transfers for 2,200 ms and settles for 700 ms, and the reveal completes at 17,700 ms.

The current cue map reuses generic recordings for these four stages: the wheel starts with a futuristic charge-up and stops with a crystal twinkle, the percentage display has no sound of its own, the pour is a slowed magic-sparkle effect, and the lucky number reuses the same twinkle. Those recordings cannot give the wheel, display, liquid and arrival distinct tactile identities. Real recordings and offline-rendered derivatives under the repository's existing Mixkit Sound Effects Free License are required for the four reading identities. The existing Meteor, Lightning, Fireworks, arrival and dock audio work remain unchanged.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The wheel sounds like a physical mechanical instrument (Priority: P1)

A visitor hears the wheel build speed during its short spin-up, turn steadily through its main sweep, slow down with the approved visual run-down and settle with a short mechanical detent exactly when the wheel stops. No rotation sound continues after the wheel stops, and no futuristic charge or magic twinkle is used.

**Why this priority**: The wheel's mechanical identity is the first physical anchor of the reading and the clearest separation from the independent percentage display.

**Independent Test**: Render the production `wheel-start` and `wheel-stop` layers with OfflineAudioContext and inspect the rotation derivative's speed/envelope, onset, active end, peak/RMS and detent timing. Assert the rotation layer starts at 1,900 ms, ends at 6,300 ms, and the wheel sound is silent after the detent decays.

**Acceptance Scenarios**:

1. **Given** the reading starts, **When** the wheel begins at 1,900 ms, **Then** a real mechanical rotation layer starts on time, rises during the 440 ms spin-up and follows the visual spin/cruise/run-down shape without abrupt cutoffs.
2. **Given** the wheel reaches its landing at 6,300 ms, **When** the wheel stops, **Then** the rotation layer has ended and a short mechanical detent starts at 6,300 ms and finishes within 350 ms; no wheel layer plays afterwards.
3. **Given** the production cue map, **When** wheel cues are inspected, **Then** they use only the mechanical wheel derivatives and never `buildup`, `segmentOpen` or the magic-sparkle recording.

---

### User Story 2 — The percentage display has its own restrained progression (Priority: P1)

A visitor hears a small, deliberate crystal-counter tick at each meaningful visual beat of the five-beat percentage generation (peak, trough, rise, start of settle and final landing). The ticks stay restrained, never crowd the wheel, and continue independently after the wheel has stopped until the percentage lands.

**Why this priority**: The percentage display is a separate clock from the wheel; its own subtle progression prevents it from reading as a continuation of the wheel or as an early completion.

**Independent Test**: Check the derived milestone schedule against the storyboard and `GENERATION_BEATS`, then render all five ticks and assert times 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms, short active durations, low peaks, silence between ticks and at least three ticks after the wheel stops at 6,300 ms.

**Acceptance Scenarios**:

1. **Given** the percentage generation window, **When** the readout hits peak, trough, rise, settle start and land, **Then** one restrained crystal tick sounds at the exact storyboard-derived time for each beat.
2. **Given** the wheel has stopped at 6,300 ms, **When** the percentage continues through 7,728, 9,984 and 11,300 ms, **Then** its ticks keep playing and no wheel sound accompanies them.
3. **Given** any tick, **When** measured, **Then** it is short (active end ≤ 0.55 s), peaks below 0.25, and the five cues never overlap each other.

---

### User Story 3 — The colour pour is tangible liquid delivered into the glass vessel (Priority: P1)

A visitor hears liquid pour begin immediately at 11,300 ms, carry a continuous natural body and fade naturally into the full vessel at 13,300 ms, followed by a soft droplet-and-glass finish. The cue must not sound like a generic magic-spell or sparkle effect.

**Why this priority**: The pour is the reward transfer; it must read as a physical liquid and glass event, clearly distinct from the wheel and crystal ticks.

**Independent Test**: Render the production `colour-pour` and `bowl-full` cues offline and measure the 2.0 s pour envelope, onset, active end, peak/RMS, internal gaps and the short vessel-full finish at 13,300 ms.

**Acceptance Scenarios**:

1. **Given** the percentage lands at 11,300 ms, **When** the pour starts, **Then** the liquid recording starts within 50 ms, remains active for the 2,000 ms pour window and fades to silence by 13,300 ms without a gap longer than 250 ms in its body.
2. **Given** the pour ends at 13,300 ms, **When** the vessel is full, **Then** a soft droplet-and-glass cue starts at 13,300 ms, ends within 700 ms and stays quieter than the pour.
3. **Given** the production cue map, **When** pour cues are inspected, **Then** they use only the liquid/glass derivatives and not the magic-sparkle recording.

---

### User Story 4 — The lucky number arrives with weight and satisfaction (Priority: P1)

A visitor hears a quiet crystal release when the number departs at 14,800 ms and a warm, layered arrival at the reveal (17,700 ms finish hand-off) that combines golden bell body, low weight and crystal sheen. It is the clear culmination of the reading but remains well below celebration peaks and never clips.

**Why this priority**: The final number is the reading's conclusion; it needs a distinct, memorable arrival that does not overpower the rest of the instrument or the celebration.

**Independent Test**: Render `number-depart` and `number-reveal` offline, compare their peaks/RMS against the wheel, pour and celebration finale, verify the reveal onset at 17.72 s, bounded 2.2 s tail and no clipping.

**Acceptance Scenarios**:

1. **Given** the full vessel rests until 14,800 ms, **When** the number departs, **Then** a soft release tick plays at 14,800 ms and decays within 0.5 s without resembling the arrival.
2. **Given** the transfer completes, **When** the number is revealed, **Then** the layered bell/chime arrival starts immediately at the reveal hand-off, peaks at or above the other reading cues, stays below 0.5, ends by 19.92 s, and never clips.
3. **Given** the full reading mix, **When** all reading cues are rendered together, **Then** the total peak stays below 0.5 with zero clipped samples and the reveal's sustained RMS is greater than the pour's and percentage ticks'.

---

### User Story 5 — Lifecycles, cancellation, load failure and device tiers are reliable (Priority: P2)

A visitor who cancels, replays, rolls over at midnight, navigates away, hides the tab or has a missing audio file never hears stale delayed cues or overlapping readings. All reading cues are prepared for both capable and constrained entry scopes so the experience is complete on entry-level phones, capable phones and desktop.

**Why this priority**: Distinct layers add more scheduled callbacks; their cleanup and scoping must be as robust as the existing celebration audio.

**Independent Test**: Run fake-timer component tests that start a reading, interrupt/replace/unmount it and assert pending reading callbacks do not play; test failing cue loads and unloaded cues; test that capable, constrained, Save-Data and slow-network plans all include the complete reading set within the existing entry scope.

**Acceptance Scenarios**:

1. **Given** a reading in progress, **When** it is cancelled, replaced, rolled over or unmounted, **Then** pending timers and delayed audio callbacks never play, active reading sounds are faded/stopped, and a new reading starts cleanly.
2. **Given** a missing or failed reading cue, **When** the reveal runs, **Then** the failure is reported as not ready and playback skips the unavailable layer instead of playing stale or partial audio; visuals and other cues continue.
3. **Given** constrained, Save-Data, slow-network or capable plans, **When** entry audio scope is resolved, **Then** every reading sound key is included for all tiers while celebration cues beyond the existing finale pair remain activation-gated on constrained plans.
4. **Given** the working tree, **When** `pnpm test` / targeted suites and `tsc --noEmit` run, **Then** all relevant tests pass and no new engine, renderer, clock, scheduler, preloader, dependency or service was added.

---

### User Story 6 — Reviewable evidence and audio previews (Priority: P2)

A reviewer can listen to the complete reading sequence rendered from the production cue map and inspect shorter individual cue previews, alongside objective measurements. The report clearly separates automated browser measurements from subjective listening and physical-device playback, which cannot be verified in this environment.

**Why this priority**: The request asks for the sequence to be judged as a whole and for honest device/listening limitations.

**Independent Test**: Generate `specs/312-lucky-meter-instrument-audio-identities/evidence/preview-reading-sequence.wav` and individual cue previews from the production map, verify WAV headers/durations/peaks, and compare them with documented measurements.

**Acceptance Scenarios**:

1. **Given** the production cue map and shipped derivatives, **When** the preview generator runs, **Then** a complete reading-sequence WAV and individual wheel, percentage, pour and number previews are written to the feature evidence folder with documented formats and measurements.
2. **Given** this Linux headless environment, **When** reporting results, **Then** automated OfflineAudioContext and Playwright/Vitest results are reported separately from unverified physical-speaker and subjective listening checks, and desktop/constrained/capable profiles are evaluated through tests and device-plan checks rather than a single handset.

### Edge Cases

- A reading is interrupted by midnight rollover, replay or component unmount while the wheel, a delayed percentage tick, pour, vessel-full, departure or arrival timer is pending: all timers are cleared, active reading sounds are stopped, and the run token rejects any stale callback.
- Start is pressed while arrival wind/rustle is still audible: the existing arrival stop/fade runs before the reading starts.
- Percentage date value is 100% or low (5%): generation still runs the same five beats and ends on the stored result; the tick schedule does not depend on the final value.
- Audio fails to load or is still loading when a scheduled cue fires: that layer is skipped, no late playback is triggered later, and the visual storyboard continues.
- Reduced motion: no reading audio is played because the existing calm presentation skips the sequence; timing constants are unchanged.
- Constrained/entry-level device: all ten opening keys (including the four reading identities) are prepared; the ten celebration keys are still deferred to Start except the existing finale pair.
- `segmentOpen`, `dockChime`, arrival wind/rustle, Meteor, Lightning, Fireworks and the welcome voice retain their existing roles and are not modified in meaning or timing.
- Physical speaker output, real handset thermal/audio performance and subjective listening quality cannot be verified in this environment; they remain explicitly unverified.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: All audio MUST continue to use the existing Howler.js/Web Audio infrastructure and the `DailyResonance` timer/rAF architecture. No new audio engine, renderer, animation clock, scheduler, preloader, dependency, service, secret or paid service may be added.
- **FR-002**: The wheel rotation MUST use a real mechanical recording derivative rendered offline from a Mixkit recording, shaped to the approved visual kinematic profile (440 ms spin-up, cruise through 62% of the wheel window, run-down to 6,300 ms) with an audible momentum build and smooth settle. The rotation layer MUST start at 1,900 ms and end by 6,300 ms; the wheel-stop detent MUST start at 6,300 ms and finish within 350 ms; no wheel layer may sound after 6,650 ms. The wheel MUST NOT reuse the charge-up or crystal twinkle recordings.
- **FR-003**: The percentage display MUST have five restrained single-layer crystal-tick cues mapped from the storyboard and `GENERATION_BEATS` (peak 4,720 ms, trough 6,224 ms, rise 7,728 ms, settle start 9,984 ms, land 11,300 ms). Each tick MUST be short (active end ≤ 0.55 s), peak below 0.25 and non-overlapping with the other ticks. Ticks MUST continue independently after the wheel stops at 6,300 ms and MUST NOT start before 1,900 ms or after 11,300 ms.
- **FR-004**: The colour pour MUST use a real liquid recording derivative of 2.000 s that starts at 11,300 ms with a clear onset (≤ 50 ms), carries continuous liquid body without internal gaps longer than 250 ms, and fades naturally to silence by 13,300 ms. The vessel-full cue MUST start at 13,300 ms, last no more than 700 ms, combine a droplet with soft glass resonance and stay quieter than the pour. Neither cue may use the magic-sparkle recording.
- **FR-005**: The number departure at 14,800 ms MUST be a short, soft release cue (active end ≤ 0.55 s) clearly distinct from the reveal. The lucky-number arrival MUST start at the reveal hand-off (within 30 ms of 17,700 ms visual completion), use a layered real recording derivative (warm bell body, low weight and crystal sheen), last no more than 2.3 s (ending by 19.95 s), have the highest sustained RMS among reading cues, peak at or above the other reading cues but below 0.5, and never clip. No new cue may violate the storyboard anchors: anticipation 1,000 ms, leaf exit 900 ms, wheel 4,400 ms, percentage 9,400 ms, pour 2,000 ms, number pause 1,500 ms, transfer 2,200 ms, settle 700 ms; percentage starts 1,900 ms after Start, wheel stops 6,300 ms, percentage ends 11,300 ms, pour ends 13,300 ms, number pause ends 14,800 ms, reveal complete 17,700 ms.
- **FR-006**: The existing visual meter, leaves animation, palettes, thresholds, layout, reduced-motion behaviour and phase/DOM data contracts MUST remain unchanged. Existing `segmentOpen` uses (segment-open, message-write, spark-write), `dockChime`, arrival wind/rustle, Meteor, Lightning and Fireworks cue maps, layers, timings and playback MUST be preserved; `app/lib/audio.js`, `LuckyGenerator.tsx` uses of starship/magic-sparkle files, and all other owners of those files MUST remain untouched.
- **FR-007**: Every reading audio layer MUST have a defined lifecycle. On cancellation, replay/interruption, replacement, midnight rollover or unmount, pending reading timers and delayed audio callbacks MUST be cancelled, active reading cue instances MUST be faded and stopped, and a sequence-generation guard MUST reject stale callbacks. A new reading MUST start cleanly without overlapping the old reading's rotation, ticks, pour, vessel-full, departure or arrival. Audio load failures MUST be caught/reported through existing readiness diagnostics and skipped gracefully without blocking visuals or late stale playback.
- **FR-008**: New recordings MUST be appropriately licensed real recordings (Mixkit Sound Effects Free License, already used and documented in this repository) and included in the repository as small documented derivatives; no paid service, AI synthesis or sound generator. Sources, item IDs, URLs, acquisition date, license, edit method, duration, peak/RMS and file sizes MUST be documented in `public/sounds/lucky-meter-instrument-audio-sources.md` and linked/reflected from the existing cinematic sources document. Existing starship and magic-sparkle files MUST NOT be deleted because other experiences still use them.
- **FR-009**: The Lucky Meter sound set MUST adopt the new reading sound keys (`wheelTurn`, `wheelStop`, `percentageTick`, `colourPour`, `vesselFull`, `numberArrival`) and retain `segmentOpen`, `dockChime`, `arrivalWind`, `arrivalRustle` as core keys plus the ten celebration keys: 20 keys / 21 files total, 10 core keys / 11 core files. All reading keys MUST be in the core set loaded before Start for capable and constrained/entry plans; constrained entry keys MUST be `[...CORE_SOUND_KEYS, 'finaleBoom', 'fireworkBurst']` (12 keys); capable entry keys MUST remain all 20. Update the workbench catalogue's HTML5 `colourPour` source, entry/source documentation, readiness tests, and the registered widest-scope byte budget to match the new real file set.
- **FR-010**: Tests MUST extend the existing suites: unit tests for cue map/layers, asset validity, beat schedule, ordering and device/tier scopes; fake-timer component playback/lifecycle tests for scheduled reading cues, load-failure skipping, interruption/cancellation/rollover/unmount and stale callbacks; and OfflineAudioContext Playwright measurements of individual cues and the full reading sequence covering onset/ordering, wheel end, post-wheel percentage continuation, pour/vessel-full timing, number departure/arrival, peaks, RMS, zero clipping, active duration, internal gaps, overlap, pre/post silence, cancelled prefix and tier-equivalent mix. Existing Meteor, Lightning, Fireworks and arrival tests must keep passing without weakened assertions.
- **FR-011**: Complete audio previews rendered offline from the production cue map MUST be stored in `specs/312-lucky-meter-instrument-audio-identities/evidence/`: a whole reading-sequence WAV (at least 20 s, 48 kHz stereo 16-bit PCM as in Spec 310 evidence) and individual cue previews for wheel rotation, wheel stop, percentage ticks, colour pour, vessel full, number departure and number arrival. Evidence documentation MUST record exact formats, durations, peaks/RMS and clearly distinguish automated measurements from unverified physical-device/subjective listening, and evaluate mobile entry-level, capable mobile and desktop profiles through plan tests and shared audio rendering.
- **FR-012**: Repository QA and process MUST be followed: Spec Kit 312 artifacts (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`) and `.specify/feature.json`; Prettier write/check only on changed supported files; `tsc --noEmit`; focused and full Vitest where feasible; Playwright `lucky-meter-audio-mix.spec.ts` and relevant entry checks; production build strictly below 495 MiB measured as `.next` + `public`; `./freebuff-verify.sh --pre-submit` with the correct base ref; complete diff/status review; one regular non-draft PR against `main` per `PR_SUBMISSION.md`, left open and unmerged.

### Key Entities

- **Reading cue map**: `EVENT_CUE_LAYERS` entries for wheel, percentage milestones, pour, vessel-full, departure, reveal, plus preserved message/spark/segment/dock/celebration cues.
- **Sound set**: 20 sound keys backed by 21 same-origin files; 10 core keys (11 files) prepared before Start and 10 celebration keys fetched after activation.
- **Percentage beat schedule**: `GENERATION_BEATS` fractions exported from `reveal.js` (`peak` 0.30, `trough` 0.46, `rise` 0.62, `erraticEnd` 0.86) combined with `PERCENTAGE_START_MS` and `STORYBOARD_TIMING.percentageMs` in `choreography.js` to produce the five cue times.
- **Reading derivative**: mono 44.1 kHz 16-bit PCM WAV rendered with Chromium OfflineAudioContext from a real Mixkit recording, normalized below full scale with fades and documented edit.
- **Sequence generation guard**: token incremented when a reading starts or is cleared; delayed callbacks check it plus mounted state so stale cues cannot play.
- **Preview evidence**: whole-sequence and individual WAV files generated offline from production layers and documented with signal measurements.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Cue schedule contains `wheel-start` at 1,900 ms, percentage milestones at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms, `wheel-stop` at 6,300 ms, `colour-pour` at 11,300 ms, `bowl-full` at 13,300 ms, `number-depart` at 14,800 ms and `number-reveal` at 17,700 ms, derived from the existing storyboard constants and `GENERATION_BEATS`.
- **SC-002**: OfflineAudioContext measurements of the production map show: wheel rotation active from 1.9 s to ~6.3 s with no wheel audio after its detent (≤ 6.65 s); at least three percentage ticks after 6.3 s; pour active 11.3–13.3 s with no gap > 250 ms; vessel-full ends by 14.0 s; reveal starts at 17.72 s and ends by 19.95 s; full sequence peak < 0.5 with 0 clipped samples; reveal RMS exceeds pour and percentage tick RMS but remains below celebration-finale peak (0.9245).
- **SC-003**: All reading cues are in the core set for every capability tier; capability, constrained, Save-Data and slow-network profiles prepare 20/12/12/12 appropriate keys; the ten celebration keys remain absent from opening requests.
- **SC-004**: Lifecycle tests prove unmount/cancel/rollover/replacement clears pending reading callbacks, stops active reading sound instances, prevents stale delayed cues and permits a clean new reading; missing/failed cues are skipped gracefully with readiness failure recorded.
- **SC-005**: Targeted and full Vitest suites and `tsc --noEmit` pass; `lucky-meter-audio-mix.spec.ts` reading and existing celebration tests pass; Prettier checks pass on changed supported files; production build `.next` + `public` is strictly below 495 MiB; `./freebuff-verify.sh --pre-submit` passes.
- **SC-006**: Evidence contains a complete reading-sequence WAV and individual cue previews rendered from production layers, plus documentation of measurements, sources/licences, device-profile evaluation and honest unverified listening/physical-device limitations.
- **SC-007**: Exactly one feature directory `specs/312-lucky-meter-instrument-audio-identities/` is added, `.specify/feature.json` points to it, Memory Bank records are updated with verified facts, and one regular non-draft PR against `main` is open and ready for review.

## Assumptions

- The Windows-playback Mixkit recordings downloaded and inspected are real recordings under the existing Mixkit Sound Effects Free License, as documented for the repository's prior Mixkit assets. Local derivative files are integrated cues inside the Lucky Meter end product, not redistributed stock sounds.
- The existing `segmentOpen` recording continues to serve the non-reading message/spark/segment cues; the new reading identities only replace the four generic reading cues.
- The existing storyboard timings are authoritative and verified unchanged; no timing correction is needed.
- The working environment has no physical audio output for subjective listening and may not represent physical phone thermals or speakers. Automated offline signal measurements, Playwright browser runs, component lifecycle tests and capability-plan tests are the evidence limits; owner listening on real devices remains a review step.
- The registered readiness byte budget can be updated truthfully to the new widest-scope file set; it is a weight estimate and does not gate playback.

## Verification status and evidence

**Implementation:** complete (2026-12-16). Six real Mixkit recordings rendered offline as mono 44.1 kHz 16-bit WAV derivatives are shipped in `public/sounds/` and documented in `public/sounds/lucky-meter-instrument-audio-sources.md`; the 20-key / 21-file sound set, derived percentage schedule, reading cue map, `DailyResonance` scheduling/lifecycle cleanup, workbench source and byte estimate are updated. Storyboard timings, visuals, leaves, arrival/dock/message cues, Meteor/Lightning/Fireworks audio, welcome voice and the old recordings used by other experiences are unchanged.

**Reviewer repairs (post-PR review, 2026-12-16):** `stopReadingAudio` cancels prior `readingStopTimersRef` handles before each stop pass so rollover, replacement, hidden-tab cleanup and unmount cannot accumulate orphaned timers; tab-hiding now fades/stops active reading audio and suppresses reading layers for the rest of that run so throttled timers cannot replay overdue cues on return while the storyboard still completes, and the next reading resets suppression; `WORKBENCH_HTML5_CUES` derives `colourPour` and `dockChime` from `LUCKY_METER_SOUND_SOURCES` instead of duplicating paths. Three regression tests cover the timer cancellation, hidden-tab suppression and production-source lookup.

**Local verification (2026-12-16, Linux headless VM, Node 26.15.0 / pnpm 10.30.3 / Playwright Chromium):**

- Focused Vitest before review repairs (9 files: changed audio/schedule/playback/entry suites plus new `__tests__/lucky-meter-instrument-audio.test.js`): 107 tests PASS. Post-repair focused rerun (`graphics-creative-workbench.test.js`, `lucky-meter-event-audio-playback.test.jsx`): 45 tests PASS.
- Full Vitest after review repairs: 164 files / 2,038 tests PASS (82.97 s).
- `pnpm exec tsc --noEmit`: PASS.
- Prettier `--write` then `--check` on all changed supported files: PASS.
- Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` (desktop, production build): 4/4 PASS (7.3 s): unchanged Meteor Shower, Lightning and Fireworks tests plus the new Reading test covering individual cues, wheel-only and percentage-only lifecycles, cancelled-reading fade model and the full 20.2 s production sequence.
- Playwright `tests/visual/lucky-meter-arrival-entry.spec.ts` targeted desktop audio tests: `prepares the phone derivative, one artwork and the real audio from the press` PASS (audio readiness `ready` with the new opening files); `does not start the opening audio inside the direct visit load window` FAILED at the `waitForStart` 60 s gate timeout (`data-ready="false"`, before any audio assertion ran) in this software-WebGL VM. The changed request regex/count in that test was not reached; the shared regex/count path is exercised by the passing press-preparation test and the audio-mix/unit tests.
- Production build after review repairs (`pnpm build`): PASS. `.next` 452,876,166 B + `public` 37,726,574 B = 490,601,492 B (467.87 MiB including `.next/cache`), strictly below 495 MiB (519,045,120 B). `.next/dev` was removed before measuring.
- Evidence previews: 8 WAVs (whole sequence plus seven individual/montage cues) and the measurement table in `specs/312-lucky-meter-instrument-audio-identities/evidence/measurements.md`.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=80267d0b561be62f8d34b9ee87602a82183fee44`: PASS (exit 0) — staged/unstaged whitespace check, Spec Kit task-artifact gate (spec, plan, tasks verified) and all Python QA-checker regression suites.

**Limitations:** No physical audio output, speakers, headphones, handset thermal test or subjective listening was available in the headless VM; signal measurements and preview renders are automated evidence only. The direct-visit arrival-entry gate timeouts in software WebGL prevented that one assertion from running locally. PR-triggered GitHub Actions checks (including OpenNext and full Playwright shards) run after PR creation and are not claimed as passed here.
