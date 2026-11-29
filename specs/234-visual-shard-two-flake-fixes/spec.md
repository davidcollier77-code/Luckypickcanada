# Feature Specification: Repair the five retry-only Visual QA shard 2 tests

**Feature Branch**: `freebuff/aac87650d0ca949b03007e3b-visual-flakes`
**Created**: 2026-11-29
**Status**: Implemented — local repair verified; the shared runner is the remaining witness
**Input**: Owner request to open a separate change that repairs the flakiness behind Visual QA shard 2's five retry-only tests, using the recorded failures rather than loosening thresholds, and to say whether any of it points at a real product issue.

## Problem Statement

Visual QA shard 2 (run 46209872947, job 141203235397) passed only on its fourth
attempt, as `5 flaky / 163 passed`: five tests failed first and passed on
Playwright's retry. The recorded failures are not one condition:

| Test | Recorded failure |
| --- | --- |
| `crystal-ball-daily-limit.spec.ts:245` — Card Reveal, Crystal Ball and Lucky Meter read the same local-midnight countdown | `expect(Math.abs(seconds - expectedSeconds)).toBeLessThanOrEqual(3)` → received **20**; earlier attempts failed the cross-page span at 3 s against a 2 s tolerance |
| `homepage-content-refresh.spec.ts:203` — presents the Suggestion Box copy and keeps the form contract intact | test timeout of **120 s** exceeded inside `attachSection` → `locator.screenshot` "waiting for element to be stable" |
| `mobile-accessibility.spec.ts:49` — skip link is keyboard-visible and moves focus to the shared main landmark | `expect.poll(isSettledOnScreen, { timeout: 3_000 })` never became true |
| `crystal-ball-interactions.spec.ts:6` — greeting-led daily fortune, leaf reveal, one context-aware follow-up | `toHaveClass(/ballInnerGlowPreRevealPulse/, { timeout: 3000 })` observed only `ballInnerGlowLoading` |
| `lucky-stories-pagination.spec.ts:123` — the first page is three province stories and scrolling loads the rest | `toHaveCount(6)` received **7** after the first scroll |

Four of the five failures come from how the test observes the page, not from the
page being wrong; the fifth (the screenshot) comes from an artifact helper that
can spend the whole test budget on a third-party widget. The countdown is the
only one whose product behaviour is involved at all, and its failure is a stale
display frame caused by a delayed one-second timer, not a wrong reset time.

## Requirements

- **FR-001** The countdown spec MUST measure each page's countdown against that
      same page's clock, in one evaluator, so three tabs sampled at three
      instants cannot fail on sampling skew alone; the cross-page check MUST
      compare those per-page offsets.
- **FR-002** The countdown spec MUST wait for a frame produced by a tick that just
      ran before sampling, because a starved renderer can leave a frame seconds
      old. The 3 s per-page and 2 s cross-page tolerances MUST NOT be loosened.
- **FR-003** The shared countdown store MUST re-arm its single timer for the next
      whole second, so a callback the browser delivers late re-aligns instead of
      carrying its delay into the following frames. Every frame MUST still be
      computed from `Date.now()`, and displays MUST still share one timer.
- **FR-004** The homepage section artifact helper MUST NOT depend on an element's
      box becoming stable, MUST be bounded in time, and MUST report a skipped
      capture instead of failing the test that it only documents.
- **FR-005** The skip-link assertion MUST wait for the element's own focus
      transition to finish instead of assuming it completes inside a fixed
      window, and MUST still require the link to sit fully inside the viewport.
- **FR-006** The Crystal Ball pre-reveal flash MUST be asserted from the recorded
      sequence of glow phases, not by polling a transient class, and the order
      (loading before the flash) MUST still be enforced.
- **FR-007** The pagination test MUST assert bounded forward paging to the
      province total, exactly once per offset, without pinning how many pages one
      scroll triggers; the loading behaviour and the page size MUST NOT change.
- **FR-008** No product behaviour other than the countdown's tick alignment may
      change, no threshold may be loosened, and no assertion may be deleted.

## Out of Scope

- Changing the Playwright worker count, shard weighting, retries or the dev
  server the workflow starts.
- Making the countdown immune to a stalled event loop. A renderer that is not
  executing cannot paint; the repair bounds how stale a frame can be and makes
  the test measure correctness instead of scheduler promptness.
- Any visual baseline change: no screenshot under `tests/visual/__screenshots__/`
  is touched.
- Any change to the Crystal Ball, Turnstile or map product code.

## Success Criteria

- **SC-001** Each of the five tests passes on its recorded failing project,
  repeatedly, without retries.
- **SC-002** The countdown still fails if a display's deadline is genuinely
  wrong, and the pagination test still fails if a duplicate card, a wrong page
  size, a repeated offset or a leftover "scroll for more" message appears.
- **SC-003** The unit suite still proves one shared countdown timer, now aligned
  to the whole second.
- **SC-004** A section screenshot that cannot be taken is reported as a skipped
  capture and consumes at most 15 s, never the test's budget.
