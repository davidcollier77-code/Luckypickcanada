# Implementation Plan: Capability-Based Render Quality

**Branch**: `spec-299-capability-based-render-quality` | **Date**: 2026-12-14 | **Spec**: `specs/299-capability-based-render-quality/spec.md`

**Input**: Feature specification from `specs/299-capability-based-render-quality/spec.md`

## Summary

Separate the two decisions the surface-aware resolver currently makes together. Hardware capability
chooses the detail tier; the measured canvas and the 2.2 MP budget choose the pixel ratio. A capable
device with a large canvas keeps the complete `high` profile at a fitted density instead of dropping
to `balanced`. The arrival leaf layer passes its own measured canvas so the A17 introduction is
prepared at 2.5× instead of the legacy 1.6× viewport cap. No renderer, preloader, clock or dependency
is added.

## Technical Context

**Language/Version**: JavaScript (Next.js App Router, React 19), TypeScript checks through `tsc`.

**Primary Dependencies**: The shared capability layer, the shared adaptive frame loop and the
Resource-Readiness Hub. Three.js stays a lazy chunk. No new package.

**Storage**: None.

**Testing**: Vitest unit matrix and source guards; one local Playwright production-path measurement
across phone, tablet and desktop contexts; the existing A17 visual spec stays in CI.

**Target Platform**: The existing WebGL path through the shared creative surface; Cloudflare Workers
deployment is unchanged.

**Constraints**: Preserve the viewport path exactly; preserve the constrained floor; no device
identity; no new visual asset; production build strictly below 495 MiB.

**Scale/Scope**: One resolver branch, two call sites (the meter scene already passes a surface; the
leaf layer gains one), the focused tests, documentation and Memory Bank.

## Constitution Check

*GATE: Must pass before design and after implementation.*

- **Single Source of Truth**: `AGENTS.md`, `docs/graphics-rendering-architecture.md` and
  `app/lib/graphics/README.md` remain the rendering contract and are updated, not replaced.
- **Verify Before Acting**: The two defects were measured against the real module before planning:
  the tablet and desktop profiles resolve `balanced`, and the A17 leaf layer resolves `balanced` at
  1.6× while the instrument resolves `high` at 3×.
- **Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND → PLAN (this document) → IMPLEMENT →
  TEST → DOUBLE-CHECK → REPORT → PR.
- **Protect Core Systems**: No payment, authentication, database, deployment, secret or governance
  file is touched. PR #2169 and its declarations are not modified.
- **Resource Conservation**: No dependency, service, paid usage or new asset. The added raster work
  is bounded by the existing 2.2 MP surface budget.
- **Spec Kit**: specify → plan → tasks → implement, in this feature directory.

## Phase 0: Research

No unknown remains. The current resolver was executed against the profiles below (eight threads):

| Profile | Current | Corrected |
| --- | --- | --- |
| A17 instrument 331 × 436 at 3× | `high`, 3× | `high`, 3× (unchanged) |
| A17 leaf layer 360 × 780 at 3× | `balanced`, 1.6× | `high`, 2.5× |
| Tablet 544 × 716 at 3× | `balanced`, 1.6× | `high`, 2× |
| Desktop 700 × 800 at 2× | `balanced`, 1.6× | `high`, 1.6× |
| Desktop 500 × 700 at 2× | `high`, 2× | `high`, 2× (unchanged) |
| Phone 331 × 436 at 3×, 4 threads | `balanced`, 1.6× | `balanced`, 1.6× (unchanged) |

The Device Memory API's power-of-two reporting is unchanged and still absent from the surface path.

## Phase 1: Design

### The resolver contract

`app/lib/graphics-capabilities.js`:

- Keep `SURFACE_GATES` (`cinematic3dPixels: 2_200_000`, `maxPixelRatio: 3`) and
  `PIXEL_RATIO_STEPS`.
