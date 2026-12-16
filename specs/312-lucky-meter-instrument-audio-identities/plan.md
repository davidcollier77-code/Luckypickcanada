# Implementation Plan: Lucky Meter instrument audio identities

**Branch**: `freebuff/1d3fab867e7a15affaf886ff` | **Date**: 2026-12-16 | **Spec**: `specs/312-lucky-meter-instrument-audio-identities/spec.md`

**Input**: Feature specification from `specs/312-lucky-meter-instrument-audio-identities/spec.md`

## Summary

Give the Lucky Meter reading four distinct, coordinated real-recording identities without changing the storyboard or visual meter. Introduce six mono 44.1 kHz 16-bit WAV derivatives (rendered offline with Chromium `OfflineAudioContext` from real Mixkit recordings): a mechanical wheel rotation shaped to the existing `dialEase` spin-up/cruise/run-down profile and a short mechanical lock detent; a restrained wine-glass crystal tick for the five percentage milestones derived from `GENERATION_BEATS`; a 2.000 s liquid pour and a soft droplet-and-glass vessel-full finish; and a layered warm bell / low weight / crystal chime lucky-number arrival, with the existing crystal tick doubled as the soft number departure. Replace the generic reading cues (`buildup`, magic-sparkle `colourPour`) with these keys, extend the core set to 10 keys, preserve all celebration/arrival/message/dock cues, add sequence-generation and reading-instance lifecycle cleanup, and add OfflineAudioContext whole-sequence measurements, lifecycle tests, device-scope tests, previews and documentation.

## Technical Context

- **Language/Version**: JavaScript/TypeScript on Node.js 26.15.0, pnpm 10.30.3; Next.js App Router.
- **Primary Dependencies**: Existing Howler.js / Web Audio, React, Playwright/Chromium, Vitest; no new dependency, engine, preloader, scheduler, renderer or service.
- **Storage**: Existing Local Storage meter state only; no new persistence.
- **Testing**: Vitest + Testing Library fake-timer component tests; existing Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` with OfflineAudioContext (48 kHz stereo) and existing entry/lifecycle/audio suites.
- **Target Platform**: Existing desktop, capable mobile and constrained/entry-level mobile plans; audio prepared through existing resource-readiness hub and core/celebration split.
- **Project Type**: Single Next.js repository; audio derivatives in `public/sounds/`, audio logic in `app/lib/lucky-meter/`, scheduling in `components/DailyResonance.tsx`, tests in `__tests__/` and `tests/visual/`.
- **Performance Goals**: Minimal extra audio bytes (~0.9 MB raw across six WAVs replacing ~0.57 MB raw of two old core files; core file set ~1.4 MB raw); no new runtime work per frame; cue scheduling remains timer-based with existing rAF loop.
- **Constraints**: Preserve all storyboard timings (1,000/900/4,400/9,400/2,000/1,500/2,200/700 ms; percentage start 1,900, wheel end 6,300, percentage end 11,300, pour end 13,300, number pause end 14,800, reveal 17,700), visuals, leaves, reduced motion, Meteor/Lightning/Fireworks/arrival audio, `segmentOpen` other owners, and `app/lib/audio.js`/`LuckyGenerator.tsx` files. Production build must stay below 495 MiB. Prettier only on changed supported files.
- **Scale/Scope**: 6 new audio files, 1 new source documentation file, updates to 4 runtime modules (`audio.js`, `event-audio.js`, `choreography.js`, `reveal.js`), `DailyResonance.tsx`, `workbench.js`, `experiences.js` bytes, tests, spec docs, Memory Bank and one PR.

## Constitution Check

- **Single source of truth**: Storyboard timings stay in `storyboard.js`; generation beat fractions are exported from `reveal.js` (where sampling already defines them); `choreography.js` derives the cue schedule from both. Cue map stays in `event-audio.js`; sound files/scope stay in `audio.js`.
- **Verify before acting**: Current code, storyboard constants, `GENERATION_BEATS`, existing cue map, audio delivery/entry/event tests and Playwright audio-mix helper were inspected before changes; existing 16-key/17-file assumptions and 6-cue schedule tests will be updated explicitly, not bypassed.
- **Implementation sequence**: specify → plan → tasks → implement; artifacts created before code changes.
- **Protect core systems**: No payment, authentication, database, hosting, deployment, workflow, lockfile, dependency, protected governance configuration or unrelated visual/layout changes.
- **Resource conservation**: Six compact WAVs (~0.9 MB raw) and evidence previews only; temporary downloads/scripts stay in `/tmp`; no screenshot collection.

## Project Structure

### Documentation (this feature)

```text
specs/312-lucky-meter-instrument-audio-identities/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    ├── preview-reading-sequence.wav
    ├── preview-wheel-turn.wav
    ├── preview-wheel-stop.wav
    ├── preview-percentage-ticks.wav
    ├── preview-colour-pour.wav
    ├── preview-vessel-full.wav
    ├── preview-number-depart.wav
    ├── preview-number-arrival.wav
    └── measurements.md (or verification record in spec/plan)
