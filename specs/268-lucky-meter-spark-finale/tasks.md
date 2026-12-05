---
description: "Task list for the Little Spark finale"
---

# Tasks: The Little Spark Finale

**Feature**: `specs/268-lucky-meter-spark-finale`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the finale's success criteria require automated checks (SC-001…SC-007) and
the repository's established material and layout contracts are unit tests.

**Organization**: Tasks are grouped by user story so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify the branch, working tree and full HEAD SHA, fetch the live base and confirm it is `62d55c89`; confirm the merged receptacle branch is untouched.
- [x] T002 Read the existing finale component, its CSS, the thirty Sparks, the storyboard timings and the affected tests before editing.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish the truth about the current typography before any font decision.

- [x] T003 Verify the rendered font in a real Chromium against the production baseline: platform font per node, the italic faces, the loaded faces and the deliberate Georgia probe. Record the result in `evidence.md`.
- [x] T004 Complete the Spec Kit specify, plan and tasks stages for this feature (this file and its siblings).

**Checkpoint**: The family is proven correct and the gate result is recorded.

---

## Phase 3: User Story 1 — The message is the finale (Priority: P1) 🎯 MVP

**Goal**: One illuminated italic line in the loaded display face at a measured size that preserves responsive composition.

**Independent Test**: Complete a reading at 390 px and 1440 px and inspect the line against the rubric beats.

- [x] T005 [US1] Request the genuine Playfair Display italic cut in `app/fonts.js`, keeping the preload policy unchanged.
- [x] T006 [US1] Collapse `.lucky-sky-writing__text` into one declaration in `app/globals.css` using the measured composition-safe size (`clamp(1.05rem, 1.9vw, 1.42rem)`) and 1.55 line-height; the larger display-scale option was measured and reverted after it broke the viewport composition. Delete the stale duplicate and its out-of-date comment.
- [x] T007 [US1] Confirm the italic cut in the built output: 24 italic `@font-face` rules with real files beside 24 normal ones. The new build's browser platform-font check could not run (workspace loopback unreachable from the automation browser, preview host requires sign-in); the blocker is recorded in `evidence.md` and the rendered check belongs to CI Visual QA.

**Checkpoint**: The line is in the right face, italic and scale, and independently testable.

---

## Phase 4: User Story 2 — Written into a still sky (Priority: P1)

**Goal**: No glyph moves after it is drawn; the tip stays on the writing edge.

**Independent Test**: Sample the first completed word's box at two writing beats at both viewports.

- [x] T008 [US2] Render every started word's glyphs in `components/LuckyMeterSkyWriting.tsx`, revealed ones as `data-state="revealed"` and the rest as `data-state="pending"`, place the tip after the last revealed glyph, and expose `data-revealed` on the finale.
- [x] T009 [US2] Add the glyph state rules and the directional ink-in keyframes to `app/globals.css`: hidden pending glyphs, a 300 ms opacity/transform arrival with no blur filter, and the reserved word box.
- [x] T010 [US2] Keep the storyboard schedule, completion and reduced-motion paths unchanged in `components/LuckyMeterSkyWriting.tsx`.

**Checkpoint**: The line is written into still sky and independently testable.

---

## Phase 5: User Story 3 — The finale closes (Priority: P1)

**Goal**: A drawn gold flourish under the written line, complete before Home and the countdown.

**Independent Test**: In the written state at both viewports, confirm the flourish and that it adds no height.

- [x] T011 [US3] Render the flourish in the written state only in `components/LuckyMeterSkyWriting.tsx` as a decorative, unannounced element.
- [x] T012 [US3] Make the flourish an absolutely positioned stroke inside the finale in `app/globals.css`, drawn from `scaleX(0)` to `scaleX(1)` with its 160 ms delay and 1 000 ms draw, and complete under reduced motion.

**Checkpoint**: The finale closes and independently testable.

---

## Phase 6: User Story 4 — One sky-writing style (Priority: P2)

**Goal**: One rule set, no dead panel selectors, one effective reduced-motion block.

**Independent Test**: Inspect the sky-writing rules and the reduced-motion block.

- [x] T013 [US4] Remove the dead `.lucky-sky-writing__header`, `__rule`, `__rule:last-child`, `__label` and `__quote` rules from `app/globals.css`.
- [x] T014 [US4] Move the sky-writing reduced-motion overrides into one block placed after every sky-writing base rule, so the line and the flourish actually complete under reduced motion.

**Checkpoint**: All four stories work independently.

---

## Phase 7: Verification

- [x] T015 [P] Extend `__tests__/lucky-meter-sky-writing.test.jsx` with the revealed-count contract, the reserved word (pending glyphs present and hidden), the written flourish, one line declaration naming `var(--font-playfair)` and the requested italic cut.
- [x] T016 Run `pnpm exec vitest run __tests__/lucky-meter-sky-writing.test.jsx` (13 passed), then `pnpm run test` (128 files, 1,560 tests passed) and `pnpm exec tsc --noEmit` (clean on TypeScript 7.0.2).
- [x] T017 Run `./freebuff-verify.sh --pre-submit` (passed; one pre-existing advisory finding in `__tests__/hero.test.js`, outside this diff).
- [x] T018 Run `pnpm build` (succeeded) and measure the combined `.next` + `public` size at 454.74 MiB (476,827,648 bytes), strictly below 495 MiB; the measurement includes this workspace's persistent build cache, and CI measures the exact byte total.
- [x] T019 Update `memory-bank/activeContext.md` and `memory-bank/progress.md`, then run `scripts/verify-speckit-task.sh`.
- [x] T020 Open one regular, non-draft PR against `main`, left open and unmerged.
- [x] T021 Render exactly one writing tip in `components/LuckyMeterSkyWriting.tsx` (start, mid-word or after a finished word or revealed space) and assert it at three beats in `__tests__/lucky-meter-sky-writing.test.jsx` (14 tests pass).
- [x] T022 Keep the line at the size that renders today (`clamp(1.05rem, 1.9vw, 1.42rem)`, 1.55 leading) after the display-scale step measured 26 px too tall at 1440 × 900 and 24 px too tall at 844 × 390; the nine selected `lucky-meter-responsive-composition` tests pass on the rebuilt production build.
- [x] T023 Confirm that `__tests__/hero.test.js` is absent from the repository, its history and `origin/main`; the `it.only` finding is a fixture inside `.github/scripts/test_review_pr_changes.py`, so no committed focus exists to remove.
- [x] T024 Align the Spec 268 requirements, plan and evidence, plus the Memory Bank, with the measured final typography; correct the PR scope declaration's empty-list fields without changing rendered behaviour.

---

## Dependencies & Execution Order

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup; blocks every typography change.
- **User Story 1 (Phase 3)**: depends on the gate; independent of the others.
- **User Story 2 (Phase 4)**: depends on the line existing; independent of the flourish.
- **User Story 3 (Phase 5)**: depends on the written state; independent otherwise.
- **User Story 4 (Phase 6)**: depends on all the rules it reorganises.
- **Verification (Phase 7)**: depends on every story.

## Implementation Strategy

Deliver the verified type first (MVP), then the written line, then the closing flourish, then the single
rule set, then verification and one PR. The thirty Sparks, the selection, the history, the timings, the
accessibility, the responsive layout and the 3D scene are not touched.
