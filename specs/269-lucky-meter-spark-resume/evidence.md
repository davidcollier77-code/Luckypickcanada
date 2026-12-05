# Evidence: The Spark Resumes

## Base and branch

- `main` contains #2124: GitHub reports the pull request as `MERGED` at
  `2026-12-05T01:51:38Z`, with merge commit `2727525a024e1c0d771dae508716efd32199b4b3`.
- The earlier `origin/main` (`6ae06342`, #2092) was a stale remote-tracking ref; the fetch wrote the
  live branch to `FETCH_HEAD`, and the new branch is cut from `2727525a`.
- The 268 branch (`92b71113`) was not used as the base; main's squash merge already contains its
  work.

## Implementation evidence

- The stored payload now carries `sparkStartedAt` at the existing version 1. A missing, corrupt,
  non-positive or another-day start loads as `null`; a real start round-trips.
- `getSparkRevealedCountAt(schedule, elapsedMs)` returns 0 for an empty, non-array or non-positive
  input, the exact count whose deadlines have passed, and never more than the schedule length.
- The writer accepts `resumedElapsedMs`, starts at the saved revealed count, anchors the absolute
  schedule at `performance.now() - elapsed`, renders resumed glyphs with `data-resumed="true"` and
  `animation: none`, and keeps one tip.
- The lifecycle saves the start once when the first glyph begins; a refresh resumes from it; an
  elapsed window completes once and clears the start; a legacy payload restarts once and records a
  start; a new reading and local midnight clear the start and the resumed elapsed time.
- The gate starts synchronously when the face is loaded or unsupported, waits at most 1,200 ms for a
  loading face inside the existing 1,300 ms delay, and never throws. The pending work happens in the
  writer's own schedule and does not change the storyboard.

## Verification

Run with Node 26.14.0 and pnpm 10.30.3:

- `pnpm exec vitest run __tests__/lucky-meter-spark-resume.test.js __tests__/lucky-meter-sky-writing.test.jsx __tests__/lucky-meter-storage.test.js __tests__/lucky-meter-cinematic-lifecycle.test.jsx`
  — 54 tests passed after correcting the resumed glyph count to exclude spaces and the closing tip
  from the completed state.
- `pnpm exec tsc --noEmit` — clean.
- `pnpm run test` — 129 files passed.
- `SPEC_KIT_BASE_REF=2727525a ./freebuff-verify.sh --pre-submit` — passed; exceptions were the
  pre-existing advisory fixture finding and the expected absence of PR-triggered runs.
- `pnpm build` — succeeded; the combined `.next` + `public` measured 445.02 MiB (466,633,975 bytes),
  strictly below 495 MiB.

## Not verified

- No browser was run, no screenshot was taken and no visual baseline was updated: the rendered check
  belongs to CI Visual QA, as in Spec 268.
- PR-triggered checks and automated reviews are PENDING until the PR exists; they are not claimed as
  passed.
- Spec 270 (DOM/CSS expansion and audio) is stacked on this PR and is not part of this evidence.
