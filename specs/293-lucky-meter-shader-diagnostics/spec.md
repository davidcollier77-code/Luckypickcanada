# Feature Specification: Lucky Meter shader diagnostic cost

**Feature Branch**: `freebuff/f4f5636895d5c8c7c419aa32`

**Created**: 2026-12-13

**Status**: Reverted — acceptance criteria not met on all profiles; PR #2164 closed unmerged

**Input**: Owner direction: reduce the main-thread blocking caused by synchronous shader
information-log retrieval on the Lucky Meter, without changing shader compilation, error detection,
rendering behaviour or visual quality. Keep the full diagnostic behaviour in development. Measure
desktop, mobile and tablet before and after, and check that a shader failure still produces a useful
message.

## Context

The investigation that preceded this feature measured the Three.js scene build on a production
build under a CPU-limited software renderer. The first measurements recorded time inside the
driver's information-log calls:

- `getShaderInfoLog` took 6,442 ms across 60 calls (one per vertex shader and one per fragment
  shader, maximum 1,256 ms per call).
- `getProgramInfoLog` took 1,137 ms across 30 calls.
- `getProgramParameter` took 478 ms across 30 calls.

The logs were read on success and were empty. Those durations are time inside each log call, and
the call blocks until the driver has a result. They do not show that compiling is cheap, or that the
whole duration can be removed. A later paired probe that timed both paths found that the replacement
status query takes the same wait: the desktop median diagnostic total moved from 523 ms to 511 ms,
and the mobile total from 7,021 ms to 7,067 ms. The earlier 3.13 s → 1.20 s A/B changed more than
the log reads and is not a clean measure of this change.

Three.js reads the logs before it checks the link status, so the successful path pays for a driver
call that has nothing to return. The change removes the empty string retrieval, but it does not
remove the driver wait: the status query that replaces it blocks for about the same time. The
measured net saving is within run noise.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The arrival keeps more of the main thread (Priority: P1)

A visitor opens `/lucky-meter`. While the scene compiles its shaders, the browser does not retrieve
shader and program logs that are empty. The same scene, shaders, materials, lighting and animation
start.

**Why this priority**: This is the only change in this task. The expected blocking reduction was
not confirmed by the later paired measurement.

**Independent Test**: Run the same production Lighthouse profile on desktop, mobile and tablet
against a build without the change, then against a build with it. Compare Total Blocking Time and
the scene marks.

**Acceptance Scenarios**:

1. **Given** a successful shader compile in a production build, **When** Three.js asks for the
   shader information log, **Then** no driver log read occurs and an empty string is returned.
2. **Given** a successful program link in a production build, **When** Three.js asks for the
   program information log, **Then** no driver log read occurs and an empty string is returned.
3. **Given** the same page in a development build, **When** compilation and linking succeed,
   **Then** the logs are still read exactly as before.

---

### User Story 2 — A real shader failure is still reported (Priority: P1)

If a shader fails to compile or a program fails to link, the visitor's browser still receives the
real driver log and Three.js reports the failure as it does today. The error is not hidden, reduced
or replaced by a generic message.

**Why this priority**: A performance change must not weaken error detection.

**Independent Test**: Drive the installed diagnostic gate with a failed compile and a failed link,
and confirm the original driver log is returned and the status check still fails.

**Acceptance Scenarios**:

1. **Given** a shader whose `COMPILE_STATUS` is false, **When** Three.js asks for its information
   log, **Then** the driver's real log is read and returned.
2. **Given** a program whose `LINK_STATUS` is false, **When** Three.js asks for its information log,
   **Then** the driver's real log is read and returned, and Three.js's error path still runs.
3. **Given** the renderer's `debug.onShaderError` hook, **When** a link fails, **Then** the hook is
   still called with the same arguments as before.

---

### User Story 3 — Every experience uses the shared stage (Priority: P2)

The change is installed once, where the shared Three.js stage creates its renderer. No experience
needs its own copy and no new renderer, preloader or frame loop is added.

**Independent Test**: Read the stage creation path and confirm one production-only installation
point, with an automatic fallback when the browser does not allow it.

**Acceptance Scenarios**:

1. **Given** the shared stage, **When** a renderer is created in production, **Then** the gate is
   installed on that renderer's context before the first frame.
2. **Given** a browser that does not allow the context methods to be replaced, **When** the stage
   is created, **Then** creation still succeeds and Three.js's normal diagnostics remain in place.

---

### User Story 4 — The scene is unchanged (Priority: P1)

The visitor receives exactly the same 3D visuals, timing, materials, lighting, reflections,
particles, animation, audio and interaction as before.

**Independent Test**: Compare arrival screenshots at the same viewport and readiness point, and
review the diff for any renderer, scene or asset change.

**Acceptance Scenarios**:

1. **Given** the completed change, **When** the diff is reviewed, **Then** no shader source,
   material, light, texture, renderer option, quality tier or animation timing changed.
2. **Given** the arrival on desktop, mobile and tablet, **When** screenshots are compared with the
   baseline build, **Then** the images match.

