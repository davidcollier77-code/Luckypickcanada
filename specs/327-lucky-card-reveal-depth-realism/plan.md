# Implementation Plan: Lucky Card Reveal physical depth and realism

**Branch**: `freebuff/dcff6c24c259bbd95ddebe87` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: `specs/327-lucky-card-reveal-depth-realism/spec.md`

## Summary

Keep the existing Lucky Card Reveal component, Motion flip timeline, audio schedule, two Canvas 2D passes and card artwork. Add physical depth inside `app/lucky-card-reveal.js` only: an 8 px card body made of seven lit edge slices between the two backface-hidden faces with real flip perspective and per-face shading; a reacting contact shadow, tier floor reflection and directional plasma/molten card lighting; directional damped impact reactions derived from each hit's beam corner; tapered ribbon lightning with layered glow and a white-hot core; rear/near arc depth separation; beam-side backdrop halo, floor light pool and card-edge rim light; and electric-to-molten arcs, metal plasma glints, card under-spill and a tier floor reflection pool. Guard the new contract with structural tests and one new real-flow Playwright test in the existing reveal spec.

## Technical Context

**Language/Version**: JavaScript (JSX-in-`.js` Next.js component) on Next.js 16.5.1, React 19.3.1, Node v26.15.1, pnpm 10.30.3.

**Primary Dependencies**: Existing React, `howler`, `motion/react` (`useAnimate`), existing graphics-capability helpers (`getGraphicsProfile`, `getCanvas2DContext`, `onVisibilityChange`, `watchContextLoss`). No new dependencies or imports.

**Storage**: None new; existing localStorage keys unchanged.

**Testing**: Vitest 5.x focused structural guards, Playwright 1.66.0 (`tests/visual/lucky-card-reveal-vfx.spec.ts`) on desktop 1440×900, mobile-390 and mobile-412, `tsc --noEmit`, Prettier, clean production build and size measurement, `./freebuff-verify.sh --pre-submit`.

**Target Platform**: Web browsers with Canvas 2D and CSS 3D transforms; reduced-motion, missing-context, context-loss and constrained-device paths preserved.

**Project Type**: Single Next.js App Router application.

**Performance Goals**: Keep all drawing bounded to the card vicinity; add only DOM-composited overlays and canvas polygon fills comparable to the existing stroke passes; scale optional counts with the existing `detail` factor.

**Constraints**: No new renderer, timeline, preloader, dependency, asset, route or global stylesheet rule; card artwork, frames' border, finish layers, wording, audio, selection, storage, sharing and navigation unchanged; existing guard strings and Playwright thresholds preserved; production output strictly below 495 MiB.

**Scale/Scope**: `app/lucky-card-reveal.js`, `__tests__/lucky-card-reveal-presentation.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts`, Spec Kit artifacts/evidence and Memory Bank records.

## Constitution Check

- **I. Single Source of Truth**: Reuses the existing component, tier module, `TIER_METAL`, `ELECTRIC`, particle state, Motion sequence and graphics profile. Pass.
- **II. Verify Before Acting**: Inspected the full component, existing guards, Playwright spec, impact map, shard plan, workflows and PR rules before editing. Pass.
- **III. The Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND completed; spec, plan and tasks precede implementation; test → double-check → report → PR follows. Pass.
- **IV. Protect Core Systems**: No payment, auth, database, deployment, secrets or governance changes. Pass.
- **V. Resource Conservation & Control**: No assets or dependencies added; one component file changes; build size will be measured. Pass.

### Post-Design Constitution Check

The design adds no subsystem. DOM layers are rendered by the existing component and animated by the existing `useAnimate` sequence; canvas helpers extend the existing two-pass draw routine. Pass.

## Project Structure

```text
specs/327-lucky-card-reveal-depth-realism/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/requirements.md
└── evidence/measurements.md          # written during verification

app/lucky-card-reveal.js              # depth, lighting, reactions, VFX depth
__tests__/lucky-card-reveal-presentation.test.js  # new depth contract block
tests/visual/lucky-card-reveal-vfx.spec.ts        # one new real-flow depth test
memory-bank/{activeContext,techContext,progress}.md
.specify/feature.json
```

