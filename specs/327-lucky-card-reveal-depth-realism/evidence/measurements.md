# Measurements: Lucky Card Reveal physical depth and realism (Spec 327)

**Date:** 2026-12-20
**Environment:** Node v26.15.1, pnpm 10.30.3, Playwright Chromium 1259 (headless, software Canvas 2D), production build served with `next start`.
**Base / branch:** `73dc6723fdf7f74166da7b967ddc82fa3de507be` · `freebuff/dcff6c24c259bbd95ddebe87`

## What changed (runtime only: `app/lucky-card-reveal.js`)

All work stays on the existing Canvas 2D + CSS/Motion architecture. Card fronts, backs, `<picture>` blocks, `CardFinish`, tier ring, frame border, wording, audio, selection, storage, sharing, navigation, dependencies and global CSS are unchanged.

### Card body and perspective
- `CARD_THICKNESS_PX = 8`, `CARD_EDGE_SLICES = 7`. Back face `translateZ(4px)`, front face `rotateY(180deg) translateZ(4px)`; the flip wrapper now sets `perspective: 1100px`.
- Seven `rounded-2xl` slices span `z = -3.4 .. +3.4 px` (0.6 px clear of both art faces, middle slice on `z = 0`). Outer slices use tier-foil rims, inner slices use a lit paper-core gradient.
- Measured in Chromium at mid-flip (`rotateY` ≈ 133°): stack projects about 9 px wide, slice rects spread across depth, both faces report `backface-visibility: hidden` with `matrix3d(±1, …)`.

### Lighting, shadows, reflections (DOM/Motion on the existing sequence)
- `getBeamLightDirection(tier)`: Standard origin left-middle, Premium right-top, Flagship left-bottom. Non-final hits use `getBeamKnockDirection(hitIndex)` so each impact kicks the card away from and then pulls it toward the incoming beam corner. The final kick follows the beam corner with `finalKickY = 18 + 6 * knockY`, flipping its vertical sign when `knockY < 0` so Flagship's bottom-origin beam kicks the card upward while Standard and Premium keep their existing baseline/downward kick.
- Overlays (all `aria-hidden`, `pointer-events-none`, `opacity` driven by the single existing `animate(sequence)`): `back-shade` / `front-shade` sweep `[0, 0.92, 0.5, 0]` across the flip; `back-plasma` `[0, 0.92, 0.72, 0]` and `front-plasma` `[0, 0.9, 0.66, 0]` from final contact; `front-molten` `[0, 0.82, 1, 0.55, 0]` after flip end; `getCardPlasmaLightStyles` sets the same screen-space gradient angle from the beam corner on both faces (`frontAngle: angle`, because the front face's own `rotateY(180deg)` is cancelled by the container's final 180° flip and the revealed front is not mirrored). Initial prep resets card `x`, `y`, `scale`, `rotateX`, `rotateY`, `rotateZ`, `opacity`, `filter`, flip `rotateY`, all lighting overlay opacities and the contact-shadow transform/opacity so repeated or interrupted draws start from a clean baseline.
- `data-card-shadow="contact"`: ground shadow scales `1 → 0.7 → 1` / `1 → 0.84 → 1` and fades `0.5 → 0.26 → 0.5` with the throw, so the card visibly lifts away from its shadow.
- `data-card-reflection="{tier}"`: revealed tier-metal reflection pool on the floor beside the countdown.

