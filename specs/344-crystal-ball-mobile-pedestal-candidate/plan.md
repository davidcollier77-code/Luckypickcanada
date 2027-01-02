# Implementation Plan: Crystal Ball mobile pedestal image delivery

**Branch**: `freebuff/dab172f8c35da2523547fc9a` | **Date**: 2027-01-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/344-crystal-ball-mobile-pedestal-candidate/spec.md`

## Summary

Add a 576w AVIF/WebP intermediate pedestal derivative generated from the retained 716x875 PNG, insert it between the existing 420w and 716w candidates in both `<source>` srcsets, and leave every other artwork, CSS, animation, audio, loading-priority, fallback, sky, config and resource-readiness file unchanged. Extend the existing unit and Playwright coverage for srcset metadata, candidate selection, viewport matrix, resource-readiness deduplication and fidelity, then repeat the matched local Lighthouse mobile runs to compare medians.

## Technical Context

**Language/Version**: Next.js 16.5.3 App Router, React 19.3.1, TypeScript/JavaScript; Node.js 26.15.1, pnpm 10.30.3.

**Primary Dependencies**: None added or changed; Sharp is already used by the repository image workflow and tests.

**Storage**: No storage, database, API, service-worker or analytics change.

**Testing**: Vitest guards in `__tests__/feature-image-social-sharing.test.js` and `__tests__/resource-readiness-image-identity.test.js`; Playwright regression coverage in `tests/visual/crystal-ball.spec.ts` using the existing configuration and Standard browser mode.

**Target Platform**: Production Next.js build served by the existing Cloudflare Workers/OpenNext deployment; Chromium desktop and mobile Playwright projects.

**Project Type**: Web application.

**Performance Goals**: Reduce the mobile LCP pedestal transfer at PageSpeed's 412x823 DPR 1.75 viewport from 226,663 bytes (716w AVIF) to 123,249 bytes (576w AVIF), a 103,414-byte (45.6%) saving, with no code splitting, preload, priority or animation change. Preserve desktop 100% behavior.

**Constraints**: Preserve the original PNG, 420w/716w derivatives, WebP/PNG fallbacks, intrinsic 716x875 dimensions, `sizes`, eager/high-priority loading, alt text, glow animation states/timing, golden leaf, sky backdrop, all audio, visual baselines, analytics/GTM, unrelated pages, dependencies and global rendering settings. Production build `.next` + `public` must stay strictly below 495 MiB.

**Scale/Scope**: `app/components/CrystalBall/CrystalBall.tsx`, two new files under `public/assets/`, two existing Vitest guard files, `tests/visual/crystal-ball.spec.ts`, `tests/visual/impact-map.json` (asset mapping for Crystal Ball pedestal files), Spec Kit records, Memory Bank.

## Constitution Check

- `AGENTS.md` (shared and Freebuff 🔵 sections), `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the four Memory Bank files, `.docs/manifest.json` task groups, `.freebuff/testing.md`, and both Playwright skill files were read before implementation; `.docs/` is read-only.
- Spec Kit sequence specify → plan → tasks → implement is recorded under `specs/344-crystal-ball-mobile-pedestal-candidate/` with a quality checklist.
- No protected file, dependency, workflow, secret, configuration, analytics, audio, baseline or unrelated page is changed. `.specify/feature.json` is task state.
- The change is restricted to the verified LCP image candidate and its regression coverage. The glow CSS and gold CTA sheen remain unchanged because the reported non-composited entry is misattributed and does not affect the Performance score.

## Evidence and Baseline

- Owner PageSpeed mobile report (captured January 1, 2027, 3:38 PM PST; Moto G Power emulation, Lighthouse 13.9.0, Slow 4G): Performance 86, Accessibility 100, Best Practices 92, SEO 100, FCP 1.1 s, LCP 4.1 s, TBT 70 ms, CLS 0.009, Speed Index 2.6 s, image-delivery savings 224 KiB, no field data.
- Production HTML inspected against current main: pedestal `<picture>` has AVIF srcset `420w, 716w` and WebP srcset `420w, 716w`, `sizes="(max-width: 560px) 75vw, 420px"`, PNG fallback, eager/high priority, intrinsic 716x875. Mobile sky picture is unchanged (`crystal-ball-bg-mobile.avif`, 115,765 bytes, eager low priority).
- Owner report LCP element: pedestal `<img>` displayed 541x661 device px; transfer 221.4 KiB; the report's non-composited element `ballInnerGlow` animates `background-position-x` per `pulseGlow`.
- Local production build baseline, Lighthouse 13.9.0 mobile Slow 4G, 3 runs on `http://127.0.0.1:3100/crystal-ball`: Performance 88 / 89 / 87; FCP 1213 / 1215 / 1210 ms; LCP 3916 / 3768 / 3913 ms; TBT 69 / 67 / 107 ms; CLS 0.00837 / 0.00871 / 0.00840; Speed Index 1323 / 1403 / 1374 ms; total 904,585 bytes. Local probe at 412x823 DPR 1.75 confirmed LCP = pedestal, `currentSrc` `/assets/crystal-ball-pedestal.avif`, naturalWidth 309 (density-corrected), rect 309x377.6 CSS, transferSize 226,963 (encoded 226,663).
- Served production CSS: `pulseGlow`, `gatherEnergy`, `preRevealFlash`, `warmPulse` animate only `transform`/`opacity`; runtime `document.getAnimations()` confirms the glow animation only has transform keyframes. The only `background-position-x` animation in served CSS is `.gold-3d-btn:not(.gold-btn-glow)::after` `goldCtaSheen`; Lighthouse's trace pairing misattributes it to `pulseGlow`/`floatBall`. The existing composited `.gold-sheen` alternative is used by Lucky Meter. No glow or CTA change is made.

