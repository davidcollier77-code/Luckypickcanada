# Implementation Plan: Vessel Colour Reveal

**Branch**: `freebuff/280-vessel-colour-reveal` | **Date**: 2026-12-07 | **Spec**: `specs/280-vessel-colour-reveal/spec.md`

**Input**: Feature specification from `specs/280-vessel-colour-reveal/spec.md`

## Summary

Keep the selected result available from the start for the wheel, but make the bowl's ambient colour a blend from the authored empty-vessel values to the selected-hue values using the existing `state.vesselFill`. At zero fill the bowl is exactly authored; at full fill it is exactly the selected finish. No component timing, wheel, number, audio or fallback path changes.

## Technical Context

**Language/Version**: JavaScript (Next.js 16.4.6, React 19.3.1, TypeScript 7.0.2).

**Primary Dependencies**: Three.js 0.187 and the existing meter scene; no dependency added.

**Storage**: None. No reading schema, storage key or historical resolution changes.

**Testing**: Vitest scene tests; the existing Playwright suite remains available for CI.

**Target Platform**: Existing WebGL Three.js path; the CSS fallback is unchanged.

**Performance Goals**: No new per-frame allocation, material, light, render target or draw pass. Reuse one preallocated `THREE.Color` for the selected endpoint.

**Constraints**: Use the existing fill progress; do not add a timer, renderer or animation system. Production build strictly below 495 MiB.

**Scale/Scope**: One production scene module, one focused test file, Spec Kit records, architecture/Memory Bank records and the shared feature pointer.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single Source of Truth**: `AGENTS.md` and `PR_SUBMISSION.md` are read and followed.
- **Verify Before Acting**: The merged implementation, frame evidence, scene update path, tests and existing fill gate were inspected.
- **Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND → PLAN → IMPLEMENT → TEST → DOUBLE-CHECK → REPORT → PR.
- **Protect Core Systems**: No payment, authentication, database, deployment, secret or governance file is touched.
- **Resource Conservation**: No dependency, service, paid usage or `.docs/` change.
- **Spec Kit**: specify → plan → tasks → implement, with `spec.md`, `plan.md` and `tasks.md` under one feature directory.

Post-design re-check: the change is one scene helper plus its callers and one regression test; no gate violation.

## Phase 0: Research

The merged scene applies `state.colour` to the bowl glass, deep tint, rim tints, edge, rim light and liquid light whenever `hasSelectedHue` is true. `DailyResonance` sets the result before `beginSequence`, and `LuckyMeterStage` forwards the colour while `vesselFill` is still zero. The liquid body is hidden below `vesselFill > 0.002`, and the stream is hidden below `pour > 0.02`, but the ambient bowl terms were not gated. That is the premature tint.

The existing `state.vesselFill` starts at zero at the landed beat and rises monotonically through the 2,000 ms pour. It is already used for the liquid level and surface radii, so it is the correct single clock for the bowl tint.

## Phase 1: Design

### Production scene

`app/lib/lucky-meter/meter-scene.js`:

- Add a preallocated `selectedVesselColour` and a small `blendVesselTint` helper.
- The helper computes the selected endpoint with the existing `VESSEL_COLOUR_TUNING` offsets and deep scale, then lerps from the authored value by `clamp01(reveal)`.
- Call it for:
  - `bowlGlassMaterial.uniforms.uTint` and `uTintDeep`;
  - `bowlRimMaterial.uniforms.uTint` and `uTintDeep`;
  - `vesselEdge.color`;
  - `bowlRimLight.color` and intensity;
  - `liquidLight.color` and intensity.
- Pass `vesselFill` as the reveal for all of them. At zero, the authored values win; at full, the selected values win.
- Keep the liquid body, surface, meniscus, sheen, stream, droplet, splash and spout channel selected-hue paths unchanged; they are hidden until fill/pour.
- Keep the existing `colour: null` restore and `needsColourSnap` path unchanged.

### Tests

`__tests__/lucky-meter-dimensional-renderers.test.js`:

- Add a regression that selects a colour while `phase: 'generating'` and `vesselFill: 0`; assert the liquid is invisible and every ambient vessel value equals its authored value.
- Continue at `vesselFill: 0.5` to assert the glass tint has left its authored value.
- Move the existing full-hue crystal assertions to a full-fill step, because the mid-pour crystal is now intentionally blended.
- Keep the existing cleared-reading, post-clear snap and all-colour contracts.

### Workbench parity

`app/lib/lucky-meter/instrument-prototype.js`:

- Consume the exported `blendVesselColour`, `blendVesselIntensity` and `VESSEL_AUTHORED_LIGHTS` (colour, intensity, distance, decay, placement and fill-follow) from `meter-scene.js`.
- Capture the authored crystal, edge and light values at construction, then apply the fill blend in `applyFrame`.
- The empty READY preview is authored-neutral; its filling preview uses the same gate as production.

### Records

- Point `.specify/feature.json` at `specs/280-vessel-colour-reveal`.
- Update `docs/graphics-rendering-architecture.md` and `memory-bank/techContext.md` with the fill-blended vessel contract.
- Update `memory-bank/activeContext.md` and `progress.md` with the current task and verified result.

## Project Structure

### Documentation (this feature)

```text
specs/280-vessel-colour-reveal/
├── spec.md
├── plan.md
└── tasks.md
```

### Source code

```text
app/lib/lucky-meter/meter-scene.js                  # fill-blended ambient vessel colour and shared helpers
app/lib/lucky-meter/instrument-prototype.js        # Workbench replica consumes the shared blend
__tests__/lucky-meter-dimensional-renderers.test.js # zero-fill neutral regression
.specify/feature.json                               # active feature pointer
docs/graphics-rendering-architecture.md             # rendering contract
memory-bank/activeContext.md
memory-bank/progress.md
memory-bank/techContext.md
```

## Risks

| Risk | Mitigation |
| --- | --- |
| The selected hue never reaches the filled bowl | The full-fill branch is explicitly tested at both high and constrained tiers. |
| A second timing source appears | The blend consumes only `state.vesselFill`; no timer or prop is added. |
| Midnight keeps yesterday's hue | The existing `colour: null` restore remains; the zero-fill selected state is also asserted authored. |
| Per-frame garbage | One `THREE.Color` is allocated per scene and reused. |
| Existing mid-pour hue tests fail by design | Those assertions move to full fill, where the selected hue is the required finished state; the mid-fill blend is separately asserted. |
| The Workbench preview drifts from production | The replica imports the production blend helpers and authored light pair; a unit test pins the shared rule. |

## Delivery

- [PR #2136](https://github.com/davidcollier77-code/Luckypickcanada/pull/2136) — regular, non-draft, open and unmerged for the owner.
- Post-submission review shared the blend helpers with the Creative Workbench replica and recorded production-build Playwright evidence on the PR.
