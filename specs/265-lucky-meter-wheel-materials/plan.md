# Implementation Plan: Lucky Meter Wheel and Material Language

**Feature**: `specs/265-lucky-meter-wheel-materials`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-wheel-materials`

**Base**: `origin/main` at `dad5d743` (PR #2115 is included as its squashed merge `89b57e1a`; the merged branch is untouched)

## Summary

The wheel keeps its geometry and gains one material home. `app/lib/graphics/materials.js` grows a wheel
finish family beside the existing presets, the production wheel in `meter-scene.js` adopts it for every
surface it owns, and its two cell shaders gain a reduced fragment variant for the constrained tier. A new
development-only replica (`app/lib/lucky-meter/wheel-workbench.js`) mounts the same twelve-chamber wheel in
the Creative Workbench so finishes can be judged before they reach the visitor.

## Technical Context

- Next.js 16 App Router, React 19, Three.js loaded on demand through `createCreativeSurface`; no Three.js
  import at module scope.
- `createMaterialLibrary(THREE, { quality })` is the only material factory. It tracks every material for
  `dispose()` and decides the tier once, at construction.
- The wheel lives in `wheelGroup` inside `createLuckyMeterScene`; only its `Group` rotates.
- Cell colour arrives through `setChamberPalette`, which writes the exact palette HEX into the fill and the
  glass uniforms.
- The Workbench catalogue (`app/lib/graphics/workbench.js`) is pure data; `workbench-runtime.js` builds the
  scene through `createCreativeSurface`. The route is development-only and 404s in production.
- Browser verification uses the repository Playwright wrapper; captures come from the Workbench canvas.

## Constraints

- Existing presets (`gold`, `enamel`, `glass`, `glow`) keep every default. Their diff is a unit test.
- Non-wheel parts (spout, vessel, plaque, colour bar, banner) keep their current materials and geometry.
- The constrained tier must not construct a physical material for the wheel, nor compile the high-only
  shader paths. This is verified by material class, absent keys and fragment source, not by property values.
- All four palettes keep their twelve exact HEX values; all 48 are exercised at both tiers.
- The replica is never imported by the production scene or a visitor route.
- Production build stays strictly below 495 MiB.

## The finish family

| Role | Surface | Character |
| --- | --- | --- |
| `housing` | Case front, plate, inner bezel | Warm cast gold, low roughness, strong environment |
| `polished` | Lip bands, spokes, rivets, cell frames | Mirror gold, takes the hardest highlight |
| `bronze` | Case body, plate recess, cell seats | Deep body metal behind the goldwork |
| `ornament` | Spoke ribs, wreath | Warm self-lit gold for small, distant detail |
| `medallion` | Central maple relief | Slightly softer gold with a dark emissive lift |
| `gasket` | Shadow ring under each glass face | Near-black, lightly metallic |
| `well` | Reading-well cavity | Coated off-high-tier |
| `enamel` | Medallion inlay | Coated off-high-tier |

## Tier contract

| Path | High | Balanced | Constrained |
| --- | --- | --- | --- |
| Wheel metals | Standard PBR | Standard PBR | Standard PBR |
| Well / enamel inlay | `MeshPhysicalMaterial` + clear-coat | Standard, no clear-coat | Standard, no clear-coat |
| Cell fill shader | Full | Full | Reduced source |
| Cell glass shader | Full | Full | Reduced source |
| Housing segments | 96 | 64 | 40 |

`materials.capabilities.shaderDetail` is the single decision the scene reads; it is `reduced` only on the
constrained tier.

## Build order

1. Add `WHEEL_FINISHES`, `metal`, `coated` and `capabilities` to the shared library.
2. Adopt the family in the wheel; name the well and the inlay for verification; gate the coated surfaces.
3. Split the cell shaders into full and reduced fragment sources behind `shaderDetail`.
4. Name the compartment band and the housing lip in `meter-layout.js` with identical values.
5. Build the Workbench replica, register its scene, studies and palette control, dispatch it in the runtime.
6. Capture the studies, choose the adopted finish tokens, then capture the four palettes at both tiers.
7. Add the unit checks, then run the suites, the type check, the pre-submit gate and the build.

## Files

| File | Change |
| --- | --- |
| `app/lib/graphics/materials.js` | Wheel finish family, `coated`, `capabilities`; presets untouched |
| `app/lib/lucky-meter/meter-scene.js` | Adopt the family, tier-gated coating, reduced shader variants |
| `app/lib/lucky-meter/meter-layout.js` | Named compartment band and housing lip |
| `app/lib/lucky-meter/wheel-workbench.js` | New development-only replica |
| `app/lib/graphics/workbench.js` | Replica scene, studies, palette state |
| `app/lib/graphics/workbench-runtime.js` | Replica dispatch |
| `components/graphics/CreativeWorkbench.jsx` | Study and palette controls, harness methods |
| `__tests__/lucky-meter-wheel-materials.test.js` | 48 colours, tier contract, shader paths, replica isolation |
| `__tests__/graphics-creative-workbench.test.js` | Catalogue and state expectations for the new scene |
| `specs/265-lucky-meter-wheel-materials/**` | Specification, plan, tasks, evidence, captures |

## Verification

- `pnpm run test` and `pnpm exec tsc --noEmit`.
- `./freebuff-verify.sh --pre-submit`.
- `CI=1 ./scripts/playwright-cli.sh test tests/visual/lucky-meter-daily-resonance.spec.ts` and
  `tests/visual/lucky-meter-responsive-composition.spec.ts`.
- Workbench captures through `tests/workbench` against `playwright.workbench.config.ts`.
- `pnpm build`, then measure `.next` + `public` against 495 MiB.