### Canvas 2D
- `strokeElectricalPoints` rewritten to tapered `traceVariableRibbon` fills: five passes (deep 5.4 @ 0.14, blue 3.0 @ 0.3, cyan 1.42 @ 0.78, hot 0.64 @ 0.92, white 0.27 @ 0.92) with per-bolt taper and pinch seeds; branches taper at 0.86.
- `drawCardStrikeLighting`: foreground rounded rim gradient on the beam-facing card edge (9 px + 2.4 px strokes) plus background beam-side halo and elliptical floor pool, using the card's live viewport box during strikes. On the final strike the rim width comes from `readProjectedCardWidth(liveMetrics.w, cardFlipRef.current)` (the flip container's computed transform `m11`, clamped to `CARD_THICKNESS_PX = 8`), so the rim narrows with the projected card body while the flip turns it edge-on; the background halo and floor pool keep the card box.
- Post-flip: rear arcs sit on the background plane (`depthScale 1.055`, `depthShiftY 3`, width ×1.2, alpha ×0.86, no hot core, taper 0.42); near arcs keep a hot core when wide and add a contact glint at the bolt origin; rear sparks use `sparkDepth 1.06` and alpha ×0.82.
- Molten metal: behind pass adds a tier-colored elliptical floor reflection pool; front pass adds a bounded card under-spill gradient over the bottom 44 % and a lower rim line before the metal group; six seeded `metalArcTemplates` (3 / 5 / 6 selected by tier or detail) draw blue-white channels between metal anchors with a contact glint and local tier re-ignition; `drawRimFlow` and `drawPoolBand` add plasma specular glints scaled by `energyFade`.

### Retained guard contracts
- Existing focus/guard strings and all four Playwright pixel thresholds still pass (background electric > 50, foreground electric > 60, foreground metal > 180, foreground painted > 350 at ~1.9 s / 2.25 s post-flip) across desktop, mobile-390 and mobile-412.

## Local verification results (all executed on the final working tree)

| Check | Result |
| --- | --- |
| Prettier write + `prettier --check` on `app/lucky-card-reveal.js`, `__tests__/lucky-card-reveal-presentation.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts` | PASS — "All matched files use Prettier code style!" |
| Focused Vitest (presentation, tier presentation, graphics capabilities, image sharing, reveal audio delivery, motion integration, link prefetch, mobile accessibility, Playwright smart scheduling) | PASS — 9 files / 162 tests |
| `pnpm exec tsc --noEmit` | PASS (exit 0) |
| Clean production build (`rm -rf .next && pnpm run build`) | PASS (exit 0) |
| Build size `.next` 421,155,588 B + `public` 38,768,173 B | **459,923,761 B = 438.62 MiB** (< 495 MiB, 56.38 MiB headroom) |
| Production Playwright `tests/visual/lucky-card-reveal-vfx.spec.ts --project=desktop` (`CI=1`) | PASS — 12/12 (1.7 m) |
| Production Playwright same spec `--project=mobile-390 --project=mobile-412` (`CI=1`) | PASS — 24/24 (1.8 m) |
| `git diff --check` | PASS (exit 0) |
| `SPEC_KIT_BASE_REF=73dc6723fdf7f74166da7b967ddc82fa3de507be ./freebuff-verify.sh --pre-submit` | see PR handoff |

## Reviewer follow-up (PR #2219, 2026-12-20)

All external review findings were checked against the code and accepted as valid; the code, guards, Playwright depth test and Spec Kit/Memory Bank records were updated accordingly.

