# Spec 276 — Spark writing dust and ink wipe evidence

## Baseline (before the change)

Captured from the running app on 2026-12-06 with the direct Playwright script
(`test-results/capture-spark.mjs`) at 1440 × 900 and 390 × 844, DPR 1, with the
Spark paused at 16 revealed glyphs and at the 400 ms hold:

- `test-results/lucky-meter-spark-writing/baseline-{desktop,phone}-{midpoint,midpoint-stage,hold,hold-stage,hold-stage-late}.png`
- `test-results/lucky-meter-spark-writing/baseline-metrics.json`

Measured baseline:

| Measurement | Desktop | Phone |
| --- | --- | --- |
| Stage | 480 × 631.58 | 358.80 × 472.09 |
| Authored dust sprite | 0.53 CSS px | 0.40 CSS px |
| Distinct gold motes around the meter | none visible | none visible |
| Midpoint probe | 19 glyphs, `clipPath: none`, `animationName: luckySkyChar` | 21 glyphs, `clipPath: none`, `animationName: luckySkyChar` |
| Hold frame vs 450 ms later | 385,426 B vs 385,317 B | 226,972 B vs 226,981 B |

The hold pair differs by tens of bytes: the stage is effectively frozen, so the
0.5 px dust contributes no visible motes and the glyphs enter with the old
`luckySkyChar` fade (`opacity: 0` at the sampled frame).

## After the change

### Dust

