# Tasks: Unreferenced Public Image Cleanup (Phase One)

**Input**: Design documents from `/specs/257-unreferenced-public-image-cleanup/`

**Prerequisites**: plan.md, spec.md

## Phase 1: Measure and confirm

- [x] T001 Re-run the exact-basename reference count for all nine candidate paths immediately before deleting; confirm every count is zero.
- [x] T002 Confirm the declared responsive ladders (`app/homepage/Hero.js`: 669/768/1024 w, `app/homepage/HomePage.js`: 551/800/master, Lucky Meter scene: 716 w masters) and that no candidate width appears in them.

## Phase 2: Remove

- [x] T003 Delete `public/homepage-hero-lucky-pick-canada-1024w.avif` and `.webp`.
- [x] T004 Delete `public/homepage-hero-lucky-pick-canada-400w.avif` and `.webp`.
- [x] T005 Delete `public/FB_IMG_1785107325979-1100w.avif`, `.jpg` and `.webp`.
- [x] T006 Delete `public/assets/lucky-meter-artwork-480w.webp`.
- [x] T007 Delete the stray root capture `copilot_image_1785515250260.jpeg`.
- [x] T008 Record the one remaining reference to the removed capture (the historical sentence in `specs/064-sitewide-gold-cta/spec.md`) as follow-up work; the Spec Kit gate permits one feature directory per pull request, so it cannot be corrected in this one.

## Phase 3: Record

- [x] T009 Re-measure the tracked-image and `public/`-image counts from the tree and update `memory-bank/activeContext.md`; record the milestone in `memory-bank/progress.md`.

## Phase 4: Verify

- [x] T010 Run the full unit suite and `tsc --noEmit` against the deletions.
- [x] T011 Run `SPEC_KIT_BASE_REF=2eb78f59 bash scripts/verify-speckit-task.sh`.
- [x] T012 Confirm the deferred tiers are unchanged: 11 card WebP fallbacks and 13 source PNG masters still committed.
- [ ] T013 PR-triggered checks (QA Checker, Visual QA, PR Scope Verification, consolidated report) — PENDING, run after PR creation.

## Notes

- Every task maps to a requirement in spec.md; T003–T007 satisfy FR-001 to FR-004, T008 satisfies FR-005, T012 satisfies FR-006.
- T008 was originally a `specs/064` correction. `scripts/verify-speckit-task.sh` rejected the combination with "multiple task feature directories changed", so the correction is deferred rather than merging two feature records into one pull request.
- The card WebP fallbacks and the source PNG masters are deferred by the owner and are not tasks in this feature.
