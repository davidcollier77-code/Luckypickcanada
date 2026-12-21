# Evidence: Lucky Pick Canada engraved metal collectible card family (Spec 328)

**Date:** 2026-12-21
**Environment:** Node v26.15.1, pnpm 10.30.3, Playwright Chromium 1259 (headless, software Canvas 2D), production build served with `next start`.
**Base / branch:** `1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5` (`main`, Spec 327 PR #2220 test follow-up) · `freebuff/447f5646dbe1c87c915d7544` (same pre-task HEAD).

## 1. Artwork assets affected (11 fronts, 33 files)

Every front asset in `app/lucky-card-content.js` was rebuilt in place at the same path as PNG, WebP and AVIF. All 33 outputs are `560x810` with a transparent rounded silhouette (`r=32`), a shared machined metal chassis, recessed art aperture `(18,26,524,746,r=15)`, tier metal palette, precision corner ticks and the bottom hallmark `LUCKY PICK CANADA · SERIES 1`.

| # | Card (ID) | Tier | Base path in `public/` | PNG bytes | WebP bytes | AVIF bytes |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 1 | Number Seeker (`number-seeker`) | Standard | `standard-card-number-seeker` | 944,654 | 80,386 | 33,764 |
| 2 | Iron Horseshoe (`iron-horseshoe`) | Standard | `standard-card-iron-horseshoe` | 955,565 | 74,046 | 32,491 |
| 3 | Emerald Four-Leaf (`emerald-clover`) | Standard | `standard-card-emerald-four-leaf` | 961,500 | 76,568 | 32,433 |
| 4 | Guiding Star (`guiding-star`) | Standard | `standard-card-guiding-star` | 973,613 | 79,144 | 33,039 |
| 5 | Optimist's Path (`optimists-path`) | Standard | `standard-card-optimists-path` | 946,012 | 61,392 | 27,934 |
| 6 | Cosmic Flow (`cosmic-flow`) | Standard | `standard-card-cosmic-flow` | 1,011,080 | 79,884 | 31,812 |
| 7 | Northern Lights (`northern-lights`) | Premium | `premium-card-northern-lights` | 950,972 | 65,984 | 28,828 |
| 8 | Coast-to-Coast Tale (`coast-to-coast-tale`) | Premium | `premium-card-coast-to-coast-tale` | 965,135 | 102,396 | 40,107 |
| 9 | Lucky Canadian Moose (`lucky-canadian-moose`) | Premium | `a_polished_high_detail_card_illustration_poster_i` | 1,222,688 | 161,596 | 66,315 |
| 10 | Golden Maple Clover (`flagship-card`) | Flagship | `flagship-card-golden-maple-clover` | 962,709 | 79,760 | 34,084 |
| 11 | Lucky Golden Pick (`lucky-golden-pick`) | Flagship | `flagship-card-lucky-golden-pick` | 1,081,901 | 126,072 | 49,077 |

- Totals: PNG 10,975,829 B; WebP 987,228 B; AVIF 409,884 B (11,378,941 B across 33 files).
- Tier material identities: Standard warm bronze/copper/dark metal; Premium cool steel/pewter/silver-blue; Flagship rich gold.
- Lucky Golden Pick keeps the moonlit mining scene, pickaxe, rocks, gold and night-sky palette, rendered as engraved gold metal with enamel-inlaid colour and exact composited lettering: `THE LUCKY / GOLDEN PICK`, `LUCKY PICK CANADA.CA`, `Strike gold in the moments you least expect.`, `FLAGSHIP EDITION / FLAGSHIP TIER`.
- Card backs are unchanged: `public/IMG_20260728_220305_112042.{png,webp,avif}` have no diff (`git diff --quiet` exit 0). Card IDs, titles, descriptions, quotes, tier assignments, weights and mappings in `app/lucky-card-content.js` / `app/lucky-card-data.js` have no diff.
- Visual evidence: [all-11-stored-desktop.jpg](all-11-stored-desktop.jpg) (all 11 stored production renders, settled), [flagship-pair.jpg](flagship-pair.jpg) (Golden Maple Clover next to Lucky Golden Pick, actual production renders), [mobile-360-golden-pick.jpg](mobile-360-golden-pick.jpg).

## 2. Physical construction in `app/lucky-card-reveal.js`

- **Body and edges:** kept `CARD_THICKNESS_PX = 8`, 7 slices, face transforms at `±4 px` and `perspective: 1100px`. Slice fills replaced paper-core cream gradients with dark tier-metal `CARD_SIDE_METAL` gradients and a narrow machined highlight/brushed pattern; outer slices remain bright tier-foil rims. Added `data-card-edge-material` and shared `CARD_METAL_SURFACES` on both face frames so no cream backing can appear behind transparent margins or on image failure.
- **Back artwork:** untouched `512x512` file fitted via `CARD_BACK_ART_STYLE` (`width 165.6958%`, `left -32.6861%`, `top -7.072%`) inside `data-card-back-art="fitted"`; the measured visible card `[101,44]-[410,466]` fills the body width with narrow top/bottom metal rails and no crop. See [card-back-fitted.jpg](card-back-fitted.jpg).
- **Stored/replay front:** flip wrapper gets static `rotateY(180deg)` when `isReady && isRevealed && !isGenerating`; stored same-day loads, reduced motion and failure paths show the front.
- **Shared finish layers:** added `brushed`, `engrave`, `rim-light`, `metal-sweep` and `metal-rim` layers in `CardFinish`, driven by the existing Motion sequence and tier accent. Existing gloss/specular/bevel/glint/tier-bloom layers remain. No Coast-to-Coast styling exception remains; all 11 cards use `data-card-frame="polish"` + shared metal surface with tier-only escalation.
- **Choreography (existing `useAnimate` sequence and timings):** added 0.3 s pre-impact anticipation coil (compression, tilt and backup along the kick's axis signs), weightier throw (`x/y/rotateY/rotateZ/rotateX`, `brightness(1.55)`), off-axis flip tumble `rotateX [0,6,2.5,0]` / `rotateZ [0,-2,1.1,0]` over the existing 1.2 s flip, core contact shadow `data-card-shadow="contact-core"` that lifts and lands with the card, back sweep before contact, front sweep across arrival, and perimeter rim highlights. All layers return to zero so settled artwork stays crisp. The existing blue-white plasma and tier-coloured molten-metal Canvas passes, two-canvas architecture, adaptive graphics profile, audio files/scheduling, storage keys, daily limit and anti-repeat are untouched.
- **Reduced motion and fallbacks:** unchanged motion gating (zero canvases, static overlays/shadow/reflection) and existing Canvas/context/image failure paths; failed front image keeps the shared metal body and fallback text.

Visual evidence for choreography: [golden-pick-reveal-choreography.jpg](golden-pick-reveal-choreography.jpg) (anticipation, final kick/edge, mid-flip thickness, arrival sweep, settled front).

## 3. QA coverage added

- `__tests__/lucky-card-reveal-presentation.test.js`: structural guards for dark tier-metal side slices, fitted back style, static stored front orientation, metal finish layers, shared surface/no Coast bypass, choreography/anticipation/throw/off-axis flip, core shadow, sweep/rim sequences; Sharp checks for all 11 assets × PNG/WebP/AVIF geometry `560x810`, transparent corner/edges/full silhouette bounds, size caps and tier border-metal chroma.
- `tests/visual/lucky-card-reveal-vfx.spec.ts`: extended depth/lighting sampler with core shadow, metal sweep and rim checks; reduced-motion metal-layer assertions; four new production tests × desktop/mobile-390/mobile-412:
  - all 11 actual stored fronts render at 280×405 from their AVIF assets with the shared silhouette/frame/finish layers, fitted back artwork, expected front/back orientation, no overflow, no backing slab, tier-appropriate metal and clean page errors;
  - untouched back artwork fits full-width inside the body with 8–15 px metal rails and stored reloads show the front;
  - a failed front image keeps the shared metal body and never exposes a backing slab;
  - a 360 px phone viewport keeps the card fitted with no horizontal overflow.
- `tests/visual/impact-map.json`: narrow rule matching the 11 front assets and untouched card-back files → `lucky-card-reveal-vfx.spec.ts` only (plus existing global homepage selection).
- `__tests__/playwright-smart-scheduling.test.js`: selector test covering all 11 asset paths and the back asset across all formats.
- `tests/visual/lucky-card-reveal-vfx.spec.ts` tab hide/show test now waits for audio preparation/Motion start (computed card filter changes from `none`) before the virtual-time jump, removing a race where moving audio re-anchoring could happen while hidden.

## 4. Local verification results

| Check | Result |
| --- | --- |
| `pnpm exec prettier --check` on changed code/config (`app/lucky-card-reveal.js`, `__tests__/lucky-card-reveal-presentation.test.js`, `__tests__/playwright-smart-scheduling.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts`, `tests/visual/impact-map.json`, `.specify/feature.json`) | PASS — "All matched files use Prettier code style!" |
| Focused Vitest (`lucky-card-reveal-presentation`, `lucky-card-collection`, `lucky-card-tier-presentation`, `playwright-smart-scheduling`) | PASS — 4 files / 72 tests |
| `pnpm exec tsc --noEmit` | PASS (exit 0) |
| `git diff --check` | PASS (exit 0) |
| Clean production build (`rm -rf .next && pnpm run build`) | PASS (exit 0) |
| Build size `du -sb .next public` | `.next` 422,225,302 B + `public` 43,166,396 B = **465,391,698 B = 443.832 MiB** (< 495 MiB; 51.168 MiB headroom) |
| Production Playwright `tests/visual/lucky-card-reveal-vfx.spec.ts` (17 tests × desktop 1440×900, mobile-390, mobile-412 = 51) | **PASS — 51/51** (4.2 m, 2 workers, local retries 0) |
| Production Playwright `tests/visual/lucky-reveal-selection.spec.ts` + `tests/visual/crystal-ball-daily-limit.spec.ts` | PASS — 13/13 (22.6 s) |
| Production 360 px probe (stored Lucky Golden Pick) | PASS — innerWidth 360, scrollWidth 360, card 280×405 at x=40; all 11 stored fronts 280×405, `naturalWidth 560`, `naturalHeight 810`, `currentSrc` AVIF |
| Reduced motion / replay / image failure / back fit / all 11 assets | PASS — covered in the 51/51 suite above |
| `SPEC_KIT_BASE_REF=1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5 ./freebuff-verify.sh --pre-submit` | PASS (exit 0; Spec Kit artifacts verified, 454 Python QA-checker tests OK; only the pre-existing unrelated `__tests__/hero.test.js` focus advisory) |

### Defects found and fixed during QA

- Premium mobile-390/412 kick sampling initially read a low rotateY (`0.2`, `0.7`) when sparse frames sampled the transition into the final impact, because anticipation tilted opposite to the kick and crossed zero while brightness was already above 1.1. Anticipation now stays on the kick's side of rest on every kicked axis (`y: finalKickY * 0.22`, `x: 2.4 * knockX`, `rotateY: 2.4 * knockX`), and the throw keeps the same direction; tier stress run 18/18 PASS, final full suite 51/51 PASS.
- Desktop tab hide/show test raced audio re-anchoring against the immediate virtual-time hide; test now waits for the Motion sequence to start before hiding. Repeated 6/6 PASS and included in the final 51/51 PASS.
- Desktop back-fit assertion initially compared perspective-projected width to the nominal 280 px face; changed to compare rendered back image width against the rendered face width (`512/309`) with rail bounds relative to the rendered face.

## 5. Final manual visual review

Reviewed the settled production captures (desktop 1440×1000 and 360×740):
- All 11 fronts share the same silhouette, machined rim, recessed aperture and bottom hallmark; Standard bronze/copper, Premium silver/pewter and Flagship gold read as separate tier metals from one manufacturer.
- The oversized yellow/cream backing is gone: transparent margins no longer expose a slab; the body is dark tier metal with narrow bright rims and visible thickness at mid-flip.
- Golden Maple Clover and Lucky Golden Pick side by side read as two designs in the same engraved-gold flagship family; Golden Pick is no longer parchment/tarot.
- Choreography review shows a grounded back card in anticipation, a bright kick with a solid layered edge as the card turns, a mid-flip front with golden edge thickness, arrival with a diagonal metal sweep and rim highlight, and a clean settled front.
- The untouched card back is complete (no crop) with narrow dark metal rails.
- The 360 px layout has no horizontal overflow and keeps the card fully visible.

## 6. Collection maintenance and limitations

- Evidence collection: 5 curated JPEGs in this directory total 650,960 B (0.62 MiB), each referenced above; temporary generation scripts and intermediate PNG captures lived under ignored local `artifacts/` and were removed before commit. No visual regression baselines were changed.
- `tests/visual/shard-plan.json` keeps its CI-measured weights; the added tests live in the already-registered reveal spec and weights should refresh from the next green Visual QA timing artifact.
- Headless Chromium software rendering only; no WebKit/Safari, physical handset, hardware GPU/gamma or audio-device verification was performed. Production verification used the built Next.js server (`next start`) at desktop 1440×900, mobile-390 390×844, mobile-412 412×915 and the 360×740 probe.
- Subjective cinematic/artistic quality remains an owner visual judgment; the checks above prove structure, pixels, behaviour and non-regression.
