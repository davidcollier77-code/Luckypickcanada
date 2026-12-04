# Active Context — Lucky Meter Spout and Vessel Materials (Spec 266)

**Updated:** 2026-12-04
**Base:** live `main` at `dad5d743` (PR #2116; PR #2115 is included as its squashed merge
`89b57e1a`). The checkout's `origin/main` ref belongs to a rebased history with no merge base,
so the task's comparison base is `origin/main-live`.
**Task branch:** `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`
**Spec Kit feature:** `specs/266-lucky-meter-receptacle-materials`

## Current task

Phase 3 of the Lucky Meter instrument work: the supporting components, scoped to the fixed 7:30
spout and the receiving crystal vessel. The owner removed the Lucky Spark finale workstream (the
flourish, the Sky Writing CSS and the related tests) from this task; it stays Phase 4.

## Implemented

- **One receptacle finish family.** `app/lib/graphics/materials.js` gained
  `RECEPTACLE_FINISHES` (spout, trim, bore, rimEdge, glass, rim), `RECEPTACLE_FINISH_ROLES`, a role
  resolver, and `finish`, `bore`, `edge` and `capabilities`. The four existing presets keep every
  value; the wheel's `gold`/`polishedGold`/`bronze`/`warmGold` are untouched.
- **Production spout adoption.** Every socket, socket ring, tube, mouth and lip now comes from the
  family, the throat from the cold bore, and the pour channel keeps its reveal-driven material.
- **Production vessel adoption.** The glass, rim, foot and mirror foot ring come from the family and
  the glass edge from the additive edge catch; the crystal records keep their exact tint values.
- **Real tier contract.** The crystal stays a `ShaderMaterial` at every tier. Its constrained source is
  a different, reduced fragment program with no refraction, diamond-lattice hash, twinkle or reflected
  strip; `capabilities.shaderDetail` is the single decision the scene reads.
- **Inspection names.** `lucky-meter-spout` / `lucky-meter-vessel` and every spout/vessel surface are
  named, including the liquid body, its surface, meniscus and sheen.
- **Existing Workbench adoption.** `instrument-prototype.js` now reads the shared family and the
  exported crystal factory, and its duplicate crystal factory is gone. The catalogue still offers
  exactly one `lucky-meter-instrument` scene; no replica, route or registry entry was added.

## Verification

- `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js` — 9 passed.
- `pnpm run test` — 127 files, 1,538 tests passed. `pnpm exec tsc --noEmit` clean.
- `SPEC_KIT_BASE_REF=origin/main-live ./freebuff-verify.sh --pre-submit` — passed.
- Production build 397.14 MiB, strictly below 495 MiB.
- Workbench captures: four (high and constrained, finished and mid-pour), WebGL 2.0 at 1406 × 878
  with no console errors; recorded in `specs/266-lucky-meter-receptacle-materials/evidence.md`.
- Playwright responsive composition — 24 passed, 6 opt-in evidence skips.

## Open handoff

The pull request is pending creation; GitHub Actions results are not yet available and are not claimed.
The wheel branch (PR #2118) remains untouched; this task shares `materials.js` and the scene's
wheel/spout region, so a rebase in either order must keep both families and one `capabilities`
object.

## Completed predecessor: Spec 265 wheel materials (PR #2118, open)

- One wheel finish family in the shared library, a real tier contract for the well and enamel inlay,
  reduced cell shaders on the constrained tier, and a development-only wheel replica.

## Completed predecessor: Spec 264 page composition (merged as #2115)

- Unified the corner controls, written band and closing note into one container family, reserved the
  effects band above the instrument, and scaled the instrument on short phones.
