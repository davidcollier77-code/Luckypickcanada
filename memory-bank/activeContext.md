# Active Context — Vessel colour reveal (Spec 280)

**Updated:** 2026-12-07
**Base:** `main` at `1ef3c67`, the squash merge of PR #2135 (Spec 279).
**Task branch:** `freebuff/280-vessel-colour-reveal`
**Spec Kit feature:** `specs/280-vessel-colour-reveal`
**PR:** [#2136](https://github.com/davidcollier77-code/Luckypickcanada/pull/2136) — regular, non-draft, open and unmerged against `main`.

## Current task

Keep the Lucky Meter's selected result available from the start for the wheel, but keep the receiving
bowl authored-neutral until its liquid begins. The bowl's crystal tints, polished rim, glass edge,
rim light and liquid light now blend from the authored empty-vessel finish to the selected hue with
the existing `vesselFill`; zero fill is exactly authored and full fill is exactly selected. No timer,
renderer, storyboard change or component prop change is introduced.

## Implemented

- `app/lib/lucky-meter/meter-scene.js` adds one preallocated selected-colour endpoint and one
  `blendVesselTint` helper. The helper applies the existing `VESSEL_COLOUR_TUNING` offsets, then
  lerps from the captured `authoredVessel` value by `clamp01(vesselFill)`.
- The blend covers `bowlGlassMaterial.uniforms.uTint`/`uTintDeep`, `bowlRimMaterial.uniforms.uTint`/
  `uTintDeep`, `vesselEdge.color`, `bowlRimLight.color` and intensity, and `liquidLight.color` and
  intensity.
- The blend rule and the authored liquid/rim light pair are exported as `blendVesselColour`,
  `blendVesselIntensity` and `VESSEL_AUTHORED_LIGHTS`. The Creative Workbench replica consumes them
  and captures its authored finish, so its empty READY bowl is neutral and its fill preview follows
  the production gate. This answers the HeyDeer parity finding.
- The liquid body, surface, meniscus, sheen, stream, droplet, splash and spout channel remain on
  their selected-hue paths. The liquid and stream are still hidden until fill/pour, so they cannot
  reveal the selected colour early.
- `DailyResonance.tsx` is unchanged. Its result is still created and passed to the stage before the
  sequence, so the wheel continues to land on the already-selected colour.
- `__tests__/lucky-meter-dimensional-renderers.test.js` adds a regression that selects a colour while
  `phase: 'generating'` and `vesselFill: 0`, asserts the liquid is invisible and all ambient vessel
  values equal their authored values, then confirms a 0.5 fill has begun the blend. The all-colour
  crystal-hue contract now samples a full bowl, where the selected hue is required; the mid-pour
  crystal is intentionally blended.
- Spec 280 is recorded under `specs/280-vessel-colour-reveal/`; `.specify/feature.json` points to it.
- The architecture contract and `memory-bank/techContext.md` now describe the fill-blended vessel
  colour reveal.

## Verified

- Focused scene suite: **45/45 tests** passed.
- Full Vitest suite: **138 files, 1,682 tests** passed.
- TypeScript `--noEmit`: exit 0.
- `./freebuff-verify.sh --pre-submit`: passed, including all 435 Python checker tests. The changed-code
  review printed one pre-existing advisory warning in `__tests__/hero.test.js`; it is unrelated to
  this diff and was not modified.
- Production build: **451.25 MiB** (473,175,602 bytes for `.next` + `public`), below 495 MiB.
- Production-build Playwright check (`next start`, 1440×900, WebGL2, ordinary motion): the bowl
  crop is unchanged through number generation and only shifts as the vessel fills. In-frame
  `readPixels` bright-pixel means at zero fill during the spin were `[170.0, 184.5, 194.2]`
  (Amethyst), `[170.6, 184.9, 194.8]` (Midnight Blue) and `[169.9, 184.0, 194.0]` (Burgundy) — the
  same neutral bowl for three different selected colours. The fill curve then moves monotonically
  toward the selected hue (Amethyst bright green 184.5 → 160.6 by 80–90% fill; Midnight Blue full
  fill `[123.0, 141.2, 176.8]`). The no-colour READY clip and the generation clip read within 4/255
  per channel; the full bowl differs by about 35/255 in green.

## Not verified

- The refreshed six-category PR Verification Report for the new head runs after the push; the local
  checks and the Playwright evidence above are what this environment recorded.
- No physical A17 evidence was collected; it is unrelated to this correction.

## Preserved

- The winter palette, wheel, number selection, storyboard timings, audio, reduced motion, historical
  readings, midnight reset, rendering tiers and CSS fallback are unchanged.
- The selected result remains available early for the wheel; only the bowl's visual onset is gated.
- The existing cleared-reading restore and post-clear colour snap remain in place.

## Next

- Owner review and merge. The PR is open and unmerged, the reviewer findings are answered, and the
  handoff is complete.
