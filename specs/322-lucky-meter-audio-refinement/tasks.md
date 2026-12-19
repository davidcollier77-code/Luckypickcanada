# Tasks: Lucky Meter percentage identity and Meteor Shower burn refinement

**Input**: Design documents from `specs/322-lucky-meter-audio-refinement/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — update/extend existing unit, delivery, playback and Playwright production-map audio-mix coverage without weakening Meteor/Lightning/Fireworks/reading assertions.

## Phase 1: Setup, audit and specification

- [x] T001 Inspect live `main` (`814c7fc`), merged PR #2209 (`8531be2`), Spec 320/321 state, branch, Spec Kit pointer and repository governance; confirm follow-up Spec 322 and no active duplicate.
- [x] T002 Audit the production map and shipped recordings: isolate `mixkit-meteor.mp3` spectral ringing against whoosh/sizzle and Mixkit candidates; inspect Mixkit 1053/1056/1444 counter candidates and Mixkit 1326/1345 fire candidates; independently measure complete Lightning and Fireworks production mixes and candidate repairs.
- [x] T003 Write `specs/322-lucky-meter-audio-refinement/spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md` and update `.specify/feature.json` before repository code/asset edits.

## Phase 2: Replacement assets and source documentation

- [x] T004 Render `public/sounds/lucky-meter-percentage-motion.wav` from Mixkit 1053 “Ticking counter” (9.400 s mono 44.1 kHz 16-bit, offset 0.02 s, rate 0.62, 120 Hz HP, 5 kHz LP, 250 ms in, 0.28 s asset fade from 9.12 s inside the unchanged 300 ms cue fade, peak 0.86) via Chromium OfflineAudioContext; verify headers/bytes/peak/RMS/clipping/fades/continuity.
- [x] T005 Render `public/sounds/lucky-meter-meteor-burn.wav` from Mixkit 1326 “Fast ignition fire” (0.680 s mono 44.1 kHz 16-bit, 60 Hz HP, 4 ms in, 0.22 s out from 0.46 s, peak 0.72); verify natural low-frequency shape, no sustained narrowband ringing, zero clipped; keep `mixkit-meteor.mp3` on disk unreferenced.
- [x] T006 Update `public/sounds/lucky-meter-instrument-audio-sources.md` and `public/sounds/lucky-meter-cinematic-audio-sources.md` with Mixkit 1053/1326 provider/title/ID/URL/licence/edits, calibrated percentage cue volume, new burn mapping, supersession of water/legacy burn, format/levels and Spec 322 evidence links.
- [x] T007 Update `specs/320-lucky-meter-natural-audio/evidence/measurements.md` with a concise supersession summary/links and corrected facts for the two superseded sources while preserving Spec 320 historical measurements and previews.

## Phase 3: Runtime audio implementation

- [x] T008 Update `app/lib/lucky-meter/audio.js`: point `meteorBurn` to `/sounds/lucky-meter-meteor-burn.wav`, update comments for mechanical-counter percentage and natural fire burnout; preserve 20 keys/20 files, 10 core keys and adaptive scopes.
- [x] T009 Update `app/lib/lucky-meter/event-audio.js`: set `percentage-motion` volume 0.22 with existing envelope/stop timing, update comments for the counter and meteor burn; keep wheel/pour/vessel/writing/arrival/meteor-whoosh/sizzle/Lightning/Fireworks layers unchanged.
- [x] T010 Recompute the widest-scope gzip audio byte estimate in `app/lib/graphics/experiences.js` for the 20-file set and verify no workbench/allowlist changes are needed beyond source naming.

## Phase 4: Tests and visual helpers

- [x] T011 Update `__tests__/lucky-meter-instrument-audio.test.js`: percentage asset exact bytes/format/peak/RMS/continuity/non-water docs; add meteor-burn derivative integrity and Mixkit 1326 docs; assert legacy `mixkit-meteor.mp3` remains on disk but is not a Lucky Meter source.
- [x] T012 Update `__tests__/lucky-meter-event-audio.test.js`, `__tests__/lucky-meter-number-transfer.test.js`, `__tests__/lucky-meter-event-audio-playback.test.jsx`, `__tests__/lucky-meter-audio-delivery.test.js` and related entry/arrival tests for `percentage-motion` volume 0.22, new meteorBurn file path and 20-key/24-cue/6-schedule invariants.
- [x] T013 Update visual helpers/lists (`tests/visual/helpers/lucky-meter-state.ts`, `tests/visual/lucky-meter-complete-entry.spec.ts`, `tests/visual/lucky-meter-arrival-entry.spec.ts`) to replace `mixkit-meteor.mp3` with `lucky-meter-meteor-burn.wav` in the audio expectations.
- [x] T014 Extend `tests/visual/lucky-meter-audio-mix.spec.ts`: update Meteor source assertions to `lucky-meter-meteor-burn.wav` and assert legacy burn/water absent from the production set; keep whoosh/sizzle continuity and all Meteor/Lightning/Fireworks/reading measurement jobs meaningful; ensure reading volume/envelope assertions pass with the new counter asset.

## Phase 5: Previews, evidence, verification and submission

- [x] T015 Render Spec 322 production-map preview WAVs (percentage generation, pour, complete reading, Meteor Shower + isolated whoosh/sizzle/burn before-after, Lightning sequence + isolated strike/thunder, Fireworks complete + opening/finale + isolated launch/red/silver/willow) at 48 kHz stereo 16-bit and write `evidence/measurements.md` with relative levels, clipping, overlaps, durations, tails, audit findings, preview inventory/bytes and limitations.
- [x] T016 Run Prettier write/check on changed supported files, focused and full relevant Vitest suites, `pnpm exec tsc --noEmit`, Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop, clean production build + size strictly below 495 MiB, and `SPEC_KIT_BASE_REF=814c7fc6d3f5ebc46325011f3dfae8940c4cd567 ./freebuff-verify.sh --pre-submit`; fix in-scope failures and record exact results.
- [x] T017 Update spec/plan/tasks/checklist status and durable Memory Bank facts (`activeContext.md`, `progress.md`, `techContext.md`); review full diff/status and QA checker requirements; commit and push branch.
- [x] T018 Open one regular non-draft PR against `main` with complete PR template, exact QA scope JSON paths/purposes, Spec Kit/library/Memory Bank reporting and truthful verification; inspect consolidated report if available, hand off open/unmerged and stop.

## Verification record (2026-12-19)

- **Formatting:** Prettier 3.10.3 `--write` and `--check` PASS on all 20 changed supported JS/JSX/TS/JSON/Markdown files. Four other changed Markdown files (`specs/320-lucky-meter-natural-audio/evidence/measurements.md`, `memory-bank/activeContext.md`, `memory-bank/progress.md`, `memory-bank/techContext.md`) were already Prettier-unclean at base and were edited in place without whole-file formatting to avoid unrelated churn.
- **Focused Vitest:** `pnpm exec vitest run __tests__/lucky-meter-instrument-audio.test.js __tests__/lucky-meter-event-audio.test.js __tests__/lucky-meter-number-transfer.test.js __tests__/lucky-meter-event-audio-playback.test.jsx __tests__/lucky-meter-audio-delivery.test.js __tests__/lucky-meter-entry-audio.test.js __tests__/lucky-meter-welcome-voice.test.js __tests__/arrival-breeze-audio.test.js __tests__/graphics-creative-workbench.test.js` — **9 files / 119 tests PASS** (4.53 s). Covers new asset integrity/provenance, 20 keys/20 files, 10 core keys, 24 cues, 6-entry reveal schedule, percentage volume 0.22 and envelope, meteorBurn path and legacy absence, unchanged wheel/pour/vessel/writing/arrival/Lightning/Fireworks layers, lifecycle/cancellation/hidden-tab/reduced-motion/adaptive tiers and workbench gzip estimate.
- **Typecheck:** `pnpm exec tsc --noEmit` — **PASS** (exit 0).
- **Full Vitest:** `pnpm test` — **169 files / 2,216 tests PASS** (79.34 s). One earlier run failed only `agent-governance-single-source` because `next dev` had auto-modified `AGENTS.md` and `next-env.d.ts`; both generated files were restored to HEAD and the focused governance test (12/12) and full suite then passed.
- **Playwright production audio mix:** `CI=1 pnpm exec playwright test tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop --reporter=line` — **4/4 PASS** (8.7 s) against the clean production build, covering Meteor Shower, Lightning, Fireworks and complete Reading mix jobs. Earlier dev-server run also passed 4/4 in 43.4 s; assertions were updated for the counter/burn without weakening tier or reading bounds.
- **Clean production build:** `rm -rf .next && pnpm run build` — **PASS** (exit 0). `.next` = 418,924,257 B, `public` = 38,767,891 B, combined = **457,692,148 B (436.49 MiB)**, strictly below 519,045,120 B (495 MiB), with 58.51 MiB headroom.
- **Pre-submit gate:** `SPEC_KIT_BASE_REF=814c7fc6d3f5ebc46325011f3dfae8940c4cd567 ./freebuff-verify.sh --pre-submit` — **PASS** (exit 0): diff whitespace clean, Spec 322 artifacts verified, all 445 Python QA-checker tests OK; output contains the pre-existing unrelated `__tests__/hero.test.js` advisory.
- **Previews/evidence:** 20 previews = 20,571,764 B (~19.62 MiB) plus `measurements.md` in `specs/322-lucky-meter-audio-refinement/evidence/` (directory total 20,605,761 B); all 48 kHz stereo 16-bit PCM, valid RIFF/WAVE, zero clipped samples; 35 production jobs measured, zero clipped in every job.
- **Limitations:** no physical speakers/headphones/microphones or real handsets; waveform/offline measurements do not prove subjective sound quality, so owner audition and approval of the previews remain required. Local Node v24.22.1 vs `package.json` engines 26.x. PR-triggered CI checks run only after PR creation and are not claimed as passed here.
