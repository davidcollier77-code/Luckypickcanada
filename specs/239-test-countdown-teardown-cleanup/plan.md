# Implementation Plan: Stop the Shared Countdown Outliving the Test Environment

**Branch**: `freebuff/79d97c8c051f4edad056a7f3-test-teardown-cleanup` | **Date**: 2026-11-29 | **Spec**: `specs/239-test-countdown-teardown-cleanup/spec.md`

**Input**: Feature specification from `specs/239-test-countdown-teardown-cleanup/spec.md`

## Summary

Register React Testing Library's `cleanup()` in the shared Vitest setup so every rendered
tree is unmounted after its test. That removes the last subscriber from the shared countdown
store, which clears its `setTimeout` before Vitest tears the jsdom environment down, so no
timer can fire against a deleted `window`. A second test in the leaking file pins the
behaviour.

## Technical Context

**Language/Version**: JavaScript/TypeScript on Node.js 26.x

**Primary Dependencies**: Vitest 5.1.2, jsdom, `@testing-library/react` 16.3.3, React 19.3.1 — all unchanged

**Storage**: N/A

**Testing**: Vitest (`globals: false`, `environment: 'jsdom'`, one setup file)

**Target Platform**: Local and CI unit-test runs

**Project Type**: Single Next.js application with repository-level test harness

**Constraints**: No application, configuration, workflow, dependency or checker change; production build strictly below 495 MiB

**Scale/Scope**: 1 setup file, 1 test file, 2 behavior changes (unmount after each test; one regression test)

## Constitution Check

*GATE: evaluated before Phase 0 and re-evaluated after Phase 1.*

- **Owner scope and preservation** — PASS. The task is exactly the reported flake.
- **Smallest correct change** — PASS. One hook in the file every test already loads, plus one assertion in the file that leaked.
- **Protected areas** — PASS. No protected file is touched: `AGENTS.md`, `package.json`, `pnpm-lock.yaml`, hosting, payment, database, auth, security and secrets configuration are untouched.
- **Production build limit** — PASS by verification; no build input changes, and the build is measured anyway.
- **Security and data integrity** — PASS. No runtime path changes.
- **Cost control** — PASS. No service or tool is added.
- **Spec Kit workflow** — PASS. `spec.md`, this plan and `tasks.md` are the stage artifacts.
- **QA requirements before specification** — PASS. Inspected first: the QA checker's test-quality and no-suppression rules (the fix unmounts, it does not silence), Visual QA applicability (a test-only change cannot alter rendered output), DevSkim (no new timer or sink), and the Spec Kit gate (three artifacts present in the diff).

## Project Structure

```text
vitest.setup.mts                            # register afterEach(cleanup)
__tests__/crystal-ball-preview-client.test.jsx  # regression test: next test starts empty
specs/239-test-countdown-teardown-cleanup/  # spec, plan, tasks
.specify/feature.json                       # pointer
memory-bank/                                # durable milestone and current state
```

No application, component, configuration, workflow or dependency change.

## Phase 0: Research and evidence

| Question | Finding |
| --- | --- |
| Why does the run fail when every test passes? | Vitest tears down jsdom per file; a `setTimeout` scheduled on the real Node timer survives and its callback reads a deleted `window`. Upstream issues for React DOM (`resolveUpdatePriority`), Radix and nanostores describe the identical stack. |
| Why is a timer pending at teardown? | The store clears its handle only when the last subscriber unsubscribes; the preview test never unmounts, because RTL auto-cleanup requires a global `afterEach`, which `globals: false` does not provide. |
| Is the store itself faulty? | No. Spec 235 already hardened the re-arm window and the one-timer invariant; `__tests__/daily-reset-countdown.test.js` pins it. The defect is the harness never unmounting. |
| Is a global cleanup safe here? | No file renders in `beforeAll`; fourteen files already call `cleanup()` themselves and RTL's cleanup is idempotent. |
| Why not `globals: true`? | It changes the import surface for every file to fix one lifecycle gap, and the Testing Library documentation offers the setup hook as the supported alternative. |

## Phase 1: Design

**Setup hook.** In `vitest.setup.mts`, import `cleanup` from `@testing-library/react` and
`afterEach` from `vitest`, and register `afterEach(() => cleanup())` with a comment naming
the failure it prevents. The file already imports `expect` and `vi`; its mocks are untouched.

**Regression test.** Add a second `it` to `__tests__/crystal-ball-preview-client.test.jsx`
asserting `document.body` is empty. It is the cheapest behavioural proof that the previous
test's tree was unmounted, and it fails without the setup hook (verified).

**No store change.** `components/daily-reset-countdown.js` stays byte-identical.

### Verification design

| Check | Command | Pass condition |
| --- | --- | --- |
| Regression guard | `vitest run __tests__/crystal-ball-preview-client.test.jsx` with the setup hook stashed, then restored | Fails without the hook, passes with it |
| Focused file | same command with the hook present | 2 tests pass |
| Unit suite | `pnpm run test` | 114 files / 1,304 tests pass, no unhandled errors |
| Type check | `pnpm exec tsc --noEmit` | Exit 0 |
| Repository gate | `./freebuff-verify.sh` | All steps pass, build size recorded |
| Countdown contract | `vitest run __tests__/daily-reset-countdown.test.js` | Unchanged assertions pass |

## Complexity Tracking

No violations to justify. The change adds no abstraction, no runtime code and no
configuration surface.
