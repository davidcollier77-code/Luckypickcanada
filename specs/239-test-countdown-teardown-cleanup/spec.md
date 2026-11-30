# Feature Specification: Stop the Shared Countdown Outliving the Test Environment

**Feature Branch**: `freebuff/79d97c8c051f4edad056a7f3-test-teardown-cleanup`

**Created**: 2026-11-29

**Status**: Implemented — verification recorded in `tasks.md` and the pull request

**Input**: User description: "Investigate the pre-existing countdown post-teardown timer error and fix it in its own PR, since it can fail a suite regardless of what changed."

## Problem Statement

A full `pnpm run test` run can end with every test passing and still exit non-zero. The
observed failure was three unhandled errors attributable to
`__tests__/crystal-ball-preview-client.test.jsx`, with the stack ending in the timeout
callback owned by `components/daily-reset-countdown.js`:

```text
ReferenceError: window is not defined
  resolveUpdatePriority  react-dom/.../react-dom-client.development.js
  requestUpdateLane      react-dom-client.development.js
  dispatchSetState       react-dom-client.development.js
  Timeout._onTimeout     components/daily-reset-countdown.js
This error was caught after test environment was torn down.
```

The chain is deterministic even though the trigger is a race:

1. `components/daily-reset-countdown.js` owns one shared `setTimeout` for every countdown
   display. It is armed when the listener count goes 0 → 1 and cleared only when the last
   subscriber unsubscribes (`listeners.size === 0`).
2. `__tests__/crystal-ball-preview-client.test.jsx` renders
   `app/crystal-ball-client/CrystalBallPreviewClient`, which reads
   `useDailyResetCountdown()`, and never unmounts it.
3. React Testing Library registers its automatic per-test `cleanup()` only when a global
   `afterEach` exists. `vitest.config.mts` does not set `globals: true`, so no automatic
   cleanup has ever run in this repository; the test file imports `afterEach` from `vitest`
   for `vi.restoreAllMocks()` only.
4. The mounted component therefore keeps the store's last subscriber, so the one-second
   timer keeps re-arming after the file's tests are done. Vitest tears the jsdom
   environment down at the end of the file and restores Node's globals; the pending Node
   timer still fires. `notify()` calls React's store listener, React DOM resolves an update
   priority through `window`, and the deleted global throws.
5. Vitest reports that throw as an unhandled error for the file. The run fails even though
   every assertion passed, so an unrelated change can be blocked by it.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The unit suite cannot fail on a timer the harness abandoned (Priority: P1)

As the repository owner, I need a test file's mounted components to be unmounted when that
file's tests finish, so no component-owned timer can fire after the jsdom environment is
torn down and turn a green run red.

**Why this priority**: The failure is not tied to the change under review. It fires with
probability rather than reliably, which makes it a false failure that costs a re-run and
undermines trust in the suite's exit status.

**Independent Test**: Add a second test to the preview file that asserts the document is
empty at the start of the next test. It fails when the shared cleanup is removed and passes
when it is present. Then run the full unit suite.

**Acceptance Scenarios**:

1. **Given** a test file that renders a countdown consumer, **When** its test finishes,
   **Then** the rendered tree is unmounted and the shared store drops to zero listeners, so
   `clearTimeout` cancels the pending tick.
2. **Given** the shared setup, **When** any React test file finishes, **Then** React Testing
   Library's `cleanup()` has run for that test, exactly once, without any file opting in.
3. **Given** the fix, **When** the full unit suite runs, **Then** all files and tests pass
   and the run reports no unhandled errors.

### User Story 2 — The fix does not change application behaviour or weaken a check (Priority: P1)

As the repository owner, I need this repair to stay inside the test harness, so the shipped
countdown, the store's one-timer contract and every existing assertion are untouched.

**Why this priority**: The symptom points at `components/daily-reset-countdown.js`, but that
module's behaviour is correct and was hardened in Spec 235. Editing it would risk a shipped
display to fix a test-only lifecycle gap.

**Independent Test**: Confirm the diff contains no application, configuration, workflow or
dependency change, and confirm the countdown tests still assert the single-timer contract.

**Acceptance Scenarios**:

1. **Given** the complete diff, **When** it is reviewed, **Then** it changes only
   `vitest.setup.mts`, the preview test file, this feature's Spec Kit artifacts, the feature
   pointer and the Memory Bank.
2. **Given** the shared store, **When** `__tests__/daily-reset-countdown.test.js` runs,
   **Then** its one-`setTimeout`, whole-second alignment and one-pending-timer assertions
   still pass unchanged.

## Edge Cases

- **A test that renders in `beforeAll`.** No test file does; a global `afterEach` cleanup
  would otherwise unmount a tree the later tests still use. Verified by search before the
  change.
- **A test that renders and asserts across two `it` blocks deliberately.** The only such
  pattern found is the new regression test, which asserts the absence of the previous tree
  and is the behaviour being specified.
- **A test that already calls `cleanup()` itself.** Fourteen files do. RTL's `cleanup()` is
  idempotent, so the extra call after the test is a no-op.
- **`vi.restoreAllMocks()` in the file's own `afterEach`.** Hook order is registration order;
  the setup hook runs before the file's hook, so cleanup happens while mocks are still in
  place and the component unmounts normally.
- **The race itself.** A single green run cannot prove the absence of a race. The proof is
  structural: with zero listeners the store clears its handle, so no tick can be pending at
  teardown.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `vitest.setup.mts` MUST register `cleanup()` from `@testing-library/react` in
  a top-level `afterEach`, so every test file unmounts what it rendered without enabling
  Vitest globals or changing `vitest.config.mts`.
- **FR-002**: `components/daily-reset-countdown.js` MUST NOT change. Its 0 → 1 arming,
  last-unsubscribe clearing and one-pending-timer guarantees stay exactly as Spec 235 left
  them.
- **FR-003**: `__tests__/crystal-ball-preview-client.test.jsx` MUST gain one regression test
  that asserts the document is empty when the next test starts, so removing the shared
  cleanup fails the suite.
- **FR-004**: No assertion, tolerance, timeout, workflow, checker, dependency, manifest or
  application file may change.
- **FR-005**: The full unit suite, the type check, the production build and
  `./freebuff-verify.sh` MUST pass, and the build MUST stay strictly below 495 MiB.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The regression test fails with the setup hook removed and passes with it
  present (both results recorded).
- **SC-002**: The full unit suite passes with zero unhandled errors; 114 files and 1,304
  tests, one more than before.
- **SC-003**: The changed-file set is exactly `vitest.setup.mts`,
  `__tests__/crystal-ball-preview-client.test.jsx`, `.specify/feature.json`, this feature's
  Spec Kit artifacts and the Memory Bank files.
- **SC-004**: The measured production build stays strictly below 495 MiB.

## Assumptions

- The unhandled error is a test-harness lifecycle gap, not a product defect: the store is
  mounted only while a display subscribes, and a browser tab never tears its window down
  underneath a live timer.
- Enabling Vitest globals would be a wider change than a setup hook and could change how
  every file resolves its imports, so it is deliberately not used.
- One green full-suite run is supporting evidence only; the structural argument in Edge
  Cases is the primary proof.
