---
description: "Task list for the Spark resume and font resilience"
---

# Tasks: The Spark Resumes

**Feature**: `specs/269-lucky-meter-spark-resume`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the resume, completion and font gate are observable contracts.

**Organization**: Tasks are grouped by user story so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify that `main` contains #2124: the pull request is merged at `2727525a`, and the
      fetched `FETCH_HEAD` is that commit; the stale `origin/main` was not used.
- [x] T002 Read the merged storage, storyboard, writer, lifecycle and tests before editing.
- [x] T003 Provision Node 26.14.0 and pnpm 10.30.3; install the frozen lockfile.

---

## Phase 2: Foundational

**Purpose**: Establish the saved start and the revealed-count edge.

- [x] T004 Persist and validate `sparkStartedAt` in `app/lib/lucky-meter/storage.js` without changing
      the storage version or resetting a legacy payload.
- [x] T005 Add `getSparkRevealedCountAt(schedule, elapsedMs)` to `app/lib/lucky-meter/storyboard.js`.

**Checkpoint**: The start round-trips and the elapsed time maps to one glyph.

---

## Phase 3: User Story 1 — The Spark resumes exactly (Priority: P1) 🎯 MVP

**Goal**: A refresh continues from the exact revealed glyph with no replay.

**Independent Test**: Render the writer with a saved elapsed time and compare the exposed count, the
resumed glyphs and the single tip.

- [x] T006 [US1] Accept `resumedElapsedMs` in `components/LuckyMeterSkyWriting.tsx`, start
      `visibleCount` at the revealed count, and anchor the absolute schedule at the original start.
- [x] T007 [US1] Mark every already-written glyph `data-resumed="true"` with no entrance animation,
      and keep exactly one tip on the edge.
- [x] T008 [US1] Resume from the saved start in `components/DailyResonance.tsx`, save it once at the
      first glyph and pass the elapsed time to the writer.
- [x] T009 [P] [US1] Add the resumed-edge contract to `__tests__/lucky-meter-sky-writing.test.jsx`
      and the schedule mapping to `__tests__/lucky-meter-spark-resume.test.js`.

**Checkpoint**: The resumed line is independently testable.

---

## Phase 4: User Story 2 — The first glyph waits for the real italic (Priority: P1)

**Goal**: The first glyph is written in the genuine italic face without blocking the finale.

**Independent Test**: Exercise the loaded, slow, unsupported, rejected and reduced-motion gate paths.

- [x] T010 [US2] Add the bounded gate and synchronous fast path in
      `app/lib/lucky-meter/font-readiness.js`.
- [x] T011 [US2] Run the gate at the stage completion in `components/DailyResonance.tsx`, inside the
      existing 1,300 ms start delay, with no rejection path.
- [x] T012 [P] [US2] Add the loaded, slow, unsupported, rejected and reduced-motion gate tests to
      `__tests__/lucky-meter-spark-resume.test.js`.

**Checkpoint**: The italic face is settled before the first glyph, and no path blocks the finale.

---

## Phase 5: User Story 3 — Completion and legacy payloads finish exactly once (Priority: P1)

**Goal**: An elapsed window completes once; a legacy payload restarts once; another day's start is
ignored.

**Independent Test**: Seed an elapsed start, a legacy payload and a stale start, and assert the
persisted outcomes.

- [x] T013 [US3] Complete an elapsed start once at mount, clear it and dock Home in
      `components/DailyResonance.tsx`.
- [x] T014 [US3] Restart a legacy payload once and persist its start; ignore a start from another day.
- [x] T015 [US3] Clear the saved start on completion, a new reading and local midnight; keep the
      resumed edge through completion so the finished line stays inert.
- [x] T016 [P] [US3] Add the storage round-trip/clear/corrupt tests, the refresh lifecycle test, the
      completion-inert-prefix regression and the next-unseen-glyph resume boundary.

**Checkpoint**: Completion is idempotent and a saved result can never become an unfinished Spark.

---

## Phase 6: Verification

- [x] T017 Run the four focused suites (55 tests passed).
- [x] T018 Run `pnpm exec tsc --noEmit` (clean).
- [x] T019 Run `pnpm run test` (129 files and 1,572 tests passed).
- [x] T020 Run `SPEC_KIT_BASE_REF=2727525a ./freebuff-verify.sh --pre-submit` (passed; one
      pre-existing advisory fixture finding outside this diff).
- [x] T021 Run `pnpm build` (succeeded) and measure the combined `.next` + `public` at 445.05 MiB
      (466,672,014 bytes), strictly below 495 MiB.
- [x] T022 Update the Memory Bank and run `scripts/verify-speckit-task.sh` (passes in the
      pre-submission gate above).
- [x] T023 Open one regular, non-draft PR against `main`, left open and unmerged.
- [ ] T024 Run the reviewer-feedback loop to merge-readiness.

---

## Dependencies & Execution Order

- **Setup**: no dependencies.
- **Foundational**: depends on Setup; blocks every story.
- **User Story 1**: depends on the saved start and the revealed-count edge.
- **User Story 2**: independent of the resume; shares the lifecycle start.
- **User Story 3**: depends on the start field; independent of the font gate.
- **Verification**: depends on every story.

## Implementation Strategy

Deliver the saved start and the exact resume first (MVP), then the bounded italic gate, then the
completion/legacy paths, then verification and one PR. Spec 270 (DOM/CSS expansion and audio) is
stacked on this PR and is not part of this task list.