- **Front plasma light side (HeyDeer, medium):** `getBeamLightDirection` returned `frontAngle = (360 - angle) % 360`, mirroring the front gradient horizontally even though the front face's own `rotateY(180deg)` is cancelled by the container's final 180° flip. `frontAngle` is now `angle`; both faces use the screen-space beam angle.
- **Foreground rim during the flip (HeyDeer, medium):** the rim used the outer `cardRef` box while the flip rotates descendant `cardFlipRef`, leaving a full-width outline over the edge-on card. Added `readProjectedCardWidth(cardWidth, flipElement)` using the flip element's computed `m11` (`matrix`/`matrix3d`), clamped to `CARD_THICKNESS_PX = 8`; the final-strike call passes `rimWidth` to `drawCardStrikeLighting`, which narrows only the foreground rim and leaves the background halo/floor pool on the card box.
- **Flagship final kick (HeyDeer, medium):** with final beam origin below-left, `knockY = -1` but `18 + 6 * knockY` gave `+12` (downward, toward the beam). `finalKickY` now has its sign flipped when `knockY < 0`, so Flagship kicks to `y = -12` (up and right, away from the origin); Standard stays `18` and Premium stays `24`.
- **Back-plasma endpoint (HeyDeer, low; Pullfrog, non-blocking):** `back-plasma` keyframes ended at `0.2` instead of `0`. Changed to `[0, 0.92, 0.72, 0]` and added the final `back-plasma` computed-opacity `< 0.1` assertion to the Playwright depth test.
- **Replay baseline (Pullfrog, non-blocking):** initial prep now resets `x`, `y`, `scale`, `rotateX`, `rotateY`, `rotateZ`, `opacity`, `filter`, flip `rotateY`, all five lighting overlay opacities and the contact-shadow transform/opacity before any new keyframes run.
- **Dead variable (Amazon Q, non-blocking):** `let currentTime = 0;` in `triggerCardDraw` was declared but never read or mutated in `app/lucky-card-reveal.js`; removed. (The tracked historical `app/lucky-card-reveal.js.orig` copy is outside this PR and untouched.)

### Follow-up verification

- Prettier check PASS on the three changed supported files; focused Vitest 9 files / 162 tests PASS (presentation guard still 13 tests); `tsc --noEmit` PASS; `git diff --check` PASS.
- Clean production build PASS: `.next` 421,155,588 B + `public` 38,768,173 B = **459,923,761 B = 438.62 MiB** (< 495 MiB).
- Production Playwright `lucky-card-reveal-vfx.spec.ts`: desktop 12/12 PASS (1.7 m), mobile-390 + mobile-412 24/24 PASS (1.8 m), including the unchanged pixel thresholds and the new back-plasma/plasma-angle assertions.
- Real browser probe on the production build confirmed both plasma faces now compute the same gradient angle (Standard 90deg, Flagship 45deg), the flip element's `m11` reached 0.0047 (Standard) and 0.0719 (Flagship) so the rim clamps to the 8 px body, and final computed opacities for front/back plasma and front/back shade were all 0. Temporary probe captures (Standard/Flagship mid-flip and early revealed) were reviewed and removed before commit; the rim hugs the turning card body and the front light sits on the beam side.
- `./freebuff-verify.sh --pre-submit`: see PR handoff.

## Real capture review

Temporary Playwright captures (Premium desktop charge / mid-flip / post-flip, Flagship desktop post-flip, Standard mobile-390 mid-flip / post-flip) were reviewed and removed before commit.

- Charge frame: card back shows a beam-side cool rim and soft halo matching the beam corner; the card body shadow is grounded below.
- Mid-flip frames: the 8 px body reads as a solid edge (about 9 px projected at 45°) with tier-foil rims and a lit paper core; the revealed front already carries the directional plasma light from the beam side.
- Post-flip frames: tier-colored molten rim/pool/drips remain the main material; the blue-white metal arcs and plasma glints read as secondary; floor reflection and card under-spill stay bounded to the card/floor.
- Issue found and fixed during review: edge slices originally shared the exact `z = ±4 px` planes with the art faces; they now stop 0.6 px short so the faces never z-fight. The depth Playwright test likewise treats the middle slice's computed 2D matrix as valid while still requiring seven distinct offsets.

## New automated coverage

- `__tests__/lucky-card-reveal-presentation.test.js`: new "Lucky Card reveal physical depth contract" block (4 tests) pinning thickness constants, face transforms, perspective, markers, beam-direction helpers, overlay sequence entries, tapered ribbon passes, depth-separated arcs/sparks, metal arcs, floor pool, card spill and untouched identity palettes.
- `tests/visual/lucky-card-reveal-vfx.spec.ts`: new real-flow test "card body thickness, directional lighting and contact shadow add physical depth" (desktop + mobile-390 + mobile-412) checking 7 slices / 8 px / perspective 1100px / 2 backface-hidden faces / 5 lighting markers, both plasma faces sharing Premium's 225deg beam angle, sampled peaks for back-shade, front-shade, back-plasma, front-plasma and molten overlay, contact-shadow shrink/lift, final overlay opacity (`front-molten`, `front-plasma`, `back-plasma`, both shades) `< 0.1`, revealed tier reflection, single storage write, no page errors.

