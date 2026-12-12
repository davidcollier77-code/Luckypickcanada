# Evidence — Spec 291

## Source geometry

| Item | Value |
| --- | --- |
| Source file | `public/images/lucky-meter-night-sky.avif` |
| Source size | 1400 × 2559, 390,334 B |
| WebP equivalent | 1400 × 2559, 421,068 B |
| PageSpeed desktop viewport | 1350 × 940 |
| `object-fit` / `object-position` | `cover` / `center 40%` |
| Visible source height at that anchor | 940 ÷ (1350 ÷ 1400) = 974.8 px |
| Visible source band | y = 633.6 → 1,608.6; crop `top: 634`, `height: 975`, `width: 1400` |
| Pixels never painted | 1 − 975 ÷ 2559 = 61.9 % |

## New derivatives

| File | Size | Quality | PSNR vs decoded crop |
| --- | --- | --- | --- |
| `lucky-meter-night-sky-wide.avif` | 1400 × 975, 91,430 B | AVIF q 70, effort 6 | 48.47 dB |
| `lucky-meter-night-sky-wide.webp` | 1400 × 975, 121,296 B | WebP q 82, effort 6 | 40.53 dB |
| `lucky-meter-night-sky-wide-1024w.avif` | 1024 × 713, 40,794 B | AVIF q 70 | resized crop |
| `lucky-meter-night-sky-wide-1024w.webp` | 1024 × 713, 53,432 B | WebP q 82 | resized crop |

Encoding used `sharp` 0.34.4 from a throwaway `/tmp` install; no project dependency or lockfile
changed. The crop comes from the existing AVIF derivative because the repository holds no lossless
master; the qualities above keep the encode visually transparent against that source (PSNR ≥ 40 dB
on both formats).

## Browser result (headless Chromium, local production build)

`currentSrc` by viewport:

| Viewport | Selected file | Requests for `night-sky` |
| --- | --- | --- |
| 1350 × 940 | `lucky-meter-night-sky-wide.avif` | 1 — 91,730 B transfer |
| 1180 × 820 | `lucky-meter-night-sky-wide.avif` | 1 |
| 1024 × 768 (4:3) | `lucky-meter-night-sky-1024w.avif` | 1 — 164,718 B transfer |
| 820 × 1180 | `lucky-meter-night-sky-1024w.avif` | 1 |
| 390 × 844 | `lucky-meter-night-sky-640w.avif` | 1 |

No page errors at any viewport. The desktop composition at 1350 × 940 was compared with the live
site at the same viewport: the live page selects the portrait 1400 w file and paints the same
mountain ridge, treeline, lake and cabin lights in the same positions. The screenshot is temporary
(`/tmp`) and is not committed.

Desktop transfer for the sky changed from **390,634 B to 91,730 B** (298,904 B, 291.9 KiB less,
−76.5 %). PageSpeed's 157 KiB was its own estimate; the measured saving is larger and is reported
as measured, not as an audit result.

## Review follow-ups

- HeyDeer medium: at exactly 1024 × 768 the crop was scaled by height and clipped about 38 px from
each side, while the portrait kept the full width. The media query is now
`(min-width: 1024px) and (min-aspect-ratio: 1.4)`: 4:3 (1.333) keeps the portrait, and PageSpeed's
1350 × 940 (1.436) still selects the crop. Re-checked in Chromium: 1024 × 768 selects the portrait
1024 w file (164,718 B), and 1350 × 940 still selects the crop (91,730 B).
- Amazon Q: the test now asserts `definition` and `sky` are defined before it reads `.resources`.
- HeyDeer low: a cached ready record can keep the previous crop after a rotation because the
width check does not compare the crop identity. The rendered `<picture>` still selects and loads
the correct file, so the visitor sees the right image; the hub record may only be stale. Not
changed in this task.

## Duplicate-preparation finding and fix

The first build (sources only, hub unchanged) showed two requests on desktop: the wide AVIF at 32 ms
and the portrait 1400 w AVIF at 1,166 ms (390,634 B). The second came from the Resource-Readiness
Hub: `lucky-meter-sky` declares the portrait candidate set with `sizes: '100vw'`, and the hub
prepares it with `new Image()` on the route. The resource now carries the matching `artDirection`,
and `effectiveImageResource` makes the hub prepare and reuse the displayed crop. After the fix the
desktop page requests only the wide file.

## Checks

| Check | Result |
| --- | --- |
| Focused Vitest: `lucky-meter-night-sky-delivery`, `resource-readiness-manifest`, `resource-readiness-image-identity` | 30/30 passed |
| `tsc --noEmit` | passed |
| Production build | success; `.next` = 445,665,480 B = 425.02 MiB (limit 495 MiB) |
| Chromium selection and network at four viewports | passed as above |
| Lighthouse | not run: no Lighthouse package was installed in this session; the live PageSpeed report can only be re-measured after deployment |

## Limits

- The live PageSpeed score and the “Improve image delivery” audit line cannot be re-measured until
  this change is deployed.
- The headless browser uses software rendering on this VM, so it proves selection, bytes and
  composition, not GPU performance.
- CI owns the full suite, Application Verification and both Playwright shards.
