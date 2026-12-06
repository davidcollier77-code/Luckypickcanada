# Spec 277 — verification evidence

Date: 2026-12-06. Branch `freebuff/ed32cd41a1036d4c2ff98f46` from `main` at `e49479a`.

## What was verified

The real `/lucky-meter` page, not a seeded finished state. Each run walked the
introduction (entrance, assembled hold, breeze/Start) and the complete
storyboard from Start through the number's transfer and settle.

- Runner: repository Playwright with the default headless Chromium (software
  WebGL). One worker, no route warm-up, against a local `next dev` server.
- Viewports: 320×568, 390×844, 412×915, 820×1180, 844×390 (landscape), 1440×900.
- Renderer on every viewport: `data-meter-renderer="three"`,
  `data-medallion="three"` — the artwork checks exercised the 3D scene.
- The introduction was checked with the page's own timeline: entrance at 350 ms,
  assembled hold at 1.65 s, breeze/Start at 3.15 s, then the Start gate.
- The transfer was checked by polling the page's own `data-number-reveal` and
  `data-number-settled` attributes, and by a slowed-clock pass (0.3×
  `performance.now`) that captured the illuminated path and the flying numeral
  at reveal 0.13 / 0.37 / 0.65 / 0.89 / 1.00.
- The fallback was checked with WebGL disabled in the page (not a cached
  screenshot): `data-meter-renderer="fallback"`, the leaf and pointer both
  computed to the shared 21-vertex Canadian polygon, and the leaf is now drawn
  above the wheel's well (`z-index: 8`), which was what made it read as a ring
  of points around a dark disc.

## Measured results

| Viewport | Horizontal overflow | Name clipped | Name/meta collision | Number panel | Renderer |
| --- | --- | --- | --- | --- | --- |
| 320×568 | none (320 = 320) | no (49 = 49) | no | present | three |
| 390×844 | none (390 = 390) | no (77.8 = 77.8) | no | present | three |
| 412×915 | none | no | no | present | three |
| 820×1180 | none | no | no | present | three |
| 844×390 | none (844 = 844) | no (75.2 = 75.2) | no | present | three |
| 1440×900 | none | no (74.4 = 74.4) | no | present | three |

The longest of the 48 names (`Prairie Sunflower`, 17 characters) rendered whole
at 320 px (`scrollWidth == clientWidth`), with the chip and season on the second
line and no overlap. The colour plaque's caption, name and season stay inside
the enlarged gold frame at every width; the bowl, stand and spout are unchanged.

## Checks run

- Focused Vitest suites (maple clip, transfer beam, plaque legibility, layout,
  number token, arrival leaves, stage, motion integration): **61 passed**.
- Full `pnpm run test`: **138/138 files passed** after the final outline change.
- `pnpm exec tsc --noEmit`: clean.
- `SPEC_KIT_BASE_REF=e49479a ./freebuff-verify.sh --pre-submit`: passed (one advisory
  focused-test finding in its own synthetic fixture; `__tests__/hero.test.js`
  does not exist in this tree).
- `pnpm build` after `rm -rf .next`: succeeded. Combined `.next` + `public` =
  424,617,233 bytes = **404.95 MiB**, strictly below the 495 MiB cap.

The six-viewport Playwright pass and the slowed transfer captures were taken
before the final notch-depth change (0.68 → 0.42). That change alters only the
leaf silhouette; the maple/stage suites and the full suite passed after it, but
the rendered introduction was not captured again.

## Correction — the flag leaf itself

The first implementation derived a 21-vertex ring from the flag's bounding proportions and
inserted a notch between every pair of eleven tips. It passed the geometric tests but still read
as a star: the tips sat on one radius, the lower lobes were missing and the base was a flat edge
instead of the flag's narrow stem.

The medallion now uses the National Flag leaf's published 37-vertex polygon from the Government of
Canada construction vector (each small corner arc represented by its two endpoints). It carries
the real topology: eleven points at radii 0.599–0.870, four deep V cuts (down to 52 % of the
shallower tip), shallow side shoulders, broad lower lobes at ±0.438 and a 0.078-wide stem at the
base. The same outline feeds `maple-clip.js` for the CSS fallback and pointer.

The corrected result was rendered and inspected at **390×844 and 1440×900**, in both the Three.js
medallion and the WebGL-disabled CSS fallback: red enamel with gold rim and veins, and the gold
fallback silhouette, are both recognizable as the Canadian flag leaf at normal viewing size. The
phone medallion crop, phone full stage, desktop stage and fallback views were captured under
`/tmp/lpc-leaf` for this run; they are temporary review evidence and are not committed. The
medallion flip, gold reverse, instrument and fallback stacking are unchanged.

## Limitations

- Verification used software WebGL in headless Chromium, not a physical phone or
  iOS Safari. Frame-rate performance on low-end phones was not measured; the
  change adds two ribbon draw calls, one small plane and one texture to the
  existing scene and does not add a dependency or a second renderer.
- The screenshots were captured for review in `/tmp/lpc-277`; they are evidence
  of this run, not repository assets, and are not committed.
- The slowed-clock pass is a capture technique for the transfer only. The
  introduction and the layout measurements ran at the page's normal clock.
