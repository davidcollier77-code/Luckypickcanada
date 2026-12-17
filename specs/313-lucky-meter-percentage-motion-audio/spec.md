# Feature Specification: Lucky Meter percentage-motion audio polish

**Feature Branch**: `freebuff/lucky-meter-reading-motion-audio-313`

**Created**: 2026-12-17

**Status**: Complete — implementation, tests, evidence and local verification complete; prepared for PR submission

**Input**: Owner direction (2026-12-17): polish the merged Spec 312 Lucky Meter reading audio so the digital percentage display remains subtly audible throughout its visible 1,900–11,300 ms movement, retain the five milestone accents, refine the complete reading balance, settle cleanly at 11,300 ms, update the conflicting silence assertions with meaningful motion coverage, verify all adaptive tiers, supply owner-reviewable previews from the production cue map, and preserve every visual and unrelated audio behaviour.

## Context

Spec 312 merged on `main` at `450e897` (PR #2193). The merged production cue map has wheel rotation at 1,900–6,300 ms, five short wine-glass ticks at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms, colour pour at 11,300–13,300 ms, vessel-full at 13,300 ms, number departure at 14,800 ms and number arrival at 17,700 ms. The wheel stops at 6,300 ms while the independent percentage display continues moving until 11,300 ms.

The owner's 78.4 s screen recording is reproduced by written observations only: the percentage visibly moves from roughly 29–30 s in the video, and around 35–36 s it moves through roughly 75% toward 100% while the captured audio drops very low. This is not a deficiency of the tick gain alone. The merged map has no layer between the five short ticks. Spec 312 measurements confirm zero RMS across 6.72–7.70 s (after the wheel detent), 8.20–9.90 s (between the rise and settle ticks) and 10.50–11.25 s (between the settle and landing ticks). The existing percentage-only Playwright test explicitly requires silence in those valleys, and the full-reading test requires silence between the post-wheel ticks. Those assertions are correct for isolated milestones but test the wrong experience while the digits are visibly changing.

The preferred fix is one restrained, delicate glass/crystal motion layer built by offline granular processing of the already shipped wine-glass tick derivative (`lucky-meter-percentage-tick.wav`, Mixkit item 2936). It will cover the 1,900–11,300 ms generation window continuously, follow the production percentage progression's movement energy, overlap the wheel window without competing with it, and fade naturally to zero as the stored result appears. The five existing milestone ticks stay distinct punctuation, and the separate `number-depart` use of the tick asset stays unchanged.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The changing percentage stays subtly alive for its whole window (Priority: P1)

A visitor hears a faint, evolving glass/crystal counter resonance from the moment the percentage starts generating at 1,900 ms until it settles at 11,300 ms. It continues after the wheel stops at 6,300 ms and does not disappear between milestone ticks. It is smooth and understated, not a beep per number update or a harsh electronic tone.

**Why this priority**: This is the reported defect: the digital display goes effectively mute between a handful of accents.

**Independent Test**: Measure the production `percentage-motion` layer alone and inside the production percentage-only mix with Chromium `OfflineAudioContext` at 48 kHz stereo. Assert nonzero active RMS through every valley, after the wheel stops, and before the landing beat; compute the longest below-threshold interval in 50 ms RMS windows over 1,900–11,300 ms and require ≤400 ms.

**Acceptance Scenarios**:

1. **Given** the reading starts, **When** generation begins at 1,900 ms, **Then** `percentage-motion` starts at the same storyboard instant as wheel-start with a short fade-in derived from the layer envelope, and is audible before the first milestone tick at 4,720 ms.
2. **Given** the wheel stops at 6,300 ms, **When** the readout continues through 7,728 / 9,984 / 11,300 ms, **Then** the motion layer continues until the landing frame with no unintended silent gap longer than 400 ms during active movement.
3. **Given** the percentage reaches its stored result, **When** 11,300 ms arrives, **Then** the motion layer has faded to zero and stopped; there is no continuing sound after the landing beat and no sound leaking into the pour, vessel, departure or arrival stages.
4. **Given** any final percentage (including 5%, 31% or 100%), **When** the production cue map is used, **Then** the same 9,400 ms motion layer and milestone schedule run; timing does not depend on the stored value.

---

### User Story 2 — The five milestone accents remain distinct punctuation (Priority: P1)

A visitor still hears the five recognizable wine-glass milestone ticks at 4,720 / 6,224 / 7,728 / 9,984 and 11,300 ms. The motion layer sits beneath them without masking their attacks, crowding the sequence or turning into a repetitive stream. The quiet `number-depart` tick is unchanged.

**Why this priority**: The continuous layer must solve the quiet gaps without erasing the approved five-beat language from Spec 312.

**Independent Test**: Re-render the five milestone cues and the production percentage-only mix, compare accent-window peak/RMS against motion-only valley RMS and peak, and assert accent attack/peak ratios, unchanged schedules/rates/volumes, unchanged `number-depart` layer and zero clipping.

**Acceptance Scenarios**:

1. **Given** the production cue map, **When** the percentage milestone layers are inspected, **Then** five distinct rates/volumes remain (peak 1.06/0.25, trough 0.86/0.19, rise 0.98/0.22, settle 0.91/0.17, land 0.78/0.26), with no jitter.
2. **Given** the motion layer and ticks play together, **When** each accent window is measured, **Then** its peak and body RMS stand clearly above the motion-only valley, although the combined percentage mix remains quieter than the wheel and well below the arrival and celebration peaks.
3. **Given** the number-depart cue at 14,800 ms, **When** its layer is inspected and measured, **Then** it still uses `percentageTick` at rate 1.34 and volume 0.16 and is unaffected by the motion asset.

---

### User Story 3 — The complete reading remains balanced (Priority: P2)

A visitor hears a balanced reading sequence: the wheel rotation and detent remain physical anchors, the percentage counter stays audible but subordinate, the pour and vessel-full finish remain clear, the departure tick is quiet, and the layered lucky-number arrival remains the clear culmination. There are no abrupt volume jumps, clipping, competing layers or unnecessary gaps, and no global volume increase or "make everything louder" pass.

**Why this priority**: A continuous layer changes the full mix; the result must be checked against every reading cue and the preserved boundaries.

**Independent Test**: Render all individual reading cues and the complete production 20.2 s reading sequence. Assert active windows, peak, RMS, clipping, relative hierarchy, overlap windows, tails, intentional post-settle gaps and no leak into the celebration/arrival boundaries.

**Acceptance Scenarios**:

1. **Given** the full reading mix, **When** measured at production timing, **Then** total peak stays below 0.5 with zero clipped samples; wheel body, pour body and arrival body keep their existing hardness hierarchy; arrival remains the strongest sustained reading cue; the percentage motion layer does not raise the wheel body materially or mask the pour/arrival.
2. **Given** the 11,300 ms lock frame and subsequent stages, **When** the complete mix is measured, **Then** the landing tick and pour share the frame without clipping, the motion layer is silent after 11.30 s, the post-vessel gap (14.15–14.80 s) and before-arrival gap (15.20–17.70 s) remain silent, and departure/reveal levels remain unchanged.
3. **Given** the mix files, **When** the balance pass is recorded, **Then** all relevant level relationships and any authored adjustment are documented, and no global volume setting or unrelated cue layer is changed.

---

### User Story 4 — Lifecycle, failures and adaptive tiers remain reliable (Priority: P2)

All existing interruption, cleanup and device-scope guarantees continue to hold for the added motion layer: cancelling, replacing, rolling over, hiding the tab or unmounting stops motion audio and cancels stale callbacks; a missing, unloaded or failing motion cue never disrupts the visual reading; constrained/entry-level phones, capable phones and desktop all prepare the same reading mix.

**Why this priority**: The motion layer is a new sustained reading sound and must be owned by the existing reading lifecycle, not a parallel mechanism.

**Independent Test**: Extend existing Vitest fake-timer playback/lifecycle tests and entry-scope tests for `percentageMotion`; test unloaded/failed/playback-throwing motion while the visual sequence continues; verify capable, constrained, Save-Data, slow-network/intent and route preparation scopes include the motion key and correct file counts.

**Acceptance Scenarios**:

1. **Given** a reading is in progress, **When** it is cancelled, rolled over, hidden, unmounted or replaced, **Then** the active motion layer fades/stops through `REVEAL_CUE_SOUNDS` / existing cleanup, pending motion fade-stop timers do not leak, and no stale motion or milestone cue starts later; a replacement reading starts a fresh clean motion instance.
2. **Given** `percentageMotion` is unloaded, fails to load or throws during `play()`, **When** its scheduled moment arrives, **Then** it is skipped or caught without retrying late, and the visual percentage, wheel and later cues continue; load failure is reported through existing readiness diagnostics.
3. **Given** constrained, Save-Data, slow-network/intent, capable or desktop plans, **When** entry audio scope resolves, **Then** every reading key including `percentageMotion` is present in both core and entry scopes; constrained scope remains `CORE_SOUND_KEYS + finaleBoom + fireworkBurst`; route preparation loads the full opening key set; no new preloader is introduced.
4. **Given** reduced motion, **When** Start is pressed, **Then** the existing calm completed presentation still runs with no reading audio, including no motion layer.

---

### User Story 5 — Owner-reviewable previews and honest evidence (Priority: P2)

The owner can compare the new result with Spec 312 using a percentage-motion preview and a complete reading-sequence preview rendered from the actual production cue map, plus recorded measurements and explicit limitations.

**Why this priority**: The owner must judge the audible result and compare it with the prior rendition; automated measurements alone cannot establish aesthetic preference or physical speaker quality.

**Independent Test**: Render two 48 kHz stereo 16-bit WAV previews into `specs/313-lucky-meter-percentage-motion-audio/evidence/`, verify their headers/durations/peaks/clipping, and record measurements against the existing Spec 312 evidence.

**Acceptance Scenarios**:

1. **Given** the production cue map, **When** previews are rendered, **Then** `preview-percentage-motion.wav` contains the percentage generation segment with the new motion layer and five accents at real storyboard timing, and `preview-reading-sequence.wav` contains the complete reading at production timing; intermediate stems stay in temporary storage and only these two new preview WAVs are committed.
2. **Given** `evidence/measurements.md`, **When** reviewed, **Then** it records production windows, motion-only metrics, active windows, RMS, peaks, clipping, relative loudness, overlap, tails, longest below-threshold movement gap, comparison with Spec 312, adaptive-tier coverage and the limitation that no physical-speaker listening, real-handset playback or subjective listening review was performed in this environment.

### Edge Cases

- Hidden tab mid-reading: motion fades/stops with the rest of the active reading and suppressed reading callbacks cannot replay it on return.
- Midnight rollover / replacement / unmount: pending motion fade/stop and milestone timers are cleared; the old instance stops; a new reading gets fresh motion and ticks.
- Delayed or failed callback/loading: unloaded motion is skipped; a `play()` exception is caught; a failed file is reported via readiness without blocking visuals.
- Final value 5%, 31% or 100%: motion asset and schedule are value-independent; stored result appears only at 11,300 ms.
- Stored audio device unavailable or Howler unavailable: visual percentage/wheel/pour/arrival continue unchanged.
- Percentage window ends exactly at pour start: motion fade completes and stops at 11,300 ms; landing tick and pour start cleanly.
- Preview/render sample rate 44.1 kHz asset vs 48 kHz evidence mix: browser resampling is the same path used by the existing audio-mix test.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The reading MUST gain one new processed motion asset, `public/sounds/lucky-meter-percentage-motion.wav` (mono 44.1 kHz 16-bit PCM, 9.400 s), derived offline from the existing `lucky-meter-percentage-tick.wav` (Mixkit 2936, Wine glass clink) by granular overlap-add glass resonance and band-limited filtering. Its licence, provenance, exact processing, duration, peak/RMS and byte size MUST be documented alongside existing sources. No new external recording, paid service, audio dependency, generator or parallel audio system is added.
- **FR-002**: `audio.js` MUST add the `percentageMotion` source key, keep the source in the universal core/opening set, preserve existing source volumes and add the file to `LUCKY_METER_AUDIO_FILES`; the set becomes 21 keys / 22 files, 11 core keys / 12 files, constrained entry 13 keys, capable entry 21 keys, route opening set 11 keys (12 files). The registered widest-scope gzip bytes estimate in `experiences.js` MUST be recomputed from the real 22-file set with the documented `zlib.gzipSync` method.
- **FR-003**: `event-audio.js` MUST add a `percentage-motion` cue mapped to `percentageMotion` rate 1 at a restrained volume (authored at 0.13), with a 260 ms fade-in, fade-out starting 9,040 ms after cue start over 300 ms and terminating with the existing 60 ms stop slack exactly at 11,300 ms. The cue MUST be included in `getRevealCueSchedule()` at 1,900 ms and in `REVEAL_CUE_SOUNDS`; `EVENT_CUE_NAMES` grows from 31 to 32 playable cues.
- **FR-004**: The five existing `percentage-*` milestone cues MUST keep their exact storyboard-derived times (4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms), distinct rates/volumes and short envelopes; `getPercentageCueSchedule()` remains the five accent schedule. `number-depart` MUST keep `percentageTick` at rate 1.34 / volume 0.16. No beep is added per number update.
- **FR-005**: `DailyResonance.tsx` MUST start `percentage-motion` at the existing `PERCENTAGE_START_MS` reading timer alongside wheel-start, using the existing `playEventCue`/Howler path, storyboard/`getRevealCueSchedule` timing truth and existing envelope/cleanup ownership. It MUST NOT add a competing clock, animation loop, scheduler, preloader, engine or audio system, and MUST NOT change the percentage sampling loop, storyboard durations or visual output.
- **FR-006**: During the active percentage movement window [1,900, 11,300] ms, the production percentage-only mix MUST maintain motion signal through every valley and after the wheel stop, with a measurable longest below-threshold interval of ≤400 ms based on 50 ms RMS windows and a documented audibility threshold justified from the measured mix. Before 1,900 ms, after the landing coupling, and in later reading stages where no cue is scheduled, there MUST be no motion leak.
- **FR-007**: The motion layer MUST fade naturally as the percentage settles and stop at 11,300 ms, leaving no continuing sound. The complete reading MUST remain below clipping and below the existing 0.5 reading peak ceiling, preserve arrival > wheel > pour > vessel/percentage hierarchy in sustained energy and keep milestone ticks distinct above the motion bed without raising global volume or making every cue louder.
- **FR-008**: The existing reading lifecycle MUST own the new layer: live motion instances and fade-stop timers participate in `readingSoundInstancesRef` / `REVEAL_CUE_SOUNDS`, `stopReadingAudio`, `clearSequence`, visibility suppression, rollover, replacement, unmount and suppression reset. Unloaded, failed or throwing audio MUST be skipped/caught and MUST never block or alter visuals; existing sequence-generation guards remain intact.
- **FR-009**: Tests MUST extend existing suites: asset integrity and source docs; cue map/layer/envelope/schedule; full-reading and percentage-only OfflineAudioContext measurements replacing the conflicting silence assertions with active-window RMS, peaks, clipping, overlap, relative loudness, tails, post-wheel continuation, settling and longest silent gap; lifecycle/failure/tier tests; and visual opening-audio expectations. Preserve the existing Meteor/Lightning/Fireworks and arrival/dock/message assertions unchanged.
- **FR-010**: Owner-reviewable previews MUST be rendered from the actual production cue map: `evidence/preview-percentage-motion.wav` (production percentage window with motion and accents at real timing) and `evidence/preview-reading-sequence.wav` (complete 20.2 s reading sequence). Only these two new permanent WAVs are committed; intermediate renders/stems use temporary storage. `evidence/measurements.md` MUST record metrics, comparison with Spec 312, device-tier coverage and explicit automated-vs-listening limitations.
- **FR-011**: Preserve all visuals, wheel five rotations, 12 chambers, selected colour, percentage values, final number, seasonal palettes, storyboard durations, pour choreography, celebration tiers, arrival leaves, welcome voice, Start and reduced-motion behaviour, and all Meteor/Lightning/Fireworks audio/timing/crackle. Do not change screenshot baselines.
- **FR-012**: Complete required Spec Kit artifacts and Memory Bank updates; keep the production build strictly below 495 MiB; complete local verification and repository pre-submit checks; leave one regular, non-draft, open, unmerged PR against `main` with the required declarations and truthful results.

### Key Entities

- **`percentageMotion` sound key / `percentage-motion` cue**: shipped 9.400 s processed glass-resonance asset and its single bounded layer at 1,900–11,300 ms.
- **Percentage motion window**: 1,900–11,300 ms storyboard window shared by wheel rotation (to 6,300 ms) and independent percentage movement; five accent times derived from `GENERATION_BEATS`.
- **Reading mix**: wheel, percentage motion + five accents, pour, vessel-full, number departure and number arrival; complete sequence 20.2 s evidence render.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A 9.400 s mono 44.1 kHz 16-bit motion asset exists at the documented byte size, peaks ≤0.9, is unclipped, documents Mixkit 2936 provenance/processing, and plays only inside 1,900–11,300 ms.
- **SC-002**: In the production percentage-only render, every measured valley (including 6.72–7.70 s, 8.20–9.90 s and 10.50–11.25 s) has nonzero motion RMS above the documented threshold; longest below-threshold interval in 50 ms windows over 1,900–11,300 ms is ≤400 ms; all five accent windows remain above the motion bed; total percentage peak <0.25 and zero clipped samples.
- **SC-003**: The complete 20.2 s reading render has zero clipped samples, peak <0.5, active end within the existing arrival tail, motion continues after 6.3 s, motion stops by 11.30 s, intentional post-vessel (14.15–14.80 s) and pre-arrival (15.20–17.70 s) gaps remain silent, and arrival/wheel/pour sustained hierarchy holds.
- **SC-004**: All focused and full relevant unit/component suites, `tsc --noEmit`, Playwright audio-mix measurements, production build below 495 MiB and repository pre-submit verification pass.
- **SC-005**: Two new evidence preview WAVs and measurements.md exist with verified headers/formats; no additional permanent intermediate WAVs are added; all three adaptive tiers and lifecycle/failure paths are covered by passing automated tests.

## Assumptions

- The Windows/Linux headless environment has no physical speakers or microphone; automated signal measurements and preview WAV files are evidence, not a substitute for physical-device listening or subjective approval.
- The existing `lucky-meter-percentage-tick.wav` derivative may be reused as source material for the new motion derivative under the documented Mixkit Sound Effects Free License; original tick and number-depart playback stay byte-identical.
- Existing Howler/Web Audio layer envelope behavior (`fadeInMs`, `fadeOutAtMs`, `fadeOutMs`, and the 60 ms stop slack) is sufficient; no runtime audio engine change is needed.
- Existing adaptive-plan tests and shared offline render are sufficient to verify constrained, capable and desktop tiers; real-handset thermal/CPU testing remains outside this environment.

## Verification status and evidence

**Implementation:** complete (2026-12-17). One processed 9.400 s motion derivative (`public/sounds/lucky-meter-percentage-motion.wav`, 829,124 B) is shipped from the existing Mixkit 2936 tick derivative and documented in `public/sounds/lucky-meter-instrument-audio-sources.md`; the production cue map adds `percentage-motion` at 1,900 ms through the existing reading timer and envelope/cleanup ownership, while the five milestone accents, `number-depart`, wheel, pour, vessel-full, arrival, visuals and all celebration audio remain unchanged. The sound set is 21 keys / 22 files (11 core keys / 12 files; constrained entry 13; capable 21; route opening 11 keys / 12 files) with the widest-scope gzip estimate at 4,313,415 B.

**Local verification (2026-12-17, Linux headless VM, Node v24.22.1 / pnpm 10.30.3 / Playwright Chromium):**

- Focused Vitest (9 files / 114 tests) PASS (4.66 s): asset integrity/source docs, event cue map, cue schedule, playback/lifecycle/failure modes, delivery/entry scopes, welcome voice, arrival breeze and workbench.
- Full Vitest: 164 files / 2,042 tests PASS (82.21 s).
- `pnpm exec tsc --noEmit`: PASS.
- Prettier `--write` then `--check` on all changed supported files: PASS.
- Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` (desktop, production build via `CI=1`): 4/4 PASS (9.3 s): unchanged Meteor/Lightning/Fireworks tests plus the Reading test. Motion-only and percentage-only renders fill every valley (0.0117–0.0148 RMS body; 0.0207–0.0254 RMS accents), longest below-threshold interval is 0.25 s at the 3,000-unit threshold (the intentional 11.05–11.30 s fade), percentage peak 0.1982, full reading peak 0.4124 with 0 clipped samples, arrival 0.09001 > wheel 0.07007 > pour 0.04434 sustained RMS, and post-vessel/pre-arrival gaps remain 0 RMS. The earlier dev-server run passed 4/4 in 13.3 s.
- Visual selector: changed runtime paths `app/lib/lucky-meter/{audio,event-audio,choreography}.js` and `public/sounds/lucky-meter-percentage-motion.wav` select `lucky-meter-audio-mix.spec.ts`; the changed test path fails closed to all 24 specs; the complete changed set selects all 24 including the cinematic suite. The existing impact map was preserved and the audio-mix shard weight (15,000 ms) still exceeds both local runs (9.3 s production / 13.3 s dev), so `shard-plan.json` was not changed.
- Production build (`pnpm build`): PASS. `.next` 453,601,979 B + `public` 38,557,795 B = 492,159,774 B (469.36 MiB including cache), strictly below the 495 MiB limit (519,045,120 B); `.next/dev` was removed before measuring.
- Evidence: `evidence/preview-percentage-motion.wav` (11.8 s, 2,265,644 B, peak 0.1982, RMS 0.0140, 0 clipped) and `evidence/preview-reading-sequence.wav` (20.2 s, 3,878,444 B, peak 0.4124, RMS 0.0466, 0 clipped), both 48 kHz stereo 16-bit; `evidence/measurements.md` records windows, baseline comparison, tier coverage and limitations. Spec 312 evidence was preserved unchanged.
- Repository pre-submit gate: `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73 ./freebuff-verify.sh --pre-submit` PASS (exit 0) — staged/unstaged whitespace check, Spec Kit task-artifact gate (spec, plan and tasks verified) and all Python QA-checker regression suites (445 tests, OK).

**Limitations:** No physical speakers, headphones, microphones, real-handset thermal/audio-device test or subjective listening were available in the headless VM; automated OfflineAudioContext renders and preview WAVs are evidence only. The owner's video was not available, so the reproduction relies on the written observations. PR-triggered GitHub Actions checks run after PR creation and are not claimed as passed here.
