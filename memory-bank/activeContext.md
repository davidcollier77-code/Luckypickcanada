# Active Context — Lucky Meter Spout and Vessel Materials (Spec 267)

**Updated:** 2026-12-04
**Base:** `main` at `84ed26fe` (PR #2121, the TypeScript 7 bump). The PR branch is merged with
`main`, so it also contains the wheel phase (Spec 265, #2118) and builds on top of it instead of
on `dad5d743`. The pre-submit comparison base is now `84ed26fe`; `origin/main-live` described
only the earlier checkout, and this chat's `origin/main` remote-tracking ref is a diverged,
stale copy that was left untouched.
**Task branch:** `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`
**Spec Kit feature:** `specs/267-lucky-meter-receptacle-materials`

## Current task

Phase 3 of the Lucky Meter instrument work: the supporting components, scoped to the fixed 7:30
spout and the receiving crystal vessel. The owner removed the Lucky Spark finale workstream (the
flourish, the Sky Writing CSS and the related tests) from this task; it stays Phase 4.

## Merge with `main` (`84ed26fe`)

`main` moved while this PR was open: it merged the wheel phase (Spec 265, #2118) and the
TypeScript 7 bump (#2121), so the merge conflicted in four files. They are resolved into one
instrument that keeps both finish families.

- `app/lib/graphics/materials.js` exports the wheel's `WHEEL_FINISHES`, `WHEEL_FINISH_ROLES`,
  `metal` and `coated` **and** the receptacle's `RECEPTACLE_FINISHES`,
  `RECEPTACLE_FINISH_ROLES`, `finish`, `bore` and `edge`. The merge left two identical
  `capabilities` keys; they are one record again, read by both phases.
- `app/lib/lucky-meter/meter-scene.js` builds the wheel from `materials.metal(...)` exactly as
  #2118 does and the spout and vessel from `materials.finish(...)`/`bore`/`edge` as this phase
  does. The wheel cells and the crystal read the single
  `materials.capabilities.shaderDetail` decision: the receptacle phase's duplicate
  `crystalDetail` read was dropped in favour of the wheel's `chamberShading` name.
- The `gold` comment now lists only the parts `gold` still owns: the plaque, the banner and the
  colour bar. The spout and the vessel are no longer gold surfaces.
- The receptacle suite's catalogue assertion no longer requires the wheel replica to be absent:
  each phase catalogues exactly one scene (`lucky-meter-instrument`, `lucky-meter-wheel`).

## Implemented

- **One receptacle finish family.** `app/lib/graphics/materials.js` gained
  `RECEPTACLE_FINISHES` (spout, trim, bore, rimEdge, glass, rim), `RECEPTACLE_FINISH_ROLES`, a
  role resolver, and `finish`, `bore`, `edge` and `capabilities`. The four existing presets keep
  every value; the wheel's family and every wheel surface are unchanged.
- **Production spout adoption.** Every socket, socket ring, tube, mouth and lip now comes from the
  family, the throat from the cold bore, and the pour channel keeps its reveal-driven material.
- **Production vessel adoption.** The glass, rim, foot and mirror foot ring come from the family
  and the glass edge from the additive edge catch; the crystal records keep their exact tints.
- **Real tier contract.** The crystal stays a `ShaderMaterial` at every tier. Its constrained
  source is a different, reduced fragment program with no refraction, diamond-lattice hash,
  twinkle or reflected strip; `capabilities.shaderDetail` is the single decision the scene reads.
- **Inspection names.** `lucky-meter-spout` / `lucky-meter-vessel` and every spout/vessel surface
  are named, including the liquid body, its surface, meniscus and sheen.
- **Existing Workbench adoption.** `instrument-prototype.js` reads the shared family and the
  exported crystal factory, and its duplicate crystal factory is gone. The catalogue offers the
  instrument scene once and the wheel phase's own `lucky-meter-wheel` replica stays separate; no
  replica, route or registry entry was added by this phase.

## Decisions worth keeping

- The spout mouth shares the socket's `spoutMetal` instance, so a family retune can never leave
  the mouth on the wheel's generic gold.
- The crystal's tier decision is read, not inferred from a tier string in the shader.

## Verification

On the merged head, with Node 26.14.0 and TypeScript 7.0.2 installed from the lockfile:

- `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js` — 9 passed.
- `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js
  __tests__/lucky-meter-wheel-materials.test.js` — 23 passed after the catalogue repair.
- `pnpm run test` — 128 files, 1,554 tests passed.
- `pnpm exec tsc --noEmit` — clean on TypeScript 7.0.2.

The production build size, the four Workbench captures and both Playwright Lucky Meter suites were
measured at `1fee1f37`. They have **not** been re-run on this merged head and are not claimed
here; the PR records them as NOT RUN for this head.

## Open handoff

- PR #2122 is open and unmerged. The branch is merged with `main` (`84ed26fe`), so the conflict
  is resolved and the PR is merge-ready; nothing is force-pushed or merged.
- The owner authorized the renumbering: because `main` merged
  `specs/266-typescript-7-compatibility`, this feature directory moved from
  `specs/266-lucky-meter-receptacle-materials` to `specs/267-lucky-meter-receptacle-materials`.
  `plan.md`, `tasks.md`, `evidence/capture-report.json` and `.specify/feature.json` now declare the
  267 path; the 266 number belongs only to `main`'s TypeScript spec.
- Spec 265 wheel materials (#2118) is merged on `main` and is the base this phase now extends.
