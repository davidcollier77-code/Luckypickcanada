# Implementation Plan: Lucky Meter natural recorded sound refinement

**Branch**: `freebuff/6d78ace00b6644be8b78ae04` | **Date**: 2026-12-18 | **Spec**: `specs/320-lucky-meter-natural-audio/spec.md`

**Input**: Feature specification from `specs/320-lucky-meter-natural-audio/spec.md`

## Summary

Refine every Lucky Meter audio stage with genuine licensed recordings and remove the chime/beep cues that make the experience sound artificial. The sound set becomes **20 keys / 20 files** (10 core, 10 celebration) and the cue map **24 playable cues**. Retain the real wheel (Mixkit 2642/2858), pour (1324), arrival wind/rustle (2427/2428), meteor whoosh/burn, red firework burst, willow crackle, launch whistle, finale boom (2994) and thunder rumble (1296), plus the separate Welcome voice. Replace or re-derive:

- `lucky-meter-percentage-motion.wav`: 9.400 s mono 44.1 kHz 16-bit, Mixkit 3126 "Water flowing ambience loop" (excerpt 20.00–29.40 s, 70 Hz high-pass, 250 ms fade-in, 540 ms fade-out from 8.86 s, peak-normalised to 0.86); cue volume 0.18 with the existing envelope/stop timing.
- `lucky-meter-message-write.wav`: 0.800 s, Mixkit 2367 "Writing with a pen on paper" (0.00–0.80 s, 160 Hz high-pass, fades from 0.62 s, peak 0.70); cue volume 0.12, rate 1.
- `lucky-meter-spark-write.wav`: 0.680 s, Mixkit 2369 "Writing scribble on paper" (0.00–0.68 s, 160 Hz high-pass, fades from 0.52 s, peak 0.70); cue volume 0.20, rate 1.
- `lucky-meter-vessel-full.wav`: 0.460 s, Mixkit 1317 "Water bubble" alone (0.00–0.42 s + 40 ms silent tail, 100 Hz high-pass, fades from 0.24 s, peak 0.72); cue volume 0.26 unchanged.
- `lucky-meter-number-arrival.wav`: 2.200 s, Mixkit 930 "Bell of promise" alone (source offset 0.55 s, 4 ms fade-in, fade-out 1.78→2.20 s, peak 0.86); cue volume 0.48 unchanged.
- `lucky-meter-meteor-sizzle.wav`: 1.200 s, Mixkit 3023 "Burning asteroide flyby" (0.95–2.15 s, 90 Hz high-pass, fades from 0.96 s, peak 0.80); existing meteor layer rates/volumes unchanged.
- `lucky-meter-lightning-strike.wav`: 1.600 s new file, Mixkit 2405 "Thunder strike in storm" (0.00–1.60 s, 4 ms fade-in, fade-out 1.10→1.60 s, peak 0.86); `impactLightning` points here, layer volumes/rates unchanged.
- `lucky-meter-silver-burst.wav`: 0.850 s, Mixkit 2989 "Fireworks bang in sky" (0.17–1.02 s, 55 Hz high-pass, fades from 0.74 s, peak 0.62); layer rate/volume unchanged.

