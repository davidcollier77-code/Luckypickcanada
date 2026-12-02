# Implementation Plan: Repair the five retry-only Visual QA shard 2 tests

**Branch**: `freebuff/aac87650d0ca949b03007e3b-visual-flakes` | **Date**: 2026-11-29
**Spec**: spec.md
**Base**: `main` (`ab8fbe2e`)

## Summary

Five tests failed and passed on retry. Each one is repaired at its own cause:
four take a different kind of observation of the same page, and one (the
countdown) gets both a correct observation and a tighter timer alignment in the
store that all three surfaces already share.

## Design

### 1. Countdown — measure a fresh frame against the page that renders it

The display recomputes `formatDailyResetRemaining(getDailyResetState(new
Date(now)).remainingMs)` from `Date.now()` on every one-second tick
(`components/daily-reset-countdown.js`), and `app/lib/daily-reset.js` builds the
deadline from the visitor's local calendar, so the value cannot accumulate error
and a wrong deadline would be hours off, not 20 s.

The recorded failures came from the measurement:

- three tabs were read in sequence and compared against a clock read afterwards
  on one of them, so a gap between the reads entered the result;
- `HH:MM:SS` is rounded up to the next second, so even a perfect sample can sit
  up to one second from `Math.round(midnight - now)`;
- a renderer that has not run its timer shows a frame that is seconds old. On
  this machine, 22 one-second samples of all three countdowns stayed within
  0.25–1.4 s of their own clocks with one 5.04 s stale sample that cleared on the
  next tick, and blocking one page's event loop for 8 s produced exactly the
  recorded signature: 9.13 s ahead, restored to 1.44 s by the next tick.

So the spec now reads the text and `Date.now()` in one `locator.evaluate`, waits
for the text to change (proof that a tick just painted), then samples again and
asserts the *same* tolerances as before: ≤ 3 s from the page's own clock, and
≤ 2 s between the three per-page offsets. A genuinely wrong deadline still fails;
a frame that was merely late no longer can, because it is not sampled.

The store now re-arms one chained `setTimeout` for the next whole second
(`1000 - (Date.now() % 1000)`) instead of a blind `setInterval`, so a late
callback re-aligns immediately and a stale frame is bounded at one interval.
Public behaviour is unchanged: one timer per page, subscribers share the same
snapshot, `focus`/`pageshow`/`visibilitychange` still force a wake-up.

### 2. Suggestion Box — capture a clip, not a stable box

`attachSection` used `locator.screenshot({ animations: 'disabled' })`, which
waits for the element's box to stop changing and has no bounded wait of its own.
`#suggestion-box` contains `TurnstileField`, whose third-party frame keeps
resizing while the challenge script is unavailable in CI, so the wait ran until
the 120 s test timeout. The helper now takes `page.screenshot({ clip })` of the
section's box with a 15 s bound, and attaches a note instead of failing when the
capture cannot be taken. The artifact is still produced; a diagnostic capture can
no longer consume the test.

### 3. Skip link — wait for the transition, not for 3 s

`.skip-link` slides in with `transition: transform 160ms ease`
(`themes/default/a11y.css`). The test polled the settled geometry for 3 s, which
turns a late frame into a failure. It now reads the element's own
`getAnimations()` and requires the transition to have finished *and* the geometry
to be inside the viewport, with a 15 s ceiling. The geometric requirement is
unchanged.

### 4. Crystal Ball — record the phase sequence

The pre-reveal flash is the `preRevealPulse` status for 700 ms
(`app/components/CrystalBall/CrystalBall.tsx`), mapped to
`ballInnerGlowPreRevealPulse`. Polling that class with a 3 s timeout can start
after the flash ended, which is what the recorded log shows: the glow was already
back to `ballInnerGlowLoading` (the `revealing` phase reuses that class). The
spec now installs a `MutationObserver` on the glow element before the click and
asserts the recorded sequence contains `preRevealPulse` after `loading`. No
product code changes.

### 5. Pagination — assert bounded forward paging

The sentinel observes with `rootMargin: '400px 0px'`
(`app/lucky-map-of-canada/lucky-map-of-canada.js`), so after the first scroll
the feed can load the next page and still be within the margin, at which point it
loads the following page too. That is why 3 cards became 7 rather than 6: the
requests were `offset=0`, `3` and `6`, each `limit=3`, with no duplicate card.
The test now waits for progress past 3, then scrolls until the total reaches 7,
and keeps every real requirement: page size 3, offsets `[0, 3, 6]`, no repeated
rendered card, no cross-province card, and no further request after the feed is
settled.

## Verification

1. Focused Playwright runs of all five specs on their recorded failing projects,
   repeated three times each, with `retries: 0` so a pass is a first-attempt pass.
2. `npx vitest run __tests__/daily-reset-countdown.test.js` — the shared-clock
   contract, including the aligned re-arm and one timer.
3. `tsc --noEmit`, then `./freebuff-verify.sh` for the full gate, the unit suite
   and the measured production build.
4. The countdown repair is also proven to still fail on a wrong deadline by
   running it against a deliberately offset expectation locally, and the
   pagination repair against a duplicated card, before being restored.

## Rollback

Every change is confined to the five spec files, the shared countdown store and
its unit test. Reverting them restores the previous test bodies and the blind
interval exactly; no product component, workflow, shard, baseline or
configuration is touched.
