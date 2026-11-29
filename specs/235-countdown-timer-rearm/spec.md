# Feature Specification: Keep the shared countdown timer armed

**Feature Branch**: `freebuff/aac87650d0ca949b03007e3b-countdown-race`
**Created**: 2026-11-29
**Status**: Implemented — local verification recorded in the plan and task list
**Input**: Review 6102646208 on the merged pull request #2070 (Graphite, plus Pullfrog's inline comment on the same callback), reporting a race in the re-arm window of `components/daily-reset-countdown.js`, and a residual-sampling note on the countdown spec.

## Problem Statement

`components/daily-reset-countdown.js` owns the only countdown timer on the page.
`subscribe()` arms it for the first listener, the callback clears `timeoutId`,
notifies every subscriber and calls `scheduleTick()` again for the next whole
second, and the last unsubscribe clears the handle. The module's correctness
claim is exactly one pending timer while listeners exist, so all three surfaces
read one snapshot.

The merged callback is:

```js
timeoutId = window.setTimeout(() => {
  timeoutId = null;
  notify();
  scheduleTick();
}, 1000 - (Date.now() % 1000));
```

Three scenarios were tested against that logic with a queue-driven simulation
(the module's own timer functions replaced by a queue, so a task the browser has
already queued can be run even after `clearTimeout`):

| # | Scenario | Pending timers after | Verdict |
| --- | --- | --- | --- |
| A | A listener subscribes a new consumer during `notify()` | **1** | The review's stated mechanism does not occur: `subscribe()` only schedules on the 0 → 1 transition, and the outer `scheduleTick()` is absorbed by its guard |
| B | The last subscriber leaves and a new one arrives before an already-queued callback runs | **2** | Real: the stale callback nulls the newer handle and arms a second chain, so two ticks per second persist |
| C | A listener throws inside `notify()` | **0** with one live listener | Real: the re-arm is skipped and the clock stops until the page reloads; the previous `setInterval` was immune |

Scenario B was raised by Pullfrog's inline review and scenario C by Graphite's
earlier review on the same pull request. Both break the module's one-timer
guarantee, and the existing unit suite only matched source text, so neither could
be caught.

## Requirements

- **FR-001** The timeout callback MUST capture its own timer id and return without
      effect when it is no longer the tracked timer, so a callback that the
      browser already queued cannot clear a newer handle or arm a second chain.
- **FR-002** The re-arm MUST run even when a listener throws during `notify()`, so
      a failing subscriber cannot leave the shared clock permanently disarmed.
- **FR-003** The store MUST still keep exactly one timer while listeners exist, one
      snapshot for all subscribers, whole-second alignment
      (`1000 - (Date.now() % 1000)`) and the existing `focus`, `pageshow` and
      `visibilitychange` wake-ups. Every frame MUST still be computed from
      `Date.now()`.
- **FR-004** The unit suite MUST exercise these scenarios against the store's real
      timer functions rather than source text, asserting exactly one pending
      timer in each, and MUST keep the existing assertions that there is one
      `setTimeout` and no `setInterval`.
- **FR-005** The countdown visual spec MUST state that its three per-page reads are
      separate round-trips with a residual inter-page skew, and that the
      unchanged ≤ 2 s cross-page tolerance absorbs it.
- **FR-006** No other product behaviour, threshold, assertion, workflow, shard,
      retry, baseline or dependency may change.
- **FR-007** The repository's established inline DevSkim disposition for DS172411
      MUST be applied at the store's `setTimeout` call site, because the delay is
      a number derived from `Date.now()` and cannot carry injected code. The rule
      itself, its scope and every other call site MUST NOT be disabled, widened,
      removed or redefined.

## Out of Scope

- Making the countdown immune to a stalled event loop; a renderer that is not
  executing cannot paint.
- Disabling, widening or redefining DevSkim rule DS172411. Only the established
  per-call-site disposition is applied, at the one call site this change touches.
- Any change to the Card Reveal, Crystal Ball or Lucky Meter components, the
  Playwright configuration, shard weighting, worker count or visual baselines.
- Changing the countdown tolerances or any assertion in the five specs repaired
  by #2070.

## Success Criteria

- **SC-001** A superseded callback leaves exactly one pending timer, and the
  surviving handle is the newer one.
- **SC-002** A throwing listener leaves exactly one pending timer, and the clock
  keeps ticking for the remaining listeners.
- **SC-003** Reverting the id guard makes the superseded-callback test report two
  pending timers, and reverting the `try/finally` makes the throwing-listener
  test report none — each test fails against the merged code it replaces.
- **SC-004** The full unit suite, the TypeScript check and the production build
  still pass, and the build stays strictly below 495 MiB.
- **SC-005** No open DevSkim alert is attributed to this pull request, the
  disposition covers exactly one call site, and the rule itself is unchanged.
