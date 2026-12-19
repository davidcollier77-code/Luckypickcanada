# Implementation Plan: Lucky Meter percentage identity and Meteor Shower burn refinement

**Branch**: `freebuff/9ae2872f1000bdfd36831d76` | **Date**: 2026-12-19 | **Spec**: `specs/322-lucky-meter-audio-refinement/spec.md`

**Input**: Feature specification from `specs/322-lucky-meter-audio-refinement/spec.md`

## Summary

Replace only the two problem recordings and keep the rest of the merged Spec 320 mix intact:

- `lucky-meter-percentage-counter.wav`: render from Mixkit 1053 **“Ticking counter”** (6.528 s, 16-bit stereo 44.1 kHz WAV, 1,150,504 bytes) as a 9.400 s mono 44.1 kHz 16-bit PCM derivative: source offset 0.02 s, playback rate 0.62, 120 Hz high-pass, 5,000 Hz low-pass, 250 ms fade-in, linear fade-out from 9.12 s over 0.28 s, peak-normalised to 0.86. Use a new versioned filename because `.wav` assets carry one-year `immutable` cache headers, and delete the old `lucky-meter-percentage-motion.wav` path so cached water cannot play under the new cue. The slowed mechanical counter fills the full generation window without water or electronic tones. `percentage-motion` stays at rate 1 with the existing 260 ms fade-in, 9,040 ms fade-out start, 300 ms cue fade and 60 ms stop slack; calibrate cue volume from 0.18 to **0.22** so the new sparse mechanical texture stays audible above the documented presence floor while remaining below the wheel, pour and arrival peaks.
- `lucky-meter-meteor-burn.wav`: new derivative from Mixkit 1326 **“Fast ignition fire”** (1.089 s, 24-bit stereo 44.1 kHz WAV, 191,912 bytes) as a 0.680 s mono 44.1 kHz 16-bit PCM derivative: source 0.00–0.68 s, 60 Hz high-pass, 4 ms fade-in, linear fade-out from 0.46 s over 0.22 s, peak-normalised to 0.72. It gives an immediate natural fire-ignition thump without the legacy file's high-Q 1.22 kHz/0.88 kHz ringing. Keep `meteor-impact` (rate 1.7, volume 0.5) and `meteor-finale-impact` (rate 0.95, volume 0.68) layer values unchanged unless final measurement shows an in-scope imbalance; preserve `impactMeteor` and `meteorSizzle` untouched. Point `meteorBurn` to the new file, keep `mixkit-meteor.mp3` on disk as an unreferenced legacy file, and keep 20 keys / 20 files.
- **Lightning and Fireworks audit**: independently verify the complete production mixes, isolated assets and envelopes from the live cue map; retain all existing recordings, layers, delays, gains, crackle scheduling and finale hierarchy unless a concrete defect is measured. Record the audit in Spec 322 evidence and render complete plus isolated owner previews.
- **Evidence and tests**: update the instrument/cinematic source docs, update Spec 320 evidence with a clear supersession summary while keeping historical measurements, update unit/component/delivery/visual-helper assertions and extend `tests/visual/lucky-meter-audio-mix.spec.ts` for the new sources, absence of water/legacy burn and continued meaningful Meteor/Lightning/Fireworks/reading coverage. Render production-map previews into `specs/322-lucky-meter-audio-refinement/evidence/` and record exact levels, overlaps, durations, tails and listening limitations.
- **Delivery**: update the Memory Bank with durable verified facts, run Prettier, focused/full relevant Vitest, typecheck, Playwright audio-mix, production build below 495 MiB and `./freebuff-verify.sh --pre-submit`, then commit and open one regular non-draft PR against `main` with complete declarations.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, Next.js App Router, existing Node/pnpm workspace (current VM Node v24.22.1; package metadata unchanged; `package.json` declares 26.x, recorded as an environment limitation).
- **Primary Dependencies**: Existing Howler.js / Web Audio, React, Playwright/Chromium, Vitest; no new dependency, audio engine, scheduler, renderer, preloader or paid service.
- **Storage**: Existing Local Storage meter state only; previews/measurements in `specs/322-lucky-meter-audio-refinement/evidence/`; temporary downloads and renderer scripts outside the repository.
- **Testing**: Existing Vitest + Testing Library fake-timer suites; Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` OfflineAudioContext (48 kHz stereo) plus entry/complete-entry audio lists and visual helpers.
- **Target Platform**: Existing constrained/entry-level mobile, capable mobile and desktop adaptive plans through the shared core audio scope and resource-readiness hub; key/file counts, adaptive scopes and cue counts stay unchanged.
- **Project Type**: Single Next.js repository; audio derivatives in `public/sounds/`, pure audio data in `app/lib/lucky-meter/`, scheduling in `components/DailyResonance.tsx`.
- **Performance Goals**: Minimal asset changes; percentage derivative remains 829,124 bytes; new burn derivative is 60,020 bytes; old 39,984-byte legacy MP3 remains on disk, so production output grows by about 20 KB; no runtime DSP or new load work; build stays far below 495 MiB.
- **Constraints**: Preserve all visuals, storyboard timings, `STORYBOARD_TIMING`, percentage values, celebration visuals, navigation, screenshot baselines, adaptive scopes, wheel/pour/vessel/writing/arrival cues and Lightning/Fireworks assets/layers; genuine Mixkit recordings only; no runtime hotlinks; Prettier only on changed supported files.
- **Scale/Scope**: 2 replacement audio derivatives (`lucky-meter-percentage-counter.wav` added under a versioned filename and old `lucky-meter-percentage-motion.wav` removed, `lucky-meter-meteor-burn.wav` added; legacy `mixkit-meteor.mp3` retained unreferenced), updated `audio.js` source mapping/comment and `event-audio.js` cue volume/comment, updated source docs, Spec 320 evidence note, Spec 322 artifacts/evidence/previews, updated tests/visual helpers/workbench gzip estimate, Memory Bank and one PR.

## Constitution Check

- **Single source of truth**: Storyboard owns stage timings; `choreography.js` owns the 6-entry reveal schedule; `event-audio.js` owns layer data; `audio.js` owns sources/scopes; `DailyResonance.tsx` remains the only scheduler/player owner and is unchanged unless a comment needs updating. No competing audio system.
- **Verify before acting**: Live `main` at `814c7fc` inspected; PR #2209 merged at `8531be2`; PR #2210/Spec 321 present; actual production layers, decoded legacy MP3 spectrum, Mixkit listing/licence pages and candidate source WAVs were inspected before choosing derivatives. The legacy burn file was identified as the only Meteor layer with sustained narrowband ringing.
- **Sequence**: specify → plan → tasks → implement; Spec 322 artifacts created before repository code/asset edits.
- **Protect core systems**: No changes to payment, auth, database, deployment, secrets, workflows, dependencies, lockfile, protected governance files, storyboard timings, visuals, screenshot baselines or unrelated audio code.
- **Resource conservation**: Commit only the two required derivatives, source/doc/test/evidence/Memory Bank updates and focused previews; keep temporary downloads/scripts outside Git; do not duplicate Spec 320 previews (the unchanged pour preview is linked from Spec 320); measure cumulative preview accumulation and document it.

## Project Structure

### Documentation (this feature)

```text
specs/322-lucky-meter-audio-refinement/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    ├── measurements.md
    ├── preview-percentage-generation.wav
    ├── preview-reading-sequence.wav
    ├── preview-meteor-shower.wav
    ├── preview-meteor-whoosh.wav
    ├── preview-meteor-sizzle.wav
    ├── preview-meteor-burn-before.wav
    ├── preview-meteor-burn-after.wav
    ├── preview-lightning.wav
    ├── preview-lightning-strike.wav
    ├── preview-lightning-thunder-near.wav
    ├── preview-lightning-thunder-far.wav
    ├── preview-lightning-finale.wav
    ├── preview-fireworks.wav
    ├── preview-fireworks-opening.wav
    ├── preview-fireworks-finale.wav
    ├── preview-firework-launch.wav
    ├── preview-firework-red.wav
    ├── preview-firework-silver.wav
    └── preview-firework-willow.wav
