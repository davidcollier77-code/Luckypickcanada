# Implementation Plan: Parallel shader compilation for the Lucky Meter

**Branch**: `freebuff/294-parallel-shader-compilation` | **Date**: 2026-12-13
**Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/294-parallel-shader-compilation/spec.md`

**Status**: Planning only. No production code, experiment switch or deployment is included.

## Summary

Spec 293 showed that the Lucky Meter's mobile cost is the driver's compile/link wait: about 7.0 s
inside the diagnostic calls on the 4× CPU mobile probe, and about 0.5 s on desktop. Skipping the
information-log read only moved the wait to the status query.

This plan tests the existing Three.js 0.187 `renderer.compileAsync(scene, camera)` path. When
`KHR_parallel_shader_compile` is present, `compileAsync` starts the programs and polls
`COMPLETION_STATUS_KHR` without blocking. The experiment will measure whether that lowers the
main-thread blocking and whether the arrival remains acceptable.

The first gate is device support. SwiftShader does not expose the extension, so this environment
cannot measure the benefit. The experiment needs a browser or device that does.

## Technical Context

**Language/Version**: JavaScript, Next.js 16, React 19, Three.js 0.187.

**Primary Dependencies**: the existing `app/lib/graphics/stage.js`,
`app/lib/graphics/runtime.js` and `app/lib/lucky-meter/meter-scene.js`; no new package.

**Storage**: none.

**Testing**: focused Vitest with a fake renderer; TypeScript; production build; Playwright arrival
and screenshots; local Lighthouse or a browser performance trace on supporting hardware.

**Target Platform**: browsers on phones, tablets and desktops. Cloudflare Workers through the
existing OpenNext adapter is unchanged.

**Performance Goals**: lower the longest main-thread task and TBT on a supporting device, with
`meter-ready` no later than baseline + 100 ms and Start reachable. If the ready mark is later, report
the trade-off and do not adopt it without owner approval.

**Constraints**: experiment off by default; bounded wait; fail-open; no worker, second renderer,
asset, shader-source, dependency, protected-file or production-config change; build under 495 MiB.

**Scale/Scope**: one experiment switch, one compile scheduling path, focused tests and evidence. The
production decision is separate.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` and `AGENTS.md` apply:

- **Scope and preservation**: the experiment changes only when the first 3D frame is allowed to
  render. Shaders, materials, lights, geometry, textures, timing, layout and audio are untouched.
  PASS for planning.
- **Graphics systems**: uses the existing shared stage and `compileAsync`; no new renderer,
  registry, preloader or frame loop. PASS.
- **Error detection**: `debug.checkShaderErrors` stays enabled and failure logs are still read.
  PASS.
- **Testing**: focused unit tests plus a real-hardware browser comparison. PASS.
- **Build size**: no dependency or asset; any build stays below 495 MiB. PASS.
- **Security and protected areas**: no auth, data, secret, network, CSP or configuration change.
  PASS.

## Phase 0 — Research

Facts already established:

- Three.js 0.187 `WebGLRenderer.compileAsync` calls `compile()`, then polls `program.isReady()`
  every 10 ms until the material's program is ready or disposed.
- `WebGLProgram.isReady()` reads `COMPLETION_STATUS_KHR` only when
  `rendererExtensionParallelShaderCompile` is true. Otherwise it reports ready immediately, so the
  first use can still block.
- `compileAsync` only covers materials that are present in the scene when it runs. The Lucky Meter
  scene is assembled before `surface.start()`.
- The local SwiftShader renderer did not expose `KHR_parallel_shader_compile`.

Open questions to answer before code:

1. Which target browsers and devices expose `KHR_parallel_shader_compile`?
2. Does `compile()` itself block long enough to matter on those devices, before the polling starts?
3. Does `compileAsync` cover every Lucky Meter program, including the shader materials created
   during scene assembly?
4. Is the driver wait shorter, equal or longer when the work is polled rather than read on first
   use?

Do not infer support from a browser name or a desktop result. Record the context's extension list
and the renderer string on each test device.

## Phase 1 — Experiment design

### Switch and measurement entry point

Add one build-time flag, for example `PARALLEL_COMPILE_EXPERIMENT=1`, that is unset in every normal
production build. A normal build therefore never reads the switch. The comparison build sets the
flag once and serves the existing visitor route; the flag selects the code path at build time, not
at request time.

In the comparison build, one query parameter selects the path for the whole run:
`?parallelCompile=off` (baseline), `?parallelCompile=await` (variant A) or
`?parallelCompile=defer` (variant B). `off` is the default when the flag is set and the parameter is
absent. A normal production build ignores the parameter.

Record the path that ran in `data-parallel-compile="off|await|defer"` beside the existing
`data-meter-renderer` attribute, and log the same value once with the marker
`parallel-compile:path`. The switch, the parameter, the attribute and the log line must be removed
before any production adoption.

Compare baseline, A and B from the same build, so the build content is identical between runs.

### Two variants

The scene currently builds its objects, calls `surface.start()`, marks `meter-started`, and starts a
3 s readiness watchdog. The experiment needs one of these variants:

**A — await before start.** After scene assembly, call
`renderer.compileAsync(scene, camera)` and await it with a bound before `surface.start()`. The CSS
meter stays visible. This is the simplest code, but it delays `meter-started` and `meter-ready`.

