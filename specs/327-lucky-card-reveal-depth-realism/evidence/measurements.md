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
- `getBeamLightDirection(tier)`: Standard origin left-middle, Premium right-top, Flagship left-bottom. Non-final hits use `getBeamKnockDirection(hitIndex)` so each impact kicks the card away from and then pulls it toward the incoming beam corner.
- Overlays (all `aria-hidden`, `pointer-events-none`, `opacity` driven by the single existing `animate(sequence)`): `back-shade` / `front-shade` sweep `[0, 0.92, 0.5, 0]` across the flip; `back-plasma` `[0, 0.92, 0.72, 0.2]` and `front-plasma` `[0, 0.9, 0.66, 0]` from final contact; `front-molten` `[0, 0.82, 1, 0.55, 0]` after flip end; `getCardPlasmaLightStyles` sets the gradient angle from the beam corner.
- `data-card-shadow="contact"`: ground shadow scales `1 → 0.7 → 1` / `1 → 0.84 → 1` and fades `0.5 → 0.26 → 0.5` with the throw, so the card visibly lifts away from its shadow.
- `data-card-reflection="{tier}"`: revealed tier-metal reflection pool on the floor beside the countdown.

### Canvas 2D
- `strokeElectricalPoints` rewritten to tapered `traceVariableRibbon` fills: five passes (deep 5.4 @ 0.14, blue 3.0 @ 0.3, cyan 1.42 @ 0.78, hot 0.64 @ 0.92, white 0.27 @ 0.92) with per-bolt taper and pinch seeds; branches taper at 0.86.
- `drawCardStrikeLighting`: foreground rounded rim gradient on the beam-facing card edge (9 px + 2.4 px strokes) plus background beam-side halo and elliptical floor pool, using the card's live viewport box during strikes.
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
| Build size `.next` 421,670,946 B + `public` 38,768,173 B | **460,439,119 B = 439.11 MiB** (< 495 MiB, 55.89 MiB headroom) |
| Production Playwright `tests/visual/lucky-card-reveal-vfx.spec.ts --project=desktop` (`CI=1`) | PASS — 12/12 (1.7 m) |
| Production Playwright same spec `--project=mobile-390 --project=mobile-412` (`CI=1`) | PASS — 24/24 (1.7 m) |
| `git diff --check` | PASS (exit 0) |
| `SPEC_KIT_BASE_REF=73dc6723fdf7f74166da7b967ddc82fa3de507be ./freebuff-verify.sh --pre-submit` | see PR handoff |

## Real capture review

Temporary Playwright captures (Premium desktop charge / mid-flip / post-flip, Flagship desktop post-flip, Standard mobile-390 mid-flip / post-flip) were reviewed and removed before commit.

- Charge frame: card back shows a beam-side cool rim and soft halo matching the beam corner; the card body shadow is grounded below.
- Mid-flip frames: the 8 px body reads as a solid edge (about 9 px projected at 45°) with tier-foil rims and a lit paper core; the revealed front already carries the directional plasma light from the beam side.
- Post-flip frames: tier-colored molten rim/pool/drips remain the main material; the blue-white metal arcs and plasma glints read as secondary; floor reflection and card under-spill stay bounded to the card/floor.
- Issue found and fixed during review: edge slices originally shared the exact `z = ±4 px` planes with the art faces; they now stop 0.6 px short so the faces never z-fight. The depth Playwright test likewise treats the middle slice's computed 2D matrix as valid while still requiring seven distinct offsets.

## New automated coverage

- `__tests__/lucky-card-reveal-presentation.test.js`: new "Lucky Card reveal physical depth contract" block (4 tests) pinning thickness constants, face transforms, perspective, markers, beam-direction helpers, overlay sequence entries, tapered ribbon passes, depth-separated arcs/sparks, metal arcs, floor pool, card spill and untouched identity palettes.
- `tests/visual/lucky-card-reveal-vfx.spec.ts`: new real-flow test "card body thickness, directional lighting and contact shadow add physical depth" (desktop + mobile-390 + mobile-412) checking 7 slices / 8 px / perspective 1100px / 2 backface-hidden faces / 5 lighting markers, sampled peaks for back-shade, front-shade, back-plasma, front-plasma and molten overlay, contact-shadow shrink/lift, final overlay opacity `< 0.1`, revealed tier reflection, single storage write, no page errors.

## Limitations

- Headless Chromium software rendering only; no physical handsets, GPU compositing variance, gamma or audio verification was performed.
- The tier-metal rim ribbons, pools and drips reviewed in captures are the existing Spec 323 material; this task adds lighting, depth and interaction around them without changing their palettes or volumes.
- Subjective cinematic quality remains an owner visual judgment; the checks above prove structure, timing, thresholds and non-regression only.

## Remaining work

- `./freebuff-verify.sh --pre-submit` output, commit, push, PR creation and consolidated report handoff are recorded in the PR description and handoff message.