No new source modules, components, routes, assets, dependencies, CSS files or test specs.

## Phase 0: Research & Decisions

1. **Card thickness with DOM only.** Add `CARD_THICKNESS_PX = 8`, `CARD_EDGE_SLICES = 7`, `CARD_FACE_BACK_TRANSFORM = translateZ(4px)` and `CARD_FACE_FRONT_TRANSFORM = rotateY(180deg) translateZ(4px)`. A `preserve-3d` edge stack of seven `rounded-2xl` slices at `translateZ(-4px..+4px)` forms a solid body; outer slices are tier-tinted foil rims, inner slices are a lit paper core gradient. Perspective `1100px` on the wrapper directly above `cardFlipRef` ensures the flip and translateZ offsets foreshorten correctly. `backfaceVisibility: 'hidden'` stays on both faces; the fallback `executeRevealState` transform uses the new front transform constant.
2. **Face shading through Motion.** Two gradient overlays (`back-shade`, `front-shade`) inside the faces use the existing `animate(sequence)` with `opacity: [0, 0.92, 0.5, 0]` at `flipAbsTime`, duration `FINAL_FLIP_DURATION` (1.2 s). Direction matches the rotation: the back face brightens on its approaching left side while the right recedes; the front face uses the opposite shade gradient on its own plane.
3. **Directional beam light.** Module-level `getBeamLightDirection(tier)` computes the real final-beam corner from `TIER_HITS` parity (Standard left-middle, Premium right-top, Flagship left-bottom), the knock direction and the screen-space gradient angle shared by both faces (the front face's own `rotateY(180deg)` and the container's final `rotateY(180deg)` cancel, so the revealed front is not mirrored). `getCardPlasmaLightStyles(beamLight)` returns blue-white `linear-gradient` strings for the back and front plasma overlays; `front-plasma` animates from final contact through the flip and fades 0.45 s after flip end; `back-plasma` fades as the back turns away and ends at 0. A tier-metal `front-molten` gradient animates `[0, 0.82, 1, 0.55, 0]` across `POST_FLIP_DISSIPATION`.
4. **Shadows, reflection.** `cardShadowRef` (`data-card-shadow="contact"`) is a soft elliptical shadow under the card, animated at `flipAbsTime` to `scaleX 0.7 → 1`, `scaleY 0.84 → 1`, `opacity 0.5 → 0.26 → 0.5`. Revealed cards add `data-card-reflection` (tier metal mid color radial gradient) below the card with `entranceMotion`, so reduced motion renders it statically.
5. **Directional impact reactions.** Non-final hits derive `knockX = -originX`, `knockY = -originY` from that hit's beam corner: the impact entry pushes away with rebound and a brief `rotateY` tilt; the grip entry pulls toward the beam with damped tremors and tilt; the relax entry resets all offsets. The final impact kicks away from the final beam corner with a small `rotateY` tilt; its vertical offset flips upward when the beam origin is below the card (Flagship) while Standard and Premium keep their baseline/downward kick. The throw entry resets `x` and `rotateY` while keeping every existing `at`, duration and easing. The sequence's initial prep resets every animated card property (`x`, `y`, `scale`, `rotateX`, `rotateY`, `rotateZ`, `opacity`, `filter`), the flip `rotateY`, all lighting overlay opacities and the contact-shadow transform/opacity so repeated or interrupted draws start clean.
6. **Tapered discharges.** `strokeElectricalPoints` builds per-point widths (taper toward the tip plus mild pinch variation) and fills five passes through the existing `traceVariableRibbon`: outer deep-blue bloom, blue halo, cyan body, hot core and narrow white filament. Branches pass a larger taper. Existing call signatures stay compatible.
7. **Environmental canvas lighting.** `traceRoundedRectPath` plus `drawCardStrikeLighting` draw, for every active strike, a gradient rounded rim on the foreground canvas aligned to the beam origin and the card's current viewport box; on the final strike the rim uses `readProjectedCardWidth(liveMetrics.w, cardFlipRef.current)` (clamped to `CARD_THICKNESS_PX`) so it narrows to the projected body width as the flip turns the card edge-on, while the background beam-side halo and elliptical floor pool keep the card box. All lighting is bounded and energy-scaled. Inside `drawMoltenBurnout` the front pass adds a bounded tier under-spill and lit lower rim over the card bottom; the behind pass adds an elliptical tier-colored floor reflection pool.
8. **Depth and interaction in the post-flip pass.** Rear arcs scale by 1.055, shift 3 px down, use wider softer core-less strokes and lower alpha; rear sparks scale 1.06 and dim. Front arcs keep a hot core and add an attachment glint at their start point on the card edge. Six `metalArcTemplates` bridge seeded metal anchors; 3/5/3-on-condensed/6 links (Standard/Premium/condensed/Flagship) draw tapered blue-white arcs with contact and tier re-ignition glows. `drawRimFlow` and `drawPoolBand` add plasma-lit sheen strokes while `energyFade` is active.
9. **QA.** Extend `__tests__/lucky-card-reveal-presentation.test.js` with a depth contract block (markers, helpers, constants, unchanged imports/timings/artwork). Add one Playwright test in `tests/visual/lucky-card-reveal-vfx.spec.ts` that uses a page-side rAF sampler (with cancel cleanup) to record maximum shade/plasma/molten overlay opacities, minimum contact-shadow opacity/scale, intermediate card rotation and final molten/plasma/shade opacity return, plus structural DOM assertions (including that both plasma faces share the Premium 225deg beam angle) and once-only completion.

