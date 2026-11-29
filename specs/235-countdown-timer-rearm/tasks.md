# Tasks: Keep the shared countdown timer armed

**Input**: spec.md and plan.md
**Prerequisites**: plan.md and spec.md

## Phase 1: Evidence

- [x] T001 Read review 6102646208 (Graphite) and Pullfrog's inline comment on `components/daily-reset-countdown.js`, and the merged callback on `main` (`3edd7a59`).
- [x] T002 Simulated the merged logic with a queue for `window.setTimeout`/`clearTimeout`: subscribe-during-`notify()` leaves 1 pending timer, a superseded queued callback leaves 2, and a throwing listener leaves 0 with one live listener.
- [x] T003 Confirmed `subscribe()` only arms the timer on the 0 → 1 transition, which is why the review's stated duplicate path does not occur.

## Phase 2: Implementation

- [x] T004 Capture the scheduled id in the callback and return early when `timeoutId !== id`, so a superseded callback neither clears a newer handle nor arms a second chain.
- [x] T005 Wrap `notify()` and the re-arm in `try/finally` so a throwing listener cannot disarm the shared clock.
- [x] T006 Export `subscribe` so the unit suite can drive the store directly.

## Phase 3: Coverage

- [x] T007 Add queue-driven tests for the three scenarios, asserting exactly one pending timer each, and keep the existing one-`setTimeout`/no-`setInterval` assertions. Result: 7/7 in `__tests__/daily-reset-countdown.test.js`.
- [x] T008 Add the clarifying comment in `tests/visual/crystal-ball-daily-limit.spec.ts` that the three per-page reads are separate round-trips and the unchanged ≤ 2 s tolerance absorbs the residual skew.

## Phase 4: Verification and handoff

- [x] T009 Run `npx vitest run __tests__/daily-reset-countdown.test.js`: 7 passed.
- [x] T010 Prove both repairs bite, then restore: removing the id guard fails "ignores a callback whose timer was superseded…" with `expected 2 to be 1`, and removing the `try/finally` fails "stays armed when a listener throws" with `expected +0 to be 1`. Both restored, suite green again.
- [x] T011 Run `npx tsc --noEmit` (exit 0) and `SPEC_KIT_BASE_REF=3edd7a59 ./freebuff-verify.sh` (exit 0: gate, Python checker suites, 114 files / 1303 unit tests, build 488,476,672 bytes = 465.85 MiB, under the 495 MiB cap).
- [x] T012 Open one regular, non-draft pull request against `main` and hand it to the owner unmerged.

## Phase 5: Post-submission review findings

- [x] T013 Probe Graphite's test-isolation claim: a test that stubs globals and then throws leaves no marker in the next test body, which sees jsdom's own `window.setTimeout`; the leaked-stub defect does not reproduce.
- [x] T014 Adopt the reviewer's structure anyway as hardening: build the harness in `beforeEach` and restore globals in `afterEach` as well.
- [x] T015 Disposition DevSkim DS172411 at the store's `setTimeout` call site with the repository's established inline pattern (39 existing call sites), without touching the rule.
- [x] T016 Re-run the targeted suite, `tsc --noEmit`, the Spec Kit gate and `./freebuff-verify.sh`; re-check the pull request's required checks after pushing.
