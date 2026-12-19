# Feature Specification: Lucky Meter percentage identity and Meteor Shower burn refinement

**Feature Branch**: `freebuff/9ae2872f1000bdfd36831d76`

**Created**: 2026-12-19

**Status**: Implemented (2026-12-19)

**Input**: Owner request (2026-12-19): refine the remaining Lucky Meter audio so the changing digital percentage has a distinctive, natural recorded identity without running water, the unwanted artificial ping in Meteor Shower is eliminated, and all three celebration tiers deliver a polished, balanced, professionally recorded experience. Preserve visuals, animation timing, storyboard timings, percentage values and working audio. Use genuine licensed recordings only, inspect actual production layers, document provenance, render owner-auditionable previews with measurements, update tests/docs/Spec 320 evidence, keep the production build strictly below 495 MiB, follow the Spec Kit workflow and open one scoped follow-up PR.

## Context and audit findings

PR #2209 / Spec 320 is merged into `main` at `8531be2` (`feat: refine Lucky Meter sounds with natural licensed recordings (Spec 320)`); the task branch is based on the later `main` at `814c7fc` (`feat: make Community Stories time filters consistent (Spec 321)`). This is therefore a properly scoped Spec 322 follow-up, not a continuation of an open PR. The owner's AZ Screen Recorder video is unavailable; only the owner's written observations are used, and no claim is made about the video.

The live production map and shipped recordings were inspected before changing anything:

- **`percentageMotion` is still running water.** `lucky-meter-percentage-motion.wav` is a 9.400 s excerpt of Mixkit 3126 “Water flowing ambience loop” (source 20.00–29.40 s), played from 1,900 to 11,300 ms on the `percentage-motion` cue at volume 0.18. The owner does not want running water throughout percentage generation. The continuous 9,400 ms window, envelope, rate-1 timing, wheel/pour timing and 60 ms stop slack are legitimate and stay; only the recorded identity changes.
- **`meteorBurn` is the ping source.** The Meteor Shower production layers are `meteor-enter` (Mixkit/dragon-studio whoosh pass + Mixkit 3023 sizzle), `meteor-impact` (`meteorBurn` + short whoosh), `meteor-finale` (slower heavier whoosh + sizzle) and `meteor-finale-impact` (`meteorBurn` + slowed whoosh). Offline spectral inspection of the actual shipped layers shows that `lucky-meter-meteor-whoosh.wav` and `lucky-meter-meteor-sizzle.wav` contain no sustained narrowband tonal components. The legacy `mixkit-meteor.mp3` (1.255 s, 128 kbps MP3) is almost entirely active in its first 0.2 s and contains high-Q resonant ringing at about 1.22 kHz and 0.88 kHz; at production playback rates 1.70 and 0.95 those become roughly 2.1 kHz and 1.2 kHz short tones, consistent with an artificial computer-like ping. The file has no recorded provenance in the repository and does not match downloaded Mixkit 1337 “Small meteor falling” or 3023 “Burning asteroide flyby”. The whoosh and sizzle are acceptable and remain untouched.
- **Lightning audit baseline.** `impactLightning` is the genuine Mixkit 2405 “Thunder strike in storm” derivative (1.600 s) with layer rate 1/volume 0.78 and finale rate 0.86/volume 0.96. The separate Mixkit 1296 “Thunder deep rumble” derivative (8.000 s) is delayed 980 ms (far), 260 ms (near) and 320 ms (finale), with fade-in and bounded fade-out per layer. Complete-sequence offline render: peak 0.8631, RMS 0.1671, zero clipped samples, active through the finale, silent tail; final strike/thunder is stronger than the opening strikes. No defect requiring an asset or mix change was identified; the natural thunder character, delays, gains and finale hierarchy are retained.
- **Fireworks audit baseline.** Launch whistle is `/sounds/mixkit-firework-whistle.mp3` (1.155 s at production decode), the red burst is the Mixkit/freesound derivative, the silver burst is Mixkit 2989 “Fireworks bang in sky” (0.850 s), the willow crackle is the trimmed Mixkit crackle derivative (9.000 s) faded/stopped by the engine's spark-derived schedule, and the finale boom layers Mixkit 2994 “Clear firework explosions” (2.282 s) with a slowed burst body. Complete 12 s tier offline render: peak 0.9245, RMS 0.0808, zero clipped samples, active end 11.95 s, silent tail, finale peak 2.66× red and 2.59× silver, RMS 2.05× red and 7.12× silver; crackle fade ends at the 12,000 ms stop derived from the visible final spark. No defect requiring an asset or mix change was identified; the existing recordings, layers and timing are retained.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Natural, distinctive percentage identity without water (Priority: P1)

