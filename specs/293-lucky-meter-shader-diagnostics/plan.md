# Implementation Plan: Lucky Meter shader diagnostic cost

**Branch**: `freebuff/f4f5636895d5c8c7c419aa32` | **Date**: 2026-12-13 |
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/293-lucky-meter-shader-diagnostics/spec.md`

**Outcome**: Reverted on 2026-12-13. The paired probe found no net saving (desktop 523 → 511 ms,
mobile 7,021 → 7,067 ms) and the tablet Lighthouse TBT median rose by 69 ms. The gate and its tests
are no longer in the tree; PR #2164 was closed unmerged. This plan is retained as the record.

## Summary

Three.js r187 reads the program log, both shader logs and then the link status in
`WebGLProgram`'s first-use check. The logs are empty when the build succeeds, but a software
renderer can block for more than 100 ms on each read. This plan installs a production-only gate on
the shared renderer's WebGL context:

- `getShaderInfoLog(shader)` asks `COMPILE_STATUS` first and returns `''` when it is `true`;
  otherwise it calls the real log method.
- `getProgramInfoLog(program)` asks `LINK_STATUS` first and returns `''` when it is `true`;
  otherwise it calls the real log method.

Three.js's `debug.checkShaderErrors` path stays enabled, so a failed program still reaches the
existing error report and `debug.onShaderError`. Development does not install the gate, so its
behaviour is unchanged. No shader, material, scene, renderer option, asset or timing changes.

## Technical Context

**Language/Version**: JavaScript, Next.js 16.5.1, React 19, Three.js 0.187.

**Primary Dependencies**: the existing `app/lib/graphics/stage.js`; Three.js is already loaded by
dynamic import.

**Storage**: none.

**Testing**: Vitest focused unit test with a stub WebGL context; TypeScript; production build;
local Lighthouse 13.8 against the production server on desktop, mobile and tablet; Playwright
arrival and screenshot comparison.

**Target Platform**: browsers on phones, tablets and desktops; the site is served from Cloudflare
Workers through the existing OpenNext adapter.

**Project Type**: Next.js App Router web application.

**Performance Goals**: lower Total Blocking Time on all three profiles against the same baseline
build, with the same scene readiness. Outcome (2026-12-13): desktop and mobile medians fell, tablet
rose by 69 ms; the paired net saving is within noise. The goal was not met on all three profiles.

**Constraints**: production build strictly below 495 MiB; one isolated optimization; no protected
file, dependency, asset, configuration or scene change.

**Scale/Scope**: one production file (`app/lib/graphics/stage.js`), one existing test file
(`__tests__/graphics-three-toolkit.test.js`) and one focused stage-mode test
(`__tests__/graphics-stage-diagnostics-mode.test.js`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` exists and applies together with `AGENTS.md`:

- **Scope and preservation**: only the diagnostic read path changes. Shaders, materials, lights,
  textures, timing, layout and audio are untouched. PASS.
- **Graphics systems**: uses the existing shared stage; no new renderer, registry, preloader or
  frame loop. PASS.
- **Error detection**: status checks still run in production and failure logs are still read.
  PASS.
- **Testing**: a focused unit test covers success, failure and development behaviour. PASS.
- **Build size**: no dependency or asset; the build stays far below 495 MiB. PASS.
- **Security and protected areas**: no auth, data, secret, network, CSP or configuration change.
  PASS.

## Phase 0 — Research and baseline

The investigation already established the facts; no further research is needed.

- Three.js 0.187 `WebGLProgram.onFirstUse` order, confirmed from the r187 source:
  `getProgramInfoLog`, two `getShaderInfoLog` calls, then `getProgramParameter(LINK_STATUS)`;
  `getShaderErrors` reads `COMPILE_STATUS` then `getShaderInfoLog`.
- Instrumented production build under SwiftShader: 6,442 ms for 60 shader logs, 1,137 ms for 30
  program logs, 478 ms for 30 program status queries.
- A/B probe without log reads: scene build 3.13 s → 1.20 s; blocking 13.6 s → 9.5 s in the same
  throttled profile.
- `KHR_parallel_shader_compile` is unavailable in the test renderer, so the browser cannot move
  the diagnostics off the main thread here.
- A production baseline build and three-profile Lighthouse runs are recorded before the source
  change, then repeated after it on the same machine.

## Phase 1 — Design

### Change: production-only diagnostic gate in `app/lib/graphics/stage.js`

Add one exported helper, `gateSuccessfulShaderDiagnostics(context)`, next to the stage code:

1. Return `false` when the context does not expose the four methods and both status constants.
2. Capture the bound native methods before replacing anything.
3. Replace `getShaderInfoLog` and `getProgramInfoLog` with wrappers that read the matching status
   first. A strict `true` returns `''`; every other value calls the native log method.
4. Install inside `try`/`catch`; a browser that rejects the replacement keeps the native methods
   and the stage still succeeds.
5. In `createThreeStage`, call the helper after the renderer is created, only when
   `process.env.NODE_ENV === 'production'`.

The helper deliberately does not touch `renderer.debug.checkShaderErrors`. Three.js keeps its
status checks, its diagnostics object, its console error and its `onShaderError` hook.

### Fallbacks

- No helper installation → Three.js's original unconditional log reads.
- Unknown status value → the real log is read.
- Method replacement throws → `false`, no change to the renderer.

## Phase 2 — Verification

- Focused Vitest in `__tests__/graphics-three-toolkit.test.js`: success skips the native logs,
  failure returns the native logs, a development-style ungated context still reads them, an
  unusable context is rejected without throwing, and the stage source keeps `checkShaderErrors`
  enabled and uses the production condition.
- `__tests__/graphics-stage-diagnostics-mode.test.js` runs `createThreeStage` itself with a fake
  Three.js renderer: development keeps both successful log reads, production skips them and still
  reads a failed compile log.
- One same-build paired probe times the native information-log calls and the replacement
  compile/link status calls, including per-call maxima, so the net difference is measured rather
  than inferred.
- `pnpm exec tsc --noEmit`.
- Clean production build; record the output size.
- Baseline and final Lighthouse desktop, mobile and tablet runs, at least two valid runs per
  profile, same machine and flags; report medians and all runs.
- Playwright arrival flow on the production build at three viewports; capture the ready scene and
  compare with baseline screenshots.
- One-off browser probe on the final build: a deliberately broken shader still returns its real
  log through the installed gate, and a successful shader returns an empty log without a driver
  read.
- Review the complete diff for scope and accidental visual or timing change.

## Project Structure

### Documentation

```text
specs/293-lucky-meter-shader-diagnostics/
├── spec.md
├── plan.md
├── tasks.md
├── evidence.md
└── checklists/requirements.md
```

### Source

```text
app/lib/graphics/stage.js                          # reverted to the base; no gate remains
__tests__/graphics-three-toolkit.test.js           # reverted to the base
__tests__/graphics-stage-diagnostics-mode.test.js  # removed with the gate
```

## Complexity Tracking

No constitutional violation. The only new mechanism is one small wrapper function inside the file
that already owns renderer creation.
