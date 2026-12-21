# Technical Context

## Lucky Card Reveal magical plasma capture (Spec 329; 2026-12-21)

- **Live-frame capture geometry:** once per `renderCanvas` frame, `readCardMetrics(cardRef.current)` reads the live card box/centre and `readProjectedCardWidth(liveMetrics.w, cardFlipRef.current)` supplies the projected width; the same frame feeds strike lighting and capture geometry. `plasmaPerimeterPoint(progress, frame)` maps normalized clockwise perimeter progress onto the live rounded-rect card via `buildCardPerimeterPolyline` / `cardPerimeterPointAtAngle`, so attachments follow the card through movement and collapse toward the edge when the card turns edge-on. `PLASMA_CAPTURE_SITES` holds 12 clockwise perimeter sites from top-left; capture progress is `clamp01((completedBeforeHit + smoothstep(0.4, isFinalHit ? 0.6 : 0.64, hitLocalTime)) / totalHits)`.
- **Gather:** `drawPlasmaGather` draws the bright plasma core with `plasmaCorePoint` outside the card silhouette (`reach = span * (1.36 - 0.55 * pull)`, span = 0.6 × min(w,h)), short ray/filament fan, an expanded rounded-rect orbital perimeter halo (clockwise flowing filaments split between background/foreground), and 2–4 probing tendrils whose tips are clipped outside the card with Liang-Barsky `clipSegmentEntry`. Strength scales with `gatherProgress = elapsed / finalContactAbs`, tier power and detail; it runs continuously through all pre-flip phases.
- **Capture:** `drawPlasmaCapture` draws for every gripped site a background/foreground hook coil, corner/edge curl fingers, contact glint and a taut curved tether to the beam-side core; tethers are bounded/clipped at an expanded card box so no segment crosses the card face. A perimeter thread and moving outline tracer grow with capture level; the final hit adds constriction rings collapsing onto the perimeter and a pulled-in core. `drawPlasmaCapture` also layers a `screen`-blended diagonal manifestation wash clipped to the live rounded card path: peak `(isFinal ? 0.17 : 0.12) * envelope`, window 0.8 s final / 0.34 s normal, skipped when near edge-on.
- **Timeline and handoff:** pre-flip Canvas milestones align with the existing Motion/audio contact (0.4 s) and flip (0.6–1.8 s) without changing Motion keyframes, hit counts (3/4/5) or lifecycle. `drawCaptureRelease` runs for the first 0.55 s after the post-flip window starts (residual outline, detaching tethers, edge sparks on both passes) before the unchanged `drawMoltenBurnout` and tier aftermath. Card artwork, `CardFinish`, DOM lighting markers (five `[data-card-lighting]` overlays), reduced-motion/fallback/context-loss gates and storage keys are untouched.
- **Audio sync:** `scheduleWebAudio` accepts an optional `ramp: { to, duration }` for gain automation. Existing cues retimed: impact `contact − 0.02` (seek 0.24, 1.2 s, fade 0.85), shake `contact − 0.03` (0.62 s, fade 0.35), lock `contact − 0.04` (0.85 s, fade 0.15), discharge at flip start (seek 1.45, 2.7 s, fade 1.5), snap `flipEnd − 0.62` (seek 0.6, 0.85 s, fade 0.25); post-flip arc unchanged. New local `plasmaCharge` cue `/sounds/lucky-card-plasma-charge.mp3` (Mixkit 904, 12.06 s, 375,465 B) joins the single fetch map, `createStandardHowls`, `requiredKeys`, Web Audio schedule (delay 0; ramp to tier peak 0.46/0.52/0.58 at final contact; hold; 1.6 s fade ending flip end + 0.4 s) and Howler fallback.
- **QA contracts:** structural guards in `__tests__/lucky-card-reveal-presentation.test.js` and `__tests__/reveal-audio-delivery.test.js` pin the new helpers, 12-site progression, bounded wash, live/projected tracking, release handoff, live-contact wrap origin, validated corner-site filter and audio schedules. `tests/visual/lucky-card-reveal-vfx.spec.ts` (19 tests × desktop/mobile-390/mobile-412 = 57) adds instrumented real-flow capture sampling (gather, contact, persistent progressive grip, pre-flip wash bounds/clearing anchored to detected flip rotation, final latch, same-frame projected-edge flip tracking, release anchored to reveal stage, stage timing) and a Web Audio schedule probe with prototype cleanup across all tiers; frames tolerate sparse software-rendered mobile sampling. No impact-map/shard-weight/baseline changes; temporary samples were removed.
- **Review repair facts (PR #2224):** `drawElectricalStrike` derives `wrapStartAngle` from the live contact in rotated ellipse space and pins the leading wrap point to the contact; `drawCaptureRelease` iterates `PLASMA_CAPTURE_CORNER_SITES = PLASMA_CAPTURE_SITES.filter((site) => site.corner)`; the legacy fallback comment correctly names unrecognized tiers; the visual sampler records `projected` and `fgProjectedRing` and asserts same-frame energy > 200 around projected edges at `flip >= 25°`, `projected <= 0.7`.
- **Verification facts:** final clean build `.next` 422,769,844 B + `public` 43,543,123 B = 466,312,967 B (444.711 MiB < 495 MiB); focused Vitest 31 tests PASS; `tsc --noEmit` PASS; full production Playwright reveal spec 57/57 PASS (5.8 min, 2 workers, no retries); adjacent reveal specs 13/13 PASS; pre-submit gate PASS. Evidence: `specs/329-lucky-card-plasma-capture/evidence/measurements.md` plus 6 tier/viewport JPEG contact sheets (1,047,007 B). Limitations: `11253.mp4` unavailable; headless Chromium software rendering only; no audible audio check. Shard weights are stale after the added tests; refresh from the next all-green full-suite timing artifact.

## Lucky Card engraved metal collectible family (Spec 328; 2026-12-21)

- **Front asset contract:** all 11 mapped fronts in `app/lucky-card-content.js` are `560x810` PNG/WebP/AVIF with a transparent rounded silhouette (`r=32`), shared recessed art aperture at `(18,26)` sized `524x746` (`r=15`), tier metal chassis (Standard bronze/copper, Premium silver/pewter, Flagship gold), corner ticks and bottom hallmark `LUCKY PICK CANADA · SERIES 1`. Outputs live at the existing paths; card back `IMG_20260728_220305_112042.*` is unchanged. Offline generation uses existing devDependency Sharp and locally rendered Cinzel/Playfair text for the rebuilt Golden Pick; no runtime dependency, script or preloader was added.
- **Reveal material contract:** `CARD_SIDE_METAL` gives the 7 edge slices dark tier-metal gradients (outer slices keep bright tier rims); `CARD_METAL_SURFACES` gives both face frames the same dark tier body (so failed artwork never exposes a slab); `CARD_BACK_ART_STYLE` fits the untouched 512×512 back's visible `[101,44]-[410,466]` card to full body width with narrow metal rails. `CardFinish` adds `brushed`, `engrave`, `rim-light`, `metal-sweep` and `metal-rim` layers (`data-card-finish-layer`, `data-card-metal-face`), leaving existing gloss/specular/bevel/glint/tier-bloom layers. All cards use `data-card-frame="polish"` and `data-card-surface`; no Coast-to-Coast styling bypass remains.
- **Reveal choreography contract:** stored/revealed non-generating flip wrapper renders statically at `rotateY(180deg)`. The existing `useAnimate` sequence keeps all timing/audio constants and adds a 0.3 s pre-impact anticipation coil whose kicked axes (`y: finalKickY * 0.22`, `x/rotateY: 2.4 * knock`) stay on the final kick's side of rest, same-sign throw (`x 2.5`, `rotateY 3.2`, `y -60`, `scale 1.085`), off-axis flip tumble (`rotateX [0,6,2.5,0]`, `rotateZ [0,-2,1.1,0]` over 1.2 s), `data-card-shadow="contact-core"` lift/land shadow, and back/front traveling metal sweeps plus rim highlights that return to opacity 0. Five `[data-card-lighting]` overlays, two Canvas 2D passes, adaptive graphics, reduced-motion gating (zero canvases, static overlays) and fail-open paths are unchanged.
- **QA contracts:** `tests/visual/impact-map.json` has a narrow card-asset rule (11 fronts + back) selecting `lucky-card-reveal-vfx.spec.ts`; `__tests__/playwright-smart-scheduling.test.js` pins that selection. `tests/visual/lucky-card-reveal-vfx.spec.ts` now has 17 tests × 3 projects covering all 11 actual stored renders, silhouette/back-fit/no-backing/failure fallback, 360 px layout, depth/core shadow/sweep/rim, reduced motion, replay and tier lighting/kick. Its tab hide/show test waits for computed card filter to leave `none` before the synthetic virtual-time jump so audio re-anchoring cannot race the test hide. All 11 front formats are checked by Sharp in `__tests__/lucky-card-reveal-presentation.test.js` for geometry, alpha bounds, size caps and tier metal chroma.
- **Verification baseline:** final local production run 51/51 reveal tests PASS, adjacent reveal selection/daily-limit 13/13 PASS, focused Vitest 4 files / 72 tests PASS, `tsc --noEmit` PASS, clean build `.next` + `public` = 465,391,698 B (443.832 MiB < 495 MiB), 360 px probe `scrollWidth 360` with card 280×405 at x=40. See `specs/328-lucky-card-metal-collectibles/evidence/measurements.md`.

## Lucky Card Reveal focused follow-up (Spec 327; 2026-12-20)

- **Shared lighting constants:** module-scope `ELECTRIC` feeds both Canvas and DOM consumers; `CARD_PLASMA_GRADIENT_STOPS` + `ELECTRIC` build `getCardPlasmaLightStyles`; `CARD_LIGHT_OVERLAY_BASE_STYLE`, `CARD_LIGHT_OVERLAY_STYLE`, `LIGHT_FLOOR_ELLIPSE_SQUASH = 0.26`, `CARD_LIGHTING_KEYFRAMES` and `CARD_LIGHTING_FADE_AFTER_FLIP` are shared by DOM overlays/sequence and Canvas drawing. Computed gradient strings, colours, timings and keyframes are unchanged; duplicate Canvas blue literal now uses `ELECTRIC.blue.join(', ')`.
- **Final-impact timing alignment (owner approved):** `finalContactAbs = finalHitStartTime + HIT_CONTACT_OFFSET` and `FINAL_IMPACT_DURATION = 0.2` define the impact end; `flipAbsTime = finalContactAbs + FINAL_IMPACT_DURATION` starts the throw. This keeps the impact end and throw start bit-identical, so Motion's `eraseKeyframes` no longer removes Premium/Flagship final-impact kick keyframes when the 4/5-hit timeline end (one ULP over `finalHitStartTime + 0.6`) exceeds the throw start. All timing constants, durations, easings and timelines remain unchanged (difference < 1e-15 s); Standard behavior is unchanged.
- **Browser regression contracts:** reduced-motion test asserts five overlays `<= 0.01` with no rise, zero canvas elements added (both reveal canvases render only while `isGenerating && !shouldReduceMotion`), zero 2D context requests, zero canvases remaining, static shadow/reflection and single storage write, with no render loop; next-day replay test rewrites stored `revealDate` to yesterday, reloads to a clean baseline and completes a Premium second reveal (depth peaks, 180° flip, reflection, final overlays `< 0.1`, daily replaced, collection appended, one event); per-tier tests assert computed geometry, plasma angles 90°/225°/45° with identical stops, rAF kick direction/clear signal, final overlay return and reflection placement. Geometry checks measure computed `preserve-3d` on both flip container and edge stack, ordered slice matrix `m43` depths (`-3.4 .. +3.4 px`, span `6.8 px`) and back/front face separation/orientation (`-4/+4 px`, 8 px apart). The back and front faces are identified through their `back-plasma`/`front-plasma` descendants before checking `m43` depth and `m11` orientation, so swapped face transforms fail; the older Premium depth test uses the same marker-bound checks. Kick sampling looks back 500 ms before the first clearly flipped frame and requires brightness > 1.1, scale 0.85–0.99, authored sign and > 0.15x / < 1.3x target magnitude because Motion WAAPI sampling and software mobile frames are sparse; border radius and shadow/reflection heights are rem-responsive.
- **WebKit availability:** Playwright WebKit 27.2 (build 2405) downloads but cannot launch in this Freebuff host because GTK4/GStreamer/Pango/Cairo and other shared libraries are missing; `playwright.config.ts` has three Chromium-only projects and CI/QA checks forbid WebKit/Firefox entries. No WebKit/Safari verification was run or claimed.

## Lucky Card Reveal physical depth and realism (Spec 327; 2026-12-20)

- **3D card body:** still one card in `app/lucky-card-reveal.js`; wrapper around `cardFlipRef` now has `perspective: 1100px`; `CARD_THICKNESS_PX = 8`, `CARD_EDGE_SLICES = 7`; backface-hidden faces use `translateZ(4px)` and `rotateY(180deg) translateZ(4px)`; edge stack is `preserve-3d` with 7 `rounded-2xl` slices from `getCardEdgeSliceStyle` at `z = -3.4 .. +3.4 px` (tier-foil rim gradients on outer two, paper core on inner five). Middle slice computes as a 2D matrix at `z = 0` in Chromium.
- **Directional lighting helpers:** `getBeamKnockDirection(hitIndex)` returns knock vector for non-final hits; `getBeamLightDirection(tier)` returns `{ originX, originY, knockX, knockY, angle, frontAngle }` with Standard left-middle, Premium right-top, Flagship left-bottom; `frontAngle` equals `angle` because the front face's own `rotateY(180deg)` is cancelled by the container's final 180° flip, so the revealed front is not mirrored; `getCardPlasmaLightStyles(beamLight)` builds `back`/`front` linear gradients from those angles. `drawCardStrikeLighting` strokes `traceRoundedRectPath` on the foreground canvas (9 px + 2.4 px screen-blended gradient rim) and fills a beam-side radial halo plus elliptical floor pool on the background canvas using `readCardMetrics(cardRef.current)` live during strikes; on the final strike the foreground rim width comes from `readProjectedCardWidth(liveMetrics.w, cardFlipRef.current)` (flip container computed `matrix`/`matrix3d` `m11`, clamped to `CARD_THICKNESS_PX = 8`) while the background halo/floor pool keep the card box.
- **Motion overlays:** all pushed onto the existing `animate(sequence)` in `app/lucky-card-reveal.js` (no new clock): `back-shade`/`front-shade` (dur 1.2 s at `flipAbsTime`), `back-plasma` (contact to `flipAbsTime + 0.9`, keyframes `[0, 0.92, 0.72, 0]`), `front-plasma` (contact to `flipEndAbs + 0.45`, `[0, 0.9, 0.66, 0]`), `front-molten` (at `flipEndAbs`, `POST_FLIP_DISSIPATION`), `cardShadowRef` lift (dur 1.2 s at `flipAbsTime`). Initial prep resets card `x/y/scale/rotateX/rotateY/rotateZ/opacity/filter`, flip `rotateY`, every lighting overlay opacity and `cardShadowRef` (`opacity 0.5`, `scaleX/Y 1`) so repeated or interrupted runs start clean. Final impact uses `finalKickY = 18 + 6 * knockY` and flips its sign when `knockY < 0`, so Flagship (bottom origin) kicks upward while Standard/Premium keep their existing downward kick. DOM markers: `data-card-edge="stack"`, `data-card-thickness`, `data-card-edge-slice`, `data-card-shadow="contact"`, `data-card-reflection`, `data-card-lighting`.
- **Canvas layering:** unchanged two canvases (bg fixed `z -10` screen, fg fixed `z 30`); `strokeElectricalPoints` uses tapered `traceVariableRibbon` passes; post-flip rear arcs/sparks scale and fade with `depthScale = arc.behind ? 1.055 : 1`, `depthShiftY = arc.behind ? 3 : 0`, `sparkDepth = spark.behind ? 1.06 : 1`; front pass draws `cardSpill` over the bottom 44 % plus lower rim, tier floor pool in the behind pass, six `metalArcTemplates` with tier-dependent `metalArcSelection`, plasma glints in `drawRimFlow`/`drawPoolBand`.
- **Verification facts:** focused Vitest 9 files / 162 tests PASS (presentation guard 13 tests); `tsc --noEmit` PASS; Prettier PASS; clean production build 459,923,761 B (438.62 MiB < 495 MiB); production Playwright `lucky-card-reveal-vfx.spec.ts` 36/36 PASS (12 per project at `CI=1`); the depth test also asserts final `back-plasma` opacity `< 0.1` and Premium's back/front plasma gradients both 225deg. Chromium needs `bash scripts/setup-chromium-libs.sh` once per fresh workspace before Playwright runs. Evidence: `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`.

## Lucky Card Reveal electrical-plasma strike and molten-metal runoff (Spec 323; 2026-12-19)

- **Canvas architecture:** unchanged two-pass Canvas 2D in `app/lucky-card-reveal.js`: fixed full-viewport background canvas at `z-index: -10` with `mix-blend-mode: screen` (rear electric arcs/sparks and tier-colored `backPools` light spill), card at `z-index: 20`, fixed foreground canvas at `z-index: 30` (near electric arcs/sparks and all molten-metal bodies, highlights and contact shadows), controls at `z-index: 40`. No new renderer, timeline, preloader, asset or dependency.
- **Electrical identity:** `ELECTRIC = { deep: [22,108,242], blue: [14,165,233], cyan: [78,196,255], hot: [226,249,255], white: [255,255,255] }`. Pink (`217,70,239`) and tier-colored beam/ring code removed. Jagged `makeBoltPoints` paths redraw with flicker for pre-flip hits and post-flip arcs; `drawElectricalStrike` combines beams, wrap currents, branch tendrils, contact flare, directional sparks and expanding ellipse current bursts. Post-flip `electricArcs` selects 15/18/20 of 20 templates for Standard/Premium/Flagship (11 on condensed profile detail) with rear arcs at 0.04–1.25 s and 1.82–2.96 s; electrical energy fades 2.8–3.35 s. Existing timing constants are untouched (`TIER_HITS` 3/4/5, `HIT_DURATION 1.6`, `HIT_CONTACT_OFFSET 0.4`, `FINAL_FLIP_TIME 0.6`, `FINAL_FLIP_DURATION 1.2`, `FINAL_FLIP_END 1.8`, `POST_FLIP_DISSIPATION 4.2`, `FINAL_HIT_DISSIPATE 6.0`).
- **Molten metal:** `TIER_METAL` palettes: Standard bronze base `[198,120,62]`, mid `[226,158,90]`, hot `[255,221,176]`, deep `[88,42,18]`, shadow `[28,12,5]`; Premium silver/pewter `[190,196,202]` / `[222,228,234]` / `[248,251,255]` / `[62,68,76]` / `[14,16,20]`; Flagship gold `[238,166,50]` / `[252,198,82]` / `[255,242,188]` / `[104,54,8]` / `[30,14,2]`. Tier volume 0.96 / 1.08 / 1.24. `rimFlows` (right, left, top, bottom) draw gravity-weighted tapered ribbons with bloom, shadow, deep/body gradients, sheen, hot seam, specular and flow-front bead; `drawPoolBand(material.pools)` merges five bottom pools into one full-width band (`u -1.04..1.04`) with edge rounding, spill/shadow/deep rims, vertical body gradient, clipped radial lobe light, undercut shadows, curved sheen and hot seam; `drips` draw one (Standard) or two (Premium/Flagship) attached neck-and-bulb teardrop drips with pulse, sag/sway, bloom, shadows, body gradient, bulb glow and highlights. Linear elapsed seconds: cooling `smoothstep(2.05, 3.65, sec)`, fade `1 - smoothstep(3.5, 4.18, sec)`, zero by 4.2 s. `getGraphicsProfile().particleScale` drives condensed detail (`<0.9` ⇒ 0.72 sample/count detail).
- **Lifecycle:** idempotent transaction-guarded `executeRevealState(transactionId)` (one daily/collection write plus `unlockedCardsUpdated` event) and `finishReveal(transactionId)` (clears RAF/timers/audio state, sets generating false once). Click-time deadline timers: reveal `finalHitStart + FINAL_FLIP_END + 150 ms`, completion `finalHitStart + FINAL_HIT_DISSIPATE + 350 ms` (0 under reduced motion) act as the bounded fallback during audio preparation; the normal path re-anchors them to the actual animation start once audio preparation completes and calls `finishReveal` instead of restarting if a stalled preparation already hit the fallback. `handleRevealFailure` fails open: cancels RAF; if not revealed, sets one `failureTimerRef` for the remaining reveal deadline that reveals+finishes; if revealed, finishes immediately. Missing background or foreground contexts (`!bgCtx || !fgCtx`) and draw exceptions route to the same failure path. Post-flip `drawMoltenBurnout` reads `readCardMetrics(cardRef.current)` each aftermath frame and passes the same metrics to both fixed canvases so the material follows the card after the revealed countdown inserts and during page scroll, without changing pre-flip aim or seeded material progression. `reconcileRevealDeadlines` runs on `onVisibilityChange(true)`. `watchContextLoss` attaches to both canvases while generating. Reduced motion calls `executeRevealState` + `finishReveal` synchronously and skips RAF. Setup restores `isMountedRef.current = true`; superseded `motionSequence.dispose()` is deferred with `queueMicrotask` guarded by `motionSequenceDisposePendingRef` for Strict Mode; real unmount clears mounted/transaction, cancels RAF/timers/listeners and stops audio.
- **QA and shards:** `tests/visual/lucky-card-reveal-vfx.spec.ts` runs in all three projects (desktop 1440×900, mobile-390 390×844, mobile-412 412×915) with deterministic `crypto.getRandomValues` override after load before click (rolls 0.10/0.50/0.90 → first card `number-seeker` / `northern-lights` / `lucky-golden-pick`), samples both canvases at ~1.9 s and ~2.25 s post-flip using color classifiers (background electric > 50, foreground electric > 60, foreground metal > 180, painted > 350) with 2 px stride, and covers reduced motion, foreground-only 2D-context failure, held standard audio preload (2 s) for deadline re-anchoring, thrown canvas rendering exception, context loss before reveal (with late restore) and after reveal, plus once-only storage/collection writes and revealed-state axe AA; newer permanent regression tests cover audio held past the click-time fallback (release finishes once without restarting), post-flip foreground Standard metal bounds/centroid tracking the current card box after the countdown appears and after a 120 px scroll, and hidden-tab virtual-time reconciliation of the reveal and completion deadlines (`document.visibilityState`/`performance.now` overrides restored through cleanup); test globals, listeners and canvas prototype patches are restored in `test.afterEach`. `tests/visual/impact-map.json` has a reveal rule for `app/lucky-card-reveal.js` and `app/reveal/**` selecting `lucky-card-reveal-vfx.spec.ts`, `lucky-reveal-selection.spec.ts` and `crystal-ball-daily-limit.spec.ts`, plus an explicit `tests/visual/shard-plan.json` rule with `specs: []` so the scheduling plan never widens Visual QA to all 27 specs when a spec changes; all-non-rendering and unknown-helper changes remain fail-closed. `tests/visual/shard-plan.json` uses weight `178,540` ms (measured local 33-test three-project production run after adding the permanent regression tests; stats.duration 178,539.771 ms), keeping shard estimates 2,814,500 / 2,814,940 ms (ratio 1.0002 < 1.1); spec count is 27.
- **Verification facts:** initial PR #2212 run: full Vitest 169 files / 2,219 tests PASS (94.34 s), focused 6 files / 85 tests PASS, production Playwright new spec 24/24 PASS (2.3 m), adjacent reveal specs 13/13 PASS, dev Strict Mode smoke PASS. PR #2212 review follow-up (2026-12-19): focused Vitest 4 files / 65 tests PASS; `tsc --noEmit` PASS; Prettier PASS on changed supported files; clean production build 420,111,043 + 38,768,173 = 458,879,216 B (437.62 MiB < 495 MiB); production Playwright new spec 24/24 PASS (2.3 m, no retries; JSON duration 139,499 ms); temporary geometry and late-audio probes PASS; pre-submit gate PASS. Post-merge regression coverage (2026-12-19): three permanent tests added (11 × 3 = 33); production full spec 33/33 PASS (3.0 m; JSON stats.duration 178,539.771 ms), clean build 420,115,906 + 38,768,173 = 458,884,079 B (437.63 MiB < 495 MiB), shard weight 178,540 ms (estimates 2,814,500 / 2,814,940 ms, ratio 1.0002), focused Vitest 2 files / 50 tests PASS, `tsc --noEmit` PASS, Prettier PASS, pre-submit gate PASS. PR #2213 CI timeout repair (2026-12-19): impact-map shard-plan rule plus scheduling regression and animation-frame cancellation; focused Vitest 2 files / 51 tests PASS, `tsc --noEmit` PASS, Prettier PASS, selection 4/27 specs with shard estimates 317,000 / 275,540 ms, clean production build 458,884,190 B (437.63 MiB < 495 MiB), local performance check 0 findings, one-worker production reveal spec 33/33 PASS (4.5 m; two-worker run 30/33 with 3 unchanged pixel tests passing 6/6 serially). Evidence `specs/323-lucky-card-reveal-vfx/evidence/measurements.md`; temporary probes/captures not committed. Node 26 runtime correction and PR #2213 re-verification (2026-12-19): existing `scripts/bootstrap-node.sh` installed Node v26.15.1 into `$HOME/.local/node-v26`; validated `node`/`npm`/`npx` resolve through symlinks in the existing `$HOME/.local/bin` PATH entry (no switching hook or repository environment change). Fresh tool/login/interactive shells and the full documented startup chain stay on Node v26.15.1; under Node 26 focused Vitest 2 files / 51 tests, full Vitest 169 files / 2,220 tests (91.79 s), Prettier, `tsc --noEmit`, clean build 458,875,039 B (437.62 MiB < 495 MiB), one-worker production reveal spec 33/33 (4.4 m; 263,743.593 ms, 0 unexpected/flaky) and pre-submit gate all PASS.

## Lucky Meter percentage identity and Meteor Shower burn refinement (Spec 322; 2026-12-19)

- **Sound set and cue map:** remains 20 keys / 20 files (10 core, 10 celebration), 24 playable cues, 8 `REVEAL_CUE_SOUNDS`, 6-entry `getRevealCueSchedule()` and unchanged adaptive scopes (core 10, constrained 12, balanced/high 20, route opening 10). `percentageMotion` points to versioned `/sounds/lucky-meter-percentage-counter.wav` (old immutable-cache URL `/sounds/lucky-meter-percentage-motion.wav` removed) and `meteorBurn` points to `/sounds/lucky-meter-meteor-burn.wav`; `impactMeteor`, `meteorSizzle`, wheel/pour/vessel/writing/arrival and all Lightning/Fireworks mappings and layers are unchanged. Legacy `public/sounds/mixkit-meteor.mp3` stays on disk unreferenced; it leaves the Lucky Meter source set and tests. `app/lib/graphics/experiences.js` widest-scope gzip estimate recomputed with `zlib.gzipSync` to **3,927,277 B** for the 20 current files.
- **Percentage asset:** `public/sounds/lucky-meter-percentage-counter.wav` is now a genuine Mixkit **1053 “Ticking counter”** derivative (listing `https://mixkit.co/free-sound-effects/clock/`, source `https://assets.mixkit.co/active_storage/sfx/1053/1053.wav`, Mixkit Sound Effects Free License). Offline Chromium render: source offset 0.02 s, playback rate 0.62, 120 Hz high-pass, 5,000 Hz low-pass, 250 ms fade-in, 280 ms asset fade from 9.12 s, peak-normalised 0.86; mono 44.1 kHz 16-bit PCM, 9.400 s, 829,124 B, RMS 0.0288, zero clipped, SHA-256 prefix `29ec5de83154e098`. The filename is versioned because `next.config.mjs` serves `.wav` assets with one-year `immutable` caching; old `lucky-meter-percentage-motion.wav` is absent. `event-audio.js` keeps `percentage-motion` envelope `fadeInMs 260`, `fadeOutAtMs 9040`, `fadeOutMs 300`, 60 ms stop slack over 1,900–11,300 ms and calibrates cue volume **0.22** (was 0.18); no water recording remains in the Lucky Meter source docs/set.
- **Meteor burn:** `public/sounds/lucky-meter-meteor-burn.wav` is a genuine Mixkit **1326 “Fast ignition fire”** derivative (listing `https://mixkit.co/free-sound-effects/fire/`, source `https://assets.mixkit.co/active_storage/sfx/1326/1326.wav`, Mixkit Sound Effects Free License): source 0.00–0.68 s, 60 Hz high-pass, 4 ms fade-in, 220 ms fade-out from 0.46 s, peak 0.72; mono 44.1 kHz 16-bit PCM, 0.680 s, 60,020 B, RMS 0.1254, zero clipped, SHA-256 prefix `e57435bf4c73f51f`. It replaces the identified narrowband-ringing legacy `mixkit-meteor.mp3` (ringing ~1,222 Hz / ~877 Hz; ~721× / ~160× local prominence) while keeping `meteor-impact` rate 1.70/volume 0.50 and `meteor-finale-impact` rate 0.95/volume 0.68.
- **Audit outcomes:** Lightning complete sequence peak 0.8631, RMS 2.3 s 0.1835 / all 0.1671, zero clipped, active end 11.80 s, tail 0; opening strike 0.6705/0.1318, finale strike 0.8252/0.1749, thunder near/far/finale peaks 0.2481/0.1717/0.3054. Fireworks full tier peak 0.9245, RMS 2.3 s 0.0680 / all 0.0808, zero clipped, active end 11.95 s, tail 0; finale peak 2.66× red / 2.59× silver, finale RMS 2.3 s 2.05× red / 7.12× silver; crackle fade 11.30–12.00 s aligned to final visible spark. Both tiers retained unchanged after independent audit.
- **Percentage and reading measurements:** `percentageMotionOnly` peak 0.1893, RMS all 0.0056, onset 1.95 s, active end 11.25 s, longest below-0.003 gap 0.25 s, tail 0; body windows early 0.00607 / after-wheel-stop 0.00648 / before-settle 0.00608 RMS, pour starts 11.30 s with no percentage overlap; `readingFull` peak 0.4159, RMS all 0.0442, active end 19.90 s, tail 0; pour unchanged peak 0.3908 / active end 2.00 s / tail 0; Meteor pass peak 0.4215 / finale 0.7955; complete 12.10 s representative production-rule tier (12 ordinary entries/impacts + finale at 10.1 s) peak 0.8994 / RMS all 0.0775 / active end 11.40 s / tail 0; zero clipped samples in all 35 rendered production jobs. Evidence: 19 new owner audition previews plus linked unchanged Spec 320 pour preview (20 audition files; 21,186,120 B new + 460,844 B reused = 21,646,964 B) and `specs/322-lucky-meter-audio-refinement/evidence/measurements.md`; Spec 320 evidence retains historical detail with a supersession note.
- **Tests and docs:** source docs `public/sounds/lucky-meter-instrument-audio-sources.md` and `lucky-meter-cinematic-audio-sources.md` record provider/title/ID/URL/licence/edits; unit, playback, delivery, visual-helper/list and `tests/visual/lucky-meter-audio-mix.spec.ts` assertions updated without weakening tier/reading coverage. Prettier PASS on 20 changed supported JS/JSX/TS/JSON/Markdown files (4 other changed Markdown files were already Prettier-unclean at base and kept targeted); focused Vitest 9 files / 119 tests PASS (3.61 s); full Vitest 169 files / 2,216 tests PASS (60.51 s); `tsc --noEmit` PASS; production Playwright audio-mix 4/4 PASS (7.2 s, including new full-tier Meteor assertion); clean production build 457,699,504 B = 436.50 MiB (< 495 MiB); pre-submit gate PASS (445 Python tests; pre-existing unrelated hero-test advisory). No physical listening was possible; signal measurements do not prove subjective quality, owner audition is required; local Node v24.22.1 vs declared 26.x.

## Community Stories consistent time filter, compact activity and concise form (Spec 321; 2026-12-19)

- **Summary cache policy:** `loadStorySummary` in `app/lucky-stories.js` uses the existing KV cache-aside helper only for the All-Time summary (`lucky-stories-summary`, 60 s fresh + 300 s stale-while-revalidate). Rolling `hours` summaries are always computed fresh so aged-out stories cannot be served from a cached window snapshot. `invalidateStorySummaryCache` deletes both the All-Time key and the legacy `lucky-stories-summary:window=24h` key. `resolveSummaryCacheContext` accepts the OpenNext `{ env, ctx, cf }` shape via `ctx.waitUntil` and a top-level `waitUntil` helper.
- **Window guard:** `getLuckyStoryMap` computes the 24-hour cutoff once and filters both `recentStories` and feed `stories` against it in addition to the SQL `created_at >= now() - ($n::int * interval '1 hour')` predicates on counts, recent ranking and feed. `totalStories` and `allTimeProvinceCounts` keep their All-Time meaning; `provinceCounts` describe the active window.
- **Client freshness:** `lucky-map-of-canada.js` synchronously resets `summary.provinceCounts` (empty for 24h, `allTimeProvinceCounts` for All-Time) and `recentStories` in `changeTimeframe`, updates `activeHoursRef` only in `changeTimeframe` so superseded refresh callbacks are ignored even before React runs effect cleanup, scopes incoming `recentStories`/feed pages with `scopeRecentStories` and `isStoryWithinHours`, and filters rendered feed/activity with the server-aligned clock (`generatedAt` offset ref) plus a minute bucket on the stable `displayStories` `useMemo`. The reactions sync effect returns existing state when nothing changes. `summaryStatus`/`displayStatus` show loading and error states instead of confirmed emptiness while a timeframe or feed is pending or failed; delayed shared-story lookup uses the active timeframe and never pins an out-of-window story. `feedLoaded` advances by `pageStoryCount` (or raw page length). The province panel and Recent Canadian Activity show 24h-specific empty wording while All-Time wording and the all-time total statistic are unchanged.
- **Pagination contract:** `getLuckyStoryMap` always reads the live SQL feed page when `includeFeed && pageSize > 0` (never gated on cached `provinceTotal`), requests a bounded two-row lookahead, returns `pageStoryCount` from the first `pageSize` raw rows plus `generatedAt`, and sets `hasMore` only when the lookahead proves a further row exists (so a full final page does not advertise another page, while a defensive boundary-row filter cannot stall the next offset). When live All-Time rows prove the cached province count is too low, it recomputes the summary from the database and invalidates the KV cache before returning counts, cards and markers together. Empty/unconfigured payloads include `pageStoryCount: 0` and `generatedAt: null`.
- **Status overlay:** `MAP_STATUS_OVERLAY_STYLE` gives loading/error overlays absolute centring, width and z-index inline inside `.official-map-artwork`, so they remain visible and clipped inside the map artwork like `.map-empty-state` without changing `map.css`.
- **Compact activity:** `Recent Canadian Activity` keeps the `recent-activity-heading`, province `<section aria-label="<Province> recent stories">` groups, three-story `.slice(0, 3)` limit and server-side 39 maximum. Each entry is a native `button.map-activity-card[data-story-id]` (existing focus/hover/active CSS, no CSS change) calling `openStory(story)`, with first name, `createActivityPreview` (80-character ceiling plus `...`), relative date, `Read full story →`, inline compact padding and `minHeight: 44px`.
- **Form:** intro paragraph is shortened to `Luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences. Share a lucky moment that matters to you. Your story does not need to involve winning money or receiving a prize.`; visible label is `First name` while `input[name="name"]`, `required`, `maxLength="40"`, thirteen province options, story 20-600 limits, honeypot, Turnstile and `/api/lucky-stories` POST remain unchanged. Map introduction and starter-story disclosure are unchanged.
- **Tests:** `__tests__/lucky-stories-pagination.test.js` covers 24-hour SQL for counts/activity/feed, cutoff filtering, KV bypass for 24-hour/legacy keys, All-Time cache with OpenNext and top-level contexts, stale-summary live-feed reconciliation, raw-page cursor/`pageStoryCount` boundaries, full-final-page lookahead, mock cleanup, and stored-field preservation; `lucky-stories-refresh.test.js` checks summary refreshes keep `hours=24`; `lucky-map-refresh.test.jsx` checks superseded responses are ignored; `homepage-content-refresh.test.js` guards the shorter copy, `First name` label, compact activity markup and server-clock window guard; `tests/visual/map-marker-interaction.spec.ts` and `tests/visual/lucky-stories-pagination.spec.ts` cover timeframe agreement, empty 24-hour states, pending/error overlay visibility and artwork bounds, stale cached summary plus delayed All-Time response, delayed shared-story timeframe race, browser clock skew, raw-page cursor advancement, 39-entry/3-per-region compact activity with keyboard opening, 24-hour pagination and form contract. Mapped `tests/visual/button-experience.spec.ts` also passes. No visual baselines changed.
- **Local verification/limits:** after the second PR #2210 review follow-up, focused Vitest 7 files / 105 tests PASS; `tsc --noEmit` PASS; clean production build `.next` + `public` = 457,012 KiB via `du -sk` (446.30 MiB) / 457,620,526 B via `du -sb` (436.42 MiB), below 495 MiB; production Community Map Playwright specs 57/57 PASS across desktop/mobile-390/mobile-412 in one run (1.9m); pre-submit gate PASS. All 8 changed files already fail Prettier at base, so no whole-file formatting rewrite was applied. Local Node v24.22.1 vs required 26.x; Playwright fixtures are synthetic with no live DB/Turnstile/submission.

## Lucky Meter natural recorded audio refinement (Spec 320; 2026-12-18)

- **Sound set and cue map:** the Lucky Meter now uses **20 keys / 20 files** (10 core, 10 celebration), **24 playable cues**, **8 `REVEAL_CUE_SOUNDS`** (`wheelTurn`, `wheelStop`, `percentageMotion`, `messageWrite`, `sparkWrite`, `colourPour`, `vesselFull`, `numberArrival`) and a 6-entry `getRevealCueSchedule()` (`wheel-start` 1900, `percentage-motion` 1900, `wheel-stop` 6300, `colour-pour` 11300, `bowl-full` 13300, `number-reveal` 17700 ms). Removed keys/cues: `percentageTick` (five milestone accents), `number-depart`, `segmentOpen`/`segment-open` and `dockChime`/`dock-arrive`; deleted `public/sounds/lucky-meter-percentage-tick.wav`. Shared legacy files (`crystal-ball-leaf.mp3/.wav`, `chime-sound.mp3`, `electrical_arc.mp3`, `standard_electrical_arc.mp3`, `mixkit-magical-impact.mp3`) remain on disk for other owners.
- **Licensed replacements (Mixkit Sound Effects Free License, `https://mixkit.co/license/modal/sfxFree/`):** `lucky-meter-percentage-motion.wav` = Mixkit 3126 "Water flowing ambience loop" (20.00–29.40 s, 70 Hz HP, 250 ms in / 540 ms out from 8.86 s, peak 0.86; cue volume 0.18, timing unchanged); `lucky-meter-message-write.wav` = 2367 "Writing with a pen on paper" (0.00–0.80 s, 160 Hz HP, 5 ms in / 180 ms out from 0.62 s, peak 0.70; cue volume 0.12, rate 1, jitter 0.03); `lucky-meter-spark-write.wav` = 2369 "Writing scribble on paper" (0.00–0.68 s, 160 Hz HP, 5 ms in / 160 ms out from 0.52 s, peak 0.70; cue volume 0.20, rate 1, jitter 0.03); `lucky-meter-vessel-full.wav` = 1317 "Water bubble" alone (0.00–0.42 s + 40 ms silence, 100 Hz HP, 3 ms in / 180 ms out from 0.24 s, peak 0.72; cue volume 0.26); `lucky-meter-number-arrival.wav` = 930 "Bell of promise" alone (source 0.55–2.75 s, 4 ms in / 420 ms out from 1.78 s, peak 0.86; cue volume 0.48); `lucky-meter-meteor-sizzle.wav` = 3023 "Burning asteroide flyby" (0.95–2.15 s, 90 Hz HP, 12 ms in / 240 ms out from 0.96 s, peak 0.80); new `lucky-meter-lightning-strike.wav` = 2405 "Thunder strike in storm" (0.00–1.60 s, 4 ms in / 500 ms out from 1.10 s, peak 0.86; `impactLightning` points here); `lucky-meter-silver-burst.wav` = 2989 "Fireworks bang in sky" (0.17–1.02 s, 55 Hz HP, 3 ms in / 110 ms out from 0.74 s, peak 0.62). All shipped derivatives are mono 44.1 kHz 16-bit PCM WAVs; provenance/edits/cue map live in `public/sounds/lucky-meter-{instrument,cinematic,arrival}-audio-sources.md`.
- **Preserved architecture/tiers:** existing Howler sources, deferred celebration loading, `event-audio.js` cue layers, storyboard-derived schedule, component timers/guards, cleanup, reduced motion, hidden-tab/rollover/cancellation handling and adaptive scopes are unchanged. Scopes: core 10 keys/10 files, constrained 12 (core + `finaleBoom` + `fireworkBurst`), balanced/high 20, route opening 10/10; `experiences.js` widest-scope gzip estimate is `bytes: 4_249_008`. Workbench scene cues derive from `EVENT_CUE_LAYERS` (`colour-pour`, `wheel-start`, `spark-write`) and `WORKBENCH_HTML5_CUES` covers every catalogue scene cue from `LUCKY_METER_SOUND_SOURCES` (including `wheelTurn` for `reactive-crystal`); default panel cue is `wheelTurn`; no removed chime key remains in runtime or workbench. Visual timings, palettes, values, Milky Way/leaves/meter, Welcome voice and navigation are untouched; no visual baselines changed.
- **Measured evidence (Spec 320, 13 preview WAVs + `specs/320-lucky-meter-natural-audio/evidence/measurements.md`):** full reading peak 0.4159 / RMS 0.0445 / 0 clipped / active end 19.9 s / tail 0; motion-only peak 0.1407 / RMS 0.0089, longest below-threshold gap 0.25 s (final fade only); message write peak 0.0841 / RMS 0.0104 / active end 0.70 s; spark write 0.1395 / 0.0143 / 0.55 s; Meteor finale 0.7956 / 0.0853 / 1.65 s; Lightning opening 0.6705 / 0.1318, finale 0.8252 / 0.1749, sequence 0.8632 / 0.1836 / 11.8 s / tail 0; Fireworks red 0.3476 / 0.0565, silver 0.3564 / 0.0163 / 0.65 s, full tier 0.9245 / 0.0680 / 11.95 s / tail 0. Measurements do not prove subjective quality; owner audition is required.
- **Verification:** focused Vitest 9 files / 116 tests PASS; full Vitest 169 files / 2,201 tests PASS; `tsc --noEmit` PASS; clean production build 456,861,371 B (435.70 MiB < 495 MiB); production Playwright `tests/visual/lucky-meter-audio-mix.spec.ts --project=desktop` 4/4 PASS (8.3 s); `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python tests; pre-existing unrelated `__tests__/hero.test.js` advisory). Post-PR review repairs for PR #2209 removed the stale `playEventCue` dependency from `markSparkComplete`, derived Workbench scene/HTML5 cues from production layers, added a Spark-phase `spark-write` playback and hidden-tab cleanup test, and corrected the fireworks peak/RMS evidence wording; re-verified with focused Vitest 2 files / 49 tests PASS, `tsc --noEmit` PASS, Prettier PASS on changed source/test files and pre-submit gate PASS (445 Python tests). Spec 320 evidence path: `specs/320-lucky-meter-natural-audio/evidence/`; Spec 313 evidence remains untouched as the prior baseline.

## Resonance Card worker rendering (Spec 318; 2026-12-18)

- **Worker entry:** `app/lib/lucky-meter/resonance-still-worker.js` receives `{type:'render', width, height, quality, still, artwork, state}`, creates an `OffscreenCanvas(1200, 1500)`, calls `createLuckyMeterScene` in still mode, awaits artwork, applies state, calls `renderSettledFrame()`, transfers the frame with `canvas.transferToImageBitmap()`, disposes the scene and posts `{type:'done', bitmap, timings}`; it posts `stage` progress (`scene`, `artwork`, `render`, `readback`) and typed `{type:'error', code, message, detail}` messages mapped to existing card error codes (`webgl-unavailable`, `scene-create-failed`, `context-lost`, `render-failed`, `compose-failed`). It loads as a same-origin webpack chunk under the existing CSP (no blob worker).
- **Main orchestration (`share-card.js`):** `renderStillWithWorker` feature-detects Worker/OffscreenCanvas/createImageBitmap, renders production Cinzel banner lettering on a main-thread canvas and creates flipped unpremultiplied `ImageBitmap`s (`imageOrientation:'flipY'`) for the banner and prepared live artwork without mutating/detaching the shared live image, transfers them to the worker, draws the returned bitmap at 0,0 1200×1500, closes it, terminates the worker on success/error/abort/timeout, closes late bitmaps and releases bitmaps if transfer never happens. A spawned worker that errors before any message (script load failure) returns fallback so the compatibility main-thread still path runs; unsupported APIs also keep that path. `createResonanceCard` yields between bounded composition sections and returns optional `timings` (`stillMode`, `worker` timings, main phases) for measurement.
- **Worker-safe graphics:** `createTextureCanvas` in `meter-scene.js` uses a DOM canvas on the page and `OffscreenCanvas` in the worker; `createBannerEngravingCanvas()` exports the production banner drawing; still mode accepts `still.bannerText` bitmap (flipY=false, sRGB), allows OffscreenCanvas without `window`/`WebGLRenderingContext`, builds the environment once and skips constructing hidden plaque/colour-bar geometry/materials/textures while keeping empty named groups. Worker-reachable modules use `globalThis.window`/local `hostWindow` because webpack folds free `typeof window` guards in browser/worker chunks (`meter-scene.js`, `graphics-capabilities.js`, `stage.js`, `surface-density.js`). `graphics-capabilities.js` adds OffscreenCanvas probe fallback and cached `supportsOffscreenWebGL()`; `stage.js` measures OffscreenCanvas backing size at pixel ratio 1 while DOM measurement stays unchanged.
- **Measured result:** seeded production replay (Summer 15%, reduced-motion live scene): dialog +54 ms after click, longest post-click long task 62 ms, no worker-render timer gaps; worker scene 281.2 ms / artwork 0.1 ms / render 404.5 ms / readback 2764.3 ms / total 3450.7 ms; worker terminated 9036.7 ms; preview decoded 9192 ms; main `drawImage` 0 ms, `toBlob` call 0 ms + encode callback 71.4 ms, preview decode 53.7 ms. Expensive-readback regression wraps worker `transferToImageBitmap` with 2.5 s busy loops before/after the real call, emulates reduced motion and checks dialog/Close/Cancel latency, maxLongtask (<500 ms), maxRenderGap (<500 ms), worker termination and Home navigation; passes desktop/mobile-390/mobile-412 on final build (desktop probe open 47 ms, close 71 ms, cancel 80 ms, maxLongtask 97 ms, maxRenderGap 130.5 ms).
- **Tests:** `__tests__/lucky-meter-share-card.test.js` covers worker success/bitmap transfer/cleanup, typed worker errors, worker crash by stage, abort/timeout with late bitmap close, constructor/script-load fallback; `lucky-meter-share-card-still.test.js` covers still-mode env/skip/banner/OffscreenCanvas behavior; `graphics-capabilities.test.js` covers the OffscreenCanvas probe; `tests/visual/lucky-meter-resonance-card.spec.ts` tracks real worker creation/stages/termination, asserts no main-thread card WebGL context, tests worker context loss and Retry, cleanup/object URLs, compatibility fallback and expensive-readback responsiveness across desktop and mobile projects. Spec 318 evidence is written to `specs/318-resonance-card-worker-rendering/evidence/`; Spec 316 evidence is untouched.
- **Verification/limitations:** focused Vitest 4 files / 133 tests PASS; full Vitest 169 files / 2,195 tests PASS; `tsc --noEmit` PASS; Prettier PASS; fresh production build 454,779,641 B (433.71 MiB < 495 MiB after clearing accumulated local `.next/cache`); Playwright desktop 12/12 PASS (7.2 m), mobile-390/412 13 passed / 10 skipped after fixing one test-only stale-worker poll race (rerun all 3 projects PASS), fit 3/3 PASS, explicit SwiftShader mobile-390 fresh + boundary 2/2 PASS; `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python checker tests; pre-existing unrelated `__tests__/hero.test.js` advisory). Explicit SwiftShader expensive-readback test fails only on pre-existing live-meter main-thread frames (~4.1–4.5 s) under that config; default-config responsiveness passes all 3 projects. No physical device/hardware GPU/real share sheet; native share mocked; Node v24.22.1 vs 26.x.