Remove `percentageTick` (and its five milestone cues), `number-depart`, `segmentOpen`/`segment-open`, `dockChime`/`dock-arrive`, and delete the now-unused `lucky-meter-percentage-tick.wav`; legacy shared files (`crystal-ball-leaf.*`, `chime-sound.mp3`, `electrical_arc.mp3`, `standard_electrical_arc.mp3`, `mixkit-magical-impact.mp3`) stay for other owners. Simplify `choreography.js` to the 6-entry production reading schedule, remove the removed calls in `DailyResonance.tsx` without changing any visual timer, and include `messageWrite`/`sparkWrite` in `REVEAL_CUE_SOUNDS` cleanup.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, Next.js App Router, existing Node/pnpm workspace (current VM Node 24.22.1; package metadata unchanged).
- **Primary Dependencies**: Existing Howler.js / Web Audio, React, Playwright/Chromium, Vitest; no new dependency, engine, preloader, scheduler or service.
- **Storage**: Existing Local Storage meter state only; no new persistence. Previews/measurements in feature `evidence/`; intermediate renders/downloads in a chat-specific temporary directory outside the repository.
- **Testing**: Existing Vitest + Testing Library fake-timer suites; existing Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` OfflineAudioContext (48 kHz stereo), plus entry/complete-entry audio lists and visual helpers.
- **Target Platform**: Existing constrained/entry-level mobile, capable mobile and desktop adaptive plans through the shared core audio scope and resource-readiness hub.
- **Project Type**: Single Next.js repository; audio derivatives in `public/sounds/`, pure audio data in `app/lib/lucky-meter/`, scheduling in `components/DailyResonance.tsx`.
- **Performance Goals**: Replaced/removed assets keep the opening and celebration sets compact; no per-frame runtime DSP; no new sound instances beyond the existing cue architecture; build remains far below 495 MiB.
- **Constraints**: Preserve all storyboard anchors and visuals; preserve Welcome voice, arrival, seasonal palettes, values and navigation; no global volume raise; no screenshot baseline changes; Prettier only on changed supported files; keep legacy shared recordings on disk.
- **Scale/Scope**: 8 rendered/replaced instrument/celebration assets (one new file, one removed file), updated `audio.js`, `event-audio.js`, `choreography.js`, `DailyResonance.tsx`, `experiences.js` bytes, workbench defaults, docs, tests, Spec Kit artifacts, Memory Bank and one PR.

## Constitution Check

- **Single source of truth**: Storyboard owns stage timings; `choreography.js` owns the surviving reveal cue schedule; `event-audio.js` owns layer data; `audio.js` owns sources/scopes; `DailyResonance.tsx` remains the only scheduler/player owner.
- **Verify before acting**: Live `main` at `ee89a16` inspected (`git status` clean, no open PRs, next Spec Kit identifier 320); production cue map, actual legacy audio files, Mixkit listing items/licence page and candidate WAV measurements inspected before choosing sources; renderer verified the eight derivatives in temporary storage.
- **Sequence**: specify → plan → tasks → implement; artifacts created before repository code changes.
- **Protect core systems**: No changes to payment, auth, database, deployment, secrets, workflows, lockfile, dependencies, protected governance files, storyboard timings, visuals or unrelated audio code.
- **Resource conservation**: Commit only the shipped derivatives, docs, tests, evidence previews and measurements; delete temporary analyzer/render scripts and downloads outside the repository; keep legacy shared files untouched.

## Project Structure

### Documentation (this feature)

```text
specs/320-lucky-meter-natural-audio/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    ├── preview-arrival.wav
    ├── preview-percentage-motion.wav
    ├── preview-reading-sequence.wav
    ├── preview-message-write.wav
    ├── preview-spark-write.wav
    ├── preview-wheel-turn.wav
    ├── preview-wheel-stop.wav
    ├── preview-colour-pour.wav
    ├── preview-vessel-full.wav
    ├── preview-number-arrival.wav
    ├── preview-meteor.wav
    ├── preview-lightning.wav
    ├── preview-fireworks.wav
    └── measurements.md
