# Lucky Meter reading audio — sources, derivatives and measured edits

The Lucky Meter reading (wheel, percentage display, colour pour and lucky-number
arrival) uses six mono 44.1 kHz 16-bit PCM WAV derivatives rendered offline from
real Mixkit recordings. No cue uses a sound generator, AI-generated audio,
synthesis or a paid service. The files are integrated cues inside the Lucky
Meter experience, not redistributed stock sounds.

## Why new recordings were needed

The previous reading cues reused `freesound_community-starship-rail-gun-charge-35904.mp3`
(a futuristic charge-up), `crystal-ball-leaf.mp3` (a short metallic twinkle) and
`mixkit-magic-sparkles.mp3` (a sparkle cloud), and the percentage display had no
sound of its own. Those files remain in the repository for their other owners
(`LuckyGenerator.tsx`, `app/lib/audio.js`, `app/lib/lucky-card-reveal.js`); they
are no longer part of the Lucky Meter sound set.

## Mixkit recordings sourced on 2026-12-16

All items are real studio/library recordings from Mixkit, by Envato. Listings
credit the Mixkit library rather than an individual recordist. The Mixkit Sound
Effects Free License — https://mixkit.co/license/modal/sfxFree/ (linked from
https://mixkit.co/license/) — permits use, modification and distribution inside
an End Product and requires no attribution. It does not permit redistributing a
sound on its own as stock, in a tool or template, or with source files. The
repository uses these files only as integrated cues inside the Lucky Meter end
product; they are documented here regardless. All source downloads were kept in
temporary storage and are not committed.

| Mixkit item | Title                     | Listing page                                   | Original audio file                                       | Original format                                        |
| ----------- | ------------------------- | ---------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------ |
| 2642        | Noise of spinning rattle  | https://mixkit.co/free-sound-effects/spinning/ | https://assets.mixkit.co/active_storage/sfx/2642/2642.wav | 7.275 s, stereo, 44.1 kHz WAV (1,925,048 B)            |
| 2858        | Gear metallic lock sound  | https://mixkit.co/free-sound-effects/gears/    | https://assets.mixkit.co/active_storage/sfx/2858/2858.wav | 1.099 s, stereo, 44.1 kHz 16-bit PCM WAV (193,836 B)   |
| 2936        | Wine glass clink          | https://mixkit.co/free-sound-effects/glasses/  | https://assets.mixkit.co/active_storage/sfx/2936/2936.wav | 1.200 s, stereo, 44.1 kHz 16-bit PCM WAV (211,756 B)   |
| 1324        | Pouring water to glass    | https://mixkit.co/free-sound-effects/pouring/  | https://assets.mixkit.co/active_storage/sfx/1324/1324.wav | 7.910 s, stereo, 44.1 kHz WAV (1,395,364 B)            |
| 1317        | Water bubble              | https://mixkit.co/free-sound-effects/glasses/  | https://assets.mixkit.co/active_storage/sfx/1317/1317.wav | 0.420 s, stereo, 44.1 kHz WAV (76,610 B)               |
| 930         | Bell of promise           | https://mixkit.co/free-sound-effects/bell/     | https://assets.mixkit.co/active_storage/sfx/930/930.wav   | 8.013 s, stereo, 44.1 kHz 16-bit PCM WAV (1,413,464 B) |
| 619         | Cinematic church bell hit | https://mixkit.co/free-sound-effects/bell/     | https://assets.mixkit.co/active_storage/sfx/619/619.wav   | 7.240 s, stereo, 44.1 kHz WAV (1,914,722 B)            |
| 3109        | Relaxing bell chime       | https://mixkit.co/free-sound-effects/chimes/   | https://assets.mixkit.co/active_storage/sfx/3109/3109.wav | 1.680 s, stereo, 44.1 kHz WAV (297,662 B)              |

## Local derivatives

The six WAVs are mono 16-bit PCM at 44.1 kHz. They were rendered with Chromium's
`OfflineAudioContext.decodeAudioData` / `OfflineAudioContext` graph (same
offline-derivative method as Spec 310) and written by a local PCM WAV encoder.
No DSP library, synthesis or new runtime dependency was added. Linear fades
make every cue start and end cleanly. Peaks and RMS below were measured from the
written files with the same browser decoder.

