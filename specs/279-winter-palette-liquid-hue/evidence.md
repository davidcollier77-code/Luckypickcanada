# Spec 279 Evidence

**Date:** 2026-12-07
**Branch:** `freebuff/279-winter-palette-liquid-hue`
**Base:** `556a025`, the squash merge of PR #2134 (Spec 278)
**Scope:** permanent winter palette, retired-result compatibility, selected-hue liquid/crystal path,
and the evidence gate for the separate A17 performance workstream.

## What was implemented

### Winter palette

`app/lib/lucky-meter/sparks-and-seasonal-colours.js` now exports this exact winter order:

| # | Name | HEX | Finish | ID |
| --- | --- | --- | --- | --- |
| 1 | Evergreen | `#145A32` | matte | `winter-evergreen` |
| 2 | Ruby Red | `#B5122B` | gloss | `winter-ruby-red` |
| 3 | Sapphire | `#174A8B` | satin | `winter-sapphire` |
| 4 | Amethyst | `#633A7D` | gloss | `winter-amethyst` |
| 5 | Champagne Gold | `#C6A15B` | satin | `winter-champagne-gold` |
| 6 | Cranberry | `#7A1732` | satin | `winter-cranberry` |
| 7 | Pine Green | `#176B45` | matte | `winter-pine-green` |
| 8 | Burgundy | `#681C35` | satin | `winter-burgundy` |
| 9 | Midnight Blue | `#172B55` | satin | `winter-midnight-blue` |
| 10 | Teal | `#087E83` | gloss | `winter-teal` |
| 11 | Copper | `#A6532A` | gloss | `winter-copper` |
| 12 | Silver Frost | `#AAB7C4` | frost | `winter-silver-frost` |

The palette has exactly twelve entries. Spring, summer and autumn were not edited. The winter
season dates and the shared local-calendar/leap-year logic were not edited. The unused winter
`accent` metadata moved from the retired pale `#8FBFD9` to `#174A8B` so no stale pale winter value
remains in the seasonal definition.

The owner authorized replacing winter only. The historical values are preserved in
`RETIRED_WINTER_COLOURS` and `RETIRED_COLOURS_BY_ID`; they are not part of `ALL_COLOURS`, are not
selectable, and do not appear in the twelve-chamber wheel. `winter-evergreen` and `winter-cranberry`
were retained as IDs, but a stored result's own name and HEX remain authoritative.

`app/lib/lucky-meter/selection.js`:

- `isKnownColourId` recognises current, retired-winter and legacy IDs.
- `normalizeStoredColour` uses a current record for an active id with a stored HEX, and a retired
  record for an old id or for a retained id whose HEX is missing. A retained id with no HEX is
  necessarily historical because new readings always store one, so it keeps its old chamber.
- Stored name and HEX always win, so an old `winter-evergreen` reading keeps `#2C4A3B` instead of
  being rewritten to `#145A32`. The missing-HEX fallback also returns `#2C4A3B`, not `#145A32`.
- New draws still use only the active palette; retired IDs cannot be selected again.

`getPaletteForStoredColour` resolves an exact historical id + HEX match to
`RETIRED_WINTER_COLOURS` for that reading only. `DailyResonance.tsx` uses it for the rendered
palette, the wheel spin, the resumed angle and the reduced-motion completion. An old Aurora Green
reading therefore keeps its original retired wheel, its original chamber index 5 and its stored HEX;
a new Evergreen reading uses the new palette and chamber 0. The retired palette is read-only and is
never merged into the active twelve, so no old winter colour becomes selectable. `reveal.js` itself
keeps its existing pure ID-to-index mapping and the Lucky Number still emerges from the selected
chamber.

### Liquid hue

The reported pale-aqua bowl had three causes, all in the production runtime path:

1. **Fixed crystal tints.** The bowl's `uTint` (`#DFFCFF`) and `uTintDeep` (`#9FC6FF`) were created
   from `RECEPTACLE_FINISHES.glass` and never updated. The selected colour changed only the liquid
   inside; the transparent crystal shell in front of it stayed pale cyan at every fill level.
2. **A fixed pale-blue rim light.** `vessel-rim-light` was created as `#BFE8FF` and never followed
   the reading. It cast a cool highlight over the bowl and liquid.
3. **Large additive lightness lifts.** The surface disc, meniscus and sheen added `+0.24`, `+0.24`
   and `+0.30` HSL lightness over the selected hue. Combined with additive blending and the bright
   crystal, this lifted dark greens and reds toward a desaturated pale wash.

Changing only the construction defaults would not have fixed the runtime. `meter-scene.js` now
drives the liquid body, surface, meniscus, sheen, stream, stream glow, droplet, splash, spout channel,
crystal `uTint`/`uTintDeep`, polished rim tints, glass rim edge, high-tier rim light and
`bowl-liquid-light` from `state.colour`. Surface/meniscus/sheen lightness lifts were reduced and the
additive sheen opacity was lowered. Highlights remain, but they no longer replace the selected hue.