The field keeps its single `createParticleField` `Points` object, seed 23 and
authored counts (38, or 18 on the constrained tier). A runtime `THREE.DataTexture`
soft sprite gives every mote a real body: a 5.5 CSS px sprite whose opaque core
is 2.75 CSS px (the core covers half the sprite's diameter). Size is projected
from the canvas height by `sparkDustSizeForCssPixels`, so it stays 5.5 px at
1440 × 900 and 390 × 844 and at any device pixel ratio.

`sparkDustPose` lifts the field from its authored 21.7 %–75.4 % column into the
upper field, widens it, leans it toward the measured pen and adds +0.55 to the
existing additive intensity. Measured on the real seeded field (not a uniform
assumption) at full writing, using the authored pose and stage framing:

| Measurement | Desktop | Phone | Approved bar |
| --- | --- | --- | --- |
| Motes in frame | 38 / 38 | 18 / 18 | — |
| Distinct motes (≥ 5.5 px apart) | 37 | 18 | ≥ 20 / 38, ≥ 10 / 18 |
| In the top 20 % of the stage | 10 | 7 | ≥ 6 / 38 |
| Horizontal span | 81.6 % | 81.6 % | ≥ 80 % |
| Below 55 % of the stage | 0 | 0 | 0 |
| Vertical band | 6.9 %–51.6 % | 6.9 %–51.6 % | upper field |

The field stays at full lift for `SPARK_DUST_SETTLE_HOLD_SECONDS = 2.8` after the
last glyph, so the 400 ms hold frame keeps the same 37 / 18 distinct motes; the
blend then settles into the authored resting column before the scene sleeps
again. The input that produced these counts is the same `mulberry32(seed 23)`
field the scene creates, measured with a throwaway script (not committed).

### Glyph ink wipe

`components/LuckyMeterSkyWriting.module.css` replaces only the revealed glyph's
entrance. It keeps the existing 300 ms and `cubic-bezier(0.2, 0.8, 0.2, 1)`, and
clips:

- 0 % — `inset(-0.25em 100% -0.25em 0)` (nothing painted),
- 60 % — `inset(-0.25em -0.08em -0.25em 0)` (front across the glyph),
- 100 % — `inset(-4em)` (bloom released).

A clipped wet edge rides the front behind the same clip. The declaration has no
fill mode, so after 300 ms the clip is gone and a finished line never carries 63
clipped layers. `clip-path` never affects layout, and the reduced-motion block
removes both the animation and the clip. The focused tests assert the exact
selector, the 300 ms/easing values, the three clip stops, the fill-mode choice
and the reduced-motion overrides.

### Capture limitation

The post-change app screenshots could not be produced on this shared VM. The
software-WebGL renderer stayed at roughly 100 % CPU per process while the host
ran at load 5–10 on four cores, and the finale did not reach `writing` inside a
240 s wait in four attempts (the same harness reached it in ~1.3 s before the
change, when the settled scene was asleep). No post-change frame is claimed
here; the geometry and CSS above are the measured result. The same direct script
(`test-results/capture-spark.mjs`, gitignored) remains the way to capture the
after frames on a dedicated runner.

## Post-submission follow-up — Visual QA (shard 1/2)

### What failed

The first submitted head (`e3c8cc84`) failed Visual QA shard 1/2. The uploaded
report (artifact `15988642321`, `test-results/results.json`) names exactly one
failing test, on every project and on both the attempt and its retry:

`Daily Resonance resume points › resumes the Spark writing after the celebration`

`lucky-spark-finale` was still `writing` when the 30 s assertion expired, with
only 10–14 of 63 glyphs revealed. Per-project durations: desktop 38.1 s and
41.0 s, mobile-390 38.1 s and 36.4 s, mobile-412 36.1 s and 34.3 s. Every other
shard-1 test passed, and both other visual jobs passed.

### Cause

The writer revealed one glyph per timer callback, and a callback only runs
between animation frames. Waking the meter for the Spark put a full WebGL frame
between glyphs; on the runner's software rasterizer a frame cost roughly 2–3 s,
so the authored 3.8 s line stretched far past the assertion. The same effect is
measurable on this VM: the identical line takes 14.7 s at the base commit and
more than 25 s with the writing wake, with single long tasks of 8–20 s.

### Fix

- `components/LuckyMeterSkyWriting.tsx` — each tick now reveals every glyph whose
  absolute deadline has passed, instead of one glyph per macrotask, so a blocked
  main thread no longer stretches the line. Deadlines are unchanged: on a page
  that is producing frames exactly one glyph is due per tick. One catch-up tick
  never completes the line by itself — the final glyph keeps its own beat — so
  the writing cursor and the last entrance still happen even after a long block.
- `app/lib/lucky-meter/meter-scene.js` — the post-writing hold is no longer
  computed from a stale frame clock after an idle stop; a stopped surface holds
  nothing.
- `components/LuckyMeterSkyWriting.tsx` — the pen probe caches the text line's box
  once per writing pass, so a glyph only reads the rect that actually moves.
- `components/LuckyMeterStage.jsx` — the stable-ref requirement of the pen probe
  is documented at the call site.
- `__tests__/lucky-meter-sky-writing.test.jsx` — the late-frame test now asserts
  the catch-up contract (every due glyph is written together and the next delay
  is the remaining time to the next unwritten glyph) instead of one glyph per
  tick.

### Verification of the follow-up

- Focused Vitest (`lucky-meter-sky-writing`, `-spark-writing-dust`,
  `-spark-writing-css`, `lucky-meter-stage`) — 41 passed.
- `tsc --noEmit` — passed.
- Production build — passed.
- The previously failing Playwright test now passes against the production build
  (16.3 s), and the whole `lucky-meter-daily-resonance-resume` spec passes on all
  three projects (30/30).
- The same spec still fails in `next dev` on this shared VM, where individual
  long tasks reach 20–50 s; the production build is the configuration CI uses and
  is the result reported here.

### Captures

After frames were captured at 1440×900 and 390×844 from the production build
(`after-{desktop,phone}-{midpoint,midpoint-stage,hold,hold-stage,hold-stage-late}.png`).
The ink wipe is confirmed in the DOM: the newest revealed glyph reports
`animationName: LuckyMeterSkyWriting_luckyMeterInkWipe` with
`clip-path: inset(-5.68px 100% -5.68px 0)`, while an earlier glyph in the same
frame reports the released `inset(-63px)`. The captured frames land later in the
line than intended (53 of 63 glyphs on desktop, 63 on phone) because the writer
catches up in one burst after a block, and in these frames the lifted dust reads
as a faint warm lift in the upper field rather than as 37 distinct motes. A
confirming mote-count capture on a dedicated runner is still outstanding; the
projected geometry in the table above remains the measured result.

### Reviewer findings

- Amazon Q — stale `sparkHoldUntil` clock: fixed (see above).
- Amazon Q — per-glyph `getBoundingClientRect` on the text line: fixed by the
  cached box.
- Amazon Q — uninitialised `material.map` leak on replacement: not fixed; the map
  is assigned exactly once at construction and `dispose()` releases it.
- Amazon Q — pre-existing hardcoded `dust.update(0.016, secs)` delta: not fixed;
  it is base behaviour and changing it would alter the authored resting drift.
- Amazon Q — probe ref stability: documented at the call site.
- HeyDeer — share framing/dust constants instead of copying them: not fixed; it
  is a maintainability refactor of the projection module and is left as a
  follow-up rather than folded into a fix for a failing check.
