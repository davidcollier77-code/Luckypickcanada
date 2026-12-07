# Active Context — Vessel colour reveal (Spec 280)

**Updated:** 2026-12-07
**Base:** `main` at `1ef3c67`, the squash merge of PR #2135 (Spec 279).
**Task branch:** `freebuff/280-vessel-colour-reveal`
**Spec Kit feature:** `specs/280-vessel-colour-reveal`
**PR:** pending creation against `main`.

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

- Focused scene suite: **42/42 tests** passed.
- Full Vitest suite: **138 files, 1,679 tests** passed.
- TypeScript `--noEmit`: exit 0.
- `./freebuff-verify.sh --pre-submit`: passed, including all 435 Python checker tests. The changed-code
  review printed one pre-existing advisory warning in `__tests__/hero.test.js`; it is unrelated to
  this diff and was not modified.
- Production build: **451.12 MiB** (473,033,691 bytes for `.next` + `public`), below 495 MiB.
- No browser or screenshot evidence was collected for this task; the supplied stills were used only
  for the assessment that preceded implementation.

## Not verified

- Full-suite, TypeScript, pre-submission, build-size and PR-triggered results are not yet claimed.
- No physical A17 or live-browser visual measurement of the new blend was made in this environment.
- The exact perceptual strength of the blend at intermediate fill values remains a live-browser
  review item; the unit test verifies the state path, not pixels.

## Preserved

- The winter palette, wheel, number selection, storyboard timings, audio, reduced motion, historical
  readings, midnight reset, rendering tiers and CSS fallback are unchanged.
- The selected result remains available early for the wheel; only the bowl's visual onset is gated.
- The existing cleared-reading restore and post-clear colour snap remain in place.

## Next

- Review the complete diff against the PR checkers, commit and open one regular, non-draft PR.
- Hand off the current-head report and leave the PR open and unmerged.
