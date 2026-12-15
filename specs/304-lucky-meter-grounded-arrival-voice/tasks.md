# Tasks: Grounded Lucky Meter arrival and welcome voice

**Input**: Design documents from `specs/304-lucky-meter-grounded-arrival-voice/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required by the owner request and spec FR-014; tests are listed per story and must be
run before submission.

**Organization**: Tasks are grouped by user story so each story can be verified independently.

## Phase 1: Setup and Spec Kit artifacts

- [x] T001 Create `specs/304-lucky-meter-grounded-arrival-voice/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`, and point `.specify/feature.json` at the new feature directory.
- [x] T002 Produce the locally bundled prerecorded welcome voice `public/sounds/lucky-meter-welcome-voice.wav` with exact wording “Welcome to your Lucky Meter.” and record source, licence, hashes, processing and use in `public/sounds/lucky-meter-welcome-voice-sources.md`.

## Phase 2: Grounded, stationary arrival (US1, US2)

- [x] T003 Fix `app/lib/lucky-meter/arrival-leaves.js`: move every leaf band (`PILE_LAYERS` and `FLANK_BANDS`) into the single foreground ground strip (`GROUND_FLOOR = 0.835`, `GROUND_CEILING = 0.955`), scale mobile leaves by 0.68, update comments, remove resting breath fields/usage while keeping flight sway phase, and return the exact resting pose for `age <= 0` without changing timing constants.
- [x] T004 Extend `__tests__/lucky-meter-arrival-leaves.test.js` for all 34 leaves grounded at desktop and 390×844, 412×915, 360×780 across random seeds; exact stationary hold at multiple timestamps; first-frame settled state; staggered lift, gradual fade, all leaves clear by the storyboard deadline.
- [x] T005 Verify `components/LuckyMeterArrivalLeaves.jsx` needs no timing/renderer change; keep/extend `__tests__/lucky-meter-arrival-canvas.test.jsx` for resting first draw, stationary hold and breeze clearing through the existing canvas harness.

## Phase 3: Welcome voice on committed homepage entry (US3)

- [x] T006 Add lazy, failure-safe welcome voice playback and cleanup to `app/lib/lucky-meter/audio.js` using the existing Howler module/shared context (`unlockAudioContext`) without changing the 14-cue sound set/readiness scope.
- [x] T007 Add the committed `welcomeVoice` option and generation-keyed one-shot latch to `app/lib/lucky-meter/entry-transition.js`; keep `components/LuckyMeterEntryTransition.jsx` untouched and presentation-only.
- [x] T008 Pass `welcomeVoice: true` only from committed click paths in `app/homepage/HomePage.js` (including the click after pointerdown) and `components/ResourceReadiness.jsx`; leave pointerdown/hover/focus/cancel/Start paths silent.
- [x] T009 Extend `__tests__/lucky-meter-entry-transition.test.jsx` and add `__tests__/lucky-meter-welcome-voice.test.js` covering one-shot per entry, duplicate click/remount no-repeat, cancelled/direct/Start silence, asset load/import/play failure safety, and release cleanup.

## Phase 4: Playwright and QA coverage (US4)

- [x] T010 Extend `tests/visual/lucky-meter-arrival-entry.spec.ts`: first visible frame grounded pixel check, stationary hold canvas comparison, breeze lift/clear, and 360×780 custom mobile context alongside desktop/390×844/412×915 projects; update the entry audio request matcher for the welcome voice.
- [x] T011 Add Playwright voice checks in `tests/visual/lucky-meter-arrival-entry.spec.ts`: committed CTA click plays the voice buffer exactly once while the overlay is visible; hover/focus/cancelled press and direct visit remain silent; Start adds no voice play; aborted/404 voice asset does not block transition or audio readiness.

## Phase 5: Verification, documentation and submission

- [x] T012 Run focused Vitest suites, `pnpm exec tsc --noEmit`, focused Playwright arrival spec, production build and `.next` + `public` size measurement vs 495 MiB; record actual results and any limitations.
- [x] T013 Update Memory Bank durable facts (`memory-bank/activeContext.md`, `techContext.md`, `progress.md`), mark Spec Kit tasks/checklist complete and run `./freebuff-verify.sh --pre-submit`.
- [x] T014 Review final diff/status, revert generated dev artifacts, commit, push branch and open a regular non-draft PR with exact QA scope and required declarations; report PR link, SHA and actual results.
