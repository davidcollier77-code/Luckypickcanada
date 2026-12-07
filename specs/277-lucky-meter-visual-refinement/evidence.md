# Spec 277 — verification evidence

Date: 2026-12-06; updated 2026-12-07 for the pre-Start front-enamel captures and the
ear-clipped cap check. Branch `freebuff/ed32cd41a1036d4c2ff98f46` from `main` at `e49479a`.
Reviewed head: `8cae72e`; the follow-up review repair, restored-state captures and pre-Start front-enamel captures are recorded below. Current capture head: `7971f90`.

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

- Focused review suites after the follow-up repair (dimensional renderers,
  medallion, stage, cinematic lifecycle, transfer beam): **82 passed**.
- Full `pnpm run test`: **138/138 files and 1,655 tests passed**.
- `pnpm exec tsc --noEmit`: clean.
- `SPEC_KIT_BASE_REF=e49479a ./freebuff-verify.sh --pre-submit`: passed (one advisory
  focused-test finding in its own synthetic fixture; `__tests__/hero.test.js`
  does not exist in this tree).
- `pnpm build` after `rm -rf .next`: succeeded. Combined `.next` + `public` =
  424,669,679 bytes = **405.00 MiB**, strictly below the 495 MiB cap.

The original six-viewport Playwright pass and the slowed transfer captures were
taken before the final notch-depth change (0.68 → 0.42). The post-review
captures below are limited to 390×844 and 1440×900, the two requested
viewports; the other four viewports were not re-run on the review head.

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

## Review repair — the default ornament fan

The second review pass over the review commit found a regression in the first cap fix: the
origin-fan check also ear-clipped the default 22-vertex ornament whenever it failed, which dropped
the default cap from 22 to 20 triangles and changed the pointer/falling-leaf relief. `clipCap` is
now strictly opt-in. The default ornament keeps its 22-triangle fan (352 triangles in total,
with one centre vertex per face), and a regression test asserts those two centre vertices; the
medallion still opts into the concave ear-clipped cap.

## Restored-state full-app captures

The production build from the review head plus the default-fan repair was served from the Next
standalone output and captured through the repository Playwright project at 390×844 and 1440×900.
Both pages restored a completed reading, both reported `data-meter-renderer="three"` and
`data-medallion="three"`, and both had `data-number-landing="false"` with computed
`animation-name: none` on the DOM value — the restored-reading landing gate. The captures show
the full composition and the medallion's open upper V notch; the upper veins are partly covered
by the percentage field at normal size, so the isolated 900×900 render above remains the vein
close-up.

- [390×844](evidence/lucky-meter-390x844.png)
- [1440×900](evidence/lucky-meter-1440x900.png)

## Pre-Start front-enamel captures

The front enamel exists only while the medallion is closed. The production build was captured
through the repository Playwright project at 390×844 and 1440×900, before Start was clicked. Both
pages report `data-phase="idle"`, `data-leaf-exit="0.00"`, `data-meter-renderer="three"`,
`data-medallion="three"` and `startReady="true"` with the Start control at opacity 1;
`scrollWidth` equals the viewport. There is no number panel in this state, so the landing gate
does not apply. The red enamel, gold rim and shortened upper veins read at full resolution; the
1440×900 frame is the clearer vein view.

- [390×844](evidence/lucky-meter-front-enamel-390x844.png) — 419,473 bytes
- [1440×900](evidence/lucky-meter-front-enamel-1440x900.png) — 1,601,257 bytes

These four committed captures total 4,109,277 bytes (3.92 MiB); the earlier `/tmp` review
frames are not repository assets and no repeated intermediate frames are committed.

The literal `data-arrival="true"` window could not contain the Three.js front face on this
software-WebGL host: the renderer became ready after the 5.3 s arrival clock, including on a warm
reload. The committed state is therefore the pre-Start welcome, immediately before `handleReveal`,
which is the reachable production state with the same front enamel. It is not a substitute for
the restored-state captures above.

## Ear-clipped cap check

The ear-clipped blade and enamel caps were rendered in isolation from oblique and side views and
measured from the current geometry. The blade's front cap has a height range of 0.060–0.103; its
central cap triangles span 0.070–0.098. The side profile curves rather than presenting one plane,
and both the blade and enamel read as domed rather than flat. Ear clipping produces broad
triangular facets across the face, so the read is faceted rather than the smoother fanned dome;
that is a triangulation trade-off, not a flat cap. The diagnostic harness and images were
temporary `/tmp` review files and are not committed.

## Limitations

- Verification used software WebGL in headless Chromium, not a physical phone or
  iOS Safari. Frame-rate performance on low-end phones was not measured; the
  change adds two ribbon draw calls, one small plane and one texture to the
  existing scene and does not add a dependency or a second renderer.
- The four post-review captures are committed under this feature's `evidence/`
  directory and cited above. Other screenshots from this run remain temporary
  `/tmp` review files and are not repository assets.
- The front-enamel captures are the pre-Start welcome, not a literal
  `data-arrival="true"` frame. The Three.js renderer did not become ready until
  after the 5.3 s arrival window on this host; the welcome shows the same closed
  front face and no reading has started. This is a capture-state limitation, not
  a product-state change.
- The slowed-clock pass is a capture technique for the transfer only. The
  introduction and the layout measurements ran at the page's normal clock.
