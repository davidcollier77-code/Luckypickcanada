# Evidence: Lucky Meter Wheel and Material Language

**Date**: 2026-12-04

**Base**: `origin/main` at `dad5d743` — PR #2115 is included as its squashed merge
`89b57e1a` (content-identical to the approved branch head `6df630ce`), and the merged
branch was left untouched.

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-wheel-materials`

**Build**: clean production build, measured at **444.90 MiB** (`.next` + `public`,
466,513,187 bytes), strictly below the 495 MiB limit.

**Renderer**: the production build served by `next start` with `CREATIVE_WORKBENCH=1`;
Chromium through Playwright with `--use-gl=angle --use-angle=swiftshader --enable-gpu`.
WebGL reported ready, the canvas read back at 1406 × 878, and the page logged no console
errors across the run.

## The replica

`app/lib/lucky-meter/wheel-workbench.js` mounts a separate twelve-chamber wheel in the
Creative Workbench (`/workbench/creative`, scene **Lucky Meter wheel and materials**). It
is dispatched only by `workbench-runtime.js`; the production scene never imports it, and
the Playwright run's own warm requests show `/workbench/creative -> 404` when the sandbox
is not explicitly enabled, so nothing about it reaches a visitor.

Controls: finish study (classic / polished / deep), seasonal palette (each of the four, or
the visitor's own season), landing chamber (resting or any of the twelve) and the three
quality tiers.

## Rendered captures

All captures show the twelve chambers in palette order clockwise from 12 o'clock.

| Capture | What it shows |
| --- | --- |
| [study-classic.png](evidence/study-classic.png) | High tier, today's palette, the pre-phase finish: warmer housing, softer polish, lighter bronze, 24 lip beads |
| [study-polished.png](evidence/study-polished.png) | High tier, adopted finish: brighter lip and frame bevels, deeper bronze, 36 beads |
| [study-deep.png](evidence/study-deep.png) | High tier, darker cast: rougher housing, near-black bronze, quieter reflections |
| [high-winter.png](evidence/high-winter.png) | High tier, winter |
| [high-spring.png](evidence/high-spring.png) | High tier, spring |
| [high-summer.png](evidence/high-summer.png) | High tier, summer |
| [high-autumn.png](evidence/high-autumn.png) | High tier, autumn |
| [constrained-winter.png](evidence/constrained-winter.png) | Constrained tier, winter |
| [constrained-spring.png](evidence/constrained-spring.png) | Constrained tier, spring |
| [constrained-summer.png](evidence/constrained-summer.png) | Constrained tier, summer |
| [constrained-autumn.png](evidence/constrained-autumn.png) | Constrained tier, autumn |
| [high-landing.png](evidence/high-landing.png) | High tier, chamber 8 (rust) held under the fixed 7:30 spout |
| [constrained-landing.png](evidence/constrained-landing.png) | Constrained tier, the same landing |

## What the evaluation produced

- **Adopted study: polished.** Its brighter lip and frame bevels separate the metal layers
  where classic's softer polish let the case and the bezel merge, and its deeper bronze
  gives the thirteen gold elements a body to sit on. Deep was rejected because the rougher
  housing scattered the room's strips into a flat wash on the housing face. The adopted
  values are the ones now in `WHEEL_FINISHES`, so the production wheel and the replica wear
  the same finish.
- **Tier behaviour, inspected at both extremes.** Every palette reads identically at high
  and constrained: the same twelve HEX values in the same order, with the landing chamber
  under the spout in both. What changes is the metal: the constrained frame is flatter, the
  lip and bezel carry a shorter highlight, the bead ring has 24 beads instead of 36 and the
  curve segments coarsen. Nothing about the palette, the chamber count or the landing
  position depends on the tier.
- **Landing.** At chamber 8 the wheel stops with rust under the spout at both tiers and the
  composition holds; no chamber clips the plate, the bezel or the lip.

## Design decisions taken from the evaluation

- The **cell colour block** in the replica is an unlit, untone-mapped reference layer. A
  lit PBR block was pushed into the tone-mapping shoulder by the bright environment and
  rendered every season as cream, which would have misrepresented the palette it exists to
  show. The band, frame, gasket and glass around it stay physically based.
- The **compartment frame** is built as nested solid layers rather than a ring with an
  extruded opening. The opened version triangulated as a solid gold wedge and covered the
  chamber; the stacked layers draw the gold border from the block's inset, which is also
  how the production band is assembled.
- The sandbox renders on a night field, as the instrument is seen against the Milky Way;
  the white page behind a transparent canvas showed through every glass surface.

## Automated verification actually run

- `pnpm run test` — **127 files, 1,545 tests passed** (the previous phase recorded 126 and
  1,529; the added file is `__tests__/lucky-meter-wheel-materials.test.js`).
- `pnpm exec tsc --noEmit` — clean.
- `SPEC_KIT_BASE_REF=origin/main-live ./freebuff-verify.sh --pre-submit` — passed. The
  workspace's own `origin/main` ref belongs to a rebased history and has no merge base with
  this branch, so the supported base override was used; GitHub Actions compares against the
  real `main`. One advisory finding remains in a fixture (`__tests__/hero.test.js`), which
  this change does not touch.
- `CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-daily-resonance.spec.ts
  --project=desktop` — **5 passed** (2.2 min), including the storyboard that stops the wheel
  at 6.3 s and lands the percentage at 11.3 s.
- `CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-responsive-composition.spec.ts
  --project=desktop` — **8 passed, 2 opt-in evidence tests skipped** (1.1 min), covering
  desktop, tablet, landscape phone, 320 px and the four phone widths.
- `pnpm build` — succeeded; 444.90 MiB, strictly below 495 MiB.

The 48-colour checks and the tier/shader checks are in
`__tests__/lucky-meter-wheel-materials.test.js`: the four palettes are pinned by value, all
48 colours are driven through the production scene's fill **and** glass uniforms at the
high and constrained tiers, and the constrained tier is inspected for material class,
absent clear-coat/transmission keys and a fragment source that lacks `refract(`, `hash21(`
and the twinkle path. The tier is also checked on the runtime contract: the reduced
program declares no `uBubbles`, so the material's uniforms map must have no such entry,
and the full program at both upper tiers must carry it live.

## Limitations

- The captures are the replica, not the production page. The production wheel's materials
  are verified by unit tests and by the two Playwright suites above; a production page
  capture was not taken, so the finished wheel's appearance on the live composition is not
  visually confirmed here.
- The full Visual QA suite is CI-owned: this change touches `app/lib/graphics/**`, so the
  impact map selects the full suite plus the cinematic job. Only the two Lucky Meter specs
  were run locally.
- GitHub Actions results (Application Verification, Spec Kit gate, the OpenNext/Wrangler
  validation and Visual QA) are **PENDING — runs after PR creation**.
