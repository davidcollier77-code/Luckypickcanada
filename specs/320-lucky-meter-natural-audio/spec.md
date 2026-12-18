# Feature Specification: Lucky Meter natural recorded sound refinement

**Feature Branch**: `freebuff/6d78ace00b6644be8b78ae04`

**Created**: 2026-12-18

**Status**: Implemented and locally verified (2026-12-18) — PR #2209 open to `main`

**Reviewer repairs (post-PR review, 2026-12-18):** Removed the stale `playEventCue` dependency from `markSparkComplete` in `DailyResonance.tsx`; derived Workbench scene cues from `EVENT_CUE_LAYERS` and derived `WORKBENCH_HTML5_CUES` from every catalogue scene cue so `reactive-crystal` can play `wheelTurn` through the HTML5 preview path; split the writing playback test into message and Spark phase cases that assert `spark-write` playback and hidden-tab cleanup while Spark writing is active; corrected the contradictory fireworks peak ratios in `evidence/measurements.md`. File scope and paths are unchanged.

**Input**: Owner direction (2026-12-18): refine the complete Lucky Meter audio experience (arrival, reading sequence and all three celebration tiers — Meteor Shower, Lightning and Fireworks) so it sounds crisp, natural, polished and professionally produced, using genuine recordings from properly licensed libraries. The owner noticed extra chimes and electronic-sounding beeps that feel out of place; investigate their actual sounds and triggers, remove or replace only what is unnecessary, artificial, duplicated or poorly timed, and keep sounds with a legitimate purpose. No AI-generated, synthesised, procedural, artificial electronic or computer-game-style audio. Modest editing of real recordings is fine. Verify and document provider, title, asset ID, source URL, licence and edits for every new or replacement recording. Keep percentage motion continuous after the wheel stops. Preserve all three celebration identities, wheel/percentage distinction, Welcome voice, visuals, storyboard timing and the existing audio architecture. Extend tests, render owner-auditionable previews from the production cue map with measurements, keep the production build below 495 MiB, follow the Spec Kit process and open a regular non-draft PR against `main`.

## Context and audit findings

The starting `main` (`ee89a16`) Lucky Meter sound set has **21 keys / 22 files**: 11 opening keys (`wheelTurn`, `wheelStop`, `percentageTick`, `percentageMotion`, `segmentOpen` with MP3+WAV fallback, `colourPour`, `vesselFull`, `numberArrival`, `dockChime`, `arrivalWind`, `arrivalRustle`) and 10 celebration keys. `event-audio.js` contains 32 playable cues. The owner's written observations are used as the defect report; the owner's video is not available and no claim is made about it.

Static and live cue-map inspection found the following actual sources and triggers:

