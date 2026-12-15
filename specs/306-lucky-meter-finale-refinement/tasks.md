# Tasks: Lucky Meter preparation, grounded arrival and finale refinement

**Feature**: `specs/306-lucky-meter-finale-refinement/`

**Input**: `spec.md`, `plan.md`

## Phase 1: Setup and baseline (complete)

- [x] T001 Confirm branch/worktree state, inspect `main`, active branches/PRs, `.specify/feature.json`, Specs 304/288/296/164/199 and current implementations; baseline production build and production entry timings/software-WebGL profile captured; baseline audio peaks/crackle duration measured.
- [x] T002 Create Spec Kit artifacts (`spec.md`, `checklists/requirements.md`, `plan.md`, `tasks.md`) under `specs/306-lucky-meter-finale-refinement/` and point `.specify/feature.json` at this feature.

## Phase 2: Entry critical path (US1)

- [x] T003 Add `entryCritical` metadata derivation to `creativeResourcesFor`/manifest (`experiences.js`, `resource-readiness-manifest.js` version 8) with `lucky-meter-audio` non-gating and visual resources stably ordered before audio (7 critical + 1 deferred of 8).
- [x] T004 Expose `entryCritical` per resource in `snapshotResources` and classify entry-critical vs deferred resources in `entry-readiness.js` so pending/failed/skipped audio never blocks entry while ring/readiness stay honest; legacy snapshots without deferred declarations keep the hub-ended rule.
- [x] T005 Update `LuckyMeterEntryTransition.jsx` diagnostics/labels for critical vs deferred resources while preserving copy, ring, timers, cancellation and retry.
- [x] T006 Guard `playEventCue` in `DailyResonance.tsx` against audio whose Howler state is known and not loaded.
- [x] T007 Extend `__tests__/lucky-meter-entry-readiness.test.js`, `lucky-meter-entry-transition.test.jsx`, `resource-readiness-manifest.test.js`, `resource-readiness.test.js` and audio delivery tests for entry-critical classification, ordering and audio failure/skip non-blocking behavior.

## Phase 3: Grounded flat leaves and organic breeze (US2)

- [x] T008 Refine `app/lib/lucky-meter/arrival-leaves.js`: authored flat foreshortening `0.5–0.66`, perspective size `0.78 + depth*0.32`, rotation `±1.1`, spacing/overlap variation, staggered lift (0–900 ms) with pre-lift outward slide, centre-out drift, rise clearing the full-width phone canvas, stationary hold and existing timing.
- [x] T009 Refine `components/LuckyMeterArrivalLeaves.jsx`: remove the ground pool ellipse, draw tight contact shadows under each foreshortened leaf, blend flatten/tumble during lift, preserve lifecycle/reduced motion.
- [x] T010 Extend `__tests__/lucky-meter-arrival-leaves.test.js`, `lucky-meter-arrival-canvas.test.jsx` and `tests/visual/lucky-meter-arrival-entry.spec.ts` for flat rest composition, no ground pool, stationary hold, staggered outward clearing, viewport coverage; arrival Playwright spec passes on desktop/mobile projects and 360×780 leaf pixel checks.

## Phase 4: Gold-and-white finale and foreground rain (US3)

- [x] T011 Add `app/lib/lucky-meter/firework-finale.js` with authored timing, palettes and shell/golden-rain specs and crackle schedule helper; refine `components/cosmic-event-engine.js` opening vs finale hierarchy, white-gold chrysanthemum, willow streamers, full-width delayed foreground rain, point budgets, actual spark-lifetime tracking, lifecycle cue emission and diagnostics. Finale shells are exempt from the opening live-burst cap so overlapping opening pops never suppress or starve the finale.
- [x] T012 Raise foreground canvas above all result UI layers in `components/CosmicEventStage.jsx` (`z-[50]` + inline `zIndex: 50`, above content `z-20` and dock `z-40`, below entry overlay `z-70`), keeping pointer transparency and far/near architecture; keep constrained/reduced-motion safeguards.
- [x] T013 Add/extend engine and stage tests proving opening vs finale scale/count/size/palette hierarchy, overlapping-opening finale spawning, foreground coverage over result UI regions, pointer transparency, delayed cascade and natural decay within the event duration, plus real-browser audio-mix spec.
- [x] T014 Correct `finale-boom` mix and crackle level in `app/lib/lucky-meter/event-audio.js` from measured peaks while preserving layered boom and opening pops; export crackle lifecycle cue constants excluded from playable cues.

