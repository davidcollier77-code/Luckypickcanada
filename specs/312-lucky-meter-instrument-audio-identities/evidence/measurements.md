# Lucky Meter reading audio evidence — measurements and limits

All measurements below are automated Chromium `OfflineAudioContext` renders of
the production cue map at 48 kHz stereo. They are signal measurements, not a
subjective listening review. No physical speaker, headphone, handset thermal or
real-device playback was available in this Linux headless environment; those
checks remain unverified and are listed under Limitations.

## Preview files

Rendered from `app/lib/lucky-meter/event-audio.js` + `choreography.js` +
`audio.js` production layers, 48 kHz stereo 16-bit PCM WAV, zero clipped samples.
The percentage preview is a montage of the five ticks at 0.8 s spacing; the
other individual previews start their cue at 0 s. The whole sequence uses the
production schedule (`getRevealCueSchedule()`), with `number-reveal` at 17.70 s
(the component's existing finish hand-off adds 20 ms at runtime).

| File                           | Content                                  | Duration | Bytes     | Peak   | RMS    | Clipped |
| ------------------------------ | ---------------------------------------- | -------- | --------- | ------ | ------ | ------- |
| `preview-reading-sequence.wav` | Complete 20.2 s reading sequence         | 20.200 s | 3,878,444 | 0.4124 | 0.0458 | 0       |
| `preview-wheel-turn.wav`       | `wheel-start` (wheelTurn)                | 4.600 s  | 883,244   | 0.3606 | 0.0652 | 0       |
| `preview-wheel-stop.wav`       | `wheel-stop` (wheelStop)                 | 0.800 s  | 153,644   | 0.3933 | 0.0173 | 0       |
| `preview-percentage-ticks.wav` | Five percentage ticks, 0.8 s apart       | 4.000 s  | 768,044   | 0.1982 | 0.0134 | 0       |
| `preview-colour-pour.wav`      | `colour-pour` (colourPour)               | 2.300 s  | 441,644   | 0.3908 | 0.0402 | 0       |
| `preview-vessel-full.wav`      | `bowl-full` (vesselFull)                 | 1.000 s  | 192,044   | 0.1870 | 0.0171 | 0       |
| `preview-number-depart.wav`    | `number-depart` (percentageTick at 1.34) | 0.600 s  | 115,244   | 0.1162 | 0.0092 | 0       |
| `preview-number-arrival.wav`   | `number-reveal` (numberArrival)          | 2.500 s  | 480,044   | 0.4124 | 0.0844 | 0       |

## Production sequence windows

From `tests/visual/lucky-meter-audio-mix.spec.ts` reading test (all assertions
pass; the complete sequence onset is 1.90 s and active end is 19.90 s, tail after
19.96 s is 0):

| Segment                              | Window        | Peak   | RMS     |
| ------------------------------------ | ------------- | ------ | ------- |
| Before wheel                         | 0.00–1.85 s   | 0      | 0       |
| Wheel body                           | 2.40–6.25 s   | 0.3606 | 0.06873 |
| Wheel detent (with trough tick tail) | 6.30–6.66 s   | 0.3991 | 0.02706 |
| After wheel stop gap                 | 6.72–7.70 s   | 0      | 0       |
| Rise tick (after wheel)              | 7.728–8.10 s  | 0.1633 | 0.01881 |
| Between rise and settle ticks        | 8.20–9.90 s   | 0      | 0       |
| Settle tick (after wheel)            | 9.984–10.36 s | 0.1352 | 0.01500 |
| Landing tick + pour lock frame       | 11.30–11.66 s | 0.2566 | 0.04464 |
| Pour body                            | 11.40–13.25 s | 0.3908 | 0.04434 |
| Vessel full                          | 13.30–14.00 s | 0.1870 | 0.02049 |
| After vessel-full gap                | 14.15–14.80 s | 0      | 0       |
| Number departure                     | 14.80–15.08 s | 0.1162 | 0.01350 |
| Before arrival                       | 15.20–17.70 s | 0      | 0       |
| Lucky-number arrival                 | 17.70–19.90 s | 0.4124 | 0.09001 |

Individual cue renders (start at 0, 48 kHz stereo):

| Cue               | Onset  | Active end | Peak   | RMS (2.3 s)  | Body RMS | Tail RMS (after decay) |
| ----------------- | ------ | ---------- | ------ | ------------ | -------- | ---------------------- |
| wheelTurn         | 0.00 s | 4.40 s     | 0.3606 | 0.0652 (all) | 0.07018  | 0 (4.42–4.60 s)        |
| wheelStop         | 0.00 s | 0.30 s     | 0.3933 | 0.0173       | 0.02658  | 0 (0.38–0.80 s)        |
| percentage peak   | 0.00 s | 0.30 s     | 0.1806 | 0.0140       | 0.02034  | 0 (0.45–0.80 s)        |
| percentage trough | 0.00 s | 0.35 s     | 0.1474 | 0.0118       | 0.01631  | 0 (0.45–0.80 s)        |
| percentage rise   | 0.00 s | 0.30 s     | 0.1633 | 0.0128       | 0.01861  | 0 (0.45–0.80 s)        |
| percentage settle | 0.00 s | 0.35 s     | 0.1352 | 0.0103       | 0.01420  | 0 (0.45–0.80 s)        |
| percentage land   | 0.00 s | 0.40 s     | 0.1982 | 0.0170       | 0.02150  | 0 (0.52–0.80 s)        |
| colourPour        | 0.00 s | 2.00 s     | 0.3908 | 0.0402       | 0.04412  | 0 (2.05–2.40 s)        |
| vesselFull        | 0.00 s | 0.45 s     | 0.1870 | 0.0163       | 0.02355  | 0 (0.72–1.10 s)        |
| numberDepart      | 0.00 s | 0.25 s     | 0.1162 | 0.0092       | 0.01350  | 0 (0.32–0.60 s)        |
| numberArrival     | 0.00 s | 2.20 s     | 0.4124 | 0.0880       | 0.09206  | 0 (2.25–2.60 s)        |

Additional test assertions, all passing:

- The colour pour has no silent internal gap: every 200 ms slice across
  0.10–1.95 s is above 0.008 RMS (spec limit: no gap longer than 250 ms).
- Wheel-only job: onset 1.90 s, active end between 6.50 and 6.70 s, silence
  before 1.85 s and from 6.72 s to 7.20 s, peak < 0.45.
- Percentage-only job: five ticks on their own between 4.72 s and 11.30 s,
  peak < 0.25, silence before the peak and in all three inter-tick valleys,
  tail silent after 11.85 s.
- Cancelled-reading model: wheel fading from 2.50 s over 120 ms and stopping at
  2.68 s leaves 0 RMS from 2.72 s to 4.50 s and zero tail.
- All individual, lifecycle, cancelled and full-sequence renders have zero
  clipped samples. Full sequence peak is 0.4124 (< 0.5, below the 0.9245
  celebration-finale measured peak), arrival body RMS 0.09001 is above pour
  body RMS 0.04434 and wheel body RMS 0.06873.

## Device profiles and quality tiers

The audio cue map and derivative files are shared by every adaptive profile;
profiles differ only in how much audio is prepared before Start and in visual
render quality. Unit tests verify:

- Capable/desktop (`tier: high`, full prefetch, speculative audio): entry scope
  prepares all 20 keys / 21 files (10 core + 10 celebration).
- Constrained/entry-level phone, Save-Data, slow network/prefetch none, or
  intent-only preload: entry scope prepares 10 core keys + `finaleBoom` +
  `fireworkBurst` (12 keys), including all six reading identities; the other
  eight celebration cues remain activation-gated.
- Route preparation prepares the 10 core keys (10 browser requests; the MP3
  fallback for `segmentOpen` is not requested when MP3 is available).
- Component playback/lifecycle tests run on the same production map for load
  failures, unloaded cues, rollover, unmount and clean restart.

The audio mix itself is identical on entry-level, capable mobile and desktop
because all six reading sounds are in the universal core set; no profile drops
or substitutes a reading cue.

## Limitations

- No physical audio output was available in this environment. Subjective
  listening quality, real handset speaker loudness/tonal balance, Bluetooth or
  headphone playback, and thermal/CPU performance during a live reading were
  not tested. Those require a reviewer listening to
  `preview-reading-sequence.wav` and the individual previews on real devices.
- The offline measurements validate signal timing, envelope, levels, clipping,
  silence and layering against the authored thresholds; they do not prove
  aesthetic preference.
- Real-device network failure/offline modes were exercised through unit mocks
  and load-state tests, not through flaky live network shaping.
- The preview WAVs are 48 kHz stereo evidence renders; the shipped derivatives
  are mono 44.1 kHz as documented in
  `public/sounds/lucky-meter-instrument-audio-sources.md`.