```

Spec 312 and 313 evidence under `specs/312-...` and `specs/313-...` stay unchanged for baseline comparison.

### Source Code (repository root)

```text
public/sounds/lucky-meter-percentage-motion.wav     # replaced natural water-flow derivative
public/sounds/lucky-meter-message-write.wav         # new real pen/paper derivative
public/sounds/lucky-meter-spark-write.wav           # new real scribble/paper derivative
public/sounds/lucky-meter-vessel-full.wav           # re-derived Mixkit 1317 droplet only
public/sounds/lucky-meter-number-arrival.wav        # re-derived Mixkit 930 bell only
public/sounds/lucky-meter-meteor-sizzle.wav         # replaced Mixkit 3023 fire flyby
public/sounds/lucky-meter-lightning-strike.wav      # new Mixkit 2405 thunder strike
public/sounds/lucky-meter-silver-burst.wav          # replaced Mixkit 2989 firework bang
public/sounds/lucky-meter-percentage-tick.wav       # deleted (no longer used)
public/sounds/lucky-meter-instrument-audio-sources.md
public/sounds/lucky-meter-cinematic-audio-sources.md
public/sounds/lucky-meter-arrival-audio-sources.md  # cross-reference wording updated
app/lib/lucky-meter/audio.js                        # 20 keys / 20 files; 10 core; new sources
app/lib/lucky-meter/event-audio.js                  # 24 cues; removed chimes; new sounds; 8 REVEAL keys
app/lib/lucky-meter/choreography.js                 # 6-entry reveal schedule; no accent schedule
components/DailyResonance.tsx                       # remove removed-cue triggers; keep visual timers
app/lib/graphics/experiences.js                     # recomputed gzip bytes for 20 files
app/lib/graphics/workbench.js                       # surviving scene/HTML5 cues
components/graphics/WorkbenchAudioPanel.jsx         # surviving default cue
components/graphics/CreativeWorkbench.jsx           # API example survives
__tests__/lucky-meter-instrument-audio.test.js      # new asset integrity/docs
__tests__/lucky-meter-event-audio.test.js           # 24 cues, removed cues, new layers/sources
__tests__/lucky-meter-number-transfer.test.js       # 6-entry schedule, removed accents, anchors
__tests__/lucky-meter-event-audio-playback.test.jsx # reading/writing playback/lifecycle updates
__tests__/lucky-meter-audio-delivery.test.js        # 20 keys / 20 files; 10 core
__tests__/lucky-meter-entry-audio.test.js           # constrained 12 / balanced+high 20 / route 10
__tests__/lucky-meter-welcome-voice.test.js         # 20-cue set outside voice
__tests__/arrival-breeze-audio.test.js              # 20-key set note
__tests__/graphics-creative-workbench.test.js       # surviving cue allowlist/default
tests/visual/lucky-meter-audio-mix.spec.ts          # extended natural mix measurements
tests/visual/helpers/lucky-meter-state.ts           # OPENING_AUDIO 10 / CELEBRATION_AUDIO 10
tests/visual/lucky-meter-arrival-entry.spec.ts      # opening patterns/count 10
tests/visual/lucky-meter-complete-entry.spec.ts     # event file list new sources
tests/workbench/workbench-audio-quality.spec.ts     # surviving cue/count references
memory-bank/{activeContext,progress,techContext}.md # durable verified facts
```

**Structure Decision**: Existing single Next.js app, existing Howler/Web Audio stack, existing cue map and OfflineAudioContext test file. No new runtime modules or parallel audio infrastructure.

## Design decisions

### 1. Natural recording sources and derivatives

All eight derivatives are mono 44.1 kHz 16-bit PCM WAVs rendered offline with Chromium `OfflineAudioContext` (source decoded at 44.1 kHz, downmixed to mono, optional high-pass Biquad, linear fade envelope, peak normalisation, local PCM WAV writer). Source downloads stay outside the repository. All new/replacement items are Mixkit recordings under the Mixkit Sound Effects Free License (`https://mixkit.co/license/modal/sfxFree/`, linked from `https://mixkit.co/license/`).

