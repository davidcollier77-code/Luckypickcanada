# Active Context — Capability-based render quality (Spec 299)

**Updated:** 2026-12-14

**Base:** main at 1c12733. Task branch `spec-299-capability-based-render-quality`.

**Spec Kit feature:** `specs/299-capability-based-render-quality/`

## Current task

Deliver the complete premium Lucky Meter on phones, tablets and desktops without lowering the
visual tier because of a device class. The Samsung Galaxy A17 is one compatibility target, not the
quality policy. Use the existing readiness hub and preload sequence; do not reduce the instrument to
fit a classification.

## Cause found

Spec 278 already made the meter measure its own canvas, so the A17 instrument resolves `high` at 3×.
Two problems remained in the same class:

1. The surface path used the 2.2 MP native-density fit as a requirement for `high`. A capable
   tablet or desktop with a larger canvas received the whole `balanced` profile, losing two of four
   lights, shadows, the coated well and shader detail, for a buffer-size reason. Measured with eight
   threads: 544 × 716 at 3× → `balanced` at 1.6×; 700 × 800 at 2× → `balanced` at 1.6×.
2. `LuckyMeterArrivalLeaves` resolved from the page viewport with no measured surface. On the A17
   profile the 4 GB memory hint and the coarse-pointer 3× gate selected `balanced`, so the leaf pile
   was painted at 1.6× beside a 3× instrument during the first visible frame.

No code branches on a device model, vendor or user-agent string, and the 4 GB memory report is not
consulted on the surface path.

## Policy

- Capability selects the detail tier: the unchanged constrained floor first, then `high` for
  unknown or ≥6 hardware threads, otherwise `balanced` (4–5 threads).
- The measured canvas selects density: the highest `PIXEL_RATIO_STEPS` step that fits the 2.2 MP
  budget, capped by the device ratio and 3×. A `balanced` result keeps its 1.6× cap.
- Density steps down before any detail. Only the constrained floor (Save-Data, ≤2 GB, ≤2 cores)
  removes visual detail.
- The viewport path, including the 3 MP backing-store gate, the coarse-pointer gate and the
  `deviceMemory ≥ 6` rule, is unchanged for callers that do not measure a canvas.

## Implemented

- `app/lib/graphics-capabilities.js`: the surface path selects the high profile from
  `plentifulCores` alone and then sets `maxPixelRatio` to the fitted ladder step; the native-budget
  requirement is removed from the tier gate. Comments and JSDoc state the split.
- `components/LuckyMeterArrivalLeaves.jsx`: measures `canvas.clientWidth` / `clientHeight` and passes
  them as `renderSurface`; a zero size keeps `getRenderQuality()` unchanged.
- `__tests__/graphics-capabilities.test.js`: a policy matrix (phone, leaf layer, tablet at 3× and
  2×, desktop, large desktop, unknown hints, four threads), the updated large-surface and
  diagnostics expectations, and a source guard for both measured surfaces.
- `docs/graphics-rendering-architecture.md`, `app/lib/graphics/README.md`, Memory Bank.

## Preserved

The Three.js instrument (gold housing, glass chambers, reflections, lighting, banner, spout, crystal
bowl, colour display, number plaque, leaves, particles, cinematic effects), all four seasonal
palettes and their twelve colours each, number selection and tier logic, animations, audio,
persistence, accessibility, the CSS fallback, the readiness hub, the storyboard and the existing
preload architecture. No renderer, preloader, animation clock, dependency or asset was added.
PR #2169 and its declarations were not modified.

## Verification

- Focused Vitest: `graphics-capabilities`, `lucky-meter-arrival-canvas`, `lucky-meter-arrival-leaves`
  — 72/72 passed. Full Vitest: 158 files, 1,921/1,921 passed.
- `pnpm exec tsc --noEmit` exit 0; `./freebuff-verify.sh --pre-submit` passed.
- Production build 414.69 MiB (< 495 MiB).
- Production browser path, retries 0: A17 phone meter 3.000× and leaf layer 2.500×; tablet meter
  2.000× and leaves 1.600×; desktop meter 2.000× and leaves 1.250×; no fallback and no overflow.
  The committed A17 visual spec passed in 50.5 s.
- Exact commands and results are in `specs/299-capability-based-render-quality/evidence.md`.

## Limitations

- No physical SM-A176W, Samsung Internet, thermal, frame-time or audible review is available.
  Browser emulation proves selection, density, layout and fallback behaviour, not device
  performance.
- The runtime resolution governor and the MSAA change remain deferred until physical measurements
  exist; this policy changes selection and density only.
- The 2.2 MP budget is one bounded-canvas ceiling, not a device class. A larger capable canvas keeps
  its full profile at a lower fitted density.