## Design Decisions

1. **Candidate width 576w.** At DPR 1.75 the representative portrait sizes resolve to: 320x568 → 75vw = 240 CSS px → 420 needed (420w stays selected); 360x640/780 → 270 CSS px → 472.5 needed; 390x844 → 292.5 CSS px → 511.875 needed; 412x823 → 309 CSS px → 540.75 needed; 430x932 → 322.5 CSS px → 564.375 needed. A 560w candidate misses 430x932 by 4.375 px and would force the 716w master; 576w covers every portrait representative phone at DPR 1.75 with only 2.06% headroom at worst. Selection follows the declared `sizes` slot (75vw at viewports up to 560px wide, otherwise 420px) multiplied by DPR: 420w covers DPR 1 and 320x568 at DPR 1.75; 576w also covers narrow DPR 2 portrait phones (320x568 needs 480 px; 360x640/780 need 540 px); 716w remains for wider DPR 2 slots (390x844 needs 585 px; the 420px desktop slot at DPR 2 needs 840 px), 390x844 at DPR 3 (877.5 px) and 844x390 landscape at DPR 1.75 (735 px). 576w is 123,249 bytes (45.6% below 716w) versus 560w at 119,022 bytes; the extra 4,227 bytes avoid loading 226,663 bytes on 430x932.
2. **Encoding quality.** Generate from `public/assets/crystal-ball-pedestal.png` with Sharp: AVIF quality 65, effort 6 (existing 420w uses q60 and 716w uses q75); WebP quality 82, effort 6 (matches the existing 420w WebP setting). Result: 576x704, AVIF 123,249 bytes, WebP 175,326 bytes, alpha preserved. The size is derived from source pixels rather than downscaling the display below 541 px: 576w > 540.75 required at the PageSpeed viewport.
3. **Minimal markup change.** Keep the same `<picture>` structure, `sizes`, source order, PNG fallback, intrinsic width/height 716/875, `loading="eager"`, `fetchPriority="high"`, `decoding="async"` and alt text. Only the two `srcSet` strings and the explanatory comment change.
4. **No `sizes` change.** Leave `(max-width: 560px) 75vw, 420px` unchanged. It already gives the intended selection at the PageSpeed and representative viewports; changing it would alter narrow 320px behavior and expand scope without evidence of benefit.
5. **No sky change.** `crystal-ball-bg-mobile.avif` is 1200x800 and `object-fit: cover` in portrait renders at about 1252 CSS px wide (~2191 device px at DPR 1.75), so it is not oversized. The report's sky saving is compression-only and the existing low-priority eager behavior stays unchanged.
6. **Resource-readiness.** The hub registers the 420w pedestal; `renderedImageWidth()` reads width descriptors from the enclosing `<picture>` srcset, so a painted 576w derivative satisfies the 420w requirement without a second request. No manifest edit is needed; add a regression test for the 576w painted source.
7. **Tests and impact map.** Update exact srcset/asset guards in `__tests__/feature-image-social-sharing.test.js`; add 576w widths/metadata; extend `tests/visual/crystal-ball.spec.ts` to accept the new candidate, assert source lists and add a DPR 1.75 selection/viewport check plus desktop/DPR 3/landscape coverage; add a painted 576w hub dedupe test in `__tests__/resource-readiness-image-identity.test.js`; map `public/assets/crystal-ball-pedestal*` to the Crystal Ball visual specs in `tests/visual/impact-map.json`.
8. **Verification.** Run a fresh production build, browser probes across the seven representative viewports with DPR 1, 1.75 and 3 as appropriate (candidate, bytes, priority, layout/overflow, duplicate requests, desktop unchanged), fidelity comparison at 541x661 and visual screenshot review, then matched Lighthouse mobile runs (same port after rebuilding, same Lighthouse 13.9.0, same Chrome, same flags) to compare medians. Run focused Vitest, `pnpm exec tsc --noEmit`, Prettier on changed supported files, Crystal Ball Playwright specs via `./scripts/playwright-cli.sh test`, build-size check, Memory Bank update and `./freebuff-verify.sh --pre-submit`.

## Project Structure

### Documentation