## Resonance Card reliability (Spec 316; 2026-12-18)

- **Root cause and window:** the 15 s timeout expired during SwiftShader scene render/encode. `share-card.js` exports `RESONANCE_CARD_TIMEOUT_MS = 60000`; the dialog shows `Still preparing your Resonance Card…` after 15,000 ms without a percentage and keeps Cancel available. Measured baseline: 10.3–14.7 s unthrottled SwiftShader (scene 7.5–11.7 s, encode 2.5–2.9 s), ~5.3 s standard flags, 0.1–0.4 s fonts/assets; 4× CPU + SwiftShader reproduced timeout at ~15.236 s (scene disposed 12.383 s, `toBlob` started 12.403 s).
- **Typed errors:** `ResonanceCardError(code, message, { stage, cause })`; `describeResonanceCardError` maps environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still render, composition, PNG encode, timeout, File creation, preview URL and preview decode failures. Dialog error element carries `data-error-code`, `data-error-stage`, `data-error-detail`; state offers Retry and explicit Share as text with no auto fallback/close. Still mode forwards `onContextLost` and forwards frame-render exceptions through the optional `onError` callback (kept as the `render-failed` cause); late scenes and all hosts/leases/listeners are disposed.
- **Preview and sharing:** `decodePreviewImage(url, options)` requires `Image.decode()` when available and uses load/error events only when decode is unavailable; it verifies 1200 × 1500 and supports timeout/abort handler cleanup. One generated `File`/bytes feed preview, native share and Save PNG. Native image sharing requires `navigator.share` plus explicit `navigator.canShare({ files: [file] }) === true` and calls `navigator.share` synchronously from the activation; `shareDailyResult` image path returns truthful shared/cancelled/failed/unsupported outcomes with no clipboard/text fallback. Save PNG is always available and primary when sharing is unsupported or the capability check throws; Share as text is separate. Image failure keeps preview usable with no clipboard write; `AbortError` keeps preview open with no clipboard write. Shared text (`buildShareText`) still includes HEX; the card plaque meta and preview alt omit HEX while stored HEX remains internal for swatch/vessel/material/palette matching.
- **Verification infrastructure:** `tests/visual/lucky-meter-resonance-card.spec.ts` now writes only Spec 316 evidence (`card-real-spring.png`, `card-real-autumn.png`, `preview-phone-390.png`, `measurements.md`), verifies preview Blob SHA-256/size (captured at `URL.createObjectURL` because CSP `connect-src` excludes `blob:`) against the saved PNG, captures Canvas `fillText` by baseline to assert stored values and no visible HEX, and adds >15 s success, stage failures/Retry, File/preview failures, duplicate activation and cleanup/WebGL-context/object-URL tests. Desktop 10/10 passed (6.0 m); mobile-390/mobile-412 12 passed/8 skipped (4.4 m); fit audit 3/3 passed (43.6 s). Both specs remain registered in impact map and shard plan (non-card weights measured from the full green CI run 50252240934, head 78a4e3e; card scheduling weight 1,600,000 ms = 1,151,200 ms measured plus an allowance for its long desktop group and mobile tail; recorded-weight estimates balance at 2,598,900 ms / 2,602,100 ms with per-task simulations about 18.3 / 21.9 min after run 50291855182 passed shard 2 in 14.9m while the card shard hit the 25-minute limit); the cleanup test names and removes its `webglcontextlost` listener; no dependency, audio, sound, celebration, percentage/number or seasonal logic changes.
- **Limitations:** headless Chromium/software WebGL only; no physical phone, hardware GPU or real share sheet; native capability/support/failure/cancel branches use context mocks; local Node v24.22.1 vs required 26.x.