```

### Source Code (repository root)

```text
public/sounds/lucky-meter-percentage-counter.wav         # Mixkit 1053 Ticking counter derivative (9.400 s)
public/sounds/lucky-meter-meteor-burn.wav                # Mixkit 1326 Fast ignition fire derivative (0.680 s)
public/sounds/mixkit-meteor.mp3                          # retained legacy file, unreferenced by Lucky Meter
public/sounds/lucky-meter-instrument-audio-sources.md    # Mixkit 1053 source/licence/edit; percentage cue volume
public/sounds/lucky-meter-cinematic-audio-sources.md     # Mixkit 1326 source/licence/edit; updated meteor map/docs
app/lib/lucky-meter/audio.js                             # meteorBurn source path; updated comments
app/lib/lucky-meter/event-audio.js                       # percentage-motion volume 0.22 + updated comments
app/lib/graphics/experiences.js                          # recomputed widest-scope gzip bytes for 20 files
__tests__/lucky-meter-instrument-audio.test.js           # percentage source/RMS/docs + meteor burn derivative integrity
__tests__/lucky-meter-event-audio.test.js                # meteorBurn source + percentage volume/source assertions
__tests__/lucky-meter-number-transfer.test.js            # percentage layer envelope assertions if volume referenced
__tests__/lucky-meter-event-audio-playback.test.jsx      # playback expectations for percentage volume/source
__tests__/lucky-meter-audio-delivery.test.js             # source path list for meteorBurn and 20-file set
__tests__/lucky-meter-entry-audio.test.js                # only if gzip/file assumptions need updating
__tests__/arrival-breeze-audio.test.js                   # only if source-list wording needs updating
tests/visual/lucky-meter-audio-mix.spec.ts               # new sources, water/legacy-burn absence, meaningful tiers/reading
tests/visual/helpers/lucky-meter-state.ts                # audio file expectation list
tests/visual/lucky-meter-complete-entry.spec.ts          # celebration audio file list
tests/visual/lucky-meter-arrival-entry.spec.ts           # opening/celebration audio pattern
specs/320-lucky-meter-natural-audio/evidence/measurements.md # supersession note + corrected source/level summary
memory-bank/{activeContext,progress,techContext}.md      # durable verified facts
```

**Structure Decision**: Existing single Next.js app, existing Howler/Web Audio stack, existing cue map and OfflineAudioContext test file. No new runtime modules or parallel audio infrastructure.

## Design decisions

### 1. Percentage identity: Mixkit 1053 “Ticking counter”

The owner wants a genuine, subtle, recognizable identity for changing digits, not water, beeps, notifications, repetitive pings or milestone ticks. Mixkit 1053 “Ticking counter” is a real recorded mechanical counter (6.528 s, 16-bit stereo 44.1 kHz WAV, 1,150,504 bytes) with 20 natural mechanical ticks over its active 5.82 s and no electronic beep. Mapping the full active span to the 9.400 s generation window at playback rate 0.62 lowers the ticks into a softer register and yields about 20 natural ticks across the window. The 120 Hz high-pass removes sub-bass handling noise; the 5,000 Hz low-pass softens the high-frequency click edge; the 250 ms fade-in and 0.28 s asset fade-out (inside the unchanged 300 ms cue fade from 9,040 ms) make the entry and settle clean while keeping the final ticks present through the window. Peak normalisation to 0.86 keeps the shipped asset format consistent with the other derivatives.

The lockstep production envelope is unchanged (`fadeInMs: 260`, `fadeOutAtMs: 9040`, `fadeOutMs: 300`, existing 60 ms stop slack), so the cue ends on the 11,300 ms landing frame. The cue volume is calibrated from 0.18 to 0.22 based on measured body RMS, keeping the sparse mechanical transient cue audible during the post-wheel window while staying below the wheel (peak ~0.36), pour (peak ~0.39) and arrival (peak ~0.42). Prototype measurements: asset peak 0.860, asset RMS 0.0287, zero clipped; production cue body window RMS ≈0.0063–0.0068 and peak ≈0.189–0.206; longest below-0.003 gap ≈0.25 s (inside the fade-in), well under 0.4 s; silent after settle. Final numbers are taken from the shipped file and production render.

### 2. Meteor burn replacement: Mixkit 1326 “Fast ignition fire”

The legacy `mixkit-meteor.mp3` is the only Meteor layer with sustained narrowband ringing. Its first 0.2 s carries high-Q resonance at ~1.22 kHz and ~0.88 kHz; at production rates 1.70/0.95 these become prominent short tonal pings. The new Mixkit 1326 “Fast ignition fire” recording (1.089 s, 24-bit stereo 44.1 kHz WAV, 191,912 bytes) is a genuine low-frequency fire ignition thump with immediate onset and no sustained narrowband pitch. Trimming to 0.68 s with a 60 Hz high-pass, 4 ms fade-in, 0.22 s fade-out from 0.46 s and peak 0.72 keeps the burnout short and punchy while preserving the existing layer rates/volumes. The replacement file is `lucky-meter-meteor-burn.wav`; `impactMeteor` (whoosh) and `meteorSizzle` (Mixkit 3023) remain byte-for-byte unchanged. The legacy MP3 stays on disk for traceability but leaves the Lucky Meter sound set and tests.

### 3. Lightning and Fireworks independent audit

Render the complete Lightning sequence (six mixed-depth strikes + depth-delayed thunder + finale strike/thunder) and complete Fireworks 12 s tier (seven alternating red/silver rockets, finale whistle, layered finale boom, spark-bounded willow crackle and stop) from the live production modules. Also render isolated strike/thunder, launch, red, silver, willow and finale-boom cues for owner audition. Compare peak/RMS, relative levels, overlaps, delayed-thunder timing, crackle fade/stop alignment, clipping, active end and tail silence against the Spec 320 baseline and code-derived schedules. Any concrete defect found gets a minimal in-scope fix and test; otherwise assets, layers and timings stay untouched and the audit is recorded.

### 4. Preview and evidence budget

Spec 322 previews are new 48 kHz stereo 16-bit WAVs rendered from the live production map. They cover the six owner-requested items plus isolated Meteor before/after and audited Lightning/Fireworks components; the complete Meteor preview follows a reproducible representative full 12 s production-rule schedule (12 ordinary meteors + finale at 10.1 s). Before committing, measure preview count/bytes and total evidence size to keep the collection proportional; do not duplicate Spec 320 previews or delete historical evidence: the unchanged colour-pour preview is linked from Spec 320 instead of copied. Spec 320 evidence gets a concise supersession section and links; Spec 323 evidence is not touched.

## Implementation verification plan

- Render derivatives with Chromium `OfflineAudioContext` (source decoded at 44.1 kHz, downmixed mono, filters/rate/linear fades, local PCM WAV writer, peak normalisation) into temporary storage; verify RIFF/WAVE headers, mono 44.1 kHz 16-bit, exact duration/bytes/peak/RMS/clipping/fades; copy into `public/sounds/`.
- Render production previews and measurements from the live modules in Chromium `OfflineAudioContext` at 48 kHz stereo, matching the Playwright audio-mix path; verify zero clipped samples and valid RIFF/WAVE headers.
- Update/focused tests and run `pnpm exec prettier --write` / `--check` on changed supported files, focused Vitest suites, `pnpm exec tsc --noEmit`, Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop, clean `pnpm run build` with `.next` + `public` size below 495 MiB, and `SPEC_KIT_BASE_REF=814c7fc... ./freebuff-verify.sh --pre-submit`.