```text
specs/344-crystal-ball-mobile-pedestal-candidate/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source, assets, tests and documentation

```text
public/assets/crystal-ball-pedestal-576w.avif        # new 576x704 AVIF, q65 effort 6, 123,249 B
public/assets/crystal-ball-pedestal-576w.webp        # new 576x704 WebP, q82 effort 6, 175,326 B
app/components/CrystalBall/CrystalBall.tsx           # srcset lists + comment only
__tests__/feature-image-social-sharing.test.js      # srcset and asset metadata guards
__tests__/resource-readiness-image-identity.test.js  # painted 576w dedupe guard
tests/visual/crystal-ball.spec.ts                    # srcset, selection and viewport coverage
tests/visual/impact-map.json                         # pedestal asset path mapping
.specify/feature.json                                # active Spec Kit task pointer
memory-bank/*.md                                     # milestone, decisions and evidence
```

## Risks and Mitigations

- **Wrong candidate at a breakpoint:** verify `currentSrc` at all seven representative viewports at DPR 1.75 and at DPR 1/2/3 where relevant; leave `sizes` unchanged to preserve baseline selection.
- **Visual quality loss:** generate from the original PNG, compare PSNR/SSIM at 541x661 against the 716w master and PNG, and visually inspect rendered screenshots at 412x823 DPR 1.75 before keeping the asset.
- **Duplicate resource-readiness request:** verify request count in browser probe and add unit coverage for a painted 576w source; hub already reads `<picture>` srcset widths.
- **Lighthouse variance:** run three matched local runs before and after on the same rebuilt production server and compare medians; report the actual score and do not pursue 100 by degrading visuals or loading.
- **Aspect-ratio subpixel difference:** 576x704 rounds slightly differently from 716x875; declared intrinsic attributes and CSS box remain unchanged. Check layout box and no visual baseline change.
- **Build size:** adding 298,575 bytes of assets keeps the build far below 495 MiB; verify with `du -sb .next public` after the production build.

## Verification Results

- **Production probes (18 fresh-load cases):** one pedestal request and zero page errors in every case; 576w selected at 360x640, 360x780, 390x844, 412x823 and 430x932 at DPR 1.75 and at 320x568 DPR 2; 420w at DPR 1, desktop 1440x900 DPR 1 and 320x568 DPR 1.75; 716w at 390x844 DPR 3, desktop 1440x900 DPR 2 and 844x390 DPR 1.75. At 412x823 DPR 1.75 the box is 309x377.7 CSS px, priority is high/eager, fallback is the PNG, and the only pedestal request is `/assets/crystal-ball-pedestal-576w.avif` (encoded 123,249 B, transfer 124,648 B).
- **Fidelity:** at 541x661 the 576w AVIF is PSNR 31.58 dB / SSIM 0.9715 against the PNG and 31.63 dB / SSIM 0.9729 against the 716w master (existing 420w: 20.56 dB / 0.8192; 716w vs PNG: 37.96 dB / 0.9908). Rendered artwork and full-page screenshots at 412x823 DPR 1.75 were visually reviewed with no visible artwork, colour, lighting, lettering, layout or glow difference.
- **Matched Lighthouse 13.9.0 mobile Slow 4G, local production build:** before runs 1-3 (Performance 88/89/87; FCP 1212.7/1214.5/1210.3 ms; LCP 3915.9/3768.2/3912.9 ms; TBT 69/67/107 ms; CLS 0.00837/0.00871/0.00840; Speed Index 1323.3/1403.2/1373.6 ms; total 904,585 B; image 348,937 B; pedestal 228,062 B) versus after runs 2-4 (Performance 94/94/94; FCP 1210.6/1208.6/1208.1 ms; LCP 3088.3/3085.8/3085.1 ms; TBT 59/82.5/36 ms; CLS 0.00889/0.00840/0.00850; Speed Index 1266.9/1208.6/1208.1 ms; total 801,202 B; image 245,523 B; pedestal 124,648 B). One post-change attempt (run 1) failed with Lighthouse `NO_NAVSTART` and was excluded. Median Performance rose 88 -> 94, median LCP fell 3912.9 ms -> 3085.8 ms, and image transfer fell 103,414 B (29.6%). Accessibility, Best Practices and SEO stayed 100. The 100 target was not reached; the remaining 123 KiB image-delivery estimate consists of compression-only suggestions for the 576w pedestal and the unchanged sky, and no quality or loading compromise is justified.
- **Tests and gates:** focused Vitest 3 files / 79 tests passed; `pnpm exec tsc --noEmit` passed; Crystal Ball Playwright spec passed 12 tests with 6 expected skips; Crystal Ball interactions spec passed 4 tests; pre-submit passed (whitespace, Spec 344 gate, 454 Python tests); production build `.next` + `public` = 103,221,350 bytes (98.44 MiB) after clearing the rebuildable cache, below 495 MiB. Prettier passes on the unit guard, impact map, `.specify/feature.json` and Spec 344 records; the three drift-baseline files were not whole-file reformatted.
