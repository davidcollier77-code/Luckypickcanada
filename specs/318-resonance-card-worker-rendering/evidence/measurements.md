# Resonance Card worker rendering — measurements and evidence (Spec 318)

**Date:** 2026-12-18
**Base:** `main` at `6e669e20887d27d619f2f83a20565277545bb0da` (Spec 316, PR #2197)
**Branch:** `freebuff/dece1c60dd1c3fc86749913d`
**Environment:** local headless Chromium (Playwright) with software WebGL (SwiftShader), Node v24.22.1, pnpm 10.30.3; production build served on `127.0.0.1:3000`.

## Original failure (before this change)

Spec 316 removed the 15 s timeout and added typed stage errors, but the production still path was still synchronous on the main thread. Pressing Share ran one uninterruptible task:

| Measurement (2026-12-18) | Result |
| --- | --- |
| Local production build, seeded Summer 15% reading: Share main-thread task | **6.76 s**, rAF heartbeat gap **6.77 s** |
| Local breakdown | WebGL→2D `drawImage` **6.00 s**; scene creation + still render before readback ~0.56 s; post-readback 2D chrome ~0.03 s; `toBlob` call blocked ~0.17 s then encode completed off-thread ~0.53 s later; preview `Image.decode()` ~0.03 s |
| Production (`https://luckypickcanada.ca/lucky-meter`, seeded saved reading, fixed date `2027-07-15`) standard headless | ~**8.2 s** long task (`maxGap` ~8.3 s) |
| Production SwiftShader + 4× / 8× CPU throttle | ~**19.4–20.9 s** / ~**22.7 s** long task |
| Production CPU profile | `CanvasRenderingContext2D.drawImage` from the WebGL canvas ~3.2 s sampled self-time; renderer/GL readback native work the rest; `toBlob` callback ~0.12 s |
| Dialog and controls | Dialog content became visible only after the task ended; a Cancel click at +1.5 s timed out after 5 s; Home needed a refresh |

**Mechanism:** `createResonanceCard` → `drawProductionStill` → `scene.renderSettledFrame()` → `createCreativeSurface` renderer → the immediate `ctx.drawImage(webglCanvas, …)` all ran in one synchronous main-thread task. The 60 s timeout and `AbortController` could only run after that task finished, so on slower devices the freeze reached 45–60 s before cleanup could run.

OffscreenCanvas probe in the same browser: `transferToImageBitmap()` on a 1200 × 1500 WebGL `OffscreenCanvas` in a worker took ~39 ms, and drawing the transferred `ImageBitmap` on the main thread took ~6 ms, versus 6.00 s for the main-thread WebGL canvas readback.

## Repaired path

- The production still render (`createLuckyMeterScene` still mode, real Three.js scene/materials/environment/artwork/banner) and WebGL readback run in a same-origin Web Worker (`app/lib/lucky-meter/resonance-still-worker.js`) on an `OffscreenCanvas`. The worker transfers the rendered frame back as an `ImageBitmap`; the main thread keeps fonts, layout, Canvas 2D chrome composition, `toBlob` encoding, preview decode and dialog/sharing state.
- Still mode now builds the PMREM environment once (from the prepared artwork when available, otherwise procedural) and skips constructing the hidden result plaque and colour-bar children/materials/textures while keeping their empty named scene groups. The live path is unchanged.
- The main thread renders the production `Lucky Meter` banner lettering with the loaded Cinzel face and transfers it as a flipped bitmap; the prepared reflection artwork is also transferred as a flipped `ImageBitmap` without mutating/detaching the shared live resource. Both bitmaps are closed on failure/cancel; late worker bitmaps are closed by the discarded message handler.
- Main-thread composition yields between bounded sections before `toBlob`; the worker is terminated on success, error, timeout, cancel and dialog unmount. The existing main-thread still path remains as a compatibility fallback when Worker/OffscreenCanvas WebGL/createImageBitmap are unavailable, and when a spawned worker fails to start its script before any worker message.

## Repaired measurements (production build, 2026-12-18)

Seeded saved Summer 15% reading, fixed date, `reducedMotion: 'reduce'` for the live scene (see limitation below), real worker still rendering. Times are relative to probe start; the Share click DOM event was dispatched at **5224.4 ms** and the dialog became visible at **5278.5 ms** (+54.1 ms).

### Main-thread blocking and timeline

| Item | Measured |
| --- | --- |
| Longest main-thread long task after Share click | **62 ms** (5216.6→5278.6 ms, click/dialog show) |
| Pre-click page-load long tasks on SwiftShader | 769 ms and 3429 ms (existing live scene's initial static frame under software WebGL; before Share; present without this change) |
| Long tasks during worker create → done (5506→9037 ms) | **none** |
| Post-click timer gaps (heartbeat) | 89.4 ms at 5235.8 ms and 197.2 ms at 5345.2 ms (dialog open/setup); **none recorded during worker rendering** |
| Worker created | 5506.0 ms |
| Stage messages | `scene` 5562.1; `artwork` 5843.3; `render` 5843.8; `readback` 6248.3; `done` 9036.5 |
| Worker terminated | 9036.7 ms (immediately after `done`; no worker left alive) |
| Preview image decoded (1200 × 1500) | 9192.0 ms (~3.97 s after Share click event) |
| Main context created | only a 1200 × 1500 Canvas 2D context (no card WebGL host/canvas on the main thread; HTMLCanvasElement probe saw only the live 1×1 and 300×150 probes) |
| Main-thread drawImage of returned `ImageBitmap` | **0 ms** measured (1200 × 1500) |
| `canvas.toBlob` call | returned in **0 ms**; encode callback completed **71.4 ms** later (off-thread encode) |
| Preview `Image.decode()` | **53.7 ms** |

### Worker stages (still only)

| Stage | Measured |
| --- | --- |
| Scene creation (`createLuckyMeterScene` + OffscreenCanvas WebGL setup) | **281.2 ms** |
| Artwork readiness (prepared reflection bitmap transferred) | **0.1 ms** |
| Settled-frame render (`renderer.render(scene, camera)`) | **404.5 ms** |
| WebGL readback (`transferToImageBitmap()` in worker) | **2764.3 ms** |
| Worker total | **3450.7 ms** |

The remaining multi-second work is confined to the worker readback and never blocks the dialog, Close/Cancel, composition or navigation.

### Deliberately expensive readback regression

`tests/visual/lucky-meter-resonance-card.spec.ts` includes a desktop Playwright test that intercepts the worker script route and wraps `OffscreenCanvas.prototype.transferToImageBitmap` in the worker with a 2.5 s busy loop before and after the native call (~5 s readback on any machine). While the worker is genuinely inside that render/readback:

- Dialog open **47 ms**; Close click **71 ms**; Cancel click **80 ms** (from in-page click timing; real Playwright pointer clicks succeed during the worker work).
- Longest main-thread long task **97 ms** (limit < 500 ms).
- Maximum rAF heartbeat gap **130.5 ms** (limit < 500 ms).
- The worker is terminated on cancel/close without `done`; no offscreen host remains; Home navigation succeeds without reload and only one active generation runs.
- Test duration 11.5 s, passed in the full desktop spec run.

The regression emulates `reducedMotion: 'reduce'` for the live meter because normal-motion pointer movement wakes the pre-existing live lucky-meter animation loop, which under headless SwiftShader produces 0.4–1.1 s+ decorative frames even without Share (verified with a separate live-wake probe: 425, 1157, 475, 474 ms long tasks after pointer movement). That live-scene cost is unrelated to card preparation and is preserved unchanged; in-page Share/Close/Cancel clicks still completed in <100 ms even with that live scene running.

## Personalization and visual preservation evidence

Fresh-context production journeys (real Start → reading → Share → preview → Save PNG; no seeded storage) generate the saved cards under `specs/318-resonance-card-worker-rendering/evidence/` via the worker path. Both readings match the existing Spec 316 fresh readings but are newly produced by the worker renderer; hashes differ from the Spec 316 main-thread outputs while all pixel/geometry assertions pass. The evidence files were regenerated on 2026-12-18 after the follow-up artwork-handoff fix so the saved cards include the prepared reflection artwork in the worker environment.

| File | Source | Reading | Dimensions | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `card-real-spring.png` | Real fresh visitor, Start → Share → Save PNG, 2027-04-15 (No. 105) | 71% High Resonance, Blossom Blush (internal `#D4809A` not displayed), Lucky Number 45, Spark `spark-23` | 1200 × 1500 | 2,164,767 | `c18e912036fb5b2f7e404afbfbb99e61eebf777d22335290a844dc2fb8bfd7aa` |
| `card-real-autumn.png` | Real fresh visitor, Start → Share → Save PNG, 2027-10-15 | 19% Low Resonance, Maple Red (internal `#A83232` not displayed), Lucky Number 12, Spark `spark-24` | 1200 × 1500 | 2,145,378 | `b55441d45e8a1d4a9bd57f08356644d68ecfad265ed941c9d81dccd2beae35a0` |
| `preview-phone-390.png` | Real Spring visitor on 390 × 844 mobile viewport | Dialog preview with Save PNG primary and Share as text (headless Chromium reports file sharing unsupported) | 390 × 844 | 231,231 | `a7da0db8ef72ef816e193affdb999d912fe9f39e12bbbda5956efef4f74a1fc3` |

Existing production assertions passed for the worker-rendered cards: valid PNG, 1200 × 1500 IHDR, banner top 145–170 px, wheel lip diameter 405–435 px, vessel foot base 755–795 px, wheel saturation ratio > 0.35, medallion/vessel/plaque/footer/pointer detail thresholds, palette strip RGB distance < 40, swatch-to-stored-colour distance < 60, preview blob SHA-256 equal to downloaded PNG, stored reading matching preview text/alt, and no HEX text drawn on the finished card. The two cards differ in percentage, tier, lucky colour, Lucky Number, Spark, season/date and pixel content.

## Verification summary

| Check | Result |
| --- | --- |
| Focused Vitest (`lucky-meter-share-card`, `lucky-meter-share-card-still`, `graphics-capabilities`, `resonance-card-share-dialog`) | 4 files / 133 tests passed (includes worker-start fallback test) |
| Full Vitest | 169 files / 2,195 tests passed (75.91 s) |
| `pnpm exec tsc --noEmit` | passed |
| Prettier write + check on changed supported source/config files (11 files) | passed |
| Fresh production build `.next` + `public` (clean `.next/cache`) | 454,779,641 B (433.71 MiB, strictly below 495 MiB) |
| Resonance Card Playwright spec, desktop production run | 12 passed (7.2 m), including fresh visitor, boundary, four seasons, native/text share, error/Retry, cancel, slow >15 s, context loss/Retry, File/preview failures, expensive readback regression, duplicate/cleanup and main-thread fallback |
| Resonance Card Playwright spec, mobile-390 + mobile-412 production run | 13 passed, 10 desktop-only skipped; 1 test-only failure (second-attempt wait matched the first worker before the second was constructed) fixed by waiting for the second worker before waiting for its `render` stage, then passed on all 3 projects |
| Expensive-readback regression on final build, desktop + mobile-390 + mobile-412 | 3 passed (34.5 s) |
| Fit audit, desktop + mobile-390 + mobile-412 | 3 passed (43.1 s) |
| Explicit SwiftShader config, mobile-390 fresh visitor + boundary | 2 passed (1.2 m) |
| Explicit SwiftShader config, mobile-390 expensive-readback regression | failed `maxLongtask < 500` with 4483 ms; probe showed two ~4.1–4.5 s pre-existing live-meter frames under explicit SwiftShader (before worker creation and after a real pointer click); dialog open / Close / Cancel latency assertions passed before that check. Default headless Chromium software WebGL expensive regression passes all 3 projects (desktop latest 47/71/80 ms open/close/cancel, maxLongtask 97 ms, maxRenderGap 130.5 ms) |
| `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` | passed (exit 0; Spec Kit gate, `git diff --check`, 445 Python checker tests; one pre-existing unrelated advisory in `__tests__/hero.test.js`) |

## Owner-authorized follow-up (PR #2206, 2026-12-18)

### Visual QA shard 2/2 cancellation root cause and shortening

- Visual QA run `50339145585` on head `10c3b75e9d976aa92c2060894ea5906ef4ba572a` had shard 2 job `155286957205` cancelled at 25m0s with check annotation `The job has exceeded the maximum execution time of 25m0s` and no `results.json` timing summary.
- The Resonance Card spec was not in shard 2: `tests/visual/shard-plan.json` assigned `lucky-meter-resonance-card.spec.ts` to shard 1 (job `155286957351`), whose Playwright step completed in 18m28s. Shard 2 ran 13 non-card spec files whose measured weights total **2,602,100 ms** (largest: `lucky-meter-arrival-entry` 844,100 ms, `lucky-meter-daily-resonance-resume` 645,000 ms and `lucky-meter-responsive-composition` 355,000 ms). With two workers its theoretical minimum was ~21.7 min; the Playwright step started at 16:34:24 and was cancelled at 16:58:19 (23m55s) after paying ~1 min of setup/build inside the 25-minute job limit.
- The shard plan had inflated the measured **1,151,200 ms** Resonance Card weight to **1,600,000 ms** as a scheduling allowance. That moved roughly 450,000 ms of real work from shard 1 (which finished with about 5 minutes to spare) onto shard 2 (which had no card spec), overfilling the 2-worker shard beyond its 25-minute budget. Restoring the measured 1,151,200 ms weight in `tests/visual/shard-plan.json` balances the two recorded-weight estimates at **2,376,100 ms** each (12 specs / 13 specs, ratio 1.0000, inside the scheduler test's 1.1 tolerance), expected ~19.8 min per shard before small setup overhead. Full coverage is preserved: no spec, test, project, timeout or assertion was removed or weakened.

### External review and QA advisory verification

- **HeyDeer finding 1 (valid, fixed):** the readiness hub's primary `prepareTextureResource` payload is `{ bitmap, orientation: 'flip-y', dispose }`, but `renderStillWithWorker` only accepted `prepared.image`, so the worker normally rendered with the procedural environment only. `share-card.js` now copies `prepared.bitmap` via `createImageBitmap(bitmap, { premultiplyAlpha: 'none' })` without a second flip and without detaching the hub-owned bitmap, and preserves its orientation metadata; the `prepared.image` fallback still bakes the flip as before. Unit tests cover both payloads and non-detachment. A production browser probe confirmed the worker `render` message carried `{ hasArtwork: true, orientation: 'flip-y', artworkWidth: 880, artworkHeight: 1184, transferCount: 2 }`.
- **HeyDeer finding 2 (valid, fixed):** on the main-thread compatibility still path, if the 4 s artwork deadline won while artwork was pending, `renderSettledFrame()` rendered with no environment map. It now installs the procedural reflection room first when no environment is installed, while keeping the single artwork environment build when artwork resolves in time. A unit test covers the pending-artwork timeout path and confirms the procedural environment is installed once without a later rebuild.
- **Amazon Q Developer review:** no merge-blocking defects found. **Pullfrog review:** no actionable issues found.
- **QA advisories:** the two empty catch blocks in the spec's test-only worker context-loss injection now log diagnostics with `console.warn`; the worker tracker removes its message/error listeners on `terminate`. The `meter-scene.js` pointermove listener and ready-watch animation frame flagged by the advisory were verified already removed/cancelled in `dispose()`/`clearReadyWatch()` (false positive from the patch-local scan). The `test-without-assertion` flag on the expensive-readback test is a false positive: the test asserts opened/close/cancel latency, worker cleanup, max long task, max rAF gap and Home navigation.

### Follow-up verification (2026-12-18, after the fixes)

| Check | Result |
| --- | --- |
| Focused Vitest (`lucky-meter-share-card`, `lucky-meter-share-card-still`, `graphics-capabilities`, `playwright-smart-scheduling`, `lucky-meter-share`, `resonance-card-share-dialog`) | 6 files / 204 tests passed, including copied hub bitmap, image fallback and pending-artwork procedural environment tests |
| `pnpm exec tsc --noEmit` | passed |
| Clean production build (`.next` + `public`, after clearing `.next/cache`) | 454,813,539 B (433.74 MiB, strictly below 495 MiB) |
| Desktop Resonance Card Playwright spec on fixed production build | 12/12 passed (7.2 m), including fresh visitors, four seasons, context loss, expensive readback, cleanup and fallback; evidence cards regenerated |
| Mobile-390 real-visitor evidence test | 1/1 passed (13.8 s); `preview-phone-390.png` regenerated |
| Follow-up worker timeline probe (desktop, `reducedMotion: 'reduce'`, seeded Summer 15% reading) | artwork handoff true (880 × 1184, flip-y, 2 transferred bitmaps); worker timings: scene create 213.1 ms, artwork ready 79.0 ms, settled render 380.2 ms, readback 3226.1 ms, total 3899.0 ms; no post-click main-thread long task observed in the probe |
| Full Vitest | 169 files / 2,199 tests passed (71.84 s) |
| `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` | passed (exit 0; Spec Kit gate, `git diff --check`, 445 Python checker tests; one pre-existing unrelated advisory in `__tests__/hero.test.js`) |

## Limitations

- All rendering and browser checks ran in local headless Chromium with software WebGL (SwiftShader). No physical phone, hardware GPU, real OS share sheet, or throttled thermal/battery test was available; timings on real hardware may differ, so no physical-device claims are made.
- The expensive-readback regression uses a test-only worker route wrapper to make readback expensive on any machine; it exercises the real production worker, scene, render and readback call, with real Playwright Close/Cancel/Home interactions.
- The live Lucky Meter's initial static frame and pointer wake are pre-existing SwiftShader costs on the main thread; the repaired card path does not add to them. Regression assertions measure from Share activation onward, with `reducedMotion: 'reduce'` used for the expensive-readback test to exclude decorative live-scene pointer wake. Under the explicit `playwright.swiftshader.config.ts` (`--enable-gpu` + ANGLE SwiftShader, one worker) those pre-existing live frames take ~4.1–4.5 s each on the main thread and fail the 500 ms long-task threshold; that exploratory combination is recorded as a limitation, while fresh-visitor and boundary rendering pass there and the responsiveness regression passes on desktop, mobile-390 and mobile-412 in the standard reference configuration.
- Native file sharing, capability-check failure and share success/cancel paths use Playwright browser-context mocks; local headless Chromium itself reports file sharing unsupported and shows Save PNG + Share as text.
- Local Node is v24.22.1 while `package.json` asks for Node 26.x; CI is authoritative for Node 26 and full Visual QA shard timing.
