# Evidence: Lucky Meter Spout and Vessel Material Language

**Date**: 2026-12-04

**Base**: `main` at `84ed26fe` — PR #2121, the TypeScript 7 bump, with the wheel phase (Spec 265,
#2118) merged beneath it. This phase was written on `dad5d743` (PR #2116, with #2115 as its
squashed merge `89b57e1a`), so the branch was merged with `84ed26fe` and its four conflicts were
resolved; the pre-submit comparison base is that merge base, not `origin/main-live`. The wheel
branch was never checked out, edited or pushed by this phase.

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`

**Build**: clean production build, measured at **397.14 MiB** (`.next` + `public`,
416,428,820 bytes) at `1fee1f37`, strictly below the 495 MiB limit. It was not re-measured on the
merged head.

**Renderer**: the production build served by `next start` with `CREATIVE_WORKBENCH=1`;
Playwright Chromium with `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`
and the repository's Linux runtime libraries (`scripts/setup-chromium-libs.sh`). WebGL reported
`WebGL 2.0 (OpenGL ES 3.0 Chromium)`, the canvas read back at 1406 × 878, and the page logged no
console errors across the run.

## The evaluation scene

The existing development-only **Lucky Meter instrument** scene
(`/workbench/creative` → `lucky-meter-instrument`) was used, driven through
`window.__creativeWorkbench.selectScene`, `setStage('desktop')`, `setTier` and `setTime`. No second
replica, scene, route or catalogue entry was added. The prototype now reads the same
`RECEPTACLE_FINISHES` family and the same exported crystal factory as production, so what the sandbox
shows is the production language.

## Rendered captures

All captures are the desktop stage, seed 218, and every chamber visible with the fixed 7:30 spout.

| Capture | Tier | Time | What it shows |
| --- | --- | --- | --- |
| [high-spout-vessel.png](evidence/high-spout-vessel.png) | High | 4.60 s | Finished hold: the full crystal program — cut lattice on the bowl, bright rim, gold spout socket and open mouth, gold foot ring |
| [high-pour.png](evidence/high-pour.png) | High | 2.90 s | Mid-pour: the selected chamber draining, the diamond lattice and the glass sparkle still present, the spout channel lit by the reveal |
| [constrained-spout-vessel.png](evidence/constrained-spout-vessel.png) | Constrained | 4.60 s | Finished hold: the reduced crystal program — the same palette tint, depth body and hard highlights, with no lattice, no refraction strip and no twinkle |
| [constrained-pour.png](evidence/constrained-pour.png) | Constrained | 2.90 s | Mid-pour: the same pour and channel behaviour, a smoother bowl with fewer facet strikes |

The raw measurements (WebGL, canvas size, capture result and errors) are in
[capture-report.json](evidence/capture-report.json).

## What the evaluation produced

- **Adopted finish: the current values, moved into one home.** The spout's cast gold, the mirror
  trim, the cold bore, the glass edge catch and the vessel's two crystal records were copied exactly
  into `RECEPTACLE_FINISHES`; nothing about the high-tier appearance changed. The spout now reads as
  one continuous gold pour, and the vessel's rim, foot and foot ring share that same gold.
- **Tier behaviour, inspected at both extremes.** The high tier compiles the full crystal program:
  the diamond lattice, the refracted sky and the twinkle are all visible on the bowl. The constrained
  tier compiles a different, reduced source: the palette tint, the depth body, the inner wall and the
  hard highlights remain, but the bowl is visibly smoother, with no lattice and no twinkle. The spout
  metals, the bore and the glass edge are identical at both tiers.
- **Pour behaviour unchanged.** At 2.90 s both tiers still show the selected chamber draining and the
  spout channel lit; the channel stays reveal-driven, not a finish.
- **Fixed geometry unchanged.** The spout stays at 7:30 and the wheel's selection maths, the
  palettes, the plaque, the banner and the audio are untouched.

## Merge resolution (`84ed26fe`)

`main` merged the wheel phase and the TypeScript 7 bump while this PR was open. The merge
conflicted in `app/lib/graphics/materials.js`, `app/lib/lucky-meter/meter-scene.js`,
`memory-bank/activeContext.md` and `memory-bank/progress.md`; all four are resolved.

- One material library now carries both finish families: the wheel's `WHEEL_FINISHES`, `metal`
  and `coated`, and the receptacle's `RECEPTACLE_FINISHES`, `finish`, `bore` and `edge`. The
  merge's duplicate `capabilities` record is one object again.
- One scene builds the wheel from `materials.metal(...)` and the spout and vessel from
  `materials.finish(...)`/`bore`/`edge`. The wheel's cells and the crystal read the same
  `capabilities.shaderDetail`; this phase's duplicate `crystalDetail` read is gone.
- The receptacle suite's catalogue assertion expected the wheel replica to be absent. Each phase
  now catalogues exactly one scene, so it asserts one `lucky-meter-instrument` and one
  `lucky-meter-wheel` instead of an unrelated catalogue size.
- The `gold` comment now lists the plaque, the banner and the colour bar: the spout and the vessel
  are no longer gold surfaces.
- The prior reviewer repairs hold on the merged head: `spout-mouth` uses `spoutMetal`, the test
  asserts the mouth material is the socket's instance, and the mock renderer has `render()`.

## Verification on the merged head

Node 26.14.0, TypeScript 7.0.2 installed from the lockfile:

- `pnpm exec vitest run __tests__/lucky-meter-receptacle-materials.test.js` — 9 passed.
- `pnpm run test` — 128 files, 1,554 tests passed.
- `pnpm exec tsc --noEmit` — clean.

The build size, the four Workbench captures and the Playwright suites in this record were measured
at `1fee1f37` and were not re-run on the merged head; the PR reports them as NOT RUN for this head.

## Design decisions

- The bowl stays a `ShaderMaterial` at every tier. It is never routed through a physical material,
  and off the high tier its surface cannot gain a clear-coat or transmission pass.
- The reduced program is a separate source, not the full program with its effects multiplied by zero.
  A uniform that disables an effect still compiles and links it on the device that can least afford it.
- The spout's pour channel keeps its own reveal-driven material. It is behaviour, not a finish, so it
  is deliberately outside the finish family.
- The vessel's liquid, its surface, its meniscus and its sheen keep their current materials and are
  named only so the vessel can be inspected as one subtree.

## Limitations

- No committed screenshot baseline covers the Lucky Meter, so no visual baseline was updated.
- The captures are the development Workbench scene, not a visitor screenshot of the production route;
  the production scene was inspected through the same factories but was not photographed here.
- Playwright's required PR checks run on the pull request; local results are recorded in the PR
  description and are not claimed as CI results.