**B — defer the first 3D frame.** Start the shared loop, but gate the stage's `draw()` so no 3D
frame is rendered until the compile promise settles or the bound expires. The gate must skip the
draw itself, not only the render call: the meter calls `noteProducedFrame()` from `onFrame`, and the
surface calls `onFrame` before it renders. A skipped draw must not reach that notification, or
`meter-ready` fires with an empty canvas. When the gate opens, schedule one draw; in reduced motion
that draw is the only one, so the gate must request it explicitly. The CSS composition and leaves
can animate while the driver compiles; `meter-started` is still marked at the current point. This
is the preferred variant if it keeps the arrival experience.

Implement both behind the switch in the spike, or implement B first and keep A as a comparison if
the trace shows a meaningful difference. Do not ship either.

### Bound and fallback

- Use a fixed bound shorter than the existing 3 s `READY_WATCHDOG_MS`, with time left for the
  two-frame readiness handoff. Choose the exact value from the trace, not from a guess.
- Close the gate on every draw entry point, not only the frame loop: `start()`, `handleResize()`
  when no frame is scheduled, a reduced-motion change and a context restore. Resize bookkeeping
  (size, pixel ratio, projection) still runs while the gate is closed, and the baseline path is
  unchanged.
- Start `armReadyWatchdog()` only when the first eligible draw is requested, not while the compile
  gate is still closed. Then a compile bound near 3 s cannot stop the surface before the first frame
  and record a fallback as an experiment failure. Verify that a timeout on a usable surface still
  allows the first frame and its readiness handoff.
- On timeout, rejection, or a missing extension on a live surface: open the gate and run the current
  first-render path.
- On context loss: cancel the wait and keep the gate closed. Do not draw. On restoration, discard
  the lost context's compile result, reopen the gate only after the restored context compiles again
  or the bound expires, and request one eligible draw. Keep the CSS meter visible until a restored
  frame is produced. Leave the rest to the stage's restoration handler and the meter's
  `onContextRestored` path.
- On unmount before the scene factory resolves: pass a cancellation signal from the mount into the
  factory. The factory checks it after every await and before `surface.start()`. A cancelled factory
  releases its surface and returns no scene handle, because cleanup cannot dispose a handle it does
  not have yet.
- On disposal: cancel the wait, clear every timer and promise continuation, and release resources.
  A pending promise must not draw, mark ready or touch a disposed renderer.
- Keep the CSS fallback and the Start gate available during the wait.

### Diagnostics

- Keep `renderer.debug.checkShaderErrors` unchanged.
- A failed compile or link must still read the real log. The experiment must not wrap or hide the
  information-log methods.
- Test `debug.onShaderError` with a broken shader.

## Phase 2 — Verification

1. **Static probe**: record the fields in the target matrix in [evidence.md](./evidence.md) for the
   two required targets first: desktop Chrome on hardware, and one real Android Chrome or iOS
   Safari browser on a phone or tablet. Add supplemental samples only after that. Mark every target
   as eligible, unsupported or inconclusive; a failed WebGL 2 context is inconclusive, not a
   negative result.
2. **Controlled browser probe**: on an eligible target, run the flagged comparison build with
   `?parallelCompile=off`, `?parallelCompile=await` and `?parallelCompile=defer`. Use a fresh
   profile per run, at least three runs per variant, and record the `data-parallel-compile` value
   and the `parallel-compile:path` line for each run.
3. **Measure**: longest main-thread task, TBT, `meter-surface`, `meter-started`, `meter-ready`,
   Start visibility, console output, `data-meter-renderer`, and the time inside `compileAsync`.
4. **Diagnostics**: a deliberately broken shader on each variant; confirm the real log.
5. **Visual**: arrival screenshots at desktop, mobile and tablet sizes; compare layout and
   composition.
6. **Fallback**: force the extension off and confirm the current path and timing.
7. **Unit**: fake renderer with the extension present, absent, rejecting and timing out; assert the
   start path, cancellation and no unhandled rejection.
8. **Build**: record the output size if any build changes; keep it below 495 MiB.

## Phase 3 — Decision

Adopt only if SC-001 to SC-007 pass on an eligible target. Close the experiment as not applicable
only after both required targets in the matrix are recorded and neither is eligible. If blocking
falls but readiness is later than the bound, report the trade-off and ask the owner; do not adopt it
silently. A pass is technical eligibility; owner direction is still required before the experiment
starts.

Adoption is a new task: remove the experiment switch, add the production path, run the full
verification and open a new PR. This plan does not include that work.

## Project Structure

### Documentation

```text
specs/294-parallel-shader-compilation/
├── spec.md
├── plan.md
├── tasks.md
├── evidence.md
└── checklists/requirements.md
```

### Source (proposed, not implemented)

```text
app/lib/graphics/stage.js                    # expose compile support / a bounded compile helper
app/lib/lucky-meter/meter-scene.js           # schedule the wait before the first 3D frame
__tests__/graphics-stage-parallel-compile.test.js  # fake-renderer coverage
```

Confirm the final paths during the implementation spike. Do not add a second stage, renderer or
readiness system.

## Risks

- **Extension support**: the main risk. If no target device supports it, the experiment cannot
  answer the performance question.
- **Later readiness**: awaiting compilation can delay `meter-ready` and the Start gate. Variant B
  reduces the visual impact but does not remove the delay.
- **`compile()` cost**: program creation and upload may still block before the polling starts.
- **Incomplete coverage**: materials added after `compileAsync` use the normal first-use path and
  can still stall.
- **Context loss**: a pending promise can resolve after disposal. Cancellation and a lost-context
  guard are required.
- **Measurement noise**: use fresh profiles, repeated runs and the same machine; report every run.

## Complexity Tracking

No constitutional violation. The experiment uses the existing renderer and adds one bounded
scheduling path behind a development switch.