Three.js stores these components linearly. Evergreen's linear lightness is about `0.05`, so the
first attempt at `offsetHSL(…, -0.08)` clamped the deep tint to black. The final implementation
darkens deep tints multiplicatively (`.multiplyScalar(0.62)` / `0.78`), which preserves hue. This was
caught by the new tier test before submission.

No geometry, material count, light count, render pass, animation timing, number path or fallback was
added or redesigned. Before a reading exists, the bowl keeps its authored crystal finish; the first
selection switches it to the reading's hue. An explicit cleared colour restores the authored
crystal, rim-edge and rim-light colours and intensity, so the midnight reset returns the empty READY
vessel to its authored finish. The offsets live in one frozen `VESSEL_COLOUR_TUNING` export; the
Creative Workbench replica imports it for its liquid, surface, meniscus, crystal, edge and rim-light
preview instead of keeping stale literals.

## Verification executed

| Check | Command | Result |
| --- | --- | --- |
| Focused unit suite | `corepack pnpm exec vitest run __tests__/lucky-meter-seasonal-colours.test.js __tests__/lucky-meter-reveal.test.js __tests__/lucky-meter-selection.test.js __tests__/lucky-meter-wheel-materials.test.js __tests__/lucky-meter-dimensional-renderers.test.js` | **PASS** — 5 files, 125 tests |
| Full unit suite | `corepack pnpm exec vitest run` | **PASS** — 138 files, 1,678 tests |
| TypeScript | `corepack pnpm exec tsc --noEmit` | **PASS** — exit 0 |
| Pre-submission gate | `./freebuff-verify.sh --pre-submit` | **PASS** — Spec Kit artifacts and all 435 Python checker tests |
| Production build | `corepack pnpm run build` | **PASS** — exit 0 |
| Build size | `du -sb .next public` | **PASS** — 473,003,442 bytes / 451.09 MiB, strictly below 495 MiB |
| Playwright, full affected desktop cinematic | `CI=1 playwright test tests/visual/lucky-meter-daily-resonance.spec.ts --project=desktop --workers=1 --retries=0` | **PASS** — 6/6, 2.9 min |
| Playwright, full desktop resume and palette spec | `CI=1 playwright test tests/visual/lucky-meter-daily-resonance-resume.spec.ts --project=desktop --workers=1 --retries=0` | **PASS** — 14/14, 2.5 min. One earlier run hit a 30 s timeout on the reduced-motion case; that case passed standalone in 7.4 s and the full spec passed on rerun. |
| Playwright, final winter case mobile | `CI=1 playwright test tests/visual/lucky-meter-daily-resonance.spec.ts --project=mobile-390 --project=mobile-412 -g "permanent winter palette"` | **PASS** — 2/2, 42 s |

The browser runs served the production build with `next start` on `127.0.0.1:3000` in CI mode. The
only server warning was the repository's existing `output: standalone` / `next start` warning; the
pages warmed and the assertions passed.

### What the tests specifically prove

- The exact twelve winter name/HEX pairs and order.
- Winter remains active on 1 December, 31 December, 1 January, 28 February and 29 February (leap
  year), and 1 March switches to spring.
- The same twelve winter values return in later years.
- Spring, summer and autumn still match their exact prior names and HEX values; their dates and
  finishes were not edited.
- A stored `winter-snowfall` reading keeps `Snowfall` and `#F4F7FA`; a stored old
  `winter-evergreen` reading keeps `#2C4A3B`; `winter-aurora-green` with missing optional fields
  falls back to `Aurora Green` / `#4E9E7E`; a retained `winter-evergreen` id with no stored HEX
  resolves to the retired `#2C4A3B` record rather than the new `#145A32` chamber.
- An exact retired winter id + HEX match resolves the retired display palette and original chamber;
  a new Evergreen resolves the active palette and chamber 0. The browser resumes an Aurora Green
  reading on the retired wheel with angle 75.00° and the stored chip.
- All twelve winter colours reach the wheel fill and glass at high and constrained tiers.
- At both tiers, the selected hue reaches the liquid body, surface, meniscus, sheen, stream, stream
  glow, droplet, splash, spout channel, crystal tint/deep tint, rim tint, glass rim edge and liquid
  light; the high tier also checks the rim light. The fixed `#DFFCFF`, `#9FC6FF` and `#BFE8FF` values
  no longer survive a reading.
- An explicit cleared colour restores the authored crystal tint/deep tint, rim tint/deep tint,
  glass-edge colour, high-tier rim-light and liquid-light colour/intensity after a selected reading,
  and the first ordinary-motion selection after a clear starts at its own hue.
- The selected chamber and number-transfer path are still covered by the existing scene test, and
  the full daily storyboard asserts the wheel angle and number reveal together.
- The browser winter case asserts the twelve chamber IDs, the selected `winter-evergreen` ID, the
  readable `Evergreen` name, the `#145A32` chip and the stored result.

