# Tasks: Crystal Ball reading share action

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow the user stories in priority order with exact repository paths.

## Phase 1: Setup and inspection

- [X] T001 Inspect `app/components/CrystalBall/CrystalBall.tsx`, `app/components/CrystalBall/CrystalBall.module.css`, `tests/visual/crystal-ball-interactions.spec.ts`, `tests/visual/crystal-ball.spec.ts`, `tests/visual/impact-map.json` and the selector regression tests in `__tests__/playwright-smart-scheduling.test.js`.
- [X] T002 Create the Spec Kit artifacts in `specs/330-crystal-ball-reading-share/spec.md`, `specs/330-crystal-ball-reading-share/plan.md`, `specs/330-crystal-ball-reading-share/tasks.md` and `specs/330-crystal-ball-reading-share/checklists/requirements.md`, and point `.specify/feature.json` at the feature.

## Phase 2: Foundational

**Purpose**: Establish the shared reading-share data and status without changing existing behaviour.

- [X] T003 Define the canonical Crystal Ball share URL, cancellation detector and reading-share message builder in `app/components/CrystalBall/CrystalBall.tsx`, using normalized `currentFortune` only and no follow-up content.
- [X] T004 Add separate reading-share status state and reset it when a new reading starts in `app/components/CrystalBall/CrystalBall.tsx`, leaving the existing page-share handler and status unchanged.

**Checkpoint**: The share message and state exist without rendering or altering generation, storage or limits.

## Phase 3: User Story 1 - Share a completed reading from the fortune (Priority: P1) MVP

**Goal**: Show a secondary "Share This Reading" button only for a settled, non-empty or restored fortune.

**Independent Test**: Load the Crystal Ball page, verify absence before and during the reading, then verify the button appears after completion and after a refresh restore.

- [X] T005 [US1] Add the conditional "Share This Reading" button, share icon and reading-share status inside the fortune panel in `app/components/CrystalBall/CrystalBall.tsx`, gated on non-empty normalized fortune and idle status.
- [X] T006 [P] [US1] Add restrained bordered button, status wrapper, hover/active/focus styles and reduced-motion overrides in `app/components/CrystalBall/CrystalBall.module.css`, with a 44 px minimum touch target.
- [X] T007 [US1] Extend the main flow in `tests/visual/crystal-ball-interactions.spec.ts` to assert share-button absence before generation and at each loading, pre-reveal, leaf, typing and completion-pulse stage, then visibility after settle and after refresh restore.

## Phase 4: User Story 2 - Share the complete reading message and handle fallbacks (Priority: P1)

**Goal**: Share only the reading with the Lucky Pick Canada introduction, title and canonical URL through native share, clipboard or visible prompt fallback, with quiet cancellation.

**Independent Test**: With deterministic mocked fortunes, exercise native share, clipboard fallback, cancellation and unavailable-clipboard prompt paths.

- [X] T008 [US2] Implement the synchronous click handler in `app/components/CrystalBall/CrystalBall.tsx`: call `navigator.share` directly, fall back to `navigator.clipboard.writeText` with the complete message and URL, show the `window.prompt` and status fallback when clipboard access is unavailable, and treat `AbortError` as a quiet cancellation with no clipboard fallback.
- [X] T009 [US2] Extend `tests/visual/crystal-ball-interactions.spec.ts` with native-share payload assertions (title, Lucky Pick Canada introduction, fortune, canonical URL, excluded follow-up question/answer and no clipboard write), clipboard fallback, `AbortError` cancellation and visible prompt fallback tests using deterministic seeded fortunes.
- [X] T010 [P] [US2] Add the restored-fortune mobile-fit and accessibility test to `tests/visual/crystal-ball.spec.ts` that checks button role/name, 44 px settled target, panel containment and no horizontal overflow in the desktop, mobile-390 and mobile-412 projects.

## Phase 5: User Story 3 - Preserve the Crystal Ball experience and Visual QA coverage (Priority: P2)

**Goal**: Route component changes to the right visual specs, keep unknown paths fail-closed and preserve existing experiences.

**Independent Test**: Run selector regression tests, the Visual QA selector on component paths and existing Crystal Ball specs.

- [X] T011 [US3] Add `app/components/CrystalBall/**` to the Crystal Ball rule in `tests/visual/impact-map.json` without changing shard weights.
- [X] T012 [US3] Add the selector regression test in `__tests__/playwright-smart-scheduling.test.js` for Crystal Ball component paths and fail-closed sibling path handling.
- [X] T013 [US3] Confirm the diff leaves fortune and follow-up generation, storage, restore, daily limits, the top-level page-share button, dependencies and Visual QA shard weights unchanged.

## Phase 6: Polish and verification

- [X] T014 Run focused Vitest suites, TypeScript check, targeted Playwright interaction and visual specs, selector dry run and `git diff --check`; record results and the Prettier limitation for legacy files.
- [X] T015 Update Memory Bank records in `memory-bank/activeContext.md`, `memory-bank/techContext.md` and `memory-bank/progress.md`, assess Spec Kit and Memory Bank accumulation and write the PR record.
- [X] T016 Run `./freebuff-verify.sh --pre-submit`, commit the focused task diff, push the branch and open one regular, non-draft PR per `PR_SUBMISSION.md`.

## Dependencies and execution order

- T003 and T004 block T005 and T008.
- T005 and T006 support T007; T008 supports T009 and T010.
- T011 supports T012; T013 follows all implementation tasks.
- T014 and T016 follow implementation; T015 precedes the PR body.

## Parallel opportunities

- T006 and T010 touch different files and can run alongside the component changes once the behaviour is defined.
- T011 and T012 touch different files.