A visitor hears a subtle genuine mechanical-counter recording while the percentage generates from 1,900 to 11,300 ms. It runs continuously through the whole window, including after the wheel stops at 6,300 ms, and ends cleanly on the landing frame. There is no running water, no electronic beep/notification, no repetitive ping and no reintroduced milestone tick. The accepted wheel turn/stop, colour pour, vessel finish, writing and bell cues keep their recordings, envelopes and timings.

**Why this priority**: The water bed is the owner's main remaining issue and the percentage display is the longest stage of the reading.

**Independent Test**: Render the production `percentage-motion` layer alone and inside the complete 20.2 s reading with `OfflineAudioContext`; inspect the shipped asset and source documentation; measure pre-start silence, continuous body level across 1.90–11.30 s with no gap over 0.4 s, fade-out, silent tail, no overlap with the pour and no clipping.

**Acceptance Scenarios**:

1. **Given** the reading starts, **When** 1,900 ms arrives, **Then** `percentage-motion` plays the Mixkit 1053 “Ticking counter” derivative (mono 44.1 kHz 16-bit WAV, 9.400 s) at rate 1 with the existing 260 ms fade-in, 9,040 ms fade-out start, 300 ms cue fade and 60 ms stop slack, at the calibrated subtle cue volume, and `wheel-start`/`wheel-stop` remain unchanged.
2. **Given** the wheel has stopped at 6,300 ms, **When** the percentage keeps generating, **Then** the counter identity continues above the documented presence floor with no gap over 0.4 s in 50 ms bins, and no water recording remains in the Lucky Meter source set or docs.
3. **Given** the pour starts at 11,300 ms, **When** the complete reading is rendered, **Then** `percentage-motion` has faded to silence before the pour, `colour-pour` runs only for its 2.000 s pour, the vessel droplet plays at 13,300 ms, and the reading still ends in silence.
4. **Given** any reading cue, **When** it is reviewed in production code/tests, **Then** `wheelTurn`, `wheelStop`, `colourPour`, `vesselFull`, `messageWrite`, `sparkWrite` and `numberArrival` are unchanged, and no milestone tick, departure ping or dock chime exists.

### User Story 2 — Meteor Shower keeps its whoosh while the artificial ping is gone (Priority: P1)

A visitor hears the accepted meteor whoosh/rush and natural burning sizzle, with a short natural fire burnout thump that has no computer-like tonal ping. The regular pass and heavier finale remain distinct, with the finale stronger and below clipping, and no meteor cue borrows lightning or thunder.

**Why this priority**: The owner explicitly identified an artificial ping-like noise in Meteor Shower and asked for the precise source to be isolated before changing anything.

**Independent Test**: Inspect the actual Meteor layer map and shipped assets; measure the old burn asset's narrowband ringing and compare it with the whoosh and sizzle; confirm the production map no longer references `mixkit-meteor.mp3`; render Meteor pass and finale jobs and assert onset, peak, RMS, finale strength, active end and zero clipping.

**Acceptance Scenarios**:

1. **Given** the Meteor layer audit, **When** the shipped files are inspected, **Then** the narrowband ringing is isolated to `mixkit-meteor.mp3` (`meteorBurn`), not `impactMeteor` or `meteorSizzle`.
2. **Given** the replacement derivative, **When** `meteor-impact` and `meteor-finale-impact` play, **Then** `meteorBurn` maps to the new Mixkit 1326 “Fast ignition fire” derivative `lucky-meter-meteor-burn.wav`, with the existing layer rates/volumes, immediate onset, no narrowband ringing and no clipping.
3. **Given** the complete Meteor pass and finale, **When** measured, **Then** the whoosh layer remains the same accepted recording and layer settings, the sizzle remains Mixkit 3023, finale peak/RMS remain clearly above the regular pass, the legacy `mixkit-meteor.mp3` is absent from the Lucky Meter sound set and no meteor cue references `impactLightning` or `thunderRumble`.

### User Story 3 — Lightning and Fireworks are independently audited and preserved (Priority: P1)

