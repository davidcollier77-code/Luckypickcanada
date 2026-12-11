# Evidence: Lucky Meter render path and arrival bundle

**Date**: 2026-12-11

**Branch**: `freebuff/e98d6a2f5e27d7fc443546f5`

**Build**: production Next.js build (`pnpm run build`); served with `PORT=3000 pnpm run start`.

## Headline

| Profile | Before | After | Change |
| --- | --- | --- | --- |
| Local mobile Lighthouse, original base (median) | 54 (54, 54) | 66 (60, 63, 69, 70) | +12 |
| Local mobile TBT, original base (median) | 1.98 s | 0.65 s | −1.33 s |
| Local mobile FCP, original base | 1.2 s | 1.2 s | unchanged |
| Local mobile LCP, original base | 4.9–5.1 s | 4.9–5.0 s | unchanged |
| Local mobile scripts, original base | 521 KB | 496 KB | −25 KB |
| Local mobile Lighthouse, final base | 72–73 (72, 73) | 73–83 (73, 74, 83) | +1 to +10 |
| Local mobile TBT, final base | 1.69–2.02 s | 0.71–1.72 s | −0.3 to −1.3 s |
| Local mobile LCP, final base | 1.2 s | 1.2 s | unchanged |
| Local mobile scripts, final base | 500 KB | 487 KB | −13 KB |
| Local desktop Lighthouse | 97–100 | 97–100 | unchanged in this lab |

The owner's PageSpeed baseline is desktop 52 / mobile 53. This environment reproduced the mobile
number (54/54 locally) but not the desktop 52 (97–98 locally). No PageSpeed run was made from this
environment; the comparison is the same local Lighthouse profile before and after.

Main moved while this task ran: the merged Spec 288 and the dependency updates (including Motion
15) changed the mobile LCP from ~5 s to 1.2 s on their own. The final branch is based on current
main, so it was measured again against a build of that same base without the three source changes.
That final-base comparison is the relevant one for the current production baseline; the
original-base comparison shows the isolated effect of this task against the owner's reported 53.

## Method

- Lighthouse 13.8.0, Playwright Chromium 1255, headless new, no shared cache, local production
  server on `127.0.0.1:3000`.
- Mobile: Lighthouse's default mobile emulation (`runtimeMobile`).
- Desktop: `--preset=desktop`.
- The before build was the current branch with the three source changes stashed; the after build
  restored them. The same machine, flags and page were used. Runs were repeated and the median is
  reported because the shared VM showed high variance.
- Metrics come from the JSON audits, not only the score:
  `largest-contentful-paint`, `first-contentful-paint`, `total-blocking-time`, `speed-index` and
  the script bytes in `network-requests`.

## Mobile runs

Before (baseline build):

| Run | Score | FCP | LCP | TBT | SI |
| --- | --- | --- | --- | --- | --- |
| 1 | 54 | 1.2 s | 5.1 s | 1,960 ms | 1.8 s |
| 2 | 54 | 1.2 s | 4.9 s | 2,000 ms | 1.8 s |

After (final build):

| Run | Score | FCP | LCP | TBT | SI |
| --- | --- | --- | --- | --- | --- |
| 1 | 69 | 1.2 s | 4.9 s | 490 ms | 1.8 s |
| 2 | 63 | 1.2 s | 4.9 s | 800 ms | 1.7 s |
| 3 | 70 | 1.2 s | 4.9 s | 500 ms | 1.7 s |
| 4 | 60 | 1.2 s | 5.0 s | 1,010 ms | 1.8 s |

Median score 66; median TBT 650 ms (the four runs are 490, 800, 500 and 1,010 ms; three are at or
below 1.0 s). Two further runs during the same period returned no report
(Lighthouse produced no data while the shared VM was under load). They are failed measurement runs,
not app failures: the server returned 200 and the flow check passed.

An intermediate build with only the scene deferral and the Aurora change (before the route split)
measured 63, 63, 63 with TBT 720–750 ms. That is the isolated effect of the render-path changes.
The route split then removed 25 KB of initial scripts and the valid final runs reached 60–70.

## Final-base comparison (main 3db83f2 + Spec 289)

Baseline build of the same base without the three source changes:

| Run | Score | FCP | LCP | TBT | SI | Scripts |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 73 | 1.2 s | 1.2 s | 1,690 ms | 2.0 s | 500 KB |
| 2 | 72 | 1.2 s | 1.2 s | 2,020 ms | 1.9 s | 500 KB |

Final build of the same base with the three changes:

| Run | Score | FCP | LCP | TBT | SI | Scripts |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 73 | 1.2 s | 1.2 s | 1,720 ms | 2.2 s | 487 KB |
| 2 | 74 | 1.2 s | 1.2 s | 1,480 ms | 1.7 s | 487 KB |
| 3 (clean build) | 83 | 1.2 s | 1.2 s | 710 ms | 1.8 s | 487 KB |

Desktop on the same base: 100 before and 100 after (LCP 0.3 s, TBT 20–30 ms). The final-base
scores are above the owner's 65–70 ambition. The LCP improvement from ~5 s to 1.2 s comes from the
current main dependency updates, not from this task; this task lowers TBT and removes 13 KB of
initial scripts on that base.

