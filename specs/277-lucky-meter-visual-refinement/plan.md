# Implementation Plan: Lucky Meter Visual Refinement

**Branch**: `freebuff/ed32cd41a1036d4c2ff98f46` | **Date**: 2026-12-06 | **Spec**: `specs/277-lucky-meter-visual-refinement/spec.md`

**Input**: `specs/277-lucky-meter-visual-refinement/spec.md`

## Summary

Four small, testable workstreams over the existing meter, in this order:

1. One shared CSS maple silhouette derived from `CANADIAN_MAPLE_OUTLINE`, used by the fallback
   centre and pointer. The 3D medallion is untouched because production already renders it.
2. One intro timeline. The storyboard's intro constants become the only source; the arrival module
   derives every leaf duration from them, and the stage receives a CSS entrance and one warm light
   bloom driven by that same timeline.
3. A larger gold colour plaque with a scoped CSS module for its DOM text: two lines, responsive
   sizes, no truncation at 320 px. The bowl, stand and spout are untouched.
4. A real illuminated transfer path: two additive tubes following the existing
   `numberTransferPath`, a brighter numeral, a seated 3D numeral through the settle, and a DOM
   hand-off in the same frame.

No dependency, renderer, asset or style framework is added.

## Technical Context

**Language/Version**: JavaScript and TypeScript on Node.js 26.14.0, React 19, Next.js 16.4.6.

**Primary Dependencies**: Existing `three@0.187.0`. No package is added or upgraded.

**Storage**: None. Selection, result and daily-use persistence are untouched.

**Testing**: Vitest unit/component suites, TypeScript, the pre-submission gate, the full suite, the
production build and gated Playwright captures at 320, 390, 412, 820, 844 landscape and 1440.

**Target Platform**: Cloudflare Workers via OpenNext; identical visitor code on mobile and desktop.

**Project Type**: Next.js App Router experience with a Three.js meter scene.

**Performance Goals**: One extra quad for the fallback art (CSS only), two tube meshes and one quad
created once for the transfer, one CSS-animated intro on the existing scene element. No new frame
loop, analyser, draw call per frame, image or texture beyond one runtime sprite for the beam.

**Constraints**: Preserve all 48 colours, selection, wheel, bowl, stand, spout, medallion artwork,
audio cues, reduced motion and every post-Start storyboard timing. Production build strictly below
495 MiB. `app/globals.css` is protected, so all new styling lives in scoped CSS modules.

**Scale/Scope**: One new pure module for the maple clip, one for the beam envelope, two CSS
modules, four touched meter modules/components, focused tests, one evidence record.

## Constitution Check

| Gate | Result |
| --- | --- |
| Authoritative instructions | Pass — follows `AGENTS.md` 🟢 Shared and 🔵 Freebuff instructions. |
| Spec Kit sequence | Pass — specify, plan, tasks and implement recorded in this feature. |
| Source of truth | Pass — storyboard owns intro timing; `numberTransferPath` owns the flight. |
| Preservation | Pass — medallion artwork, selection, wheel, bowl, audio and post-Start anchors untouched. |
| Protected files | Pass — `app/globals.css` is not edited; new styling is scoped CSS modules. |
| Resource conservation | Pass — no dependency, committed image, paid service or competing renderer. |
| QA integrity | Pass — no checker, workflow, baseline or test is weakened. |
| Build limit | Expected pass — JavaScript and CSS only; measured in verification. |

## Design and Changes

### 1. Shared maple silhouette

`app/lib/lucky-meter/maple-clip.js` exports `mapleClipPath(options)` and
`MAPLE_CLIP_ASPECT`. It projects `CANADIAN_MAPLE_OUTLINE` into a CSS `polygon()` with the outline's
own bounds, top-down Y, and four-decimal percentages, so the fallback leaf and pointer are the
genuine flag leaf rather than an approximation. `LuckyMeterStage` uses the result for
`CSS_LEAF_CLIP` and for the fallback leaf's inline clip path (previously the centre leaf had no
clip path at all). The pointer keeps its existing rotation and placement.

### 2. One intro timeline

`STORYBOARD_TIMING` gains the two intro-only constants that were private to the arrival module
(`leafAssembleMs`, `leafLiftSpreadMs`). `arrival-leaves.js` derives `restMs`, `assembleMs`,
`liftSpreadMs` and `flightMs` from the storyboard, and bounds each leaf's random flight so the last
leaf can never leave after `leafHoldMs + leafBreezeMs`. `getArrivalDurationMs` therefore matches
`ARRIVAL_TOTAL_MS - startDelayMs` as an upper bound and Start is deterministic.