## Limitations

- Headless Chromium software rendering only; no physical handsets, GPU compositing variance, gamma or audio verification was performed.
- The tier-metal rim ribbons, pools and drips reviewed in captures are the existing Spec 323 material; this task adds lighting, depth and interaction around them without changing their palettes or volumes.
- Subjective cinematic quality remains an owner visual judgment; the checks above prove structure, timing, thresholds and non-regression only.

## Focused follow-up after PR #2219 merge (2026-12-20)

**Base / branch:** merged `c2bce4b08f21c4b26b9676b8c3fdd09623428983` (`main`) · `fix/lucky-card-reveal-followup`. This follow-up stays on the existing component and test files; no new source module, dependency or style sheet was added.

### What changed
- **Shared lighting definitions (no computed-value change):** moved `ELECTRIC` to module scope; `getCardPlasmaLightStyles` now builds both gradients from `CARD_PLASMA_GRADIENT_STOPS` and `ELECTRIC` (the duplicated Canvas blue literal is `ELECTRIC.blue.join(', ')`); added `CARD_LIGHT_OVERLAY_BASE_STYLE`, `CARD_LIGHT_OVERLAY_STYLE`, `LIGHT_FLOOR_ELLIPSE_SQUASH = 0.26`, `CARD_LIGHTING_KEYFRAMES` and `CARD_LIGHTING_FADE_AFTER_FLIP`; DOM overlays/sequence and Canvas consumers read those shared values. Computed gradient text, canvas colours, timings and keyframe values are unchanged.
- **Owner-approved final-impact timing alignment:** `finalHitStartTime + 0.4 + 0.2` is one floating-point ULP (8.9e-16 s) greater than `finalHitStartTime + 0.6` for the four-hit Premium and five-hit Flagship tiers, so Motion's `eraseKeyframes` erased their final-impact target keyframes when the throw started (Standard is bit-equal and kept its kick). With explicit owner approval, `const finalContactAbs = finalHitStartTime + HIT_CONTACT_OFFSET; const FINAL_IMPACT_DURATION = 0.2;` define the impact end and `const flipAbsTime = finalContactAbs + FINAL_IMPACT_DURATION;` starts the throw. Constants, durations, easings and timelines are unchanged (rounding difference < 1e-15 s); Standard is unaffected and Premium/Flagship now render their authored kick direction. No card artwork, tier identity, overlay colour, intensity, timing constant or animation aesthetic changed.
- **Guard updates:** `__tests__/lucky-card-reveal-presentation.test.js` pins the shared constants, the base/blend overlay styles, Canvas blue palette use, the final-impact/flip timestamp alignment, both `preserve-3d` declarations and reduced-motion canvas gating.
- **Reduced-motion browser coverage:** the existing reduced-motion test installs a MutationObserver and `getContext('2d')` counter plus a rAF overlay sampler. It proves all five `[data-card-lighting]` overlays exist and stay `<= 0.01` (never rising), zero canvas elements are added, zero 2D contexts are requested, zero canvases remain, static contact shadow (248 px wide, opacity 0.5) and tier reflection (264 px wide) ground the card, storage writes once and no page errors occur. Both reveal canvases now render only while `isGenerating && !shouldReduceMotion`, so reduced motion never mounts them and no render loop starts.
- **Replay browser coverage:** new "a next-day second draw resets the previous reveal and completes a full new reveal" test completes a Standard reveal, rewrites stored `revealDate` to yesterday (the supported second-draw flow, since the UI has no in-place redraw), reloads and proves a clean reset baseline (draw button, no stage/reflection/canvas, five overlays `<= 0.01`, rest transforms), then draws Premium and proves a complete second reveal (depth peaks, final 180° flip, reflection, final overlays `< 0.1`, daily record replaced, collection appended `[number-seeker, northern-lights]`, one collection event, no page errors).
- **Three-tier browser coverage:** each Standard/Premium/Flagship test verifies rendered geometry from computed styles, transform matrices and rects (7 ordered edge slices whose computed `matrix3d`/`matrix` `m43` depths match `-3.4, -2.27, -1.13, 0, 1.13, 2.27, 3.4 px` and span 6.8 px; `data-card-thickness="8"`; computed `preserve-3d` on both the flip container and edge stack; 1100px perspective; two backface-hidden faces identified by their `back-plasma`/`front-plasma` markers and measured at `-4 px` and `+4 px` with opposite orientation and 8 px separation; five overlays covering the card with matching blend modes/border radius/aria-hidden/pointer-events; contact shadow 248 px wide and rem-height), both plasma faces use the tier's screen-space gradient angle (90°/225°/45°) with identical stops, rAF-sampled pre-flip kick shows clear brightness/scale and the authored direction (Standard +x/+y/+rotateY, Premium -x/+y/-rotateY, Flagship +x/-y/+rotateY), final overlay opacities `< 0.1` and the 264 px reflection centered below the card. The older Premium depth test also identifies faces by marker and measures the same flip `preserve-3d` style, slice depths and marker-bound face depths/orientation. Border-radius and shadow/reflection height assertions account for mobile root-font sizing (15 px/30 px/45 px on mobile vs 16 px/32 px/48 px desktop).
- **Kick sampling tolerance:** Motion 15's WAAPI acceleration and software-rendered mobile frames can be sparse, and the first frame showing rotation may arrive up to one slow frame after the impact ends. The sampler looks back 500 ms before the first clearly flipped sample, selects the brightest pre-flip sample, requires a clear kick signal (`brightness > 1.1`, `0.85 < scale < 0.99`), the authored sign and magnitude `> 0.15x` and `< 1.3x` of target. It checks rendered direction and a real kick rather than an exact peak.