## Community Stories presentation (Spec 315; 2026-12-17)

- `toLuckyStory` (`app/lucky-stories.js`) exposes the first token of the sanitized `display_name` as both `firstName` and `displayName` for every row, including all twenty fixed starter IDs (1-4 and 6-21). Starter provenance remains `STARTER_STORY_IDS.has(storyId)`; creator note ID 5 remains `isCreatorNote` only. `shareStory` titles, descriptions and canonical story URLs are unchanged.
- The Community Stories submission-form paragraph in `app/lucky-map-of-canada/lucky-map-of-canada.js` lists the broader luck definition and states that winning money or receiving a prize is not required; form fields, thirteen options, limits, honeypot, Turnstile and POST behaviour are unchanged.
- Visual QA spec selection (`select-visual-specs.mjs`) ignores classifier-proven non-rendering paths only when at least one rendering path remains and the path does not match an explicit impact-map rule; explicit rules such as `app/api/oracle/**` still select their specs in mixed changes, while an all-non-rendering change set fails closed to all specs.

## Resonance Card sharing (Spec 314; 2026-12-17)

- **Architecture:** one production Three.js renderer (`app/lib/lucky-meter/meter-scene.js`) in opt-in `still` mode and one Canvas 2D chrome layer (`app/lib/lucky-meter/share-card.js`). The still uses an explicit 1200 × 1500 transparent surface, `getShareCardFraming()` (aspect 0.8, fov 32, wheel centre target 600/410, lip diameter 420 px, `lookY` derived from `METER_LAYOUT.wheel`), high-quality profile capped at `maxPixelRatio: 1`, production materials/environment/artwork reflection (PMREM size unchanged), hides `plaqueGroup`/`barGroup` and transient dust/stream/token/beam/number, applies the settled palette/colour/drain 1/vessel fill 1 state immediately, renders once via `renderSettledFrame()` and disposes everything. The live path is unchanged when `still` is absent. Canvas 2D never redraws the instrument.
- **Model and layout:** `share-card-model.js` is pure/frozen, validates and rejects malformed results, derives season from `dateKey` with `getSeasonForDateKey`, resolves exact season palettes and retired winter with `getPaletteForStoredColour`, keeps stored colour name/hex/light/texture/finish, Spark, percentage, tier and Lucky Number independent, maps a legacy colour to `selectedIndex = -1` without mutating palettes, and formats deterministic date/ordinal edition labels. `share-card-layout.js` owns fixed regions and floors: Spark 38→32 px/≤2 lines/940 px, colour name 42→32 px/304 px, percentage 64→48 px/136 px, tier 12→10 px/136 px, Lucky Number 96→64 px/210 px, season 20→14 px, date 13→10 px, URL 48→36 px, notice 11→8 px; helpers never ellipsize and return `fitted: false` when the floor overflows.
- **On-demand generation and sharing:** `ResonanceCardShareDialog.jsx` opens from both `DailyResonance.tsx` Share buttons, generates on open with an AbortController and 15 s timeout, reuses the live stage's prepared artwork bitmap (`prepareResource('lucky-meter', 'lucky-meter-artwork')` + lease) so the still does not decode a second AVIF copy, loads production fonts/assets in parallel, reads the WebGL canvas synchronously after the settled render into the 2D canvas, encodes PNG via `toBlob`, names it `resonance-card-YYYY-MM-DD.png`, and revokes object URLs on close/unmount. `share.js` extends `shareDailyResult(result, { imageFile })` to pass `{ files, title, text, url }` only when `navigator.canShare({ files })` accepts the file; text payload, `buildShareText`, `AbortError` cancellation (never copies text), non-Abort clipboard fallback and existing status labels/timer remain compatible; `saveShareFile` downloads the exact preview File.
- **Fallback contract:** any generation failure closes the dialog and invokes the existing text-share flow from `DailyResonance.tsx`; no generic or non-production card exists. Dialog closes/Escape during preparation abort generation, ignore late results and leave no `[data-resonance-card-host]` or WebGL context; focus trap/inert/return focus uses `app/lib/focus-trap.js`, controls are ≥44 px on phones, and the preview alt text includes season, percentage, tier, colour name/hex, Lucky Number and Spark.
- **Verification infrastructure:** `tests/visual/lucky-meter-resonance-card.spec.ts` (desktop/mobile-390/mobile-412; desktop-only seasonal test) includes the real Start → finish → Share → Save PNG journey in fresh browser contexts with empty Local Storage, fixed midday date and deterministic production draws (four seasons on desktop; Spring on mobile-390, Summer on mobile-412), asserting stored reading, visible percentage/tier, preview alt text, 1200 × 1500 PNG, distinct hashes and no carryover. Seeded fixtures cover seasonal/boundary readings, including 5% / 5 only as an internal boundary test (never a production default, primary preview or evidence card); other tests cover native share/cancellation/unsupported/non-Abort/clipboard branches, forced `toBlob` failure fallback, close-during-preparation and touch/phone layout. A custom `Date` override is used (not `page.clock`, which hung `toBlob`). `lucky-meter-resonance-card-fit.spec.ts` runs the real-font audit over 30 Sparks/48 colours/96 percentages/3 tiers/50 numbers/4 seasons/dates/URL/notice. Both are registered in `tests/visual/impact-map.json` and `tests/visual/shard-plan.json` (card weight 680,000 ms after the real-flow correction, fit 55,000 ms; 26 specs total).
- **Measured facts (2026-12-17):** four real Start-to-Share visitor cards from fresh contexts with empty storage: Winter 73% / 16 Evergreen `#145A32` Spark 8, Spring 71% / 45 Blossom Blush `#D4809A` Spark 23 (also the 390 px phone preview), Summer 15% / 26 Wildflower Gold `#E0B23C` Spark 9, Autumn 19% / 12 Maple Red `#A83232` Spark 24; stored result, preview alt text and downloaded PNG matched exactly and all hashes were distinct. Six evidence cards total (four real-flow + retired-winter fixture `card-winter.png` + High 100/50 fixture `card-high-100.png`), all 1200 × 1500, banner top 153 px, lip diameter 420 px, wheel centre target (600, 410), visible vessel foot base y=770 px (projection ≈782), palette strips within 13.8 RGB. The 5% / 5 fixture remains only in automated tests. Desktop real-flow 1 passed (1.4 min); mobile-390 + mobile-412 real-flow 2 passed (31.7 s). Full Vitest 169 files / 2,129 tests; production build 497,264,129 B (474.23 MiB) after removing `.next/dev`; limitations: SwiftShader still generation ~8–13 s vs 15 s timeout, no physical phone/OS share sheet, 4 px vessel-foot pixel offset; details in `specs/314-resonance-card-sharing/evidence/measurements.md`.

