# Active Context — Lucky Meter Wheel and Material Language (Spec 265)

**Updated:** 2026-12-04
**Base:** `origin/main` at `dad5d743` (PR #2115 is included as its squashed merge `89b57e1a`)
**Task branch:** `freebuff/de975cee3a5a1fa1a3a9d487-wheel-materials`
**Spec Kit feature:** `specs/265-lucky-meter-wheel-materials`

## Current task

After the Spec 264 composition merge, the owner asked for the wheel phase: evaluate a
twelve-chamber wheel replica in the Creative Workbench, then apply the approved housing,
bezel, metal and glass language to the production wheel — without connecting the production
scene to the sandbox. Scope is the wheel and its materials only; the supporting components,
the Little Spark finale and animation/audio refinements stay in later phases.

## Implemented

- **One finish family.** `app/lib/graphics/materials.js` gained `WHEEL_FINISHES` (housing,
  polished, bronze, ornament, medallion, gasket, well, enamel), a `metal(role)` factory, a
  `coated(role)` factory that configures clear-coat on the high tier only, and
  `capabilities`. The existing `gold`, `enamel`, `glass` and `glow` presets are unchanged,
  including `enamel`'s inert clear-coat entry.
- **Production wheel adoption.** `meter-scene.js` builds every wheel metal, the gasket, the
  reading well and the medallion enamel from that family; no wheel surface is constructed
  inline any more. The spout, vessel and plaque keep their previous `gold`.
- **Real tier gating.** Off the high tier the well and the enamel inlay are standard
  materials with no clear-coat keys at all. The two cell shaders now have a `full` and a
  `reduced` fragment source; `capabilities.shaderDetail` selects `reduced` on the
  constrained tier, whose program contains no refraction, bubble, sheen-arc or twinkle
  path. The vessel's own materials are untouched (later phase).
- **Named construction values.** `meter-layout.js` describes the compartment band
  (`CHAMBER_CUP.compartment`) and the housing lip (`wheel.lipRadius`) instead of inline
  numbers, with identical geometry. `CHAMBER_CUP` was only read for `.radius` before.
- **Verification hooks.** The wheel group is named `lucky-meter-wheel`, the cavity
  `wheel-well` and the inlay `wheel-medallion-inlay`, so the tier contract can be inspected
  as one subtree.
- **Workbench replica.** `app/lib/lucky-meter/wheel-workbench.js` builds a separate
  twelve-chamber wheel with finish studies, seasonal palettes and a landing control;
  `workbench.js` catalogues it, `workbench-runtime.js` dispatches it, and the Workbench UI
  and `window.__creativeWorkbench` expose `setStudy`, `setPalette` and `setLanding`. The
  production scene never imports it.
- **Tests.** `__tests__/lucky-meter-wheel-materials.test.js` pins all 48 palette HEX values,
  drives every colour through the fill and glass uniforms at both extreme tiers, and checks
  the constrained tier by material class, absent keys and fragment source.

## Decisions worth keeping

- The replica's cell colour block is unlit and untone-mapped. A lit PBR block under the
  bright sandbox environment rendered every season as cream; the block is the palette
  reference layer, and the band, frame, gasket and glass around it stay physical.
- A compartment frame built as a ring with an extruded hole triangulated as a solid gold
  wedge and buried the chamber. Both the replica and its readings use nested solid layers
  instead; the production band's own gasket/frame/block stack is the model.
- Adopted finish study: **polished** (brighter lip and bezel, deeper bronze). Classic merged
  the case and bezel; deep flattened the housing face.
- The Workbench sandbox renders on a night field, because a transparent canvas over the
  white page showed through every glass surface.

## Verification

- `pnpm run test` — 127 files, 1,545 tests. `pnpm exec tsc --noEmit` clean.
- Amazon Q's three review findings were repaired in `caed2f31`: the unused ring-wedge
  helper is gone, the replica housing lip reads `METER_LAYOUT.wheel.lipRadius` (pinned by
  a test), and `uBubbles` is created and written only for the full program, so the
  constrained material carries no entry it cannot bind.
- `SPEC_KIT_BASE_REF=origin/main-live ./freebuff-verify.sh --pre-submit` — passed. The
  checkout's `origin/main` ref belongs to a rebased history with no merge base here.
- Lucky Meter Playwright: daily-resonance 5 passed; responsive composition 8 passed with 2
  opt-in evidence tests skipped.
- Production build 444.90 MiB, strictly below 495 MiB. Thirteen replica captures are
  recorded in `specs/265-lucky-meter-wheel-materials/evidence.md`.

## Open handoff

The pull request is pending creation; GitHub Actions results are not yet available and are
not claimed.

## Completed predecessor: Spec 264 page composition (merged as #2115)

- Unified the corner controls, written band and closing note into one container family,
  reserved the effects band above the instrument from the viewport height, and scaled the
  instrument on short phones so both destinations stay above the fold.
- Two Pullfrog findings were valid cascade conflicts and were repaired; the CSS remained the
  only protected file this phase.
