# Tasks: Lucky Meter instrument audio identities

**Input**: Design documents from `specs/312-lucky-meter-instrument-audio-identities/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — unit, fake-timer component lifecycle and OfflineAudioContext whole-sequence/individual cue measurements; existing celebration/arrival tests must remain passing.

## Phase 1: Setup and context

- [x] T001 Inspect current repository state, active branches, open PRs, Spec Kit records, the existing Lucky Meter audio/storyboard/reveal/choreography/component files, the Playwright audio-mix spec, workbench source references, QA requirements and existing 16-key/17-file tests; confirm feature 312 is the next identifier and no duplicate spec/implementation exists.
- [x] T002 Analyse existing shipped assets and candidate real recordings; verify sources and Mixkit Sound Effects Free License documentation; record selection rationale and measurements for the six new derivatives.
- [x] T003 Write `specs/312-lucky-meter-instrument-audio-identities/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before implementation.

## Phase 2: Audio assets and source documentation

- [x] T004 Render six mono 44.1 kHz 16-bit PCM derivatives with Chromium OfflineAudioContext into `public/sounds/`: `lucky-meter-wheel-turn.wav` (4.400 s mechanical rotation following dialEase speed curve), `lucky-meter-wheel-stop.wav` (0.34 s mechanical lock), `lucky-meter-percentage-tick.wav` (0.36 s wine-glass tick), `lucky-meter-colour-pour.wav` (2.000 s liquid pour), `lucky-meter-vessel-full.wav` (0.70 s droplet + glass), `lucky-meter-number-arrival.wav` (2.200 s warm bell + low weight + crystal sheen); validate RIFF headers, durations, peaks, RMS and no clipping.
- [x] T005 Write `public/sounds/lucky-meter-instrument-audio-sources.md` documenting every Mixkit item (title, item ID, listing/download URLs, acquisition date, licence verification, edits, duration, peak/RMS/bytes) and update `public/sounds/lucky-meter-cinematic-audio-sources.md` to reference the new 20-key/21-file set without deleting old files used elsewhere.

## Phase 3: Runtime audio implementation

- [x] T006 Export `GENERATION_BEATS` from `app/lib/lucky-meter/reveal.js`; add `PERCENTAGE_CUE_TIMES`, `getPercentageCueSchedule()` and combined `getRevealCueSchedule()` in `app/lib/lucky-meter/choreography.js` derived from storyboard constants; preserve all storyboard anchors.
- [x] T007 Update `app/lib/lucky-meter/event-audio.js` reading cue layers (`wheel-start`, `wheel-stop`, five `percentage-*` cues, `colour-pour`, `bowl-full`, `number-depart`, `number-reveal`), export `REVEAL_CUE_SOUNDS`, and keep `segment-open`, `message-write`, `spark-write`, `dock-arrive`, arrival, meteor, lightning, thunder and firework cues unchanged.
- [x] T008 Update `app/lib/lucky-meter/audio.js` sound sources/core keys to 20 keys / 21 files (6 new reading keys, preserved segmentOpen/dockChime/arrival keys, 10 celebration keys), keep constrained entry = core + finaleBoom + fireworkBurst, update comments and scope truth; update `app/lib/graphics/workbench.js` HTML5 colourPour source and `app/lib/graphics/experiences.js` byte estimate.
- [x] T009 Update `components/DailyResonance.tsx` to schedule percentage milestone cues from `getPercentageCueSchedule()` alongside existing storyboard timers, add sequence generation guard, track reading instances, clear pending audio timers and fade/stop active reading sounds on cancel/replace/rollover/unmount, and keep load-failure skipping and reduced-motion/visual behaviour intact.

## Phase 4: Tests and regression coverage

- [x] T010 Update existing unit expectations for the 20-key/21-file set, 10 core keys, constrained 12-key scope, updated `OPENING_AUDIO`, workbench catalogue and entry/visual filename patterns; keep Meteor, Lightning, Fireworks, arrival and all storyboard anchor assertions intact and unweakened.
- [x] T011 Extend unit tests for beat-derived percentage cue schedule, cumulative cue ordering, reading cue identities/layers/rates/volumes, no forbidden sources and asset WAV header/format validation.
- [x] T012 Extend fake-timer playback/lifecycle tests for reading cue timer order, post-wheel percentage ticks, clean cancellation/replacement/rollover/unmount with no stale delayed callbacks, overlapping playback prevented, load-failed/unloaded cue skipping, and graceful continuation.
- [x] T013 Extend `tests/visual/lucky-meter-audio-mix.spec.ts` `measure()` with analysis windows and add production-map OfflineAudioContext jobs/assertions for wheel rotation, wheel stop, percentage milestones, post-wheel continuation, pour/vessel full, number depart/arrival, full reading sequence (peak/RMS/clipping/active duration/internal gaps/silence windows/overlap), cancelled prefix and constrained-tier equivalent mix; run focused audio-mix spec and fix issues.

## Phase 5: Previews, evidence and verification

- [x] T014 Generate complete reading-sequence preview (`preview-reading-sequence.wav`, 48 kHz stereo 16-bit, ≥20 s) and individual previews (wheel turn, wheel stop, percentage ticks, colour pour, vessel full, number departure, number arrival) from the production cue map into `specs/312-lucky-meter-instrument-audio-identities/evidence/`; verify headers/durations/measurements and document them plus listening/physical-device limitations.
- [x] T015 Run Prettier write/check on changed supported files, focused Vitest suites, `tsc --noEmit`, full Vitest if feasible, Playwright audio-mix (and relevant changed visual checks), production build with `.next` + `public` measured strictly below 495 MiB, and `./freebuff-verify.sh --pre-submit` with correct base ref; fix in-scope failures and record exact results.
- [x] T016 Update `spec.md` status/verification, `plan.md` verification record, `tasks.md` checkboxes, `checklists/requirements.md`, Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`) with durable verified facts; assess accumulation and remove nothing unrelated.
- [x] T017 Review complete diff/status and repository QA checker requirements; update `tests/visual/shard-plan.json` if audio-mix runtime changed materially; re-read `PR_SUBMISSION.md` sections 2 and 4; commit, push and open one regular non-draft PR against `main` with complete declarations and truthful results; leave open/unmerged and report PR link, HEAD SHA and limitations.