## Lucky Meter reading audio (Spec 313; 2026-12-17; extends Spec 312)

- **Sound set:** 21 keys / 22 files — 11 core keys / 12 files (`wheelTurn`, `wheelStop`, `percentageTick`, `percentageMotion`, `segmentOpen` MP3+WAV fallback, `colourPour`, `vesselFull`, `numberArrival`, `dockChime`, `arrivalWind`, `arrivalRustle`) and the 10 celebration keys. Seven mono 44.1 kHz 16-bit WAV reading derivatives live in `public/sounds/`: six from real Mixkit recordings (Spec 312: wheel-turn 4.400 s, wheel-stop 0.340 s, percentage-tick 0.360 s, colour-pour 2.000 s, vessel-full 0.700 s, number-arrival 2.200 s) plus `lucky-meter-percentage-motion.wav` (829,124 B, 9.400 s, peak 0.560, RMS 0.10079, zero clipped), processed offline with deterministic seed `0x5eed2936` from the shipped Mixkit 2936 tick derivative as a band-limited granular overlap-add glass/crystal bed with movement-energy shimmer. Provenance, licence, edits and metrics are in `public/sounds/lucky-meter-instrument-audio-sources.md`.
- **Cue map and beat schedule:** `percentage-motion` starts at `PERCENTAGE_START_MS` (1,900 ms) with rate 1, volume 0.13, 260 ms fade-in, fade-out at +9,040 ms over 300 ms; the existing 60 ms stop slack ends it exactly at 11,300 ms. `getRevealCueSchedule()` has 12 entries; `getPercentageCueSchedule()` remains the five accents at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms with unchanged rates/volumes. `number-depart` remains `percentageTick` rate 1.34 / volume 0.16; `EVENT_CUE_NAMES` has 32 playable cues and `REVEAL_CUE_SOUNDS` lists seven reading keys. Storyboard anchors, `segmentOpen`/dock/arrival cues, Meteor/Lightning/Fireworks cues and visuals remain unchanged.
- **Lifecycle:** `DailyResonance` keeps `sequenceGenerationRef` and mounted guards, tracks live reading instances in `readingSoundInstancesRef`, and fades/stops them via `stopReadingAudio(fadeMs = 120)`. `readingEnvelopeTimersRef` holds reading-layer envelope timers and is cleared by `stopReadingAudio` and unmount so hidden tab, rollover, replacement, cancellation and unmount cannot fire stale envelopes; event/arrival timers remain in `audioStopTimersRef`. Hiding the tab fades/stops active reading audio and sets `readingAudioSuppressedRef`; the next reading resets suppression. Unloaded/failed/throwing layers are skipped/caught without blocking visuals. `getLuckyMeterEntrySoundKeys()` returns 21 keys for capable plans and 13 keys for constrained/Save-Data/slow/intent plans (`...CORE_SOUND_KEYS`, `finaleBoom`, `fireworkBurst`); route preparation loads 11 opening keys / 12 files. `experiences.js` declares the widest scope's gzip-compressed transfer estimate as 4,313,415 B; `WORKBENCH_HTML5_CUES` derives `colourPour` and `dockChime` from `LUCKY_METER_SOUND_SOURCES`.
- **Offline measurements (Chromium OfflineAudioContext, 48 kHz stereo, production map):** motion-only peak 0.0728, body windows 0.0117–0.0148 RMS, before-start/after-settle 0 RMS; percentage-only five accent windows 0.0207–0.0254 RMS / peaks 0.1383–0.1982, total peak 0.1982; longest below-0.003 RMS interval over 1.90–11.30 s is 0.25 s at 11.05–11.30 s (the intentional final fade), versus Spec 312 baseline 1.95 s (8.00–9.95 s) and zero-RMS valleys at 6.72–7.70 / 8.20–9.90 / 10.50–11.25 s. Full 20.2 s reading: peak 0.4124, RMS 0.0466, onset 1.90 s, active end 19.90 s, 0 clipped; wheel body 0.07007, detent 0.03005, pour body 0.04434, vessel full 0.02049, arrival 0.09001; landing+pour peak 0.2566; post-vessel and pre-arrival gaps 0 RMS. Evidence previews and the full table are in `specs/313-lucky-meter-percentage-motion-audio/evidence/measurements.md`; Spec 312 evidence remains preserved. Limits: no physical speaker/subjective listening or real-handset thermal test was possible in the headless VM; automated renders and tests only.

## Accessibility monitor scan rejection (Spec 311; 2026-12-16)

- `.github/scripts/accessibility-monitor/scan.mjs` `navigate()` captures the final `page.goto()` response on every attempt (including the single retry for `ERR_ABORTED`/`Timeout`/`net::ERR_` errors), checks `response.status()` after redirects, and throws `Navigation returned HTTP <status> for <url>.` when the final status is 400 or higher. After `document.fonts?.ready` and the 250 ms settle delay it evaluates `document.querySelector('#__next_error__') !== null` and throws `Navigation rendered the Next.js error document #__next_error__ for <url>.` even on HTTP 200.
- Both rejections throw inside `navigate()` before `applyState()` and `new AxeBuilder(...)`; `scanJob()` catches them into the existing `failed` result shape (`reason`, `durationMs`, scan identity, `violations: []`). Because `index.mjs` adds only `scanned` keys to `scannedKeys`, `diffFindings()` retains previous findings for failed pages as `unverified`/`nextState`.
- `__tests__/accessibility-monitor.test.js` exercises the real `scanPageInventory()`/`navigate()` path with `vi.mock()` only for `playwright` and `@axe-core/playwright`; the fake `page.evaluate` runs the real DOM predicate against jsdom. Axe tags/exclusions, page inventory, viewport coverage, workflow schedule/triggers and application files are unchanged.
- Issue #2191 evidence: desktop `/lucky-meter` in run 3 reported `document-title` and `html-has-lang` on `#__next_error__`; the one-off runtime cause is not established. The repaired scanner classifies HTTP/Next.js error results as failed scans instead of accessibility findings.

## Prettier and Tailwind CSS class sorting (Spec 308; 2026-12-16)

