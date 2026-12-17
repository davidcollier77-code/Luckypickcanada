# Tasks: Lucky Meter percentage-motion audio polish

**Input**: Design documents from `specs/313-lucky-meter-percentage-motion-audio/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — unit, fake-timer component lifecycle and production-map OfflineAudioContext percentage-only/full-reading measurements; preserve existing celebration/arrival tests.

## Phase 1: Setup and context

- [x] T001 Inspect live `main` (`450e897`), merged Spec 312 cue map and evidence, active branch/PR state, Spec Kit pointer and next identifier; confirm 313 and no duplicate work.
- [x] T002 Analyse production percentage sampling and baseline silent windows; render/measure candidate motion derivative from existing tick (Mixkit 2936); document design rationale and thresholds.
- [x] T003 Write `specs/313-lucky-meter-percentage-motion-audio/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before code edits.

## Phase 2: Motion asset and source documentation

- [x] T004 Render `public/sounds/lucky-meter-percentage-motion.wav` offline with Chromium OfflineAudioContext (mono 44.1 kHz 16-bit, 9.400 s, deterministic granular glass resonance following production movement energy, band-limited, faded, normalized); verify header/duration/bytes/peak/RMS/clipping/continuity and remove temporary renderer.
- [x] T005 Update `public/sounds/lucky-meter-instrument-audio-sources.md` with provenance, Mixkit 2936 licence link, processing details, metrics, new `percentage-motion` cue map row and Spec 313 measurements reference; update `public/sounds/lucky-meter-cinematic-audio-sources.md` to 21-key/22-file summary and 11 opening keys.

## Phase 3: Runtime audio implementation

- [x] T006 Add `percentageMotion` source and core key in `app/lib/lucky-meter/audio.js` (21 keys / 22 files, 11 core keys / 12 files) with updated comments/scopes.
- [x] T007 Add `percentage-motion` layer with 260 ms fade-in, 9,040 ms fade-out start, 300 ms fade-out, volume 0.13 and `percentageMotion` in `REVEAL_CUE_SOUNDS` in `app/lib/lucky-meter/event-audio.js`; update comments and keep five accents + `number-depart` unchanged.
- [x] T008 Add `percentage-motion` at `PERCENTAGE_START_MS` to `getRevealCueSchedule()` in `app/lib/lucky-meter/choreography.js` while keeping `getPercentageCueSchedule()` as the five milestone accents; start `playEventCue('percentage-motion')` alongside wheel-start in the existing 1,900 ms `DailyResonance.tsx` timer.
- [x] T009 Recompute widest-scope gzip byte estimate in `app/lib/graphics/experiences.js` from the real 22-file set; update helper `tests/visual/helpers/lucky-meter-state.ts` and opening-audio patterns/count in `tests/visual/lucky-meter-arrival-entry.spec.ts`.

## Phase 4: Tests and regression coverage

- [x] T010 Update asset integrity tests (`__tests__/lucky-meter-instrument-audio.test.js`) for seventh WAV, continuity/fades, exact bytes and docs/count assertions.
- [x] T011 Update cue-map/schedule tests (`__tests__/lucky-meter-event-audio.test.js`, `__tests__/lucky-meter-number-transfer.test.js`) for 32 cues, `percentage-motion` layer/envelope ending at 11,300 ms, 12-entry schedule, unchanged accents and `number-depart`, 7 reveal cleanup keys.
- [x] T012 Extend fake-timer playback/lifecycle tests (`__tests__/lucky-meter-event-audio-playback.test.jsx`) for motion start/fade/stop, continuation after wheel stop, settle at 11.3 s, unloaded/failing playback safety, hidden-tab, rollover, replacement, unmount, stale callbacks, reduced-motion no-play and fresh reading reset.
- [x] T013 Update delivery/entry/workbench/welcome/arrival tests for 21 keys / 22 files / 11 core / constrained 13 / capable 21 / route 11, explicit all-three-tier coverage including motion, and load failure reporting.
- [x] T014 Extend `tests/visual/lucky-meter-audio-mix.spec.ts` measure helper with threshold/below-threshold longest-gap analysis and motion/percentage-only/full jobs; replace conflicting valley/inter-tick silence assertions with active-window RMS, peaks, clipping, relative loudness, accent distinction, post-wheel continuation, settle, tails, intentional later-stage gaps, no leak and full-reading balance; keep all celebration tests intact; run measure jobs and tune only motion layer if needed.

## Phase 5: Previews, evidence and verification

- [x] T015 Render `specs/313-lucky-meter-percentage-motion-audio/evidence/preview-percentage-motion.wav` and `preview-reading-sequence.wav` from actual production cue map (48 kHz stereo 16-bit); write `evidence/measurements.md` with baseline/after comparison, window table, motion/accent/full metrics, adaptive tiers and automated-vs-listening limitations; keep intermediates in `/tmp` and only two new preview WAVs.
- [x] T016 Run Prettier write/check on changed supported files, focused and full relevant Vitest suites, `tsc --noEmit`, Playwright audio-mix and relevant entry/impact selection checks, production build with size below 495 MiB, and `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73`; fix in-scope failures and record exact results.
- [x] T017 Update `spec.md` status/verification, `plan.md` verification record, `tasks.md` checkboxes, checklist state and Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`) with verified facts; review scope/accumulation and preserve Spec 312 evidence.
- [x] T018 Review full diff, QA checker requirements and `PR_SUBMISSION.md`; update `tests/visual/shard-plan.json` only if audio-mix runtime changed materially; commit, push, open one regular non-draft PR against `main` with exact declarations/QA scope/local results/limitations; leave open and unmerged.
