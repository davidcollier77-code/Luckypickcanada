# Evidence: Lucky Meter Spout and Vessel Material Language

**Date**: 2026-12-04

**Base**: live `main` at `dad5d743` — PR #2116, with PR #2115 included as its squashed merge
`89b57e1a`. The checkout's `origin/main` ref belongs to a rebased history with no merge base, so
the task's comparison base is `origin/main-live`. The open wheel branch
`freebuff/de975cee3a5a1fa1a3a9d487-wheel-materials` (PR #2118) was not checked out, edited or
pushed.

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-receptacle-materials`

**Build**: clean production build, measured at **397.14 MiB** (`.next` + `public`,
416,428,820 bytes), strictly below the 495 MiB limit.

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
