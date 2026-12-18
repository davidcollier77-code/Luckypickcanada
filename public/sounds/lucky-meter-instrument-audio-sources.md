# Lucky Meter reading audio — sources, derivatives and measured edits

The Lucky Meter reading (wheel, percentage display, writing, colour pour and
lucky-number arrival) uses eight mono 44.1 kHz 16-bit PCM WAV derivatives,
rendered offline from real Mixkit library recordings. No cue uses a sound
generator, AI-generated audio, synthesis, granular re-synthesis or a paid
service. The files are integrated cues inside the Lucky Meter experience, not
redistributed stock sounds. Spec 320 replaced the earlier granular
wine-glass motion bed and glass chimes with continuous natural recordings.

## Why new recordings were needed

The previous reading cues reused `freesound_community-starship-rail-gun-charge-35904.mp3`
(a futuristic charge-up), `crystal-ball-leaf.mp3` (a short metallic twinkle) and
`mixkit-magic-sparkles.mp3` (a sparkle cloud), and the percentage display had no
sound of its own. Later Spec 313 added wine-glass milestone ticks, a
granular-processed wine-glass motion bed, a glass layer on the vessel finish,
three layered bells on the number arrival and a dock chime. In Spec 320 the
owner's observations and the static/runtime audit identified the tick/chime
family as artificial-sounding. The granular motion bed, five milestone ticks,
`number-depart`, `segment-open`, `dock-arrive` and the glass/chime layers were
removed or replaced with the natural recordings below. The legacy shared files
(`crystal-ball-leaf.mp3/.wav`, `chime-sound.mp3`, `mixkit-magic-sparkles.mp3`,
`freesound_community-starship-rail-gun-charge-35904.mp3`, `electrical_arc.mp3`,
`standard_electrical_arc.mp3`, `mixkit-magical-impact.mp3`) remain in the
repository for their other owners (`LuckyGenerator.tsx`, `app/lib/audio.js`,
`app/lucky-card-reveal.js`) and are no longer in the Lucky Meter sound set.

## Mixkit recordings sourced on 2026-12-16 and 2026-12-18

All items are real studio/library recordings from Mixkit, by Envato. Listings
credit the Mixkit library rather than an individual recordist. The Mixkit Sound
Effects Free License — https://mixkit.co/license/modal/sfxFree/ (linked from
https://mixkit.co/license/) — permits use, modification and distribution inside
an End Product and requires no attribution. It does not permit redistributing a
sound on its own as stock, in a tool or template, or with source files. The
repository uses these files only as integrated cues inside the Lucky Meter end
product; they are documented here regardless. All source downloads were kept in
temporary storage and are not committed.

| Mixkit item | Title                          | Listing page                                   | Original audio file                                        | Original format                                        | Acquired   |
| ----------- | ------------------------------ | ---------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ | ---------- |
| 2642        | Noise of spinning rattle       | https://mixkit.co/free-sound-effects/spinning/ | https://assets.mixkit.co/active_storage/sfx/2642/2642.wav  | 7.275 s, stereo, 44.1 kHz WAV (1,925,048 B)            | 2026-12-16 |
| 2858        | Gear metallic lock sound       | https://mixkit.co/free-sound-effects/gears/    | https://assets.mixkit.co/active_storage/sfx/2858/2858.wav  | 1.099 s, stereo, 44.1 kHz 16-bit PCM WAV (193,836 B)   | 2026-12-16 |
| 3126        | Water flowing ambience loop    | https://mixkit.co/free-sound-effects/water/    | https://assets.mixkit.co/active_storage/sfx/3126/3126.wav  | 51.0 s, stereo, 44.1 kHz 16-bit PCM WAV                | 2026-12-18 |
| 2367        | Writing with a pen on paper    | https://mixkit.co/free-sound-effects/write/    | https://assets.mixkit.co/active_storage/sfx/2367/2367.wav  | 1.467 s, stereo, 44.1 kHz 16-bit PCM WAV               | 2026-12-18 |
| 2369        | Writing scribble on paper      | https://mixkit.co/free-sound-effects/write/    | https://assets.mixkit.co/active_storage/sfx/2369/2369.wav  | 1.189 s, stereo, 44.1 kHz 16-bit PCM WAV               | 2026-12-18 |
| 1324        | Pouring water to glass         | https://mixkit.co/free-sound-effects/pouring/  | https://assets.mixkit.co/active_storage/sfx/1324/1324.wav  | 7.910 s, stereo, 44.1 kHz WAV (1,395,364 B)            | 2026-12-16 |
| 1317        | Water bubble                   | https://mixkit.co/free-sound-effects/water/    | https://assets.mixkit.co/active_storage/sfx/1317/1317.wav  | 0.424 s, stereo, 44.1 kHz 16-bit PCM WAV               | 2026-12-16 |
| 930         | Bell of promise                | https://mixkit.co/free-sound-effects/bell/     | https://assets.mixkit.co/active_storage/sfx/930/930.wav    | 8.013 s, stereo, 44.1 kHz 16-bit PCM WAV (1,413,464 B) | 2026-12-16 |

## Local derivatives

The eight WAVs are mono 16-bit PCM at 44.1 kHz. They were rendered with
Chromium's `OfflineAudioContext.decodeAudioData` / `OfflineAudioContext` graph
(source decoded at 44.1 kHz, downmixed to mono, optional high-pass Biquad,
linear fade envelope, peak normalisation) and written by a local PCM WAV
encoder. No DSP library, synthesis or new runtime dependency was added. Linear
fades make every cue start and end cleanly. Peaks, RMS and clipping below were
measured from the written files.

