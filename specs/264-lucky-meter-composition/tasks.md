# Tasks: Lucky Meter Page Composition and Containers

**Feature**: `specs/264-lucky-meter-composition`

## Phase 1 — Composition

- [x] T001 Add the Spec 264 rhythm and edge variables to `.lucky-meter-experience` in `app/globals.css`.
- [x] T002 Reserve the band above the instrument from the viewport height for the finished and idle states on phones.
- [x] T003 Scale the instrument on short phones so both destinations stay inside the viewport.
- [x] T004 Give the written band its boxless field and one padding rhythm.

## Phase 2 — Containers

- [x] T005 Unify the countdown, Home and Share as one chip family (height, radius, hairline, padding).
- [x] T006 Add the `lucky-meter-note` class to the closing block and style it as the same family.
- [x] T007 Confirm no element, hook, text or palette changed.

## Phase 3 — Verification

- [x] T008 Extend `tests/visual/lucky-meter-responsive-composition.spec.ts` with the short-phone fold assertions.
- [x] T009 Run the full unit suite and `tsc --noEmit`.
- [x] T010 Run `./freebuff-verify.sh --pre-submit`.
- [x] T011 Build, measure the production output below 495 MiB and render the composition at 320, 390 and 1440.
- [x] T012 Run the responsive composition suite against the production build.