## Phase 1: Design & Contracts

### Interface contracts

- **Existing reveal timeline**: click, audio preparation, hit/flip/post-flip timings, reveal at flip end, completion at 4.2 s post-flip, storage writes, active-experience hold and fallbacks are unchanged.
- **Canvas layering**: background canvas `z-index: -10` with `screen` blend (rear arcs, beam-side halo, floor pools, metal spill/reflection); card `z-index: 20`; foreground canvas `z-index: 30` (near arcs, molten body, card rim/under-spill, metal arcs).
- **New DOM markers (presentation only, `aria-hidden`, `pointer-events: none`)**: `data-card-edge="stack"`, `data-card-edge-slice`, `data-card-thickness`, `data-card-shadow="contact"`, `data-card-reflection`, `data-card-lighting` = `back-plasma | back-shade | front-plasma | front-molten | front-shade`.
- **Protected guard strings preserved**: import list, `<CardFinish />` count and layers, `preserveCoastToCoastPolish ? undefined : cardPolishFrameStyle` regex, tier ring box-shadow string, `material.rimFlows.forEach(drawRimFlow)`, `drawPoolBand(material.pools)`, `material.drips.forEach(drawDrip)`, lifecycle regexes and `rotateY(180deg)` on the flip container fallback.

## Phase 2: Implementation Steps

1. Add thickness constants, module-level edge-slice, beam-direction and plasma-light helpers.
2. Update card JSX: perspective wrapper, edge stack, face transforms, shade/plasma/molten overlays, contact shadow and reflection.
3. Update `triggerCardDraw`: directional impact/grip keyframes, final impact kick and reset, overlay/shadow sequence entries; update `executeRevealState` fallback transform.
4. Update canvas code: tapered `strokeElectricalPoints`; `traceRoundedRectPath` and `drawCardStrikeLighting`; post-flip arc/spark depth, attachment glints, metal arcs, plasma metal glints, card under-spill, floor reflection pool; seed `metalArcs`.
5. Update structural guards and add the Playwright depth test.
6. Run Prettier, focused Vitest, TypeScript, production build and size check, production Playwright reveal spec, capture review frames at contact, mid-flip, post-flip, and `./freebuff-verify.sh --pre-submit`.
7. Record evidence and Memory Bank, review the diff, commit, push and open one regular non-draft PR per `PR_SUBMISSION.md`.

## Phase 3: Verification & Rollout

