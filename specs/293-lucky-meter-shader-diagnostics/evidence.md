# Evidence: Lucky Meter shader diagnostic cost

**Date**: 2026-12-13

**Branch**: `freebuff/f4f5636895d5c8c7c419aa32`

**Base**: `8119978` (Spec 292, PR #2163, merged)

**Build**: production Next.js build (`corepack pnpm build`), served with `PORT=3010 corepack pnpm start`.

## What changed

- `app/lib/graphics/stage.js`:
  - new `gateSuccessfulShaderDiagnostics(context)`, installed once after the shared renderer is
    created, and only when `process.env.NODE_ENV === 'production'`;
  - it asks `COMPILE_STATUS` before `getShaderInfoLog` and `LINK_STATUS` before
    `getProgramInfoLog`, returning `''` only on a strict `true`; every other value reads the real
    driver log;
  - `renderer.debug.checkShaderErrors` is not touched, so Three.js still checks status, still
    builds its diagnostics object, still logs errors and still calls `debug.onShaderError`;
  - installation fails open on a context that cannot be wrapped.
- `__tests__/graphics-three-toolkit.test.js`: 5 new focused tests (success, failed compile, failed
  link, non-strict status, fail-open) and a source guard that the gate is production-only and the
  error checks stay enabled.

No shader source, material, light, geometry, texture, renderer option, quality tier, animation,
audio, layout or copy changed.

## Driver-call evidence

Measured in production Chromium with SwiftShader by wrapping the native context prototypes:

| Profile | Shader log calls | Program log calls | Shader status calls | Program status calls |
| --- | --- | --- | --- | --- |
| Desktop 1440 × 900 | 0 | 0 | 48 | 96 |
| 1280 × 800 | 0 | 0 | 48 | 96 |
| Mobile 390 × 844 | 0 | 0 | 48 | 96 |
| Tablet 820 × 1180 | 0 | 0 | 48 | 96 |

The status checks still run; only the successful information-log reads are skipped. With the gate
blocked at runtime (so Three.js reads every log, as it did before this change), the same page made
48 shader-log and 24 program-log native calls.

## Failure diagnostics

On the running production build, a deliberately broken fragment shader was compiled through the
gated stage context:

```text
gatedContexts: 1, nativeContexts: 0
goodStatus: true,  goodLog: ""
badStatus: false,  badLog: "ERROR: 0:1: 'missingSymbol' : undeclared identifier"
```

A successful shader returns an empty log. A failed shader still returns the real driver message, so
Three.js's existing error report remains useful in production. Unit tests cover the failed link
path as well.

## Lighthouse, production build, two runs per profile

Same machine, same Chrome, same flags, same local server. The baseline build is the unchanged tree
at `8119978`; the final build contains only the gate and its tests. Each row is one Lighthouse run.

### Total Blocking Time

| Profile | Before | After | Median change |
| --- | --- | --- | --- |
| Desktop (`--preset=desktop`) | 8,900 ms / 8,537 ms | 5,614 ms / 7,442 ms | 8,718 → 6,528 ms |
| Mobile (default Lighthouse mobile, 4× CPU) | 21,928 ms / 21,160 ms | 21,135 ms / 21,271 ms | 21,544 → 21,203 ms |
| Tablet (820 × 1180, DPR 2, 4× CPU) | 22,724 ms / 23,321 ms | 23,236 ms / 22,947 ms | 23,022 → 23,091 ms |

### Performance score

| Profile | Before | After |
| --- | --- | --- |
| Desktop | 0.62 / 0.61 | 0.63 / 0.62 |
| Mobile | 0.62 / 0.63 | 0.63 / 0.63 |
| Tablet | 0.63 / 0.61 | 0.62 / 0.62 |

### Main-thread scripting, scene marks and first paint

| Profile | Bootup scripting before | After | `meter-started` before | After |
| --- | --- | --- | --- | --- |
| Desktop | 12.9 s / 12.3 s | 10.7 s / 10.7 s | 5,776 / 5,234 ms | 5,169 / 4,661 ms |
| Mobile | 32.0 s / 34.5 s | 31.9 s / 35.0 s | 2,937 / 3,201 ms | 3,210 / 3,527 ms |
| Tablet | 51.4 s / 51.5 s | 44.5 s / 43.0 s | 5,169 / 5,480 ms | 5,092 / 4,586 ms |

FCP and LCP stayed at the same values in every profile (desktop FCP 0.3 s, mobile FCP 1.2 s,
tablet FCP 1.2 s). No score or loading gate changed.

## Isolated cost of the log reads

The Lighthouse profiles run several seconds of animation and software rendering, which hides a
one-time compile cost. A controlled same-build A/B at 1440 × 900, reduced motion, a fresh browser
process per run, and no CPU throttle shows the cold-visit cost directly:

| Variant | Shader log time | Program log time | Scene ready | Long-task blocking |
| --- | --- | --- | --- | --- |
| Gate blocked (pre-change behaviour) | 14.5 ms | 428 ms | 3.61 s | 2,658 ms |
| Gate active | 0 | 0 | 3.19 s | 2,711 ms |
| Gate active | 0 | 0 | 3.55 s | 3,027 ms |
| Gate blocked (pre-change behaviour) | 18.2 ms | 546 ms | 4.05 s | 2,782 ms |

The gate removes about 0.45–0.56 s of driver work on a cold desktop visit in this environment and
the scene is ready 0.42–0.50 s earlier in the paired runs. The remaining blocking is other scene
construction, so the Total Blocking Time difference is smaller than the removed work suggests.

A second A/B at the Lighthouse viewports with 4× CPU throttle and a warm shader cache measured
0.46–0.62 s of log time on mobile and 0.50–0.56 s on tablet; the gate made that zero. Long-task
blocking in those runs is dominated by other work and varied by more than the saving, so no
mobile or tablet TBT improvement is claimed.

The earlier investigation's 6.4 s shader-log and 1.1 s program-log figures came from a cold,
heavily loaded first compile. They are not reproduced on the current machine today; the measured
cost of the same calls is now about 0.5 s per cold desktop visit. The change removes the calls in
every case, but the saved time depends on the device, driver and shader cache.

## Visual regression

- Before and after screenshots were captured at 1440 × 900, 390 × 844 and 820 × 1180 with reduced
  motion, after the scene reached `data-arrival-ready`.
- The layout, night sky, banner, wheel, colours, vessel, plaques, labels, buttons and text match.
  `data-meter-renderer` was `three` in all captures and there were no console errors.
- Pixel comparison: the only differences are inside the animated 3D canvas (dust, sparkles and
  time-based reflections). 11,422–20,580 of 329,160–1,296,000 pixels differ; the over-8/255 pixels
  are bounded to the wheel/vessel region, with a maximum channel delta of 53–86.
- A gate-on versus gate-off capture of the same build shows the same scale and location of
  difference, so the change itself adds no visual difference. A pixel-exact comparison between
  page loads is not possible because the scene varies with animation and random placement.

## Functional checks

| Check | Result |
| --- | --- |
| `corepack pnpm exec vitest run __tests__/graphics-three-toolkit.test.js` | 24/24 passed |
| `corepack pnpm exec tsc --noEmit` | pass |
| `corepack pnpm build` (clean `.next`) | pass |
| Production output (`.next` + `public`) | 431,408,735 B = 411.42 MiB (limit 495 MiB) |
| Playwright arrival: complete scene at 360 × 780, Start at 390 × 568 | 2/2 passed |
| Broken-shader diagnostic probe on the production build | real log returned |
| Native log calls in production | 0 shader, 0 program |

## Limitations

- No hardware GPU and no physical phone or tablet. All measurements use SwiftShader and CPU
  throttling; shader-log blocking on a real GPU is likely smaller than the numbers above.
- The Lighthouse server was warm and its shader cache persisted across runs. A truly cold visit
  pays more, and the isolated cold test is the better estimate of that saving.
- Lighthouse variance on this shared VM is high, especially on the 4× CPU profiles; two runs per
  profile are reported, not a larger sample.
- PageSpeed Insights returned HTTP 429 quota exceeded earlier in this task, so only local
  Lighthouse results are available. No CrUX field data was used.
- The visual review is a pixel comparison plus inspection of the captures; no physical-device
  colour or motion review was possible.

## Result

Implementation complete. The production build no longer reads empty shader or program information
logs, every compile and link status check still runs, failures still return their real driver
message, development keeps full diagnostics, and the scene is visually unchanged. The measured
benefit is clear in driver work removed (0 calls versus 48/24) and in the isolated cold desktop
saving (~0.5 s), but the Lighthouse TBT gain is not reliable on mobile or tablet in this
software-rendered environment.
