# Tasks: Lucky Card Reveal magical plasma capture choreography

## Phase 1 — Setup and evidence

- [x] T001 Inspect live production `/reveal`, local `/reveal`, `app/lucky-card-reveal.js`, Spec 327/328, graphics architecture, guard tests and Playwright spec
- [x] T002 Measure existing audio cue envelopes and identify missing plasma tension bed; bundle licensed local Mixkit 904 cue and document source
- [x] T003 Write Spec 329 artifacts and point `.specify/feature.json` at the feature

## Phase 2 — Canvas capture choreography

- [x] T004 Add live card frame + projected flip width helper and perimeter sampler / capture site definitions
- [x] T005 Add `drawPlasmaGather` (core, flowing filaments, probing tendrils) drawn continuously with gather progress/tier scaling
- [x] T006 Add `drawPlasmaCapture` (progressive 12-site hooks, curl fingers, taut tethers, perimeter thread/tracer, final constriction/latch, bounded contact wash)
- [x] T007 Restructure pre-flip Canvas timing so strikes touch the live card perimeter at 0.4 s contact, wrap an oval hugging the live box, and persist attachments; make final strike track the live/projected card through the flip
- [x] T008 Add `drawCaptureRelease` transfer at post-flip start while preserving `drawMoltenBurnout` and its thresholds
- [x] T009 Integrate everything into `renderCanvas` with existing detail/tier scaling, error handling and cleanup

## Phase 3 — Audio synchronization

- [x] T010 Extend `scheduleWebAudio` with optional gain ramp; add plasma-charge cue to preload map, Howls, required keys and Web Audio/Howler schedules
- [x] T011 Re-time impact, shake, final lock, discharge and reveal snap to measured envelopes and milestones in Web Audio and Howler fallback while keeping existing files/volumes/flickers/post-flip arc

## Phase 4 — Tests and QA

- [x] T012 Extend `__tests__/lucky-card-reveal-presentation.test.js` and `__tests__/reveal-audio-delivery.test.js` with capture and audio-sync contracts without weakening existing guards
- [x] T013 Extend `tests/visual/lucky-card-reveal-vfx.spec.ts` with real-flow capture sampling (gather, contact tracking, persistent progressive grip, bounded wash, flip tracking, transfer) and instrumented audio schedule checks
- [x] T014 Run Prettier, focused Vitest, TypeScript and clean production build; measure size < 495 MiB
- [x] T015 Run production Playwright reveal spec on desktop/mobile-390/mobile-412 plus adjacent reveal specs; review captures at all key moments for all tiers; fix defects
- [x] T016 Run `./freebuff-verify.sh --pre-submit`, review full diff, write evidence and Memory Bank updates, commit, push and open regular PR per `PR_SUBMISSION.md`