## Review repairs

The opening review produced three low-severity HelloDeer findings. All three were valid and are
fixed in the follow-up commit, with no change to the approved A17 plan or any seasonal date,
choreography, audio, reduced-motion or fallback path.

1. **Workbench drift.** The Creative Workbench still used its own liquid, crystal and rim literals,
   including `0.24` surface lifts and fixed `0xdffcff`/`0xbfe8ff` values. The production scene now
   exports one frozen `VESSEL_COLOUR_TUNING` table; both the production update and the Workbench
   replica consume it.
2. **Midnight reset.** `LuckyMeterStage` sends `colour: null`, but the scene ignored null and the
   empty READY bowl kept the previous day's crystal and rim hue. The scene now treats an explicit
   null as a clear, restores the authored crystal/rim/edge/rim-light values, and has a regression
   test for the restore.
3. **Missing-HEX retained IDs.** A historical record with `winter-evergreen` or `winter-cranberry`
   but no HEX fell back to the new active record and moved chamber. The validator now prefers the
   retired record for a retained id with no stored HEX; the focused test asserts the old HEX and
   that the new palette value is not used.

  The remaining opening reviews (Amazon Q and Pullfrog) raised no code changes. The PR remains open
and unmerged.

A second review pass on the repair commit found three more valid residues, also fixed:

4. **Duplicated opacity.** The Workbench still repeated production's surface and meniscus opacity
   literals. Those opacities, plus the sheen opacity and liquid-light intensity, now live in the
   same frozen tuning table consumed by both scenes.
5. **Cleared liquid light.** After a clear, `update()` still copied the old `state.colour` into the
   empty bowl's liquid light. The clear path now restores its authored colour and intensity, and
   the update only follows the selected colour while a reading is active.
6. **First-frame interpolation.** A new reading after midnight could blend from yesterday's stored
   colour before reaching its own. A clear now sets a snap flag; the next selection seeds the
   current colour at its new target while the empty vessel keeps the authored finish.

## A17 performance evidence

### Collected from the physical SM-A176W

**None.** This environment has no access to the owner's phone, no desktop computer, no USB/ADB
connection and no physical Mali-G68 device. No frame-time, p95, long-frame-ratio, thermal,
first-composite, refresh-pacing or Samsung Internet GPU measurement was collected. No performance
result in this record is an A17 result.

### What the production page can currently confirm on the phone

The visitor meter exposes `data-meter-renderer` (`three` or `fallback`), `data-chamber-count`,
`data-chamber-ids`, `data-colour-id` and the visible colour name/chip. These confirm that the scene
mounted, the twelve winter chambers resolved and the selected colour is the stored one. They do not
measure frame delivery.

`getPerformanceDiagnostics()` exists in `app/lib/adaptive-performance.js`, but its only live surface
is the development-only Creative Workbench (`window.__creativeWorkbench`), reached through
`/workbench/creative`. The visitor route does not expose it, so the owner cannot read its monitor
snapshot on the production site without a development Workbench session.

### Why the governor/MSAA work remains blocked

The approved "Galaxy A17 5G — On-Device Measurement Plan for Phase 2", revision 6, is unchanged.
Its acceptance criteria require actual-device evidence for the runtime resolution governor and the
MSAA investigation. The following are still unavailable:

- frame time and p95 frame time on the SM-A176W;
- long-frame ratio over the plan's observation window;
- thermal state before/after the run;
- first-composite time;
- Samsung Internet / Mali-G68 GPU behaviour;
- the plan's other required device measurements.

Emulated Chromium on this VM renders through SwiftShader. It verifies code paths, material values,
layout and the deterministic browser assertions, but it is not Mali-G68 performance and was not used
as a substitute.

### What is required to proceed

The owner or a later environment must supply the revision 6 measurements from the physical
SM-A176W. A phone-only path would need an existing on-device diagnostic surface that reports frame
timing, long frames, thermal state and first composite without a desktop or ADB; this repository
does not currently expose one on the visitor route. Screen recordings and still images are useful
for visual confirmation but do not provide the plan's frame-time/thermal acceptance evidence.

No runtime resolution governor and no MSAA change were implemented. No quality setting was lowered
speculatively.

## Visual references

No owner-supplied still images were present in this workspace or its attachments. The liquid path
was traced from the production source, and the colour contract was verified through material
uniforms and the browser chip/name assertions. No claim is made about viewing the original videos or
the stills. No screenshots were committed.

## Historical records

Spec 265 FR-005 ("all four seasonal palettes") and Spec 277 FR-012 ("all 48 seasonal colours
unchanged") are preserved unchanged in their original files. Spec 279 records the owner's explicit
winter-only supersession and explains why those files were not rewritten. The 48-colour count,
wheel, bowl, stand, spout, selection, number generation, audio, responsive breakpoints and storyboard
timings remain intact.