The owner receives complete production-map previews and measurements for Lightning (strike, far/near thunder, finale strike/thunder) and Fireworks (launch whistles, red and silver bursts, sustained willow crackle, finale boom and ending), plus isolated cue previews where useful. Working natural recordings, timing, relative levels, finale strength and crackle alignment are preserved; only a certified defect would justify a change.

**Why this priority**: The owner asked for independent assessment of both celebration tiers rather than assuming Spec 320 was satisfactory.

**Independent Test**: Render complete and isolated Lightning/Fireworks production jobs from the live cue map, record relative levels, durations, overlaps, clipping and tails, verify thunder delays and crackle schedule alignment, and compare finale strength ratios.

**Acceptance Scenarios**:

1. **Given** the complete Lightning sequence, **When** rendered, **Then** strikes are immediate, near/far/finale thunder follows at the documented delays and lower levels, the finale is distinct and stronger, the sequence stays below clipping (peak <0.9), active end is within the 12 s stage and the tail is silent.
2. **Given** the complete Fireworks tier, **When** rendered, **Then** launch whistles, red/silver opening bursts, the finale boom and the sustained willow crackle stay below clipping, the finale remains clearly stronger than opening pops, the crackle fade/stop markers match `getFinaleCrackleSchedule()`, active end is before 12 s and the tail is silent.
3. **Given** the audit outcome, **When** the final diff is reviewed, **Then** no Lightning or Fireworks asset, layer, gain, rate, envelope, delay or visual timing is changed unless a concrete in-scope defect is recorded with evidence; the audit findings and limits are documented.

### User Story 4 — Evidence, tests, documentation and delivery stay complete (Priority: P2)

The repository keeps meaningful automated coverage for all three celebration tiers and the reading; source documentation and Spec 320 evidence are corrected for the two superseded sources; owner-auditionable previews and exact measurements are committed; verification passes and the production build remains strictly below 495 MiB; one scoped regular PR is opened.

**Why this priority**: The change must be auditable, reproducible and safe to merge.

**Independent Test**: Run Prettier, focused/full relevant Vitest, typecheck, `tests/visual/lucky-meter-audio-mix.spec.ts`, production build with size measurement, and `./freebuff-verify.sh --pre-submit`; inspect the final diff, previews and evidence counts.

**Acceptance Scenarios**:

1. **Given** the updated tests, **When** the focused unit and Playwright suites run, **Then** they assert 20 keys / 20 files, 10 core keys, 24 cues, the 6-entry reveal schedule, the new percentage and meteor-burn sources, absence of the water source and legacy meteor burn, unchanged wheel/pour/arrival cues, lifecycle behaviour and meaningful Meteor/Lightning/Fireworks/reading mix bounds.
2. **Given** the source docs and Spec 320 evidence, **When** audited, **Then** provider, title, asset ID, source URL, licence and edits are recorded for Mixkit 1053 and 1326; the water source and legacy meteor burn are marked superseded; Spec 322 measurements link to the new previews; Spec 320 historical numbers remain traceable.
3. **Given** the delivery, **When** verified, **Then** production build output is strictly below 495 MiB, local checks pass or are reported with exact limitations, no protected/visual-baseline/timing file changes exist, and the PR declares exact paths, purposes, library docs and Memory Bank reporting.

### Edge Cases

