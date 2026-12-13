# Active Context — Lucky Meter shader diagnostics (Spec 293)

**Updated:** 2026-12-13

**Base:** main at `8119978` (Spec 292, PR #2163, merged).

**Task branch:** `freebuff/f4f5636895d5c8c7c419aa32`

**Spec Kit feature:** `specs/293-lucky-meter-shader-diagnostics`

## Current task

Remove the main-thread cost of successful shader and program information-log reads on the Lucky
Meter without changing shader compilation, error detection, rendering or visual quality.

## Implemented

- `app/lib/graphics/stage.js` exports `gateSuccessfulShaderDiagnostics(context)`. It asks
  `COMPILE_STATUS` before `getShaderInfoLog` and `LINK_STATUS` before `getProgramInfoLog`; a strict
  `true` returns an empty log, every other value reads the real driver log.
- The gate is installed once after `new THREE.WebGLRenderer`, only when
  `process.env.NODE_ENV === 'production'`, and fails open when the context cannot be wrapped.
- `renderer.debug.checkShaderErrors` is unchanged, so Three.js still checks link and compile
  status, builds diagnostics, logs errors and calls `debug.onShaderError`.
- `__tests__/graphics-three-toolkit.test.js` adds five focused tests and a source guard.

## Verified

- Production browser probe: 0 native shader-log calls and 0 program-log calls; 48 shader-status and
  96 program-status calls still run.
- A deliberately broken shader still returned
  `ERROR: 0:1: 'missingSymbol' : undeclared identifier`; a successful shader returned an empty log.
- Lighthouse, two runs per profile, unchanged baseline build versus final build:
  desktop TBT 8,900/8,537 → 5,614/7,442 ms; mobile 21,928/21,160 → 21,135/21,271 ms; tablet
  22,724/23,321 → 23,236/22,947 ms. Scores 0.61–0.63 in both builds.
- Isolated cold desktop A/B: pre-change log reads cost 0.44–0.56 s; the gate removes them and the
  scene was ready 0.42–0.50 s earlier in the paired runs.
- Focused Vitest 24/24, `tsc --noEmit` pass, clean build 431,408,735 B = 411.42 MiB.
- Arrival Playwright 2/2 passed. Before/after screenshots at three viewports match in layout and
  composition; pixel differences stay inside the animated 3D canvas.

## Limits

- Software renderer (SwiftShader), no hardware GPU, no physical phone or tablet.
- Lighthouse mobile/tablet TBT stays flat because their long tasks are dominated by other work;
  no mobile or tablet TBT improvement is claimed.
- The earlier 6.4 s shader-log figure was a cold, loaded first compile and did not reproduce today;
  the measured cold desktop cost is about 0.5 s. The saving is device-, driver- and cache-dependent.
- PageSpeed Insights remained unavailable (HTTP 429 quota).

## Scope

- One source file, one test file and this feature directory. No shader, scene, material, light,
  texture, renderer option, quality tier, animation, audio, layout, copy, dependency, configuration
  or protected file changed.

## Related work

- PR #2163 (Spec 292) merged as main `8119978`.