| Local file                        | Source and edit                                                                                                                                                                                                                                                                                                               | Duration | Peak  | RMS   | Bytes   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----- | ----- | ------- |
| `lucky-meter-wheel-turn.wav`      | Mixkit 2642, 4.400 s render from source offset 0.45 s; 3.4 kHz low-pass; `playbackRate` automated along `dialEase` normalised velocity (0.14→1.0, spin-up 10%, cruise to 62%, linear run-down 38%); gain rises to 0.82 over the 450 ms spin-up, holds, then tapers 2.72→4.00 s and fades 4.24→4.40 s; peak-normalised to 0.82 | 4.400 s  | 0.820 | 0.151 | 388,124 |
| `lucky-meter-wheel-stop.wav`      | Mixkit 2858, 0.00–0.34 s; 5.2 kHz low-pass; 2 ms fade-in, 150 ms fade-out from 0.17 s; peak-normalised to 0.86                                                                                                                                                                                                                | 0.340 s  | 0.860 | 0.058 | 30,032  |
| `lucky-meter-percentage-tick.wav` | Mixkit 2936, 0.00–0.36 s; 220 Hz high-pass; 1.5 ms fade-in, 160 ms fade-out from 0.19 s; peak-normalised to 0.82                                                                                                                                                                                                              | 0.360 s  | 0.820 | 0.087 | 31,796  |
| `lucky-meter-colour-pour.wav`     | Mixkit 1324, 0.80–2.80 s (2.000 s); 70 Hz high-pass; 25 ms fade-in, fade-out 1.68→2.00 s; peak-normalised to 0.78                                                                                                                                                                                                             | 2.000 s  | 0.780 | 0.086 | 176,444 |
| `lucky-meter-vessel-full.wav`     | Mixkit 1317 droplet (0–0.42 s, gain 0.9) + Mixkit 2936 at rate 0.72 (from 15 ms, gain 0.34); 3 ms fade-in, fade-out 0.42→0.68 s; peak-normalised to 0.72                                                                                                                                                                      | 0.700 s  | 0.720 | 0.079 | 61,784  |
| `lucky-meter-number-arrival.wav`  | Mixkit 930 from offset 0.55 s (warm bell, gain 0.9) + Mixkit 619 low-passed at 520 Hz (low weight, gain 0.4) + Mixkit 3109 at rate 0.90 (crystal sheen, gain 0.34); 4 ms fade-in, fade-out 1.78→2.20 s; peak-normalised to 0.86                                                                                               | 2.200 s  | 0.860 | 0.188 | 194,084 |

The wheel rotation is the only reading cue with an authored speed automation;
it holds the exact 4.400 s wheel window so it ends at the visual stop at
6,300 ms. The stop detent is a separate 0.34 s mechanical lock beginning at
6,300 ms. Percentage ticks are played at five authored rates/volumes from the
single glass-clink derivative (peak 1.06/volume 0.25, trough 0.86/0.19, rise
0.98/0.22, settle 0.91/0.17, land 0.78/0.26), with no jitter. The number
departure reuses the same glass tick at rate 1.34 and volume 0.16 as a soft
release. The colour pour and vessel-full finish share the liquid/glass family
while the number arrival uses the warm bell family, keeping each stage distinct.

## Reading cue map and measured mix

`app/lib/lucky-meter/event-audio.js` owns the layers; `choreography.js` derives
the five percentage cue times from `GENERATION_BEATS` in `reveal.js`.

- `wheel-start` (1,900 ms): `wheelTurn` rate 1, volume 0.44.
- `percentage-peak` (4,720 ms): `percentageTick` rate 1.06, volume 0.25.
- `percentage-trough` (6,224 ms): `percentageTick` rate 0.86, volume 0.19.
- `wheel-stop` (6,300 ms): `wheelStop` rate 1, volume 0.46.
- `percentage-rise` (7,728 ms): `percentageTick` rate 0.98, volume 0.22.
- `percentage-settle` (9,984 ms): `percentageTick` rate 0.91, volume 0.17.
- `percentage-land` (11,300 ms): `percentageTick` rate 0.78, volume 0.26.
- `colour-pour` (11,300 ms): `colourPour` rate 1, volume 0.50.
- `bowl-full` (13,300 ms): `vesselFull` rate 1, volume 0.26.
- `number-depart` (14,800 ms): `percentageTick` rate 1.34, volume 0.16.
- `number-reveal` (17,700 ms visual anchor; component finish hand-off +20 ms):
  `numberArrival` rate 1, volume 0.48.

OfflineAudioContext measurements of the production map, whole-sequence preview
details, device-profile coverage and listening limitations are recorded in
`specs/312-lucky-meter-instrument-audio-identities/plan.md` and the preview WAVs
in that feature's `evidence/` directory. Those are signal measurements rendered
in headless Chromium, not a subjective listening review or physical-device test.