| Local file | Mixkit item | Listing page | Edits | Target peak | Target duration |
| --- | --- | --- | --- | --- | --- |
| `lucky-meter-percentage-motion.wav` | 3126 Water flowing ambience loop | `https://mixkit.co/free-sound-effects/water/` | 20.00–29.40 s, 70 Hz HP, 250 ms in, 540 ms out from 8.86 s | 0.86 | 9.400 s |
| `lucky-meter-message-write.wav` | 2367 Writing with a pen on paper | `https://mixkit.co/free-sound-effects/write/` | 0.00–0.80 s, 160 Hz HP, 5 ms in, 180 ms out from 0.62 s | 0.70 | 0.800 s |
| `lucky-meter-spark-write.wav` | 2369 Writing scribble on paper | `https://mixkit.co/free-sound-effects/write/` | 0.00–0.68 s, 160 Hz HP, 5 ms in, 160 ms out from 0.52 s | 0.70 | 0.680 s |
| `lucky-meter-vessel-full.wav` | 1317 Water bubble | `https://mixkit.co/free-sound-effects/water/` | 0.00–0.42 s + 40 ms silence, 100 Hz HP, 3 ms in, 180 ms out from 0.24 s | 0.72 | 0.460 s |
| `lucky-meter-number-arrival.wav` | 930 Bell of promise | `https://mixkit.co/free-sound-effects/bell/` | source offset 0.55–2.75 s, 4 ms in, 420 ms out from 1.78 s | 0.86 | 2.200 s |
| `lucky-meter-meteor-sizzle.wav` | 3023 Burning asteroide flyby | `https://mixkit.co/free-sound-effects/asteroid/` | 0.95–2.15 s, 90 Hz HP, 12 ms in, 240 ms out from 0.96 s | 0.80 | 1.200 s |
| `lucky-meter-lightning-strike.wav` | 2405 Thunder strike in storm | `https://mixkit.co/free-sound-effects/storm/` | 0.00–1.60 s, 4 ms in, 500 ms out from 1.10 s | 0.86 | 1.600 s |
| `lucky-meter-silver-burst.wav` | 2989 Fireworks bang in sky | `https://mixkit.co/free-sound-effects/fireworks/` | 0.17–1.02 s, 55 Hz HP, 3 ms in, 110 ms out from 0.74 s | 0.62 | 0.850 s |

Measured targets from the temporary renderer: motion 0.86 peak/0.0557 RMS (50 ms body 0.0378–0.1146, ratio 3.03); message write 0.700/0.1060; spark write 0.700/0.0868; vessel full 0.720/0.0877; number arrival 0.860/0.1736; meteor sizzle 0.800/0.1031; lightning strike 0.860/0.2027; silver burst 0.620/0.0512; all zero clipped. Exact byte counts and final metrics will be recorded from the written files in the evidence and tests.

### 2. Cue map, counts and timing

- `audio.js`: 10 core keys in order `wheelTurn`, `wheelStop`, `percentageMotion`, `messageWrite`, `sparkWrite`, `colourPour`, `vesselFull`, `numberArrival`, `arrivalWind`, `arrivalRustle`; 10 celebration keys unchanged in name: `impactMeteor`, `meteorSizzle`, `meteorBurn`, `impactLightning`, `fireworkBurst`, `fireworkBurstAlt`, `willowCrackle`, `fireworkLaunch`, `finaleBoom`, `thunderRumble`. Set = 20 keys / 20 files.
- `event-audio.js`: 24 cues. Survivors/updates:
  - `arrival-breeze` unchanged; `wheel-start`/`wheel-stop` unchanged.
  - `percentage-motion`: `percentageMotion`, rate 1, volume **0.18**, `fadeInMs: 260`, `fadeOutAtMs: 9040`, `fadeOutMs: 300`; ends at 11,300 ms with the existing 60 ms stop slack.
  - `colour-pour` unchanged (rate 1, volume 0.50); `bowl-full` unchanged (rate 1, volume 0.26); `number-reveal` unchanged (rate 1, volume 0.48).
  - `message-write`: `messageWrite`, rate 1, volume **0.12**, jitter 0.03; `spark-write`: `sparkWrite`, rate 1, volume **0.20**, jitter 0.03.
  - Meteor layers unchanged (whoosh rate 1.22/0.50 + sizzle 1.35/0.16; burn 1.70/0.50 + whoosh 1.60/0.16; finale whoosh 0.78/0.92 + sizzle 1.05/0.24; finale impact burn 0.95/0.68 + whoosh 0.90/0.30).
  - Lightning layers unchanged (strike rate 1/0.78; finale rate 0.86/0.96); thunder layers/delays unchanged.
  - Fireworks layers unchanged (launch 1/0.40 jitter 0.04; red burst 1.08/0.55 jitter 0.04; silver 1.22/0.58 jitter 0.04; finale launch 0.76/0.72; willow 1/0.48; finale-boom 1/0.82 + slowed burst 0.72/0.26).
  - Removed cues: `percentage-peak`, `percentage-trough`, `percentage-rise`, `percentage-settle`, `percentage-land`, `number-depart`, `segment-open`, `dock-arrive`.
