---
description: "Task list for Lucky Meter render path and arrival bundle"
---

# Tasks: Lucky Meter render path and arrival bundle

**Input**: Design documents from `/specs/289-lucky-meter-performance/`

**Prerequisites**: plan.md (required), spec.md (required)

**Organization**: Tasks are grouped by the approved improvement. They ship as one change; the
phases exist for traceability, not for separate delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = earlier first composition, US2 = Aurora cost, US3 = route split, US4 = preservation

## Phase 1: Setup

- [X] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, the graphics architecture
  docs, the Resource-Readiness Hub, the Memory Bank and the existing Spec 288 artifacts
- [X] T002 Record the production-build baseline with Lighthouse 13.8 mobile and desktop; reproduce
  the reported mobile 53 as 54/54 locally
- [X] T003 Profile the arrival to identify the dominant task; confirm the 3D canvas is the blocker
  and that Preparation (Spec 288) is not the remaining cause

---

## Phase 2: Foundational

**Purpose**: Establish the safe boundaries before changing production code.

- [X] T004 Record the renderer facts: 136 draw calls, 128,612 triangles, 19 programs, 528 × 694
  canvas, MSAA 4×; decide that none of these may change
- [X] T005 Confirm the only shared systems are the graphics runtime and the existing Aurora canvas;
  no new renderer or loop is needed
- [X] T006 Define the comparison method: same production server, same Lighthouse flags, same
  machine, median of repeated runs; analyse metrics as well as the score

---

## Phase 3: User Story 1 — Earlier first composition (Priority: P1) 🎯

- [X] T007 [US1] Defer `createLuckyMeterScene` through two animation frames and a zero-delay timer
  in `components/LuckyMeterStage.jsx`
- [X] T008 [US1] Cancel both frames in effect cleanup next to the existing timer and disposal, so
  Strict Mode cannot leak a context
- [X] T009 [US1] Measure the arrival flow with a clean Playwright context: resting leaves, hidden
  Start, Start ready, no loading screen, finished reading

**Checkpoint**: The first composition paints before the scene task; the authored arrival and Start
are unchanged.

---

## Phase 4: User Story 2 — Aurora cost (Priority: P1)

- [X] T010 [US2] Cache one 256 px radial-gradient sprite per wisp colour and blit it with the
  frame transform, preserving the original endpoints and 128 px mapping
- [X] T011 [US2] Render the Aurora backing store at CSS resolution; keep the other layers' ratios
- [X] T012 [US2] Compare the sprite math with the original: same 1 / 0.4 / 0 falloff, same
  scaled geometry, same effective opacity

**Checkpoint**: Four full-screen gradient evaluations per frame become four image blits; the layer
keeps its authored look.

---

## Phase 5: User Story 3 — Route split (Priority: P2)

- [X] T013 [US3] Replace the static celebration and finale imports with `next/dynamic` and
  `ssr: false` in `components/DailyResonance.tsx`
- [X] T014 [US3] Confirm the initial script total falls and that both components still mount and
  render after Start

**Checkpoint**: The initial route carries only what the arrival needs.

---

## Phase 6: User Story 4 — Preservation and verification (Priority: P1)

- [X] T015 [US4] Run the focused Vitest suites; no regressions
- [X] T016 [US4] Run `pnpm exec tsc --noEmit`; no errors
- [X] T017 [US4] Run the production build; success; record the output size
- [X] T018 [US4] Run the after Lighthouse runs on mobile and desktop; record scores and metrics
- [X] T019 [US4] Review the complete diff for scope, duplicate work, security and accidental visual
  or audio changes
- [X] T020 [US4] Update the Memory Bank and write the Spec 289 evidence
- [X] T021 [US4] Update the three storyboard suites that use fake timers to resolve the two
  `next/dynamic` loaders synchronously, preserving the existing `CosmicEventStage` mock
- [X] T022 [US4] Run the full Vitest suite after the test fix; 150 files and 1,862 tests pass
- [X] T023 [US3] Preload the finale chunk after Start and wait for it before recording the saved
  Spark start or playing its cue, so a late chunk cannot separate audio, saved progress and glyphs
- [X] T024 [US4] Recalculate the reported TBT medians from every valid run and correct the spec,
  evidence, checklist and Memory Bank aggregates

## Dependencies & Execution Order

- T007–T009 (US1) are independent of T010–T012 (US2) and T013–T014 (US3) in source terms, but all
  belong to one deliverable and were measured as one build.
- T015–T020 require all three production changes.
- Owner review owns the merge decision; the implementation never merges itself.

## Implementation Strategy

One build, one PR. The three changes are deliberately small and local; none introduces a new
dependency, asset, loop, registry or renderer. Verification compares the same lab profile before
and after and reports metric ranges, not only the best score.
