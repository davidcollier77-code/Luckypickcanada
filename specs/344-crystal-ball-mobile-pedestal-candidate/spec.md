# Feature Specification: Crystal Ball mobile pedestal image delivery

**Feature Branch**: `freebuff/dab172f8c35da2523547fc9a`

**Created**: 2027-01-02

**Status**: Implemented

**Input**: Owner request to improve the Crystal Ball (`/crystal-ball`) mobile PageSpeed performance from the January 1, 2027 mobile report (Performance 86, LCP 4.1 s, image-delivery savings 224 KiB) through the smallest evidence-backed change that preserves artwork, effects, animations, audio, fallbacks, accessibility, desktop results and visual baselines.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Mobile DPR 1.75 visitors download a pedestal sized for the rendered box (Priority: P1)

A visitor on the Lighthouse Moto G Power viewport (412x823, DPR 1.75) opens `/crystal-ball`. The 75vw artwork slot is 309 CSS px (540.75 physical px), so the browser currently chooses the 716w AVIF master (226,663 bytes) instead of a candidate matched to the displayed size. An intermediate 576w AVIF (123,249 bytes) is selected instead and the LCP pedestal transfers 103,414 fewer bytes (45.6%) with no code, markup priority, format, fallback or layout change.

**Why this priority**: The pedestal is the LCP element and the 716w master is the only oversized mobile image candidate; the sky backdrop is correctly sized by `object-fit: cover` and the 420w/716w endpoints still serve DPR 1 and high-density DPR 3 displays.

**Independent Test**: Load `/crystal-ball` at 412x823 DPR 1.75 against a production build and confirm `currentSrc` is `/assets/crystal-ball-pedestal-576w.avif`, the requested pedestal bytes are 123,249, the 420w warm-up derivative is not requested, and the artwork box, fallbacks, priority and glow geometry are unchanged.

**Acceptance Scenarios**:

1. **Given** a 412x823 DPR 1.75 viewport with AVIF support, **When** `/crystal-ball` settles, **Then** the picture selects `/assets/crystal-ball-pedestal-576w.avif` and no `/assets/crystal-ball-pedestal.avif` request is made for the pedestal.
2. **Given** a 360x640, 360x780, 390x844, 412x823 or 430x932 portrait viewport at DPR 1.75, **When** `/crystal-ball` settles, **Then** the picture selects the 576w AVIF (sizes slot multiplied by DPR is at most 564.375 px).
3. **Given** a 1440x900 desktop DPR 1 viewport, **When** `/crystal-ball` settles, **Then** the picture still selects `/assets/crystal-ball-pedestal-420w.avif`.
4. **Given** a 390x844 DPR 3 viewport, **When** `/crystal-ball` settles, **Then** the picture still selects the 716w AVIF master for the high-density display.
5. **Given** a 844x390 landscape phone at DPR 1.75, **When** `/crystal-ball` settles, **Then** the `sizes` rule resolves to 420 CSS px and the picture still selects the 716w AVIF master.

---

### User Story 2 - Artwork and visual quality are preserved at the new candidate size (Priority: P1)

The 576w AVIF is generated from the retained 716x875 transparent PNG with the same Sharp resize pipeline used by the existing derivatives. At the rendered 541x661 device-pixel size, its rasterized fidelity stays close to the 716w master and the PNG source, and a side-by-side review shows no visible loss of artwork detail, colour, lighting, transparency or composition.

**Why this priority**: Smaller files are only acceptable if the jeweled maple leaf, crystal ball glow and gold pedestal lettering remain visually faithful on the target high-density phone.

**Independent Test**: Compute PSNR/SSIM between the 576w AVIF and the 716w master/PNG rasterized to 541x661, view the rendered 576w screenshot at 412x823 DPR 1.75 against the 716w screenshot, and confirm alpha transparency and dimensions are retained.

**Acceptance Scenarios**:

