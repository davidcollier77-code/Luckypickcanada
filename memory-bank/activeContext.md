# Active Context — Adaptive frame cadence (Spec 281)

**Updated:** 2026-12-07
**Base:** `main` at `a882b51`, the squash merge of PR #2136 (Spec 280).
**Task branch:** `freebuff/775fd1553bd6353850abf127`
**Spec Kit feature:** `specs/281-adaptive-frame-cadence`
**PR:** pending creation.

## Current task

Enforce the shared adaptive frame loop's intended cadence. The old 60 FPS path used a zero interval
and painted every `requestAnimationFrame` callback. A 90 Hz Galaxy A17 5G now paints an even 45 FPS,
a 60 Hz or 120 Hz display paints 60, a 144 Hz display paints 48 and a 165 Hz display paints 55. The
high tier, 3× density, MSAA, materials, lights, geometry, particle appearance, winter colours and
artwork are unchanged. 2× remains the first fallback only.

## Implemented

- `app/lib/frame-cadence.js` is a pure module: `resolveFrameCadence` uses
  `divisor = ceil(refresh / target)`, `estimateRefreshRate` uses a lower-quartile rAF interval and
  snaps to 60/90/120/144/165 within 4%, `observeRefreshTimestamp` owns the one shared rolling
  estimator, `isFrameDue` is the common skip rule and `frameStepScale` converts a paint delta into a
  60 FPS-relative step.
- `createAdaptiveFrameLoop` resolves the live cadence on every callback, skips early callbacks, passes
  `(delta, fps, refreshRate, divisor)` as the second draw argument, records the emitted cadence as the
  monitor target, and resets the delta after a suspension. The zero-interval 60 FPS path is gone.
- The adaptive plan now reports `refreshRate` and `cadence`; its nominal `frameRate` remains 60 or 30.
- The monitor accepts an optional per-source emitted cadence. A 45 FPS stream is healthy against 45
  and strained against 60; a cadence change resets the window with `target-change`.
- Starfield, TwinklingStars, ShootingStars, Aurora and the homepage canvas scale their per-frame
  increments by `frameStepScale(delta)`, preserving one second of authored motion at 45/48/55 FPS.
- `DailyResonance.tsx` computes its storyboard values from elapsed time as before, but commits
  `setMotion` only when the resolved cadence is due. At 90 Hz that halves the React commits; the
  completion check and timer-owned phase hand-offs still run every callback.
- The architecture contract, graphics README, `techContext.md` and the Spec 281 evidence record the
  rule. `.specify/feature.json` points to `specs/281-adaptive-frame-cadence`.

## Verified

- Focused cadence, adaptive-loop and monitor suites: **3 files / 121 tests** passed.
- Five reveal component suites: **5 files / 44 tests** passed.
- Full Vitest: **139 files / 1,738 tests** passed in 55.22 s.
- TypeScript `--noEmit`: exit 0.
- `./freebuff-verify.sh --pre-submit`: passed; 435 Python checker tests passed and the Spec Kit
  artifacts were verified. One pre-existing advisory `it.only` warning in `__tests__/hero.test.js`
  remains; that file is not in this diff.
- Production build: **406.26 MiB (425,990,133 bytes)** for `.next` + `public`, below 495 MiB.
- Deterministic 2 s counts: 90 Hz 91 paints vs 181 callbacks (45 FPS); 144 Hz 97 vs 289 (48 FPS);
  165 Hz 111 vs 331 (55 FPS); 60/120 Hz 121 vs 121/241 (60 FPS).

## Not verified

- No physical phone FPS, GPU time, thermal, first-composite or Samsung Internet evidence was collected
  or requested. The paint-count reduction is not a measured frame-time reduction.
- Playwright, Visual QA, CodeQL and OpenNext are PR-triggered and have not run locally.
- The workspace runs Node 24.22.1 while the repository pins Node 26.x; the install, tests, TypeScript
  and build still completed, and CI's pinned Node remains authoritative.

## Preserved

- The high tier, 3× density, MSAA, materials, lighting, geometry, particle counts, winter palette,
  artwork, CSS fallback, audio, reduced motion and storyboard timings are unchanged.
- Spec 278's 3× criteria and A17 2.4× assertion are untouched.
- 2× remains the first resolution fallback and 1.6× the lower fallback; neither is implemented.

## Next

- Commit, push, and open one regular, non-draft PR against `main`. Leave it open and unmerged for owner
  review. The further storyboard computation optimization and any resolution governor remain separate
  work.