- **`segmentOpen` (`/sounds/crystal-ball-leaf.mp3` / `.wav`)**: a 2.038 s Pixabay "Twinkle/Sparkle" recording with a delayed 212 ms onset and a high zero-crossing rate (3,511). It sounds like a synthetic sparkle/chime, not a quill or pen. It is mapped to `segment-open` (which Lucky Meter never emits), `message-write` (volume 0.2, rate 1.3) and `spark-write` (volume 0.26, rate 0.9). It is a direct culprit for the chime-like accents.
- **`dockChime` (`/sounds/chime-sound.mp3`)**: a 1.2 s pitched chime used only by `dock-arrive` (volume 0.24 when the dock appears after the Spark). Its source peak is only 0.051 (−26 dBFS), so it is mostly a quiet lingering pitched chime rather than a useful arrival cue. The dock is already announced visually and the Spark/dock stage is otherwise complete without it.
- **`percentageTick` (`lucky-meter-percentage-tick.wav`, Mixkit 2936 "Wine glass clink")**: one 0.36 s glass tick reused for five milestone accents at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms (rates 1.06/0.86/0.98/0.91/0.78, volumes 0.25/0.19/0.22/0.17/0.26), for `number-depart` at 14,800 ms (rate 1.34, volume 0.16), and as a layer in `vesselFull` and the old motion bed. On the percentage display it repeats as pitched chimes/beeps over the motion bed, and the departure tick is another pitched ping whose visual beat (the number lifting on the transfer beam) does not need a chime.
- **`percentageMotion` (`lucky-meter-percentage-motion.wav`)**: a 9.4 s mono derivative built with deterministic granular overlap-add processing of the wine-glass tick (seed `0x5eed2936`, two banks of overlapping grains with filters). Although derived from a real recording, the granular re-synthesis can sound artificial; the owner prefers a natural recording. The continuous motion window (1,900–11,300 ms, full 9,400 ms generation window) is legitimate and must stay continuous, including after the wheel stops at 6,300 ms.
- **`vesselFull` (`lucky-meter-vessel-full.wav`)**: Mixkit 1317 "Water bubble" layered with the 2936 wine-glass clink. The added glass ping makes the vessel finish read as another chime; the natural droplet alone is the legitimate sound.
- **`numberArrival` (`lucky-meter-number-arrival.wav`)**: a 2.2 s mix of three bell recordings — Mixkit 930 "Bell of promise", Mixkit 619 "Cinematic church bell hit" (low-passed 520 Hz) and Mixkit 3109 "Relaxing bell chime" (crystal sheen). The layered crystal chime and low body are muddy/chime-heavy; a single warm real bell (930) is the clean arrival identity.
- **`meteorSizzle` (`lucky-meter-meteor-sizzle.wav`)**: derived from `/sounds/standard_electrical_arc.mp3` (0.22–1.85 s, peak 1.000). It gives the meteor pass an electrical arc crackle that overlaps the lightning tier's vocabulary. The meteor pass must be a natural burning rush/sizzle.
- **`impactLightning` (`/sounds/electrical_arc.mp3`)**: an electrical arc recording, with a 2.18 s duration and immediate onset, used for `lightning` and `lightning-finale`; the existing source document even names a different arc file. Lightning should be a sharp recorded thunder strike with the existing delayed, natural Mixkit 1296 thunder rumble retained. `standard_electrical_arc.mp3` remains for other owners.
- **`fireworkBurstAlt` (`lucky-meter-silver-burst.wav`)**: derived from `/sounds/mixkit-magical-impact.mp3` (0.80–2.05 s), a 4.549 s "magical impact" with a 617 ms onset and high zero-crossing rate (11,801) — a spell-like shimmer, not a natural firework burst. The silver pop should be a genuine firework recording distinct from the retained red pop (Mixkit/freesound fireworks) and the finale boom (Mixkit 2994).
- **Retained legitimate recordings**: wheel rotation (Mixkit 2642 "Noise of spinning rattle") and stop detent (Mixkit 2858 "Gear metallic lock sound"), colour pour (Mixkit 1324 "Pouring water to glass"), arrival wind (Mixkit 2427 "Breeze through the trees") and rustle (Mixkit 2428 "Dry leaves sound"), meteor whoosh, meteor burn thump, red burst, willow crackle, firework launch whistle, finale boom (Mixkit 2994 "Clear firework explosions") and thunder rumble (Mixkit 1296 "Thunder deep rumble"). No global volume raise is wanted.
- **Legacy files with other owners**: `crystal-ball-leaf.mp3`/`.wav`, `chime-sound.mp3`, `electrical_arc.mp3`, `standard_electrical_arc.mp3`, `mixkit-magical-impact.mp3`, and `app/lib/audio.js`/`app/lucky-card-reveal.js` uses remain untouched in the repository; only the Lucky Meter set stops referencing them.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — No artificial chimes or beeps in the reading, message or dock moments (Priority: P1)

A visitor hears natural, physically motivated cues throughout the arrival and reading: mechanical wheel rotation and stop, continuous flowing-water percentage motion for the full 9,400 ms generation window, real pen/paper writing for the tier message and Spark, a real liquid pour, a natural water droplet when the vessel fills, and a single warm recorded bell when the lucky number arrives. There is no synthetic twinkle, no repeated wine-glass tick/beep at percentage milestones, no departure ping and no dock chime.

**Why this priority**: The owner's primary complaint is extra chimes/electronic beeps that make the experience feel artificial.

**Independent Test**: Inspect `audio.js`/`event-audio.js` and render the production reading, message-write and spark-write layers in `tests/visual/lucky-meter-audio-mix.spec.ts`; assert removed keys/cues are absent, new recordings are decoded and measured, percentage motion remains continuous 1,900–11,300 ms and stops cleanly before the pour, and the complete reading stays balanced without clipping.