1. **Given** the 576w AVIF and WebP files, **When** inspected, **Then** they are 576x704, retain alpha transparency, and are 123,249 and 175,326 bytes respectively, both smaller than the 716w counterparts (226,663 and 231,356 bytes).
2. **Given** the 576w AVIF, **When** compared with the 716w master at 541x661, **Then** PSNR/SSIM show no new visible degradation versus the existing 420w-to-716w relationship.
3. **Given** the rendered page at 412x823 DPR 1.75, **When** the 576w image is displayed, **Then** the ball, glow, leaf, pedestal lettering and layout match the 716w rendering without clipping, distortion or colour shift.

---

### User Story 3 - Existing fallbacks, priority, effects, tests and non-target findings are preserved (Priority: P1)

The `<picture>` keeps its AVIF-first, WebP-second and PNG fallback chain, intrinsic `width=716 height=875`, eager loading, `fetchPriority="high"`, `decoding="async"`, `sizes`, accessibility alt text and artwork box. All Crystal Ball animations, audio, controls and the sky backdrop are untouched. The reported `ballInnerGlow` non-composited animation is checked against served CSS and actual animation data; no glow change is made because the glow keyframes only animate `transform`/`opacity`.

**Why this priority**: Only the verified image candidate should change; unproven animation or CSS edits would add risk without improving the measured LCP and score.

**Independent Test**: Run the focused Vitest guards and Crystal Ball Playwright specs; confirm the served CSS/animation probe shows glow animations only animating `transform`/`opacity`, while the only `background-position` animation belongs to the shared gold CTA sheen outside the glow; confirm no sky, audio, config, dependency, baseline or hosting changes.

**Acceptance Scenarios**:

1. **Given** the completed `<picture>`, **When** source metadata is inspected, **Then** the AVIF and WebP srcsets are `420w, 576w, 716w`, the PNG fallback and intrinsic dimensions are unchanged, and the loading priority attributes are unchanged.
2. **Given** the resource-readiness hub on a mobile DPR 1.75 visit, **When** the hub prepares the registered 420w pedestal resource, **Then** it recognizes the painted 576w derivative and no duplicate pedestal request is made.
3. **Given** the shared gold CTA buttons, **When** the animation report is checked, **Then** the report's `ballInnerGlow`/`background-position-x` attribution is recorded as a Lighthouse trace-pairing mismatch with `goldCtaSheen`; no glow CSS is altered and the existing `transform`/`opacity` glow states, timing and appearance are intact.
4. **Given** the repository, **When** the final diff is reviewed, **Then** `app/lib/resource-readiness-manifest.js`, `app/components/SkyBackdrop.js`, sky assets, audio files, `next.config.mjs`, `package.json`, `pnpm-lock.yaml`, analytics/GTM, visual baselines and unrelated pages are unchanged.

---

### Edge Cases

- At 320x568 DPR 1.75, the existing `sizes="(max-width: 560px) 75vw, 420px"` resolves to 240 CSS px and still selects the 420w candidate, unchanged from baseline; at 320x568 DPR 2 it resolves to 480 px and selects the 576w candidate for the 560 physical px display.
- At 430x932 DPR 1.75, 75vw is 322.5 CSS px, so the required 564.375 px is just above 560w; a 576w candidate avoids falling back to the 716w master for that representative phone.
- At 844x390 landscape the `sizes` rule resolves to 420 CSS px, so DPR 1.75 needs 735 px and continues to select the 716w master.
- Selection follows the declared `sizes` slot multiplied by DPR: 420w when the product is at most 420 px, 576w when it is above 420 px and at most 576 px (DPR 1.75 portrait phones need 472.5–564.375 px; narrow DPR 2 portrait phones need 480–540 px), and 716w above 576 px (390x844 at DPR 2 needs 585 px, the 420 px desktop slot at DPR 2 needs 840 px, and 390x844 at DPR 3 needs 877.5 px).
- Changing the selected URL to the 576w derivative must not trigger the resource-readiness hub's 420w background request.
- The 576w asset dimensions (576x704) and the intrinsic HTML attributes (716x875) differ slightly in rounded aspect ratio; CSS width/height layout remains governed by the declared 716:875 ratio and the rendered box must not shift.

## Requirements _(mandatory)_

