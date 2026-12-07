# Spec 278 evidence

Recorded 2026-12-07 on `freebuff/e93ee229eb5b9c04b844e3b3`. Local runtime: Node 24.22.1 (the
repository pins 26.x), pnpm 10.30.3 through corepack, dependencies installed with
`pnpm install --frozen-lockfile`. No lockfile change.

## Resolver

| Command | Result |
| --- | --- |
| `pnpm exec vitest run __tests__/graphics-capabilities.test.js __tests__/playwright-smart-scheduling.test.js` | 2 files, 77 tests passed |
| `pnpm exec vitest run` | 138 files, 1,663 tests passed |
| `pnpm exec tsc --noEmit` | exit 0 |
| `./freebuff-verify.sh --pre-submit` | passed |
| `pnpm build` | exit 0 |
| `.next` + `public` | 424,872,529 bytes = **405.19 MiB** (< 495 MiB) |

The unit cases pin:

- the reviewed profile (4 GB reported, 8 cores, 360 × 780, DPR 3, coarse pointer, 331 × 436 surface)
  resolves high at 3×;
- the same profile without a surface still resolves balanced at 1.6×, so the viewport path and its
  legacy gates are unchanged;
- a 544 × 716 surface at 3× (3.51 MP) resolves balanced at 2×, not the native buffer;
- Save-Data, 2 GB, 2 cores and the constrained profile still resolve constrained on the surface
  path;
- an unmeasurable surface (0 × 0, null) returns to the viewport path, and
  `resolveSurfacePixelRatio` returns null for a zero dimension;
- the ladder bounds (331 × 436 at 1×, 2×, 3×; 1000 × 1000 stops at 1.25×);
- diagnostics report `canvas-surface` with value 3,505,536 for the large surface, and an empty
  limiter with value 1,298,844 for the reviewed canvas.

## Browser check

`pnpm exec playwright test tests/visual/lucky-meter-a17-render-quality.spec.ts --project=desktop`
against the production build: **1 passed (14.4 s)**.

The same context, measured independently on the same build:

```json
{
  "dpr": 3,
  "memory": 4,
  "cores": 8,
  "renderer": "three",
  "canvasCss": [330, 434],
  "canvasBacking": [990, 1305],
  "ratio": [3, 3.007],
  "megapixels": 1.292,
  "canvasTransform": "none",
  "stageTransform": "none",
  "overflow": 0
}
```

The old balanced cap was 1.6× (a 1.875× upscale), below the spec's 2.4× floor. The small y-axis
difference is sub-pixel CSS rounding (434 CSS px against a 1305 px buffer) and is inside the
assertion's 0.1 tolerance.

## Not verified

- No physical SM-A176W. Real memory/thread hints, the Mali-G68 WebGL2 backend, 90 Hz pacing,
  thermals and Samsung Internet are unmeasured; the governor and MSAA work depend on them.
- The browser host uses SwiftShader, so the check proves selection, density and layout, not frame
  time.
- Only Node 24.22.1 was available; the repository's `26.x` engine pin was not exercised locally.
