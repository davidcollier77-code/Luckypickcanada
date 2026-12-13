# Feature Specification: Parallel shader compilation for the Lucky Meter

**Feature Branch**: `freebuff/294-parallel-shader-compilation`

**Created**: 2026-12-13

**Status**: Planned — experiment only; no production change approved

**Input**: Owner direction after Spec 293: plan a separate experiment that tests whether parallel
shader compilation can move the Lucky Meter's compile/link wait off the main thread. Do not
implement it in the Spec 293 close-out.

## Context

Spec 293 tried to skip empty shader and program information-log reads in production. The paired
probe showed that the wait is the driver's compile/link completion, not the log retrieval. Skipping
the log moved the wait to the status query and saved nothing measurable:

- desktop median diagnostic total: 523 ms before, 511 ms after;
- mobile median diagnostic total: 7,021 ms before, 7,067 ms after;
- tablet Lighthouse TBT median: 23,022 ms before, 23,091 ms after.

The gate was reverted and PR #2164 was closed unmerged. The evidence remains at
`specs/293-lucky-meter-shader-diagnostics/evidence.md` in commit
`067d11002839a363e16302c7083ea0134ebb697e` on the closed PR branch; that path is not on `main`, so
the measured values are repeated here.

Three.js 0.187 already has `renderer.compileAsync(scene, camera)`. It calls `compile()`, then polls
each program's `isReady()` every 10 ms. `isReady()` uses `KHR_parallel_shader_compile` and
`COMPLETION_STATUS_KHR` when the extension is present. Without the extension, the program reports
ready immediately and the first use can still stall. The extension was unavailable in the local
SwiftShader renderer, so this environment cannot measure the benefit. The 2026-12-13 support probe
recorded that on five desktop, mobile and tablet configurations; see [evidence.md](./evidence.md).
The device-support gate stays open.

The experiment must answer two questions before any production change:

1. Do the target browsers and devices expose `KHR_parallel_shader_compile`?
2. On a device that exposes it, does using `compileAsync` lower main-thread blocking without
   delaying the arrival beyond an acceptable bound?

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The compile wait no longer blocks the first frame (Priority: P1)

On a device that supports parallel shader compilation, the Lucky Meter starts its first 3D frame
only when its programs are ready, or waits for them within a fixed bound. The main thread can
continue the arrival work while the driver compiles. The visitor still sees the complete CSS meter
until the 3D scene is ready.

**Why this priority**: This is the only reason to run the experiment. Spec 293 proved that changing
the diagnostic read path does not remove the driver wait.

**Independent Test**: Run the same production build with the experiment on and off on a supporting
device. Compare the longest main-thread task, Total Blocking Time, `meter-started` and `meter-ready`.

**Acceptance Scenarios**:

1. **Given** a context with `KHR_parallel_shader_compile`, **When** the experiment is enabled and
   the scene is assembled, **Then** the renderer uses `compileAsync` and the first 3D frame does not
   block on each program's link.
2. **Given** the same context, **When** the compile wait exceeds its bound, **Then** the scene starts
   on the current path and the CSS fallback stays available.
3. **Given** the experiment is off, **When** the page loads, **Then** the current first-render path
   runs with no added wait.

---

### User Story 2 — Unsupported devices keep today's behaviour (Priority: P1)

A browser without the extension, or a context that cannot use it, runs the current scene exactly as
it does today. The experiment adds no error, no failed render and no new fallback.

**Why this priority**: Most devices may not support the extension, and the change must fail open.

**Independent Test**: Disable the extension in a controlled browser or use a renderer without it;
confirm the scene starts and renders as before.

**Acceptance Scenarios**:

1. **Given** no `KHR_parallel_shader_compile`, **When** the scene is assembled, **Then** the
   current path runs and no `compileAsync` wait is added.
2. **Given** `compileAsync` rejects or the context is lost while waiting, **When** the scene starts,
   **Then** the current path or the CSS fallback takes over without an unhandled rejection.

---

### User Story 3 — Shader failures stay visible (Priority: P1)

A real compile or link failure still produces the driver's message and still reaches Three.js's
error path. The experiment does not disable `debug.checkShaderErrors`, hide a failure or replace the
real log with a generic message.

**Why this priority**: A performance experiment must not weaken diagnostics.

**Independent Test**: Drive the experiment with a deliberately broken shader and confirm the real
driver log and the error path.

**Acceptance Scenarios**:

1. **Given** a shader that fails to compile, **When** the experiment is enabled, **Then** the real
   information log is read and returned.
2. **Given** a program that fails to link, **When** the experiment is enabled, **Then** the real log
   is returned and `debug.onShaderError` still runs.

---

### User Story 4 — The scene is unchanged (Priority: P1)

With the experiment off, and with it on for a successful compile, the visitor receives the same
visuals, materials, lighting, particles, animation, audio, layout and interaction.

