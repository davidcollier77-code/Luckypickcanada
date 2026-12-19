# Spec 320 — Lucky Meter natural recorded audio measurements

**Date:** 2026-12-18

> **Spec 322 supersession (2026-12-19):** This file is the historical Spec 320
> baseline and its numbers are preserved unchanged below. Spec 322 later
> replaced the water-flow percentage source (Mixkit 3126) with the slowed real
> mechanical counter Mixkit 1053 “Ticking counter” under the versioned filename
> `lucky-meter-percentage-counter.wav` (the old immutable-cache URL
> `lucky-meter-percentage-motion.wav` was removed) at `percentage-motion`
> volume **0.22** (same 1,900–11,300 ms window and cue envelope; the asset
> fade now starts at 9.12 s over 280 ms) and replaced the Meteor burn source
> `mixkit-meteor.mp3` with `lucky-meter-meteor-burn.wav` derived from Mixkit
> 1326 “Fast ignition fire” (Meteor layer rates/volumes unchanged). All other
> recordings and layers, including Lightning and Fireworks, remain unchanged.
> Spec 322 links to this directory's unchanged `preview-colour-pour.wav`
> rather than duplicating it. Current assets, cue map, previews and
> measurements are in
> `specs/322-lucky-meter-audio-refinement/evidence/measurements.md`.