```

### Source Code (repository root)

```text
public/sounds/lucky-meter-wheel-turn.wav
public/sounds/lucky-meter-wheel-stop.wav
public/sounds/lucky-meter-percentage-tick.wav
public/sounds/lucky-meter-colour-pour.wav
public/sounds/lucky-meter-vessel-full.wav
public/sounds/lucky-meter-number-arrival.wav
public/sounds/lucky-meter-instrument-audio-sources.md
public/sounds/lucky-meter-cinematic-audio-sources.md   # current set summary updated/linked

app/lib/lucky-meter/audio.js              # 20 keys / 21 files, 10 core keys, updated docs/scope
app/lib/lucky-meter/event-audio.js        # reading cue layers, REVEAL_CUE_SOUNDS export, comments
app/lib/lucky-meter/choreography.js       # derived percentage milestone schedule + combined reveal schedule
app/lib/lucky-meter/reveal.js             # export GENERATION_BEATS
components/DailyResonance.tsx             # percentage cue timers, sequence token, reading audio cleanup
app/lib/graphics/workbench.js             # HTML5 colourPour source updated
app/lib/graphics/experiences.js           # truthful widest-scope bytes estimate

__tests__/lucky-meter-number-transfer.test.js        # schedule/timing/beat derivation
__tests__/lucky-meter-event-audio.test.js            # cue map/reading identity assertions + 26->31 cue count? (check actual count)
__tests__/lucky-meter-event-audio-playback.test.jsx  # reading playback, lifecycle, stale callback, load failure tests
__tests__/lucky-meter-audio-delivery.test.js         # 20 keys/21 files, core/celebration load, failure
__tests__/lucky-meter-entry-audio.test.js            # capable 20, constrained 12 (10 core + finale pair)
__tests__/lucky-meter-welcome-voice.test.js          # 20-key set outside voice
__tests__/arrival-breeze-audio.test.js               # 20-key set note
__tests__/graphics-creative-workbench.test.js        # 20 keys allowlist
tests/visual/lucky-meter-audio-mix.spec.ts           # reading sequence OfflineAudioContext jobs/measurements/windows
tests/visual/helpers/lucky-meter-state.ts            # OPENING_AUDIO updated (11 file paths)
tests/visual/lucky-meter-arrival-entry.spec.ts       # opening audio filename patterns + count 10
tests/visual/shard-plan.json                         # update audio-mix duration note/weight if runtime changes
```

**Structure Decision**: Existing single Next.js app, existing Howler/Web Audio stack, existing cue map and OfflineAudioContext test file. No new modules for audio scheduling; choreography/event-audio remain the single pure data sources.

## Design decisions

### 1. Source selection and derivative rendering

Existing shipped recordings were analysed first: `starship-rail-gun-charge` is an electronic charge-up, `crystal-ball-leaf` is a short metallic/magical twinkle, `mixkit-magic-sparkles` is a sparkle cloud, `button-click` is a UI click, and none is a mechanical wheel, liquid pour, warm bell or restrained crystal counter tick. New real Mixkit recordings under the repository's existing Mixkit Sound Effects Free License are therefore justified:

- **Wheel rotation** — Mixkit 2642 "Noise of spinning rattle": 7.275 s steady physical spinning noise with low crest factor (≈5) and low/mid spectral balance. Render a 4.4 s mono derivative from source offset 0.45 s through a 3.4 kHz low-pass filter, with `playbackRate` automated along the same normalized velocity curve as `dialEase` (spin-up 10%, cruise to 62%, linear run-down 38%; rate mapped 0.14→1.0→0.14) and a gain envelope that rises over the 0.45 s spin-up, holds, then tapers and fades out by 4.400 s. Normalize peak to 0.82. Runtime volume 0.44.
- **Wheel stop** — Mixkit 2858 "Gear metallic lock sound": first 0.34 s, 5.2 kHz low-pass, 2 ms fade-in and 150 ms fade-out from 0.17 s; normalize peak 0.86. Runtime volume 0.46. It is a tight double mechanical lock, 0.3 s active.
- **Percentage tick** — Mixkit 2936 "Wine glass clink": first 0.36 s, 220 Hz high-pass, 1.5 ms fade-in and 160 ms fade-out from 0.19 s; normalize peak 0.82. Played at five rates/volumes for the five visual beats (peak 1.06/0.25, trough 0.86/0.19, rise 0.98/0.22, settle 0.91/0.17, land 0.78/0.26), with no jitter. Number departure reuses the same recording at rate 1.34/volume 0.16 so it is a soft release, not a second arrival.
- **Colour pour** — Mixkit 1324 "Pouring water to glass": 2.000 s excerpt from 0.80 s, 70 Hz high-pass, 25 ms fade-in, fade-out from 1.68 s to 2.00 s; normalize peak 0.78. Runtime volume 0.50. The excerpt starts with immediate liquid texture, has continuous body peaks and a natural taper.
- **Vessel full** — Mixkit 1317 "Water bubble" (0.42 s droplet) layered with Mixkit 2936 "Wine glass clink" at rate 0.72/volume 0.34 starting 15 ms later, 3 ms fade-in, fade-out from 0.42 s to 0.68 s; normalize peak 0.72. Runtime volume 0.26. A soft droplet plus glass resonance marks the full vessel.
- **Lucky number arrival** — Mixkit 930 "Bell of promise" from offset 0.55 s (warm bell body, gain 0.9), Mixkit 619 "Cinematic church bell hit" low-passed at 520 Hz (low weight, gain 0.4) and Mixkit 3109 "Relaxing bell chime" at rate 0.9 (crystal sheen, gain 0.34), mixed over 2.2 s with 4 ms fade-in and fade-out from 1.78 s to 2.20 s; normalize peak 0.86. Runtime volume 0.48. The layers are trimmed so the reveal starts immediately and decays naturally; the result stays below full scale and below the celebration finale.

All six WAVs are mono 44.1 kHz 16-bit PCM written by the same local OfflineAudioContext decoder/renderer approach documented for the existing trimmed derivatives (no DSP library, synthesis or sound generator). Temporary Mixkit downloads stay in `/tmp` and are not committed; derivatives are integrated cues under the documented license.

### 2. Cue map and derived percentage schedule

`reveal.js` exports `GENERATION_BEATS` (existing fractions: `peak: 0.3`, `trough: 0.46`, `rise: 0.62`, `erraticEnd: 0.86`). `choreography.js` computes:

- `PERCENTAGE_CUE_TIMES = { peak: 4720, trough: 6224, rise: 7728, settle: 9984, land: 11300 }` using `PERCENTAGE_START_MS + Math.round(fraction * STORYBOARD_TIMING.percentageMs)` and `PERCENTAGE_END_MS` for land.
- `getPercentageCueSchedule()` returns the five `{cue, atMs}` entries.
- `getRevealCueSchedule()` returns all reveal cues in chronological order: `wheel-start` 1900, `percentage-peak` 4720, `percentage-trough` 6224, `wheel-stop` 6300, `percentage-rise` 7728, `percentage-settle` 9984, `percentage-land` 11300, `colour-pour` 11300, `bowl-full` 13300, `number-depart` 14800, `number-reveal` 17700. This preserves the documented 17,700 ms visual anchor; `DailyResonance`'s existing finish timer keeps its approved +20 ms hand-off.

`event-audio.js` maps the reading cues:

- `wheel-start`: `wheelTurn` rate 1, volume 0.44.
- `wheel-stop`: `wheelStop` rate 1, volume 0.46.
- `percentage-*`: `percentageTick` with the restrained rates/volumes above.
- `colour-pour`: `colourPour` rate 1, volume 0.50.
- `bowl-full`: `vesselFull` rate 1, volume 0.26.
- `number-depart`: `percentageTick` rate 1.34, volume 0.16.
- `number-reveal`: `numberArrival` rate 1, volume 0.48.
- Preserved unchanged: `segment-open`, `message-write`, `spark-write`, `dock-arrive`, `arrival-breeze`, all meteor/lightning/firework/thunder cues. Existing `EVENT_CUE_NAMES` count grows from 26 to 31 (5 new percentage milestone cues; wheel/pour/bowl/depart/reveal names unchanged). `REVEAL_CUE_SOUNDS` exported frozen list of the six reading sound keys for lifecycle cleanup.

### 3. Sound set and preparation scope

`audio.js` sound keys: 10 core keys in order `wheelTurn`, `wheelStop`, `percentageTick`, `segmentOpen`, `colourPour`, `vesselFull`, `numberArrival`, `dockChime`, `arrivalWind`, `arrivalRustle`; followed by the 10 existing celebration keys. 20 keys / 21 files (segmentOpen retains MP3+WAV fallback). `buildup` and the magic-sparkle source leave the Lucky Meter set; their files remain in `public/` and other owners (`LuckyGenerator.tsx`, `app/lib/audio.js`) are untouched. Entry scope: constrained/Save-Data/slow plans prepare 10 core keys + `finaleBoom` + `fireworkBurst` (12 keys); capable plans prepare all 20; route preparation prepares 10 core keys (11 files, 10 requests observed in the browser because the MP3 fallback is preferred). `experiences.js` byte estimate updated to the new widest-scope file set using a documented consistent measure.

### 4. DailyResonance scheduling and lifecycle

- Import `getPercentageCueSchedule()` from `choreography.js`.
- In `beginSequence`, capture a new `sequenceId = ++sequenceGenerationRef.current`; define `scheduleReading(callback, delayMs)` that wraps `schedule` and checks `isMountedRef.current && sequenceGenerationRef.current === sequenceId` before running callbacks (covering `wheel-start`, `wheel-stop`, the four pre-land percentage ticks, land+pour, bowl-full, number-depart and finish; `finish` also double-checks `finished` and sequence token). Schedule `percentage-land` and `colour-pour` together at `PERCENTAGE_END_MS` in the existing lock timer. Schedule percentage milestone ticks via the pure schedule (excluding `percentage-land` handled with the lock frame; `number-reveal` remains in `finish` at `REVEAL_COMPLETE_MS + 20`).
- `clearSequence()` increments `sequenceGenerationRef`, clears timers/rAF and clears pending audio stop timers, then calls `stopReadingAudio()` so pending callbacks and active reading sounds cannot leak into a later reading.
- Track active reading instances in `readingSoundInstancesRef` when `playEventCue` plays a sound in `REVEAL_CUE_SOUNDS`; `stopReadingAudio(fadeMs = 120)` fades each live instance from its live volume to zero and stops it after `fadeMs + 60`, using a separate `readingStopTimersRef` cleared on unmount. Multiple calls are safe; unmount cleanup clears both timer lists and releases the set.
- Extend existing mock/real playback tests for: full reading timer order, post-wheel percentage ticks, cancellation/replacement/rollover/unmount, stale delayed callbacks, load-failed/unloaded cues, and non-overlap on restart.

### 5. Tests and evidence

- Extend `tests/visual/lucky-meter-audio-mix.spec.ts` with `windows` support in the existing `measure()` helper and reading jobs built from production `getRevealCueSchedule()`/`getCueLayers()`/`LUCKY_METER_SOUND_SOURCES`: individual wheel rotation, wheel stop, percentage peaks/land, colour pour, vessel full, number depart, number arrival; combined wheel-only, percentage-only, full 20.2 s reading sequence; cancelled/replaced prefix model; tier-equivalent constrained mix. Assertions cover exact ordering/timings, onset, active ends, peaks, RMS, zero clipping, internal gaps, post-wheel continuation, tails, silence windows, peak/RMS hierarchy and no excessive overlap.
- Extend unit and component tests listed above; keep Meteor/Lightning/Fireworks assertions unchanged and passing.
- Render evidence WAVs from production map via a temporary script importing the production modules and Chromium OfflineAudioContext at 48 kHz stereo 16-bit PCM: whole 20.2 s reading sequence and individual shorter previews. Write measurements and limitations to feature docs.
- Evaluate device profiles through `getLuckyMeterEntrySoundKeys` tests (high, balanced, constrained, Save-Data, slow network) and identical production cue map rendering; state that physical speakers/subjective listening/long thermal audio tests on real phones were not possible here.

## Verification plan

- Prettier `--write` then `--check` on changed supported JS/TS/TSX/JSX files only.
- Focused Vitest on changed suites, then full `pnpm exec vitest run --maxWorkers=8` if feasible.
- `pnpm exec tsc --noEmit`.
- Playwright audio-mix spec (desktop project) against dev or production server, plus changed entry/helper specs where feasible.
- Production build `pnpm build`; measure `.next` + `public` bytes strictly below 495 MiB.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=80267d0...` full 40-char SHA.
- Review complete diff/status, update spec/plan/tasks/memory bank, commit/push/open non-draft PR per second `PR_SUBMISSION.md` read.