**Independent Test**: Compare arrival screenshots and the rendered scene with the experiment on and
off at the same readiness point; review the diff for renderer and scene changes.

**Acceptance Scenarios**:

1. **Given** the experiment is off, **When** the diff is reviewed, **Then** no shader source,
   material, light, texture, renderer option, quality tier or animation timing changed.
2. **Given** the experiment is on for a successful compile, **When** screenshots are compared,
   **Then** layout and composition match the baseline.

### Edge Cases

- The extension exists but a program never reports complete: the bound starts the current path.
- A context is lost or the scene is disposed while `compileAsync` is pending: the wait is cancelled,
  no frame is drawn into the lost context, and resources are released.
- `compileAsync` includes only materials present at compile time: the scene is static before start;
  any material added later uses the normal first-use path.
- Reduced motion: the scene paints one static frame; the same ready gate applies.
- The tab is hidden during compilation: the wait continues or the bound expires without a stale
  frame or a multi-second delta.
- The experiment flag is present in production by mistake: it is dev-only and must be removed before
  any production adoption.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The stage MUST detect `KHR_parallel_shader_compile` on the WebGL 2 context and
  expose that result to the scene without creating a second renderer or capability layer.
- **FR-002**: The experiment MUST be off by default and opt-in through a development-only switch.
  It MUST NOT change production behaviour before owner approval.
- **FR-003**: On a supporting context with the experiment enabled, the scene MUST use the existing
  renderer's `compileAsync` before the first 3D frame, or defer that frame until the programs are
  ready.
- **FR-004**: The wait MUST have a fixed bound. On timeout, rejection, missing extension or context
  loss, the scene MUST fall back to the current first-render path.
- **FR-005**: The experiment MUST keep `debug.checkShaderErrors` enabled and MUST still read and
  return the real information log for a failed compile or link.
- **FR-006**: The experiment MUST NOT add a worker, `OffscreenCanvas`, second renderer, dependency,
  asset, shader-source change or protected-file change.
- **FR-007**: With the experiment off, the complete scene, arrival timing, Start gate, audio and
  fallback behaviour MUST be unchanged.
- **FR-008**: The Start gate MUST stay reachable and the CSS fallback MUST remain available for the
  whole wait.
- **FR-009**: Disposal MUST cancel a pending wait and release the renderer, scene and listeners.
- **FR-010**: The experiment switch MUST be removed before any production adoption. Adoption is a
  separate decision with its own PR.

### Key Entities

- **Parallel compile support**: whether the context exposes `KHR_parallel_shader_compile`.
- **Compile wait**: the time between scene assembly and the first frame that can render without
  blocking on program link.
- **Bound**: the maximum time the experiment waits before it starts the current path.
- **Ready mark**: `meter-ready`, emitted after two animation frames following the first produced
  frame.

## Success Criteria *(mandatory)*

- **SC-001**: Extension support is recorded for both required targets in the matrix in
  [evidence.md](./evidence.md): desktop Chrome on hardware, and one real Android Chrome or iOS
  Safari browser on a phone or tablet. A target is eligible only when its WebGL 2 context reports
  the extension. A target with no WebGL 2 context is inconclusive: retry it or replace it with
  another sample of the same class. If both required targets have conclusive results and neither is
  eligible, the experiment is closed as not applicable.
- **SC-002**: On a supporting device, the median longest main-thread task and Total Blocking Time
  are lower than the baseline in at least three runs per variant with the same machine, flags and
  profiles.
- **SC-003**: `meter-ready` is no later than the baseline median plus 100 ms, and the Start gate
  stays reachable. A later ready mark is reported as a trade-off and is not adopted without owner
  approval.
- **SC-004**: A deliberately broken shader still returns its real driver log through the
  experiment, and the normal error path still runs.
- **SC-005**: Arrival screenshots match the baseline at desktop, mobile and tablet sizes, with no
  new console error, audio change or fallback change.
- **SC-006**: Any production build used for the experiment stays strictly below 495 MiB.
- **SC-007**: With the experiment off, or on a context without the extension, no measurable
  regression is observed against the current build.

## Assumptions

- The required and supplemental targets are defined once in [evidence.md](./evidence.md); a
  supplemental sample never satisfies or closes the gate.
- A passing hardware probe is technical eligibility. Owner direction is still required before the
  experiment starts.
- The scene's materials are all present before `surface.start()`; the experiment can compile the
  complete scene once.
- The existing CSS meter is a complete, usable arrival while the 3D scene waits.
- Owner approval is required before any production adoption, even if the experiment passes.
- A hardware device or a browser with the extension is required; SwiftShader cannot answer the
  main question.

## Out of Scope

- Workers, `OffscreenCanvas`, a second renderer or a parallel scene builder.
- Reducing the program count, changing shader sources or changing scene detail.
- Splitting the synchronous `createLuckyMeterScene` build.
- Per-frame render cost, texture delivery (KTX2) or startup JavaScript.
- Any production deployment or merge in this planning task.
