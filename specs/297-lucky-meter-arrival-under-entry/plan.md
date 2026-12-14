# Implementation Plan: Arrival after the entry layer

**Branch**: `fix/lucky-meter-arrival-under-entry` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/297-lucky-meter-arrival-under-entry/spec.md`

**Status**: Approved and implemented.

## Summary

Gate only the arrival presentation on the entry transition's published phase. `components/DailyResonance.tsx` subscribes to `subscribeLuckyMeterEntry` and derives `entryCovering = !isCompact && entryPhase === 'preparing'`. After subscribing, it re-reads the current phase, so a phase change between the state seed and the effect cannot leave the arrival covered. One derived value, `arrivalVisible = isCompact || (arrivalReady && !entryCovering)`, replaces `isCompact || arrivalReady` for three consumers: the leaves' `active` prop, the stage's `arrival` prop and the static Start fallback. The layer, the readiness module, the exit condition, the fade, the wording, the artwork, the CSS reveal rule and the reported readiness are untouched.

## Technical Context

**Language/Version**: TypeScript / JavaScript, React 19.3.1, Next.js 16.5.1.

**Primary Dependencies**: The existing entry-transition module and arrival storyboard. No new dependency.

**Storage**: None.

**Testing**: One focused Vitest component suite that controls the entry phase and stubs the stage and the leaves; TypeScript; the production build; a Playwright probe of the homepage press on the slow phone profile.

**Target Platform**: Browsers on phones, tablets and desktops. Reviewed phone class 390 × 844 at device pixel ratio 2 under a Save-Data 2G profile.

**Constraints**: Do not retime, redraw, re-mix or re-word anything. Do not weaken the readiness gate or add a competing preloader. Production build strictly below 495 MiB.

**Scale/Scope**: One production file, one new test file, the Spec Kit artifacts and the Memory Bank. No module, API, asset or dependency change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is complementary to `AGENTS.md`. Applied gates:

- **Single source of truth / verify before acting**: the cause was measured on the production build before any edit. The destination reveals at 9.8 s while the layer leaves at 17.0 s. PASS.
- **Scope and preservation**: the change adds one derived gate. The layer, readiness, appearance, fade, timing and audio are untouched. PASS.
- **Smallest safe restoration**: no revert of PR #2167 and no second loading system; the phase already exists and is already published. PASS.
- **Evidence before claims**: the fix is checked by a focused test and by the same slow-profile probe that recorded the baseline. PASS.

## Design

### One input

`getLuckyMeterEntryState()` supplies the initial phase so a route mounted during `preparing` starts covered. `subscribeLuckyMeterEntry()` keeps the route current, and the subscription is removed on unmount. The route does not call `beginLuckyMeterEntry`, `markLuckyMeterEntryRevealing` or `endLuckyMeterEntry`.

### One derived gate

```ts
const entryCovering = !isCompact && entryPhase === 'preparing';
const arrivalVisible = isCompact || (arrivalReady && !entryCovering);
```

- Leaves: `active={arrivalVisible}`. The leaf clock therefore starts from `resting` at the first `revealing` phase.
- Stage: `arrival={!result && !leavesCleared && arrivalVisible}`. The warm bloom starts then too.
- Fallback: the `ARRIVAL_TOTAL_MS` timer runs only while `arrivalVisible`, so a hidden introduction is never silently consumed.

`setArrivalReady`, `reportLuckyMeterEntryRoute`, `arrivalReadyMs`, `data-arrival-pending`, `data-arrival-ready` and the CSS reveal rule are unchanged.

### What this deliberately does not do

- It does not let the layer leave at the route reveal; the hub still decides when the page is complete.
- It does not add a minimum display time or a new timer that stands in for readiness.
- It does not change the 340 ms fade, the exit timeout, the wording, the maple leaf, the gold ring or the layout.

## Project Structure

```text
components/DailyResonance.tsx                     # the only production change
__tests__/lucky-meter-arrival-entry-cover.test.jsx # focused gate test
specs/297-lucky-meter-arrival-under-entry/          # this feature
```

## Verification

1. `pnpm exec vitest run __tests__/lucky-meter-arrival-entry-cover.test.jsx` — four tests: hold, start, direct visit, no revive.
2. `pnpm exec tsc --noEmit`.
3. Production build and `next start`; rerun the homepage press at 390 × 844 with the slow profile and record when the introduction starts relative to the layer's fade.
4. `./freebuff-verify.sh --pre-submit`.
5. Build size below 495 MiB.

## Risks and mitigations

- **A phase change after start could rewind the clock.** The gate is monotonic in practice: `revealing` and `idle` both leave it open, and the leaves' own `active` effect only reacts to a false → true edge. The focused test covers the `preparing → revealing → idle` sequence.
- **A route mounted outside an entry could stay closed.** `idle` is the default, so a direct visit is open. The test covers it.
- **The compact widget could be affected.** `entryCovering` is false for the compact widget by construction, and the test covers the full route only; the existing compact suite already asserts its arrival attributes.