`arrival-leaves.js` also exports `sampleArrivalInstrument(elapsedMs)`, a pure description of the
instrument's arrival: entrance progress over the assembly window, a hold, one bloom during the
breeze and a settled resting glow.

`components/LuckyMeterArrival.module.css` animates the existing `.lucky-meter-stage__scene` element
(opacity, translate/scale, and a warm radial glow behind it) with durations supplied from the
arrival constants as CSS variables. `LuckyMeterStage` accepts `arrival` and applies the module
class and the variables. `DailyResonance` passes `arrival={!result}` and adds a small lift to the
existing Start slot transition. The entrance completes inside 900 ms, the whole composition is
settled before Start appears, and reduced motion disables the entrance and keeps a static glow.
No post-Start value changes.

### 3. Lucky Colour plaque

`METER_LAYOUT.colourBar` grows from `1.16 × 0.25` at `-1.54` to `1.44 × 0.34` at `-1.58`, with
`textY` and `labelY` offsets. The 3D bar's engraving plane and end caps follow the layout, and the
bowl, stand, spout and wheel are untouched. `components/LuckyMeterColourBar.module.css` lays the
DOM text out on two centred lines — the full colour name, then the chip plus season — with
`clamp()` sizes that stay at or above 9 px for the name and 8 px for the season at 320 px, no
ellipsis and no clipping. The inline font-size and nowrap overrides are removed. A small test
matrix renders every one of the 48 names at the narrow widths and asserts no truncation attributes
and a plaque inside the stage.

### 4. Magical transfer

`app/lib/lucky-meter/transfer-beam.js` owns the beam's pure presence: an illuminated path grows
with the storyboard's transfer progress, fades before the plaque and disappears at the settle.

`meter-scene.js` builds two additive tubes along the same `numberTransferPath` curve used by the
token, draws them with `setDrawRange` up to the token's head, and adds a soft travelling head glow.
The numeral gains a small additive glow plane so it stays the brightest moving element. The token
now remains seated at the plaque with its numeral visible through the 700 ms settle, and the DOM
value mounts in the same frame the seated numeral is removed. The plaque's internal glow rises with
the arrival and a new flare quad gives it one contained pulse. No timing, path or position changes.

## Repository structure

```text
app/lib/lucky-meter/maple-clip.js              # shared CSS maple projection
app/lib/lucky-meter/transfer-beam.js           # beam presence envelope
app/lib/lucky-meter/arrival-leaves.js          # storyboard-derived timeline + instrument sample
app/lib/lucky-meter/storyboard.js              # intro-only constants (single source)
app/lib/lucky-meter/meter-layout.js            # larger colour plaque, text offsets
app/lib/lucky-meter/meter-scene.js             # beam meshes, seated numeral, plaque flare
app/lib/lucky-meter/number-token.js            # hand-off and glow presence
components/LuckyMeterStage.jsx                 # maple clip, arrival class, plaque markup
components/LuckyMeterArrival.module.css        # instrument entrance and light bloom
components/LuckyMeterColourBar.module.css      # plaque typography and layout
components/DailyResonance.tsx                  # arrival prop, Start lift
__tests__/lucky-meter-maple-clip.test.js
__tests__/lucky-meter-arrival-leaves.test.js
__tests__/lucky-meter-instrument-responsive.test.js
__tests__/lucky-meter-number-transfer.test.js
__tests__/lucky-meter-number-token.test.js
__tests__/lucky-meter-stage.test.jsx
__tests__/lucky-meter-colour-plaque.test.jsx
specs/277-lucky-meter-visual-refinement/*
memory-bank/{activeContext,progress,techContext}.md
```

## Verification Plan

- Confirm production's 3D and fallback paths before and after (already captured before the change).
- Playwright captures at 320, 390, 412, 820, 844 landscape and 1440 × 900 for the idle composition,
  the intro at several times and the complete transfer at several progress points.
- Focused Vitest suites, then `pnpm run test`, `pnpm exec tsc --noEmit`, the pre-submission gate
  and `pnpm build` with the combined `.next` + `public` size measured against 495 MiB.
- Record the actual results and any unverified item in `evidence.md` and the PR body.

## Complexity Tracking

No constitution violations. No new runtime, renderer, dependency or workflow is introduced.
