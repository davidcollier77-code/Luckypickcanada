# Active Context — Lucky Meter desktop image delivery (Spec 291)

**Updated:** 2026-12-12

**Base:** main at 704da7e (Spec 290 merged as #2161).

**Task branch:** freebuff/lucky-meter-desktop-image-delivery

**Spec Kit feature:** specs/291-lucky-meter-desktop-image-delivery

## Current task

The owner supplied a desktop PageSpeed report for `https://luckypickcanada.ca/lucky-meter`
(performance 62; accessibility, best practices and SEO 100) and asked for one or two small, safe
improvements before deciding whether to continue. This task addresses the report's
“Improve image delivery — Est savings of 157 KiB” finding only.

## Implemented

- The page's only content image is the Milky Way, `public/images/lucky-meter-night-sky.avif`,
  1400 × 2559. In the 1350 × 940 PageSpeed desktop viewport the `object-fit: cover` element shows
  the full width and a 975 px band at the `center 40%` anchor (y = 634). About 62 % of the file's
  pixels were downloaded and never painted.
- Four derivatives of that exact band: `lucky-meter-night-sky-wide.avif` (91,430 B),
  `…-wide.webp` (121,296 B), `…-wide-1024w.avif` (40,794 B) and `…-wide-1024w.webp` (53,432 B).
  AVIF quality 70 and WebP quality 82, encoded with a throwaway `sharp` install outside the repo;
  PSNR against the decoded crop is 48.5 dB (AVIF) and 40.5 dB (WebP).
- `components/DailyResonance.tsx` adds two `<source media="(min-width: 1024px) and
  (min-aspect-ratio: 1.4)">` entries before the portrait sources. The 1.4 threshold keeps 4:3
  tablets on the portrait set, where the crop would clip the sides, and still covers PageSpeed's
  1350 × 940 viewport. Phones, portrait tablets and the `<img>` fallback keep the existing portrait
  set; the anchor, overlay and `fetchPriority` are unchanged.
- `app/lib/resource-readiness-manifest.js` gives the `lucky-meter-sky` resource the same
  `artDirection` and the hub prepares that candidate set. Without it, the hub downloaded the unused
  portrait 1400 w file (390 KB) alongside the crop. `effectiveImageResource` in
  `app/lib/resource-readiness.js` applies the direction to preparation and cache-freshness checks.
- `__tests__/lucky-meter-night-sky-delivery.test.js` guards the source order, media condition,
  portrait fallback, image attributes, the asset byte bound and the manifest's art direction.

## Verified

- Focused Vitest 30/30 across the new file plus `resource-readiness-manifest` and
  `resource-readiness-image-identity`; `tsc --noEmit` passes.
- Production build succeeds; `.next` = 376.87 MiB, below the 495 MiB limit.
- Chromium (Playwright, headless, software rendering): at 1350 × 940 and 1180 × 820 the selected
  `currentSrc` is `lucky-meter-night-sky-wide.avif`; at 820 × 1180 it is the portrait 1024 w file;
  at 390 × 844 it is the portrait 640 w file. No page errors. Resource timing after the hub change
  confirms the desktop page requests only the wide AVIF.
- The live PageSpeed result can only be re-measured after deployment.

## Scope

- No change to the skin, renderer, audio, timing, seasonal palettes, headers, CSP, Turnstile,
  Cloudflare Insights or any third-party script. No change to the portrait artwork.
- Deferred, as the owner expected: legacy JavaScript (Cloudflare Insights), 126 KiB unused
  JavaScript (Three.js and shared chunks), 5 long main-thread tasks, one non-composited animation,
  120 ms render-blocking CSS, 4 KiB cache lifetimes and the network dependency tree.
