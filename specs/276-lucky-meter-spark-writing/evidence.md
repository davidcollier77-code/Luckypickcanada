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
existing additive intensity. Measured on the authored seeded field before the
shared quality scale (not a uniform assumption) at full writing, using the
authored pose and stage framing. The phone column models the constrained
request (18); the live headless capture later resolved the phone to balanced:

| Measurement | Desktop | Phone | Approved bar |
| --- | --- | --- | --- |
| Authored motes requested | 38 | 18 (constrained model) | — |
| Distinct motes (≥ 5.5 px apart) | 37 | 18 | ≥ 20 / 38, ≥ 10 / 18 |
| In the top 20 % of the stage | 10 | 7 | ≥ 6 / 38 |
| Horizontal span | 81.6 % | 81.6 % | ≥ 80 % |
| Below 55 % of the stage | 0 | 0 | 0 |
| Vertical band | 6.9 %–51.6 % | 6.9 %–51.6 % | upper field |

The field stays at full lift for `SPARK_DUST_SETTLE_HOLD_SECONDS = 2.8` after the
last glyph, so the hold keeps the same field before the blend settles into the
authored resting column and the scene sleeps again. The input to the table is
the authored `mulberry32(seed 23)` field, measured with a throwaway script (not
committed).

The live scene passes its resolved quality plan to `createParticleField`, which
applies the shared `particleScale` (1.2 high / 0.85 balanced / 0.55
constrained). The authored 38 request therefore renders as 46 motes on high, 32
on balanced and 10 on constrained (an authored 18 renders as 10 constrained).
The headless capture below resolved both viewports to balanced, so its live
field is 32 motes; the "38 / 18" in the table is the request, not the rendered
count. The midpoint capture measured the rendered field: 30 of 32 distinct
sprites on desktop and 23 of 32 on phone.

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

### True-midpoint capture (2026-12-06)

The post-change frames were produced against the production build with a
temporary Playwright harness (not committed) that pauses the page clock. The
writer was driven to glyph 32 of 63 (`schedule[31] = 1912 ms`), its true
midpoint, so a capture can no longer land near the end of the line. The dust
had 115 frames (1.84 s of 60 Hz frame time) to reach the writing pose before
the capture, where `dustWriting` is 1 − 0.86¹¹⁴ ≈ 1: the field is fully lifted.

At each viewport a second frame with `POINTS` draw calls suppressed isolates the
dust pixels, and connected-component counting on the two stage images measured:

| Measurement | Desktop 1440 × 900 | Phone 390 × 844 | Threshold |
| --- | --- | --- | --- |
| Writing edge | glyph 32 / 63 | glyph 32 / 63 | midpoint |
| Live field (balanced tier) | 32 | 32 | — |
| Distinct visible motes (Δ ≥ 6) | 30 | 23 | ≥ 20 / 38 |
| Median sprite | 5 × 5 px | 6 × 6 px | 5.5 ± 1 px |
| Median peak warm delta | 136 | 154 | visible |
| Motes in the top 20 % | 13 | 7 | ≥ 6 |

The motes read as distinct golden sprites over the sky and the instrument at
both sizes. The earlier "faint warm lift" observation came from a capture taken
after the line had finished, when the hold had expired and the field had already
settled; it was the capture's timing, not the effect. No code change was needed.
The stage captures are in `test-results/lucky-meter-spark-writing-midpoint/`
(ignored, temporary), with `metrics-*.json` and `mote-count-*.json` beside them.

### Completed-line capture (after state, 2026-12-06)

The same clock-paused harness was run on a fresh page per viewport and stopped
only after the final glyph: the writer reached glyph 63 / 63, `data-state`
became `written`, the writing cursor was removed, the closing flourish appeared
and the DOM text matched the 63-character Spark sentence exactly. The capture
was taken two frames (32 ms) after completion, while the 2.8 s dust hold still
had 2,768 ms to run, so this is the finished line. The last glyph's 300 ms wipe
is real-time and had released (`clip-path: none`) before each capture, so no
glyph is caught mid-wipe.

| Measurement | Desktop 1440 × 900 | Phone 390 × 844 |
| --- | --- | --- |
| Final glyph | 63 / 63, `written` | 63 / 63, `written` |
| Sentence in DOM | exact 63-character match | exact 63-character match |
| Writing cursor / flourish | removed / present | removed / present |
| Dust hold remaining at capture | 2,768 ms | 2,768 ms |
| Live field (balanced tier) | 32 | 32 |
| Distinct visible motes (Δ ≥ 6) | 27 | 23 |
| Median sprite | 5 × 6 px | 6 × 6 px |
| Median peak warm delta | 135 | 133 |
| Motes in the top 20 % | 11 | 9 |
| Measured vertical band | 0.5 %–55.2 % | 2.5 %–55.3 % |
| Measured horizontal span | 9.0 %–99.7 % | 11.9 %–87.8 % |

The measured band is the lifted writing pose, not the settled authored column
(21.7 %–75.4 %): the top band still holds 11 and 9 motes and the lowest sprite
reaches only about 55 % of the stage. The finished sentence reads at both sizes
and the isolated dust still reads as distinct golden motes, so no effect change
was needed. This is also the after-state counterpart to the earlier faint
observation: a completed line only looks empty once the 2.8 s hold has expired.

The full pages, stage frames, dust-isolated diffs and counts are in
`test-results/lucky-meter-spark-writing-complete/` (ignored, temporary):
`complete-{desktop,phone}.png`, `complete-{desktop,phone}-stage.png`,
`nodust-{desktop,phone}-stage.png`, `dust-diff-{desktop,phone}.png`,
`metrics-{desktop,phone}.json` and `mote-count-{desktop,phone}.json`.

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

The follow-up's after frames are described under "True-midpoint capture" above:
both viewports were stopped at glyph 32 of 63 with the dust fully lifted, the
motes were counted in pixels (30 of 32 desktop, 23 of 32 phone), and the ink
wipe is confirmed in the DOM at the same frame. The newest glyph reports
`animationName: LuckyMeterSkyWriting_luckyMeterInkWipe` with a partial
`clip-path` (`inset(-5.68px 100% -5.68px 0)` on desktop); the phone caught the
wipe at its released end (`inset(-62.328px …)`). The earlier frames that landed
at 53 / 63 and 63 / 63 glyphs were the capture's late timing, not a dust
regression.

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
