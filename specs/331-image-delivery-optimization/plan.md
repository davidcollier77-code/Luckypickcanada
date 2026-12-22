# Implementation Plan: Image delivery optimization

**Branch**: `freebuff/087146df3d145706efb23461` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/331-image-delivery-optimization/spec.md`

## Summary

Fix three verified image-delivery inefficiencies while preserving the existing AVIF-first responsive pipeline. First, teach the resource-readiness hub to read the true source width of a painted image from its own or enclosing `<picture>` `srcset` width descriptors so the Crystal Ball 716w pedestal master satisfies the 420w hub request on phones. Second, add AVIF and WebP derivatives for `map-logo-small.png` at the same 160x346 transparent dimensions and serve them through a `<picture>` wrapper that keeps the existing layout. Third, switch the Lucky Card share canvas to the existing 232px logo AVIF/WebP/PNG fallback chain instead of the 2.6 MB original PNG. Leave already-optimized responsive delivery, source masters, fallbacks, preloads, `lucky-map-sky`, configuration and graphics systems unchanged.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, React 19 and Next.js 16 App Router; Node.js 26.x and pnpm 10.30.3.
- **Primary Dependencies**: Existing Sharp 0.35.6 for one-time derivative generation and existing Playwright/Vitest tooling; no dependency changes.
- **Assets**: New `public/map-logo-small.avif` (160x346, transparent, Sharp AVIF quality 70, effort 6) and `public/map-logo-small.webp` (160x346, transparent, Sharp WebP quality 90, effort 6) generated from the retained `public/map-logo-small.png`.
- **Testing**: Vitest image delivery and resource-readiness tests; Playwright standard configuration projects `desktop` (1440x900), `mobile-390` (390x844) and `mobile-412` (412x915); custom request/DOM probes at the same profiles and 412x823 DPR 1.75.
- **Constraints**: No new dependency, external service, pipeline, preloader, Next.js config, hosting, caching, Cloudflare, manifest, GPU/WebGL/Canvas rendering change, or visual baseline update. Keep production build strictly below 495 MiB.
- **Scale/Scope**: `app/lib/resource-readiness.js`, `app/lucky-map-of-canada/lucky-map-of-canada.js`, `app/lucky-card-share.js`, two new logo derivatives, two existing test files, Spec Kit artifacts and Memory Bank records.

## Constitution Check

- **Single source of truth**: `AGENTS.md`, `PR_SUBMISSION.md`, the QA scope declaration rules, the Spec Kit gate and the Visual QA impact map were reviewed before implementation; no governance file changes.
- **Verify before acting**: Browser network, `currentSrc`, DOM geometry, asset metadata and prior Specs 011/017/179/187/189/258/078 were inspected before editing. Leads that were false positives (AVIF/WebP `<picture>` fallbacks, card masters, responsive ladders) were left alone.
- **Required sequence**: specify → plan → tasks → implement, recorded under `specs/331-image-delivery-optimization/`.
- **Protected systems**: No authentication, payments, database, deployment, secrets, protected files or graphics-rendering code change. `app/lucky-card-share.js` only changes the logo asset URL chain.
- **Resource constraints**: Two small static assets are added; clean production build size is 445.04 MiB, below 495 MiB.

## Design Decisions

1. **DOM-derived source width**: `renderedImageWidth(image, url)` reads width descriptors from `image.srcset` and any `<picture>` source `srcset` attributes, matching the painted URL by path. `loadedDerivatives` records this width before falling back to `naturalWidth`; `declaredImageWidth` still takes precedence. Density-only descriptors return `null`, preserving the previous behavior.
2. **Map logo modern formats**: Generate AVIF (quality 70) and WebP (quality 90) from the existing PNG with `ensureAlpha()` to preserve transparency, dimensions and artwork. The rendered AVIF is 11,639 bytes and the WebP fallback 15,754 bytes, versus 44,899 bytes for the PNG. Serve AVIF then WebP then PNG with `<picture style={{ display: 'contents' }}>` so the image stays the same flex item and its 18.48x40 CSS px box is unchanged.
3. **Card share logo reuse**: Reuse `/assets/lucky-reveal-logo-232.avif`, `.webp` and `.png` through a small `loadLogo()` fallback loop. The mark is drawn at 104x104, so the 232px artwork is over 2x the drawn size; the old 2.6 MB PNG is no longer requested in the share flow but stays on disk.
4. **Leave baseline alone**: Do not re-encode `lucky-map-sky.avif`, change its manifest preparation, alter the sky backdrop or hero ladders, remove source masters, change `next.config.mjs` or modify the existing share/readiness architecture beyond the targeted fixes.
5. **Regression guards**: Extend `__tests__/resource-readiness-image-identity.test.js` with a `<picture>` master-file width test and `__tests__/feature-image-social-sharing.test.js` with real-asset and source guards for the map logo and card-share logo chain.

## Project Structure

### Documentation (this feature)

```text
specs/331-image-delivery-optimization/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
app/lib/resource-readiness.js                  # read painted picture/srcset source width
app/lucky-map-of-canada/lucky-map-of-canada.js # map logo AVIF/WebP/PNG picture wrapper
app/lucky-card-share.js                        # card share logo 232px fallback chain
public/map-logo-small.avif                     # new 160x346 transparent AVIF derivative
public/map-logo-small.webp                     # new 160x346 transparent WebP fallback
__tests__/resource-readiness-image-identity.test.js  # picture width reuse regression
__tests__/feature-image-social-sharing.test.js       # map/card-share logo asset guards
memory-bank/activeContext.md                   # current task handoff snapshot
memory-bank/progress.md                        # durable milestone entry
```

**Structure Decision**: Extend the existing readiness helper, map component, card-share renderer and existing test files. Add only two small image derivatives; no new application module, dependency or pipeline.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
