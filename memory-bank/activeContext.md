# Active Context — Complete live Lucky Meter (Spec 300)

**Updated:** 2026-12-14

**Base:** main at `1c12733`. Task branch `fix/lucky-meter-live-instrument`.

**Spec Kit feature:** `specs/300-lucky-meter-live-instrument/`

## Current task

Restore the complete, correctly functioning premium 3D Lucky Meter on mobile,
tablet and desktop. One instrument, one reveal; only responsive scale and
drawing-buffer density may change. The five-second `stageFallbackLocked` timer
in `components/DailyResonance.tsx` must not replace a slow but working scene, and
the fix must not be a longer timeout.

PRs #2169 (Spec 298) and #2170 (Spec 299) are closed and were not carried into
this branch; their reviewer findings informed the diagnosis only.

## Root causes

1. `DailyResonance` armed a 5 s timer at mount and passed `forceFallback` to
   `LuckyMeterStage`, which skipped scene creation or disposed a scene that was
   already initializing.
2. `meter-scene.js` armed a 3 s first-frame watchdog after the surface started;
   a slow first render (programme compile, software rendering) stopped the
   surface permanently.
3. `resolveRenderQuality({ renderSurface })` required six threads and a native
   canvas ≤ 2.2 MP for `high`, and kept the constrained floor. That removed
   lights, shadows, the coated well and geometry by device or memory hint.

## Implemented

- Both elapsed-time paths are removed. `onReady` requires a produced frame and
  its presentation (two animation frames). Context loss clears readiness and
  reports the failure; a restore re-announces only after a new presented frame.
- The complete CSS composition remains the fallback for no WebGL, a rejected
  scene, a frame error and context loss. The retirement poll follows the canvas's
  real opacity and has no elapsed bound.
- The surface path returns the full `high` profile at every capability; the
  measured canvas selects only `maxPixelRatio` from the 2.2 MP ladder.
- Focused tests and the graphics contract documents record the new contract.

## Measured (production build, SwiftShader, 2026-12-14)

| Size | Renderer | Canvas CSS | Buffer | Ratio |
| --- | --- | --- | --- | --- |
| 390 × 844 DPR 3 | three | 359 × 472 | 1077 × 1416 | 3.0× |
| 820 × 1180 DPR 2 | three | 480 × 632 | 960 × 1264 | 2.0× |
| 1440 × 900 DPR 2 | three | 480 × 632 | 960 × 1264 | 2.0× |

- First ready time: 13,051 ms at 390 × 844 DPR 3 and 9,663 ms at DPR 1 — both
  would have been forced to the CSS meter by the removed limits.
- Finished reading: the colour plaque names the stored colour (Pine Green) with
  its chip, the number plaque shows the stored number (44), both inside the
  instrument, no overflow at any size.
- Live reveal: the wheel stops at 225 − 11 × 30 = 255° and holds; percentage,
  colour id/name, chip and Lucky Number all match the stored reading (19,
  Silver Frost `#AAB7C4`, 50).
- Hue sweep: Evergreen, Ruby Red and Sapphire tint the vessel liquid, rim and
  spout glow to their own hue.

## Verification

- `pnpm exec tsc --noEmit` passes.
- Focused Vitest: 4 files, 114 tests pass.
- Production build completes; the size is reported in the PR.

## Limitations

- Software rendering only; no physical phone, GPU thermals or audible review.
- The pour stream's mid-reveal frame was not captured on the stalled host; its
  scene path is unchanged and unit-covered.
- CI remains authoritative for the full visual suite, the OpenNext build and the
  495 MiB limit.