- `REVEAL_CUE_SOUNDS`: `wheelTurn`, `wheelStop`, `percentageMotion`, `messageWrite`, `sparkWrite`, `colourPour`, `vesselFull`, `numberArrival` (8 keys) so existing cleanup owns the new writing recordings too. `SUSTAINED_EVENT_SOUNDS` unchanged.
- `choreography.js`: remove `PERCENTAGE_CUE_TIMES`, `getPercentageCueSchedule` and the `GENERATION_BEATS` import; `getRevealCueSchedule()` becomes 6 entries: `wheel-start` 1,900, `percentage-motion` 1,900, `wheel-stop` 6,300, `colour-pour` 11,300, `bowl-full` 13,300, `number-reveal` 17,700. Keep storyboard anchors and `getChoreography` unchanged; `GENERATION_BEATS` stays exported in `reveal.js`.
- `DailyResonance.tsx`: remove `getPercentageCueSchedule` import and loop, remove `percentage-land`, `number-depart`, `dock-arrive` calls; keep all visual state/timers, `message-write` trigger at 12,100 ms, `spark-write` trigger, lifecycle cleanup and sequence guards. No visual or timing changes.
- `experiences.js`: recompute widest-scope `bytes` with `zlib.gzipSync` over the real 20-file set; update comment 20 keys / 20 files.
- Workbench: `sky-answers` cue `sparkWrite`; `reactive-crystal` cue `wheelTurn`; scene cues derived from `EVENT_CUE_LAYERS`; `WORKBENCH_HTML5_CUES` covers every catalogue scene cue (`colourPour`, `wheelTurn`, `sparkWrite`) from `LUCKY_METER_SOUND_SOURCES`; default panel cue `wheelTurn`; update comments/references/tests.

### 3. Tests and assertion thresholds

- Instrument assets test: 8 mono 44.1 kHz 16-bit WAVs, exact file sizes/durations/peaks/RMS/clipping, motion continuity/fades, docs contain new Mixkit IDs/titles and no granular/seed claims, legacy shared files still exist.
- Event audio test: 24 cues, removed cue checks (`isEventCue` false / `getCueLayers` empty), new sources (`impactLightning` = `/sounds/lucky-meter-lightning-strike.wav`, no `percentageTick`/`segmentOpen`/`dockChime`), percentage-motion envelope 0.18 ends at 11,300 ms, message/spark layers, 8 reveal cleanup keys, existing celebration layer equalities and thunder logic preserved.
- Schedule test: 6-entry `getRevealCueSchedule()`, every cue has layers, non-decreasing order, removed accent cues absent; beat math (storyboard timing) unchanged.
- Playback/lifecycle test: update `REVEAL_SOUNDS` list (new WAVs, no tick/crystal/chime), assert removed sounds absent; reading test checks wheel+motion at 1,900, detent 6,300, motion fade at 10,940/stop 11,300, pour 11,300, message-write at 12,100, vessel 13,300, arrival 17,720; unloaded test checks missed wheel/motion skipped while later detent/pour play; failure test removes tick; rollover/hidden/unmount replace tick assertions with removed-sound absence and new volume 0.18; lightning test uses `lucky-meter-lightning-strike.wav`; writing layers are cleaned up through existing `REVEAL_CUE_SOUNDS`.
- Delivery/entry/welcome/arrival/workbench tests: 20 keys / 20 files, 10 core, constrained 12, balanced/high 20, route 10; sources updated; workbench default `wheelTurn` and HTML5 preview coverage of every scene cue including `wheelTurn` and `sparkWrite`.
- Visual helper/arrival-entry/complete-entry: opening file list 10, celebration list 10, regex adds `lucky-meter-message-write|lucky-meter-spark-write|lucky-meter-lightning-strike`, removes tick/crystal/chime/electrical_arc; expected opening request count 10; EVENT_CUE_FILES includes lightning strike WAV.
- `tests/visual/lucky-meter-audio-mix.spec.ts`:
  - Remove tick jobs/windows; keep wheelTurn, wheelStop, colourPour, vesselFull (0.46 s, body [0.02,0.35], tail [0.38,0.9], activeEnd ≤0.35), numberArrival (single bell), percentageMotionOnly/percentageOnly (0.18 gain, peak update <0.22, earlyBody >0.006, valleys/gap threshold 0.003, afterSettle 0), readingFull (include message-write at 12.1 s via production `STORYBOARD_TIMING.messageDelayMs`; windows: wheelBody, detent, afterWheelGap >0.004, betweenTicks removed/replaced with `afterWheelMotion` [8.2,9.9] >0.004, landingAndPour, pourBody, messageWrite, vesselFull, afterVesselGap <0.001, beforeArrival <0.001, arrivalBody; no numberDepart/tickRise/tickSettle windows); cancelledAtWheel unchanged; writing jobs (messageWrite, sparkWrite) measured with body/tail/onset/activeEnd; keep meaningful celebration tests with natural sources (update source assertions for lightning strike WAV and sizzle/silver derivatives; thresholds remain as before). Add assertion `EVENT_CUE_LAYERS` lacks removed cues and removed music keys are absent.
  - Expected reading values will be tuned only if the measured final mix reveals a genuine balance problem (document any authored adjustment).

