# Implementation Plan: Surface-Aware Render Quality

**Branch**: `freebuff/e93ee229eb5b9c04b844e3b3` | **Date**: 2026-12-07 | **Spec**: `specs/278-surface-aware-render-quality/spec.md`

**Input**: Feature specification from `specs/278-surface-aware-render-quality/spec.md`

## Summary

Measure the Lucky Meter's own drawing buffer instead of the page viewport when resolving its render
tier, so a 4 GB, 8-core 1080p phone with a coarse pointer can reach the high tier at native density
while every other caller keeps the existing rules. Add the A17-emulated browser regression check and
the CI plumbing that makes it run.

## Technical Context

**Language/Version**: JavaScript (Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2).

**Primary Dependencies**: Three.js 0.187 (already installed, lazy chunk), the shared capability
layer, the shared adaptive layer, Playwright 1.65, Vitest 5.

**Storage**: None. No persisted state, cookie, storage key or database change.

**Testing**: Vitest unit/component tests, Playwright visual suite (standard Chromium projects).

**Target Platform**: Browsers with WebGL through the existing Three.js path; Cloudflare Workers
deployment is unchanged.

**Project Type**: Web application, one graphics capability layer shared by every renderer.

**Performance Goals**: The reviewed canvas renders at 993 × 1308 (1.30 MP) instead of 530 × 698
(0.37 MP). No new frame loop, texture, dependency or post-processing pass. The existing adaptive
frame loop, visibility pause, reduced motion and context-loss handling are untouched.

**Constraints**: No new renderer, no device-identity branching, no forced GPU preference, no
weakened fallback, no runtime governor and no MSAA change in this phase. Production build strictly
below 495 MiB.

**Scale/Scope**: One new optional input on the existing resolver, one call site in the meter scene,
one Playwright spec, the tests and CI maps that must know about it, and documentation.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single Source of Truth**: `AGENTS.md` is read and followed; `docs/graphics-rendering-architecture.md`
  and `app/lib/graphics/README.md` remain the rendering contract and are updated with the new
  contract rather than replaced.
- **Verify Before Acting**: The device facts, current tiers and gate behaviour were measured against
  the real module before planning; the implementation is checked with the repository suites.
- **Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND → PLAN (this document) → IMPLEMENT →
  TEST → DOUBLE-CHECK → REPORT → PR.
- **Protect Core Systems**: No payment, authentication, database, deployment, secret or governance
  file is touched.
- **Resource Conservation**: No dependency, service, paid usage or `.docs/` change.
- **Spec Kit**: specify → plan → tasks → implement, with `spec.md`, `plan.md` and `tasks.md` under
  one feature directory.

Post-design re-check: the change is confined to the shared capability layer, one meter call site,
tests, CI maps and documentation. No gate violation.

## Phase 0: Research

No material unknown remains. The investigation established:

- The A17's expected browser profile (360 × 780, DPR 3, coarse pointer, 4 GB reported, 8 cores).
- The Device Memory API reports powers of two, so `>= 6` means `>= 8`.
- The meter canvas is ~331 × 436 CSS px; native density is 1.30 MP.
- The quality tier does not select the CSS fallback; WebGL availability does.
- CI's mobile projects run at DPR 1, which is why they never exercised the balanced path.

No `research.md` is needed.

## Phase 1: Design

### The resolver contract

`app/lib/graphics-capabilities.js` gains:

- `SURFACE_GATES` — `cinematic3dPixels: 2_200_000` and `maxPixelRatio: 3`.
- `PIXEL_RATIO_STEPS` — `[1, 1.25, 1.6, 2, 2.5, 3]`.
- `resolveSurfacePixelRatio({ width, height, devicePixelRatio, budgetPixels })` — the highest ladder
  step whose backing store fits the budget, never above the device ratio or 3, never below 1.
- `resolveRenderQuality({ ..., renderSurface })` — when a surface is supplied:
  - constrained floor is evaluated exactly as today and wins;
  - high requires at least six hardware threads and a canvas that fits the budget at native density;
  - `maxPixelRatio` is the fitted ladder step for the high tier (native density within the surface
    budget, up to 3×), while a scene that fails the high-tier gate keeps the balanced 1.6× cap, so
    a four-thread phone does not receive native density through its bounded canvas;
  - the memory rule and the coarse-pointer viewport gate are not used for this path.
- `getRenderQuality({ renderSurface })` forwards the optional surface; a no-argument call behaves
  exactly as before.
