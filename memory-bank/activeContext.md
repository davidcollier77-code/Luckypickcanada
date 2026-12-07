# Active Context — Permanent winter palette and selected-hue liquid (Spec 279)

**Updated:** 2026-12-07
**Base:** `main` at `556a025`, the squash merge of PR #2134 (Spec 278).
**Task branch:** `freebuff/279-winter-palette-liquid-hue`
**Spec Kit feature:** `specs/279-winter-palette-liquid-hue`
**PR:** [#2135](https://github.com/davidcollier77-code/Luckypickcanada/pull/2135), one regular,
non-draft PR against `main`; it remains open and unmerged.

## Current task

Phase 2 has two independent workstreams:

1. Replace the twelve winter colours with the owner's permanent palette and make the receiving
   liquid visibly carry the selected colour, without changing spring, summer, autumn, the wheel,
   the number choreography or historical results.
2. Decide whether the A17 can sustain the runtime resolution governor and MSAA change. That decision
   remains gated by the approved "Galaxy A17 5G — On-Device Measurement Plan for Phase 2",
   revision 6, and no physical measurements are available here.

## Implemented

- `app/lib/lucky-meter/sparks-and-seasonal-colours.js` now has the exact twelve winter values in the
  owner's order: Evergreen `#145A32`, Ruby Red `#B5122B`, Sapphire `#174A8B`, Amethyst `#633A7D`,
  Champagne Gold `#C6A15B`, Cranberry `#7A1732`, Pine Green `#176B45`, Burgundy `#681C35`,
  Midnight Blue `#172B55`, Teal `#087E83`, Copper `#A6532A`, Silver Frost `#AAB7C4`. The old
  winters are retained as non-selectable `RETIRED_WINTER_COLOURS`; spring, summer and autumn and all
  seasonal date logic are untouched. The stale pale winter accent moved to `#174A8B`.
- `app/lib/lucky-meter/selection.js` recognises retired winter IDs, preserves the stored name and
  HEX (including old `winter-evergreen` `#2C4A3B`), and uses the retired record when a retained id
  has no stored HEX. New readings always store a HEX, so the missing-HEX case is historical and
  keeps its old chamber. New draws still use only the active palette.
- `getPaletteForStoredColour` resolves an exact old id + HEX match to the retired winter palette for
  that historical reading only. `DailyResonance.tsx` uses it for the rendered wheel, spin, resumed
  angle and reduced-motion completion, so an old Aurora Green reading stays in its original chamber.
  New readings use the new palette; retired colours never become selectable.
- `app/lib/lucky-meter/meter-scene.js` now drives the bowl crystal `uTint`/`uTintDeep`, the polished
  rim tints, the glass rim edge, the high-tier rim light and `bowl-liquid-light` from `state.colour`,
  in addition to the existing liquid body, surface, meniscus, sheen, stream, glow, droplet, splash and
  spout channel. Surface/meniscus/sheen lightness lifts were reduced, and the deep crystal tints are
  darkened multiplicatively because Three.js stores components linearly and a negative HSL lightness
  clamps dark colours to black. Geometry, count of materials/lights, render passes and timing are
  unchanged.
- The liquid mismatch cause was **not** an initial-default problem alone. The runtime kept the
  crystal at fixed `#DFFCFF`/`#9FC6FF` and the rim light at `#BFE8FF` while only the inner liquid
  followed the reading; the additive surface layers also lifted lightness by `+0.24`/`+0.30`. The
  bowl therefore acted as a pale-cyan filter over every selected colour.
- Review repairs: an explicit cleared colour restores the authored crystal/rim/edge/rim-light and
  liquid-light finish so the midnight reset cannot retain yesterday's hue; the next ordinary-motion
  selection snaps to its own hue; a retained id without a stored HEX keeps its historical record;
  and `VESSEL_COLOUR_TUNING` is the single frozen table for offsets, opacities and liquid-light
  intensity, consumed by the production scene and the Creative Workbench replica.
- Spec 279 records the winter-only supersession of Spec 265 FR-005 and Spec 277 FR-012. Those
  historical files are intentionally unchanged because their original text is the decision record
  and the repository's Spec Kit gate allows one feature directory per task.

## Verified

- Focused suites: 5 files, **125 tests** passed.
- Full suite: **138 files, 1,678 tests** passed.
- TypeScript `--noEmit`: exit 0.
- `./freebuff-verify.sh --pre-submit`: passed, including all 435 Python checker tests.
- Production build: **451.09 MiB** (473,003,442 bytes for `.next` + `public`), below 495 MiB.
- Playwright against the production build:
  - full `lucky-meter-daily-resonance.spec.ts` desktop: **6/6** passed;
  - full `lucky-meter-daily-resonance-resume.spec.ts` desktop: **14/14** passed, including the
    retired Aurora Green wheel; one earlier run hit a reduced-motion timeout, then passed standalone
    and in the full rerun;
  - final winter case mobile-390 and mobile-412: **2/2**.
- The new unit coverage pins the exact twelve winter values and order, every-season date activation
  including 29 February, the unchanged spring/summer/autumn values, retired-result preservation and
  historical wheel resolution, all twelve winter colours reaching wheel fill/glass, and the selected
  hue reaching the full liquid and crystal path at high and constrained tiers, plus the authored
  empty-vessel restore, the post-clear colour snap and the missing-HEX historical fallback.

## Not verified

- **No physical A17 evidence was collected.** There is no SM-A176W, desktop, USB/ADB connection or
  production on-device frame HUD in this environment. No frame time, p95, long-frame ratio, thermal
  state, first composite or Samsung Internet/Mali-G68 result is claimed.
- `getPerformanceDiagnostics()` is only exposed by the development Workbench; the visitor route
  exposes renderer and palette attributes, not frame timing.
- No owner-supplied still images were present in this workspace, so no visual comparison against the
  A17 stills was made. The original videos were not viewed.
- Only Node 24.22.1 was available locally; the repository pins Node 26.x.

## Next

- The runtime resolution governor and MSAA change remain blocked until the plan's physical-device
  evidence exists. Do not infer Mali-G68 performance from SwiftShader.
- A phone-only measurement path would need an authorized on-device diagnostic surface that reports
  frame time, long frames, thermal state and first composite without a desktop or ADB. No such
  visitor surface exists today.