### Final local verification (Node v26.15.1, pnpm 10.30.3, Playwright Chromium 1259)

| Check | Result |
| --- | --- |
| Prettier write + `prettier --check` on `app/lucky-card-reveal.js`, `__tests__/lucky-card-reveal-presentation.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts` | PASS |
| Focused Vitest (`mobile-accessibility`, `graphics-capabilities`, `lucky-card-tier-presentation`, `lucky-card-reveal-presentation`, `lucky-reveal-followup`, `reveal-window-protection`, `reveal-audio-delivery`) | PASS — 7 files / 101 tests |
| `pnpm exec tsc --noEmit` | PASS |
| Clean production build (`rm -rf .next && pnpm run build`) | PASS |
| `.next` + `public` size (`du -sb`) | **459,953,997 B = 438.65 MiB** (< 495 MiB; 56.35 MiB headroom) |
| Production Playwright `lucky-card-reveal-vfx.spec.ts --project=desktop` (`CI=1 --workers=1 --retries=0`) | PASS — 13/13 (2.1 m) |
| Production Playwright same spec `--project=mobile-390` (`CI=1 --workers=1 --retries=0`) | PASS — 13/13 (2.0 m) |
| Production Playwright same spec `--project=mobile-412` (`CI=1 --workers=1 --retries=0`) | PASS — 13/13 (2.0 m) |
| Total production reveal-spec browser checks on final tree | **PASS — 39/39** |
| `SPEC_KIT_BASE_REF=c2bce4b08f21c4b26b9676b8c3fdd09623428983 ./freebuff-verify.sh --pre-submit` | PASS (exit 0; Spec Kit artifacts verified, 454 Python QA-checker tests OK; pre-existing unrelated `__tests__/hero.test.js` advisory only) |

### PR #2220 reviewer follow-up (2026-12-21)

