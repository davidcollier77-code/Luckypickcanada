# Evidence: Lucky Meter shader diagnostic cost

**Date**: 2026-12-13

**Branch**: `freebuff/f4f5636895d5c8c7c419aa32`

**Base**: `8119978` (Spec 292, PR #2163, merged)

**Build**: production Next.js build (`corepack pnpm build`), served with `PORT=3010 corepack pnpm start`.

**Status**: **REVERTED**. The gate and its tests were removed on 2026-12-13 and PR #2164 was
closed unmerged. The measurements below are retained unchanged as the evidence for that decision.

## What was tested (reverted)

- `app/lib/graphics/stage.js`:
  - new `gateSuccessfulShaderDiagnostics(context)`, installed once after the shared renderer is
    created, and only when `process.env.NODE_ENV === 'production'`;
  - it asks `COMPILE_STATUS` before `getShaderInfoLog` and `LINK_STATUS` before
    `getProgramInfoLog`, returning `''` only on a strict `true`; every other value reads the real
    driver log;
  - `renderer.debug.checkShaderErrors` is not touched, so Three.js still checks status, still
    builds its diagnostics object, still logs errors and still calls `debug.onShaderError`;
  - installation fails open on a context that cannot be wrapped.
- `__tests__/graphics-three-toolkit.test.js`: 4 helper tests (success; failed compile and failed
  link share one; non-strict status; fail-open) and a source guard, five focused tests in total.
- `__tests__/graphics-stage-diagnostics-mode.test.js`: 3 executable stage-creation tests. Development
  keeps both successful log reads; production skips them; production still reads the real log when
  a compile fails. Each created stage is disposed in teardown.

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

## Net timing: original logs versus replacement status queries

This is the measurement that was missing from the first report. One production build was served,
and six fresh browser profiles were used at 1440 × 900 with reduced motion. In three runs the gate
was blocked (the pre-change path); in three it was active. Native calls were wrapped before page
scripts ran, so both paths are timed by the same code.

| Run | Variant | Shader log | Program log | Compile status | Link status | Total |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | gate blocked | 19 ms (48 calls) | 565 ms (24) | 0 | 14 ms (24) | 597 ms |
| 2 | gate blocked | 36 ms (48) | 451 ms (24) | 0 | 10 ms (24) | 497 ms |
| 3 | gate blocked | 16 ms (48) | 503 ms (24) | 0 | 4 ms (24) | 523 ms |
| 1 | gate active | 0 | 0 | 15 ms (48) | 497 ms (48) | 511 ms |
| 2 | gate active | 0 | 0 | 17 ms (48) | 458 ms (48) | 475 ms |
| 3 | gate active | 0 | 0 | 24 ms (48) | 539 ms (48) | 563 ms |

- Median total: **523 ms before, 511 ms after** — a net difference of about **12 ms**, not 0.45–0.56 s.
- The per-pair difference was +86, +22 and −40 ms (a saving in two pairs, a cost in one). That is
  within run noise.
- Individual timings explain why. The slow call is the one that waits for the driver: before, the
  median program log took 10.3 ms per call, with a maximum of 93–124 ms; the total was 451–565 ms.
  After, the replacement link-status call took 0.7–1.35 ms per call, with one long call of
  85–155 ms per program; the total was 458–539 ms. The wait moved from the log call to the status
  call.
- Shader logs were cheap on desktop (16–36 ms across 48 calls); compile-status calls cost 15–24 ms
  across 48 calls.
- Scene window (`meter-started` − `meter-surface`): 671 ms median before, 703 ms after. Scene ready
  (`meter-ready`): 3,570 ms before, 3,874 ms after. The surface time varied by up to 500 ms between
  cold runs, so no readiness gain is claimed.

The same probe at 390 × 844, DPR 3, 4× CPU and normal motion produced:

| Variant | Shader / compile status | Program / link status | Total, three runs | Median |
| --- | --- | --- | --- | --- |
| Gate blocked | 3,344–5,519 ms (60) | 1,258–3,384 ms (30) | 6,931 / 7,021 / 7,182 ms | 7,021 ms |
| Gate active | 4,785–6,108 ms (60) | 1,223–2,246 ms (60) | 7,002 / 7,067 / 7,331 ms | 7,067 ms |

On mobile the gate was 46 ms slower at the median, with a pairwise range from +19 to −149 ms. No
mobile saving is claimed.

**Wording correction:** 0.45–0.56 s is the time spent inside the original program-log calls. It is
not net time saved. The replacement status query takes approximately the same time.

## Mobile SC-002: readiness marker and actual outcome

SC-002 refers to the scene's existing ready marks. The exact marker is **`meter-ready`**, emitted by
`announceReady()` after two animation frames following the first produced frame. `meter-started` is
emitted immediately after `surface.start()` returns. In normal motion, `start()` queues the draw,
so the mark precedes the first frame; with reduced motion, `start()` draws synchronously, so the
first frame can render before the mark. In both modes it is a start marker, not the later readiness
marker. `meter-surface` is emitted when the scene object is created.

- The four Lighthouse mobile runs recorded only `meter-surface` and `meter-started`. `meter-ready`
  was absent from all four JSON files.
- The dedicated mobile probe (normal motion, 4× CPU, fresh profile) also never emitted
  `meter-ready`: **0/3 baseline runs and 0/3 gate runs**. The 3-second `READY_WATCHDOG_MS` fired
  first and switched the page to the complete CSS meter.
- The Start gate was visible in all three mobile runs where visibility was captured, and in all six
  desktop runs.
- `meter-started` medians were 5,132 ms baseline and 5,641 ms gate in the probe; the Lighthouse
  medians were 3,069 ms and 3,368.5 ms. That is a start time, not readiness, and the gate did not
  make it earlier.
- Therefore a baseline-versus-final readiness comparison does not exist in this environment.
  **SC-002 is not verified**, not passed. The scene never reached its ready mark in either variant;
  the fallback kept the arrival usable.

## Lighthouse, production build, two runs per profile

Same machine, same Chrome, same flags, same local server. The baseline build is the unchanged tree
at `8119978`; the final build contains only the gate and its tests. Each row is one Lighthouse run.

### Total Blocking Time

| Profile | Before | After | Median change |
| --- | --- | --- | --- |
| Desktop (`--preset=desktop`) | 8,900 ms / 8,537 ms | 5,614 ms / 7,442 ms | 8,718 → 6,528 ms |
| Mobile (default Lighthouse mobile, 4× CPU) | 21,928 ms / 21,160 ms | 21,135 ms / 21,271 ms | 21,544 → 21,203 ms |
| Tablet (820 × 1180, DPR 2, 4× CPU) | 22,724 ms / 23,321 ms | 23,236 ms / 22,947 ms | 23,022 → 23,091 ms |

Desktop and mobile medians fell. The tablet median rose by 69 ms. Lighthouse variance on this
shared VM is larger than the isolated 12 ms net difference, so the desktop reduction is not
attributed to this change.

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

## What the long tasks contain

The `long-tasks` audit attribute each task to a bundle chunk. On desktop the largest task is still
the Lucky Meter scene chunk (`1297`): 4,456 ms at 1.84 s before, 4,488 ms at 1.57 s in the second
run; after the change, 2,976 ms and 3,839 ms in different runs. The next largest is the Three.js
core chunk (`c23c07e0`): 3,570 ms before and 2,935–3,391 ms after.

On mobile, both variants contain two 10,000 ms tasks: one in the scene chunk at about 5 s and one in
a Three.js chunk at about 15 s. On tablet, both variants contain 10,000 ms tasks in the Three.js and
scene chunks at about 6 s and 16 s. The mobile probe measured about 7.0 s of blocking in the
diagnostic calls. The captures do not separate scene construction from the first render: the
shortest baseline total (6,931 ms) is longer than the median `meter-started` (5,132 ms), so some
calls finish after the start marker. Do not assign the whole total to construction alone.

## Success criteria outcome

| Criterion | Status | Evidence |
| --- | --- | --- |
| SC-001 | **FAILED** | Desktop and mobile medians fell, tablet rose 23,022 → 23,091 ms. The criterion requires all three profiles to improve. |
| SC-002 | **NOT VERIFIED** | `meter-ready` was emitted in 0/3 baseline and 0/3 gate mobile runs; the 3 s watchdog won. No readiness comparison exists. Start stayed reachable. |
| SC-003 | **PASSED** | Failed compile and failed link return the real log; successful compile and link skip the native log; the production broken-shader probe returned `ERROR: 0:1: 'missingSymbol' : undeclared identifier`. |
| SC-004 | **PASSED** | The new stage-mode test runs `createThreeStage` in development and observes both successful log reads (`shaderLogCalls: 1`, `programLogCalls: 1`). |
| SC-005 | **PASSED, with limitation** | Layout and composition match at three viewports; differences stay inside the animated 3D canvas. Not pixel-exact. |
| SC-006 | **PASSED** | 431,408,735 B = 411.42 MiB, below 495 MiB. |
| SC-007 | **NOT VERIFIED** | No console error, fallback change, visual change or audio change was observed. Mobile `meter-started` moved 299.5 ms later in the Lighthouse median, so unchanged timing is not established. |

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
| `corepack pnpm exec vitest run __tests__/graphics-three-toolkit.test.js __tests__/graphics-stage-diagnostics-mode.test.js` | 27/27 passed |
| `corepack pnpm exec tsc --noEmit` | pass |
| `corepack pnpm build` (clean `.next`, before the follow-up test and docs) | pass |
| Production output (`.next` + `public`) | 431,408,735 B = 411.42 MiB (limit 495 MiB) |
| Playwright arrival: complete scene at 360 × 780, Start at 390 × 568 | 2/2 passed |
| Broken-shader diagnostic probe on the production build | real log returned |
| Native log calls in production | 0 shader, 0 program |
| Development stage test | gate not installed; both successful logs read |

The follow-up adds test coverage and documentation and rewrites one source comment. It does not
change executable production behaviour; the CI build validates the size on the final head.

## Limitations

- No hardware GPU and no physical phone or tablet. All measurements use SwiftShader and CPU
  throttling; the absolute waits are much larger than a hardware GPU would show.
- The 3 s watchdog fired before `meter-ready` in every mobile probe run under 4× CPU and
  SwiftShader. The probe cannot distinguish a slow first frame from a produced frame whose
  two-frame readiness handoff did not finish, so this does not prove that no frame was produced. A
  real device may reach `meter-ready`; this environment cannot confirm or compare it.
- The Lighthouse server was warm and its shader cache persisted across runs. Each controlled probe
  used a fresh browser profile.
- Lighthouse variance on this shared VM is high, especially on the 4× CPU profiles; two runs per
  profile are reported, not a larger sample.
- PageSpeed Insights returned HTTP 429 quota exceeded earlier in this task, so only local
  Lighthouse results are available. No CrUX field data was used.
- The visual review is a pixel comparison plus inspection of the captures; no physical-device
  colour or motion review was possible.

## Next performance opportunities (ranked, not implemented)

Evidence comes from the Lighthouse long-task audit, the scene marks and the instrumented probe.

1. **Make shader compilation non-blocking during startup and the first render.** The mobile probe
   spent about 7.0 s inside the compile/link calls and the diagnostic gate only moved that wait; the
   desktop equivalent was about 0.5 s. The capture does not split that total between scene
   construction and the first render, so measure both phases before choosing the intervention.
   `KHR_parallel_shader_compile` or a reduced program count could cut the blocking window. Expected
   benefit: high (the largest measured diagnostic component). Confidence: medium, because the
   extension is unavailable in the current test renderer. Risk: high, because renderer and shader
   setup would change. Success measure: blocking time between `meter-surface` and `meter-started`
   plus the first-render window, longest-task duration, `meter-ready` median and mobile TBT.
2. **Split the synchronous `createLuckyMeterScene` build.** Chunk `1297` still holds a 4.4 s desktop
   task and one of the two 10 s mobile tasks. Breaking material, geometry and texture setup into
   smaller tasks would shorten the longest task even if the driver wait remains. Expected benefit:
   high. Confidence: high, because the long task is directly measured. Risk: medium, because scene
   assembly and reveal timing must stay identical.
   Success measure: longest task, TBT and `meter-started`.
3. **Reduce per-frame software-render cost after ready.** The second 10 s mobile task is in a
   Three.js chunk at about 15 s, and mobile TBT stays near 21 s. The adaptive loop already lowers
   cadence; inspect resolution, particle counts and idle stop before changing quality. Expected
   benefit: medium. Confidence: medium. Risk: medium-high because visuals and motion are involved.
   Success measure: frame-interval p95 during arrival, mobile and tablet TBT.
4. **Trim the remaining startup JavaScript.** The scene and Three.js chunks are the top two long
   tasks on desktop. Most of that is the scene work above, so a bundle split alone has limited
   value. Expected benefit: low-medium. Confidence: medium. Risk: low.
   Success measure: bootup scripting time and route script bytes.
5. **Texture delivery (KTX2/Basis).** Already rejected: the artwork is small and decode was about
   9 ms. Expected benefit: low. Do not revisit without new evidence.

`createLuckyMeterScene` remains the highest-value area. Its body is still the largest desktop task
and one of the two capped 10 s mobile tasks. The first experiment inside it should target the
compile/link wait, because the diagnostic calls account for about 7 s on mobile; the capture does
not separate construction from the first render.

## Result

The change removes every successful shader and program information-log read, and failures still
return their real driver message. Development keeps the original reads, now proved by an executable
stage test. The net saving is not 0.45–0.56 s: that is time inside the original log calls, and the
replacement status calls take approximately the same time. The desktop median net difference is
about 12 ms, the mobile median is slightly worse, and both are within noise.

SC-001 is failed because tablet TBT rose. SC-002 is not verified because the mobile scene never
reached `meter-ready`; the watchdog fallback kept Start reachable. SC-003, SC-004, SC-005 and SC-006
pass. SC-007 is not verified because timing moved.

**Decision:** the gate was reverted and PR #2164 was closed unmerged. The paired probe found no net
saving: the desktop median diagnostic total moved from 523 ms to 511 ms (~12 ms, within noise), the
mobile median moved from 7,021 ms to 7,067 ms, and the tablet Lighthouse TBT median rose by 69 ms.
The implementation and its tests are no longer in the tree. This evidence is retained for the
record and for the separate parallel-compilation experiment (Spec 294).