- Focused Vitest on `__tests__/lucky-card-reveal-presentation.test.js`, `__tests__/lucky-card-tier-presentation.test.js`, `__tests__/graphics-capabilities.test.js`, `__tests__/playwright-smart-scheduling.test.js`, audio/reveal guards and `__tests__/mobile-accessibility.test.js`.
- `pnpm exec tsc --noEmit`; Prettier write/check on changed supported files.
- Clean production build (`rm -rf .next && pnpm run build`) and combined output size strictly below 495 MiB.
- Production Playwright `tests/visual/lucky-card-reveal-vfx.spec.ts` (12 tests × 3 projects) and a real capture review; evidence in `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`.
- `SPEC_KIT_BASE_REF=<base> ./freebuff-verify.sh --pre-submit`; PR per `PR_SUBMISSION.md`.

## Phase 4: PR #2219 focused follow-up

1. **Shared lighting definitions (no visual change).** Move `ELECTRIC` to module scope so both Canvas and DOM consumers read one palette. Build `getCardPlasmaLightStyles` from `CARD_PLASMA_GRADIENT_STOPS` (rgb + alpha + stop position, formatted from `ELECTRIC`) and verify the computed gradient text is identical. Add `CARD_LIGHT_OVERLAY_STYLE` (plus base border-radius style), `LIGHT_FLOOR_ELLIPSE_SQUASH = 0.26`, `CARD_LIGHTING_KEYFRAMES` and `CARD_LIGHTING_FADE_AFTER_FLIP`; replace the duplicated Canvas blue literal with `ELECTRIC.blue`. Keep all helpers in `app/lucky-card-reveal.js`; add no module.
2. **Reduced-motion regression.** Extend the existing reduced-motion Playwright test with a MutationObserver and `getContext('2d')` counter plus a rAF overlay sampler: all five overlays exist and stay `<= 0.01`, zero canvases are added and zero 2D contexts requested, static contact shadow/reflection remain, storage writes once and no page errors occur.
3. **Replay regression.** Add a next-day Playwright test: complete a Standard reveal, rewrite the stored `revealDate` to yesterday, reload, prove the reset baseline (no stage/reflection/canvas, overlays disabled, card/flip at rest, button visible), then draw Premium and prove a complete second reveal (depth peaks, 180° flip, reflection, final overlays `< 0.1`, daily replaced, collection appended, one event, no errors). The test comments the absence of an in-place redraw path.
4. **Three-tier browser verification.** Extend the per-tier Playwright loop: read computed geometry (seven slices, 8 px thickness, `preserve-3d`, `1100px` perspective, two backface-hidden faces, five overlays covering the card with expected blend modes, contact-shadow geometry), assert both plasma faces use the tier angle (90°/225°/45°) with identical stops, install a rAF kick sampler and assert the rendered final-impact displacement/scale/rotateY/tilt/brightness in the 200 ms before the flip matches the tier's beam-away direction, and assert final overlays `< 0.1` plus reflection placement after completion.
5. **Timing collision repair (owner approved 2026-12-20).** Browser probes show the final-impact target keyframes are erased by Motion's `eraseKeyframes` for Premium/Flagship because `finalHitStartTime + 0.4 + 0.2` is one floating-point ULP greater than `finalHitStartTime + 0.6`, so the throw segment (`latest > startTime`) erases the kick target. Standard is bit-equal and retains the kick. After the owner approved the visual-boundary change, `finalContactAbs`/`FINAL_IMPACT_DURATION = 0.2` define the impact end and `flipAbsTime = finalContactAbs + FINAL_IMPACT_DURATION` starts the throw, keeping the timestamps bit-identical so the authored Premium/Flagship kick renders; constants/timings are unchanged (difference < 1e-15 s). Motion 15's WAAPI sampling smooths the 0.2 s peak, so the browser test requires a clear kick signal with the authored direction rather than an exact peak value.
6. **WebKit investigation.** Check whether Playwright's WebKit build can be installed and whether the existing reveal spec can run against it without adding a dependency; report findings as Linux headless WebKit coverage, never as Safari verification. Do not add a permanent WebKit project unless the owner asks.

## Complexity Tracking

No constitutional violations. All runtime changes stay in the existing component; no new files in `app/`, `components/` or `public/`.
