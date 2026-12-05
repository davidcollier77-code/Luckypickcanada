# Spec 273 plan: extend the sound response to the remaining tiers

## Base

**Base**: the Spec 272 branch at `ffaa4447` (PR 2 of the approved three-PR plan). Spec 273
stacks on PR 2 and targets that branch; `main`, the merged Spec 270 and PR 1, and PR 2 are not
rewritten.

## Approach

1. Introduce one frozen tier scale next to the scene's existing constants:
   `REACTIVE_TIER_SCALE = { high: 1, balanced: 0.82, constrained: 0.62 }`.
2. Derive `reactiveScale` from the resolved quality, exactly as Spec 272
   resolved the tier, and request `reactiveAudio` when the scale is non-zero.
3. Change the reactive-audio gate from `high` to `soundReactive`; keep the
   `high` flag only for the tier's existing material and lighting choices.
4. Multiply every multiplicative deviation by `reactiveScale`:
   - the cells, selected chamber and crystal through `tuned()`;
   - the motes' sparkle addition;
   - the light rig's level and transient pulse strength.
5. Bind the cells and crystal from the authored `1`, so silence never dims the resting
   artwork; the positive response still scales per tier.
5. Leave the six bindings, the shared normaliser, the identity default and the
   disposal path untouched.
6. Extend the focused suite: every 3D tier binds six systems, silent frames keep the
   authored values, the balanced deviation is smaller than high and the constrained
   deviation is smaller than balanced.

## Risks and mitigations

- **Frame time on constrained.** The response is scaled down; no node, loop or
  material is added, so the constrained tier's shader reductions still win.
- **Two-tier drift.** One resolved tier and one scale are passed to the shared
  surface, so the plan and the stage cannot disagree.
- **Policy duplication.** The scale is defined once in the scene module; the
  Workbench and the stage import nothing new.

## Verification

- Focused Vitest suites for the meter scene, the stage and the Workbench.
- `pnpm exec tsc --noEmit`.
- `SPEC_KIT_BASE_REF=c28f550f ./freebuff-verify.sh --pre-submit`.
- `pnpm build` and the size check below 495 MiB.
