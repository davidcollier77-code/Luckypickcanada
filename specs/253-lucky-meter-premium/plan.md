# Implementation Plan: Lucky Meter Premium Construction and Reveal Presentation

**Branch**: `freebuff/1fae88d6762b8bbe9bb83102` | **Spec**: `specs/253-lucky-meter-premium/spec.md`

**Input**: Owner's premium-visual instruction with two construction references.

## Summary

One visual pass over the existing Lucky Meter scene, its DOM readout, its CSS composition and
its two presentation sequences:

1. **Meter construction** — rebuild the chamber stack (rounded colour block, glass face, gasket,
   raised gold frame), add machined gold detail and instanced static parts, rebuild the bowl as a
   closed thick-walled faceted lathe, enrich the environment and the centre well.
2. **Reading presentation** — colour panel names the colour and season with no HEX; screen-reader
   announcements do the same; centre hierarchy polished in CSS.
3. **Composition** — phones get a slightly larger, lower stage; desktop framing is unchanged.
4. **Sequences** — the Spark finale gains presentation-only arrival lighting and depth; the
   opening leaves gain an accumulate → settle → gust choreography inside the existing duration.

## Technical Context

**Language/Version**: JavaScript (ES modules), React 19, Next.js App Router, Three.js 0.187
loaded lazily through the existing runtime, CSS.

**Primary Dependencies**: `app/lib/graphics/runtime.js` (`createCreativeSurface`),
`app/lib/graphics/materials.js`, `app/lib/graphics/lighting.js`,
`app/lib/graphics/particles.js`, `app/lib/lucky-meter/meter-layout.js`,
`app/lib/lucky-meter/storyboard.js`, `app/lib/lucky-meter/arrival-leaves.js`,
`app/lib/lucky-meter/leaf-wind.js`, Motion 14 (already integrated).

**Affected files**: `app/lib/lucky-meter/meter-scene.js`,
`app/lib/lucky-meter/arrival-leaves.js`, `components/LuckyMeterArrivalLeaves.jsx`,
`components/LuckyMeterStage.jsx`, `components/DailyResonance.tsx`,
`components/LuckyMeterSkyWriting.tsx` (presentation only), `app/globals.css`, the affected
Vitest and Playwright specs, Spec Kit artifacts and the Memory Bank.

## Constitution and Governance Check

- No dependency, lockfile, workflow, secret, protected file or deployment configuration changes.
- The existing renderer, readiness hub, quality tiers, light budget, CSS fallback, reduced-motion
  support and Milky Way background are reused; nothing competing is added.
- Selection, storage, timing, audio, tier events and artwork are unchanged.
- No Visual QA baseline is updated; the only committed screenshot is the homepage, which this
  change does not touch.
- One feature directory, one task; no second feature artifact set.

## Research Decisions

| Decision | Rationale |
| --- | --- |
| Chamber colour block keeps its per-cell shader; the glass face is a separate transparent layer | The palette entry must stay exact, so the block keeps `uColor`; the face adds rounded-glass gloss and refraction on top without tinting the stored colour. |
| Instance the static gold plate, frame, back and gasket | They share one geometry and one material each, so twelve meshes per part become one draw call per part; the extra detail then costs less than the flat version it replaces. |
| Bowl as a closed cross-section lathe, not two shells | A single closed profile revolved once gives real wall thickness, a visible rim and an inner floor with no double-blend pass and no extra material. |
| Body depth from object-space height plus radial normal, not UV | A closed profile's `uv.y` runs through the rim, so height is the only stable depth signal for both walls. |
| Keep the existing fill/crystal shader families | They are already the project's glass language; the pass extends their uniforms and the geometry that feeds them. |
| Mobile presence through CSS width and a translate offset | The camera, geometry and `stageFraming` stay identical, so canvas, DOM overlays and fallback remain aligned at every viewport. |
| Arrival leaves gain an assembly phase inside `restMs` | The total arrival duration is pinned by the storyboard; accumulating, settling and lifting inside it changes choreography without changing reveal timing. |
| Spark finale stays CSS/DOM | The Spark is deliberately sky-written text; a WebGL substitute would replace the established effect, which the owner forbids. |
| Seed the twelve chamber materials from the current season at construction | The wheel's first frame is then the season's twelve colours instead of one highlight gold. The parent's palette still arrives through `setState` and takes over, so nothing about automatic seasonal change moves. |

## Phase Plan

- **Phase 1 — Meter construction.** Geometry, materials, environment and instancing in
  `meter-scene.js`; verify with the dimensional-renderer suite.
- **Phase 2 — Reading presentation.** Colour panel and announcements; update the asserting specs.
- **Phase 3 — Composition.** Phone stage size and offset; run the layout suite.
- **Phase 4 — Sequences.** Arrival choreography and Spark finale presentation; update the arrival
  motion coverage deliberately.
- **Phase 5 — Verification and handoff.** Vitest, `tsc --noEmit`, `./freebuff-verify.sh`, build size,
  Playwright layout suite, Memory Bank update.

## Complexity Tracking

No constitutional exception. The only judgement call is the arrival choreography test rewrite:
the previous test asserted a still pile for the first 2 400 ms, which is exactly the behaviour the
owner asked to replace, so the test is rewritten to assert accumulation, settle and lift, with the
unchanged total duration still asserted.
