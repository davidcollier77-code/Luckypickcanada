# Spec 273: the balanced and constrained meters answer the sound

## Summary

The high tier of the production Lucky Meter follows the existing celebration
sound through the shared envelope (Spec 272). The balanced and constrained 3D
tiers still render a silent instrument while the rest of the page plays the
existing cues. This spec extends the same bindings and envelope behaviour to
those tiers, scaled to each performance budget.

**Follows**: PR #2128 (Spec 272, PR 2 of the approved three-PR plan), merged into `main` as
`56ffc52e`. This PR now targets `main`; the merged Spec 270, PR 1 and PR 2 are not rewritten
or altered. The Spec 272 review repairs are folded into this branch's code instead of changing
the merged Spec 272 artifacts.

## User stories

### US1 — A balanced device hears its meter

A visitor whose device is measured as balanced sees the same meter geometry and
materials as today. The cells, the selected chamber, the crystal, the motes and
the light rig answer the sound already playing, a little less strongly than on
the high tier so the frame time stays inside the balanced budget.

### US2 — A constrained device stays cheap

A visitor whose device is measured as constrained keeps the constrained tier's
existing material and shader reductions. The meter answers the sound with smaller
deviations than balanced, and no new scene node, second analyser, second renderer
or CSS-fallback-only substitute is introduced.

### US3 — The high tier keeps its scale and peaks

The high tier keeps Spec 272's exact tier scale and peak brightness: the scale
is `1` there, so the cells, selected chamber, crystal, motes and rig reach the
same peaks while a cue plays. A silent envelope now resolves to the authored
value on every tier, so attaching the analyser never dims the resting meter.
The revised below-peak mapping from the higher silence floors applies to the
cells and crystal bindings only; it is not a blanket increase to every
sound-reactive element. The Workbench tuning still scales the live preview, and
the visitor route still passes no tuning and gets the identity response.

## Behaviour

- `reactiveAudio` is requested whenever the resolved tier is one of `high`,
  `balanced` or `constrained`; a tier without 3D audio (or a device without
  WebGL) keeps the authored behaviour.
- The six bindings from Spec 272 are reused unchanged on every 3D tier: the
  twelve cells' glow follows level, the selected chamber's glow follows bass,
  the crystal follows level, the motes' highs band is added to the authored
  intensity, and the rig's level and transient accents are published through
  its own pulse.
- A per-tier scale is applied to every multiplicative deviation:
  `high = 1`, `balanced = 0.82`, `constrained = 0.62`. Identity `1` is exactly
  the production response; `0` would leave the authored value.
- Silence maps to the authored multiplier: the cells and crystal start at `1`
  and only lift while the mix is audible, so analysis cannot dim the resting
  artwork.
- The constrained tier's material and shader reductions are preserved; the
  scale only changes how far each response travels, never the scene graph.
- Live tuning, the clamped shared normaliser, the identity default, disposal and
  reduced motion are unchanged from Spec 272.

## Non-goals

- No new route, preview page, renderer, analyser, audio context, player, sound,
  cue, asset or dependency.
- No change to artwork, geometry, seasonal palettes, medallion and wheel
  movement, timings, percentage outcome or the three finale experiences.
- No visitor-facing tuning control.

## Acceptance criteria

1. A balanced and a constrained scene both request `reactiveAudio` and register
   six bindings.
2. With no reactive surface, or with an attached but silent envelope, every
   tier renders the authored values exactly.
3. With the same envelope, the balanced deviation is smaller than high and the
   constrained deviation is smaller than balanced; all are greater than zero.
4. Disposal releases every binding exactly once on every tier.
5. The high tier's scale and peak brightness are unchanged; silent frames keep
   the authored value on every tier, and the revised below-peak mapping applies
   to the cells and crystal bindings only. The Workbench preview is unchanged.