- The percentage counter asset is slower and less dense than water; its fade-in/out must not leave an over-0.4 s below-floor gap inside 1.90–11.30 s, and it must not run under the pour or after 11,300 ms.
- The meteor burn replacement must remain immediate and short at rate 1.70 so `meteor-impact` onset stays ≤0.05 s and active end ≤0.75 s, while retaining enough weight at rate 0.95 for the finale.
- The legacy `mixkit-meteor.mp3` remains on disk as an unreferenced legacy recording; no other owner is broken and no Lucky Meter test/source points to it.
- The replacement assets keep the same mono 44.1 kHz 16-bit PCM format, key count, cue count and file-count contract, so adaptive plans and resource readiness are unchanged.
- No physical audio playback is available in the agent environment; all automated measurements are signal evidence only and the owner performs the subjective listening review.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `percentageMotion` MUST use a genuine recorded sound with a natural, subtle, recognizable mechanical-counter identity, not water, electronic beeps/notifications, repetitive pings or milestone ticks, and MUST NOT be silent.
- **FR-002**: The percentage identity MUST be the Mixkit 1053 “Ticking counter” recording under the Mixkit Sound Effects Free License, sourced from `https://mixkit.co/free-sound-effects/clock/` / `https://assets.mixkit.co/active_storage/sfx/1053/1053.wav`, rendered as a 9.400 s mono 44.1 kHz 16-bit WAV derivative with documented edit and measured format/levels/clipping.
- **FR-003**: `percentage-motion` MUST keep the production start at 1,900 ms, end at 11,300 ms, rate 1, 260 ms fade-in, fade-out start at +9,040 ms, 300 ms cue fade and 60 ms stop slack, with body level above the documented presence floor and longest below-threshold gap ≤0.4 s; it MUST NOT overlap the pour or remain after the landing frame.
- **FR-004**: `wheelTurn`, `wheelStop`, `colourPour`, `vesselFull`, `messageWrite`, `sparkWrite` and `numberArrival` recordings, layer data, envelopes and timings MUST remain unchanged; `colour-pour` MUST play only its 2.000 s pour, followed by the separate vessel finish at 13,300 ms.
- **FR-005**: The Meteor Shower ping MUST be fixed only in `meteorBurn`: `mixkit-meteor.mp3` is the identified narrowband-ringing source; `impactMeteor` and `meteorSizzle` recordings/layers are preserved.
- **FR-006**: `meteorBurn` MUST map to a new genuine Mixkit 1326 “Fast ignition fire” derivative `public/sounds/lucky-meter-meteor-burn.wav` under the Mixkit Sound Effects Free License, sourced from `https://mixkit.co/free-sound-effects/fire/` / `https://assets.mixkit.co/active_storage/sfx/1326/1326.wav`, with documented edit and no sustained narrowband tonal ringing; Meteor layer rates/volumes remain unchanged unless measurement requires a calibrated adjustment that is documented.
- **FR-007**: The Lucky Meter set MUST remain 20 keys / 20 files with 10 core keys, 24 playable cues and the 6-entry reveal schedule; `mixkit-meteor.mp3` MUST NOT be referenced by the Lucky Meter runtime, docs-as-source-list, adaptive scopes or tests; the legacy file stays on disk.
- **FR-008**: Lightning (strike, far/near thunder, finale and full sequence) MUST be independently measured and documented; its existing recordings, delays, rates, volumes, envelopes and finale hierarchy MUST be retained unless an evidenced defect is found.
- **FR-009**: Fireworks (launch whistle, red/silver bursts, willow crackle, finale boom, ending and full 12 s tier) MUST be independently measured and documented; its existing recordings, layers, gains, spark-derived crackle schedule and finale hierarchy MUST be retained unless an evidenced defect is found.
- **FR-010**: Owner-auditionable production-map previews MUST be delivered for percentage generation, the pour, the complete reading sequence, Meteor Shower, Lightning and Fireworks, plus isolated cue previews for the identified meter burn before/after and the audited Lightning/Fireworks components where useful; previews are 48 kHz stereo 16-bit WAV rendered from the live production map.
- **FR-011**: Evidence MUST record relative levels, clipping, overlaps, cue durations and audio tails, and MUST state that waveform measurements do not prove subjective quality; owner listening approval remains required.
- **FR-012**: Existing audio tests MUST be updated without weakening coverage: `tests/visual/lucky-meter-audio-mix.spec.ts` keeps meaningful coverage for Meteor, Lightning, Fireworks and reading; unit/component/delivery/visual-helper tests reflect the new source paths and absence of water/legacy meteor burn.
- **FR-013**: Source docs (`public/sounds/lucky-meter-instrument-audio-sources.md`, `public/sounds/lucky-meter-cinematic-audio-sources.md`) MUST document provider, title, asset ID, source URL, licence and edits for every new/replacement asset and remove stale water/legacy-burn claims; Spec 320 evidence MUST be updated with supersession notes and links while preserving historical traceability.
- **FR-014**: Visuals, artwork, colours, layout, wheel appearance, animation choreography, storyboard timings, percentage values, celebration visuals, navigation, screenshot baselines and `STORYBOARD_TIMING` MUST NOT change; no new audio engine, scheduler, renderer, dependency, runtime hotlink or paid service may be added.
- **FR-015**: The production build MUST remain strictly below 495 MiB; applicable tests, Prettier, typecheck, Playwright audio-mix and `./freebuff-verify.sh --pre-submit` MUST run and exact results/limitations MUST be documented; one regular non-draft open unmerged PR MUST be handed off.
- **FR-016**: Because `.wav` assets are served with one-year `immutable` caching, the replacement percentage derivative MUST use a versioned filename (`lucky-meter-percentage-counter.wav`) and the old `lucky-meter-percentage-motion.wav` path MUST be absent, so returning visitors cannot keep playing cached water. Full-tier Meteor evidence MUST use a reproducible representative production-rule schedule including the ordinary meteors and finale overlaps; unchanged previews MUST NOT be duplicated across evidence directories (the pour preview links to Spec 320).

