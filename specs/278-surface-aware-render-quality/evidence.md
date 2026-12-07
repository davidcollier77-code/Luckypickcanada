# Spec 278 evidence

Recorded 2026-12-07 on `freebuff/e93ee229eb5b9c04b844e3b3`. Local runtime: Node 24.22.1 (the
repository pins 26.x), pnpm 10.30.3 through corepack, dependencies installed with
`pnpm install --frozen-lockfile`. No lockfile change.

## Resolver

| Command | Result |
| --- | --- |
| `pnpm exec vitest run __tests__/graphics-capabilities.test.js __tests__/playwright-config-modes.test.js __tests__/playwright-smart-scheduling.test.js` | 3 files, 85 tests passed |
| `pnpm exec vitest run` | 138 files, 1,665 tests passed |
| `pnpm exec tsc --noEmit` | exit 0 |
| `./freebuff-verify.sh --pre-submit` | passed |
| `pnpm build` (clean `.next`) | exit 0 |
| `.next` + `public` | 424,905,416 bytes = **405.22 MiB** (< 495 MiB) |

The unit cases pin:

- the reviewed profile (4 GB reported, 8 cores, 360 × 780, DPR 3, coarse pointer, 331 × 436 surface)
  resolves high at 3×;
- the same profile without a surface still resolves balanced at 1.6×, so the viewport path and its
  legacy gates are unchanged;
- a four-thread DPR-3 phone on the surface path resolves balanced at 1.6×, keeping the profile's
  density safeguard;
- a 544 × 716 surface at 3× (3.51 MP) resolves balanced at 1.6×, not the native buffer;
- Save-Data, 2 GB, 2 cores and the constrained profile still resolve constrained on the surface
  path;
- an unmeasurable surface (0 × 0, null) returns to the viewport path, and
  `resolveSurfacePixelRatio` returns null for a zero dimension;
- the ladder bounds (331 × 436 at 1×, 2×, 3×; 1000 × 1000 stops at 1.25×);
- diagnostics report `canvas-surface` with native request 3,505,536 for the large surface, and an
  empty limiter with request 1,298,844 for the reviewed canvas;
- a four-thread device whose surface also exceeds the budget reports both `canvas-surface` and
  `capability`, while a capable device reports only the surface cause.

## Review finding and repair

HeyDeer's medium finding was valid: the first implementation applied the fitted ladder to every
surface, so a four-thread DPR-3 phone received `balanced` effects at 3× — about 3.5× the raster work
of the 1.6× cap — with the governor deferred. The repair keeps the high tier's fitted native density
(that tier's authored 2× cap is a viewport-era budget, and the 2.2 MP surface budget already bounds
the buffer) but clamps a scene that fails the high-tier gate to the balanced profile's existing 1.6×
cap. The reviewed A17 (8 threads) is unaffected.

Two follow-up low findings were also valid. Pullfrog noted that a surface which exceeds the budget
while the device has five or fewer cores named only `canvas-surface`; the report now also names
`capability` whenever known sub-six-core hardware applies. HeyDeer noted that the rationale said
nine times the balanced pixels when the real ratio is (3 / 1.6)² ≈ 3.5; the source comment and the
architecture document now say approximately 3.5×.

Amazon Q found no issues. Pullfrog's main verdict was APPROVED with the one low diagnostic finding.

## Browser check

`pnpm exec playwright test tests/visual/lucky-meter-a17-render-quality.spec.ts --project=desktop`
against the production build: **1 passed (14.3 s)**.

The same context, measured independently on the same build:

```json
{
  "renderer": "three",
  "canvasCss": [330, 434],
  "canvasBacking": [990, 1305],
  "ratio": [3, 3.007],
  "megapixels": 1.292,
  "overflow": 0
}
```

`devicePixelRatio` 3, `deviceMemory` 4 and `hardwareConcurrency` 8 were asserted before the result
was trusted. The old balanced cap was 1.6× (a 1.875× upscale), below the spec's 2.4× floor. The small
y-axis difference is sub-pixel CSS rounding (434 CSS px against a 1305 px buffer) and is inside the
assertion's 0.1 tolerance.

## Not verified

- No physical SM-A176W. Real memory/thread hints, the Mali-G68 WebGL2 backend, 90 Hz pacing,
  thermals and Samsung Internet are unmeasured; the governor and MSAA work depend on them.
- The browser host uses SwiftShader, so the check proves selection, density and layout, not frame
  time.
- Only Node 24.22.1 was available; the repository's `26.x` engine pin was not exercised locally.
