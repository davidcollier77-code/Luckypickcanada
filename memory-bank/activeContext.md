# Active Context — The meter is judged by its own canvas (Spec 278)

**Updated:** 2026-12-07
**Base:** `main` at `d477100`, the squash merge of PR #2133 (Spec 277).
**Task branch:** `freebuff/e93ee229eb5b9c04b844e3b3`
**Spec Kit feature:** `specs/278-surface-aware-render-quality`
**PR:** opened after this record as one regular, non-draft PR against `main`; see GitHub for the
number and current head.

## Current task

The owner reported that the Lucky Meter graphics do not look crisp or rich on the Samsung Galaxy
A17 5G (SM-A176W) and approved Phase 1: fix the quality-tier eligibility using the meter canvas's
own backing store, allow native-resolution rendering on that phone, and add an A17-emulated
Playwright check so CI stops missing the regression. The runtime resolution governor and the MSAA
change remain deferred until on-device measurements exist.

The investigation found the meter already renders through Three.js; the CSS meter is the first
paint and the fallback when WebGL is missing or lost, and the tier never selects it. The phone
received the balanced tier because `resolveRenderQuality` read the page viewport and two
unsatisfiable hints: `deviceMemory >= 6` (the API reports powers of two, so 4 GB and 6 GB both
report 4) and a coarse-pointer DPR-3 veto. On a 331 × 436 CSS canvas that meant a 530 × 698 buffer
upscaled 1.875×, two lights instead of four, no clear coat in the wheel's well, and reduced
geometry throughout.

## Implemented

- `app/lib/graphics-capabilities.js` exposes `SURFACE_GATES` (2.2 MP, 3× ceiling) and
  `PIXEL_RATIO_STEPS` (`1, 1.25, 1.6, 2, 2.5, 3`). `resolveRenderQuality` and `getRenderQuality`
  accept an optional `renderSurface`. With a surface, the constrained floor is evaluated first and
  unchanged, high requires at least six threads and the canvas fitting the native-density budget,
  the high tier uses the highest fitting ladder step, and the memory rule and coarse-pointer
  viewport gate are not used. A scene that fails the high-tier gate keeps the balanced profile's
  1.6× cap, so a four-thread phone does not receive native density. Without a surface every existing
  rule and result is untouched.
- `app/lib/lucky-meter/meter-scene.js` measures `clientWidth`/`clientHeight` and passes the
  surface; a zero-size measurement returns the caller to the viewport path, and a forced Workbench
  tier still bypasses resolution.
- `describeRenderBudget` reports `gates.canvasSurface` and the `canvas-surface` limiter on the
  surface path, and keeps `surface` / `legacy-pointer-density` on the viewport path.
- `tests/visual/lucky-meter-a17-render-quality.spec.ts` creates a 360 × 780, DPR 3, coarse-pointer,
  4 GB / 8-core context, waits for Three.js and the Start gate, and asserts a 2.4–3.1× backing
  store and no horizontal overflow. It is desktop-only through `VIEWPORT_INDEPENDENT_SPECS`, mapped
  in the impact map, planned at 30,000 ms, and counted by the scheduler tests (19 specs).
- `docs/graphics-rendering-architecture.md` and `app/lib/graphics/README.md` state the two paths and
  the deferred governor/MSAA work.

## Verified

- Focused graphics, config and scheduler suites passed 85/85; the full suite passed **138/138 files
  and 1,665 tests**; TypeScript was clean; `./freebuff-verify.sh --pre-submit` passed.
- A clean production build measured **405.22 MiB** (424,905,416 bytes for `.next` + `public`),
  strictly below 495 MiB.
- The A17 spec passed against that production build in 14.3 s. The same context measured
  `renderer=three`, 330 × 434 CSS → 990 × 1305 backing (3.0× / 3.007×), 1.292 MP and 0 px
  horizontal overflow. The previous 1.6× cap is below the assertion's 2.4× floor.
- HeyDeer's medium finding was valid and repaired: the first surface implementation gave a
  four-thread DPR-3 phone balanced effects at 3×. The balanced 1.6× cap now applies whenever the
  high-tier gate fails; the eight-thread A17 is unaffected. Two follow-up lows were also valid and
  repaired: a four-thread over-budget surface now names both `canvas-surface` and `capability`, and
  the rationale states the real 3.5× pixel ratio rather than 9×. Amazon Q found no issues.
- The viewport path still resolves the same phone profile to `balanced` at 1.6×; the asymmetry is
  pinned by a unit test so no other renderer silently leaves its gates.

## Post-submission review

The PR (#2134) drew three reviewer results: Amazon Q found no issues, Pullfrog posted only progress,
and HeyDeer reported one medium performance finding. The finding was validated against the code,
repaired in a follow-up commit, covered by a new unit case, and re-verified end to end.

## Not verified

- No physical SM-A176W: real `deviceMemory`/`hardwareConcurrency`, the Mali-G68 WebGL2 backend,
  90 Hz frame pacing, thermals and Samsung Internet behaviour remain unmeasured. This is why the
  governor and MSAA change stay deferred.
- Only Node 24.22.1 was available locally (the repository pins 26.x); install, suites, typecheck,
  build and Playwright all ran on it.
- The A17 check renders through SwiftShader here. It verifies selection, density and layout, not
  GPU frame time.

## Next

Phase 2, only after device measurements: drive resolution from the existing frame monitor and
evaluate disabling MSAA at high effective pixel ratios. The creation-time cap is known: a later
resize re-measures the buffer but does not re-resolve the tier.
