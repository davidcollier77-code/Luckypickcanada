# Implementation Plan: The Spark Resumes

**Feature**: `specs/269-lucky-meter-spark-resume`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-269`

**Base**: `main` at `2727525a` (`feat(lucky-meter): write the Little Spark across a still sky`,
#2124, merged 2026-12-05 01:51 UTC). Verified before branching: the pull request is `MERGED`, its
merge commit is `2727525a024e1c0d771dae508716efd32199b4b3`, and the fetched `FETCH_HEAD` is that
commit. The earlier `origin/main` (`6ae06342`) was a stale remote-tracking ref.

## Summary

The Spark now has a saved start and one resume edge. The storage keeps `sparkStartedAt`, the writer
resumes at the exact revealed glyph from that start, an elapsed window completes once, a legacy payload
restarts once, and a bounded font gate waits inside the existing start delay for the genuine italic
face before the first glyph. The message, schedule, history, audio and CSS are untouched.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2 (dev).

**Runtime**: Node `26.x` (`package.json` engines); locally Node 26.14.0 and pnpm 10.30.3.

**Storage**: Local Storage at the existing `METER_STORAGE_VERSION`; no version bump and no migration
reset.

**Fonts**: `next/font/google` Playfair Display in `app/fonts.js`, `preload: false`; the gate uses
`document.fonts` and never downloads a second face.

**Tests**: Vitest with React Testing Library for the storage, schedule, gate, writer and refresh
lifecycle contracts. Playwright stays in CI Visual QA.

**Constraints**: no new dependency; no CSS or audio change in this phase; the frozen 3,800–5,200 ms
window; the production build below 495 MiB.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — the work follows the owner's approved two-PR plan. |
| Verify before acting | Pass — #2124 is merged at `2727525a`, verified through GitHub and `FETCH_HEAD`. |
| Spec Kit sequence | Pass — specify and plan precede tasks and implementation. |
| Protect core systems | Pass — no payment, auth, database, hosting, deployment or secret change. |
| Resource conservation | Pass — no new dependency; the gate only reads the existing face set. |
| Preservation | Pass — messages, selection, weighting, history, timings, audio and CSS untouched. |
| Protected file | Pass — `app/globals.css` is not changed in this phase; Spec 270 owns its hooks. |

## Changes

| Area | Before | After | Why |
| --- | --- | --- | --- |
| Stored lifecycle | no writing start | `sparkStartedAt` in the same version, validated as a real positive clock reading or `null` | The resume needs one durable start without resetting existing payloads. |
| Resume edge | a refresh restarted the line | `getSparkRevealedCountAt(schedule, elapsed)` maps the saved start to the exact glyph | The resumed line must match the sentence the visitor had reached. |
| Resumed glyphs | every glyph animated on mount | `data-resumed="true"` with no entrance animation | No completed glyph may replay or move. |
| Elapsed window | an unfinished line could never complete | an elapsed start beyond `getSparkWritingMs` completes once, clears the start and docks Home | A refresh after the window must not strand the finale. |
| Legacy payload | no start, restarted on each refresh | restarts once, records a start, resumes next time | Older saved results must converge without replay loops. |
| Other day's start | no start field | ignored unless the result is today's | A stale start must never drive today's finale. |
| First glyph | fallback face could be swapped | bounded italic gate starts inside the existing 1,300 ms delay | The first letters must already be in the genuine face. |
| Fast paths | every start deferred by a promise | already-loaded/unsupported/reduced motion starts synchronously at the delay | The existing timing and tests must not gain a microtask delay. |
| Completion/rollover | flags only | the saved start is cleared on completion; the resumed edge survives until a fresh reveal or rollover | Tomorrow's Spark must start fresh while the finished line stays inert. |

## Files

| File | Change |
| --- | --- |
| `app/lib/lucky-meter/storage.js` | Persist and validate `sparkStartedAt`; keep version 1 and the migration path. |
| `app/lib/lucky-meter/storyboard.js` | Add `getSparkRevealedCountAt(schedule, elapsedMs)`. |
| `app/lib/lucky-meter/font-readiness.js` | New bounded gate and the synchronous fast-path check. |
| `components/LuckyMeterSkyWriting.tsx` | Accept `resumedElapsedMs`, start at the resumed count, mark resumed glyphs inert. |
| `components/DailyResonance.tsx` | Save the start once, resume/complete/legacy paths, clear the start on completion, a new reading and midnight. |
| `__tests__/lucky-meter-storage.test.js` | Round-trip, clear and corrupt-start contracts. |
| `__tests__/lucky-meter-sky-writing.test.jsx` | Resumed edge, inert resumed glyphs and completion once. |
| `__tests__/lucky-meter-cinematic-lifecycle.test.jsx` | Refresh mid-Spark and completion once. |
| `__tests__/lucky-meter-spark-resume.test.js` | Schedule mapping and gate paths. |
| `specs/269-lucky-meter-spark-resume/{spec,plan,tasks,evidence}.md`, `checklists/requirements.md` | This feature's artifacts. |
| `.specify/feature.json` | Points at this feature directory. |
| `memory-bank/activeContext.md`, `memory-bank/progress.md` | Current state and milestone. |

## Risks

- **Late font**: a face that never loads must not block the finale; the 1,200 ms bound inside the
  1,300 ms delay and the synchronous unsupported path both prevent that.
- **Stale start**: a stored start from another day or a future clock must not skip or strand the
  Spark; the date check and the elapsed clamp handle both.
- **Double completion**: the writer can report completion while the lifecycle already finished; the
  once-flags and the cleared start make completion idempotent.
- **Timers**: resuming subtracts the saved elapsed time from the absolute schedule, so the remaining
  deadlines still finish inside the frozen window.
- **No browser measurement locally**: visual and rendered checks belong to CI Visual QA; the repository
  has no committed Lucky Meter screenshot baseline.

## Verification

- `pnpm exec vitest run __tests__/lucky-meter-spark-resume.test.js __tests__/lucky-meter-sky-writing.test.jsx __tests__/lucky-meter-storage.test.js __tests__/lucky-meter-cinematic-lifecycle.test.jsx`
- `pnpm exec tsc --noEmit`
- `pnpm run test`
- `SPEC_KIT_BASE_REF=2727525a ./freebuff-verify.sh --pre-submit`
- `pnpm build`, with the combined size strictly below 495 MiB.

## Build order

1. Persist and validate the start in storage.
2. Map the saved start onto the revealed glyph.
3. Resume and finish the writer from the start.
4. Gate the first glyph on the italic face.
5. Add the focused and lifecycle tests.
6. Run the checks, update the Memory Bank and open one PR.