## Verification record (2026-12-16)

- **Unit/component:** focused Vitest 9 files / 107 tests PASS; clean full Vitest 164 files / 2,035 tests PASS (86.99 s). `pnpm exec tsc --noEmit` PASS.
- **Formatting:** Prettier `--write` and `--check` PASS on every changed supported file.
- **Offline audio mix:** Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop on the production build PASS 4/4 (7.3 s). Reading test measurements are recorded in `evidence/measurements.md`; full sequence peak 0.4124 with 0 clipped, arrival RMS 0.09001 above pour 0.04434 and wheel 0.06873, wheel stops by 6.3 s (`wheelOnly` active end ≤ 6.70 s, silence 6.72–7.20 s), three percentage ticks after wheel with silent inter-tick gaps, pour 2.0 s with continuous body, cancelled wheel fade model silent after 2.72 s.
- **Entry/arrival checks:** targeted Playwright desktop press-preparation test PASS (`data-audio-ready="true"` on the 360×780 DPR-3 context). The direct-visit audio-window test did not complete locally: `waitForStart` timed out at 60 s with `data-ready="false"` in software WebGL before its audio assertions ran. This is recorded as a local environment limitation, not a pass.
- **Build:** `pnpm build` PASS; `.next` + `public` = 440,399,054 B (420.00 MiB including cache; 92.05 MiB without cache), below the 495 MiB hard limit after removing generated `.next/dev` output from local dev runs.
- **Evidence:** `evidence/preview-reading-sequence.wav` (20.2 s, 48 kHz stereo 16-bit, peak 0.4124, RMS 0.0458, 0 clipped) plus seven shorter previews; `evidence/measurements.md` records files, windows and limitations.
- **Repo gates:** `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=80267d0b561be62f8d34b9ee87602a82183fee44` PASS (exit 0): whitespace check, Spec Kit task-artifact gate and all Python QA-checker regression suites. PR-triggered workflows remain pending.

## Complexity Tracking

No constitution violations. The design adds six documented real-recording derivatives, no new dependency or architecture component, and extends existing pure cue-map, event-playback, delivery/entry and OfflineAudioContext test suites.
