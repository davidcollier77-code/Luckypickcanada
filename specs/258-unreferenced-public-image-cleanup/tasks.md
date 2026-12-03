# Tasks: Unreferenced Public Image Cleanup (Phase One)

**Input**: Design documents from `/specs/258-unreferenced-public-image-cleanup/`

**Prerequisites**: plan.md, spec.md

## Phase 1: Measure and confirm

- [x] T001 Re-run the exact-basename reference count for all nine candidate paths immediately before deleting; confirm every count is zero in code, tests and scripts.
- [x] T002 Confirm the declared responsive ladders (`app/homepage/Hero.js`: 669/768/1024 w, `app/homepage/HomePage.js`: 551/800/master, Lucky Meter scene: 880 × 1184 masters) and that no candidate width appears in them.

## Phase 2: Remove

- [x] T003 Delete `public/homepage-hero-lucky-pick-canada-1024w.avif` and `.webp`.
- [x] T004 Delete `public/homepage-hero-lucky-pick-canada-400w.avif` and `.webp`.
- [x] T005 Delete `public/FB_IMG_1785107325979-1100w.avif`, `.jpg` and `.webp`.
- [x] T006 Delete `public/assets/lucky-meter-artwork-480w.webp`.
- [x] T007 Delete the stray root capture `copilot_image_1785515250260.jpeg`.
- [x] T008 Record both records that still name a removed path as follow-up work, because the Spec Kit gate permits one feature directory per pull request: the historical sentence in `specs/064-sitewide-gold-cta/spec.md`, and the removed 480 w WebP still listed in `specs/230-lucky-meter-dimensional-artwork/spec.md` and `plan.md`.

## Phase 3: Record

- [x] T009 Re-measure the tracked-image and `public/`-image counts from the tree and update `memory-bank/activeContext.md`; record the milestone in `memory-bank/progress.md`.

## Phase 4: Verify

- [x] T010 Run the full unit suite and `tsc --noEmit` against the deletions.
- [x] T011 Run `SPEC_KIT_BASE_REF=5b67a624 bash scripts/verify-speckit-task.sh`.
- [x] T012 Confirm the deferred tiers are unchanged: 11 card WebP fallbacks and 13 source PNG masters still committed.
- [ ] T013 PR-triggered checks (QA Checker, Visual QA, PR Scope Verification, consolidated report) — PENDING, runs on each pushed head.

## Notes

- Every task maps to a requirement in spec.md; T003–T007 satisfy FR-001 to FR-004, T008 satisfies FR-005, T012 satisfies FR-006.
- T008 was originally a `specs/064` correction. `scripts/verify-speckit-task.sh` rejected the combination with "multiple task feature directories changed", so the correction is deferred rather than merging two feature records into one pull request. Review of this record found a second such case in `specs/230`, which is deferred the same way.
- T009's first record subtracted the nine files from a baseline measured before #2103 and so overstated both totals by four files and 15,893 bytes. The counts here are re-measured with `git ls-tree -r -l`: 163 → 154 tracked rasters (107,358,500 → 105,234,619 bytes) and 113 → 105 `public/` images (29,170,136 → 28,142,588 bytes).
- The card WebP fallbacks and the source PNG masters are deferred by the owner and are not tasks in this feature.