- `describeRenderBudget({ ..., renderSurface })` reports `gates.canvasSurface`, names
  `canvas-surface` and every applicable `capability` cause, and keeps the existing viewport report
  when no surface is supplied.

The ladder and budget are constants so the decision is deterministic, testable and tunable in one
place.

### The meter call site

`createLuckyMeterScene` measures `canvas.clientWidth` / `canvas.clientHeight` before resolving its
tier and passes them as `renderSurface`. A zero measurement (jsdom, a hidden stage, server render)
returns no surface, so the unchanged viewport path applies. A caller-supplied `quality` (the
Creative Workbench's forced tier) bypasses the surface path.

### Browser regression check

`tests/visual/lucky-meter-a17-render-quality.spec.ts` creates its own browser context:

- viewport 360 × 780, `deviceScaleFactor: 3`, `isMobile: true`, `hasTouch: true`;
- an init script pins `navigator.deviceMemory = 4` and `navigator.hardwareConcurrency = 8`;
- it waits for the meter to report `three`, the fallback to retire and the start gate to settle;
- it asserts the canvas backing store is at least 2.4× its CSS size (the previous cap was 1.6×),
  that both axes agree, and that the document has no horizontal overflow.

The spec is added to `VIEWPORT_INDEPENDENT_SPECS` because it owns its context and its project
viewport is irrelevant; it therefore runs once, on the desktop project.

### CI maps

- `tests/visual/impact-map.json`: add the spec to the Lucky Meter rule so every discovered spec
  stays reachable, and add `app/lib/graphics-capabilities.js` to the shared-module rule so the
  capability layer is explicitly mapped to the full suite instead of relying on fail-closed.
- `tests/visual/shard-plan.json`: add a measured-later estimate for the new spec so the planner does
  not treat it as the heaviest file; the committed balance stays within tolerance.
- `__tests__/playwright-smart-scheduling.test.js`: the discovered-count assertion becomes 19; the
  weight-coverage and balance assertions remain intact.

### Documentation

- `docs/graphics-rendering-architecture.md`: document the optional surface path, the unchanged
  viewport path, the reason the memory rule is not used for a bounded canvas, and the deferred
  governor/MSAA work.
- `app/lib/graphics/README.md`: note that a bounded 3D scene may resolve its own surface budget.
- `memory-bank/activeContext.md`, `progress.md`, `techContext.md`: record the verified decision and
  the deferred measurement work.

### Preserved behaviour

The three tiers and their profiles, the CSS fallback ladder, WebGL detection, the adaptive frame
loop and monitor, reduced motion, the readiness hub, the experience registry, the storyboard,
animation choreography, audio and every viewport-path result. No dependency, renderer or asset.

## Project Structure

### Documentation (this feature)

```text
specs/278-surface-aware-render-quality/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── evidence.md            # after verification
```

### Source code

```text
app/lib/graphics-capabilities.js          # surface-aware resolver + diagnostics
app/lib/lucky-meter/meter-scene.js        # pass the measured canvas
tests/visual/lucky-meter-a17-render-quality.spec.ts
playwright.config.ts                      # desktop-only for the new spec
tests/visual/impact-map.json              # reachability + capability-layer mapping
tests/visual/shard-plan.json              # estimated weight
__tests__/graphics-capabilities.test.js   # surface cases + unchanged viewport cases
__tests__/playwright-smart-scheduling.test.js  # discovered spec count 19
docs/graphics-rendering-architecture.md
app/lib/graphics/README.md
memory-bank/activeContext.md
memory-bank/progress.md
memory-bank/techContext.md
```

## Risks

| Risk | Mitigation |
| --- | --- |
| The A17 cannot sustain 3× + high tier | Deferred governor is not part of this phase; the 2.2 MP budget bounds the canvas, and device measurements are the agreed next step. |
| Surface path accidentally affects other renderers | Only the meter passes a surface; the no-argument path is covered by the unchanged tests. |
| CI baseline churn | The existing projects run at DPR 1 and already resolve high; the new spec uses its own context. |
| Shard imbalance | Weight simulated against the committed plan; ratio stays ~1.004. |
| Spec become unreachable in the selector | Added to the Lucky Meter impact-map rule; the scheduler test checks reachability. |
| Orientation after creation | The cap is creation-time; recorded as a known limitation. |

## Deferred by owner instruction

- Runtime resolution governor driven by the frame monitor.
- MSAA disabled at high effective pixel ratios.
- On-device frame-time, thermal and first-composite measurements.