- Keep `resolveSurfacePixelRatio` as the one density ladder.
- In `resolveRenderQuality`'s surface path:
  - the constrained floor is evaluated first and wins;
  - `plentifulCores` (unknown or ≥ 6) selects the `high` profile; otherwise `balanced`;
  - a `high` result sets `maxPixelRatio` to the fitted ladder step;
  - a `balanced` result sets `maxPixelRatio` to `min(fitted, 1.6)`;
  - remove the `nativeSurfacePixels <= SURFACE_GATES.cinematic3dPixels` requirement from the tier
    gate. The budget still bounds density through the ladder.
- The no-surface branch is not edited.
- Update the JSDoc and comments to state that capability selects detail and the surface selects
  density, and that a large canvas never removes lighting or effects.

`describeRenderBudget` already reports an active `canvasSurface` gate when native density exceeds
the budget and names `canvas-surface`; a `high` render with an active gate now names it too. Keep the
`capability` cause for `balanced` when known threads are below six. Extend the unit coverage rather
than the production logic.

### The arrival leaf layer

`components/LuckyMeterArrivalLeaves.jsx`:

- Measure `canvas.clientWidth` / `clientHeight` once inside the mount effect, before resolving.
- Call `getRenderQuality({ renderSurface })` when both are positive, otherwise `getRenderQuality()`.
- Keep `getCanvasPixelRatio(quality?.maxPixelRatio)` and the existing resize, visibility, reduced
  motion, completion and cleanup behaviour.
- The layer remains the same canvas, the same 34 leaves and the same draw pipeline; only its
  backing density changes.

### Preserved behaviour

The three profiles and every rendered material, light, geometry, shader, palette, number and tier
rule; the CSS fallback ladder; WebGL acquisition and context restore; the adaptive frame loop and
monitor; the readiness hub and its resources; the storyboard and arrival timing; audio; persistence;
accessibility. No new preloader, renderer, animation clock or dependency.

## Project Structure

```text
specs/299-capability-based-render-quality/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── evidence.md            # after verification

app/lib/graphics-capabilities.js          # detail/density split
components/LuckyMeterArrivalLeaves.jsx    # measured leaf canvas
__tests__/graphics-capabilities.test.js   # matrix, diagnostics, source guard
docs/graphics-rendering-architecture.md   # policy correction
app/lib/graphics/README.md                # one-line contract update
memory-bank/{activeContext,techContext,progress}.md
```

## Risks

| Risk | Mitigation |
| --- | --- |
| A large surface on a capable device now spends the high tier's fixed light/shadow work | The tier still requires at least six threads, the buffer stays under 2.2 MP, and the adaptive frame loop can lower cadence. No detail is added beyond the existing high profile. |
| The leaf layer at 2.5× costs more raster work than 1.6× | The increase is bounded by the same 2.2 MP budget (1.755 MP at 360 × 780), the layer exists only for the introduction and removes itself. The 4–5 thread path keeps 1.6×. |
| A regression in the viewport path | No-surface tests are unchanged and still pin the old results, including the A17 viewport asymmetry. |
| Density step-down is mistaken for a tier downgrade | `describeRenderBudget` names `canvas-surface`; the tests assert the high tier with the fitted ratio. |
| The A17 regresses | Its instrument case is unchanged and the A17 visual spec remains in CI. |

## Verification

- Unit matrix: A17 instrument, A17 leaves, tablet, desktop, large desktop, four-thread, unknown
  hints, constrained floor, unmeasurable surface, viewport path and diagnostics.
- Source guard: the leaf layer passes a measured surface; the meter still passes its own.
- TypeScript, `./freebuff-verify.sh --pre-submit`, production build and combined size.
- Local Playwright on the production build: A17 phone, tablet 768 × 1024 at DPR 2 and desktop
  1440 × 900 at DPR 2. Record renderer, meter and leaf backing ratios, fallback absence and
  overflow. Physical SM-A176W behaviour remains unavailable and is reported as such.
