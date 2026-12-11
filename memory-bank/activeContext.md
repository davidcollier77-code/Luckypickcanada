# Active Context — Lucky Meter render path (Spec 289)

**Updated:** 2026-12-11

**Base:** main at a1539f0 (Spec 288 merged).

**Task branch:** freebuff/e98d6a2f5e27d7fc443546f5

**Spec Kit feature:** specs/289-lucky-meter-performance

## Current task

Make the whole Lucky Meter page faster on mobile and desktop without changing the 3D scene, the
Aurora's look, the arrival timing or the audio. The owner's PageSpeed baseline is desktop 52 /
mobile 53; the local lab reproduced mobile 54/54. Spec 288 fixed preparation; this task fixes the
render path and the initial bundle.

## Implemented

- **First composition before the scene task.** `components/LuckyMeterStage.jsx` now creates the
  Three.js scene after two animation frames and a zero-delay timer, not in the first mount task.
  Both frames are cancelled in cleanup, so Strict Mode's throw-away mount cannot create a context.
- **Aurora sprite cache.** `components/Aurora.tsx` rasterises each wisp gradient once into a 256 px
  offscreen sprite and blits it with the frame transform and `globalAlpha`. The gradient endpoints
  (1 / 0.4 / 0), 128 px mapping and motion are unchanged. The Aurora backing store is CSS
  resolution; sharp layers keep their own ratio.
- **Route split.** `components/DailyResonance.tsx` loads `CosmicEventStage` and
  `LuckyMeterSkyWriting` with `next/dynamic` and `ssr: false`. Both already mount only after Start.
  The finale chunk is fetched once a reading exists, and the saved Spark start and cue wait for
  that chunk, so they cannot run ahead of the glyphs when the download is slow.
- **No quality change.** MSAA 4×, the 528 × 694 canvas, 136 draw calls, 128,612 triangles, 19
  programs, particles, lights, reflections, shaders, cadence, audio sources, volumes and timing are
  untouched. No new preloader, renderer, runtime or dependency.

## Verified

- Local Lighthouse 13.8 mobile, production build, same machine and flags:
  - before: 54, 54; TBT 1.96–2.00 s; FCP 1.2 s; LCP 4.9–5.1 s; 521 KB scripts.
  - after: 69, 63, 70, 60 (median 66); TBT 490–1,010 ms (median 650); FCP 1.2 s; LCP 4.9–5.0 s;
    496 KB scripts. Two further runs returned no data while the shared VM was loaded.
  - intermediate build with only the scene deferral and Aurora change: 63, 63, 63; TBT 720–750 ms.
- Final base (current main plus this task): mobile 73, 74 and 83 (clean build) against 72–73
  without the changes; TBT 710–1,720 ms against 1,690–2,020 ms; scripts 487 KB against 500 KB;
  LCP 1.2 s on both. Current main's dependency updates changed LCP from ~5 s to 1.2 s on their own.
- Local desktop: 97–100 before and after. The PageSpeed desktop 52 was not reproduced here.
- Focused Vitest: 55 tests passed across the four storyboard/sky-writing suites; the full suite
  passed 150 files and 1,862 tests.
- `pnpm exec tsc --noEmit` — pass. `pnpm run build` — success.
- Build size: the clean build after the review repairs measured 430,307,400 bytes = 410.37 MiB,
  below 495 MiB.
- Playwright clean-context flow: resting leaves, hidden Start, `data-ready`/`data-audio-state`
  ready, Start click with no loading screen, celebration and finished result, no console errors.
- Screenshot review: the 3D wheel, materials, reflections, leaves and layout match the baseline.

## Contract and scope

- The authored arrival, the leaves, the Start gate, the scene quality and the audio are unchanged.
- LCP stays at ~5 s because the complete composed arrival is revealed after the scene and leaves are
  ready. Changing that would change the authored arrival; it is out of scope.
- The Resource-Readiness Hub remains the only preparation system; the graphics runtime remains the
  only frame loop.

## Verification still required / limitations

- No physical Samsung A17 (Mali-G68): frame time, thermals, first composite and GPU behavior are
  not measured. The lab uses SwiftShader and CPU emulation.
- No audio output device: the mix was not audibly reviewed. The audio code and preparation contract
  are unchanged.
- No CrUX field data and no PageSpeed run from this environment; only local Lighthouse laboratory
  runs. The desktop 52 is not reproducible locally.
- The shared VM produced high variance and two no-data Lighthouse runs; medians and raw runs are in
  `specs/289-lucky-meter-performance/evidence.md`.