**Acceptance Scenarios**:

1. **Given** the reading starts, **When** 1,900 ms arrives, **Then** `wheel-start` and `percentage-motion` start from the existing reading timer; motion is sourced from a genuine continuous flowing-water recording and is audible through the whole 1,900–11,300 ms window, including after the wheel stops at 6,300 ms, fading to silence by 11,300 ms.
2. **Given** the percentage display passes its old milestone times (4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms), **When** the cue map is inspected or rendered, **Then** no `percentage-*` accent tick exists; the motion bed alone carries the changing percentage.
3. **Given** the tier message and Spark write, **When** `message-write` (at 12,100 ms, after the 800 ms message delay) and `spark-write` play, **Then** they use two distinct real pen/paper recordings with clean starts and natural fades, not `crystal-ball-leaf`.
4. **Given** the vessel fills and the number arrives, **When** `bowl-full` and `number-reveal` play, **Then** vessel-full uses only the real Mixkit 1317 water droplet and number arrival uses only the real Mixkit 930 warm bell, both naturally faded and unclipped.
5. **Given** the dock appears after the Spark, **When** the dock timer fires, **Then** no `dock-arrive`/`dockChime` chime plays; the dock still becomes ready on the same visual timing.

### User Story 2 — Percentage motion is natural, continuous and distinct from the wheel (Priority: P1)

A visitor hears the wheel turning and stopping as a separate mechanical layer, while the percentage generation continues with a natural liquid flow bed after the wheel stops. Both layers are audible in the complete reading mix without clipping or muddying the pour or arrival.

**Why this priority**: The percentage motion bed is specifically called out by the owner and must not be lost or replaced by silence/chimes.

**Independent Test**: Measure the production `percentage-motion` layer alone and in the full reading with `OfflineAudioContext`; assert pre-start silence, continuous RMS above a documented threshold across the movement window, a bounded final fade, silence after 11,300 ms, wheel-only silence after 6,300 ms plus detent, and no overlap at 11,300 ms with the pour.

**Acceptance Scenarios**:

1. **Given** the production cue map, **When** `percentage-motion` plays, **Then** the asset is a 9.400 s mono 44.1 kHz 16-bit derivative of a real continuous water recording, with a 250 ms fade-in, a natural interior fade-out from 8.86 s and a 300 ms cue fade from 10,940 ms, stopped by the existing 60 ms slack at 11,300 ms.
2. **Given** the wheel stops at 6,300 ms, **When** the percentage display keeps moving to 11,300 ms, **Then** the motion bed continues above the documented presence floor with no gap longer than 400 ms in 50 ms RMS bins at the chosen threshold.
3. **Given** the full reading, **When** the pour starts at 11,300 ms, **Then** motion has faded out and does not bleed into the pour, vessel, transfer or arrival stages.

### User Story 3 — All three celebration tiers keep distinct natural identities (Priority: P1)

A visitor hears three clearly distinct celebration tiers built from real recordings:

- **Meteor Shower**: natural recorded whoosh/rush, a natural burning flyby/sizzle recording (no electrical arc), a short burn-out thump and a heavier finale pass.
- **Lightning**: a sharp natural recorded thunder strike (no electrical arc or sci-fi tone) with the existing appropriately delayed natural thunder rumble; near/far/finale delays and bounded fades stay intact.
- **Fireworks**: distinct launch whistle, real red pop, real silver pop from a different firework recording (no magical spell shimmer), controlled spark-timed crackle and a noticeably stronger layered finale boom that stays below clipping and ends in silence.

**Why this priority**: The task covers all three tiers, not only the tier in the owner's video.

**Independent Test**: Keep and extend the Meteor, Lightning and Fireworks measurement jobs in `tests/visual/lucky-meter-audio-mix.spec.ts`; assert source identity, onset, peaks, RMS, clipping, active ends, finale strength ratios, tail silence and thunder delays; render complete preview WAVs for each tier.

**Acceptance Scenarios**:

1. **Given** a meteor enters, **When** `meteor-enter` and `meteor-finale` play, **Then** the sizzle layer uses the documented Mixkit 3023 "Burning asteroide flyby" derivative and no meteor cue references `impactLightning` or `thunderRumble`; the finale remains at least 1.5× the regular pass in peak and RMS.
2. **Given** a lightning strike, **When** `lightning` and `lightning-finale` play, **Then** the strike uses the documented Mixkit 2405 "Thunder strike in storm" derivative with immediate onset, opening peak between 0.6 and 0.8, finale peak below 0.85 and finale RMS at least 1.15× opening RMS; thunder remains a separate delayed, fade-bounded Mixkit 1296 layer with a longer delay and lower level than the strike.
3. **Given** a firework launch and burst, **When** `firework-launch`, `firework-burst`, `firework-burst-silver`, `firework-willow` and `finale-boom` play, **Then** the silver burst uses the documented Mixkit 2989 "Fireworks bang in sky" derivative, opening pops are crisp and short, the silver opening is quieter than the red opening, the finale with crackle is at least 2× the red peak and 1.5× the red RMS but below clipping, and the crackle tail is silent after the engine's stop marker.
4. **Given** the complete 12 s fireworks tier, **When** measured, **Then** it has zero clipped samples, ends active before 12 s, has silent tail after the stop and its peak exceeds the opening portion by at least 1.8×.

### User Story 4 — Lifecycle, failure handling and adaptive tiers stay intact (Priority: P2)

All existing playback lifecycles (prepare, Start, hidden-tab suppression, rollover, cancellation/replacement, unmount cleanup, reduced motion, failed/unloaded/throwing cues) and adaptive scopes (constrained, balanced, high; Save-Data/slow/intent) continue to work with the new natural recordings. No competing audio system, scheduler, registry or preloader is introduced.

**Why this priority**: The refinement must not regress the production audio architecture or device coverage.

**Independent Test**: Update and run the existing Vitest suites for instrument assets, cue map/schedule, fake-timer playback/lifecycle, delivery, entry scopes and workbench; assert lifecycle cleanup includes the new message/spark writing keys, removed chime keys are absent, and all three adaptive tiers prepare the complete reading mix.

**Acceptance Scenarios**:

1. **Given** any reading, **When** cancelled, rolled over, hidden, unmounted or replaced, **Then** wheel, motion, writing, pour, vessel and arrival instances are faded/stopped through existing cleanup and stale timers cannot replay removed or new cues.
2. **Given** unloaded, failed or throwing cues, **When** their scheduled moment arrives, **Then** they are skipped/caught without blocking visuals or later cues.
3. **Given** constrained/Save-Data/slow, balanced or high plans, **When** entry audio scope resolves, **Then** every core key (10) including the new natural motion/writing cues is prepared; constrained = 10 core + `finaleBoom` + `fireworkBurst` = 12; capable = 20; route opening = 10 keys / 10 files.
4. **Given** reduced motion, **When** Start is pressed, **Then** the calm presentation still runs with no reading or writing audio.

### User Story 5 — Owner-auditionable previews and honest evidence (Priority: P2)

The owner can listen to previews rendered from the actual production cue map for individual changed cues, the complete reading, writing cues, arrival and all three celebration tiers, with measurements that include peak, RMS, clipping, timing, duration and tail silence, plus an explicit statement that measurements do not prove subjective quality.

**Why this priority**: Sound quality is ultimately a listening judgment; automated measurements cannot replace auditioning.

**Independent Test**: Render preview WAVs from the production modules and cue map in Chromium `OfflineAudioContext` (48 kHz stereo 16-bit), store them under `specs/320-lucky-meter-natural-audio/evidence/`, verify headers/formats/durations/peaks/clipping/tails, and record measurements and limitations.

**Acceptance Scenarios**:

1. **Given** the production cue map, **When** previews are rendered, **Then** evidence includes complete Meteor, Lightning and Fireworks sequences, arrival, the complete 20.2 s reading sequence (including message writing at 12.1 s), percentage motion alone, the changed individual cues and Spark writing, all from production layers/timings.
2. **Given** `evidence/measurements.md`, **When** reviewed, **Then** it lists source/derivative provenance, removed/retained/changed sounds, preview formats/bytes/peaks/RMS/clipping/durations/tails, production windows, celebration measures, adaptive tier and lifecycle coverage, before/after differences, and the limitation that no physical speakers, microphones, real-handset test or subjective listening was available in this environment.
3. **Given** the owner wants to audition the result, **When** opening the preview WAVs, **Then** every preview is locally bundled, valid PCM WAV and traceable to the production cue map and documented licensed source recordings.

