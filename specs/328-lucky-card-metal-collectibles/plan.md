# Implementation Plan: Lucky Pick Canada engraved metal collectible card family

**Branch**: `freebuff/447f5646dbe1c87c915d7544` | **Date**: 2026-12-21 | **Spec**: `specs/328-lucky-card-metal-collectibles/spec.md`

## Summary

Normalize all 11 front artworks into a shared `560x810` transparent metal collectible chassis (tier-specific metal, recessed art aperture, machined rims, bottom hallmark) while preserving each existing illustration and file path, then rebuild Lucky Golden Pick's inner artwork as engraved gold metal with exact composited lettering. In `app/lucky-card-reveal.js`, replace paper-core edge slices with dark metallic side slices, fit the untouched back artwork inside the body, fix stored-reveal front orientation, remove the Coast exception, and add orientation-reactive metallic finish/rim layers and choreography within the existing Motion/Canvas/CSS 3D systems.

## Technical Context

- **Language/stack**: Next.js app, React, Motion (`useAnimate`), Canvas 2D, CSS 3D transforms, Tailwind/inline styles.
- **Assets**: local `public/` PNG/WebP/AVIF. Offline generation uses existing devDependency `sharp` plus Chromium text rendering; no runtime dependency.
- **Canvas/geometry contract**: card `280x405`, ratio `0.69136`, thickness `8px`, 7 edge slices, face offsets `±4px`, perspective `1100px` (preserve unless a test justifies change).
- **Lighting contract**: keep `[data-card-lighting]` values `back-plasma`, `back-shade`, `front-plasma`, `front-molten`, `front-shade` in that order.
- **Audio/timing**: keep `HIT_DURATION`, `FINAL_FLIP_TIME`, `FINAL_FLIP_DURATION`, `POST_FLIP_DISSIPATION`, all sound files and scheduling.
- **Storage/navigation**: keep daily key, anti-repeat, collection, sharing, controls and routes.

## Constitution / Governance Checks

- Spec Kit artifacts: this spec, plan, tasks, checklist and evidence under `specs/328-lucky-card-metal-collectibles/`; `.specify/feature.json` points here.
- Owner authorization supersedes Spec 327's "front artwork untouched" restriction only; card backs remain untouched.
- Update existing structural tests only where the old assertion pinned superseded construction (paper-core slices, Coast exception, whole-container `object-fit` assumptions), keeping all unrelated guards.
- Visual QA selector: add a fail-closed front-asset rule selecting `lucky-card-reveal-vfx.spec.ts` and update selector tests accordingly.

## Asset pipeline

1. Read original PNGs from `public/` (backed up under ignored `artifacts/source-cards/`).
2. For each of 10 existing fronts, crop to its measured visible bounds, normalize to the shared aperture `524x746` at `(18,26)` in a `560x810` canvas, and mount in the shared chassis.
3. Chassis layers: transparent rounded outer silhouette (`r=32`), tier-metal base gradient and brushed grain, 4 px machined outer rim with bevel highlight/groove, inner recessed plate, precision corner ticks, art-aperture lip/inset shadow, bottom engraved hallmark `LUCKY PICK CANADA · SERIES 1`, subtle baked sheen.
4. Tier palettes: Standard warm dark bronze/copper; Premium cool steel/pewter; Flagship rich gold.
5. Lucky Golden Pick: generate/reinterpret the mining scene as dark engraved gold metal and enamel (moon, mountains, spruce forest, raised gold pickaxe, faceted nuggets, gunmetal rocks), then composite exact Cinzel-typed title `THE LUCKY / GOLDEN PICK`, brand `LUCKY PICK CANADA.CA`, quote `Strike gold in the moments you least expect.`, and `FLAGSHIP EDITION / FLAGSHIP TIER` plus pips and gold frame. No generated text allowed.
6. Export PNG, WebP and AVIF in place at existing paths; verify alpha bounds, dimensions, file sizes and visual contact sheets including Golden Maple Clover vs Lucky Golden Pick side by side.

## Reveal implementation

1. **Back presentation**: keep back asset untouched; position/scale its `img` inside the back face using measured visible bounds so the visible `309x422` card fits the `280x405` body with narrow metal rails and no crop of card-back artwork.
2. **Stored front fix**: give the flip wrapper a revealed static `rotateY(180deg)` outside active generation so stored/replay/reduced-motion loads show the front.
3. **Edge stack**: keep 8 px/7 slices; change slice fills from cream/paper to dark metallic tier side colors with narrow bright rim slices and highlight lines. Remove Coast bypass.
4. **Shared metal finish**: add `data-card-metal-*` layers inside CardFinish/front-back faces: brushed satin grain, machined rim highlight, engraved vignette/relief shade, and a sweep highlight whose position/angle is driven by existing animation state/pointer of flip rotation.
5. **Choreography**: in the existing `useAnimate` sequence add pre-flip anticipation (small back tilt/compress), heavier lift arc, deeper 3D rotation with Y/Z perspective tilt, orientation-reactive front/back shading, sheen that travels during peel/arrival, contact shadow/reflection lift response, and a controlled post-flip settle with one final artwork-revealing sweep. Keep timings/audio constants; gate loops under reduced motion.
6. **Canvas interaction**: keep two-canvas renderer, plasma arcs and molten pools; add subtle card-area exclusion/lighting response if safe without intensity inflation. Update adaptive/readiness untouched unless required.
7. **Fallback**: failed front image keeps existing fallback UI and metal body; no blank backing.

## Files likely to change

- `public/*card*.png/.webp/.avif` (22 assets: 11 fronts × 2 derivatives + PNGs; back files untouched)
- `app/lucky-card-reveal.js`
- `__tests__/lucky-card-reveal-presentation.test.js`
- `tests/visual/lucky-card-reveal-vfx.spec.ts`
- `tests/visual/impact-map.json`, `tests/visual/shard-plan.json` (only if measured duration changes)
- `__tests__/playwright-smart-scheduling.test.js` (selector rule test)
- `specs/328-*`, `.specify/feature.json`, Memory Bank docs
- Possibly `app/globals.css` / `themes/default/*` only if reveal layer classes belong there (prefer inline/JS style scoped in component)

## Verification

1. Asset script assertions: 11 assets × 3 formats, `560x810`, visible alpha bounds `[0,0,559,809]`, no transparent interior holes, corner transparency, consistent ratio; generated contact sheet review.
2. `pnpm exec vitest run __tests__/lucky-card-reveal-presentation.test.js __tests__/lucky-card-collection.test.js __tests__/lucky-card-tier-presentation.test.js __tests__/playwright-smart-scheduling.test.js`
3. Prettier check on changed supported files; `pnpm exec tsc --noEmit`; clean `rm -rf .next && pnpm run build`; measure `.next` + `public`.
4. Production Playwright: `lucky-card-reveal-vfx.spec.ts`, `lucky-reveal-selection.spec.ts`, `crystal-ball-daily-limit.spec.ts` against production server at desktop, mobile-390, mobile-412, plus custom 360 px production checks and screenshots for all 11 fronts stored/revealed and Golden Maple vs Golden Pick side-by-side.
5. Replay, reduced motion, failed image load, stored front reload, horizontal overflow, layer leak, performance sanity.
6. Full diff review, `./freebuff-verify.sh --pre-submit`, Memory Bank health update, commit, push, regular PR per `PR_SUBMISSION.md`.
