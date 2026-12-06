# Implementation Plan: Lucky Meter Spark Writing

**Branch**: `freebuff/851578259f129238c4ad4e3d-spec-276` | **Date**: 2026-12-06 | **Spec**: `specs/276-lucky-meter-spark-writing/spec.md`

**Input**: `specs/276-lucky-meter-spark-writing/spec.md`

## Summary

Keep the existing dust Points object and the existing writing architecture. Add one pure module
that owns the dust projection and writing envelope, a runtime soft sprite and a writing pose in
`meter-scene.js`, a live `{ active, penX, progress }` probe from the writer to the scene, and a
scoped CSS module that replaces the glyph fade with a 300 ms clip wipe. No second particle surface,
renderer, timeline or dependency is introduced.

## Technical Context

**Language/Version**: JavaScript and TypeScript on Node.js 26.14.0, React 19, Next.js 16.4.6.

**Primary Dependencies**: Existing lazy-loaded `three@0.187.0` and `app/lib/graphics/particles.js`.
No package is added or upgraded.

**Storage**: None. Selection, result and daily-use persistence are untouched.

**Testing**: Vitest unit/component suites, a gated Playwright capture harness, TypeScript, the
pre-submission gate, the full suite and the production build. CI Visual QA covers composition.

**Target Platform**: Cloudflare Workers via OpenNext; identical visitor code on mobile and desktop.

**Project Type**: Next.js App Router experience with a Three.js meter scene.

**Performance Goals**: One existing Points object, one extra texture generated once, one material
size write and one vector write per frame. No extra draw call, light, analyser or shader.

**Constraints**: Preserve counts, seed, schedule, cursor, hold, typography, layout, reduced motion
and the tier contract. Production build strictly below 495 MiB. `app/globals.css` is protected, so
the glyph wipe lives in a scoped CSS module.

**Scale/Scope**: One new pure module, one new CSS module, three touched components/modules, three
test files, one gated capture harness.

## Constitution Check

| Gate | Result |
| --- | --- |
| Authoritative instructions | Pass — follows `AGENTS.md` 🟢 Shared and 🔵 Freebuff instructions. |
| Spec Kit sequence | Pass — specify, plan, tasks and implement recorded in this feature. |
| Source of truth | Pass — schedule stays in `storyboard.js`; dust stays in `meter-scene.js`. |
| Preservation | Pass — message, typography, timing, spacing, layout, cursor, hold and tiers untouched. |
| Protected files | Pass — `app/globals.css` is not edited; the wipe is a scoped CSS module. |
| Resource conservation | Pass — no dependency, committed image, paid service or competing renderer. |
| QA integrity | Pass — no checker, workflow, baseline or test is weakened. |
| Build limit | Expected pass — JavaScript and CSS only; measured in verification. |

## Design and Changes

### Dust projection and envelope

`app/lib/lucky-meter/spark-writing-dust.js` exports the authored constants and pure helpers:

- `sparkDustSizeForCssPixels(cssPixels, canvasCssHeight)` inverts the scene's point projection
  (`size × height / (2 × distance)`, distance 7.149 at the 4.1-unit stage extent) so a requested CSS
  size is correct at any device pixel ratio.
- `sparkDustPose(blend, penX)` returns the interpolated lift, forward offset, x scale, y scale,
  sprite size multiplier and pen lean, clamped and finite.
- `sparkDustProjection({ blend, penX, height, restSize })` returns the world-space y span projected
  to stage fractions, so tests can assert the top-band, span and floor thresholds without a browser.
- `SPARK_DUST_WRITING_CSS_PX = 5.5`, `SPARK_DUST_CORE_CSS_PX = 2.5`,
  `SPARK_DUST_SETTLE_HOLD_SECONDS = 2.8`, `SPARK_DUST_WAKE_BLEND_PER_FRAME = 0.14`.

### The scene

`meter-scene.js`:

- Generates a 64 × 64 radial-gradient canvas texture once and assigns it to the existing dust
  material, so the mote is a soft round sprite rather than a square point.
- Adds `setSparkWriting(active)`: clears the settle timer, restarts a sleeping surface (never a
  failed one) and records a 2.8 s hold when writing ends.
- Blends a `dustWriting` scalar toward the active target with `dampPerFrame`, then writes the pose:
  `position.y` 0.2 → 1.0, `position.z` 0 → 0.45, `scale.x` 1 → 1.7, `scale.y` 1 → 0.85,
  `position.x` = bounded pen lean, and `material.size` from the rest size to the 5.5 CSS px size.
- Raises the dust intensity during writing and includes the writing window and hold in `atRest`, so
  the field animates through the Spark and then returns to the existing sleep.
- Reads the live pen from the writing probe at most once per frame.

### The writer and probe

`LuckyMeterSkyWriting.tsx` accepts an optional `writingProbe` ref. On each revealed count it writes
`active`, `penX` and `progress`: `penX` is the measured tip position inside the text line, clamped
0–1. `DailyResonance` owns the ref and passes it to both the writer and the stage; the stage passes
it to the scene once and applies `setSparkWriting` whenever `sparkWriting` changes.

### The ink wipe

`components/LuckyMeterSkyWriting.module.css` defines a more specific selector than the global
`.lucky-sky-writing__char[data-state='revealed']` rule, so the protected global stylesheet is not
edited:

```css
@keyframes luckyInkWipe {
  0%   { clip-path: inset(-0.25em 100% -0.25em 0); }
  60%  { clip-path: inset(-0.25em -0.08em -0.25em 0); }
  100% { clip-path: inset(-4em); }
}
```

The same 300 ms and curve as today; the front crosses the glyph in 180 ms and the bloom is
released after it. A clipped `::after` radial wet edge follows the front, fades by 85 % and is
disabled for resumed glyphs and reduced motion. `clip-path` does not affect layout.

### Repository structure

```text
app/lib/lucky-meter/spark-writing-dust.js     # size, pose, projection, thresholds
app/lib/lucky-meter/meter-scene.js            # soft sprite, writing pose, wake and hold
components/LuckyMeterSkyWriting.tsx           # probe measurement, module classes
components/LuckyMeterSkyWriting.module.css    # ink wipe and wet edge
components/LuckyMeterStage.jsx                # writing prop, probe wiring
components/DailyResonance.tsx                 # probe ref, writer/stage props
tests/visual/lucky-meter-spark-writing.spec.ts# gated before/after capture harness
__tests__/lucky-meter-spark-writing-dust.test.js
__tests__/lucky-meter-sky-writing.test.jsx
__tests__/lucky-meter-spark-writing-css.test.js
specs/276-lucky-meter-spark-writing/*
memory-bank/{activeContext,progress,techContext}.md
```

## Verification Plan

- Capture the writing midpoint and hold at 1440 × 900 and 390 × 844 before and after the change,
  inspect the images and measure the sprite, distinct motes, brightness and distribution.
- Focused Vitest suites for the dust module, the writer probe and the wipe stylesheet, plus the
  existing sky-writing, stage, cinematic and audio suites.
- `pnpm exec tsc --noEmit`.
- `pnpm run test`.
- `SPEC_KIT_BASE_REF=1dccd882 ./freebuff-verify.sh --pre-submit`.
- `pnpm build`, then measure combined `.next` + `public` against 495 MiB.

## Complexity Tracking

No constitution violations. No new runtime, renderer, dependency or workflow is introduced.