- Root formatter dependencies are exact `devDependencies`: `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1`. They are development-only and do not affect production runtime or build output.
- `.prettierrc.json` sets `singleQuote: true`, registers `prettier-plugin-tailwindcss` as the last (only) plugin and sets `tailwindStylesheet` to `./app/globals.css`, resolved relative to the configuration file.
- `app/globals.css` is the Tailwind CSS 4.3.5 v4 entry point: it declares `@config "../tailwind.config.js";` and `@import "tailwindcss";`, is imported by `app/layout.js`, and compiles through `@tailwindcss/postcss@4.3.5`.
- `.prettierignore` excludes `pnpm-lock.yaml` and generated build, coverage and browser-test outputs (`.next/`, `.open-next/`, `coverage/`, `test-results/`, `playwright-report/`, `blob-report/`); Prettier also respects `.gitignore`.
- Verified behavior: a temporary TSX fixture with unsorted classes was sorted with project theme utilities in Tailwind order, a default-Tailwind control differed, a missing stylesheet failed with `ENOENT`, and a second format pass produced no changes. The fixture was removed.

## Lucky Meter fixed pointer, dimensional polish and event audio (Spec 310; 2026-12-16)

- **Pointer:** `METER_LAYOUT.pointer` owns `leafScale: 0.2`, `leafPosition: [-0.92, -0.3, 0.24]`, `leafRotationDegrees: -45`, `leafTiltRadians: -0.1`; the wheel centre is `(0, 0.62)`, so the leaf centre is on the 225° ray at radius 1.30 outside the 1.06 rim. `meter-scene.js` builds a fixed `lucky-meter-pointer` root group (sibling of the wheel) with the shared `buildPointerLeafGeometry` leaf/shadow, six veins, curved arm, finial and collar in spout metals; `instrument-prototype.js` consumes the same layout pose. `LuckyMeterStage` CSS fallback keeps the pointer, arm (`lucky-meter-fallback__arm`), wheel and vessel visible when WebGL is unavailable.
- **Rendering:** contrast environment panels (`environmentIntensity 1.0`), richer polished/bronze/enamel finishes, lower-sheen glass/fill shaders with `uOpacity` 0.84 for non-selected chambers, selected rim `0.6 + rimGlow * 0.4` (idle `0.58 ± 0.06`), non-selected rim `0.14 + (1 - focus) * 0.06`, face light `1.85/1.55`; tier geometry, density ladder, 2.2 MP budget and 3× cap are unchanged.
- **Audio set:** 21 keys / 22 files (Spec 312 added six reading derivatives; Spec 313 above added the processed motion bed). The five trimmed celebration derivatives live in `public/sounds/`: `lucky-meter-meteor-whoosh.wav` (1.2 s), `lucky-meter-meteor-sizzle.wav` (1.63 s), `lucky-meter-silver-burst.wav` (1.25 s), `lucky-meter-firework-burst.wav` (1.45 s), `lucky-meter-willow-crackle.wav` (9.0 s). `impactLightning` points at `/sounds/electrical_arc.mp3`; `meteorBurn` uses `mixkit-meteor.mp3`; `mixkit-cinematic-impact.mp3` is no longer used by the Lucky Meter. Sources, edits, gains and measured mixes are documented in `public/sounds/lucky-meter-cinematic-audio-sources.md`; reading derivatives are in `public/sounds/lucky-meter-instrument-audio-sources.md`.
- **Cue timing:** meteor cues never reference `impactLightning`/thunder; lightning strike is immediate at 0.78 (finale 0.96); thunders are delayed with `THUNDER_DELAY_MS` near/far/finale = 260/980/320 ms and fade-in/fade-out envelopes at 0.26/0.18/0.32; `DailyResonance` suppresses only duplicate cues inside 160 ms and duplicate finale; silver burst rate 1.22 volume 0.58; finale boom = `finaleBoom` 0.82 + slowed `fireworkBurst` 0.72/0.26; willow 0.48. `cosmic-event-engine.js` launches the visible finale rocket at `finaleAt - 520 ms`, emits `firework-finale`, holds it until `finaleAt` then `finale-boom`, and dispatches plan beats/queued cues/finale in the painted-frame branch.
- **Offline measurements (Chromium OfflineAudioContext, 48 kHz stereo, production map):** Meteor pass peak 0.4386 / finale 0.7991; Lightning strike 0.7057 / finale 0.7928 / full six-strike+finale 0.7928 (0 clipped, active end 11.85 s, tail RMS 0.00019); Fireworks opening 0.4499 / finale with crackle 0.9245 / full 12 s tier 0.9245 (0 clipped, active end 11.95 s, tail RMS 0). Playwright `lucky-meter-audio-mix.spec.ts` owns the three-tier assertions.
- **Visual QA:** A17 spec covers the 3x phone, live density change and a constrained 2 GB/2-core/Save-Data 360×780 DPR 2 phone (live Three renderer, pointer hook 7.5, 12 chambers, no overflow, density ratio 0.95–2.1). Shard weights use local upper bounds: audio-mix 15,000 ms, A17 120,000 ms. `shard-plan.json` source durations are local next-dev runs until Visual QA replaces them.

## Spec Kit updater managed-output trust boundary (Spec 307; 2026-12-16)

The installed `.specify/integrations/speckit.manifest.json` records the exact managed Spec Kit integration files: six Bash scripts (`setup-plan.sh`, `resolve-template.sh`, `check-prerequisites.sh`, `create-new-feature.sh`, `common.sh`, `setup-tasks.sh`), the Python helper `markdown_sections.py`, five direct Markdown templates (`spec-template.md`, `plan-template.md`, `checklist-template.md`, `tasks-template.md`, `constitution-template.md`) and `.specify/.gitignore`. The scheduled updater also changes exactly `.specify/init-options.json`, `.specify/integration.json`, `.specify/integrations/generic.manifest.json` and `.specify/integrations/speckit.manifest.json`.

The trusted `update/spec-kit` maintenance exemption is a **closed 17-path allowlist** shared by `scripts/verify-speckit-task.sh` and `.github/scripts/qa_skip.py`. It does not accept directory or extension globs. A new upstream file, even one placed beside a current script or template, must be reviewed and added to both allowlists and their regression tests before the updater may change it.

The unchanged trust evidence remains mandatory: GitHub Actions bot PR author, same-repository `update/spec-kit` branch, non-empty complete changed-file list, matching GitHub changed-file count, valid head/base evidence, safe paths and rename/copy source validation. Arbitrary `.specify/` files, unlisted direct scripts/templates/manifests, nested paths, application changes, workflow files and `.docs/` content remain rejected.

The 2026-12-16 PR #2185 failure showed why `common.sh` must be in the explicit set: it is listed in the installed manifest and was changed by the scheduled updater, but the original allowlists omitted runtime integration scripts and templates. The report-level Governance category consumes the same Python helper; no independent exception exists in `pr_verification_report.py`.

GitHub Actions is the authorized project verification environment for this PR and must provide the executable shell, Python, application, OpenNext and browser results on the current head.

## Application stack

- **Framework:** Next.js 16.5.1 App Router, React 19.3.1 and TypeScript.
- **Runtime/tooling:** Node.js 26.x and pnpm 10.30.3, pinned through package.json.
- **Styling and motion:** Tailwind CSS 4, Motion for React, GSAP, Three.js and the existing Canvas 2D/WebGL rendering systems.
- **Database:** Neon PostgreSQL through @neondatabase/serverless.
- **Hosting/build:** Cloudflare Workers, built with the OpenNext Cloudflare adapter and deployed with the existing Wrangler configuration.
- **Cache:** OpenNext R2 incremental cache, D1 tag cache and the queue-backed cache integration configured in open-next.config.ts.
- **Payments and email:** Stripe Checkout and Resend.
- **Public-form protection:** Cloudflare Turnstile plus application validation, sanitization and rate limits.

## Lucky Meter preparation, finale and audio refinement (Spec 306)

- **Entry critical path.** `lucky-meter-audio` is the only resource with `entryCritical: false` in
  `app/lib/graphics/experiences.js`; `creativeResourcesFor` stably partitions derived resources so
  the Lucky Meter has 7 entry-critical resources (route, sky, four engine/font chunks, artwork) and
  1 deferred audio resource, and `resource-readiness-manifest.js` is version 8. Snapshots expose
  `entryCritical` per resource. `classifyEntryReadiness` in `entry-readiness.js` counts and rings
  only entry-critical resources; `ready` requires all critical resources settled and the route
  revealed. When the snapshot declares any deferred resource, hub state may remain `preparing`
  while that work stays pending/failed/skipped; legacy snapshots with no deferred declaration must
  still show hub state `ready`/`failed`. `LuckyMeterEntryTransition` exposes
  `data-entry-deferred-total/settled/pending/failed` and filters skipped labels through
  `isEntryCriticalResource` so deferred skipped audio never appears beside the critical-only skip
  count; `playEventCue` skips a Howler sound whose `state()` is known and not `'loaded'`.
- **Leaves.** `arrival-leaves.js` keeps 34 leaves in the lower band (`GROUND_FLOOR = 0.835`,
  `GROUND_CEILING = 0.955`), depth-sorted, flat foreshortening `0.5–0.66`, perspective size
  `0.78 + depth * 0.32`, rotation `±1.1`, stratified liftDelay `0–900 ms`, centre-out `driftSign`,
  `driftX 0.5–0.74`, pre-lift `slide 0.012–0.03`, `rise 0.6–0.8` (mobile `×1.04`),
  `holdFraction 0.52` and `ARRIVAL_LEAF_BOTTOM_EXTENT 0.46`. Airborne flutter uses
  `scaleY = 1 - 0.1 * sin(flutter) * airborne` (bounded 0.9–1.1, never flipping).
  `LuckyMeterArrivalLeaves.jsx` draws no ground pool/floor/strip/horizon at all; it draws a tight
  elliptical contact shadow beneath each leaf (fading over `progress / 0.14`) and blends `flatten`
  toward 1 while tumbling. Storyboard timing and lifecycle are unchanged.
- **Finale module and engine.** `app/lib/lucky-meter/firework-finale.js` owns palettes, opening
  burst tuning, `FINALE_SHELLS` (chrysanthemum gold 1700 @ `speedFactor 0.44`, `sizeScale 1.75`;
  white-gold core 600 @ 0.21 / 1.55; willow 850 @ 0.33 / 1.45 with trail 22, gravity 88, drag
  0.993; far gold 380 @ 0.24 / 1.2, depth 0.62, trail 10), `GOLDEN_RAIN_TUNING` (multiplier 1.9,
  curtain share 0.6, delay 0–750 ms, life 3700–4650 ms, gravity 108–158, drag 0.9945–0.9976, size
  2.4–6.8, brightness 0.55–1.1, trail 3), timing (`FIREWORK_FINALE_LEAD_MS = 5600`) and
  `getFinaleCrackleSchedule`. Fireworks get the expanded budgets (base high 130000 / balanced
  95000 / constrained 11000; `farLimit = round(base × (nearSurface ? 0.62 : 1))`; `nearLimit =
round(base × 0.5)`; max live particles 8800 / 5600 / 2200); meteor and lightning keep the
  original bases (high 44000 / balanced 24000 / constrained 11000; near-factor 0.6, near-limit
  0.65; max live 7200 / 4600 / 2200). `spawnBurst` applies its `fireworks.length > 9` live-burst
  cap only when `!spec.finale`; `spawnFinale` marks the four finale shells `finale: true` so
  still-burning opening bursts cannot suppress or starve them. `updateFireworks` iterates
  oldest-first and decrements the index on splice so the constrained cap keeps the flagship gold
  shell first. High/balanced simulation has zero dropped points; constrained stays ≤ 11,000 far
  points with no near surface/foreground.
- **Foreground layer.** `CosmicEventStage.jsx` renders the near canvas above every result UI layer
  at `z-[50]` plus inline `zIndex: 50` (content `z-20`, dock `z-40`, entry overlay `z-70`), far
  canvas `z-10`; it is `pointer-events-none fixed inset-0`. On the software-WebGL host the existing
  42/18 fps governor can mark `nearDead` and drop the near surface; high/balanced near-surface rain
  and z-layer ownership are verified by engine raw-buffer tests and the stage DOM test, not a
  physical GPU capture.
- **Crackle lifecycle.** When the fireworks finale spawns, the engine measures the actual last
  visible finale spark (`max` of delayed golden-rain, shell, willow, core, far-shell and ember
  lifetimes), clamps it to the stage duration, queues `firework-willow` at `+140 ms`, then queues
  non-playable lifecycle markers `firework-crackle-fade` at `max(cueAt, stopAt − 700)` and
  `firework-crackle-stop` at `stopAt = max(cueAt, min(duration, lastSparkEnd))`. After every
  painted step, `refreshFinaleCrackleSchedule` re-derives the last spark end from the live
  remaining rendered lifetime of the finale particles and embers and moves the pending fade/stop
  queued entries, then `dispatchFinaleCrackleCues` emits them only after that refresh, so slow
  frames (wall delta up to 120 ms, 64 ms particle paint cap) cannot fire crackle early or emit
  on a late raw callback before the paint updates; stage end stays the hard stop. Once the last
  spark disappears, its end is recorded once and the estimates freeze, so later empty paints do
  not drift to stage end. Dispatched timestamps are kept separately from pending estimates.
  Debug fields `finaleSparkEndsAt`, `finaleCrackleFadeAt`, `finaleCrackleStopAt`,
  `finaleCrackleFadeDispatchedAt` and `finaleCrackleStopDispatchedAt` expose the schedule and
  actual dispatch times. `DailyResonance.tsx` handles
  those markers before `isEventCue`, fades live `willowCrackle` instances from their live volume,
  stops them at the stop marker, fades/stops sustained audio on visibility hidden
  (`stopEventAudio(120)` while `stageActive`), completion, day rollover, Start and unmount, and
  clears `eventSoundInstancesRef`.
- **Audio mix.** `app/lib/lucky-meter/event-audio.js` has 26 playable cue names over 14 shipped
  recordings; lifecycle markers are exported constants excluded from `isEventCue` and
  `EVENT_CUE_LAYERS`. Measured offline against shipped assets: `finale-boom` = `finaleBoom`
  (rate 1, volume 0.95) + `fireworkBurst` (rate 0.72, volume 0.34) and `firework-willow` /
  `willowCrackle` volume 0.72 produce combined peak 0.9528, 2.3 s RMS 0.1489 and 6 s RMS 0.1398
  (below clipping; opening red peak 0.3684 / RMS 0.0789; silver peak 0.201 / RMS 0.0119).
  The Playwright audio-mix test builds its rendered layers from production `EVENT_CUE_LAYERS`,
  `LUCKY_METER_SOUND_SOURCES` and `WILLOW_CRACKLE_DELAY_MS`; only peak/RMS thresholds are local.
- **Visual scheduling.** `tests/visual/impact-map.json` maps `lucky-meter-audio-mix.spec.ts`
  under the Lucky Meter rule and a dedicated `public/sounds/**` rule (not the shared UI rule,
  so checkout/focus changes do not select it); `tests/visual/shard-plan.json` carries its
  10,000 ms entry; `__tests__/playwright-smart-scheduling.test.js` expects 24 discovered specs,
  audio-mix selection for Lucky Meter and shipped sound changes, and keeps it unselected for
  checkout/focus changes. Complete-entry capable/tablet tests click at the earliest actionable
  Start without waiting for audio, record live destination `data-audio-ready` at that boundary,
  and assert it settles to `"true"` by the end of the reading.

## Lucky Meter arrival gate (Spec 297)

- `components/DailyResonance.tsx` reads the entry phase from
  `app/lib/lucky-meter/entry-transition.js` (initial `getLuckyMeterEntryState`,
  then `subscribeLuckyMeterEntry`) and derives
  `entryCovering = !isCompact && phase === 'preparing'`.
- `arrivalVisible = isCompact || (arrivalReady && !entryCovering)` is the only
  switch for the leaves' `active`, the ring's `arrival` prop and the
  `ARRIVAL_TOTAL_MS` Start fallback. The entry layer, the readiness
  classification and the 340 ms fade stay authoritative for when the page is
  complete; the destination only avoids playing the introduction underneath
  them.
- Keep the route's `reportLuckyMeterEntryRoute` / `setArrivalReady` /
  `data-arrival-pending` path intact. Do not use the route reveal to end the
  entry: that would weaken the readiness gate.

## Lucky Meter grounded arrival and welcome voice (Spec 304)

