# Tasks: Lucky Meter natural recorded sound refinement

**Input**: Design documents from `specs/320-lucky-meter-natural-audio/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — unit, fake-timer component lifecycle and production-map OfflineAudioContext measurements; keep meaningful Meteor/Lightning/Fireworks/reading assertions and add writing-cue coverage.

## Phase 1: Setup, audit and specification

- [x] T001 Inspect live `main` (`ee89a16`), branch state, open PRs, Spec Kit pointer and next valid identifier (320); confirm no active duplicate Lucky Meter audio task.
- [x] T002 Audit all sound sources, triggers, cue layers, legacy shared files, schedule/cleanup code, workbench references and source/licence docs; measure legacy and candidate recordings (Mixkit 3126, 2367, 2369, 1317, 930, 3023, 2405, 2989 and retained assets).
- [x] T003 Write `specs/320-lucky-meter-natural-audio/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before repository code edits.

## Phase 2: Natural assets and source documentation

- [x] T004 Render the eight mono 44.1 kHz 16-bit WAV derivatives with Chromium OfflineAudioContext (percentage motion Mixkit 3126; message write 2367; spark write 2369; vessel full 1317 only; number arrival 930 only; meteor sizzle 3023; lightning strike 2405 new file; silver burst 2989) into `public/sounds/`; delete the retired `lucky-meter-percentage-tick.wav`; verify headers, bytes, durations, peaks, RMS, clipping and fades.
- [x] T005 Update `public/sounds/lucky-meter-instrument-audio-sources.md` (new/changed sources, licences, edits, cue map, removed sources, Spec 320 evidence link), `public/sounds/lucky-meter-cinematic-audio-sources.md` (Mixkit 3023/2405/2989 provenance, derivative table, 20-key/20-file set, updated mix), and `public/sounds/lucky-meter-arrival-audio-sources.md` cross-reference wording.

## Phase 3: Runtime audio implementation

- [x] T006 Update `app/lib/lucky-meter/audio.js`: 20 keys / 20 files, 10 core keys, new `messageWrite`/`sparkWrite`/`percentageMotion` sources, `impactLightning` to `lucky-meter-lightning-strike.wav`, removed keys (`percentageTick`, `segmentOpen`, `dockChime`), updated comments.
- [x] T007 Update `app/lib/lucky-meter/event-audio.js`: 24 cues, remove the eight chime cues, new natural layer mappings/volumes (`percentage-motion` 0.18, `message-write` `messageWrite` 0.12, `spark-write` `sparkWrite` 0.20), keep celebration layers and thunder rules, update `REVEAL_CUE_SOUNDS` to 8 keys and comments.
- [x] T008 Update `app/lib/lucky-meter/choreography.js` (6-entry `getRevealCueSchedule()`, remove accent schedule/time constants and `GENERATION_BEATS` import) and `components/DailyResonance.tsx` (remove `getPercentageCueSchedule` loop, `percentage-land`, `number-depart`, `dock-arrive` calls; preserve all visual timings, message/spark triggers, lifecycle cleanup and sequence guards).
- [x] T009 Update workbench references (`app/lib/graphics/workbench.js`, `components/graphics/WorkbenchAudioPanel.jsx`, `components/graphics/CreativeWorkbench.jsx`, `tests/workbench/workbench-audio-quality.spec.ts`) to surviving cues/defaults, and recompute `app/lib/graphics/experiences.js` widest-scope gzip `bytes` for the 20-file set.

## Phase 4: Tests

- [x] T010 Update `__tests__/lucky-meter-instrument-audio.test.js` for the eight shipped instrument/celebration-adjacent WAVs (exact bytes, durations, peaks, RMS, clipping, motion continuity/fades, new Mixkit docs, legacy shared files retained).
- [x] T011 Update `__tests__/lucky-meter-event-audio.test.js` and `__tests__/lucky-meter-number-transfer.test.js` for 24 cues, removed cues/keys, new sources/layers, percentage motion envelope, 8 reveal keys and 6-entry reveal schedule while preserving storyboard anchors and celebration/thunder assertions.
- [x] T012 Update `__tests__/lucky-meter-event-audio-playback.test.jsx` for new reveal sound list/absent removed sounds, natural motion volume/envelope, message-write/spark-write sources and cleanup, wheel/pour/vessel/arrival order with no ticks, unloaded/failure/hidden/rollover/replacement/unmount paths, and the natural lightning strike source.
- [x] T013 Update delivery/entry/welcome/arrival/workbench unit tests for 20 keys / 20 files, 10 core, constrained 12, balanced/high 20, route 10, all-tier reading coverage and new sources.
- [x] T014 Update visual helpers/patterns (`tests/visual/helpers/lucky-meter-state.ts`, `tests/visual/lucky-meter-arrival-entry.spec.ts`, `tests/visual/lucky-meter-complete-entry.spec.ts`) for 10 opening files, 10 celebration files, new writing/lightning paths and removed chime paths.
- [x] T015 Extend `tests/visual/lucky-meter-audio-mix.spec.ts`: remove tick jobs/windows, add message/spark writing jobs and readingFull message-write layer, update motion/vessel/arrival bounds and source identity assertions, keep/verify meaningful Meteor/Lightning/Fireworks assertions and removed-cue checks; measure final production map.