### Key Entities

- **Lucky Meter sound set**: 20 keys / 20 files (10 core opening cues, 10 celebration cues) declared in `app/lib/lucky-meter/audio.js`.
- **Production cue map**: 24 playable cues in `app/lib/lucky-meter/event-audio.js`, including `percentage-motion` and the four meteor cues.
- **Reading schedule**: 6 entries from `getRevealCueSchedule()` in `app/lib/lucky-meter/choreography.js`; storyboard timing is unchanged.
- **Percentage derivative**: `public/sounds/lucky-meter-percentage-counter.wav` — 9.400 s mono 44.1 kHz 16-bit PCM, Mixkit 1053 edit, shipped under a versioned filename; the retired immutable-cache path `lucky-meter-percentage-motion.wav` is removed.
- **Meteor burn derivative**: `public/sounds/lucky-meter-meteor-burn.wav` — 0.680 s mono 44.1 kHz 16-bit PCM, Mixkit 1326 edit.
- **Previews and measurements**: `specs/322-lucky-meter-audio-refinement/evidence/` WAV previews and `measurements.md`, plus updated supersession notes in `specs/320-lucky-meter-natural-audio/evidence/measurements.md`.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The shipped percentage asset is verified as the documented Mixkit 1053 derivative (9.400 s, peak 0.86, no clipping, continuous natural counter texture); the production `percentage-motion` job has onset 1.85–2.05 s, active end 10.8–11.3 s, body RMS above the documented presence floor, longest gap ≤0.4 s, silent after 11.30 s and no pour overlap.
- **SC-002**: The full reading render has zero clipped samples, peak below 0.5, active end within 19.6–20.1 s with a silent tail, and unchanged wheel/pour/vessel/writing/arrival identities and hierarchy.
- **SC-003**: The Meteor production cues reference `lucky-meter-meteor-burn.wav`, no Lucky Meter source/test/doc-as-list references `mixkit-meteor.mp3`, the whoosh/sizzle recordings and layer settings are unchanged, Meteor finale peak/RMS remain at least 1.5× the regular pass, and all Meteor jobs have zero clipped samples with the old ringing source absent.
- **SC-004**: Lightning complete sequence peak <0.9, zero clipped samples, active end ≤12 s, silent tail, finale strike RMS ≥1.15× opening strike and thunder delays/layers preserved; Fireworks full tier peak <0.96, zero clipped samples, active end ≤12 s, silent tail, finale peak ≥2.4× silver and ≥2× red, RMS ≥3× silver and ≥1.5× red, crackle fade/stop aligned with the engine schedule.
- **SC-005**: Previews cover all six owner-requested items plus isolated problematic/audited cues, are valid 48 kHz stereo 16-bit WAVs with zero clipped samples, and have documented levels, durations, tails and limitations.
- **SC-006**: Focused/full relevant Vitest, typecheck, Prettier, Playwright `tests/visual/lucky-meter-audio-mix.spec.ts`, production build (strictly <495 MiB) and pre-submit verification are executed with exact results recorded; no protected/visual-baseline/governance/timing changes occur.

## Assumptions

- The owner's written observations are authoritative; the unavailable AZ Screen Recorder video is not requested, opened or depended on.
- Mixkit Sound Effects Free License (`https://mixkit.co/license/modal/sfxFree/`, listed from `https://mixkit.co/license/`) permits use and modification inside the Lucky Meter end product without attribution; source files are not redistributed as stock and downloads stay outside Git.
- The existing Howler/Web Audio, resource-readiness, event-cue, adaptive-tier and lifecycle systems are sufficient; no runtime dependency or architecture change is needed.
- The Mixkit 1053 and 1326 recording files are genuine library recordings, not AI/synthesised/procedural audio.
- Lightning and Fireworks are retained unchanged unless the independent audit uncovers an in-scope defect; audit results are recorded before final submission.
