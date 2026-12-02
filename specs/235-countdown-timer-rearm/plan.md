# Implementation Plan: Keep the shared countdown timer armed

**Branch**: `freebuff/aac87650d0ca949b03007e3b-countdown-race` | **Date**: 2026-11-29
**Spec**: spec.md
**Base**: `main` (`3edd7a59`)

## Summary

Two defects in one timeout callback are repaired: a callback that has been
superseded can still run and start a second timer chain, and a listener that
throws can prevent the re-arm entirely. The repair is confined to
`components/daily-reset-countdown.js`, its unit test and one clarifying comment
in the countdown spec. Public behaviour is unchanged apart from the two failure
modes disappearing.

## Evidence

A simulation replaced the store's `window.setTimeout`/`clearTimeout` with a queue
and ran the merged logic. A queued task can be executed after `clearTimeout`,
which is what a real browser does with a task it has already queued:

- **Subscribe during `notify()` → 1 pending timer.** `subscribe()` only schedules
  when the listener set grows from 0 to 1, so a new consumer arriving during
  `notify()` does not arm anything on its own; the outer re-arm then sees a
  non-null handle and returns. The review's "second independent timer" does not
  occur on this path.
- **Superseded queued callback → 2 pending timers.** Unsubscribe clears the
  handle, a new subscriber arms a replacement, and the already-queued callback
  then sets `timeoutId = null`, discarding the replacement's handle without
  clearing it, and arms a third chain. Both chains keep firing once per second.
- **Throwing listener → 0 pending timers with one live listener.** The exception
  propagates out of `notify()` and `scheduleTick()` is never reached, so the clock
  never ticks again for that page.

## Design

The callback captures the id it was scheduled under, ignores itself when that is
no longer the tracked timer, and re-arms in a `finally` block:

```js
function scheduleTick() {
  if (timeoutId !== null || listeners.size === 0) return;

  const id = window.setTimeout(() => {
    if (timeoutId !== id) return;

    timeoutId = null;
    try {
      notify();
    } finally {
      scheduleTick();
    }
  }, 1000 - (Date.now() % 1000));

  timeoutId = id;
}
```

- The id check makes a superseded callback a no-op: it neither clears the newer
  handle nor arms a second chain. The guard is exact, not heuristic — the store
  already tracks the single live id.
- `try/finally` restores the `setInterval` property that a subscriber error could
  not stop the timer. The thrown error still propagates to the browser's error
  reporting; only the clock's continuity is guaranteed.
- Nothing else moves: one `setTimeout` call site, the whole-second alignment, the
  single snapshot, and the `focus`/`pageshow`/`visibilitychange` wake-ups are
  untouched, and `timeoutId` is assigned before the callback can run.

`subscribe` becomes a named export so the unit suite can drive the real store
instead of matching its source text. The hook already used it internally.

## Coverage

`__tests__/daily-reset-countdown.test.js` gains a `shared countdown timer re-arm`
block that stubs `window`/`document` with a queue and imports the store fresh per
test:

1. a listener that subscribes a new consumer during a tick still leaves one timer;
2. a superseded callback that the browser already queued leaves one timer, and the
   surviving id is not the superseded one;
3. a throwing listener leaves one timer and the error still surfaces.

The existing assertions (one `setTimeout`, no `setInterval`, whole-second
alignment, the three surfaces using the hook) are unchanged.

## Review findings and dispositions (2026-11-29)

Two inline findings arrived after submission. Both were checked against the code
before anything was changed.

| Finding | Verification | Action |
| --- | --- | --- |
| Graphite, `__tests__/daily-reset-countdown.test.js`: stubs created inside each `it` could leak into the next test's setup window and cause false passes or failures | Probe with a stub-only marker property: a test that stubs and then throws leaves no marker behind, and the next test body sees jsdom's own `window.setTimeout`. `beforeEach`'s `vi.unstubAllGlobals()` runs before every body, so no leaked stub reaches a test — the defect does not reproduce | Adopted the reviewer's structure as hardening anyway: the harness is now built in `beforeEach` and globals are restored in `afterEach` too, so teardown no longer depends on the next test starting |
| DevSkim DS172411 "Review setTimeout for untrusted data" on the new call site | The delay is `1000 - (Date.now() % 1000)` — a number, never a string and never request data, so it cannot carry injectable code. The repository already dispositions this exact rule at 39 other timer call sites, including `components/DailyResonance.tsx` | Applied the same inline disposition at this one call site. The rule, its scope and every other call site are untouched |

## Verification

1. `npx vitest run __tests__/daily-reset-countdown.test.js` — the shared clock and
   the three new re-arm tests.
2. Negative controls: revert the id guard and run test 2 (expects two pending
   timers, fails), revert the `try/finally` and run test 3 (expects none, fails),
   then restore.
3. `npx tsc --noEmit`, then `./freebuff-verify.sh` for the full gate, the unit
   suite and the measured production build against the 495 MiB limit.

## Rollback

The change is confined to the shared countdown store, its unit test and one
comment. Reverting restores the previous callback exactly; no display component,
workflow, shard, baseline or configuration is touched.