## Phase 5: Previews, evidence, verification and submission

- [x] T016 Render 13 production-map preview WAVs into `specs/320-lucky-meter-natural-audio/evidence/` (48 kHz stereo 16-bit) and write `evidence/measurements.md` with measurements, before/after comparison, licences, lifecycle/tier coverage and listening limitations.
- [x] T017 Run Prettier write/check on changed supported files, focused and full relevant Vitest suites, `tsc --noEmit`, Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop, production build and size cap below 495 MiB, and `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit`; fix in-scope failures and record exact results.
- [x] T018 Update spec/plan/tasks/checklists, Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`) with verified durable facts; review full diff/status and QA checker requirements; commit and push branch.
- [x] T019 Open one regular non-draft PR against `main` with complete PR template, exact QA scope JSON paths/purposes, Spec Kit/library/Memory Bank reporting and truthful verification; inspect consolidated report if available, hand off open/unmerged and stop.

## Verification record (2026-12-18)

- **Assets and source docs (T004–T005):** eight mono 44.1 kHz 16-bit PCM derivatives rendered with Chromium `OfflineAudioContext`, headers/bytes/durations/peaks/RMS/clipping/fades verified against the render output, copied to `public/sounds/`, and `lucky-meter-percentage-tick.wav` deleted. Provenance/licence/edits/cue map updated in `public/sounds/lucky-meter-instrument-audio-sources.md`, `lucky-meter-cinematic-audio-sources.md` and `lucky-meter-arrival-audio-sources.md` (Mixkit Sound Effects Free License).
- **Prettier:** run with the repository Prettier on all changed supported JS/JSX/TS/JSON files. Check passes on every file that is Prettier-clean at `main`; `components/graphics/CreativeWorkbench.jsx`, `components/graphics/WorkbenchAudioPanel.jsx` and `tests/workbench/workbench-audio-quality.spec.ts` are already unformatted at `main` (`ee89a16`), so they were restored and only their targeted cue/count/volume assertions were changed to avoid unrelated whole-file churn.
- **Focused Vitest:** 9 Lucky Meter/workbench/graphics test files / 116 tests PASS. **Full Vitest:** `pnpm exec vitest run` — 169 files / 2,201 tests PASS (78.51 s, exit 0).
- **TypeScript:** `pnpm exec tsc --noEmit` PASS (exit 0).
- **Production build:** clean `pnpm build` (`rm -rf .next`) PASS (exit 0). `.next` = 418,157,530 B, `public` = 38,703,841 B, total = **456,861,371 B (435.70 MiB)** < 519,045,120 B (495 MiB).
- **Playwright production audio mix:** `CI=1 pnpm exec playwright test tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop --reporter=line` against the production build — **4/4 PASS (8.3 s)** covering Meteor Shower, Lightning, Fireworks and the full reading sequence; earlier dev-server run also passed 4/4. No test assertions were skipped or weakened (silver finale multiplier 2.4× was set from the measured natural silver pop and documented in `evidence/measurements.md`).
- **Pre-submission gate:** `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python checker tests OK; one pre-existing unrelated advisory in `__tests__/hero.test.js`).
- **Previews/evidence:** 13 48 kHz stereo 16-bit production-map preview WAVs and `evidence/measurements.md` in `specs/320-lucky-meter-natural-audio/evidence/`. Measurements do not prove subjective sound quality; owner listening approval is still required.
- **Environment/limitations:** Node v24.22.1 (package declares 26.x), pnpm 10.30.3, headless Chromium; no physical speakers/headphones/real handsets and the owner's video was unavailable. Adaptive-tier and lifecycle coverage comes from unit/component tests, not hardware instrumentation.
- **Post-PR review repairs (PR #2209, 2026-12-18):** Fixed the valid reviewer findings without changing file scope or paths: removed the stale `playEventCue` dependency from `markSparkComplete`; derived Workbench scene cues from `EVENT_CUE_LAYERS` and derived `WORKBENCH_HTML5_CUES` from every catalogue scene cue (restoring `wheelTurn` HTML5 playback for `reactive-crystal`); split message and Spark writing playback coverage so the Spark phase asserts `spark-write` playback and hidden-tab cleanup while active; corrected the fireworks finale-to-silver/red ratio statement in `evidence/measurements.md` to the measured values (2.59× silver peak, 2.66× red peak, 7.12× silver RMS, 2.05× red RMS). Focused Vitest `__tests__/graphics-creative-workbench.test.js` + `__tests__/lucky-meter-event-audio-playback.test.jsx` — 2 files / 49 tests PASS; `pnpm exec tsc --noEmit` PASS; Prettier check PASS on the changed source/test files; `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python tests; same pre-existing unrelated `__tests__/hero.test.js` advisory).