**Scope:** Automated offline signal measurements of the production Lucky Meter cue map and rendered previews. No physical speakers, headphones, microphones, real handsets or subjective listening were available in this environment; see [Limitations](#limitations). The owner's video was unavailable; the audit uses the owner's written observations, repository assets, actual cue mappings and technical measurements.

## What changed

- **Sound set:** 21 keys / 22 files (11 core) became **20 keys / 20 files (10 core)**. Removed `percentageTick`, `segmentOpen` (2 files) and `dockChime`; added `messageWrite`, `sparkWrite`. `impactLightning` now points to the new `lucky-meter-lightning-strike.wav`. `public/sounds/lucky-meter-percentage-tick.wav` was deleted; legacy shared files (`crystal-ball-leaf.mp3/.wav`, `chime-sound.mp3`, `electrical_arc.mp3`, `standard_electrical_arc.mp3`, `mixkit-magical-impact.mp3`, `mixkit-magic-sparkles.mp3`, `starship-rail-gun-charge-35904.mp3`) remain on disk for their other owners.
- **Cue map:** 32 playable cues became **24**; the reading schedule became **6 entries** (`wheel-start` 1,900, `percentage-motion` 1,900, `wheel-stop` 6,300, `colour-pour` 11,300, `bowl-full` 13,300, `number-reveal` 17,700 ms). Removed `percentage-peak`, `percentage-trough`, `percentage-rise`, `percentage-settle`, `percentage-land`, `number-depart`, `segment-open`, `dock-arrive` and their timers; all visual timing, storyboard anchors and values are unchanged.
- **Replaced/re-derived assets** (all mono 44.1 kHz 16-bit PCM, rendered offline with Chromium `OfflineAudioContext`, documented with provider, title, asset ID, source URL, licence and edits in `public/sounds/lucky-meter-instrument-audio-sources.md` and `lucky-meter-cinematic-audio-sources.md`):

| Local file | Source (Mixkit Sound Effects Free License) | Edit | Bytes | Duration | Asset peak / RMS | Clipped |
| --- | --- | --- | --- | --- | --- | --- |
| `lucky-meter-percentage-motion.wav` | 3126 Water flowing ambience loop | 20.00–29.40 s, 70 Hz HP, 250 ms in, 540 ms out from 8.86 s, peak 0.86 | 829,124 | 9.400 s | 0.860 / 0.0557 | 0 |
| `lucky-meter-message-write.wav` | 2367 Writing with a pen on paper | 0.00–0.80 s, 160 Hz HP, 5 ms in, 180 ms out from 0.62 s, peak 0.70 | 70,604 | 0.800 s | 0.700 / 0.1060 | 0 |
| `lucky-meter-spark-write.wav` | 2369 Writing scribble on paper | 0.00–0.68 s, 160 Hz HP, 5 ms in, 160 ms out from 0.52 s, peak 0.70 | 60,022 | 0.680 s | 0.700 / 0.0868 | 0 |
| `lucky-meter-vessel-full.wav` | 1317 Water bubble only | 0.00–0.42 s + 40 ms silence, 100 Hz HP, 3 ms in, 180 ms out from 0.24 s, peak 0.72 | 40,616 | 0.460 s | 0.720 / 0.0877 | 0 |
| `lucky-meter-number-arrival.wav` | 930 Bell of promise only | source offset 0.55–2.75 s, 4 ms in, 420 ms out from 1.78 s, peak 0.86 | 194,086 | 2.200 s | 0.860 / 0.1736 | 0 |
| `lucky-meter-meteor-sizzle.wav` | 3023 Burning asteroide flyby | 0.95–2.15 s, 90 Hz HP, 12 ms in, 240 ms out from 0.96 s, peak 0.80 | 105,884 | 1.200 s | 0.800 / 0.1031 | 0 |
| `lucky-meter-lightning-strike.wav` | 2405 Thunder strike in storm | 0.00–1.60 s, 4 ms in, 500 ms out from 1.10 s, peak 0.86 | 141,164 | 1.600 s | 0.860 / 0.2027 | 0 |
| `lucky-meter-silver-burst.wav` | 2989 Fireworks bang in sky | 0.17–1.02 s, 55 Hz HP, 3 ms in, 110 ms out from 0.74 s, peak 0.62 | 75,014 | 0.850 s | 0.620 / 0.0512 | 0 |

- **Retained recordings:** wheel rotation (Mixkit 2642) and stop detent (Mixkit 2858), colour pour (Mixkit 1324), arrival wind/rustle (Mixkit 2427/2428), meteor whoosh and burn (`mixkit-meteor.mp3`), red firework burst, willow crackle, launch whistle, finale boom (Mixkit 2994), thunder rumble (Mixkit 1296), and the separate Welcome voice. Cue layer rates/volumes for those recordings are unchanged.
- **Cue volume/mapping changes:** `percentage-motion` volume 0.13 → **0.18** (envelope unchanged: 260 ms fade-in, fade-out from +9,040 ms over 300 ms, 60 ms stop slack to 11,300 ms); `message-write` now `messageWrite` rate 1 volume **0.12** jitter 0.03; `spark-write` now `sparkWrite` rate 1 volume **0.20** jitter 0.03. `REVEAL_CUE_SOUNDS` now has 8 keys (adds `messageWrite`, `sparkWrite`; removes `percentageTick`). Widest-scope gzip-compressed audio estimate changed from 4,313,415 B (22 files) to **4,249,008 B** (20 files).

## Method

1. `tests/visual/lucky-meter-audio-mix.spec.ts` imports the production `LUCKY_METER_SOUND_SOURCES`, `EVENT_CUE_LAYERS`/`getCueLayers()`, `getRevealCueSchedule()` and `STORYBOARD_TIMING` from the live modules. Chromium decodes the shipped files and renders each job in `OfflineAudioContext` at 48 kHz stereo with each layer's production playback rate, gain, fade-in, fade-out and stop envelope. Only thresholds are local to the spec.
2. The 13 preview WAVs were rendered from the same production modules and cue/timing helpers by a temporary Playwright-rendering script (deleted after rendering; no temporary script, source download or intermediate render is committed). Previews are 48 kHz stereo 16-bit PCM WAV with valid `RIFF`/`WAVE` headers.
3. Onset and active end use 50 ms RMS bins (3% and 2% of the envelope peak). Presence/gap analysis uses 50 ms bins over 1.90–11.30 s with the **0.003 RMS threshold** (about −50.5 dBFS). The new motion bed's quietest full-body 50 ms bins are about 0.0068 RMS (2.3× threshold) and window RMS is 0.0098–0.0110, so a bin below 0.003 flags a real dropout; the measured longest below-threshold interval in the whole reading is 0.25 s, entirely inside the intentional final fade (11.05–11.30 s).
4. `pnpm exec playwright test tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop` passed **4/4 tests** (dev server; production build re-run recorded below).

## Before/after comparison

Baseline values are from `specs/313-lucky-meter-percentage-motion-audio/evidence/measurements.md` (its previews and Spec 312 evidence are untouched).

| Item | Spec 313 baseline | Spec 320 |
| --- | --- | --- |
| Sound set / playable cues / schedule | 21 keys / 22 files / 32 cues / 12 entries | **20 keys / 20 files / 24 cues / 6 entries** |
| Percentage motion source | Granular re-synthesis of Mixkit 2936 wine-glass tick (seed `0x5eed2936`) | **Mixkit 3126 continuous water flow** |
| Motion asset peak / RMS / cue volume | 0.560 / 0.101 / 0.13 | **0.860 / 0.0557 / 0.18** |
| Motion-only peak / total RMS | 0.0728 / 0.0117 | **0.1407 / 0.0089** |
| Motion after wheel stop RMS (6.72–7.70 s) | 0.01170 | **0.00979** |
| Longest below-0.003 gap in 1.90–11.30 s | 0.25 s (final fade) | **0.25 s (final fade)** |
| Full reading peak / total RMS / clipped | 0.4124 / 0.0466 / 0 | **0.4159 / 0.0445 / 0** |
| Full reading sustained hierarchy RMS | arrival 0.09001 > wheel 0.07007 > pour 0.04434 > vessel 0.02049 | **arrival 0.08333 > wheel 0.06915 > pour 0.04492 > vessel 0.01848** |
| Percentage milestone / departure / dock accents | 5 ticks + departure tick + dock chime | **none** |
| Message / Spark writing source | `segmentOpen` leaf twinkle (rate 1.3 / 0.9) | **Mixkit 2367 pen / 2369 scribble (rate 1; vol 0.12 / 0.20)** |
| Vessel finish source | Mixkit 1317 + 2936 glass clink, 0.700 s | **Mixkit 1317 droplet only, 0.460 s** |
| Number arrival source | Mixkit 930 + 619 + 3109 layered bells, RMS 0.188 | **Mixkit 930 bell only, RMS 0.1736** |
| Meteor sizzle source | `standard_electrical_arc.mp3` derivative, 1.63 s, peak 1.0 | **Mixkit 3023 burning flyby, 1.20 s, peak 0.80** |
| Meteor enter / pass peak (RMS) | 0.4386 (0.0358) / 0.4386 (0.0404) | **0.4215 (0.0334) / 0.4215 (0.0384)** |
| Meteor finale peak / RMS / active end | 0.7991 / 0.0869 / 1.65 s | **0.7956 / 0.0853 / 1.65 s** |
| Lightning strike source | `electrical_arc.mp3` 2.18 s | **Mixkit 2405 thunder strike, 1.60 s** |
| Lightning opening peak / RMS / active end | 0.7057 / 0.0986 / 1.55 s | **0.6705 / 0.1318 / 1.60 s** |
| Lightning finale peak / RMS / active end | 0.7928 / 0.1301 / 1.85 s | **0.8252 / 0.1749 / 1.85 s** |
| Lightning sequence peak / RMS / active end / tail | 0.7928 / 0.1400 / 11.85 s / 0.00019 | **0.8632 / 0.1836 / 11.80 s / 0** |
| Silver burst source | `mixkit-magical-impact.mp3` derivative, 1.25 s, peak 0.465 | **Mixkit 2989 firework bang, 0.85 s, peak 0.62** |
| Opening silver pop peak / RMS2300 / active end | 0.2496 / 0.0173 / 1.00 s | **0.3564 / 0.0163 / 0.65 s** |
| Opening red pop peak / RMS2300 / active end | 0.3476 / 0.0565 / 1.35 s | 0.3476 / 0.0565 / 1.35 s (unchanged) |
| Finale with crackle peak / RMS2300 / tail | 0.9245 / 0.1160 / 0 | 0.9245 / 0.1160 / 0 (unchanged) |
| Full 12 s fireworks peak / RMS2300 / active end / tail | 0.9245 / 0.0682 / 11.95 s / 0 | 0.9245 / 0.0680 / 11.95 s / 0 |

## Production test measurements

### Reading (`READING_JOBS`)

| Job | Peak | RMS (2.3 s / all) | Clipped | Onset | Active end | Window notes |
| --- | --- | --- | --- | --- | --- | --- |
| `wheelTurn` | 0.3606 | 0.0732 / 0.0652 | 0 | 0 | 4.40 s | body 0.3–4.2 s RMS 0.07018; tail 0 |
| `wheelStop` | 0.3933 | 0.0173 / 0.0173 | 0 | 0 | 0.30 s | detent RMS 0.02658; tail 0 |
| `colourPour` | 0.3908 | 0.0402 / 0.0393 | 0 | 0 | 2.00 s | body RMS 0.04412; 9 × 200 ms slices 0.027–0.0637; tail 0 |
| `vesselFull` | 0.1872 | 0.0155 / 0.0155 | 0 | 0.05 s | 0.25 s | body 0.02–0.35 s RMS 0.02692; tail 0.4–1.0 s RMS 0 |
| `numberArrival` | 0.4159 | 0.0815 / 0.0766 | 0 | 0 | 2.20 s | body 0.08–2.1 s RMS 0.08475; tail 0 |
| `messageWrite` | 0.0841 | 0.0104 / 0.0104 | 0 | 0 | 0.70 s | body 0.02–0.6 s RMS 0.01482; tail 0.82–1.2 s RMS 0 |
| `sparkWrite` | 0.1395 | 0.0143 / 0.0143 | 0 | 0 | 0.55 s | body 0.02–0.5 s RMS 0.02055; tail 0.7–1.0 s RMS 0 |
| `wheelOnly` | 0.3933 | 0.0215 / 0.0524 | 0 | 1.90 s | 6.60 s | spin RMS 0.0688; detent 0.02583; before/after 0; tail 0 |
| `percentageMotionOnly` | 0.1407 | 0.0024 / 0.0089 | 0 | 1.95 s | 11.20 s | early body 0.0110; after wheel stop 0.00979; before settle 0.0098; fade-out 0.00092; after settle 0; longest below-0.003 gap 0.25 s (11.05–11.30) |
| `percentageOnly` | 0.1407 | 0.0024 / 0.0088 | 0 | 1.95 s | 11.20 s | early motion 0.01088; after wheel stop 0.00979; between rise/settle 0.01069; before settle 0.0098; after landing 0; longest gap 0.25 s |
| `cancelledAtWheel` | 0.2620 | 0.0215 / 0.0173 | 0 | 1.90 s | 2.65 s | before cancel RMS 0.06804; after fade 0; tail 0 |

### Complete reading (`readingFull`, 20.2 s, production schedule + message write at 12.1 s)

| Window | RMS | Peak |
| --- | --- | --- |
| Before wheel (0–1.85 s) | 0 | 0 |
| Wheel body (2.40–6.25 s) | 0.06915 | 0.3592 |
| Detent (6.30–6.66 s) | 0.02814 | 0.3970 |
| After wheel stop, motion continuation (6.72–7.70 s) | 0.00979 | 0.0616 |
| After wheel motion (8.20–9.90 s) | 0.01069 | 0.1407 |
| Landing + pour (11.30–11.66 s) | 0.03686 | 0.1887 |
| Pour body (11.40–13.25 s) | 0.04492 | 0.3975 |
| Message writing overlap (12.10–12.78 s) | 0.05423 | 0.3975 |
| Vessel full (13.30–14.00 s) | 0.01848 | 0.1872 |
| Post-vessel gap (14.15–14.80 s) | 0 | 0 |
| Before arrival (15.20–17.70 s) | 0 | 0 |
| Arrival body (17.70–19.90 s) | 0.08333 | 0.4159 |

- Full reading: total peak **0.4159**, total RMS **0.0445**, onset 1.90 s, active end 19.90 s, zero clipped samples, tail RMS 0, no pre-wheel leak.
- Sustained hierarchy: arrival (0.08333) > wheel (0.06915) > pour (0.04492) > vessel-full (0.01848). Motion bed (0.0098–0.0110 RMS) sits below the pour and well above the 0.003 presence floor; wheel and motion overlap without clipping.
- No accent tick, departure ping or dock chime exists; post-vessel and pre-arrival gaps are exactly silent.

### Meteor Shower (`METEOR_JOBS`)

| Job | Peak | RMS (2.3 s) | Clipped | Onset | Active end |
| --- | --- | --- | --- | --- | --- |
| `meteorEnter` | 0.4215 | 0.0334 | 0 | 0 | 0.85 s |
| `meteorImpact` | 0.3484 | 0.0189 | 0 | 0 | 0.50 s |
| `meteorPass` | 0.4215 | 0.0384 | 0 | 0 | 1.25 s |
| `meteorFinale` | 0.7956 | 0.0853 | 0 | 0 | 1.65 s |

Finale is 1.89× the regular pass in peak and 2.22× in RMS. No meteor cue references `impactLightning` or `thunderRumble`.

### Lightning (`LIGHTNING_JOBS`)

| Job | Peak | RMS (2.3 s) | Clipped | Onset | Active end |
| --- | --- | --- | --- | --- | --- |
| `lightning` | 0.6705 | 0.1318 | 0 | 0 | 1.60 s |
| `lightningFinale` | 0.8252 | 0.1749 | 0 | 0 | 1.85 s |
| `thunderNear` | 0.2481 | 0.0507 | 0 | 0.05 s | 2.75 s |
| `thunderFar` | 0.1717 | 0.0335 | 0 | 0.10 s | 2.55 s |
| `thunderFinale` | 0.3054 | 0.0534 | 0 | 0.05 s | 1.85 s |
| `lightningSequence` | 0.8632 | 0.1836 | 0 | 0.20 s | 11.80 s |

Finale RMS is 1.33× the opening strike; thunder is always softer than its strike, delayed 260/320/980 ms by depth (far/near/finale) and bounded by its own fade. Sequence tail after 11.95 s is 0. Thunder layers/delays and the Mixkit 1296 rumble are unchanged.

### Fireworks (`FIREWORKS_JOBS`)

| Job | Peak | RMS (2.3 s) | Clipped | Onset | Active end | Tail RMS |
| --- | --- | --- | --- | --- | --- | --- |
| `openingRed` | 0.3476 | 0.0565 | 0 | 0 | 1.35 s | — |
| `openingSilver` | 0.3564 | 0.0163 | 0 | 0 | 0.65 s | — |
| `fireworksOpening` | 0.4442 | 0.0680 | 0 | 0.05 s | 5.60 s | — |
| `finaleBoomOnly` | 0.7769 | 0.0790 | 0 | 0.55 s | 2.50 s | — |
| `finaleWithCrackle` | 0.9245 | 0.1160 | 0 | 0 | 5.00 s | 0 |
| `fireworksFull` | 0.9245 | 0.0680 | 0 | 0.05 s | 11.95 s | 0 |

The finale with crackle peaks 2.59× the silver pop and 2.66× the red pop, and its 2.3 s RMS is 7.12× the silver pop and 2.05× the red pop (finale ≥ 2.4× silver peak and ≥2× red peak; RMS ≥ 1.5× red and ≥3× silver); the complete 12 s tier peaks 2.08× its opening portion, has zero clipped samples, ends active by 11.95 s and is silent from the 12.05 s tail. The willow-crackle fade/stop markers are still derived by `getFinaleCrackleSchedule()` from the engine's actual last visible spark and stage end.

## Adaptive tiers and lifecycle coverage

- Unit tests assert: **20 keys / 20 files**, **10 core keys**, constrained entry scope **12 keys** (`CORE` + `finaleBoom` + `fireworkBurst`), balanced/high capable scope **20 keys**, route/creative preparation **10 keys / 10 files**. `percentageMotion`, `messageWrite` and `sparkWrite` are in every entry scope, so constrained/Save-Data/slow/intent, balanced and high devices share the same production reading mix; no separate tier tuning, scheduler or preloader was added.
- Focused Vitest run: **9 files / 116 tests passed** (`instrument-audio`, `event-audio`, `number-transfer`, `event-audio-playback`, `audio-delivery`, `entry-audio`, `welcome-voice`, `arrival-breeze`, `graphics-creative-workbench`). Coverage includes asset integrity and source docs, 24-cue map, removed cues absent, 6-entry schedule and anchors, motion continuity past wheel stop, writing cues, natural lightning source, fake-timer playback order, cancellation/replacement, hidden-tab suppression, rollover, unmount with delayed callbacks, unloaded/failed/throwing audio, reduced motion and all three adaptive tiers. Full-suite, typecheck, build-size and pre-submit results are recorded in the feature `tasks.md` and PR description after execution.
- Runtime lifecycle: `REVEAL_CUE_SOUNDS` (8 keys: `wheelTurn`, `wheelStop`, `percentageMotion`, `messageWrite`, `sparkWrite`, `colourPour`, `vesselFull`, `numberArrival`) is used by the existing `stopReadingAudio` fade/stop path on cancel, replacement, rollover, hidden tab and unmount; envelope timers are still cancelled through `readingEnvelopeTimersRef`. `SUSTAINED_EVENT_SOUNDS` and all celebration lifecycle handling are unchanged.

## Owner-reviewable previews

All 13 files are in `specs/320-lucky-meter-natural-audio/evidence/`, rendered from the production cue map at 48 kHz stereo 16-bit PCM, zero clipped samples, valid `RIFF`/`WAVE` headers. Total committed preview size: **15,802,172 B (13 files, ~15.07 MiB)**.

| File | Duration | Bytes | Peak (L/R max) | RMS | Onset | Active end | Tail start → RMS | Contents |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `preview-arrival.wav` | 5.90 s | 1,132,844 | 0.3572 | 0.0416 | 0.15 s | 2.75 s | 3.0 s → 0 | `arrival-breeze` (wind + two leaf accents) at production layers/timing |
| `preview-percentage-motion.wav` | 11.80 s | 2,265,644 | 0.1407 | 0.0089 | 1.95 s | 11.20 s | 11.35 s → 0 | `percentage-motion` only at production 1.9 s start, 0.18 volume, 9.4 s envelope |
| `preview-reading-sequence.wav` | 20.20 s | 3,878,444 | 0.4159 | 0.0445 | 1.90 s | 19.90 s | 19.96 s → 0 | Complete production reading: 6-cue schedule + `message-write` at 12.1 s |
| `preview-message-write.wav` | 1.20 s | 230,444 | 0.0841 | 0.0104 | 0 | 0.70 s | 0.82 s → 0 | `message-write` standalone |
| `preview-spark-write.wav` | 1.00 s | 192,044 | 0.1395 | 0.0143 | 0 | 0.55 s | 0.70 s → 0 | `spark-write` standalone |
| `preview-wheel-turn.wav` | 4.60 s | 883,244 | 0.3606 | 0.0652 | 0 | 4.40 s | 4.42 s → 0 | `wheel-start` standalone |
| `preview-wheel-stop.wav` | 0.80 s | 153,644 | 0.3933 | 0.0173 | 0 | 0.30 s | 0.38 s → 0 | `wheel-stop` standalone |
| `preview-colour-pour.wav` | 2.40 s | 460,844 | 0.3908 | 0.0393 | 0 | 2.00 s | 2.05 s → 0 | `colour-pour` standalone |
| `preview-vessel-full.wav` | 1.00 s | 192,044 | 0.1872 | 0.0155 | 0.05 s | 0.25 s | 0.40 s → 0 | `bowl-full` standalone droplet |
| `preview-number-arrival.wav` | 2.60 s | 499,244 | 0.4159 | 0.0766 | 0 | 2.20 s | 2.25 s → 0 | `number-reveal` standalone single bell |
| `preview-meteor.wav` | 6.50 s | 1,248,044 | 0.7956 | 0.0556 | 0.05 s | 4.85 s | 5.60 s → 0 | Meteor pass (enter 0 s, impact 0.75 s) + finale pass (finale 3.2 s, finale impact 4.0 s) |
| `preview-lightning.wav` | 12.10 s | 2,323,244 | 0.8632 | 0.1671 | 0.20 s | 11.80 s | 11.95 s → 0 | Six strikes with depth-delayed thunder + finale strike/thunder at production timing |
| `preview-fireworks.wav` | 12.20 s | 2,342,444 | 0.9245 | 0.0808 | 0.05 s | 11.95 s | 12.05 s → 0 | Complete 12 s production tier: opening rockets/bursts, finale rocket, boom and spark-bounded crackle |

Collection assessment: the 13 previews are new, each maps to a distinct owner audition need in the specification (arrival, reading, motion, individual changed/instrument cues, Spark writing, and all three complete celebration tiers); none duplicates or supersedes Spec 312/313 evidence, which is left untouched. No temporary render script or source download is committed. Existing audio-mix test captures remain temporary Playwright artifacts outside Git.

## Limitations

- **Automated measurements only.** No physical speakers, headphones or microphones were available. No one listened to these files; subjective quality, perceived naturalness, loudness on real hardware, and whether the mix feels crisp and balanced remain for the owner's listening review. Signal measurements do not prove subjective sound quality.
- The owner's video was not available; findings rely on the owner's written observations, repository assets, actual cue mappings and technical measurements.
- No real-handset thermal, CPU, audio-device or background/foreground playback test was performed. Adaptive-tier and lifecycle coverage comes from unit/component plan tests and the shared production mix, not device instrumentation.
- Offline renders model the production cue map, gains, rates, envelopes and shipped files in Chromium's offline audio engine. They do not model Howler/Web Audio live scheduling jitter, device DSP, Bluetooth latency/lossy codecs or speaker frequency response. The 44.1 kHz assets are resampled by Chromium to 48 kHz in these renders, matching the existing audio-mix evidence path.
- Local Node is v24.22.1 while `package.json` declares Node 26.x; this environment limitation is recorded truthfully as in earlier specs.