## Desktop runs

Before: 97, 98 (LCP 1.2 s, TBT 10/30 ms, FCP 0.3 s, SI 0.7 s).
After: 98, 98, 97 (LCP 1.1 s, TBT 20/80 ms, FCP 0.3 s, SI 0.7 s).

The local desktop profile is not stressed enough to reproduce the PageSpeed desktop 52; its score
does not move, which is expected when the same renderer work already fits in the desktop budget.

## Bottleneck analysis

- Shrinking only the 3D canvas to 1 × 1 in a 4× CPU-throttled Playwright run reduced long-task time
  from ~10.0 s to ~6.6 s. Shrinking the Aurora or the leaf canvas alone did not. The Three.js scene
  is the dominant remaining task.
- The trace showed the scene creation as one long task that started before the server-rendered
  composition had painted. Two animation frames gave the browser a committed first paint and cut
  mobile TBT from ~2.0 s to ~0.73 s.
- The 136 draw calls, 128,612 triangles, 19 programs, 528 × 694 canvas and 4× MSAA were left
  untouched. No resolution, DPR, particle, light, reflection or cadence was reduced.
- LCP stayed at ~5 s because the complete composed arrival (Home is the largest text) is revealed
  after the scene and the resting leaves are ready. Changing that gate would change the authored
  arrival, so it was not done.

## Test compatibility

The route split made the celebration and finale asynchronous. Three existing suites drive the
storyboard with fake timers and assert on the same tick, so they now mock `next/dynamic` and
resolve the two known loaders synchronously. The existing `CosmicEventStage` mock still wins
because it is hoisted; no production code changed for the tests. The full suite passes:
150 files and 1,862 tests.

## Review follow-up

Two review findings were checked against the code and measured data. Both were valid and repaired:

- **Finale start anchor.** The route split could begin the saved Spark clock and the `spark-write`
  cue before the `LuckyMeterSkyWriting` chunk mounted. The route now fetches the finale chunk once a
  reading exists (after Start, never in the arrival bundle), and `startSparkWriting` waits for that
  chunk before it saves the timestamp, starts the cue and sets the writing state. A slow chunk can
  therefore not play audio over an empty slot or save progress the glyphs have not reached. There
  is no loading screen and no new preparation period; the download overlaps the wheel and
  celebration.
- **Reported aggregates.** The four original-base TBT runs are 490, 800, 500 and 1,010 ms. Their
  median is 650 ms, not 500 ms; the two baseline runs are 1,960 and 2,000 ms, whose median is
  1,980 ms, not 1,990 ms. The headline, `spec.md`, the checklist and the Memory Bank now use the
  calculated values (−1.33 s, not −1.49 s).

## Functional checks

- Focused Vitest: `lucky-meter-arrival-leaves.test.js` (14), `lucky-meter-arrival-canvas.test.jsx`,
  `daily-resonance-frame-gate.test.jsx` (2), `daily-resonance-lifecycle.test.jsx` (3) — 29 passed
  in the combined run; the three dynamic-import suites plus the sky-writing suite passed 55 tests
  after the test mock fix and the asynchronous-start flush.
- Full Vitest suite: 150 files, 1,862 tests passed.
- `pnpm exec tsc --noEmit` — no errors.
- `pnpm run build` — success. The clean build after the review repairs (`.next` removed first)
  measured 430,307,400 bytes = 410.37 MiB for `.next` + `public`, below 495 MiB. The earlier
  456.71 MiB figure included stale chunks from the preceding build; the clean figure is the one to
  use.
- Playwright clean-context flow:
  - resting leaves present, Start present but opacity 0 before readiness;
  - before Start: `data-ready="true"`, `data-audio-state="ready"`, leaves gone;
  - Start click: Start disappears, `data-motion-phase` advances from `anticipating` to
    `celebration`, no loading screen test id and no console errors;
  - finished: result visible with the resonance, lucky number and colour.
- Screenshot review: the baseline and final arrival captures both show the same 3D wheel, materials,
  reflections, leaves and layout; the Aurora remains a soft background gradient. No visual
  regression was observed.

## Artifacts (temporary, outside the repository)

- Baseline and after Lighthouse JSON: `/tmp/lh/base-*.json`, `/tmp/lh/dyn-*.json`,
  `/tmp/lh/opt1-*.json`.
- Flow probe and screenshots: `/tmp/flow-check.js`, `/tmp/current-*.png`, `/tmp/base-*.png`,
  `/tmp/final-*.png`.
- Baseline/after builds: `.next` rebuilt for each measurement; the final `.next` is the after build.

## Limitations

- No physical Samsung A17 (Mali-G68): frame time, thermals, first composite and GPU behavior were
  not measured. The lab uses SwiftShader and CPU emulation.
- No audio output device: the sound set, mix and timing were not audibly reviewed. The code and the
  preparation contract are unchanged.
- No CrUX field data and no PageSpeed run from this environment; only comparable local Lighthouse
  laboratory runs.
- The PageSpeed desktop 52 was not reproduced locally, so the local desktop comparison is flat.
- The shared VM produced two no-data Lighthouse runs and high variance; medians are reported and
  the raw runs are listed.
- LCP is unchanged at ~5 s. This is the authored arrival gate, not a regression.
