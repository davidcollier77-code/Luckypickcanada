# Feature Specification: Image delivery optimization

**Feature Branch**: `freebuff/087146df3d145706efb23461`

**Created**: 2026-12-22

**Status**: Implemented

**Input**: Owner request to resolve genuine image-delivery and image-size inefficiencies from the December 22, 2026 SEO audit image findings, keeping exact artwork, visual quality, transparency, responsive presentation and the existing graphics and resource-readiness architecture intact.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Crystal Ball phone loads each pedestal derivative once (Priority: P1)

A phone visitor opens `/crystal-ball`. The page `<picture>` paints the 716w pedestal AVIF in its 75vw slot. The resource-readiness hub must recognize that painted master URL as the 716w source, so it does not also request the 420w warm-up derivative.

**Why this priority**: The duplicate request was a real network defect on mobile DPR displays, adding 66,706 bytes per visit without changing what was displayed.

**Independent Test**: Load `/crystal-ball` at 412x823 DPR 1.75 and 390x844 DPR 3 and confirm one pedestal request, whichever file the `<picture>` selects. Check that the existing desktop and DPR 1 selection is unchanged.

**Acceptance Scenarios**:

1. **Given** the `<picture>` paints `/assets/crystal-ball-pedestal.avif` (the 716w source in `srcset`) at 412x823 DPR 1.75, **When** the Crystal Ball hub prepares its 420w resource, **Then** the page does not request `/assets/crystal-ball-pedestal-420w.avif`.
2. **Given** the viewport is 390x844 DPR 3, **When** the page settles, **Then** only `/assets/crystal-ball-pedestal.avif` is requested for the pedestal.
3. **Given** the desktop viewport is 1440x900 DPR 1, **When** the page settles, **Then** the `<picture>` still selects and requests `/assets/crystal-ball-pedestal-420w.avif` once.
4. **Given** an image uses a density-only `srcset` with no width descriptors, **When** the hub checks loaded derivatives, **Then** it keeps using `naturalWidth` as before.

---

### User Story 2 - Lucky Map logo uses modern formats at its displayed size (Priority: P1)

A visitor opens `/map` and sees the same 40px-tall maple-leaf logo in the navigation. The logo loads an AVIF first, WebP when AVIF is unavailable, and the existing PNG as the final fallback.

**Why this priority**: The logo was a 44,899-byte PNG rendered at 18.48x40 CSS pixels on every `/map` visit with no modern-format source.

**Independent Test**: Inspect `/map` at desktop, mobile-390, mobile-412 and 412 DPR 1.75; confirm `currentSrc` is `/map-logo-small.avif`, the rendered box is unchanged, the PNG fallback is preserved, and all source URLs return HTTP 200.

**Acceptance Scenarios**:

1. **Given** an AVIF-capable browser opens `/map`, **When** the logo loads, **Then** it requests `/map-logo-small.avif` (160x346, transparent, 11,639 bytes) instead of the PNG.
2. **Given** AVIF is unsupported, **When** the logo loads, **Then** the browser can use `/map-logo-small.webp` (160x346, transparent, 15,754 bytes).
3. **Given** the picture sources are unavailable, **When** the logo loads, **Then** `/map-logo-small.png` remains the fallback with its original artwork and dimensions.
4. **Given** the new `<picture>` wrapper, **When** the navigation renders, **Then** the logo keeps its 18.48x40 CSS px box and the flex navigation layout does not shift.

---

### User Story 3 - Lucky Card share uses the small logo variants (Priority: P1)

A visitor shares a revealed Lucky Card from `/reveal`. The share canvas draws the 104px logo from the existing 232px `lucky-reveal-logo-232` AVIF, WebP and PNG fallback chain instead of downloading the 1920x4152 original PNG.

**Why this priority**: The share action downloaded the 2,609,980-byte `BackgroundEraser_20260724_163638777.png` solely to draw a 104px mark, while the same artwork already existed at 12,141 bytes in AVIF.

**Independent Test**: Reveal the Number Seeker card, trigger Share Your Lucky Card with a captured native share payload, and confirm the request list contains `/assets/lucky-reveal-logo-232.avif` and no BackgroundEraser PNG while a PNG share file is still produced.

**Acceptance Scenarios**:

1. **Given** a revealed card on `/reveal`, **When** the visitor activates Share Your Lucky Card in an AVIF-capable browser, **Then** the logo request is `/assets/lucky-reveal-logo-232.avif` (12,141 bytes) and no BackgroundEraser PNG is requested.
2. **Given** AVIF loading fails, **When** the share image is prepared, **Then** the loader tries WebP and then PNG before leaving the text branding visible.
3. **Given** the logo loads, **When** it is drawn, **Then** placement (104x104 at the existing coordinates), card artwork and the PNG output file stay unchanged.

---

### User Story 4 - Preserve already-optimized delivery and false positives (Priority: P2)

Existing AVIF-first responsive delivery, source masters, fallbacks, preloads and graphics systems stay intact. Image findings that are analyzer false positives or intentionally prepared assets are left alone.

**Why this priority**: The existing baseline already implements responsive AVIF/WebP delivery for the homepage hero, shared sky backdrop, Lucky Meter sky, reveal backdrop and card artwork.

**Independent Test**: Confirm affected routes have no duplicate image requests, unchanged files and configurations, and the full existing regression suites pass.