- **FR-001**: Add `public/assets/crystal-ball-pedestal-576w.avif` (576x704, Sharp AVIF quality 65, effort 6, 123,249 bytes) and `public/assets/crystal-ball-pedestal-576w.webp` (576x704, Sharp WebP quality 82, effort 6, 175,326 bytes) generated from `public/assets/crystal-ball-pedestal.png`.
- **FR-002**: Update the AVIF and WebP `<source>` `srcSet` lists in `app/components/CrystalBall/CrystalBall.tsx` to `420w, 576w, 716w`, keeping the existing `sizes`, type order, PNG fallback, alt text, `width=716`, `height=875`, `loading="eager"`, `fetchPriority="high"` and `decoding="async"`.
- **FR-003**: Do not modify or regenerate the 420w, 716w, PNG, sky backdrop or audio assets.
- **FR-004**: Provide rendering-fidelity evidence for the 576w AVIF at the target rendered size (541x661) against the 716w master and the PNG source, and visually review the rendered page.
- **FR-005**: Update existing srcset/asset guards and add rendered regression coverage for the 576w selection at 412x823 DPR 1.75, desktop DPR 1, high-density DPR 3, landscape and representative portrait viewports, plus resource-readiness deduplication for a painted 576w derivative.
- **FR-006**: Record the `ballInnerGlow` non-composited animation investigation against served CSS and runtime animation properties; do not change glow CSS unless a glow-specific non-composited property is proven.
- **FR-007**: Measure matched Lighthouse mobile medians before and after (same Lighthouse version, emulation, throttling and local production server) and report score, FCP, LCP, TBT, CLS, Speed Index and transferred image bytes, plus the actual score and limitations versus the 100 target.
- **FR-008**: Keep the production build (`.next` + `public`) strictly below 495 MiB, keep visual baselines unchanged, and pass `pnpm exec prettier --write` / `--check` on changed supported files, focused Vitest/typecheck, Crystal Ball Playwright specs and `./freebuff-verify.sh --pre-submit`.

## Success Criteria _(mandatory)_

- **SC-001**: At 412x823 DPR 1.75, the selected pedestal is `/assets/crystal-ball-pedestal-576w.avif` (123,249 bytes) instead of the 716w master (226,663 bytes): 103,414 bytes saved (45.6%) per visit, with no duplicate 420w request.
- **SC-002**: Desktop 1440x900 DPR 1 continues to select the 420w AVIF (66,706 bytes) and mobile DPR 3 continues to select the 716w AVIF, preserving existing endpoint behavior.
- **SC-003**: The mobile representative viewport checks at 320x568, 360x640, 360x780, 390x844, 412x823, 430x932 and 844x390 show the expected candidate with unchanged layout, no horizontal overflow and intact priority/fallback attributes.
- **SC-004**: Matched mobile Lighthouse median performance improves over the recorded local baseline (score 86–89 range; median LCP about 3.92 s) and reduces total transferred image bytes; the exact resulting score and whether 100 is reached are reported honestly.
- **SC-005**: No visual baseline, audio, animation, glow, sky, analytics, dependency, configuration or unrelated-page change; all required checks pass or their limitations are reported.

## Assumptions and Constraints

- The served `ballInnerGlow` CSS keyframes (`pulseGlow`, `gatherEnergy`, `preRevealFlash`, `warmPulse`) animate only `transform` and `opacity`; the Lighthouse `background-position-x` entry is a misattributed shared `.gold-3d-btn:not(.gold-btn-glow)::after` `goldCtaSheen` animation that is not part of the glow and does not affect the Performance score. It stays unchanged to keep this task narrowly scoped.
- The mobile sky `crystal-ball-bg-mobile.avif` is 1200x800 and shown with `object-fit: cover`; the portrait display is wider than 1200 CSS px, so it is not oversized. No sky change is made.
- The existing `sizes` rule stays unchanged to avoid altering narrow-viewport selection behavior.
- Lighthouse local measurements use Lighthouse 13.9.0 mobile emulation (Moto G Power 412x823 DPR 1.75, Slow 4G) against the local production build on the same port and Chrome binary for before and after runs.
- The 100 Performance target is not manufactured; no animations, effects, audio, loading priority, fallbacks, accessibility or visual quality are reduced to chase a score.
