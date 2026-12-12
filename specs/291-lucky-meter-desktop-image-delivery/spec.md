# Spec 291 — Lucky Meter desktop image delivery

**Task group:** performance (`.freebuff/deep-dive.md`, `.freebuff/testing.md`)

## Problem

PageSpeed Insights (desktop, 12 December 2026, 3:57 PM) reports performance 62 on
`https://luckypickcanada.ca/lucky-meter`, with accessibility, best practices and SEO at 100.
Under “Improve image delivery” it estimates **157 KiB** of savings.

The page contains exactly one content image: the Milky Way night sky in
`components/DailyResonance.tsx`. Its largest derivative is **1400 × 2559** (portrait). On the
PageSpeed desktop viewport (1350 × 940) the element is `object-fit: cover`, so the image is scaled
to the viewport width and only the middle band at the `center 40%` anchor is visible. About **62 %**
of the file's pixels — the sky above and the water below — are downloaded and never painted.

The owner asked for one or two small, low-risk improvements from this report and does not expect
every finding to be addressed. This task fixes the reported image-delivery waste; it does not touch
the skin, functionality, audio, timing, renderer, third-party scripts or Cloudflare Insights.

## Evidence

| Item | Value |
| --- | --- |
| Source derivative | `public/images/lucky-meter-night-sky.avif`, 1400 × 2559, 390,334 B |
| WebP equivalent | `lucky-meter-night-sky.webp`, 1400 × 2559, 421,068 B |
| Mobile derivatives | 640 w (61,326 B AVIF) and 1024 w (164,418 B AVIF) |
| Desktop viewport | 1350 × 940 (PageSpeed direct measurement, desktop) |
| Visible window at `center 40%` | full width, 975 px tall, starting at y = 634 (0.40 × (2559 − 975) = 633.6) |
| Hidden share | 1 − 975 / 2559 = 61.9 % of the image height |

The visible band is the mountain ridge, the lake and the lit cabin — the composition the approved
desktop design shows today. A 1400 × 975 crop of exactly that band needs no new framing decision:
at 1350 × 940 the derivative maps one-to-one onto the current view, and because the `<img>` keeps
`object-position: center 40%`, wider desktops show the same anchor with a small, proportional
change at the edges.

## Scope

- Add landscape derivatives of the same artwork: 1400 w and 1024 w, AVIF and WebP, cropped to the
  975 px band at y = 634. Re-encode at high quality (AVIF q 70, WebP q 82); keep the source files.
- Select them with two `<source media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)">`
  entries placed before the existing portrait sources. The threshold is the crop's own aspect
  ratio, so `object-fit: cover` fills the box without clipping the sides; 4:3 tablets and tall
  windows keep the portrait set, and PageSpeed's 1350 × 940 viewport (1.4362) stays just above it.
  Phones and portrait tablets keep the current portrait set, and the `<img>` fallback stays portrait.
- Keep `loading="eager"`, `fetchPriority="high"`, `decoding="async"`, `sizes="100vw"`,
  `object-position: center 40%` and the `bg-slate-950/40` overlay unchanged.
- Add a focused Vitest guard for the source order, the media condition, the portrait fallback, the
  image attributes and a byte bound on the new assets.

## Acceptance criteria

1. Wide landscape viewports request the landscape crop; phones, portrait tablets and 4:3 tablets
   request the existing portrait derivatives. ✅ Chromium at 1350×940, 1180×820, 1024×768,
   820×1180 and 390×844.
2. The 1400 w landscape AVIF is at least 50 % smaller than the portrait 1400 w AVIF. ✅ 91,430 B
   vs 390,334 B (−76.6 %).
3. The visible desktop composition is the same band, at the same anchor, with the same overlay. ✅
   Compared with the live site at 1350×940; the ridge, treeline, lake and cabin lights align.
4. No change to the Lucky Meter skin, timing, audio, renderer, seasonal palettes, headers, CSP,
   Turnstile or any third-party script. ✅ by diff.
5. TypeScript, the focused test and a production build below 495 MiB pass. ✅ tsc pass, 30 focused
   tests pass, `.next` = 424.44 MiB.

## Out of scope

The other desktop findings: legacy JavaScript (Cloudflare Insights), the 126 KiB unused JavaScript
(Three.js and shared chunks), the 5 long main-thread tasks, the non-composited animation, the 120 ms
of render-blocking CSS, the 4 KiB cache-lifetime estimate and the network dependency tree. No change
to image quality, artwork, overlay, layout, renderer or mobile delivery; no deploy.
