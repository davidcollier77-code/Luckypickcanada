# Active Context — Unreferenced public image cleanup (Spec 257)

**Updated:** 2026-12-02
**Base:** `main` at `2eb78f59` (squash merge of #2103, the accumulation-prevention work)
**Task branch:** `freebuff/public-image-cleanup-phase-one`
**Spec Kit feature:** `specs/257-unreferenced-public-image-cleanup`

## Current task

Remove tracked rasters that nothing references, in the order the owner authorized. The
2026-12-02 measurement found 52 files / 46,322,321 bytes (44.18 MiB) in four tiers; this
task covers only the responsive derivatives whose widths the components never request
and the one stray repository-root capture — nine files, 2,123,881 bytes.

Deferred by the owner, and untouched here:

- the eleven card WebP fallbacks (836,526 bytes) — an image-delivery decision, because
  `LUCKY_CARD_IMAGES` maps AVIF only and the documented standard asks for a WebP fallback;
- the thirteen source PNG masters (9,522,418 bytes) — the only full-quality originals
  behind the served AVIFs;
- the nineteen zero-reference `specs/` evidence images (33,839,496 bytes) — a Spec Kit
  evidence question, not a deployment one.

## Verified repository state after this change

- Tracked rasters: **158 files, 105,250,512 bytes** (was 167 / 107,374,393).
- `public/`: **109 image files, 28,158,481 bytes** (was 117 / 29,186,029).
- `specs/`: 46 images, 73.76 MB — unchanged.
- `tests/visual/__screenshots__/`: the same three baselines, unchanged.
- Spec Kit feature folders: 266, including this record (was 265).
- Repository root: no tracked image remains.

## Completed in this task

- Deleted the eight superseded responsive derivatives: `homepage-hero-lucky-pick-canada-1024w` (a duplicate of the 1024 w master the ladder already names), `homepage-hero-lucky-pick-canada-400w`, `FB_IMG_1785107325979-1100w` in all three formats, and `assets/lucky-meter-artwork-480w.webp`.
- Deleted the stray root capture `copilot_image_1785515250260.jpeg`. Its one remaining reference, the historical sentence in `specs/064-sitewide-gold-cta/spec.md`, is recorded here for a separate change: the Spec Kit gate allows one feature directory per pull request, so `specs/064` cannot be corrected in this one.
- Re-measured the counts above from the tree instead of decrementing them by assumption.

## Explicitly preserved

- Every width each component actually declares: the hero at 669 w / 768 w / 1024 w master, the homepage artwork at 551 w / 800 w / master, the Lucky Meter artwork at its 716 w masters.
- All three approved visual regression baselines, all 46 `specs/` evidence images, the card WebP fallbacks, the source PNG masters, and every other `public/` asset.
- Application code, components, styles, workflows, dependencies and deployment configuration.

## Verification status

- The full unit suite and the type check were run against the deletions; results are recorded in the task report.
- Local Node.js is 24.x while the repository pins 26.x; CI is the authority.
- Visual QA and the production build are PR-triggered and are not claimed locally. `public/` is a visually classified path, so this change declares `visual_impact.required: true` rather than asserting it cannot render differently.