| Local file                        | Source and edit                                                                                                                                                                     | Duration    | Peak  | RMS   | Clipped | Bytes   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----- | ----- | ------- | ------- |
| `lucky-meter-wheel-turn.wav`      | Mixkit 2642, 4.400 s render from source offset 0.45 s; 3.4 kHz low-pass; `playbackRate` automated along `dialEase` normalised velocity (0.14→1.0, spin-up 10%, cruise to 62%, linear run-down 38%); gain rises to 0.82 over the 450 ms spin-up, holds, then tapers 2.72→4.00 s and fades 4.24→4.40 s; peak-normalised to 0.82 | 4.400 s     | 0.820 | 0.151 | 0       | 388,124 |
| `lucky-meter-wheel-stop.wav`      | Mixkit 2858, 0.00–0.34 s; 5.2 kHz low-pass; 2 ms fade-in, 150 ms fade-out from 0.17 s; peak-normalised to 0.86                                                                       | 0.340 s     | 0.860 | 0.058 | 0       | 30,032  |
| `lucky-meter-percentage-motion.wav` | Mixkit 3126 "Water flowing ambience loop", excerpt 20.00–29.40 s; 70 Hz high-pass; 250 ms fade-in, 540 ms fade-out from 8.86 s; peak-normalised to 0.86                          | 9.400 s     | 0.860 | 0.0557 | 0      | 829,124 |
| `lucky-meter-message-write.wav`   | Mixkit 2367 "Writing with a pen on paper", 0.00–0.80 s; 160 Hz high-pass; 5 ms fade-in, 180 ms fade-out from 0.62 s; peak-normalised to 0.70                                   | 0.800 s     | 0.700 | 0.1060 | 0      | 70,604  |
| `lucky-meter-spark-write.wav`     | Mixkit 2369 "Writing scribble on paper", 0.00–0.68 s; 160 Hz high-pass; 5 ms fade-in, 160 ms fade-out from 0.52 s; peak-normalised to 0.70                                     | 0.680 s     | 0.700 | 0.0868 | 0      | 60,022  |
| `lucky-meter-colour-pour.wav`     | Mixkit 1324, 0.80–2.80 s (2.000 s); 70 Hz high-pass; 25 ms fade-in, fade-out 1.68→2.00 s; peak-normalised to 0.78                                                                   | 2.000 s     | 0.780 | 0.086 | 0       | 176,444 |
| `lucky-meter-vessel-full.wav`     | Mixkit 1317 "Water bubble" alone, 0.00–0.42 s + 40 ms silence; 100 Hz high-pass; 3 ms fade-in, 180 ms fade-out from 0.24 s; peak-normalised to 0.72                            | 0.460 s     | 0.720 | 0.0877 | 0      | 40,616  |
| `lucky-meter-number-arrival.wav`  | Mixkit 930 "Bell of promise" alone, source offset 0.55–2.75 s; 4 ms fade-in, 420 ms fade-out from 1.78 s; peak-normalised to 0.86                                                 | 2.200 s     | 0.860 | 0.1736 | 0      | 194,086 |

The wheel rotation is the only reading cue with an authored speed automation;
it holds the exact 4.400 s wheel window so it ends at the visual stop at
6,300 ms. The stop detent is a separate 0.34 s mechanical lock beginning at
6,300 ms. The continuous motion bed plays from 1,900 ms at volume 0.18, fades
in over 260 ms, starts its 300 ms fade-out 9,040 ms after cue start and is
stopped by the component's existing 60 ms stop slack exactly on the 11,300 ms
landing frame; its internal asset fade already begins 8.86 s into the 9.400 s
file, so the combined settle is gradual and leaves no continuing sound. There
are no milestone ticks, acoustic accents or departure ping. The pour, vessel
droplet, writing cues and bell arrival keep each stage distinct.

## Reading cue map and measured mix

`app/lib/lucky-meter/event-audio.js` owns the layers; `choreography.js` places
`wheel-start`, `percentage-motion`, `wheel-stop`, `colour-pour`, `bowl-full`
and `number-reveal` on their storyboard anchors in `getRevealCueSchedule()`.
Writing cues follow their own visual phases in `DailyResonance.tsx`.

- `wheel-start` (1,900 ms): `wheelTurn` rate 1, volume 0.44.
- `percentage-motion` (1,900 ms): `percentageMotion` rate 1, volume 0.18,
  fade-in 260 ms, fade-out from +9,040 ms over 300 ms (stopped at 11,300 ms).
- `wheel-stop` (6,300 ms): `wheelStop` rate 1, volume 0.46.
- `colour-pour` (11,300 ms): `colourPour` rate 1, volume 0.50.
- `message-write` (12,100 ms — 800 ms after the 11,300 ms lock frame):
  `messageWrite` rate 1, volume 0.12, jitter 0.03.
- `bowl-full` (13,300 ms): `vesselFull` rate 1, volume 0.26.
- `number-reveal` (17,700 ms visual anchor; component finish hand-off +20 ms):
  `numberArrival` rate 1, volume 0.48.
- `spark-write` (when the Spark writing starts after the celebration):
  `sparkWrite` rate 1, volume 0.20, jitter 0.03.

OfflineAudioContext measurements of the production map, previews,
device-profile coverage and listening limitations for this follow-up are in
`specs/320-lucky-meter-natural-audio/evidence/measurements.md` and its
`preview-*.wav` files. The preserved earlier evidence is in
`specs/313-lucky-meter-percentage-motion-audio/evidence/` and
`specs/312-lucky-meter-instrument-audio-identities/evidence/`. All are signal
measurements rendered in headless Chromium, not a subjective listening review
or physical-device test.
