# Tasks: Lucky Meter fixed maple-leaf pointer, dimensional polish and tier-accurate audio

**Spec**: `specs/310-lucky-meter-pointer-render-audio-sync/spec.md`
**Plan**: `specs/310-lucky-meter-pointer-render-audio-sync/plan.md`

## Phase 1: Setup and QA analysis

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, selected `.freebuff/` groups (`audio`, `creation`, `polishing`, `testing`), relevant `.docs/` references, four Memory Bank files, existing Lucky Meter specs (164, 217, 306), impact map, shard plan and smart scheduling tests.
- [x] T002 Inspect the existing Three.js scene, layout, materials, prototype, CSS fallback, audio set, cue map, cosmic engine, finale timing and current tests to confirm ownership and baseline gaps.

## Phase 2: Pointer and dimensional rendering

- [x] T003 Add pointer leaf pose to `METER_LAYOUT.pointer`; update `instrument-prototype.js` to use it and verify the leaf centre on the 225° ray outside the rim and tip alignment with the 7:30 chamber.
- [x] T004 Build the production pointer group in `meter-scene.js` using `buildPointerLeafGeometry`: gold leaf, six veins, curved arm, finial/collar in spout metals and shadow, fixed in `root` as a sibling of the wheel; preserve central decorative leaf.
- [x] T005 Tune `materials.js` and `meter-scene.js` lighting, environment, glass/reflection shaders, selected/non-selected rims and glass alpha for crisp dimensional contrast while preserving palettes, layout, density ladder and 12 s timing.
- [x] T006 Update layout, dimensional-renderer, stage and renderer tests across all three tiers: pointer presence/pose, arm metals, constrained/reduced behavior, stationary/selected alignment and CSS fallback arm.
- [x] T007 Capture and review software-WebGL browser screenshots at desktop and mobile for pointer visibility, pouring alignment and selected colour clarity (temporary captures in `/tmp`, not committed).

## Phase 3: Audio assets, cue map and timing

- [x] T008 Render five trimmed mono WAV derivatives from existing shipped recordings (meteor whoosh, meteor sizzle, silver burst, red firework burst, willow crackle) and verify durations, peaks, RMS and formats.
- [x] T009 Update `audio.js` to the 16-key/17-file set with the new derivatives, immediate electrical arc lightning strike and meteor burn thump; remove cinematic impact from the Lucky Meter set while preserving opening/celebration split.
- [x] T010 Update `event-audio.js` cue layers, gains, rates, meteor layers, thunder envelopes and finale/willow mix; remove stale measured-mix comments; update `DailyResonance.tsx` thunder handling to the 160 ms duplicate guard only.
- [x] T011 Update `cosmic-event-engine.js` to launch the visible finale rocket at the 520 ms lead and dispatch plan beats, queued cues, finale launch and finale spawn in the painted frame; preserve `firework-finale.js` timing helpers.
- [x] T012 Update/add Vitest coverage in event audio, playback, delivery, entry audio, welcome voice and dimensional renderers for the 16-key set, new layers/sources, meteor separation, thunder envelopes/multiple thunders, quick-start recordings and pointer frame.
- [x] T013 Update `tests/visual/helpers/lucky-meter-state.ts`, `lucky-meter-complete-entry.spec.ts` and `lucky-meter-arrival-entry.spec.ts` for the new celebration file list and constrained-entry source.
- [x] T014 Update `public/sounds/lucky-meter-cinematic-audio-sources.md` with derivative edits, existing recording roles, 16-key set, layers/envelopes and measured offline mix.

## Phase 4: Visual QA, previews and scheduling

- [x] T015 Rewrite `tests/visual/lucky-meter-audio-mix.spec.ts` to measure Meteor, Lightning and Fireworks mixes from the production map with OfflineAudioContext, covering peaks, RMS hierarchy, onsets, active ends, clipping and post-stop tails; verify it passes (3 passed).
- [x] T016 Extend `tests/visual/lucky-meter-a17-render-quality.spec.ts` with live pointer/12-chamber attributes and a constrained-phone context; add CSS fallback arm visibility to `lucky-meter-daily-resonance-resume.spec.ts`; verify A17 passes (3 passed) and the fallback test passes.
- [x] T017 Update `shard-plan.json` with measured local upper bounds for the changed specs and extend `playwright-smart-scheduling.test.js` for new sound assets; verify scheduling test passes.
- [x] T018 Generate three audio-only review previews in `specs/310-lucky-meter-pointer-render-audio-sync/evidence/` from the production cue map and record objective peaks; state subjective listening is unverified.

## Phase 5: Final verification, documentation and submission

- [x] T019 Run Prettier on changed supported files, `pnpm exec tsc --noEmit`, focused/full Vitest, production build with measured size < 495 MiB, and `./freebuff-verify.sh --pre-submit`; record exact results.
- [x] T020 Update Spec Kit artifacts, `.specify/feature.json`, four Memory Bank files and health-check notes; revert generated `AGENTS.md`/`next-env.d.ts` changes; review the complete diff.
- [x] T021 Commit, push the feature branch, open a regular non-draft unmerged PR per `PR_SUBMISSION.md` with complete declarations and hand off current checks and limitations.