### Edge Cases

- Hidden tab, midnight rollover, replacement, unmount or reduced motion during wheel, motion, writing, pour, vessel or arrival: live instances fade/stop and no removed chime or stale cue replays.
- Missing or failed new asset (motion, writing, vessel droplet, bell, meteor sizzle, lightning strike, silver burst): the cue is skipped or caught; the visual sequence and other layers continue.
- Percentage motion asset fade + cue envelope + 60 ms stop slack must align exactly at 11,300 ms with the pour frame and leave no motion in the pour/arrival stages.
- Lightning sequence: six strikes plus finale with overlapping strike fade tails must stay below 0.9 peak, unclipped, and silent by the 12 s tail check.
- Fireworks crackle stop marker: tail after the marker must be silent; finale peak must stay below 0.96 and clipped = 0.
- Existing shared legacy files must remain on disk for other owners even though Lucky Meter no longer references them.
- Workbench cue defaults/allowlists must reference surviving keys (`sparkWrite`, `wheelTurn`) instead of removed `segmentOpen`/`dockChime`.
- Production build with `.next` + `public` must stay strictly below 495 MiB after asset replacement/removal.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Lucky Meter sound set MUST become **20 keys / 20 files**: 10 core keys (`wheelTurn`, `wheelStop`, `percentageMotion`, `messageWrite`, `sparkWrite`, `colourPour`, `vesselFull`, `numberArrival`, `arrivalWind`, `arrivalRustle`) and the 10 existing celebration keys. `percentageTick`, `segmentOpen`, `dockChime` and the two `crystal-ball-leaf` fallback files MUST leave the set. Legacy shared files MUST remain on disk for their other owners.
- **FR-002**: Every new or replacement recording MUST be a genuine professionally recorded sound-effect library asset with verified provider, title, asset ID, source URL, commercial-use licence and editing documented in `public/sounds/` source docs. No AI-generated, synthesised, procedural, artificial electronic tone, computer-game beep or paid/hotlinked asset may be introduced. All shipped files MUST be bundled locally under `public/sounds/`.
- **FR-003**: `lucky-meter-percentage-motion.wav` MUST be replaced with a 9.400 s mono 44.1 kHz 16-bit PCM derivative of Mixkit 3126 "Water flowing ambience loop" (excerpt 20.00–29.40 s, 70 Hz high-pass, 250 ms fade-in, 540 ms fade-out from 8.86 s, peak-normalised). The `percentage-motion` cue MUST retain the production timing (start 1,900 ms, 260 ms fade-in, fade-out from +9,040 ms over 300 ms, existing 60 ms stop slack to 11,300 ms) with an authored volume that keeps motion clearly present above a documented threshold without competing with the wheel/pour.
- **FR-004**: Remove `percentage-peak`, `percentage-trough`, `percentage-rise`, `percentage-settle`, `percentage-land`, `number-depart`, `segment-open` and `dock-arrive` from `EVENT_CUE_LAYERS`; remove the five-tick/milestone schedule (`getPercentageCueSchedule`, `PERCENTAGE_CUE_TIMES` use) from `choreography.js` and the corresponding timer calls from `DailyResonance.tsx`, while preserving storyboard anchors and all visual timing. `getRevealCueSchedule()` MUST list the surviving storyboard reading cues (`wheel-start`, `percentage-motion`, `wheel-stop`, `colour-pour`, `bowl-full`, `number-reveal`).
- **FR-005**: Add `lucky-meter-message-write.wav` from Mixkit 2367 "Writing with a pen on paper" (0.00–0.80 s, 160 Hz high-pass, fades, peak-normalised) and `lucky-meter-spark-write.wav` from Mixkit 2369 "Writing scribble on paper" (0.00–0.68 s, 160 Hz high-pass, fades, peak-normalised); map `message-write` and `spark-write` to `messageWrite` and `sparkWrite` with clean authored rates/volumes and no chime source. Keep the existing component trigger times (message-write starts after `messageDelayMs` = 800 ms on the 11,300 ms lock frame; spark-write still starts with Spark writing after the celebration).
- **FR-006**: Re-derive `lucky-meter-vessel-full.wav` from Mixkit 1317 "Water bubble" alone (0.00–0.42 s + short silent tail, fades, peak-normalised) and `lucky-meter-number-arrival.wav` from Mixkit 930 "Bell of promise" alone (2.2 s from source offset 0.55 s, fades, peak-normalised), removing the wine-glass clink, church bell and crystal chime layers.
- **FR-007**: Replace `lucky-meter-meteor-sizzle.wav` with a derivative of Mixkit 3023 "Burning asteroide flyby" (0.95–2.15 s, 90 Hz high-pass, fades, peak-normalised); keep the existing meteor whoosh/burn layers and topology, with no lightning/thunder references in any meteor cue.
- **FR-008**: Replace the lightning strike source with a new `lucky-meter-lightning-strike.wav` derived from Mixkit 2405 "Thunder strike in storm" (0.00–1.60 s, fades, peak-normalised); update `impactLightning` to it while keeping `lightning` and `lightning-finale` layer rates/volumes and the existing Mixkit 1296 `thunderRumble` cue map, depth-based delays and bounded fades. `electrical_arc.mp3` and `standard_electrical_arc.mp3` MUST remain for their other owners.
- **FR-009**: Replace `lucky-meter-silver-burst.wav` with a derivative of Mixkit 2989 "Fireworks bang in sky" (single isolated bang around 0.17–1.02 s, high-pass, fades, peak-normalised); preserve red burst, launch whistle, willow crackle, finale boom and finale layering/timing; keep the finale audibly stronger than every opening pop and keep all tails within the visible/lifecycle end.
- **FR-010**: Preserve the existing audio implementation and cue architecture (`audio.js` sources/scopes/Howler, `event-audio.js` cue layers, existing storyboard-derived schedule, `DailyResonance.tsx` scheduler/player/cleanup). Extend `REVEAL_CUE_SOUNDS` to include the new reading writing keys where cleanup applies, but introduce no competing audio system, scheduler, registry or preloader. Preserve interruption, cancellation, hidden-tab, rollover, unmount, reduced-motion, unloaded/failure handling, and adaptive preparation scopes; update counts to 20 keys / 20 files, 10 core, constrained 12, capable 20, route 10.
- **FR-011**: Keep visuals, Milky Way background, leaves, meter, seasonal palettes, values, event choreography, animation timing, navigation, opening greeting and Welcome voice unchanged. Do not change `storyboard.js` timings or screenshot baselines.
- **FR-012**: Update workbench defaults/allowlists/tests that referenced removed `segmentOpen`/`dockChime` keys to surviving cues; update visual audio helper lists/patterns and complete-entry event file lists to the new sources and counts; update all unit/component tests for the 20-key set, 24 cues, 6-entry schedule, new asset bytes/durations/peaks/docs and new natural sources. Do not weaken celebration assertions.
- **FR-013**: Extend `tests/visual/lucky-meter-audio-mix.spec.ts` to measure the changed reading/writing/celebration sources from the production map: percentage motion continuity/levels/settle, wheel/stop, message/spark writing, pour, vessel droplet, single-bell arrival, Meteor sizzle/finale, natural thunder strike with delayed thunder, red/silver pops/finale/crackle/complete tier, with peaks, RMS, clipping, onset/active end, tails and window assertions. Add standalone writing job(s) and removed-cue assertions.
- **FR-014**: Render preview WAVs from the actual production cue map into `specs/320-lucky-meter-natural-audio/evidence/` (48 kHz stereo 16-bit): complete Meteor, Lightning and Fireworks tiers, arrival, complete reading sequence including message writing, percentage motion alone, changed individual cues and Spark writing. Record measurements (peak, RMS, clipping, timing, duration, tail silence), before/after source and cue map changes, licences, adaptive/lifecycle coverage and limitations in `evidence/measurements.md`. Intermediate files stay outside the repository.
- **FR-015**: Complete Spec Kit specify/plan/tasks/implement artifacts, update `.specify/feature.json` and durable Memory Bank facts, run Prettier on changed supported files, focused/full relevant Vitest, `tsc --noEmit`, Playwright audio-mix measurements, production build below 495 MiB (519,045,120 B limit), and `./freebuff-verify.sh --pre-submit`; commit, push and open one regular non-draft, open, unmerged PR against `main` with complete declarations and truthful verification.