- `app/lib/lucky-meter/arrival-leaves.js` keeps 34 leaves within `GROUND_FLOOR = 0.835` to
  `GROUND_CEILING = 0.955` with `PILE_LAYERS`/`FLANK_BANDS` bands and phone leaf scale `0.68`.
  `sampleArrivalLeaf()` returns the exact base pose for `age <= 0`, so the 2.8 s hold is
  pixel-identical; resting sway was removed while `swayPhase` remains for airborne wobble.
  Storyboard timings (2.8 s hold, 2.8 s breeze, Start delay) are unchanged. Spec 304 originally
  painted a foreground ground strip/pool; **Spec 306 supersedes that composition** with flat
  foreshortened leaves and tight contact shadows on an implied surface, with no drawn ground
  pool, floor, platform, strip or horizon (see Spec 306 above).
- Welcome voice: `public/sounds/lucky-meter-welcome-voice.wav` (24 kHz mono 16-bit PCM,
  1.568 s, 75,296 bytes, SHA-256
  `ae2d838492f61e8e743a2d4346af48773219fd03bcc9281c722ea65508a25cf8`), produced offline
  with Kokoro-82M v1.0 `af_heart` (Apache-2.0); provenance and licence are in
  `public/sounds/lucky-meter-welcome-voice-sources.md`. No remote TTS, paid runtime
  dependency or browser-native `speechSynthesis` is used.
- `app/lib/lucky-meter/audio.js` owns one lazy Howler sound for the voice, outside
  `SOUND_SOURCES`, `LUCKY_METER_AUDIO_FILES` and the hub-readiness set.
  `playLuckyMeterWelcomeVoice()` resumes the shared Howler context synchronously from the
  click and resolves a boolean; load/decode/play failures warn and resolve false without
  rejecting, and failed loads are not cached so a later entry retries.
  `releaseLuckyMeterAudio()` stops and unloads the voice with the shared set.
- `app/lib/lucky-meter/entry-transition.js` fires the voice once per entry generation when
  `beginLuckyMeterEntry({ welcomeVoice: true })` is called; only committed click paths in
  `app/homepage/HomePage.js` and `components/ResourceReadiness.jsx` pass it. Pointerdown,
  hover, focus, cancelled presses, direct visits and Start never do, and the promise is
  never awaited. Document `pointercancel` handling in both components ends a cancelled
  entry when the cancel target is the overlay/body instead of the link.
  `LuckyMeterEntryTransition` remains presentation-only.

## Lucky Meter gold CTA sheen (Spec 292)

- The shared `.gold-3d-btn:not(.gold-btn-glow)::after` sheen still animates `background-position`
  for every gold CTA outside the Lucky Meter. The four Lucky Meter controls add `gold-sheen` and
  one `gold-sheen__clip` span.
- The span is `position: absolute; inset: 0; border-radius: inherit; overflow: hidden` and holds a
  260 % `::before` layer with the same 105 deg gradient. The layer moves from
  `translateX(-98.4615%)` to `translateX(36.9231%)` over 6 s ease-in-out, with holds at 0–58 %,
  58–88 % and 88–100 %. That is the same path as `background-position: 160% → -60%` at
  `background-size: 260%`.
- Do not put the transform on the shared pseudo directly. Its 260 % layer needs a button-shaped
  clip; a `clip-path` on the wide layer follows its own pill ends, not the button's, and differs at
  the ends. The clipped span is the exact form.
- The `prefers-reduced-motion: reduce` block sets `.gold-sheen__clip::before` to
  `animation: none !important; opacity: 0`, matching the shared `::after`. The focused guard uses a
  depth-counting CSS block helper so nested keyframe braces cannot truncate the check.

## Shared press feedback and button audio (Spec 287)

- The gold `.gold-3d-btn:active` is the visual reference: 2 px down, flattened shadow and a 60 ms
  transition. It keeps `transform` because the family's hover lift already uses it. Plain controls
  compose the separate `translate: 0 2px` property, so a button that already uses `transform` for
  centring (province markers, map cards) keeps its anchor. The generic rule excludes the gold, map
  and marker families so each keeps its own machined shadow; reduced motion replaces movement with
  a static darker filter and no transition.
- `app/lib/audio.js` owns the single preloaded button-click Howl (`pool: 1`).
  `playButtonClick()` stops the previous instance, cannot start twice inside 45 ms and resolves
  without rejecting on a blocked or failed play. `components/ResourceReadiness.jsx` is the one
  delegated capture-phase click listener and first-intent preloader; it ignores hover, disabled
  controls and `data-no-button-sound`.
- The recording is Mixkit “Light switch sound” (asset 2579), used under the Mixkit Sound Effects
  Free License (commercial website use, no attribution, no standalone redistribution). The
  committed WAV is a 0.153 s derivative; `public/sounds/button-click-audio-source.md` records the
  source page, direct asset, licence and processing.
- `app/lib/focus-trap.js` is the one modal contract: capture or accept the opener, focus the first
  control or an explicit initial target, trap Tab and focusin, mark background siblings `inert`,
  handle Escape and restore both focus and the previous inert state. Checkout, the map story form
  and the collection binder use it; the binder also owns `role="dialog"`, `aria-modal` and a named
  title.

## Lucky Meter resource preparation (Spec 288)

- `app/lib/resource-readiness.js` is still the one preparation hub. The single-resource seam is
  `prepareResource(id, resourceId, { priority })`, `getPreparedResourceResult(id, resourceId)`,
  `whenPreparedResource(id, resourceId)` and `invalidatePreparedResource(id, resourceId)`. They use
  the same records, retries and job slots as experience preparation; the stage leases a prepared
  texture with `leasePreparedResource(id, resourceId)`, which returns only an idempotent release
  function. The stage reads the payload from `prepareResource` itself and never owns the record.
- `imageIdentity` treats derivatives as widths, not one identity. `imageVariantWidth` reads a URL's
  declared source width, and the hub compares that with the candidate set's source widths; a
  `naturalWidth` value is only a fallback because the HTML Standard defines it in density-corrected
  CSS pixels. Reuse accepts a loaded derivative only when its URL matches exactly or its width is
  at least the requested width; a narrower file is never reported ready for a wider request. Both
  the resource shortcut and the cached experience snapshot revalidate the current selection, so a
  viewport or density increase prepares the wider file instead of returning the old record.
- The sky is `background: false`, registered as a 640/1024/1400 w candidate set with `sizes`
  `'100vw'`, and prepared by the existing press-time intent. The homepage no longer warms the
  640 w file at idle.
- `app/lib/graphics/adapters.js` decodes the artwork blob once and asks for
  `imageOrientation: 'flipY'`. Three.js ignores `flipY` for an `ImageBitmap`, so the adapter bakes
  the flip and reports `orientation: 'flip-y'`; `meter-scene.js` consumes the bitmap for both the
  texture and the environment map and sets `flipY = false` for it. The `Image`/`TextureLoader`
  fallback reports `image-element` and keeps the default flip, so orientation and visual quality do
  not change between the two paths.
- `app/lib/lucky-meter/audio.js` builds every `Howl` with `preload: false`; the hub's audio resource
  calls `prepareLuckyMeterAudio({ loadEventCues })`, which waits for real `load` events (Howler's
  `loaded` state) with a 100 ms `state()` backstop and a 30 s per-cue bound. `releaseLuckyMeterAudio`
  unloads the set and invalidates the `lucky-meter-audio` record, so a later preparation cannot
  inherit stale readiness. `DailyResonance` reports readiness from the hub snapshot through
  `data-audio-state`/`data-audio-ready`; Start only resumes the existing audio context on the
  gesture.

## Lucky Meter readiness lifecycle (Spec 300)

- Nothing time-based may replace a working scene. `components/DailyResonance.tsx` has no stage
  fallback timer; `LuckyMeterStage.jsx` has no `forceFallback`; `meter-scene.js` has no first-frame
  watchdog. A scene is created once per mount.
- The one readiness signal is a produced frame plus its presentation: the shared surface's `onFrame`
  starts a two-`requestAnimationFrame` hand-off, then `onReady`. The stage retires the complete CSS
  fallback only when the canvas host reaches full opacity; that poll has no elapsed bound.
- Genuine failures keep the complete CSS meter: WebGL unavailable, `createLuckyMeterScene` resolving
  `null` or rejecting, a frame exception, and context loss. A restored context re-announces only
  through a newly produced frame; a surface that was explicitly stopped stays stopped.
- Measured first ready on the software host: 13,051 ms at 390 × 844 DPR 3, 9,663 ms at DPR 1. Both
  exceed the removed 5 s and 3 s limits.

## Lucky Meter render path (Spec 289)

- `components/LuckyMeterStage.jsx` creates the scene after two `requestAnimationFrame` callbacks
  and a zero-delay timer. The two frames let the server-rendered composition commit before the
  scene's long creation task; cleanup cancels both frames, the timer and the scene. Strict Mode's
  first mount therefore never creates a WebGL context.
- `components/Aurora.tsx` keeps one 256 × 256 offscreen canvas per wisp colour. The sprite uses the
  original radial stops (alpha 1 / 0.4 / 0) and is drawn with `ctx.scale(w / 128, h / 128)` and
  `globalAlpha = opacity`; this is the same geometry and falloff as the old per-frame gradient. The
  Aurora backing store is capped at ratio 1 because the layer is four soft, low-frequency bands;
  the other canvases keep their own ratio.
- `components/DailyResonance.tsx` loads `CosmicEventStage` and `LuckyMeterSkyWriting` through
  `next/dynamic` with `ssr: false`. Both mount only after Start, so their chunks are not part of the
  arrival bundle. The initial route scripts measured 496 KB after the split (521 KB before).
- The scene's renderer facts are unchanged: 136 draw calls, 128,612 triangles, 19 programs,
  528 × 694 canvas, MSAA 4×. The arrival timing, leaves, Start gate and audio are unchanged.

## Legacy client polyfills (Spec 290)

- The repository has no Browserslist configuration, so Next.js 16.5.1 compiles for
  `MODERN_BROWSERSLIST_TARGET` (`chrome 111`, `edge 111`, `firefox 111`, `safari 16.4`) from
  `next/dist/shared/lib/modern-browserslist-target.js`.
- `next/dist/client/app-globals` requires `next/dist/build/polyfills/polyfill-module` on every App
  Router route. `next.config.mjs` replaces only Next.js's own module with
  `app/lib/polyfills/polyfill-module-replacement.js`; the separate legacy `polyfills` entry and the
  `fetch` polyfill remain.
- `NormalModuleReplacementPlugin` tests the unresolved request, which is
  `../build/polyfills/polyfill-module`. The pattern accepts only that specifier and a
  `next/dist/build/polyfills/` path, so another package's `polyfill-module.js` cannot match.
- The module also installs `URL.canParse`, which needs Chrome/Edge 120, Firefox 120 or Safari 17.4
  and is therefore above the target. The replacement keeps that one polyfill (127 B) and nothing
  else; the other methods are native in the target browsers.
- Do not use `webpack.IgnorePlugin` for this module: it leaves a runtime
  `require('../build/polyfills/polyfill-module')` that throws and stops hydration.
- `__tests__/legacy-polyfills-config.test.js` guards the plugin scope and the kept `URL.canParse`
  polyfill. Adding a Browserslist configuration below the modern target requires removing the
  replacement and its test.
- Lighthouse 13's legacy detector has no `URL.canParse` signature in
  `core/lib/legacy-javascript/polyfill-module-data.json`, so the kept guard does not restore the
  legacy-JavaScript audit.

## Graphics capability selection

- `app/lib/graphics-capabilities.js` is the one capability layer. `resolveRenderQuality` keeps the
  viewport path (3 MP backing-store gate, coarse-pointer DPR-3 gate, `deviceMemory >= 6`, the
  constrained floor) for every caller that does not measure a canvas.
- A bounded 3D scene may pass `renderSurface` (its CSS width/height). That path is measured first
  and **always receives the complete `high` profile**: geometry, materials, the four-light rig,
  shadows, shaders, particles and effects never depend on screen category, pointer type, memory or
  core hints, or canvas size. The measured canvas selects only `maxPixelRatio`, the highest step of
  `1, 1.25, 1.6, 2, 2.5, 3` that fits the 2.2 MP budget, capped at the device ratio and 3. Only the
  Lucky Meter passes a surface today.
- `describeRenderBudget` names `surface`, `legacy-pointer-density` and `capability` on the viewport
  path and only `canvas-surface` on the surface path, and reports `gates.canvasSurface`. A zero-size
  canvas returns the caller to the viewport path. Density is resolved when a scene is created; a
  resize re-measures the buffer but does not re-resolve it.

## Lucky Meter live display density (Spec 301)

- `app/lib/graphics/surface-density.js` is the one live-density watcher, owned by the shared
  `createThreeStage` surface. `stage.js` starts it after creation and stops it in `dispose()` before
  the renderer is released; the public `resize()` and snapshot `resize` behaviour remain.
- It measures on a `device-pixel-content-box` `ResizeObserver` (guarded, because Safari can throw)
  and always on the default content box, on `window.resize`, `visibilitychange`, `pageshow`,
  `fullscreenchange` and `orientationchange`, and on a re-armed
  `matchMedia('(resolution: <dpr>dppx)')` change. A `focus`/`pointerdown` check is the last resort.
  Nothing is polled.
- A measured rectangle with a zero width or height is ignored, even when legacy `clientWidth` or
  `clientHeight` remains nonzero, so a hidden canvas cannot collapse its buffer. A skipped
  measurement stays retry-eligible on the next focus or pointerdown even without a ratio change.
  The ratio still comes from `resolveSurfacePixelRatio` with the 2.2 MP budget, the
  `1, 1.25, 1.6, 2, 2.5, 3` ladder and the 3× ceiling; density is the only thing a live change can
  move. The scene, materials, lights, shadows, particles, reflections, audio and reveal timing are
  fixed at creation.
- The watcher re-arms its resolution query after every delivered change and removes every listener,
  observer and pending callback on stop; `stop()` is idempotent. A missing API is skipped, never
  thrown.
- Browser proof uses a synthetic `devicePixelRatio` definition plus a `resize` dispatch: a CDP DPR
  override alone fires no JavaScript event (Chromium 158). Real monitor movement, OS scaling,
  Safari and physical devices remain unverified.

## Frame cadence and shared animation

- `app/lib/frame-cadence.js` owns the refresh estimator and the integer-vsync
  cadence rule: `divisor = max(1, ceil((refresh / target) × (1 − 0.06)))` and
  `fps = min(target, refresh / divisor)`. The 6% margin keeps a noisy estimate
  just above a divisor boundary on the lower divisor; it can never add one.
  A 60 fps plan paints 60 at 60/120 Hz, 45 at 90 Hz, 48 at 144 Hz and 55 at
  165 Hz; a 30 fps plan paints 30/30/30/28.8/27.5. The shared loop no longer uses
  a zero interval at 60 fps.
- The estimator uses a lower-quartile rAF interval so dropped callbacks do not
  look like a faster panel, snaps to the nearest common rate within 8% (covering
  whole-millisecond quantization: 60 Hz measures 62.5 Hz, 120 Hz measures 125 Hz,
  and ordinary jitter), ignores same-turn duplicate timestamps from sibling loops,
  resets after a 250 ms gap and uses the nominal target until four valid samples
  exist. The refresh rate is measured, never assumed. The band stays below the
  9.09% gap from 165 to 180 Hz: a steady 180 Hz stream stays unsnapped at divisor
  3 / 60 fps, while 75/100 Hz deliberately paint 37.5/50 fps.
- `createAdaptiveFrameLoop` passes `(delta, fps, refreshRate, divisor)` to the
  draw callback. Starfield, TwinklingStars, ShootingStars, Aurora and the
  homepage canvas multiply per-frame increments by `frameStepScale(delta)`, so
  their authored 60 fps speed is preserved at 45/48/55 fps.
- The monitor stores a per-source emitted target: 45 fps against 45 is healthy,
  while 45 against 60 remains strained. The plan's nominal `frameRate` is
  unchanged; `refreshRate` and `cadence` are diagnostics.
- The `DailyResonance` storyboard still computes every motion value from elapsed
  time and keeps its timer-owned completion, but commits React state only when
  the resolved cadence is due at the vsync-aligned rAF timestamp. This reduces
  React updates without changing the reveal's authored timing.
