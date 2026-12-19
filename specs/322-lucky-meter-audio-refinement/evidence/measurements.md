# Spec 322 — Lucky Meter audio refinement measurements

**Date:** 2026-12-19

**Scope:** Automated offline signal measurements and owner-auditionable production-map previews for the refined Lucky Meter audio. No physical speakers, headphones, microphones or real handsets were available; see [Limitations](#limitations). The owner's AZ Screen Recorder video was unavailable and not used; this work relies on the owner's written observations, the actual shipped assets, the live production cue map and technical measurements. **Signal measurements do not establish subjective sound quality**; the owner must audition the previews to approve the actual sound.

## What changed

- **Percentage identity replaced (no water bed):** `public/sounds/lucky-meter-percentage-motion.wav` is now a 9.400 s mono 44.1 kHz 16-bit derivative of Mixkit **1053 “Ticking counter”** — a genuine recorded mechanical counter, not water, a beep, a notification, a repetitive ping or a milestone tick. `percentage-motion` keeps its 1,900–11,300 ms window, rate 1, 260 ms fade-in, +9,040 ms fade-out start, 300 ms cue fade and 60 ms stop slack; its cue volume is calibrated from 0.18 to **0.22** so the sparse ticks stay above the presence floor while remaining well below the wheel, pour and arrival.
- **Meteor ping removed at its source:** the production Meteor layers were inspected independently. `lucky-meter-meteor-whoosh.wav` and `lucky-meter-meteor-sizzle.wav` are unchanged. The ringing was isolated to legacy `mixkit-meteor.mp3` (`meteorBurn`); it is no longer referenced by the Lucky Meter and stays on disk for traceability. `meteorBurn` now points to the new genuine Mixkit **1326 “Fast ignition fire”** derivative `public/sounds/lucky-meter-meteor-burn.wav`. Every Meteor layer rate and volume stays unchanged (impact 1.70/0.50; finale impact 0.95/0.68).
- **Lightning and Fireworks retained unchanged:** independent complete-tier audits found no asset or mix defect requiring an in-scope change. All recordings, layers, delays, gains, rates, envelopes, crackle lifecycle markers and timings are preserved.
- **Set contract:** 20 keys / 20 files, 10 core keys, 24 playable cues, 8 reveal cleanup keys, 6-entry reveal schedule. `mixkit-meteor.mp3` remains on disk but leaves the Lucky Meter source list. Widest-scope gzip audio estimate in `app/lib/graphics/experiences.js` is recomputed for the current 20 files with `zlib.gzipSync`: **3,927,277 B** (the new counter derivative compresses better than the old water loop; the added burn WAV is slightly larger uncompressed but still compresses to ~42 kB).
- **Documentation:** provider, title, asset ID, source URL, licence, edits and format are recorded in `public/sounds/lucky-meter-instrument-audio-sources.md` and `public/sounds/lucky-meter-cinematic-audio-sources.md`. Spec 320 evidence retains its historical measurements with a clear supersession note pointing here.

### New/re-derived shipped assets

| Local file                          | Provider / title / asset ID                     | Source URL                                                                                                                                                                        | Licence                                                                        | Edit                                                                                                                                                                                                                                                                                   | Format / duration / bytes                        | Peak / RMS / clipped | SHA-256 (first 16) |
| ----------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------- | ------------------ |
| `lucky-meter-percentage-motion.wav` | Mixkit (Envato), “Ticking counter”, **1053**    | Listing `https://mixkit.co/free-sound-effects/clock/`; original `https://assets.mixkit.co/active_storage/sfx/1053/1053.wav` (6.528 s stereo 44.1 kHz 16-bit PCM WAV, 1,150,504 B) | Mixkit Sound Effects Free License — `https://mixkit.co/license/modal/sfxFree/` | Source offset 0.02 s, playback rate 0.62; 120 Hz high-pass, 5,000 Hz low-pass; 250 ms fade-in; 280 ms asset fade-out from 9.12 s; peak-normalised to 0.86. Rendered offline with Chromium `OfflineAudioContext` (44.1 kHz, downmix mono, biquads, linear fades, local PCM WAV writer). | Mono 44.1 kHz 16-bit PCM WAV, 9.400 s, 829,124 B | 0.860 / 0.0288 / 0   | `29ec5de83154e098` |
| `lucky-meter-meteor-burn.wav`       | Mixkit (Envato), “Fast ignition fire”, **1326** | Listing `https://mixkit.co/free-sound-effects/fire/`; original `https://assets.mixkit.co/active_storage/sfx/1326/1326.wav` (1.089 s stereo 44.1 kHz 24-bit PCM WAV, 191,912 B)    | Mixkit Sound Effects Free License — `https://mixkit.co/license/modal/sfxFree/` | 0.00–0.68 s; 60 Hz high-pass; 4 ms fade-in; 220 ms fade-out from 0.46 s; peak-normalised to 0.72. Same offline Chromium render path.                                                                                                                                                   | Mono 44.1 kHz 16-bit PCM WAV, 0.680 s, 60,020 B  | 0.720 / 0.1254 / 0   | `e57435bf4c73f51f` |

Unchanged Meteor assets (verified byte-identical): `lucky-meter-meteor-whoosh.wav` (SHA-256 `414bd722491ee6bd`, 1.200 s, 105,884 B) and `lucky-meter-meteor-sizzle.wav` (`d2e6cbb2e2857480`, 1.200 s, 105,884 B).

## Method

1. `tests/visual/lucky-meter-audio-mix.spec.ts` imports the live `LUCKY_METER_SOUND_SOURCES`, `EVENT_CUE_LAYERS` / `getCueLayers()`, `getRevealCueSchedule()`, `STORYBOARD_TIMING`, `getFinaleCrackleSchedule()`, `getThunderCue()` and `getThunderDelayMs()`. Chromium decodes the shipped local files and renders each job in `OfflineAudioContext` at 48 kHz stereo with production rates, gains, fade-ins, fade-outs and stop envelopes. Only thresholds are local to the spec.
2. A temporary local renderer (not committed; no runtime code added) built **35 production jobs** from those same live modules and the live 20-key source map in `audio.js`, then rendered them to 48 kHz stereo 16-bit PCM WAV. Peak, RMS (first 2.3 s and whole job), clipped samples, 50 ms onset (3% of envelope peak), active end (2% of envelope peak), tail silence and 50 ms gap probes were measured from the written files.
3. The gap probe uses 50 ms RMS bins over the full percentage window 1.90–11.30 s with the **0.003 RMS threshold** (about −50.5 dBFS). The new counter's production body windows sit around 0.0061–0.0069 RMS (2× threshold), while its recorded ticks leave natural inter-tick spaces; the longest below-threshold run anywhere in 1.90–11.30 s is **0.25 s**, inside the existing 0.40 s limit.
4. Twenty previews were copied from these renders into this directory, all 48 kHz stereo 16-bit PCM WAV with valid `RIFF`/`WAVE` headers and zero clipped samples.
5. The Playwright production-map suite passed **4/4 desktop tests** (full Meteor, Lightning, Fireworks and Reading mix jobs) with the new assets and volume: 4/4 in 43.4 s against the dev server and 4/4 in 8.7 s against the clean production build.

## Audit findings

### 1. Percentage display — natural slowed counter replaces water

- The old cue (Spec 320) was a 9.400 s Mixkit 3126 water-flow loop at volume 0.18. The new cue is the Mixkit 1053 “Ticking counter” recording slowed to rate 0.62, with 120 Hz high-pass and 5,000 Hz low-pass to soften handling rumble and click edge. It plays as a regular series of brief mechanical ticks with natural short spaces, not a continuous noise/water bed and not electronic beeps or milestone chimes.
- **Asset verification:** 9.400 s, mono 44.1 kHz 16-bit PCM, 829,124 B, peak 0.860, RMS 0.0288, zero clipped; starts and ends at silence; clean fades. Asset-level active-body windows: early body 0.02761 RMS, after-wheel-stop region 0.02945 RMS, before settle 0.02763 RMS; final 0.3 s 0.0166 RMS (fade), last 20 ms 0.00028 RMS.
- **Production cue only (`percentageMotionOnly`, 11.8 s):** peak **0.1893** (< 0.22), RMS all **0.0056**, zero clipped, onset 1.95 s, active end 11.25 s, tail 11.25–11.80 s = 0. Pre-start silence. Window RMS at volume 0.22: early body **0.00607**, after wheel stop **0.00648**, before settle **0.00608**, fade-out 11.05–11.28 s **0.00176**, after settle 0. Longest below-0.003 gap **0.25 s**. No water recording remains in the source set.
- **Percentage-only lifecycle (`percentageOnly`, 12 s):** identical peak 0.1893, RMS all 0.0056, zero clipped, onset 1.95 s, active end 11.25 s, longest gap 0.25 s, after-landing silence. The cue ends on the 11.300 s landing frame; no percentage sound is present after the pour begins.
- **Cue envelope unchanged:** `fadeInMs 260`, `fadeOutAtMs 9040`, `fadeOutMs 300`, 60 ms stop slack → 11,300 ms. Only volume changed 0.18 → 0.22 and the recorded asset.
- **Wheel and pour unchanged:** `wheelTurn` 4.60 s job peak 0.3606, RMS 0.0732/0.0652, active end 4.40 s, tail 0; `wheelStop` peak 0.3933, active end 0.30 s; combined `wheelOnly` peak 0.3933, active end 6.60 s, tail 0. `colourPour` peak 0.3908, RMS 0.0402/0.0393, active 0.10–1.95 s body 0.04412, 9× 200 ms pour slices 0.0270–0.0637, active end 2.00 s, tail 2.05–2.40 s = 0. `vesselFull` remains the separate 0.26 volume droplet at 13.300 s (active end 0.25 s, tail 0).
- **Complete reading (`readingFull`, 20.2 s):** peak **0.4159**, RMS all **0.0442** (Spec 320: 0.4159 / 0.0445), zero clipped, onset 1.90 s, active end 19.90 s, tail 19.95–20.20 s = 0, longest below-0.003 gap in 1.90–11.30 s = 0.25 s. Window levels:

| Window                                               | RMS     |
| ---------------------------------------------------- | ------- |
| Before wheel (0–1.85 s)                              | 0       |
| Wheel body (2.40–6.25 s)                             | 0.06868 |
| Detent (6.30–6.66 s)                                 | 0.02676 |
| After wheel stop, counter continuation (6.72–7.70 s) | 0.00648 |
| After-wheel counter (8.20–9.90 s)                    | 0.00691 |
| Landing + pour (11.30–11.66 s)                       | 0.03686 |
| Pour body (11.40–13.25 s)                            | 0.04492 |
| Message writing overlap (12.10–12.78 s)              | 0.05423 |
| Vessel full (13.30–14.00 s)                          | 0.01848 |
| Post-vessel gap (14.15–14.80 s)                      | 0       |
| Before arrival (15.20–17.70 s)                       | 0       |
| Arrival body (17.70–19.90 s)                         | 0.08332 |

- **Relative level order:** arrival (0.08332) > wheel body (0.06868) > pour body (0.04492) > vessel full (0.01848) > counter windows (0.0061–0.0069) > presence floor (0.003). Writing stays at its own quiet 0.0104 level. All levels are unchanged except the percentage source/volume.

### 2. Meteor Shower — ringing isolated to legacy `meteorBurn`, whoosh/sizzle preserved

- **Layer audit:** production layers are `meteor-enter` (`impactMeteor` whoosh + `meteorSizzle`), `meteor-impact` (`meteorBurn` + short whoosh), `meteor-finale` (slower whoosh + sizzle), `meteor-finale-impact` (`meteorBurn` + slowed whoosh).
- **Source identification:** decoded legacy `mixkit-meteor.mp3` is 1.255 s, 128 kbps, almost entirely active in its first ~0.2 s, with narrowband resonant ringing. In 50 ms/80 ms Hann-windowed spectral frames (8192 points, 44.1 kHz), the active frame near 0.05 s shows peaks at **~877.5 Hz (≈721× local spectral prominence)** and **~1,222 Hz (≈160× local prominence)**; the 0.10 s frame still shows ~877.5 Hz at ≈644×. At production Meteor rates 1.70 / 0.95 these resonances shift to roughly 1.49/2.08 kHz (impact) and 0.83/1.16 kHz (finale), matching the artificial ping-like quality. The legacy file is 1.255 s with only ~0.15 s audible body at impact rate — a short resonant click.
- **Whoosh and sizzle are clean:** `lucky-meter-meteor-whoosh.wav` maximum local spectral prominence is ~37.8× (no frame above 100×); `lucky-meter-meteor-sizzle.wav` maximum is ~26.1× (no frame above 100×). Both files are byte-identical to Spec 320 and remain mapped/played unchanged.
- **Replacement burn:** Mixkit 1326 “Fast ignition fire”, trimmed to 0.680 s at mono 44.1 kHz 16-bit, 60 Hz high-pass, 4 ms in, 220 ms out from 0.46 s, peak 0.72. Maximum local spectral prominence is ~19.8× with no narrowband ring sustained; immediate onset (first 120 ms RMS 0.1934) and clean tail (final 20 ms 0). Asset duration 0.680 s, 60,020 B, peak 0.720, RMS 0.1254, zero clipped.
- **Isolated burn at production impact layer (rate 1.70, volume 0.50):** before preview peak 0.3483, RMS all 0.0227, active end 0.15 s, tail 0.20 s → ~0; after preview peak 0.3598, RMS all 0.0362, active end 0.30 s, tail 0.35 s → 0. The new burn is ~0.16× longer at impact rate and slightly fuller without adding clipping. The legacy MP3 is absent from all production sources; the new WAV is present.
- **Meteor production measurements:** `meteorEnter` peak 0.4215 / RMS 2.3 s 0.0334 / active end 0.85 s; `meteorImpact` peak 0.3604 / RMS 0.0278 / active end 0.50 s; `meteorPass` peak 0.4215 / RMS 0.0435 / active end 1.25 s; `meteorFinale` peak **0.7955** / RMS 2.3 s **0.0927** / active end 1.65 s; `meteorFullTier` preview peak 0.7955 / RMS all 0.0609 / active end 4.85 s / tail 5.30–6.50 s = 0 (1e-5 rounding). Finale vs regular pass: peak **1.89×**, RMS **2.13×** (Spec 320: 1.89× / 2.22×). Zero clipped in every job; no cue references `impactLightning` or `thunderRumble`.

### 3. Lightning — independent complete-sequence audit (unchanged)

- **Recordings/layers:** `impactLightning` = Mixkit 2405 “Thunder strike in storm” derivative (1.600 s), opening strike rate 1 volume 0.78, finale strike rate 0.86 volume 0.96. Delayed rumble = Mixkit 1296 “Thunder deep rumble” (8.000 s): far rate 0.90 volume 0.18 with 120 ms in / 1700 ms + 900 ms out; near rate 1.06 volume 0.26 with 80 ms in / 1900 ms + 900 ms out; finale rate 0.84 volume 0.32 with 60 ms in / 1200 ms + 700 ms out. `getThunderCue` selects far below depth 1.1 and near at/above 1.1; `getThunderDelayMs` gives 917 ms at depth 0.5, 636 ms at depth 0.95, 260 ms at depth 1.45, and 320 ms for the finale.
- **Measured complete sequence (12.1 s):** peak **0.8631**, RMS 2.3 s **0.1835** / RMS all **0.1671**, zero clipped, onset 0.20 s, active end **11.80 s**, tail 12.00–12.10 s = 0. Six strikes at 0.22, 1.42, 2.62, 3.82, 5.02, 6.22 s with depths 0.5/0.95/1.45/0.5/0.95/1.45 and their depth-delayed rumbles, then finale strike at 9.70 s and finale rumble at 10.02 s. Finale strike peak 0.8631 in sequence, opening strike 0.6705.
- **Isolated checks:** opening `lightning` peak 0.6705, RMS 2.3 s 0.1318, active end 1.60 s, tail 0; `lightningFinale` peak **0.8252**, RMS 2.3 s **0.1749**, active end 1.85 s, tail 0; thunder near peak 0.2481 / RMS all 0.0433 / active end 2.75 s; thunder far peak 0.1717 / RMS all 0.0285 / active end 2.55 s; finale thunder peak 0.3054 / RMS all 0.0513 / active end 1.85 s. Near > far, finale > near; delays and bounds place strikes and rumbles cleanly without clipping.
- **Decision:** no defect found; all Lightning assets, layers, delays, gains and finale character are retained unchanged.

### 4. Fireworks — independent complete-tier audit (unchanged)

- **Recordings/layers:** opening launch whistle (`mixkit-firework-whistle.mp3`, volume 0.40, rate 1); red burst (`lucky-meter-firework-burst.wav`, rate 1.08 volume 0.55); silver burst (`lucky-meter-silver-burst.wav`, Mixkit 2989, rate 1.22 volume 0.58); finale launch (`fireworkLaunch` rate 0.76 volume 0.72); finale boom (`finaleBoom` Mixkit 2994 rate 1 volume 0.82 + slowed red body rate 0.72 volume 0.26); willow crackle (`willowCrackle`, trimmed Mixkit crackle, rate 1 volume 0.48) with its fade/stop set by `getFinaleCrackleSchedule()` from the final visible spark.
- **Measured complete tier (12.2 s):** peak **0.9245**, RMS 2.3 s **0.0680** / RMS all **0.0808**, zero clipped, onset 0.05 s, active end **11.95 s**, tail 12.05–12.20 s = 0. Seven opening payloads at 0.60 + n×0.72 s (launch whistles 0.56 s before each), alternating red/silver; finale whistle at 5.88 s, finale boom at 6.40 s, willow crackle at 6.54 s, crackle fade from 11.30 s over 700 ms to its 12.00 s spark-derived stop. The last opening red burst overlaps the finale launch naturally (ending ~6.26 s); all layers remain below clipping.
- **Isolated checks:** opening red peak 0.3476 / RMS 2.3 s 0.0565 / RMS all 0.0495 / active end 1.35 s / tail 0; silver peak 0.3564 / RMS 2.3 s 0.0163 / RMS all 0.0143 / active end 0.65 s / tail 0; opening launch whistle peak 0.3600 / RMS 0.0162 / active end 0.55 s / tail 0; opening sequence peak 0.4442 / RMS 2.3 s 0.0680 / RMS all 0.0731 / active end 6.25 s / tail 0; finale boom only peak 0.7769 / RMS 2.3 s 0.0790 / RMS all 0.0512 / active end 2.50 s (relative 5.5 s preview, boom at 0.52 s); finale with crackle peak **0.9245** / RMS 2.3 s **0.1160** / RMS all 0.0890 / active end 5.00 s / tail 5.15–5.60 s = 0; isolated willow peak 0.4765 / RMS 2.3 s 0.0951 / RMS all 0.0776 / active end 4.35 s with its fade from 3.74 s to the 4.44 s stop / tail 4.50–4.64 s = 0.
- **Finale hierarchy:** finale peak **2.66×** opening red and **2.59×** opening silver; finale RMS 2.3 s **2.05×** red and **7.12×** silver; finale RMS all **1.80×** red and **6.22×** silver. The finale remains distinct and stronger; crackle finishes in alignment with the visible spark stop at 12.00 s.
- **Decision:** no defect found; all Fireworks assets, layers, gains, schedule and timings are retained unchanged.

## Production job measurements

All values are measured from rendered 48 kHz stereo 16-bit WAV jobs (35 jobs; zero clipped in every row). `RMS (2.3 s / all)` is the first-2.3 s RMS and whole-job RMS; onset and active end use 50 ms bins at 3% and 2% of envelope peak; tail is the final silent window after the active body.

| Job                      | Render length | Peak   | RMS (2.3 s / all) | Clipped | Onset  | Active end | Tail start → RMS |
| ------------------------ | ------------- | ------ | ----------------- | ------- | ------ | ---------- | ---------------- |
| `wheelTurn`              | 4.60 s        | 0.3606 | 0.0732 / 0.0652   | 0       | 0.0 s  | 4.40 s     | 4.45 s → 0.0     |
| `wheelStop`              | 0.80 s        | 0.3933 | 0.0173 / 0.0173   | 0       | 0.0 s  | 0.30 s     | 0.35 s → 0.0     |
| `colourPour`             | 2.40 s        | 0.3908 | 0.0402 / 0.0393   | 0       | 0.0 s  | 2.00 s     | 2.05 s → 0.0     |
| `vesselFull`             | 1.00 s        | 0.1872 | 0.0155 / 0.0155   | 0       | 0.05 s | 0.25 s     | 0.30 s → 2e-05   |
| `numberArrival`          | 2.60 s        | 0.4159 | 0.0815 / 0.0766   | 0       | 0.0 s  | 2.20 s     | 2.25 s → 0.0     |
| `messageWrite`           | 1.20 s        | 0.0841 | 0.0104 / 0.0104   | 0       | 0.0 s  | 0.70 s     | 0.75 s → 0.0     |
| `sparkWrite`             | 1.00 s        | 0.1395 | 0.0143 / 0.0143   | 0       | 0.0 s  | 0.55 s     | 0.60 s → 0.0     |
| `wheelOnly`              | 7.20 s        | 0.3933 | 0.0215 / 0.0524   | 0       | 1.90 s | 6.60 s     | 6.65 s → 0.0     |
| `percentageMotionOnly`   | 11.80 s       | 0.1893 | 0.0022 / 0.0056   | 0       | 1.95 s | 11.25 s    | 11.25 s → 0.0    |
| `percentageOnly`         | 12.00 s       | 0.1893 | 0.0022 / 0.0056   | 0       | 1.95 s | 11.25 s    | 11.25 s → 0.0    |
| `readingFull`            | 20.20 s       | 0.4159 | 0.0216 / 0.0442   | 0       | 1.90 s | 19.90 s    | 19.95 s → 0.0    |
| `meteorEnter`            | 2.50 s        | 0.4215 | 0.0334 / 0.0321   | 0       | 0.0 s  | 0.85 s     | 1.00 s → 0.0     |
| `meteorImpact`           | 2.50 s        | 0.3604 | 0.0278 / 0.0267   | 0       | 0.0 s  | 0.50 s     | 0.75 s → 0.0     |
| `meteorPass`             | 3.00 s        | 0.4215 | 0.0435 / 0.0381   | 0       | 0.0 s  | 1.25 s     | 1.50 s → 0.0     |
| `meteorFinale`           | 3.00 s        | 0.7955 | 0.0927 / 0.0811   | 0       | 0.0 s  | 1.65 s     | 2.10 s → 1e-05   |
| `meteorFullTier`         | 6.50 s        | 0.7955 | 0.0435 / 0.0609   | 0       | 0.05 s | 4.85 s     | 5.30 s → 1e-05   |
| `meteorEnterWhoosh`      | 1.60 s        | 0.4252 | 0.0384 / 0.0384   | 0       | 0.0 s  | 0.85 s     | 1.00 s → 0.0     |
| `meteorEnterSizzle`      | 1.60 s        | 0.1279 | 0.0123 / 0.0123   | 0       | 0.20 s | 0.90 s     | 0.95 s → 0.0     |
| `meteorBurnBefore`       | 1.20 s        | 0.3483 | 0.0227 / 0.0227   | 0       | 0.0 s  | 0.15 s     | 0.20 s → 2e-05   |
| `meteorBurnAfter`        | 1.20 s        | 0.3598 | 0.0362 / 0.0362   | 0       | 0.0 s  | 0.30 s     | 0.35 s → 0.0     |
| `lightning`              | 2.50 s        | 0.6705 | 0.1318 / 0.1265   | 0       | 0.0 s  | 1.60 s     | 1.65 s → 0.0     |
| `lightningFinale`        | 2.50 s        | 0.8252 | 0.1749 / 0.1678   | 0       | 0.0 s  | 1.85 s     | 1.95 s → 0.0     |
| `thunderNear`            | 3.20 s        | 0.2481 | 0.0507 / 0.0433   | 0       | 0.05 s | 2.75 s     | 2.85 s → 0.0     |
| `thunderFar`             | 3.20 s        | 0.1717 | 0.0335 / 0.0285   | 0       | 0.10 s | 2.55 s     | 2.65 s → 0.0     |
| `thunderFinale`          | 2.50 s        | 0.3054 | 0.0534 / 0.0513   | 0       | 0.05 s | 1.85 s     | 1.95 s → 0.0     |
| `lightningSequence`      | 12.10 s       | 0.8631 | 0.1835 / 0.1671   | 0       | 0.20 s | 11.80 s    | 12.00 s → 0.0    |
| `lightningFinaleSection` | 3.20 s        | 0.8631 | 0.1816 / 0.1540   | 0       | 0.0 s  | 2.10 s     | 2.30 s → 0.0     |
| `openingRed`             | 3.00 s        | 0.3476 | 0.0565 / 0.0495   | 0       | 0.0 s  | 1.35 s     | 1.40 s → 0.0     |
| `openingSilver`          | 3.00 s        | 0.3564 | 0.0163 / 0.0143   | 0       | 0.0 s  | 0.65 s     | 0.75 s → 0.0     |
| `fireworkLaunchOnly`     | 1.60 s        | 0.3600 | 0.0162 / 0.0162   | 0       | 0.0 s  | 0.55 s     | 0.65 s → 0.0     |
| `fireworksOpening`       | 6.40 s        | 0.4442 | 0.0680 / 0.0731   | 0       | 0.05 s | 6.25 s     | 6.35 s → 0.0     |
| `finaleBoomOnly`         | 5.50 s        | 0.7769 | 0.0790 / 0.0512   | 0       | 0.55 s | 2.50 s     | 2.60 s → 0.0     |
| `finaleWithCrackle`      | 5.60 s        | 0.9245 | 0.1160 / 0.0890   | 0       | 0.0 s  | 5.00 s     | 5.15 s → 0.0     |
| `willowIsolated`         | 4.64 s        | 0.4765 | 0.0951 / 0.0776   | 0       | 0.0 s  | 4.35 s     | 4.50 s → 0.0     |
| `fireworksFull`          | 12.20 s       | 0.9245 | 0.0680 / 0.0808   | 0       | 0.05 s | 11.95 s    | 12.05 s → 0.0    |

## Overlap and timing summary

- **Reading:** wheel starts at 1.900 s (ends 6.300 s); the percentage counter starts at 1.900 s and ends at 11.300 s, so it overlaps the wheel for its full 4.400 s and continues for 5.000 s after the wheel stop. The pour starts on the 11.300 s landing frame (2.000 s pour to 13.300 s) with **no percentage overlap**; the percentage has stopped and its rendered tail is silent. The vessel droplet begins at 13.300 s and its sound ends at 13.55 s (0.46 s asset with tail silence). Message writing starts at 12.100 s and lasts 0.800 s, so it intentionally overlaps the pour for 0.800 s (measured combined window RMS 0.05423, zero clipping). Arrival bell starts at 17.700 s and ends 19.900 s. Post-vessel and pre-arrival gaps are digitally silent.
- **Meteor:** pass enter at 0 s, impact at 0.75 s (overlaps the enter whoosh's short tail inside the 0.85 s enter active body); finale pass at 3.20 s, finale impact at 4.00 s (overlaps the finale sizzle tail). Pass and finale layers stay below clipping; full tier active end 4.85 s, tail silent after 5.30 s.
- **Lightning:** six strikes at 0.22, 1.42, 2.62, 3.82, 5.02 and 6.22 s with depth-depending thunder delays 917/636/260 ms (depth 0.5 far, 0.95 far, 1.45 near, repeated). Finale strike at 9.70 s with finale thunder at 10.02 s. Sequence active end 11.80 s; tail 12.00–12.10 s zero.
- **Fireworks:** seven opening launches every 0.72 s from 0.05 s with bursts at 0.60 + n×0.72 s (last burst at 4.92 s; the last red tail runs to ~6.26 s). Finale launch at 5.88 s, boom at 6.40 s, willow crackle at 6.54 s; crackle fade begins 11.30 s and stops at 12.00 s (last visible spark end), full active end 11.95 s; tail 12.05–12.20 s zero.

## Owner-reviewable previews

All 20 files are in `specs/322-lucky-meter-audio-refinement/evidence/`, rendered 48 kHz stereo 16-bit PCM, zero clipped samples, valid `RIFF`/`WAVE` headers. Total committed preview size: **20,571,764 B (20 files, ~19.62 MiB)**. These are production-map previews for owner audition; none is a subjective quality claim.

| File                                 | Duration | Bytes     | Peak   | RMS all | Onset  | Active end | Tail start → RMS | Contents                                                                                                                                       |
| ------------------------------------ | -------- | --------- | ------ | ------- | ------ | ---------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `preview-percentage-generation.wav`  | 11.80 s  | 2,265,644 | 0.1893 | 0.0056  | 1.95 s | 11.25 s    | 11.25 s → 0.0    | `percentage-motion` only at production 1.900 s start, volume 0.22, 9.4 s asset with existing 260/9040/300 ms cue envelope and 60 ms stop slack |
| `preview-colour-pour.wav`            | 2.40 s   | 460,844   | 0.3908 | 0.0393  | 0.0 s  | 2.00 s     | 2.05 s → 0.0     | `colour-pour` standalone 2.000 s pour                                                                                                          |
| `preview-reading-sequence.wav`       | 20.20 s  | 3,878,444 | 0.4159 | 0.0442  | 1.90 s | 19.90 s    | 19.95 s → 0.0    | Complete production reading: wheel/counter at 1.9 s, wheel stop 6.3 s, pour 11.3 s, message write 12.1 s, vessel 13.3 s, bell arrival 17.7 s   |
| `preview-meteor-shower.wav`          | 6.50 s   | 1,248,044 | 0.7955 | 0.0609  | 0.05 s | 4.85 s     | 5.30 s → 1e-05   | Complete Meteor Shower tier: enter 0 s, impact 0.75 s, finale 3.20 s, finale impact 4.00 s with new burn                                       |
| `preview-meteor-whoosh.wav`          | 1.60 s   | 307,244   | 0.4252 | 0.0384  | 0.0 s  | 0.85 s     | 1.00 s → 0.0     | Isolated Meteor enter whoosh layer (`impactMeteor` rate 1.22, volume 0.50)                                                                     |
| `preview-meteor-sizzle.wav`          | 1.60 s   | 307,244   | 0.1279 | 0.0123  | 0.20 s | 0.90 s     | 0.95 s → 0.0     | Isolated Meteor enter sizzle layer (`meteorSizzle` rate 1.35, volume 0.16)                                                                     |
| `preview-meteor-burn-before.wav`     | 1.20 s   | 230,444   | 0.3483 | 0.0227  | 0.0 s  | 0.15 s     | 0.20 s → 2e-05   | Legacy `mixkit-meteor.mp3` at production impact layer (rate 1.70, volume 0.50) — before                                                        |
| `preview-meteor-burn-after.wav`      | 1.20 s   | 230,444   | 0.3598 | 0.0362  | 0.0 s  | 0.30 s     | 0.35 s → 0.0     | New `lucky-meter-meteor-burn.wav` (Mixkit 1326) at the same impact layer — after                                                               |
| `preview-lightning.wav`              | 12.10 s  | 2,323,244 | 0.8631 | 0.1671  | 0.20 s | 11.80 s    | 12.00 s → 0.0    | Complete Lightning tier: six depth-delayed strikes/rumbles + finale strike/thunder at production timing                                        |
| `preview-lightning-strike.wav`       | 2.50 s   | 480,044   | 0.6705 | 0.1265  | 0.0 s  | 1.60 s     | 1.65 s → 0.0     | Isolated opening thunder strike (Mixkit 2405 derivative, rate 1, volume 0.78)                                                                  |
| `preview-lightning-thunder-near.wav` | 3.20 s   | 614,444   | 0.2481 | 0.0433  | 0.05 s | 2.75 s     | 2.85 s → 0.0     | Isolated near thunder rumble layer (rate 1.06, volume 0.26, 80 ms in, 1900+900 ms out)                                                         |
| `preview-lightning-thunder-far.wav`  | 3.20 s   | 614,444   | 0.1717 | 0.0285  | 0.10 s | 2.55 s     | 2.65 s → 0.0     | Isolated far thunder rumble layer (rate 0.90, volume 0.18, 120 ms in, 1700+900 ms out)                                                         |
| `preview-lightning-finale.wav`       | 3.20 s   | 614,444   | 0.8631 | 0.1540  | 0.0 s  | 2.10 s     | 2.30 s → 0.0     | Finale strike at 0 s (rate 0.86, volume 0.96) + finale thunder at 320 ms (rate 0.84, volume 0.32)                                              |
| `preview-fireworks.wav`              | 12.20 s  | 2,342,444 | 0.9245 | 0.0808  | 0.05 s | 11.95 s    | 12.05 s → 0.0    | Complete Fireworks tier: seven rockets/bursts, finale rocket at 5.88 s, boom 6.40 s, spark-bounded crackle to 12.00 s                          |
| `preview-fireworks-opening.wav`      | 6.40 s   | 1,228,844 | 0.4442 | 0.0731  | 0.05 s | 6.25 s     | 6.35 s → 0.0     | Opening only: seven alternating launch whistles and red/silver bursts (last red shell rings out fully)                                         |
| `preview-fireworks-finale.wav`       | 5.60 s   | 1,075,244 | 0.9245 | 0.0890  | 0.0 s  | 5.00 s     | 5.15 s → 0.0     | Finale relative timeline: finale rocket 0 s, layered boom 0.52 s, willow 0.66 s, crackle fade 3.74 s → stop 4.44 s                             |
| `preview-firework-launch.wav`        | 1.60 s   | 307,244   | 0.3600 | 0.0162  | 0.0 s  | 0.55 s     | 0.65 s → 0.0     | Isolated opening launch whistle (rate 1, volume 0.40)                                                                                          |
| `preview-firework-red.wav`           | 3.00 s   | 576,044   | 0.3476 | 0.0495  | 0.0 s  | 1.35 s     | 1.40 s → 0.0     | Isolated red burst (rate 1.08, volume 0.55)                                                                                                    |
| `preview-firework-silver.wav`        | 3.00 s   | 576,044   | 0.3564 | 0.0143  | 0.0 s  | 0.65 s     | 0.75 s → 0.0     | Isolated silver burst (rate 1.22, volume 0.58)                                                                                                 |
| `preview-firework-willow.wav`        | 4.64 s   | 890,928   | 0.4765 | 0.0776  | 0.0 s  | 4.35 s     | 4.50 s → 0.0     | Isolated willow crackle (rate 1, volume 0.48) with its production 700 ms fade from 3.74 s and stop at 4.44 s                                   |

Collection assessment: the 20 previews are new and map to every owner audition need: percentage generation, pour, complete reading, Meteor Shower and isolated layers/before-after burn, complete Lightning and isolated strike/thunder/finale, and complete Fireworks plus opening/finale and isolated launch/red/silver/willow. Spec 320's 13 previews are preserved unchanged as historical baseline; no temporary render script, source download or intermediate render is committed. Existing audio-mix test artifacts stay outside Git.

## Verification

- **Prettier:** `--write` and `--check` PASS on all 20 changed supported JS/JSX/TS/JSON/Markdown files (3.10.3). Four other changed Markdown files (this Spec 320 evidence file and the three Memory Bank files) were already Prettier-unclean at base and were kept targeted to avoid unrelated churn.
- **Focused Vitest:** 9 files / **119 tests passed** (4.53 s): instrument asset integrity/provenance, event cue map/volumes, number-transfer envelope, playback/lifecycle, audio delivery and workbench gzip estimate.
- **Typecheck:** `pnpm exec tsc --noEmit` PASS (exit 0).
- **Full Vitest:** 169 files / **2,216 tests passed** (79.34 s).
- **Playwright production audio mix:** `CI=1 pnpm exec playwright test tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop --reporter=line` — **4/4 passed** in 8.7 s against the clean production build (Meteor, Lightning, Fireworks and Reading complete production-map jobs); earlier dev-server run also 4/4 in 43.4 s.
- **Clean production build:** `rm -rf .next && pnpm run build` PASS (exit 0); `.next` 418,924,257 B + `public` 38,767,891 B = **457,692,148 B (436.49 MiB)**, strictly below 519,045,120 B (495 MiB), 58.51 MiB headroom.
- **Pre-submit gate:** `SPEC_KIT_BASE_REF=814c7fc6d3f5ebc46325011f3dfae8940c4cd567 ./freebuff-verify.sh --pre-submit` PASS (exit 0): diff whitespace clean, Spec 322 artifacts verified, 445 Python QA-checker tests OK; pre-existing unrelated `__tests__/hero.test.js` advisory printed.
- Exact command details are also recorded in `specs/322-lucky-meter-audio-refinement/tasks.md`.

## Limitations

- **Automated measurements only.** No physical speakers, headphones, microphones or real handsets were available. No one listened to these files in this environment. Subjective naturalness, perceived quality, loudness on real hardware and whether the counter feels distinctive/subtle and the Meteor fix sounds right remain for the owner's audition; waveform measurements alone cannot prove subjective sound quality.
- The owner's AZ Screen Recorder video was unavailable and was not requested, opened or used. Findings use the owner's written observations, actual shipped assets, live production mapping and technical measurements.
- Offline renders model the production cue map, gains, rates, envelopes, source decoding and shipped files in Chromium's offline audio engine. They do not model Howler/Web Audio live scheduling jitter, device DSP, Bluetooth latency/lossy codecs or speaker frequency response. The 44.1 kHz assets are resampled by Chromium to 48 kHz in the previews.
- The counter derivative's ticks are deliberately sparse mechanical impulses; 50 ms presence bins include natural inter-tick spaces (longest below-0.003 run 0.25 s). Its RMS is lower than the old continuous water bed, so the owner should judge audibility on real speakers; the volume was calibrated to 0.22 to keep the body windows around 0.0061–0.0069 RMS while remaining below the wheel, pour and arrival.
- No real-handset thermal, CPU, audio-device or background/foreground playback test was performed.
- Local Node is v24.22.1 while `package.json` declares Node 26.x; this environment limitation is recorded truthfully as in earlier specs.
