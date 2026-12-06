# Implementation Plan: Lucky Meter Core Cinematics

**Branch**: `freebuff/851578259f129238c4ad4e3d-spec-275` | **Date**: 2026-12-06 | **Spec**: `specs/275-lucky-meter-core-cinematics/spec.md`

**Input**: `specs/275-lucky-meter-core-cinematics/spec.md`

## Summary

One motion clock for the wheel, one Canadian 11-point medallion built from the shared maple relief
machinery, and a number token whose numeral is genuinely in front of its plate. The work is confined
to the production meter scene and three small pure modules, plus their tests.

## Technical Context

**Language/Version**: JavaScript and TypeScript on Node.js 26.14.0, React 19, Next.js 16.4.6.

**Primary Dependencies**: Existing `three@0.187.0` (lazy-loaded), the shared creative runtime,
material library and light rig. No package is added or upgraded.

**Storage**: None. Selection, result and daily-use persistence are untouched.

**Testing**: Vitest unit/component suites (`__tests__/lucky-meter-*`), TypeScript, the pre-submission
gate, the full suite and the production build. CI Visual QA covers rendered composition.

**Target Platform**: Cloudflare Workers via OpenNext; identical visitor code on mobile and desktop.

**Project Type**: Next.js App Router web experience with a Three.js meter scene.

**Performance Goals**: No added draw pass, light, analyser, shader or material on any tier. The
medallion's relief is static geometry built once; the flip only writes transforms and one emissive
scalar.

**Constraints**: Preserve five turns, twelve segments, the fixed 7:30 pointer, the selection and
transfer contracts, the storyboard timings, reduced motion and the tier contract. Production build
strictly below 495 MiB.

**Scale/Scope**: Three new pure modules, one shared geometry option, one finish tuning, the scene's
medallion and token sections, four test files.

## Constitution Check

| Gate | Result |
| --- | --- |
| Authoritative instructions | Pass — follows current `AGENTS.md` 🟢 Shared and 🔵 Freebuff instructions. |
| Spec Kit sequence | Pass — specify, plan, tasks and implement recorded in this feature. |
| Source of truth | Pass — timing remains in `storyboard.js`; selection remains in `reveal.js`. |
| Preservation | Pass — pointer leaf, falling leaves, tier contract, storage and accessibility untouched. |
| Protected files | Pass — no protected path is changed. |
| Resource conservation | Pass — no dependency, asset, paid service or generated capture is added. |
| QA integrity | Pass — no checker, workflow, baseline or test is weakened. |
| Build limit | Expected pass — JavaScript-only changes; measured in verification. |

## Design and Changes

### One clock for the wheel

`dialEase` becomes a piecewise kinematic profile: linear spin-up over 10 % of the window, constant
velocity to 62 %, then linear deceleration to zero, normalised so the total is exactly one. Peak
velocity is 1.316 × average. `sampleColourSpin` is unchanged in structure.

`meter-scene.js` assigns `state.wheelAngle = state.targetWheelAngle` and `state.leaf =
state.targetLeaf` directly. The remaining channels keep their authored per-frame fractions but run
through `dampPerFrame`, which converts the fraction into a rate (`−ln(1−p)·60`) and applies
`1 − e^(−rate·Δt)` with `Δt` from the scene's existing elapsed clock, clamped to 0.1 s.

### Canadian 11-point medallion

`app/lib/lucky-meter/medallion.js` uses the National Flag leaf's published construction geometry:
eleven points (an apex, four lobe pairs a side and the stem corners), with a notch inserted between
every adjacent pair so the silhouette has teeth rather than reading as a shield. Width 1.61, blade
plus stem height 1.74 — the flag's own 74.4 × 80.6 proportions.

`buildMapleLeafGeometry` gains an optional `outline` argument (default unchanged), so the medallion
reuses the dome, cup, bevel and per-band normal construction that already exists. The enamel is the
same relief at 84 % of the outline, lifted in front of the blade's crown so the gold dome cannot rise
through it. Vein targets come from `medallionVeinTargets`, derived from the outline's own points.

`medallionFlip(progress)` returns `turn`, `lift`, `scale`, `tilt` and `glint`: a −0.115 rad wind-up
that resolves by 26 %, an eased turn over 8–86 %, a 0.37 lift and 0.55 scale, and a damped wobble.
The scene consumes it directly; `WHEEL_FINISHES.medallion` gains a tighter, more metallic finish and
the emissive rides `glint`.

### The numeral travels

`app/lib/lucky-meter/number-token.js` records the plate as `0.62 × 0.46`, depth 0.06, bevel 0.02.
`NUMBER_TOKEN_NUMERAL_Z = depth + bevel + 0.008`, because `ExtrudeGeometry`'s bevel adds its
thickness beyond `depth`; the previous 0.082 sat inside a 0.092 front face. The numeral plane grows
to 0.52 and the texture is redrawn on a transparent 512² canvas with a fitted glyph, a dark keyline
and a contained bloom instead of the dark backing disc. `numberTokenPresence(transfer)` keeps the
numeral at opacity 1 while the plate emissive peaks at 0.32 and the halo at 0.36, and tapers the
trail out before 0.88.

### Repository structure

```text
app/lib/lucky-meter/medallion.js          # outline, vein targets, flip profile
app/lib/lucky-meter/number-token.js       # token construction and presence
app/lib/lucky-meter/motion-time.js        # clamped delta and damped approach
app/lib/lucky-meter/reveal.js             # kinematic dial profile
app/lib/lucky-meter/meter-scene.js        # direct wheel/leaf assignment, medallion, token
app/lib/gpu-geometry.js                   # optional outline for the shared relief
app/lib/graphics/materials.js             # medallion finish tuning
__tests__/lucky-meter-{reveal,motion-time,medallion,number-token}.test.js
specs/275-lucky-meter-core-cinematics/{spec,plan,tasks}.md
memory-bank/{activeContext,progress,techContext}.md
```

## Verification Plan

- Focused Vitest suites for the four touched areas plus the transfer, wheel-material, dimensional
  renderer, stage and cinematic lifecycle suites.
- `pnpm exec tsc --noEmit`.
- `pnpm run test`.
- `SPEC_KIT_BASE_REF=<base> ./freebuff-verify.sh --pre-submit`.
- `pnpm build`, then measure combined `.next` + `public` against 495 MiB.
- Playwright/Visual QA if the repository browser tooling is available in this environment; otherwise
  report it as unavailable and leave rendered verification to CI.

## Complexity Tracking

No constitution violations. No new runtime, renderer, dependency or workflow is introduced.
