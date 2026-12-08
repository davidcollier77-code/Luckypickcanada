# Spec 281 evidence

**Task branch:** `freebuff/775fd1553bd6353850abf127`
**Base:** `main` at `a882b51e7bf9ddd3946a54d95a8acff1efe0d569` (Spec 280 squash merge, PR #2136)
**Implementation head:** the PR branch head; the full 40-character SHA is recorded in the PR description.
**Environment:** Node v24.22.1 (repository engines pin Node 26.x), pnpm 10.30.3, Linux cloud workspace, no
physical phone and no hardware GPU.

## Post-review correction (2026-12-08)

Advisory reviewers reported one cadence-cliff class and two smaller items. Each was checked against the
shipped code before changing anything.

### Valid findings and disposition

- **Pullfrog P1 and HeyDeer medium — the divisor stepped at a refresh multiple under ordinary
  timestamp quantization/jitter.** Valid and reproduced. Before the repair, `estimateRefreshRate`
  snapped only within 4%, so a whole-millisecond 60 Hz stream measured 62.5 Hz and `ceil(62.5 / 60)`
  chose divisor 2 (**31.25 FPS**); a 120 Hz stream measured 125 Hz and chose divisor 3 (**41.67 FPS**).
  A deterministic 20 s jitter run produced 39 cadence changes at 60 Hz (±0.9 ms), 109 at 120 Hz
  (±0.45 ms), 529 at 144 Hz (±0.5 ms) and 756 at 165 Hz (±0.5 ms). Fixed by snapping to the nearest
  common rate within 8% and adding a 6% divisor margin with a target cap. The five quantized streams
  now resolve 60/45/60/48/55 FPS with divisors 1/2/2/3/3, and the same jitter runs produce 0/0/4/1
  changes (90 Hz ±0.6 ms: 1) with averages of 59.7/44.7/60.0/47.6/54.5 FPS. A steady 180 Hz stream
  stays unsnapped and paints every third refresh at 60 FPS.
- **HeyDeer follow-up on the repair — a steady 180 Hz stream snapped to 165 Hz.** Valid and fixed:
  180 is 9.09% above 165, so the 10% repair band reported 165 and the gate painted every fourth
  callback (45 FPS). The band is now 8%, which preserves the 4.17% quantization correction, keeps every
  60–165 Hz result, and leaves 180 unsnapped at divisor 3 / 60 FPS.
- **HeyDeer medium — the reveal commit gate sampled `performance.now()` at callback start.** Valid.
  The gate now compares the vsync-aligned rAF timestamp; `elapsedMs`, the storyboard values and the
  completion check still use the existing elapsed clock.
- **Doc/code mismatch (Pullfrog).** Valid. The architecture contract now describes the actual
  `draw(stamp, { delta, fps, refreshRate, divisor })` signature.
- **75/100 Hz pacing (Pullfrog, non-blocking).** Valid as a deliberate trade-off, not a defect: the
  integer-divisor rule paints 37.5/50 FPS on those panels rather than a juddering cadence. The
  consequence is now explicit in the spec, plan and architecture contract; the even-cadence priority
  is unchanged.
- **Amazon Q and the automated changed-code review** reported no findings.

## What was verified, and how

All results below are either deterministic source/tests or a count from the pure cadence helpers. No FPS,
frame-time, GPU, thermal, first-composite or Samsung Internet measurement was taken. A paint-count
reduction is not a frame-time measurement.

### Deterministic cadence simulation

`__tests__/frame-cadence.test.js` feeds a synthetic `requestAnimationFrame` timestamp series through
`resolveFrameCadence` and `isFrameDue`. The table is a two-second count from the same pure functions,
not a device capture:

| Plan target | Display | Callbacks in 2 s | Paints in 2 s | Emitted FPS | Divisor |
| --- | --- | ---: | ---: | ---: | ---: |
| 60 FPS | 60 Hz | 121 | 121 | 60 | 1 |
| 60 FPS | 90 Hz | 181 | 91 | 45 | 2 |
| 60 FPS | 120 Hz | 241 | 121 | 60 | 2 |
| 60 FPS | 144 Hz | 289 | 97 | 48 | 3 |
| 60 FPS | 165 Hz | 331 | 111 | 55 | 3 |
| 30 FPS | 60 Hz | 121 | 61 | 30 | 2 |
| 30 FPS | 90 Hz | 181 | 61 | 30 | 3 |
| 30 FPS | 120 Hz | 241 | 61 | 30 | 4 |
| 30 FPS | 144 Hz | 289 | 58 | 28.8 | 5 |
| 30 FPS | 165 Hz | 331 | 56 | 27.5 | 6 |

The 90 Hz case paints 91 times rather than 181: one paint every two callbacks, about 45 FPS. The old
60 FPS path set a zero interval, so it painted all 181 callbacks. At 144 and 165 Hz the even integer
divisor paints every third callback, 48 and 55 FPS. The 30 FPS plan remains 30 FPS at 60/90/120 Hz and
uses 28.8/27.5 at 144/165 Hz because an integer divisor cannot hit exactly 30 there.

This is a count of paints, not a claim that the GPU frame time or thermal load falls by the same
percentage. The work removed at 90 Hz is half of the shared-loop paint callbacks; the actual GPU saving
depends on the scene, browser and device and remains unmeasured.

### Refresh estimation

`__tests__/frame-cadence.test.js` also covers:

- clean 60, 90, 120, 144 and 165 Hz interval series;
- doubled and tripled dropped callbacks, which still resolve the panel rate;
- fewer than four valid samples returning `null` (the nominal target is used);
- an uncommon 75 Hz rate not being snapped to a common rate;
- whole-millisecond timestamp streams for 60/90/120/144/165 Hz resolving to the same cadence as
  clean streams;
- a steady 180 Hz stream staying unsnapped at divisor 3 / 60 FPS instead of snapping to 165 Hz;
- a 20-second deterministic jitter run for 60/90/120/144/165 Hz asserting one divisor, no cadence
  churn and an average within 2.5 FPS of the target;
- same-turn duplicate timestamps from sibling loops being ignored;
- a 250 ms suspension resetting the window;
- a non-monotonic timestamp resetting the window;
- target 0 returning a paused cadence;
- `frameStepScale` preserving 1.0 at 60 FPS and producing 1.333/1.25/1.091 at 45/48/55 FPS.

### Monitor classification

`__tests__/performance-monitor.test.js` adds and passes:

- 45 FPS against its own 45 FPS emitted target: **healthy**, target 45, thresholds 37.5/21 FPS,
  37.3/93.3 ms p95 and 66.7 ms long-frame;
- the same 45 FPS against the nominal 60 FPS target: **strained**, target 60, warning
  `frame-rate-below-target`;
- a source changing from 60 to 45: **warming**, reset reason `target-change`, then healthy at 45;
- the existing 60 FPS, 30 FPS, pause, idle, target-change, plan-change and duplicate-sample behaviour
  remains green.

### Shared consumers and reveal storyboard

`__tests__/adaptive-performance.test.js` now covers the shared loop at 60, 90, 120, 144 and 165 Hz for
both 60 and 30 FPS plans, including the emitted `fps`, `refreshRate`, `divisor` and the frame delta.
The source-preservation test confirms Starfield, TwinklingStars, ShootingStars, Aurora and the homepage
canvas all route through `createAdaptiveFrameLoop` and use `frameStepScale`; the artwork, density,
reduced-motion branches and particle counts remain asserted.

`DailyResonance.tsx` previously called React's `setMotion` on every raw `requestAnimationFrame` during
the reveal. It now keeps every motion value and the completion check on the raw callback, but commits
`setMotion` only when `isFrameDue(lastMotionPaint, elapsedMs, cadence.fps)` is true. At 90 Hz that is
one React commit every two callbacks. The component's completion timer remains the authority for phase
hand-offs, and the reduced-motion path never starts this storyboard.

### Commands actually run

| Command | Result |
| --- | --- |
| `corepack pnpm install --frozen-lockfile` | **PASS**, 456 packages, no lockfile change; Node 24 vs 26 engine warning |
| `corepack pnpm exec vitest run __tests__/frame-cadence.test.js __tests__/adaptive-performance.test.js __tests__/performance-monitor.test.js` | **PASS**, 3 files / 129 tests |
| `corepack pnpm exec vitest run` (five reveal suites) | **PASS** (covered by the full suite below; not separately rerun after the review repair) |
| `corepack pnpm exec vitest run` (full suite) | **PASS**, 139 files / 1,746 tests, 47.95 s |
| `corepack pnpm exec tsc --noEmit` | **PASS**, exit 0 |
| `./freebuff-verify.sh --pre-submit` | **PASS**, Spec Kit artifacts verified, 435 Python checker tests passed |
| `corepack pnpm build` | **PASS**, Next.js 16.4.6 webpack build, 21 static pages |
| `.next` + `public` byte sum | **406.30 MiB (426,038,448 bytes)**, strictly below 495 MiB |
| `git diff --check` | **PASS**, no whitespace errors |

The pre-submission changed-code review printed one advisory, confirmed warning at
`__tests__/hero.test.js:1` for an `it.only`. That file is pre-existing, is not in this diff and was not
modified. It is advisory, not a hard finding, and did not fail the gate.

## Preserved behaviour

- No change to `app/lib/lucky-meter/meter-scene.js`, `graphics-capabilities.js`, `resolveRenderQuality`,
  the density steps, the high tier, MSAA, materials, lights, geometry, particle counts, winter colours,
  artwork or animations.
- Spec 278's SC-001 (high at 3×), SC-003 (ratio at least 2.4) and
  `tests/visual/lucky-meter-a17-render-quality.spec.ts` are untouched. The A17 browser check is a
  PR-triggered check and was not re-run locally.
- 2× remains the documented first resolution fallback and 1.6× the lower fallback. Neither is
  implemented, and no 2× cap or tier downgrade was introduced.
- The 60 FPS plan's nominal `frameRate` remains 60; the emitted cadence is a separate diagnostic.
- Hidden-page and reduced-motion pause behaviour is unchanged; the loop still stops scheduling.
- The stage and Canvas 2D surface own elapsed-time clocks; their draw callbacks ignore the new second
  argument.

## Not verified, limitations and separate follow-up

- **No phone evidence.** No live FPS, GPU time, thermal state, first-composite or Samsung Internet
  behaviour was measured or requested. The 45/48/55 cadence is deterministic; its real-device benefit is
  an engineering estimate from the paint count.
- **No local browser/visual run.** Playwright, Visual QA, CodeQL and OpenNext validation are
  PR-triggered. The source-level preservation guards and the full Vitest suite are the local evidence.
- **Node version.** The workspace runs Node 24.22.1 while `package.json` pins Node 26.x. The frozen
  install, Vitest, TypeScript and the Next.js build all completed; CI's pinned Node 26 remains
  authoritative.
- **Separate optimization opportunity, not implemented:** the `DailyResonance` storyboard still
  computes every motion value on every raw callback, even when the React commit is skipped. Moving that
  computation to a time-based sampler would reduce main-thread work further, but it changes reveal
  timing and is outside this cadence task. A runtime resolution governor and an MSAA change remain
  deferred until on-device frame-time evidence exists.