## Phase 5: Finale audio envelope and spark-synced crackle (US4)

- [x] T015 Wire engine-driven crackle fade/stop lifecycle handling, loaded-state guard, visibility/unmount/day-change/replay/reduced-motion cleanup in `components/DailyResonance.tsx`.
- [x] T016 Extend `__tests__/lucky-meter-event-audio.test.js`, `lucky-meter-event-audio-playback.test.jsx` and add envelope/peak coverage (Vitest mix checks + Playwright `lucky-meter-audio-mix.spec.ts` using real Chromium OfflineAudioContext and shipped assets) proving boom > opening pops without clipping and crackle stops with the actual last visible spark.

## Phase 6: QA, documentation and submission

- [x] T017 Run focused Vitest (12 files / 179 tests), `pnpm exec tsc --noEmit`, production build and size measurement (`.next` 432.73 MiB + `public` 33.90 MiB = 466.63 MiB including `.next/cache`; 89.00 MiB excluding cache; <495 MiB), Playwright desktop/tablet/mobile/phone viewports + A17 spec; inspect first-frame/breeze/finale/late-rain captures under `/tmp`; record real results and emulation limits in `spec.md`/`plan.md`.
- [x] T018 Update four core Memory Bank files, Spec Kit tasks/checklist status, run `./freebuff-verify.sh --pre-submit`, review diff, commit, push and open a regular non-draft PR per `PR_SUBMISSION.md`.

## Phase 7: PR #2183 follow-up repairs and verification

- [x] T019 Register `tests/visual/lucky-meter-audio-mix.spec.ts` in `tests/visual/impact-map.json` (Lucky Meter rule and dedicated `public/sounds/**` rule, not the shared UI rule), `tests/visual/shard-plan.json` (10,000 ms entry) and `__tests__/playwright-smart-scheduling.test.js` (24 discovered specs, selection expectations, and sound-vs-checkout/focus regression).
- [x] T020 Clear both trace intervals on `pagehide` in `tests/visual/lucky-meter-complete-entry.spec.ts` and click at the earliest actionable Start for capable/tablet cases without waiting for audio; record live destination `data-audio-ready` at that boundary, assert it settles to `"true"` by reading end (deferred audio is non-gating), and keep overlay-trace critical-resource evidence.
- [x] T021 Repair valid review findings: airborne leaf flutter `scaleY`; fireworks-only point budgets and restored meteor/lightning budgets; post-paint dynamic rendered-lifetime crackle refresh and dispatch with stage hard stop, frozen diagnostics after sparks end and separate dispatched timestamps; critical-only skipped labels; production-sourced layers in the audio-mix spec; regression tests for each.
- [x] T022 Rerun focused Vitest, `tsc --noEmit`, clean production build and size check, full unit suite, production complete-entry desktop tests and audio-mix Playwright; update Spec Kit/Memory Bank/PR description with all changed paths and refreshed verification; push and confirm the current-head PR Verification Report while leaving PR #2183 open and unmerged.
- [x] T023 Repair second-pass review findings: late-frame crackle cue dispatch after the painted step, frozen spark diagnostics with separate dispatched timestamps, earliest-Start audio check without pre-click waiting (eventual readiness asserted after reading), and dedicated sound impact rule; rerun full unit suite (163 files / 2,009 tests), focused Vitest (3 files / 55 tests), `tsc --noEmit`, clean build (417.34 MiB), production complete-entry/audio-mix Playwright (4 passed, 2 project-skipped) and pre-submit verify; push and refresh the PR body/report.
