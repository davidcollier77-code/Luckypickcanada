# Active Context — Adaptive frame cadence (Spec 281)

**Updated:** 2026-12-08
**Base:** `main` at `a882b51`, the squash merge of PR #2136 (Spec 280).
**Task branch:** `freebuff/775fd1553bd6353850abf127`
**Spec Kit feature:** `specs/281-adaptive-frame-cadence`
**PR:** #2137, open, non-draft, unmerged.

## Current task

Enforce the shared adaptive frame loop's intended cadence. The old 60 FPS path used a zero interval
and painted every `requestAnimationFrame` callback. A 90 Hz Galaxy A17 5G now paints an even 45 FPS,
a 60 Hz or 120 Hz display paints 60, a 144 Hz display paints 48 and a 165 Hz display paints 55. The
high tier, 3× density, MSAA, materials, lights, geometry, particle appearance, winter colours and
artwork are unchanged. 2× remains the first fallback only.

## Implemented

- `app/lib/frame-cadence.js` is a pure module: `resolveFrameCadence` uses
  `divisor = max(1, ceil((refresh / target) × (1 − 0.06)))` and caps the emitted rate at the target,
  `estimateRefreshRate` uses a lower-quartile rAF interval and snaps to the nearest of
  60/90/120/144/165 within 8% (covering whole-millisecond quantization and jitter, and staying
  below the 165/180 Hz gap so 180 Hz keeps 60 FPS),
  `observeRefreshTimestamp` owns the one shared rolling estimator, `isFrameDue` is the common skip
  rule and `frameStepScale` converts a paint delta into a 60 FPS-relative step.
- `createAdaptiveFrameLoop` resolves the live cadence on every callback, skips early callbacks, passes
  `(delta, fps, refreshRate, divisor)` as the second draw argument, records the emitted cadence as the
  monitor target, and resets the delta after a suspension. The zero-interval 60 FPS path is gone.
- The adaptive plan now reports `refreshRate` and `cadence`; its nominal `frameRate` remains 60 or 30.
- The monitor accepts an optional per-source emitted cadence. A 45 FPS stream is healthy against 45
  and strained against 60; a cadence change resets the window with `target-change`.
- Starfield, TwinklingStars, ShootingStars, Aurora and the homepage canvas scale their per-frame
  increments by `frameStepScale(delta)`, preserving one second of authored motion at 45/48/55 FPS.
- `DailyResonance.tsx` computes its storyboard values from elapsed time as before, but commits
  `setMotion` only when the resolved cadence is due at the rAF callback timestamp. At 90 Hz that
  halves the React commits; the completion check and timer-owned phase hand-offs still run every
  callback.
- The architecture contract, graphics README, `techContext.md` and the Spec 281 evidence record the
  rule. `.specify/feature.json` points to `specs/281-adaptive-frame-cadence`.

## Verified

- Advisory review repair (Pullfrog P1 + HeyDeer medium): whole-millisecond 60 Hz previously resolved
  to 62.5 Hz / 31.25 FPS and 120 Hz to 125 Hz / 41.67 FPS; both now resolve to 60 FPS. The 20 s
  jitter runs drop from 39–756 cadence changes to 0–4. The reveal gate now uses the rAF timestamp.
- HeyDeer follow-up: the 10% band snapped a steady 180 Hz stream to 165 Hz and painted 45 FPS; the
  band is now 8%, so 180 Hz stays at divisor 3 / 60 FPS while 60–165 Hz are unchanged.
- Focused cadence, adaptive-loop and monitor suites: **3 files / 129 tests** passed.
- Full Vitest: **139 files / 1,746 tests** passed in 47.95 s, including the reveal suites.
- TypeScript `--noEmit`: exit 0.
- `./freebuff-verify.sh --pre-submit`: passed; the Spec Kit artifacts and Python checker suites were
  verified. One pre-existing advisory `it.only` warning in `__tests__/hero.test.js` remains; that file
  is not in this diff.
- Clean production build: **406.30 MiB (426,038,448 bytes)** for `.next` + `public`, below 495 MiB.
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

## 2026-12-08 — Lucky Meter arrival and entry (Spec 282)

- PR #2137 is merged into `main`; this work is based on that merge.
- The home-page CTA acknowledges the press synchronously (`flushSync`, `data-opening`, `aria-busy`,
  polite status) and unlocks the shared Howler context in the same gesture. The prefetch policy and
  `IntentPrefetchLink` are unchanged: the measured wait was route chunk/RSC/hydration work, not the
  intent policy.
- The arrival is settled on its first frame (no assembly), holds 2.8 s, crosses in one 2.8 s breeze
  with a 0.9 s lift spread and a 0.7 s quiet beat, then Start. Every value derives from
  `STORYBOARD_TIMING`; `meterSettleMs` owns the instrument's CSS entrance.
- The arrival canvas now uses `createAdaptiveFrameLoop`; there is no second scheduler.
- The breeze reuses `/sounds/mixkit-cinematic-whoosh.mp3` with the leaf recording as rustle, joins the
  eager set, and is gated by `allowSpeculativeAudio()` and reduced motion. A direct visit stays
  silent by design.
- The compact widget is unchanged: no embed references, no sitemap entry, and `frame-ancestors 'self'`
  with `X-Frame-Options: SAMEORIGIN` prevent third-party framing.
- `components/DailyResonance.tsx.orig` and `.rej` were removed.

## Next

- Open the regular, non-draft PR for Spec 282, leave it unmerged, and hand off the verification
  report. Widget redesign, celebration-surface prewarming (#9) and resolution-governor work remain
  separate tasks.