### 4. Previews and evidence

- Render 13 48 kHz stereo 16-bit WAV previews with a temporary script loading the production modules through Vite SSR and Chromium `OfflineAudioContext` (same method as Spec 313); intermediate files stay in the chat-specific `/tmp` directory. Preview list:
  - `preview-percentage-motion.wav` (0–11.8 s, production motion at 1.9 s),
  - `preview-reading-sequence.wav` (0–20.2 s, production 6-cue schedule + message-write at 12.1 s),
  - `preview-arrival.wav` (0–5.9 s, arrival-breeze at production layers/timing),
  - `preview-wheel-turn.wav`, `preview-wheel-stop.wav`, `preview-colour-pour.wav`, `preview-vessel-full.wav`, `preview-number-arrival.wav`, `preview-message-write.wav`, `preview-spark-write.wav`,
  - `preview-meteor.wav` (enter + impact at production relative timing), `preview-lightning.wav` (production strike/thunder delay sequence), `preview-fireworks.wav` (complete 12 s production cue schedule with finale/crackle stop).
- Write `evidence/measurements.md` with methods, formats/bytes/peak/RMS/clipping/duration/tail, reading/celebration windows, before/after source/cue map comparison (quote Spec 312/313 evidence), adaptive/lifecycle coverage and explicit no-listening limitation.

### 5. Verification plan

- Copy rendered assets into `public/sounds/`, delete `lucky-meter-percentage-tick.wav`, verify headers/bytes/RMS.
- Update runtime code, docs, workbench, tests and Spec Kit checklists/tasks.
- Prettier `--write`/`--check` on changed supported files only.
- Focused Vitest suites (instrument, event audio, number transfer/schedule, event playback, delivery, entry, welcome voice, arrival breeze, graphics workbench + any other failures), then full `pnpm exec vitest run` if feasible.
- `pnpm exec tsc --noEmit`.
- Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop (production build per config; uses repository Chromium libs environment). If complete-entry/arrival-entry browser checks are feasible they may be run selectively, otherwise record as not run; visual code is unchanged.
- `pnpm build` and measure `.next` + `public` strictly below 495 MiB.
- `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit`.
- Update Memory Bank with verified durable facts, review full diff, commit, push, open regular non-draft open unmerged PR against `main` with full declarations and QA scope JSON; inspect consolidated report if published and hand off without post-submission edits.
