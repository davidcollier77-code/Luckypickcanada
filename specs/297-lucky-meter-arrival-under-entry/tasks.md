---
description: "Task list for the arrival gate under the entry layer"
---

# Tasks: Arrival after the entry layer

**Input**: Design documents from `/specs/297-lucky-meter-arrival-under-entry/`

**Prerequisites**: `plan.md` (required), `spec.md` (required)

**Status**: Implemented and verified.

**Organization**: One user story, one production change, one focused test.

## Phase 1: Baseline

- [x] T001 Record the slow-phone timeline on the production build at 390 × 844, DPR 2, Save-Data 2G, 120 KB/s, 250 ms: reveal 9.8 s, breeze 10.6 s, leaves gone 13.1 s, Start 13.8 s, layer exit 17.0 s (`exit=timeout`).
- [x] T002 Confirm that the destination reveals on its own readiness and that the entry layer stays opaque until the hub settles (`components/DailyResonance.tsx`, `components/LuckyMeterEntryTransition.jsx`).

## Phase 2: Implementation

- [x] T003 Subscribe `DailyResonance` to `subscribeLuckyMeterEntry` and seed the phase from `getLuckyMeterEntryState`.
- [x] T004 Derive `entryCovering` and `arrivalVisible`; use `arrivalVisible` for the leaves' `active`, the stage's `arrival` and the `ARRIVAL_TOTAL_MS` fallback.
- [x] T005 Leave the layer, readiness, `reportLuckyMeterEntryRoute`, `setArrivalReady`, `data-arrival-pending`, the CSS reveal rule and the 340 ms fade untouched.

## Phase 3: Focused test

- [x] T006 Add `__tests__/lucky-meter-arrival-entry-cover.test.jsx` with a controllable entry phase and stubbed stage and leaves.
- [x] T007 Cover the hold while `preparing`, the start at `revealing`, the direct visit at `idle`, and the absence of a revive after the entry ends.
- [x] T008 Assert that the bounded Start fallback does not open during `preparing` and still opens after the introduction is visible.

## Phase 4: Verification

- [x] T009 Run the focused Vitest suite: four tests pass.
- [x] T010 Run `pnpm exec tsc --noEmit`: pass.
- [x] T011 Run the production build, start it and repeat the homepage press on the slow phone profile; capture the first visible meter frame.
- [x] T012 Run `./freebuff-verify.sh --pre-submit` and confirm the build stays strictly below 495 MiB.
- [x] T013 Update `memory-bank/activeContext.md`, `techContext.md` and `progress.md`.
