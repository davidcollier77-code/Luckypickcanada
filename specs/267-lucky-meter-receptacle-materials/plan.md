# Implementation Plan: Lucky Meter Spout and Vessel Material Language

**Feature**: `specs/267-lucky-meter-receptacle-materials`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`

**Base**: `main` at `84ed26fe` (PR #2121, the TypeScript 7 bump). The wheel phase (Spec 265, PR #2118) merged as `6ab0eed6` and is included in that base; the earlier base was `dad5d743`. The checkout's `origin/main` remote-tracking ref belongs to a diverged history and was left untouched. This feature directory was renumbered from `specs/266-lucky-meter-receptacle-materials` to `specs/267-lucky-meter-receptacle-materials` after `main` merged `specs/266-typescript-7-compatibility`.

## Summary

The spout and the vessel keep their geometry and gain one material home. `app/lib/graphics/materials.js`
grows a receptacle finish family beside the existing presets, the production spout and vessel in
`meter-scene.js` adopt it for every surface, and the vessel's crystal shader gains a reduced fragment
source for the constrained tier. The existing development-only `lucky-meter-instrument` Workbench scene
evaluates the same family and the same crystal factory; no second replica is added.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript.

**Graphics**: Three.js is loaded on demand by `createCreativeSurface`; no module-scope Three.js import
and no new dependency or renderer.

**Material factory**: `createMaterialLibrary(THREE, { quality })` is the only material factory. It
tracks everything it creates for `dispose()` and decides the tier once, at construction.

**Crystal**: `createCrystalMaterial(THREE, options, detail)` stays a `ShaderMaterial`; the reduced
fragment source is selected by `materials.capabilities.shaderDetail`.

**Workbench**: `instrument-prototype.js` builds on the existing `lucky-meter-instrument` scene through
`buildInstrumentPrototype`; it now reads the shared family and the exported crystal factory. It is
never imported by production and adds no catalogue entry or route.

**Testing**: Vitest with the established mocked `createCreativeSurface` harness and a real Three.js
stage; Playwright through the Workbench capture workflow and the affected visual suites.

**Constraints**: production build strictly below 495 MiB; existing presets and wheel materials
unchanged; seasonal palettes unchanged; no new dependency.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — scoped to the owner's Phase 3 instruction. |
| Verify before acting | Pass — base, refs and current code inspected before editing. |
| Spec Kit sequence | Pass — specify, plan, tasks precede implementation. |
| Protect core systems | Pass — no payment, auth, database, deployment or secret change. |
| Resource conservation | Pass — no new dependency; build limit checked. |
| Preservation | Pass — wheel, palettes, plaque, reveal and audio untouched. |

## Tier contract

| Surface | High | Balanced | Constrained |
| --- | --- | --- | --- |
| Spout metals (socket, ring, tube, mouth, lip) | Standard PBR | Standard PBR | Standard PBR |
| Spout bore and vessel foot ring | Basic / standard | Basic / standard | Basic / standard |
| Vessel glass and crystal rim | Crystal full | Crystal full | Crystal reduced |
| Crystal material class | `ShaderMaterial` | `ShaderMaterial` | `ShaderMaterial` |
| Crystal geometry segments | Full | Full | Reduced (existing) |

`materials.capabilities.shaderDetail` is the single decision the scene reads; it is `reduced` only on
the constrained tier.

## The receptacle finish family

| Role | Surface | Character |
| --- | --- | --- |
| `spout` | Socket, arm tube, mouth, lip, vessel foot | Warm cast gold with a low roughness |
| `trim` | Vessel foot ring | Mirror gold that takes the hardest highlight |
| `bore` | Spout throat | Cold, unlit near-black pipe interior |
| `rimEdge` | Vessel glass edge | Additive white catch along the glass mouth |
| `glass` | Vessel glass body | Cut crystal config: tint, deep tint, facet, body gradient |
| `rim` | Vessel crystal rim | Soft gold-white crystal rim with no facet grid |

The pour channel keeps its reveal-driven material; it is behaviour, not a finish.

## Files

| File | Change |
| --- | --- |
| `app/lib/graphics/materials.js` | Receptacle finish family, resolver, `finish`, `bore`, `edge`, `capabilities`; presets untouched |
| `app/lib/lucky-meter/meter-scene.js` | Spout and vessel adopt the family; crystal factory gains the reduced source and `detail`; stable names |
| `app/lib/lucky-meter/instrument-prototype.js` | Existing Workbench scene reads the family and the exported crystal factory; its duplicate crystal factory is removed |
| `__tests__/lucky-meter-receptacle-materials.test.js` | New: roles, tier contract, names, Workbench adoption |
| `specs/267-lucky-meter-receptacle-materials/{spec,plan,tasks,evidence}.md` | This task's artifacts |
| `specs/267-lucky-meter-receptacle-materials/evidence/` | Workbench captures for both tiers |

## Shared-file overlap with PR #2118

Both tasks add to `materials.js` and edit the wheel/spout region of `meter-scene.js`. This plan does
not use any wheel symbol: it adds its own family beside the presets and leaves every wheel surface on
its current material path. If the wheel PR merges first, rebase this branch and keep both families
and one `capabilities` object; if this branch merges first, the wheel branch rebases the same way. No
force-push, no history rewrite and no edit of the open wheel branch.

## Build order

1. Add `RECEPTACLE_FINISHES`, its roles, resolver and `capabilities` to the shared library; confirm
   the four existing presets by diff.
2. Adopt the family for the spout metals, the bore and the edge catch; name the group and surfaces.
3. Adopt the family for the vessel glass, rim, foot and foot ring; name the group and surfaces.
4. Split the crystal fragment source into full and reduced variants, selected by `shaderDetail`.
5. Point the Workbench instrument at the family and the crystal factory; delete its duplicate factory.
6. Add the unit checks, then run the suites, the type check and the pre-submit gate.
7. Capture the Workbench spout and vessel at both tiers, inspect the captures and record evidence.
8. Build, measure the production output below 495 MiB, then open one regular, non-draft PR.

## Verification

- `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js`.
- `pnpm run test` and `pnpm exec tsc --noEmit`.
- `./freebuff-verify.sh --pre-submit`.
- Workbench captures through `tests/workbench` and `playwright.workbench.config.ts`.
- Affected Playwright suites, then `pnpm build` with the 495 MiB measurement.

## Risks and decisions

- **Visual drift**: only the constrained tier's crystal source changes; the full source and every
  finish value are copied from the current code, so the high and balanced tiers must look identical.
- **Shared files**: the overlap with the open wheel branch is resolved by rebase order, documented
  above; no wheel symbol is imported or edited here.
- **No new replica**: the evaluation reuses the existing instrument scene, so no route, catalogue
  entry or visitor bundle graph change is introduced.
- **Finale excluded**: the Spark finale, flourish, Sky Writing CSS and their tests are not touched;
  any gap there stays Phase 4 work and is not claimed as repaired.