Three external review findings were verified as valid and fixed: removed the unused `LightingOverlaySnapshot` type; aligned the reduced-motion requirement with the runtime and browser test by gating both canvases on `!shouldReduceMotion` and asserting zero canvas additions; and replaced attribute-only geometry trust with computed transform measurements (flip container `transformStyle`, ordered slice `m43` depths and face separation/orientation) in the three-tier checks and the older Premium depth test. Prettier, focused Vitest (7 files / 101 tests), `tsc --noEmit`, clean production build, all 39 production Playwright checks and `freebuff-verify.sh --pre-submit` passed before the final marker-only test fix. A fourth HeyDeer finding on that push was also valid: selecting faces by expected depth let swapped front/back transforms pass. Both geometry checks now find each backface-hidden face through its `back-plasma`/`front-plasma` descendant and assert that marker-bound face's own `m43` depth and `m11` orientation. After this test-only fix, Prettier, `tsc --noEmit`, the focused production Playwright geometry tests (4 tests × 3 projects = 12/12, 2.7 m) and `freebuff-verify.sh --pre-submit` passed; the full 39-check matrix reruns in PR CI.

Intermediate stress repeats exposed sparse mobile frames in the original 260 ms kick window and one existing flicker-sensitive canvas pixel check failing in a stress repetition; the window/threshold were corrected as above and the final full matrix above passed with no retries. One pre-existing tier-test canvas pixel flake was observed only during repeated stress runs; it is not caused by the new assertions.

### WebKit investigation
- `pnpm exec playwright install webkit` downloaded Playwright WebKit 27.2 (build 2405, 106.9 MiB) into the local cache, but `webkit.launch()` fails because this host lacks required shared libraries (GTK4, GStreamer, Pango, Cairo, GLib, Vulkan and related packages).
- The existing repository infrastructure is Chromium-only: `playwright.config.ts` defines three `browserName: 'chromium'` projects; `.github/workflows/visual-qa.yml` runs `pnpm exec playwright install --with-deps chromium`; and `__tests__/visual-qa-chromium-cache.test.js` asserts the config/workflow install no Firefox/WebKit. Adding WebKit would require new CI dependencies and configuration changes outside this task's scope, so none were made.
- **Result:** WebKit browser testing was not available in this environment; no reveal tests ran in WebKit and no Safari verification is claimed. The new Playwright coverage is verified in headless Chromium only.

### Limitations
- Browser verification is headless Chromium software rendering at desktop 1440×900, mobile-390 390×844 and mobile-412 412×915; no physical handsets, Safari/WebKit, hardware GPU or audio-device checks were performed.
- The replay test uses the supported next-day flow (rewriting the stored `revealDate` and reloading) because the UI does not offer a second in-place draw before the stored date changes.
- `tests/visual/shard-plan.json` keeps its CI-measured weights; the added replay test lives in the already-registered spec and the weights should be refreshed from the next green Visual QA timing artifact rather than local timings.
- Temporary probe files were removed; the tracked historical `app/lucky-card-reveal.js.orig` is untouched.

### Files changed in this follow-up
- `app/lucky-card-reveal.js` — shared lighting constants, owner-approved final-impact timestamp alignment and reduced-motion canvas gating.
- `__tests__/lucky-card-reveal-presentation.test.js` — guard assertions for shared constants, overlay style spreads, timestamp alignment, `preserve-3d` and reduced-motion canvas gating.
- `tests/visual/lucky-card-reveal-vfx.spec.ts` — reduced-motion zero-canvas/zero-context, replay and three-tier/Premium rendered-depth/plasma/kick/reflection coverage.
- `specs/327-lucky-card-reveal-depth-realism/spec.md`, `plan.md`, `tasks.md`, `evidence/measurements.md` — follow-up specification, plan, tasks and evidence.
- `memory-bank/activeContext.md`, `techContext.md`, `progress.md` — follow-up context, technical facts and progress.

## Remaining work

- PR #2220 is open, regular, non-draft and unmerged; the owner-directed reviewer follow-up repairs (including the marker-bound face fix) are included in the branch and pushed for a refreshed current-head six-category report.
