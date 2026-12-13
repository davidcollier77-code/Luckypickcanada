# Active Context — Lucky Meter shader diagnostics (Spec 293)

**Updated:** 2026-12-13

**Base:** main at `8119978` (Spec 292, PR #2163, merged).

**Task branch:** `freebuff/f4f5636895d5c8c7c419aa32`

**Spec Kit feature:** `specs/293-lucky-meter-shader-diagnostics`

**Pull request:** #2164, open and unmerged, head moves with the follow-up commit.

## Current state

The implementation is complete and the follow-up verification is complete. The PR is waiting for
owner review. No second performance change is included.

## Implemented

- `app/lib/graphics/stage.js` exports `gateSuccessfulShaderDiagnostics(context)`. It asks
  `COMPILE_STATUS` before `getShaderInfoLog` and `LINK_STATUS` before `getProgramInfoLog`; a strict
  `true` returns an empty log, every other value reads the real driver log.
- The gate is installed once after `new THREE.WebGLRenderer`, only when
  `process.env.NODE_ENV === 'production'`, and fails open when the context cannot be wrapped.
- `renderer.debug.checkShaderErrors` is unchanged, so Three.js still checks link and compile
  status, builds diagnostics, logs errors and calls `debug.onShaderError`.
- `__tests__/graphics-three-toolkit.test.js` has four helper tests and a source guard, five
  focused tests in total.
- `__tests__/graphics-stage-diagnostics-mode.test.js` runs the real stage creation path in
  development and production. Development reads both successful logs; production does not; a
  production compile failure still reads the real log.

## Corrected measurement

- A same-build paired probe timed both paths with a fresh browser profile per run.
- Desktop, 1440 × 900, reduced motion, three runs per variant: median diagnostic total 523 ms before
  and 511 ms after — about 12 ms lower, within noise. Program-log calls totalled 451–565 ms before;
  the replacement link-status calls totalled 458–539 ms after. The driver wait moved, it was not
  removed.
- Mobile, 390 × 844, DPR 3, 4× CPU, normal motion: median 7,021 ms before and 7,067 ms after — no
  saving.
- The earlier 0.45–0.56 s figure is time spent inside the original log calls, not net time saved.
  The earlier 3.13 s → 1.20 s A/B changed more than the logs and is not a clean measure.
- Desktop scene window (`meter-started` − `meter-surface`): 671 ms before, 703 ms after. No
  readiness gain.

## SC-002 outcome

- The required marker is `meter-ready`, emitted after two animation frames following the first
  produced frame. `meter-started` follows `surface.start()`; in normal motion the draw is queued,
  while reduced motion draws synchronously, so its position relative to the first frame depends on
  motion mode. It is not the readiness marker.
- Lighthouse mobile and the dedicated probe never recorded `meter-ready`. In 0/3 baseline and 0/3
  gate mobile probe runs, the 3 s `READY_WATCHDOG_MS` fired first and the CSS fallback took over.
- The Start gate stayed visible in every run where visibility was captured.
- No baseline-versus-final readiness comparison exists. SC-002 is not verified.

## Acceptance status

| Criterion | Status |
| --- | --- |
| SC-001 | FAILED — desktop and mobile TBT medians fell, tablet rose 23,022 → 23,091 ms |
| SC-002 | NOT VERIFIED — `meter-ready` never fired in 0/6 mobile probe runs |
| SC-003 | PASSED — failures return the real log; success skips the native log |
| SC-004 | PASSED — executable development stage test reads both logs |
| SC-005 | PASSED, with limitation — layout matches; pixel comparison is not exact |
| SC-006 | PASSED — 411.42 MiB |
| SC-007 | NOT VERIFIED — mobile `meter-started` moved 299.5 ms later; no visual/console/audio change |

## Other verified facts

- Production browser probe: 0 native shader-log calls and 0 program-log calls; 48 shader-status and
  96 program-status calls still run.
- A deliberately broken shader still returned
  `ERROR: 0:1: 'missingSymbol' : undeclared identifier`.
- Focused Vitest 27/27, `tsc --noEmit` pass. The clean build is 431,408,735 B = 411.42 MiB. The
  final change rewrites one source comment only; CI validates the size on the final head.
- Arrival Playwright 2/2 passed. Before/after screenshots at three viewports match in layout and
  composition; pixel differences stay inside the animated 3D canvas.

## Next opportunities (ranked, not implemented)

1. Make shader compilation non-blocking across startup and the first render (about 7 s of mobile
   diagnostic calls; the capture does not separate the two phases).
2. Split the synchronous `createLuckyMeterScene` build (4.4 s desktop task; 10 s mobile task).
3. Reduce per-frame software-render cost after ready (second 10 s mobile task; TBT near 21 s).
4. Trim remaining startup JavaScript (lower value; most cost is the scene above).
5. Texture delivery (KTX2) — already rejected; do not revisit without new evidence.

`createLuckyMeterScene` remains the highest-value area. Start with the compile/link wait inside it.

## Limits

- Software renderer (SwiftShader), no hardware GPU, no physical phone or tablet.
- Lighthouse variance is larger than the measured net difference; the desktop TBT fall is not
  attributed to this change.
- PageSpeed Insights remained unavailable (HTTP 429 quota).

## Scope

- One production file, two test files and this feature directory. No shader, scene, material, light,
  texture, renderer option, quality tier, animation, audio, layout, copy, dependency, configuration
  or protected file changed.
