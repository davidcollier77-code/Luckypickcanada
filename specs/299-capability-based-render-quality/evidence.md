# Spec 299 evidence

Recorded 2026-12-14 on `spec-299-capability-based-render-quality`, based on `main` at
`1c12733`. Local runtime: Node 24.22.1 (the repository pins 26.x), pnpm 10.30.3 through corepack,
dependencies from the frozen lockfile. No lockfile change.

## Cause, measured before the repair

The resolver was executed directly with eight hardware threads for each surface. The A17 meter
canvas was already correct after Spec 278; the other three cases lost the whole visual profile for a
buffer-size reason.

| Surface | Native pixels | Before | After |
| --- | --- | --- | --- |
| 331 × 436 at 3× (A17 instrument) | 1.30 MP | `high`, 3× | `high`, 3× |
| 360 × 780 at 3× (A17 leaf layer) | 2.53 MP | `balanced`, 1.6× (viewport path) | `high`, 2.5× |
| 544 × 716 at 3× (tablet) | 3.51 MP | `balanced`, 1.6× | `high`, 2× |
| 700 × 800 at 2× (desktop) | 2.24 MP | `balanced`, 1.6× | `high`, 1.6× |
| 331 × 436 at 3×, four threads | 1.30 MP | `balanced`, 1.6× | `balanced`, 1.6× |

The correction is the detail/density split: capability selects the profile (constrained floor first;
unknown or ≥6 threads → `high`; 4–5 → `balanced`), and the measured canvas selects the highest ladder
step that fits the 2.2 MP budget. Density steps down; lighting, materials and effects do not.

## Local checks

| Command | Result |
| --- | --- |
| `pnpm exec vitest run __tests__/graphics-capabilities.test.js __tests__/lucky-meter-arrival-canvas.test.jsx __tests__/lucky-meter-arrival-leaves.test.js` | 3 files, 72 tests passed |
| `pnpm exec vitest run` (full suite) | 158 files, 1,921 tests passed |
| `pnpm exec tsc --noEmit` | exit 0 |
| `./freebuff-verify.sh --pre-submit` | passed (whitespace, Spec Kit gate, Python QA checkers) |
| `pnpm build` (clean `.next`) | exit 0 |
| `.next` + `public` | 434,830,035 B = **414.69 MiB** (< 495 MiB) |

The full suite was also run with a temporary, uncommitted probe spec present; its 10 scheduling
failures were caused only by the extra discovered file. After the probe was deleted, the full suite
passed 1,921/1,921. The probe is not part of this change.

The pre-submission checker reported one pre-existing advisory outside this change:
`__tests__/hero.test.js:1` contains a focused test. The file is untouched on `main` and in this
branch; it is recorded for the owner, not changed here.

## Production browser measurement

The production build served by `next start`. One temporary Playwright probe owned each context,
asserted the renderer was `three` with no fallback, waited for the first sized leaf draw, then
measured the drawing buffers after Start. Retries were disabled (`--retries=0`), one worker.

| Context | DPR | Meter CSS → backing | Ratio | Leaves CSS → backing | Ratio | Overflow |
| --- | --- | --- | --- | --- | --- | --- |
| A17 phone 360 × 780, 4 GB, 8 cores, coarse | 3 | 330 × 434 → 990 × 1302 | 3.000 | 360 × 780 → 900 × 1950 | 2.500 | 0 |
| Tablet 768 × 1024, 4 GB, 8 cores | 2 | 480 × 632 → 960 × 1264 | 2.000 | 768 × 1024 → 1229 × 1638 | 1.600 | 0 |
| Desktop 1440 × 900, 8 GB, 8 cores | 2 | 512 × 674 → 1024 × 1348 | 2.000 | 1440 × 900 → 1800 × 1125 | 1.250 | 0 |

Every ratio equals the highest ladder step that fits 2.2 MP for that CSS size, on the real production
path. The A17 leaf layer's 2.5× is the repaired behaviour (the viewport path produced 1.6×); the A17
instrument remains 3×.

The committed A17 visual check was run separately against the same build:
`pnpm exec playwright test tests/visual/lucky-meter-a17-render-quality.spec.ts --project=desktop
--retries=0 --workers=1` → **1 passed (50.5 s)**.

One first A17 probe attempt failed before this record because it measured the leaf canvas one paint
before the sizing effect ran; the retry polls for a non-zero backing store and passed. The product
code was not changed for that probe timing.

## What the browser evidence does and does not prove

It proves renderer selection, detail-tier selection through the unit matrix, drawing-buffer density,
the leaf-layer repair, settled CSS size, fallback absence and layout on the three emulated contexts.

It does not prove physical-device performance. No SM-A176W, Samsung Internet, Mali-G68 frame time,
p95, long-frame ratio, thermals, first-composite timing or audible review exists. The headless host
renders WebGL in software (SwiftShader), so it cannot support a frame-rate or thermal claim. The
runtime resolution governor and the MSAA change remain deferred for that reason.

## Remaining justified reductions

- Save-Data, ≤2 GB of reported memory, ≤2 threads or the constrained graphics profile still select
  the constrained profile. These are explicit constraints, not a device class.
- Four or five hardware threads keep the balanced profile and its 1.6× density cap. Six or more, or
  an unknown thread count, earn the high profile.
- Density is reduced to fit one 2.2 MP canvas. This is the stable-rendering control; the same
  intended visual design remains at every fitted step.
- The viewport path for callers that do not measure a canvas is unchanged, including the 3 MP
  backing-store gate, the coarse-pointer DPR-3 gate and the `deviceMemory ≥ 6` rule.

## Collection assessment

The new Spec Kit directory contains four text artifacts and this evidence file. No images, binaries,
captures, generated logs or temporary files were added. The temporary Playwright probe and its
`test-results/` output were deleted; nothing from them is committed. Existing evidence collections
were not modified.

## Scope

PR #2169 (`spec-298-lucky-meter-instrument-arrival`) is neither rebased nor expanded. Its branch,
declarations and files are untouched. This work is a separate branch and PR because the approved
Spec 298 scope did not include the render-quality policy.
