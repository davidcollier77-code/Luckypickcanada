---
description: "Tasks for the Motion integration"
---

# Tasks: Motion Integration

**Input**: Design documents from `/specs/243-motion-integration/`

**Prerequisites**: plan.md and spec.md

**Tests**: Update the reveal's structural guard and add a focused foundation unit test.

## Phase 1: Inspect and decide

- [X] T001 Inspect `package.json`, `pnpm-lock.yaml`, the reveal source and its structural test, Memory Bank, the graphics architecture and the applicable QA checkers.
- [X] T002 Verify the latest stable release and peer ranges on the npm registry, and read the official Motion installation and upgrade guides (14.0 has no breaking changes; `motion` + `motion/react` is the documented path).
- [X] T003 Confirm the only application Motion consumer is `app/lucky-card-reveal.js` and that no other renderer or timeline needs to change.

## Phase 2: Implementation

- [X] T004 Replace the direct `framer-motion` dependency with `motion@^14.14.0` and regenerate the lockfile.
- [X] T005 Add `app/lib/motion.js` with the normalised reduced-motion preference and the reduced-motion-safe entrance helper.
- [X] T006 Switch `app/lucky-card-reveal.js` to `motion/react` and use the foundation for its one-shot entrances without changing timing, delays, easing or markup.
- [X] T007 Update `__tests__/lucky-card-reveal-presentation.test.js` for the new package/import path and helper usage, and add `__tests__/motion-foundations.test.js`.
- [X] T008 Update `.specify/feature.json`, `memory-bank/activeContext.md` and `memory-bank/progress.md`.

## Phase 3: Review and verification

- [X] T009 Review the complete diff for scope, preserved timings, preserved renderers/audio and lifecycle cleanup.
- [X] T010 Run the focused tests, TypeScript check and full `./freebuff-verify.sh`, and record the measured build size. Result: focused Vitest 10/10, full suite 115 files / 1,307 tests, `tsc --noEmit` exit 0, build successful, `.next + public` 422,187,008 bytes (402.63 MiB).
- [ ] T011 Open the dedicated, non-draft pull request for owner review without merging.

## Completion Summary

- **Scope**: dependency swap, import migration, one shared foundation module, one reveal edit, two test files, three Spec Kit artifacts, the feature pointer and two Memory Bank records.
- **Preserved**: every animation duration, delay, easing and sequence value; markup structure; Canvas, audio and confetti systems; Three.js and GSAP ownership.
- **Outstanding**: T011 is the submission step and is performed after this commit.
