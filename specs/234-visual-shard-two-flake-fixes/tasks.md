# Tasks: Repair the five retry-only Visual QA shard 2 tests

**Input**: spec.md and plan.md
**Prerequisites**: plan.md and spec.md

## Phase 1: Evidence

- [x] T001 Downloaded the shard 2 job log for run 46209872947 (job 141203235397) and extracted all five first-attempt failures, including their assertion lines and received values.
- [x] T002 Read `components/daily-reset-countdown.js` and `app/lib/daily-reset.js`: one timer per page, every frame recomputed from `Date.now()`, deadline from the local calendar, `Math.ceil` rounding.
- [x] T003 Measured the countdown locally against `next dev`: 22 one-second samples of all three countdowns stayed within 0.25–1.4 s of their own clocks, with one 5.04 s stale sample that cleared on the next tick; all three pages reported `visibility: visible`.
- [x] T004 Reproduced the recorded countdown signature by blocking one page's event loop for 8 s: the countdown read 9.13 s ahead and the next tick restored it to 1.44 s.
- [x] T005 Confirmed the countdown spec passed 4/4 locally on `mobile-390`, and that shard 2 passed on #2068's head `c370775c`, where the countdown modules, the spec and every application file are byte-identical.
- [x] T006 Traced the Suggestion Box timeout to `attachSection`'s `locator.screenshot` stability wait and to `TurnstileField` living inside `#suggestion-box`.
- [x] T007 Traced the skip-link failure to the 160 ms `.skip-link` focus transition polled for a fixed 3 s.
- [x] T008 Traced the Crystal Ball failure to the 700 ms `preRevealPulse` status mapped to a transient class that was already back to the `revealing` class when polling began.
- [x] T009 Traced the pagination failure to the sentinel's 400 px root margin loading two pages after one scroll (offsets 0, 3, 6 with `limit=3`, no duplicate card), not to a duplicate render.

## Phase 2: Implementation

- [x] T010 Rewrite the countdown measurement: read text and clock in one `locator.evaluate`, wait for a fresh tick, assert ≤ 3 s per page and ≤ 2 s between per-page offsets — the original tolerances.
- [x] T011 Re-arm the shared countdown timer for the next whole second with one chained `setTimeout`, keeping one timer, one snapshot and the existing wake-up listeners.
- [x] T012 Replace the section screenshot stability wait with a bounded clip capture that attaches a note when the capture cannot be taken.
- [x] T013 Wait for the skip link's own transition to finish before asserting the unchanged in-viewport geometry.
- [x] T014 Record the Crystal Ball glow phase sequence with a `MutationObserver` installed before the click and assert `preRevealPulse` after `loading`.
- [x] T015 Assert bounded forward paging to 7 cards with page size 3 and offsets `[0, 3, 6]` instead of a fixed count after one scroll.

## Phase 3: Coverage

- [x] T016 Extend `__tests__/daily-reset-countdown.test.js` to require the aligned re-arm, no `setInterval`, and exactly one `setTimeout` in the shared store.

## Phase 4: Verification and handoff

- [x] T017 Run the five specs on their recorded failing projects three times each with `retries: 0`.
- [x] T018 Run the daily-reset unit suite, `tsc --noEmit` and `./freebuff-verify.sh`; record the measured production build size.
- [x] T019 Prove the repairs still fail on a genuinely wrong deadline and on a duplicated page card, then restore.
- [x] T020 Open one regular, non-draft pull request against `main` and hand it to the owner unmerged.