### Edge Cases

- A context that has already lost its device: the gate is a wrapper around existing calls and adds
  no new GL work beyond a status query that the compile or link already needs.
- A driver that returns an unexpected value from a status query: only a strict `true` suppresses the
  log; every other value keeps the real log.
- A stub or test context without the information-log methods: installation is skipped, not thrown.
- A restored context: the wrapper stays on the same context object; Three.js recompiles its
  programs through the same gated calls.
- A successful compile with a warning in the log: production no longer prints that warning. The
  warning is not a failure, and the task explicitly limits log reads to failures.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: In a production build, the shared stage MUST NOT read a shader information log when
  `COMPILE_STATUS` is true.
- **FR-002**: In a production build, the shared stage MUST NOT read a program information log when
  `LINK_STATUS` is true.
- **FR-003**: In a production build, a false compile or link status MUST still read and return the
  real driver information log.
- **FR-004**: A development build MUST keep the current unconditional log reads.
- **FR-005**: Three.js's own `debug.checkShaderErrors` path, including `debug.onShaderError`, MUST
  stay enabled; the change MUST NOT disable error detection.
- **FR-006**: Shader sources, materials, lighting, geometry, textures, renderer options, quality
  tiers, animation timing and audio MUST NOT change.
- **FR-007**: The gate MUST be installed at the single shared stage creation point and MUST fail
  open (skip installation) when the context cannot be wrapped.
- **FR-008**: No new dependency, renderer, preloader, frame loop, configuration or protected file
  may change.

### Key Entities

- **Shader information log**: the driver's compile message for one shader; empty on success.
- **Program information log**: the driver's link message for one program; empty on success.
- **Diagnostic gate**: the production-only wrapper that reads the status first and the log only on
  failure.

## Success Criteria *(mandatory)*

- **SC-001**: Desktop, mobile and tablet Total Blocking Time is lower than the baseline build's
  median in repeated local production Lighthouse runs, with the same machine, flags and profiles.
- **SC-002**: The scene reaches its existing ready marks no later than the baseline median, and the
  arrival still completes at the Start gate.
- **SC-003**: A focused test shows that a failed compile and a failed link return the real
  information log, and that a successful compile and link do not call the driver log method.
- **SC-004**: A focused test shows that development mode still reads the logs on success.
- **SC-005**: Arrival screenshots on desktop, mobile and tablet match the baseline build.
- **SC-006**: The production build stays strictly below 495 MiB.
- **SC-007**: No console error, fallback change, visual change, timing change or audio change is
  observed.

## Acceptance Outcomes (2026-12-13)

**Decision (2026-12-13):** the gate was reverted and PR #2164 was closed unmerged. The paired probe
found no net saving, and the tablet Lighthouse TBT median rose by 69 ms. The gate and its tests are
no longer in the tree; this specification and its evidence are retained as the record. The next
experiment, parallel shader compilation, is planned separately as Spec 294.

The measured outcome, after the paired probes and the executable development test, is:

| Criterion | Status | Evidence |
| --- | --- | --- |
| SC-001 | **FAILED** | Desktop median TBT fell 8,718 → 6,528 ms and mobile 21,544 → 21,203 ms, but tablet rose 23,022 → 23,091 ms. The criterion requires all three. |
| SC-002 | **NOT VERIFIED** | The mobile runs never emitted `meter-ready` (the scene-ready mark). In 0/3 baseline and 0/3 gate runs the 3 s ready watchdog fired first; the Start gate stayed visible. `meter-started` is not the readiness marker; its position relative to the first frame depends on reduced motion. |
| SC-003 | **PASSED** | Helper tests and the production stage test cover failed compile, failed link and successful skip; the broken-shader probe returned the real driver log. |
| SC-004 | **PASSED** | `__tests__/graphics-stage-diagnostics-mode.test.js` runs the real stage creation path in development and reads both successful logs. |
| SC-005 | **PASSED, with limitation** | Layout and composition match at three viewports. Comparison is not pixel-exact because the 3D scene animates and places dust randomly. |
| SC-006 | **PASSED** | Production output is 431,408,735 B = 411.42 MiB, below 495 MiB. |
| SC-007 | **NOT VERIFIED** | No console, visual, fallback or audio change was observed. A timing change was observed (mobile `meter-started` +299.5 ms in the Lighthouse median), so unchanged timing is not established. |
| Decision | **REVERTED** | No net saving in the paired probe; tablet TBT median rose 69 ms. PR #2164 closed unmerged; evidence retained. |

## Out of Scope

- Converting textures to KTX2 or Basis, or changing any asset.
- Changing scene construction, shader sources, materials, lighting, reflections, particles,
  animation, audio, layout or copy.
- Changing `renderer.debug.checkShaderErrors`, disabling diagnostics or suppressing failure logs.
- Adding a renderer, preloader, worker, dependency, configuration change or protected-file change.
- Any second performance change; this task delivers one isolated optimization.