- The cosmic celebration uses the same rule through the pure
  `app/lib/lucky-meter/celebration-cadence.js`. Its raw callback remains the
  timebase for refresh measurement, elapsed time, spawning, cues and the local
  42/18 fps governor; simulation, buffer preparation, surface clears and WebGL
  drawing happen only on due frames and receive the accumulated paint delta
  (clamped to 64 ms). Painted frames record the resolved cadence as their
  monitor target. Completion forces one final paint before cleanup.
- `app/lib/lucky-meter/engine-diagnostics.js` is the small, non-sensitive
  engine diagnostic store consumed by the opt-in evidence panel; it is updated
  at lifecycle and quality boundaries plus three counters per painted frame,
  never per callback. Each engine run owns a token from `beginEngineDiagnostics`,
  so a superseded overlapping engine cannot overwrite the active run, and
  `endEngineDiagnostics` preserves a completed or context-lost run through
  teardown instead of clearing it. The panel reads it and the existing
  plan/monitor state at most every 1,200 ms while visible, and normal visits
  render nothing.
- The `DailyResonance` reveal keeps its elapsed read, due decision, completion
  check and lifecycle on every callback, but colour-spin, percentage,
  drain/pour/transfer and choreography calculations now run only in the due
  branch, immediately before the React commit.
- No density, tier, MSAA, material, light, geometry, particle, colour or artwork
  changed. 2x remains the first resolution fallback and 1.6x the lower fallback.

## Lucky Meter arrival readiness, natural audio and route scroll lock (Spec 284)

- `LuckyMeterStage` exposes `onReady`. It fires only when the complete 3D canvas is fully opaque
  (the CSS fallback is retired at opacity ≥ 0.99) or when the CSS fallback is the final renderer
  because of a genuine failure. There is no parent bound and no `forceFallback`; the complete CSS
  composition is never removed before the canvas is visible, and no elapsed time replaces a live
  scene. `data-meter-renderer` reports `pending`, `three` or `fallback`.
- `LuckyMeterArrivalLeaves` paints the 34-leaf resting composition while hidden and calls `onReady`
  after that first draw. Its clock starts only when `active` becomes true; under reduced motion it
  holds the still pile for the authored 2.8 s resting pause and then reports cleared. The parent
  bounds a refused Canvas 2D context at 1.2 s.
- `DailyResonance` reveals the stage and leaves together when both readiness signals are present.
  `[data-arrival-pending='true']` hides only `.lucky-meter-stage` and the leaf test id, preserving the
  rest of the layout. `data-arrival-ready-ms` records the measured wait from mount to reveal. The
  introduction clock starts from the reveal, not from mount.
- `components/LuckyMeterArrival.module.css` no longer animates the scene box. The retained
  `luckyMeterArrivalGlow`/`luckyMeterArrivalBloom` pseudo-element uses `--meter-arrive-ms`,
  `--meter-hold-ms` and `--meter-breeze-ms`; reduced motion disables both animations.
- Arrival audio is `arrivalWind` (`/sounds/lucky-meter-arrival-wind.wav`) and `arrivalRustle`
  (`/sounds/lucky-meter-arrival-rustle.wav`), both 44.1 kHz stereo 16-bit derivatives of Mixkit
  recordings. `app/lib/lucky-meter/event-audio.js` layers them for `arrival-breeze` with fade-in,
  delay and fade-out metadata; `DailyResonance` schedules those envelopes and fades any remaining
  arrival instance on Start. The cinematic whoosh remains in `app/lucky-card-reveal.js`.
- `app/lib/lucky-meter/experience-scroll.js` is the route-scoped lock. It saves the previous inline
  styles and `window.__luckyMeterScrollRestoration` (written by the shared
  `SCROLL_RESTORATION_BOOTSTRAP` the layout runs before hydration), preferring the real original
  persisted in sessionStorage over a later entry's `manual` value, sets `html` overflow hidden,
  fixes the body at the top with scrollbar padding, preserves pinch zoom with
  `touch-action: pinch-zoom`, scrolls to the top and marks
  `html[data-lucky-meter-scroll-locked='true']`. The bootstrap guards storage access separately, so
  a browser that blocks it still gets the manual override. The cleanup restores every value and
  removes the marker; it does not scroll the document, so a traversal cleanup cannot reset the
  destination page's restored offset. `useExperienceScrollLock(!isCompact && !dockReady)` applies it
  only to the full route; `dockReady` unlocks the closing note and footer. The sessionStorage
  original survives an early Back traversal and is used again on a later Forward visit.

## Lucky Meter motion and medallion

- `app/lib/lucky-meter/motion-time.js` owns the clamped frame delta (`0…0.1 s`) and the time-based
  damping used by the scene. `rateForPerFrame` converts the old authored per-frame fractions into
  rates, so the existing feel is preserved at 60 Hz and becomes refresh-rate independent.
- The wheel angle and the medallion's leaf-exit progress are assigned directly from the reveal's
  elapsed-time samples; the scene must never add a second smoothing pass to either.
- `app/lib/lucky-meter/medallion.js` owns the National Flag leaf's published 37-vertex polygon
  (the government vector, with each small corner arc represented by its endpoints), its eleven
  outer points, the outline-derived vein targets and `medallionFlip`. The polygon has five
  different tip radii, four deep V cuts, shallow side shoulders, broad lower lobes and a narrow
  central stem; it is not a constructed ring of points. The blade is extruded by
  `buildMapleLeafGeometry` with an optional outline. `clipCap` is opt-in and only the flag
  medallion (blade and enamel) requests the concave ear-clipped plateau; the pointer leaf and the
  falling leaves keep the default silhouette and its original fanned cap relief.
- Ear clipping removes the plateau's fan centre, but the cap remains domed: the blade's front cap
  has a Z range of 0.060–0.103 and its central cap triangles span 0.070–0.098, and the side
  profile curves. The ear-clipped face reads as a faceted dome, not a flat plate; do not treat a
  missing centre vertex as evidence of flatness, and do not reintroduce an origin fan without
  checking for triangles outside the concave notches.
- `app/lib/lucky-meter/number-token.js` owns the token's plate/numeral budget and the flight
  presence curve. The numeral plane's Z is derived from `depth + bevel`, because an extruded bevel
  extends beyond `depth`; placing the glyph inside that range hides it in opaque gold.

## Lucky Meter arrival, colour plaque and transfer (Spec 277)

- `app/lib/lucky-meter/maple-clip.js` converts `CANADIAN_MAPLE_OUTLINE` into the fallback's CSS
  `clip-path` polygon (`MAPLE_CLIP_VERTICES`, `MAPLE_CLIP_ASPECT`). The fallback leaf must render at
  `z-index: 8`: the wheel's `::before` well covers the centre with a 26.5 % inset, and without the
  stacking fix the leaf's spikes are all that remain visible.
- Both the 3D medallion and the CSS leaf consume `CANADIAN_MAPLE_OUTLINE`. It is the flag's own
  polygon, not a generated notch ring: any future change must preserve the narrow stem, the broad
  lower lobes and the uneven deep/shallow notches, because point count alone does not make the
  silhouette read as the flag leaf.
- `app/lib/lucky-meter/storyboard.js` exports `ARRIVAL_TIMELINE` (entrance, hold, breeze, Start and
  `totalMs`). `LuckyMeterStage` writes its values as CSS custom properties; the module CSS and the
  Start slot's lift consume them, so the introduction has one clock. Do not add a second duration
  in a component or stylesheet.
- `app/lib/lucky-meter/meter-layout.js` places the gold-framed colour plaque at `1.44 × 0.42`,
  `y: -1.60`, `textY: -0.06`, `labelY: 0.145`. The DOM uses two lines (name, then chip + season) via
  `LuckyMeterColourBar.module.css`; the longest name is 17 characters.
- `app/lib/lucky-meter/transfer-beam.js` owns the additive ribbon geometry/constants, presence
  curve, head and the fallback beam pose along the projected cup → plaque points. In the scene the
  token plate, numeral field, halo and glow use `depthTest: false` with render orders 4–6 so the
  number is not hidden by the wheel. The seated numeral uses `seat` scaling and moves to
  `plaque.z + 0.05` for the DOM handoff.

## Lucky Meter winter palette and liquid hue (Specs 279–280)

- `app/lib/lucky-meter/sparks-and-seasonal-colours.js` is still the only palette source. Winter is
  the permanent twelve-colour list in Spec 279; spring, summer and autumn keep their exact values,
  finishes and boundaries. `RETIRED_WINTER_COLOURS` / `RETIRED_COLOURS_BY_ID` preserve the replaced
  winter records for historical payloads but are excluded from `ALL_COLOURS` and every draw.
- `normalizeStoredColour` prefers a current record when a stored HEX identifies the active palette,
  and a retired winter record for an old id or a retained id with no stored HEX. New readings always
  store a HEX, so a missing one is historical and must keep its old chamber. Stored name and HEX are
  authoritative: an old `winter-evergreen` reading keeps `#2C4A3B`; it is never reinterpreted as the
  new `#145A32`.
- `getPaletteForStoredColour` selects `RETIRED_WINTER_COLOURS` only for an exact historical id + HEX
  match, and `DailyResonance.tsx` uses it for the wheel, spin, resume angle and reduced-motion
  completion. The retired palette is read-only display state: it never enters `ALL_COLOURS`, a new
  draw or the active winter palette. A new Evergreen uses the active palette at chamber 0; an old
  Aurora Green keeps its original chamber 5.
- The receiving vessel is part of the colour path, not a neutral filter. `meter-scene.js` sets the
  liquid body/surface/meniscus/sheen/stream/droplet/splash/spout and the crystal `uTint`,
  `uTintDeep`, rim tints, glass rim edge, rim light and `bowl-liquid-light` from `state.colour`.
  The crystal previously kept `#DFFCFF`/`#9FC6FF` and the rim light `#BFE8FF`, which is why every
  reading looked pale aqua.
- The selected result is available from the start for the wheel, but the bowl's ambient colour is
  blended from the authored empty finish to the selected hue by `state.vesselFill` (Spec 280). Zero
  fill is exactly authored; full fill is exactly selected. The crystal tints, polished rim, glass
  rim edge, rim light and `bowl-liquid-light` use that blend, while the liquid body and stream keep
  their selected-hue paths and remain hidden until fill/pour. No second timer or reveal state exists.
  The rule and the authored liquid/rim light pair are exported as `blendVesselColour`,
  `blendVesselIntensity` and `VESSEL_AUTHORED_LIGHTS`; the Creative Workbench replica consumes them,
  so an empty preview bowl cannot keep a separate colour-onset rule.
- Three.js colour components are linear. A dark green's linear HSL lightness is near `0.05`, so a
  negative lightness offset can clamp it to black. Deep crystal tints use `.multiplyScalar`
  (`0.62` bowl, `0.78` rim) to darken without changing hue; surface/meniscus/sheen use small positive
  lifts and lower additive opacity. Before any reading the authored finish remains; as the bowl fills,
  its ambient tint reaches the reading's hue. An explicit `colour: null` restores the authored
  crystal/rim/edge/rim-light and liquid-light values, so the midnight reset cannot keep yesterday's
  hue; the next selection seeds the current colour at its target instead of interpolating through
  the cleared hue.
- `VESSEL_COLOUR_TUNING` in `meter-scene.js` is the one frozen selected-hue table for offsets,
  surface/meniscus/sheen opacity and liquid-light intensity. The Creative Workbench replica imports
  it for its liquid, surface, meniscus, crystal, edge and rim-light preview; do not reintroduce local
  tint or opacity literals there.
- The physical A17 measurement gate is unchanged. The visitor route exposes `data-meter-renderer`,
  `data-chamber-count`, `data-chamber-ids` and `data-colour-id`; `getPerformanceDiagnostics()` is
  only surfaced by the development Workbench. Frame time, p95, long frames, thermal state, first
  composite and Samsung Internet GPU behaviour remain unmeasured, so no runtime resolution governor
  or MSAA change exists.

## Lucky Meter desktop night-sky delivery (Spec 291)

- The Milky Way is the page's only content image. The portrait derivative is 1400 × 2559 and is
  displayed with `object-fit: cover`; the authored `object-position` is `center 40%`. In a
  1350 × 940 viewport the visible band is 1400 × 975 from y = 634 (0.40 × (2559 − 975) = 633.6).
- `lucky-meter-night-sky-wide.avif` and `…-wide.webp` are that band at 1400 w; the `-1024w` pair is
  the same crop resized. AVIF quality 70, WebP quality 82. The portrait files stay for phones,
  portrait tablets and the `<img>` fallback.
- The rendered `<picture>` selects the crop with
  `media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)"`. The threshold is the crop's own
  aspect ratio, so `object-fit: cover` fills the box without clipping the sides; 4:3 tablets and
  tall windows keep the portrait set, and PageSpeed's 1350 × 940 viewport (1.4362) stays just above
  it. Because the `<img>` keeps `object-position: center 40%`, the same anchor still frames wider
  desktops.
- A registered image resource may carry an optional `artDirection`
  (`{ media, url, sizes, srcset, bytes }`). `effectiveImageResource` in
  `app/lib/resource-readiness.js` applies it to preparation and to the cache-freshness check when
  the media query matches, so the hub prepares and reuses the file the page paints. A ready record
  only satisfies the selection when its derivative shares the selected crop's `imageIdentity` and
  is at least as wide, so a rotation between the portrait set and the wide crop re-prepares the
  newly selected file. The
  `lucky-meter-sky` resource declares the same media query and crop; without it the hub downloads
  the portrait 1400 w file on desktop as well.
- Measured transfer: desktop AVIF 91,730 B including headers (was 390,634 B); 1024 w landscape
  40,794 B; WebP fallback 121,296 B. Headless Chromium selects `wide.avif` at 1350 × 940 and
  1180 × 820, the portrait 1024 w at 820 × 1180 and the portrait 640 w at 390 × 844.

## Lucky Meter sky scene

- `app/lib/lucky-meter/sky-audio-scene.js` is the only bridge from the existing shared
  `createAudioReactive` envelope to the finale's CSS: `--lucky-sky-audio-level`,
  `--lucky-sky-audio-bass`, `--lucky-sky-audio-highs` and `--lucky-sky-audio-transient`,
  each clamped to `0…1`.
- The bridge owns one animation frame at a time and only while the Spark is `writing`; it cancels,
  disposes the reactive object and removes the hooks on `written` or unmount. Reduced motion creates
  no reactive object and starts no loop.
- `app/lib/lucky-meter/spark-writing-dust.js` is the pure description of the Spark's dust: the
  canvas-height size projection (`5.5` CSS px writing sprite, `2.5` px minimum core), the writing
  pose (lift, `1.74`× width, `0.85`× height, pen lean, `+0.55` intensity), the projected span and
  the `2.8 s` hold. The scene's authored 38/18 count passes through the shared particle plan, so
  the live field renders 46/32/10 motes on high/balanced/constrained. The true-midpoint capture
  (glyph 32/63, field fully lifted) counted 30 of 32 visible sprites on desktop and 23 of 32 on
  phone, each 5–6 CSS px with a peak warm delta above 136. The completed-line capture (glyph 63/63,
  `written`, 2,768 ms of the 2.8 s hold remaining) counted 27 of 32 and 23 of 32, still in the
  lifted band (0.5–55.2 % and 2.5–55.3 % of the stage), so the finished line reads with the dust.
- The settled meter wakes for the Spark's writing window: `LuckyMeterStage` passes `sparkWriting`
  and the writer's `writingProbe` ref, the scene keeps the field lifted through the hold and returns
  to `atRest` afterwards. The probe is read once per frame, never per glyph render, and the pen
  probe's ref must be stable for the life of the stage because the scene captures it once.
- The Spark writer runs on one absolute schedule: a tick writes every glyph whose deadline has
  passed, so a blocked main thread catches up instead of stretching the line, and one catch-up tick
  never completes the line by itself so the final glyph keeps its cursor and entrance. The 300 ms
  wipe, the 3.8–5.2 s window and the character schedule are unchanged.
- `components/LuckyMeterSkyWriting.module.css` owns the revealed glyph's 300 ms clip wipe and its
  clipped wet edge; it has no fill mode, so the clip is removed when the wipe ends. It is the only
  place the Spark's entrance is overridden, and `app/globals.css` stays untouched.
- The new `__stars` and `__horizon` layers are decorative, absolute and pointer-transparent; they
  use only opacity and transform and add no layout. The existing shared audio graph and sound cues
  remain the single audio source.

## Prepared Lucky Meter entry (Spec 296)