### Key Entities

- **Natural percentage motion**: `percentageMotion` key at `/sounds/lucky-meter-percentage-motion.wav` (Mixkit 3126 water flow derivative), cue `percentage-motion` at 1,900–11,300 ms.
- **Writing cues**: `messageWrite` / `message-write` and `sparkWrite` / `spark-write` using Mixkit 2367 and 2369 pen/paper derivatives.
- **Vessel finish and arrival**: `vesselFull` from Mixkit 1317 only; `numberArrival` from Mixkit 930 only.
- **Removed chime cues**: `percentageTick` (five milestone cues), `number-depart`, `segmentOpen`/`segment-open`, `dockChime`/`dock-arrive`.
- **Natural celebration derivatives**: `lucky-meter-meteor-sizzle.wav` (Mixkit 3023), `lucky-meter-lightning-strike.wav` (Mixkit 2405), `lucky-meter-silver-burst.wav` (Mixkit 2989).
- **Production cue map**: 24 playable cues, 6-entry reading schedule, 20 sound keys / 20 files.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: `LUCKY_METER_SOUND_KEYS` has 20 keys, `LUCKY_METER_CORE_SOUND_KEYS` 10, `LUCKY_METER_AUDIO_FILES` 20 files, `EVENT_CUE_NAMES` 24 cues, `REVEAL_CUE_SOUNDS` includes the 8 reveal/reading keys, and no removed chime key/cue remains; all new/replacement asset files exist as mono 44.1 kHz 16-bit WAVs with documented bytes/durations/peaks/RMS/clipping and source/licence/edits.
- **SC-002**: Production `percentage-motion` alone and in the full reading is continuous across 1,900–11,300 ms (no below-threshold gap >400 ms in 50 ms bins at the documented presence threshold), continues after wheel-stop at 6,300 ms, is silent before 1,900 ms and after the 11,300 ms hand-off, keeps the full reading below 0.5 peak with zero clipped samples, and preserves arrival > wheel > pour > vessel sustained hierarchy.
- **SC-003**: All Meteor, Lightning and Fireworks production-map measurements pass their existing/extended meaningful bounds: no clipping in any job; Meteor finale ≥1.5× regular pass peak/RMS; Lightning opening peak 0.6–0.8, finale <0.85 and RMS ≥1.15× opening, thunder delayed/softer, sequence below 0.9 peak and silent by 12 s; Fireworks silver <0.4 peak and quieter than red, finale with crackle <0.96 peak and ≥2× opening red peak / ≥1.5× red RMS, crackle and full-tier tails silent, full-tier peak ≥1.8× opening; no removed or synthetic source is referenced by any Lucky Meter cue.
- **SC-004**: Message-write and spark-write standalone renders use the real pen/paper derivatives with bounded peaks/durations, natural fades, silent tails and zero clipping; vessel droplet and single-bell arrival meet their levels and long tails within bounds.
- **SC-005**: Focused (and full) Vitest suites, `tsc --noEmit`, Prettier checks, Playwright `lucky-meter-audio-mix.spec.ts` desktop, production build strictly below 495 MiB and `./freebuff-verify.sh --pre-submit` pass; preview WAVs and `evidence/measurements.md` are committed with valid formats and measurements; PR is open, regular, non-draft and unmerged.
- **SC-006**: Any cue changes remain within the existing audio architecture and all visual timing/values remain untouched; the welcome voice and opening greeting are untouched.

## Assumptions and limitations

- The headless Linux environment has no physical speakers, headphones or microphones; signal measurements and preview WAVs are evidence only and cannot prove subjective sound quality. The owner must audition the finished previews.
- The owner's video is unavailable; all findings use the owner's written observations, repository assets, actual cue mappings and technical measurements.
- Mixkit items are used under the existing Mixkit Sound Effects Free License (commercial use, modification, integration into an end product, no attribution; no standalone redistribution as stock/tool/template/source). Licences and source URLs are verified from live listing/licence pages and documented; source downloads stay outside the repository.
- Local Node is v24.22.1 while `package.json` declares 26.x; this environment limitation is recorded truthfully as in earlier specs.
- Adaptive-tier coverage is from existing unit/component plan tests and the shared production mix, not real-handset thermal/device instrumentation; PR-triggered GitHub Actions checks run after PR creation.