**Acceptance Scenarios**:

1. **Given** the completed change, **When** the diff is reviewed, **Then** `next.config.mjs`, `images.unoptimized: true`, hosting/caching configuration, `scripts/optimize-images.js`, the resource-readiness manifest, sky artwork, card masters and card WebP fallbacks are unchanged.
2. **Given** the full page loads, **When** requests are recorded on `/`, `/crystal-ball`, `/lucky-meter`, `/reveal` and `/map`, **Then** every requested image is a single unique request and no new console error appears.
3. **Given** the existing Playwright configuration, **When** the homepage visual baseline and affected Crystal Ball and map specs run at desktop, mobile-390 and mobile-412, **Then** they pass without baseline updates.

---

### Edge Cases

- A painted image's `currentSrc` may be absolute and include an origin; width matching compares path-only URLs.
- An `<img>` using only `x` density descriptors declares no source-pixel width; the hub falls back to `naturalWidth` and never invents a width.
- An `<img>` may have its own `srcset` or inherit it from `<picture><source>` elements; both are checked.
- If `closest` is unavailable, the parent `<picture>` element is checked directly.
- If none of the logo formats load in the card share flow, the existing text branding remains and sharing continues.
- Existing 420w and 716w pedestal files, card WebP fallbacks, source PNGs and BackgroundEraser originals are retained.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: `loadedDerivatives` in `app/lib/resource-readiness.js` MUST read the source-pixel width declared for a painted image URL from its own `srcset` or enclosing `<picture>` width descriptors before falling back to `naturalWidth`.
- **FR-002**: Registered candidate widths and URL width tokens MUST keep precedence over DOM-derived widths, and density-only descriptors MUST keep the existing `naturalWidth` fallback.
- **FR-003**: `/crystal-ball` at 412x823 DPR 1.75 and 390x844 DPR 3 MUST request only the painted pedestal file (one AVIF request) and no duplicate 420w derivative.
- **FR-004**: `/map` MUST serve `/map-logo-small.avif` first, `/map-logo-small.webp` second and `/map-logo-small.png` last through a `<picture>` wrapper that preserves the existing flex layout with `display: contents`.
- **FR-005**: The map logo derivatives MUST be generated from `public/map-logo-small.png` with the existing Sharp dependency, keep 160x346 dimensions and transparency, and keep the source PNG in place.
- **FR-006**: The map logo MUST keep its existing `alt`, `width`, `height`, `sizes` and inline style values so its rendered box remains unchanged.
- **FR-007**: `app/lucky-card-share.js` MUST load the logo from `/assets/lucky-reveal-logo-232.avif`, then `.webp`, then `.png`, and MUST NOT request `/BackgroundEraser_20260724_163638777.png`.
- **FR-008**: The card share canvas MUST keep the 104x104 draw placement, existing card artwork flow, text fallback and PNG output file.
- **FR-009**: Source PNG/JPEG masters, existing WebP fallbacks, sky artwork, responsive ladders and preloads MUST remain untouched.
- **FR-010**: No dependency, external image service, image pipeline, preloader, Next.js configuration, hosting, caching, Cloudflare, GPU/WebGL renderer or resource-readiness manifest change may be introduced.
- **FR-011**: Focused regression tests MUST cover picture width-descriptor reuse, map logo markup/assets and card-share logo selection; existing regression tests and visual baselines MUST remain unchanged.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: At 412x823 DPR 1.75 `/crystal-ball` requests 3 unique images totalling 344,744 bytes (was 4 requests totalling 411,450 bytes); the 66,706-byte 420w duplicate is gone and 390 DPR 3 shows the same single pedestal request.
- **SC-002**: `/map` loads the logo at 11,639 bytes (AVIF, 74.08% smaller than the 44,899-byte PNG), with a 15,754-byte WebP fallback (64.91% smaller), 160x346 transparent dimensions, unchanged 18.48x40 CSS px box and 0 CLS at desktop, mobile-390 and mobile-412.
- **SC-003**: Triggering Share Your Lucky Card requests the 12,141-byte 232px AVIF logo instead of the 2,609,980-byte PNG (2,597,839 bytes saved, 99.53%) and produces the PNG share file; the 104px logo PSNR is 44.63 dB against the previous PNG draw.
- **SC-004**: Every affected route has zero duplicate image requests and zero new console errors, and all responsive sources, fallbacks and preload references return HTTP 200.
- **SC-005**: The repository's standard Playwright projects (`desktop`, `mobile-390`, `mobile-412`) pass for the affected specs and the homepage visual baseline without updates.
- **SC-006**: TypeScript, the full Vitest suite and the production build pass; clean production size is 445.04 MiB (466,659,675 bytes), strictly below 495 MiB.

## Assumptions

- The December 22, 2026 SEO audit export is not present in the repository; its leads were verified against real browser requests, selected `currentSrc`, DOM geometry and asset files rather than treated as confirmed defects.
- Existing responsive AVIF/WebP ladders, `lucky-map-sky` modal preparation, card masters and card WebP fallbacks are deliberate baseline work and stay unchanged.
- The existing `lucky-reveal-logo-232` files are the same maple-leaf-and-clover artwork as the BackgroundEraser original, as verified by image comparison and existing Spec 078 usage.