- One transition component lives in the root layout, outside the route subtree, because a page-level
  layer is destroyed by the client navigation it must cover. It reads the existing hub snapshot and
  the destination's reveal; it owns no fetch, queue, adapter, renderer, cache or second loader.
- Readiness is `classifyEntryReadiness({ snapshot, revealed })`. The hub snapshot lists resources by
  `key`, not by manifest id, so the gate is the experience's whole registered resource set. `ready`,
  `skipped` and `failed` are settled; `queued`, `preparing`, `fetched` and `initialized` are pending.
  Since Spec 306, `ready` requires only entry-critical resources settled (plus route reveal);
  when a snapshot declares `entryCritical: false` resources, hub state may stay `preparing` while
  deferred audio finishes, fails or is skipped. Snapshots with no deferred declaration keep the
  original hub-ended (`ready` or `failed`) requirement.
- `subscribeToExperienceReadiness(id, listener)` is the hub's notification surface. It fires when a
  snapshot is published and when one of that experience's resource states changes. Listeners are
  wrapped so a subscriber cannot break preparation.
- The exit waits two `requestAnimationFrame` calls after the reveal. The measured scene task blocks
  the main thread for 7–8 s immediately after the reveal on a software-rendered host; starting the
  CSS fade on the state flag alone would freeze it at partial opacity. A 1.5 s wall-clock bound
  covers a hidden or throttled page. The outer entry bound is 12 s, or 20 s under Save-Data.
- The layer is `pointer-events: none` while the path is not `/lucky-meter`. It is inserted during
  the press's pointerdown, so an input-capturing layer would eat the pointerup and the anchor would
  never navigate. On the destination it captures input normally.
- Audio entry scope: `getLuckyMeterEntrySoundKeys()` returns all twenty-one cues on a capable
  connection, or the eleven opening cues plus both finale layers (`finaleBoom`, `fireworkBurst`; 13 keys)
  on a constrained tier, Save-Data, `prefetch: 'none'` or `audioPreload: 'intent'`.
  `prepareLuckyMeterAudio` accepts an explicit `keys` list, so one loader serves both scopes. The
  derived audio resource declares 4,313,415 B (widest scope's gzip-compressed transfer estimate,
  updated by Spec 313).
- The celebration and finale chunk loaders point at the same modules the route's `next/dynamic`
  imports use, so nothing is bundled twice. Both stay `background: false` and are never executed by
  preparation.

## Complete Lucky Meter entry (Spec 296 extension)

- The entry prepares the whole reading. The `lucky-meter` descriptor declares four chunks:
  `three`, `celebrationStage`, `skyWriting` and `sparkFont`. The stage wrapper is a separate 1.9 KB
  chunk from the shared engine, so warming the engine alone did not warm it.
- A chunk module may export `prepareForExperience()`. `prepareModuleResource` awaits it and treats a
  `{skipped:true, reason}` result as skipped, so the hub never reports ready before the extra work.
- The celebration's shader programs are **not** warmed. A temporary 1x1 surface was measured to leave
  the stage's own compile unchanged: 12 shader calls and three program links at Start with and
  without it, because a program belongs to the context that created it. The warm-up record says
  Chromium 156; no original log was found, so that browser version is unconfirmed. The later
  first-draw probe used Chrome for Testing 159.0.8154.6, so the small compile timings are not a
  controlled comparison. The warm-up and its resource were removed; the compile is a documented
  Start cost. The entry transition reports the labels it
  skipped, so a test can tell a real warm-up from a skipped one, since both count as settled.
- `warmSparkFont()` resolves the generated family from `--font-playfair` (the literal "Playfair
  Display" is only a fallback) and loads `italic 600`. It is bounded at 1.2 s and never rejects. The
  existing `canStartSparkNow`/`waitForSparkFont` gate is unchanged.
- Sharing the meter's WebGL context was investigated and rejected. The meter canvas owns a WebGL2 context and sits in the z-20 stage; the celebration needs a far layer at z-10 and a near layer at z-40, and one context serves one canvas and one stacking position. Four production-build runs at 390 × 844 DPR 1 (Chromium 159, SwiftShader, software rendering) measured 10.6–27.9 ms of celebration setup; a far-only share removes 4.9–11.8 ms and moves the compile into entry. The earlier 28.5 ms and “at most about 15 ms” single-run figures are superseded.
- The celebration's first draw after context creation was 22.2–1,332.7 ms on the far layer and 1,334.3–2,298.3 ms on the near layer. In the fireworks runs the far draw followed one or two main-thread `RunTask` blocks of 403–800 ms, whose dominant child was a browser `Commit`; in the lightning run no block overlapped and the far first draw was a six-vertex haze quad at 22.2 ms, not a particle batch. The near layer painted many empty frames before the choreography created its first `near: true` particle. These are draw-call times, not a verified visible presentation. Recorded in Spec 296.
- The hub's audio adapter exempts a **critical** run from `allowSpeculativeAudio()`. The audio
  module's scope still limits a constrained device to the eleven opening cues plus both finale layers
  (`finaleBoom`, `fireworkBurst`; 13 keys); the eight remaining event-family cues keep their Start activation.
- Measured at 390 × 844 from Start to the finished dock: before, 14 audio files, one script chunk and
  one font file started after Start; after, a capable profile starts zero asset requests and a
  constrained profile starts only the six deferred event cues. Finale stays about 42–44 s on the
  software-rendered host.

## Testing and visual verification

- **Unit/component:** Vitest and Testing Library.
- **Browser:** Playwright Test with Chromium projects desktop, mobile-390 and mobile-412.
- **Accessibility:** @axe-core/playwright is integrated into the existing mobile accessibility suite for the documented routes.
- **Visual baselines:** Exactly three committed homepage baselines: desktop, mobile-390 and mobile-412 under tests/visual/**screenshots**/. They are not the same as opt-in evidence captures.
- **Capture policy:** CI screenshots, traces and videos are failure diagnostics uploaded as temporary workflow artifacts. Opt-in/manual screenshots are not production assets. Generated captures default to ignored destinations (`test-results/`, and `artifacts/` rasters); curated images are retained only under `specs/<feature>/evidence/` where the feature record references them.
- **CI artifact retention:** all three Playwright uploads (`playwright-visual-report-shard-1`, `-shard-2`, `-cinematic`) are `if: failure()` with `retention-days: 3` and `if-no-files-found: warn`; a passing run keeps only its job summary and annotations. The weekly accessibility monitor keeps its own report upload at 14 days. GitHub deletes artifacts at the retention limit; no cleanup job exists.
- **Creative Workbench:** `/workbench/creative`, development only (`CREATIVE_WORKBENCH=1` opts a production-like review environment in). It publishes `window.__creativeWorkbench` version 3: the version 2 inspection/capture surface plus an `audioQuality` group.
- **Workbench audio measurement:** one development-only `AnalyserNode` on `Howler.masterGain` (`→ gain(0) → destination`), `fftSize` 2048. The visual analyser stays at 64. Level uses the cue's loudest 2048-sample frame; band shares and centroid use an energy-weighted average over the cue. Tolerances: level 4 dB, clipping 0.1 %, silence −60 dBFS (reference floor −45 dBFS), band share ±0.10, centroid ±25 %.
- **Workbench suite isolation:** `tests/workbench/` with `playwright.workbench.config.ts`, run only by `pnpm run test:workbench`. It is outside the standard `testDir: './tests/visual'`, so the visual projects, shard planner, impact map, shard plan and scheduler contract do not collect it. `vitest.config.mts` excludes `tests/workbench/**` so Vitest does not collect the Playwright file.
- **Workbench captures:** `os.tmpdir()/lucky-pick-workbench/<session>/`, outside the repository. 25 MiB per file, 128 MiB per session, 512 MiB total, 12-hour abandoned-session sweep, stable filenames (overwrite), removal at session end; a root inside the repository is refused.
- **Visual QA:** The classifier determines whether browser checks apply; unknown or unclassified paths fail closed and keep Visual QA required. The Playwright tests and their three projects remain enabled.
- **Visual spec selection:** the `changes` job computes one decision (`selection_mode`, `selected_specs`, `cinematic_required`) in `select-visual-specs.mjs --mode subset` and both downstream jobs consume it. `plan-playwright-shards.mjs --select` assigns only those specs and refuses a name it cannot discover; a shard with no spec reports `spec_count=0` and an empty filter, and its install, build and browser steps are skipped. Every fallback — unreadable file list, selector error, unknown mode, unmapped path, unreachable spec, empty change set — selects all 26 specs and requires the cinematic suite. Known non-rendering paths matching `classify-visual-changes.sh` (documentation/task records, `.specify/feature.json`, `.github/**`, backend API handlers, unit-test files, standalone Playwright configs and root-level `*.sh`) are ignored only when another rendering path remains; an all-non-rendering change set still fails closed. A changed `tests/visual/<name>.spec.ts` selects itself; the impact map path is ignored only when visual paths remain; unknown visual helpers and source paths stay fail-closed. `app/lucky-stories.js` maps to `lucky-stories-pagination.spec.ts` and `map-marker-interaction.spec.ts`.
- **Impact map:** `tests/visual/impact-map.json` keeps three `always_run` specs and maps shared modules (`app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, `app/lib/graphics/**`, `middleware.ts`), global styling, layout, theme and public-asset paths to the full suite. The Spec 287 `button-experience.spec.ts` is mapped to Crystal Ball, Lucky Meter, map, gold-CTA and dialog/shared-press paths. A path no rule reaches fails closed, so an incomplete map costs time, never coverage.
- **Cinematic applicability:** `visual-cinematic` runs only when the selection requires `lucky-meter-daily-resonance.spec.ts`. `compute-applicability.sh` derives `visual_cinematic_required` from the trusted base copy of the selector and reports `unknown` when a pull request changes the impact map, the selector or the planner. The verification auditor accepts a missing or skipped cinematic run only on a positive `false`, renders it `SKIPPED — NOT APPLICABLE`, keeps failures blocking, and keeps a required-but-missing run a blocking `NOT RUN`. When a pull request changes the impact map, selector or planner, the `changes` job forces `cinematic_required=true` on the head so the workflow matches the audit's `unknown` state.
- **Visual trigger exemptions:** a root-level `*.sh` path (no `/`) is non-rendering; `scripts/**`, including `scripts/*.sh`, stays fail-closed, and `review_pr_changes.py` mirrors the same rule for its advisory suggestion.

## PR changed-code review

- `.github/scripts/review_pr_changes.py` is advisory: private keys, provider tokens and merge markers are hard findings, and every other rule is a warning that never fails the check. Its `dependency-addition` rule reports an added `package.json` entry only when the patch shows it inside a `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies` block; an entry in `scripts`, `engines`, `pnpm` or any other object is never reported, and an entry whose block header is outside the hunk is not guessed at because a patch carries only three context lines.
- The PR Verification Report and the other PR checkers run from the trusted `main` checkout, so a checker change takes effect for a pull request only after it merges.

## Checker workflow concurrency (Spec 302)

- `pr-scope-verification.yml` and `verification-integrity.yml` keep workflow-level `cancel-in-progress: true` and include the event name plus `github.event.comment.id || 'pr'` in the group key. A `pull_request_target` run uses a stable key per PR (`...-pull_request_target-<pr>-pr`), so a newer PR event still cancels a superseded run. Each `issue_comment` run uses its own comment ID key, so a skipped bot comment cannot cancel a PR run or an owner approval run.
- Workflow-level concurrency is evaluated before the job `if`; the owner-only `/approve-` condition does not stop a comment run from entering its concurrency group. Keep the event and comment fields in both group keys when editing either workflow.
- Verification Integrity binds trusted applicability to the snapshot it classified: the applicability step writes `classified_head` (`.head.sha`) and `classified_metadata` (canonical SHA-256 of `{head, base, body}`) from `pr.json`, plus `classified_files` (canonical SHA-256 of the sorted changed-file paths) from `files.json`, before running `compute-applicability.sh`; the audit step asks for `--json`, reads the auditor report's `.pr.head_sha` and re-fetches the live pull request and changed-file list after the auditor returns; the audited head, final live head, live metadata fingerprint and live file-list fingerprint must all match the classified snapshot or the job fails closed with a NOT VERIFIED summary instead of publishing the stale result. The trusted auditor script is unchanged.
- These workflows run from trusted `main` on `pull_request_target` and `issue_comment`, so a change to their concurrency group protects PR runs only after it merges.

## Architecture and data boundaries

- Next.js App Router provides the visitor experiences and server routes.
- Cloudflare Workers/OpenNext is the production platform; preserve the existing Wrangler and OpenNext configurations.
- Neon is the existing PostgreSQL provider. Do not migrate providers or alter production data without explicit authorization.
- Stripe processes payments for digital experiences; it does not sell lottery tickets or accept wagers.
- Resend delivers transactional gift/email messages.
- Treat credentials and secret values as opaque. Never put them in source, logs, reports, fixtures or Memory Bank files.

## Hard constraints

- **Production build output:** strictly below 495 MiB, as defined by AGENTS.md.
- Preserve the approved user interface, artwork, functionality, responsive behavior and safeguards unless an explicitly scoped task authorizes a change.
- Preserve all public/ application assets and committed Playwright baselines.
- .docs/ is a read-only reference library during normal tasks.
- AGENTS.md is the sole authoritative governance document; Memory Bank files provide context and must not duplicate or replace its rules.

## Repository evidence retention

- Keep committed images when they are public application assets, approved visual baselines or curated screenshots explicitly used by a Spec Kit evidence record.
- Ignored generated-capture destinations are `test-results/`, `playwright-report/`, `blob-report/`, rasters under `artifacts/`, and browser captures dropped at the repository root. The `artifacts/` tree itself no longer exists; curated evidence now lives in `specs/<feature>/evidence/`.
- Capture harnesses default into ignored paths, and a harness refuses a Git-tracked screenshot directory unless permanent evidence is explicitly requested. Repeated captures overwrite their previous output when historical retention is not required.
- Retain capture scripts, useful JSON performance measurements and concise evidence summaries; do not keep repeated intermediate frames merely because a capture script generated them.
- Accumulation is assessed whenever the Memory Bank or a Spec Kit evidence collection is touched, per the shared accumulation-awareness requirement being added to `AGENTS.md` in its dedicated governance pull request: measure image and binary counts, duplication, obsolete evidence and stale references, and clean up only what is demonstrably redundant.
- Deleting a file from the current tree does not remove its older Git objects. Repository history size must be assessed separately from current-tree file size.

## Lucky Meter arrival contract

- The introduction is one storyboard sequence: settled pile, hold, one breeze with a lift spread,
  quiet beat, Start. `app/lib/lucky-meter/arrival-leaves.js` derives its timeline from
  `STORYBOARD_TIMING`; do not add a second timing source or a re-introduced assembly phase.
- The arrival canvas draws through `createAdaptiveFrameLoop` and must keep elapsed-time motion,
  visibility pause/resume, the reduced-motion still frame, completion timing and full cleanup.
- The arrival breeze reuses an existing shipped recording and is the only pre-Start cue. It is eager
  only when `allowSpeculativeAudio()` permits, is skipped under reduced motion, and relies on the
  home-page press resuming the shared Howler context; a direct visit stays silent rather than fighting
  the autoplay policy.

## Visual QA sharding facts (2026-12-20, Spec 325 follow-up)

- Regular Visual QA runs six shards `Visual QA (shard 1/6)`..`(6/6)`, two workers per four-vCPU runner; `lucky-meter-daily-resonance.spec.ts` stays on its dedicated single-worker cinematic job.
- `tests/visual/shard-plan.json` version 2 stores per-project pass medians (`desktop`, `mobile-390`, `mobile-412`) under `weights_ms` with `shards: 6`, `workers: 2`; the planner models whole-file assignment by two-worker LPT makespan and keeps exact-coverage/unknown-select guards.
- `summarize-playwright-timings.mjs` writes compact `test-results/timings.json` (uploaded always, 30 days); bulky Playwright reports stay failure-only (3 days). Failed attempts never contribute duration; retried tests are named in the warning.
- Heavy Resonance Card coverage lives in `helpers/lucky-meter-resonance-card.ts` plus `lucky-meter-resonance-card.spec.ts` (renders), `-sharing.spec.ts` (native/encode/File/repeated activation) and `-recovery.spec.ts` (cancel/slow/stage failure/expensive worker), preserving all 12 tests.
