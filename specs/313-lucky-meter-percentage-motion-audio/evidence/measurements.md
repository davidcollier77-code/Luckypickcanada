# Spec 313 — Lucky Meter percentage-motion audio measurements

**Date:** 2026-12-17

**Scope:** Automated offline signal measurements of the production Lucky Meter cue map. No physical speakers, microphones, real handsets or subjective listening were available in this environment; see [Limitations](#limitations).

## What changed

- Added one processed derivative, `public/sounds/lucky-meter-percentage-motion.wav` (829,124 B, 9.400 s, mono 44.1 kHz 16-bit PCM, peak 0.560, RMS 0.10079, zero clipped samples), produced offline from the existing `lucky-meter-percentage-tick.wav` (Mixkit item 2936, Wine glass clink) with deterministic seed `0x5eed2936`. Licence, provenance and processing are recorded in `public/sounds/lucky-meter-instrument-audio-sources.md`.
- Added the `percentageMotion` source (source volume 0.8) and production cue `percentage-motion`: rate 1, volume 0.13, fade-in 260 ms, fade-out at +9,040 ms over 300 ms. Started at `PERCENTAGE_START_MS = 1900 ms`, the existing 60 ms stop slack ends it exactly at 11,300 ms, the same frame as `percentage-land` and `colour-pour`.
- `getRevealCueSchedule()` now has 12 entries; `getPercentageCueSchedule()` remains the five accents at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms with unchanged rates and volumes. `number-depart` still uses `percentageTick` at rate 1.34 / volume 0.16.
- All existing cue layers, source volumes, visuals, storyboard timing, reduced-motion behaviour and celebration audio were left unchanged. No global volume was raised.

## Method

1. The existing Playwright audio-mix test (`tests/visual/lucky-meter-audio-mix.spec.ts`) imports the real `LUCKY_METER_SOUND_SOURCES`, `EVENT_CUE_LAYERS`/`getCueLayers()`, `getRevealCueSchedule()` and `getPercentageCueSchedule()` from production modules. The browser decodes the shipped WAV/MP3 files and renders each job in Chromium `OfflineAudioContext` at 48 kHz stereo, applying each layer's production playback rate, gain, fade-in, fade-out and stop envelope.
2. The preview WAVs were rendered by a temporary script outside committed evidence, using the same production modules loaded through Vite SSR and Chromium `OfflineAudioContext` at 48 kHz stereo 16-bit. The script and intermediate files were deleted; only the two preview WAVs are committed.
3. Active-window RMS/peak use 50 ms RMS analysis where noted. Presence/gap analysis uses 50 ms bins over 1.90–11.30 s with a **0.003 RMS threshold** (about −50.5 dBFS at full scale). That threshold is justified by the measured motion bed: its weakest measured valley body is 0.0117 RMS (~3.9× threshold) and its typical body is 0.014–0.015 RMS (~4.7–4.9× threshold), while the accents are 0.0207–0.0254 RMS (~6.9–8.5× threshold). A bin below 0.003 is therefore meaningfully quieter than the intended motion layer, not just numerically nonzero.
4. `pnpm exec playwright test tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop --output=/tmp/pw-results` passed **4/4 tests in 13.3 s** (Meteor, Lightning, Fireworks, full reading; Meteor/Lightning/Fireworks assertions unchanged).

## Spec 312 baseline vs Spec 313

Baseline values are from `specs/312-lucky-meter-instrument-audio-identities/evidence/measurements.md` and the preserved `preview-reading-sequence.wav` in that feature's evidence directory.

| Measurement | Spec 312 (baseline) | Spec 313 (new) |
| --- | --- | --- |
| Post-wheel valley 6.72–7.70 s RMS | 0 | 0.0117 (motion-only: 0.01170) |
| Between rise/settle 8.20–9.90 s RMS | 0 | 0.01475 |
| Between settle/land 10.50–11.25 s RMS | 0 | 0.00974 |
| 50 ms bins below 0.003 RMS in full reading, 1.90–11.30 s | 82 / 188 | 5 / 188 (all in the final fade) |
| Longest below-threshold interval in full reading | 1.95 s (8.00–9.95 s) | 0.25 s (11.05–11.30 s, intentional final fade) |
| Percentage-only total peak | 0.1982 | 0.1982 (unchanged; max is landing tick) |
| Full reading total peak | 0.4124 | 0.4124 (unchanged) |
| Full reading RMS over full render | 0.0458 | 0.0466 |
| Full reading clipped samples | 0 | 0 |
| Motion-only peak | n/a | 0.0728 |
| Motion-only before-start / after-settle RMS | n/a | 0 / 0 |

The old zero-RMS valleys were exactly the reported defect: five short accents covered less than half of the 9.4 s generation window. The new motion layer fills those valleys with a continuous, restrained resonance while leaving the five accents clearly above it.

## New percentage layer measurements

### Motion layer alone (`percentageMotionOnly`, production cue at 1.9 s)

| Metric | Value |
| --- | --- |
| Total peak / RMS over render | 0.0728 / 0.0117 |
| Onset (3% of envelope peak, 50 ms bins) | 1.95 s (fade-in begins at 1.90 s) |
| Active end (2% envelope threshold) | 11.20 s |
| Tail RMS after 11.35 s | 0 |
| Clipped samples | 0 |
| Early body RMS (2.2–4.0 s) | 0.01425 |
| Peak-to-trough valley RMS | 0.01392 |
| After wheel stop RMS (6.72–7.70 s) | 0.01170 |
| Between rise/settle RMS (8.20–9.90 s) | 0.01475 |
| Before settle RMS (10.40–10.75 s) | 0.01308 |
| Fade-out RMS (11.05–11.28 s) | 0.00168 (drops below threshold only in the final 0.25 s) |
| After settle (11.32–11.8 s) RMS | 0 |
| Below-0.003 bins / longest interval | 7 / 188 / 0.25 s (11.05–11.30 s; two start fade-in bins plus five end fade bins) |

### Percentage-only mix (`percentageOnly`, motion + five accents at production times)

| Window | RMS | Peak |
| --- | --- | --- |
| Before start (0–1.85 s) | 0 | 0 |
| Early motion (2.4–4.5 s) | 0.01395 | 0.0728 |
| Peak accent (4.72 s) | 0.02538 | 0.1865 |
| Valley after peak (5.4–6.2 s) | 0.01392 | 0.0546 |
| Trough accent (6.224 s) | 0.02068 | 0.1383 |
| After wheel stop (6.72–7.70 s) | 0.01170 | 0.0447 |
| Rise accent (7.728 s) | 0.02344 | 0.1781 |
| Between rise/settle (8.20–9.90 s) | 0.01475 | 0.0560 |
| Settle accent (9.984 s) | 0.02074 | 0.1455 |
| Between settle/land (10.50–11.25 s) | 0.00974 | 0.0458 |
| Land accent (11.30 s) | 0.02194 | 0.1982 |
| After landing (11.85–12.0 s) | 0 | 0 |

- Total percentage-only peak 0.1982, total RMS 0.0139, zero clipped samples, active end 11.70 s, tail RMS 0.
- All five accent windows are 1.49–1.82× the peak-to-trough valley RMS and 1.90–2.72× the motion-only peak, so the milestones remain distinct both by level and by their unchanged authored rates/volumes.
- Gap result: 7/188 bins below 0.003 RMS, longest 0.25 s at 11.05–11.30 s (the intended fade-out; all interior valleys remain above threshold).

## Complete reading measurements (`readingFull`, 20.2 s, production map)

| Window | RMS | Peak |
| --- | --- | --- |
| Before wheel (0–1.85 s) | 0 | 0 |
| Wheel body (2.4–6.25 s) | 0.07007 | 0.3676 |
| Detent incl. motion/tick overlap (6.30–6.66 s) | 0.03005 | 0.3915 |
| After wheel stop, motion continuation (6.72–7.70 s) | 0.01170 | 0.0447 |
| Rise accent (7.728 s) | 0.02344 | 0.1781 |
| Between rise/settle (8.20–9.90 s) | 0.01475 | 0.0560 |
| Settle accent (9.984 s) | 0.02074 | 0.1455 |
| Landing + pour overlap (11.30–11.66 s) | 0.04464 | 0.2566 |
| Pour body (11.40–13.25 s) | 0.04434 | 0.3908 |
| Vessel full (13.30–14.00 s) | 0.02049 | 0.1870 |
| Post-vessel gap (14.15–14.80 s) | 0 | 0 |
| Number departure (14.80–15.08 s) | 0.01350 | 0.1162 |
| Before arrival (15.20–17.70 s) | 0 | 0 |
| Arrival body (17.70–19.90 s) | 0.09001 | 0.4124 |

- Full reading: total peak 0.4124, RMS 0.0466, onset 1.90 s, active end 19.90 s, zero clipped samples, tail RMS 0, no pre-wheel leak.
- Sustained hierarchy: arrival 0.09001 > wheel 0.07007 > pour 0.04434 > vessel-full 0.02049. Percentage accents (0.0207–0.0254 RMS) sit below the pour and well below the wheel/arrival, while the motion bed (0.0117–0.0148) sits below the accents and above the 0.003 presence floor.
- Overlap: the wheel and motion layer share 1.90–6.30 s without clipping; wheel body peak is 0.3676 (solo wheel 0.3606) and full peak remains 0.4124, set by arrival. Landing tick and pour share 11.30 s at 0.2566 peak. Motion is silent after 11.30 s; the post-vessel and pre-arrival gaps remain 0 RMS.
- Gap result: 5/188 bins below 0.003 RMS, longest 0.25 s at 11.05–11.30 s (final fade). No gap during wheel or post-wheel percentage movement exceeds 400 ms; all post-wheel valleys measured above threshold.

## Adaptive tiers and lifecycle coverage

- Unit tests assert `percentageMotion` is in `LUCKY_METER_CORE_SOUND_KEYS`, the sound set is **21 keys / 22 files**, constrained entry scope is **13 keys** (`CORE_SOUND_KEYS` + `finaleBoom` + `fireworkBurst`), capable entry scope is **21 keys**, and route preparation requests **11 keys / 12 files** (including the motion file). These are the same plans used by constrained/Save-Data/slow/intent and capable devices, so every tier shares the same production percentage cue and mix; no separate tier tuning or preloader was added.
- Focused Vitest run: **9 files / 114 tests passed** (`instrument-audio`, `event-audio`, `number-transfer`, `event-audio-playback`, `audio-delivery`, `entry-audio`, `welcome-voice`, `arrival-breeze`, `graphics-creative-workbench`). Coverage includes asset integrity, source docs, cue map/schedule, fake-timer playback order, cancellation/replacement, hidden-tab suppression, rollover, unmount with delayed callbacks, unloaded/failed/throwing audio, reduced motion and all three adaptive tiers.
- `experiences.js` widest-scope gzip-compressed estimate is 4,313,415 B for the real 22-file set; the production build size check is recorded in the feature verification.

## Owner-reviewable previews

Rendered from the production cue map and timings at 48 kHz stereo 16-bit PCM. Both have valid `RIFF`/`WAVE` headers, 16-bit PCM, 48,000 Hz, two channels, zero clipped samples.

| File | Duration | Size | Peak | RMS | Contents |
| --- | --- | --- | --- | --- | --- |
| `preview-percentage-motion.wav` | 11.8 s | 2,265,644 B | 0.1982 | 0.0140 | Production `percentage-*` layers only: motion at 1.90–11.30 s plus five accents at 4.72 / 6.224 / 7.728 / 9.984 / 11.30 s, real storyboard timing |
| `preview-reading-sequence.wav` | 20.2 s | 3,878,444 B | 0.4124 | 0.0466 | Complete 12-cue production reading sequence at real timings |

Compare with Spec 312's `specs/312-lucky-meter-instrument-audio-identities/evidence/preview-reading-sequence.wav` (20.2 s, peak 0.4124, RMS 0.0458, zero clipped). The Spec 312 previews and measurements were left untouched.

## Limitations

- **Automated measurements only.** No physical speakers, headphones or microphones were available in this environment. No one listened to the result; aesthetic quality, perceived glass/crystal character, loudness on real hardware, and whether accents feel appropriately distinct or too busy remain for owner listening review.
- No real-handset thermal, CPU, audio-device or background/foreground playback test was performed. Adaptive-tier coverage is from the existing unit/component plan tests and shared production mix, not device instrumentation.
- The owner's 78.4 s screen recording was not available; the defect description relies on the written observations supplied with the task.
- Offline renders model the production cue map, gains, rates, envelopes and shipped files in Chromium's offline audio engine. They do not model Howler/Web Audio live scheduling jitter, device DSP, Bluetooth latency/lossy codecs, or speaker frequency response. The 44.1 kHz motion asset is resampled by Chromium to 48 kHz in these renders, the same path used by the existing audio-mix evidence.
