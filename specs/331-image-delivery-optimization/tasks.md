# Tasks: Image delivery optimization

**Input**: [spec.md](spec.md) and [plan.md](plan.md)

**Prerequisites**: plan.md and spec.md

**Organization**: Tasks follow the verified findings and keep every edit limited to the affected delivery references.

## Phase 1: Setup and inspection

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the prior Specs 011/017/179/187/189/258 and 078 records, the December 22 verification state, `.docs/polishing/_websites_mdn_image_types.md`, the image delivery sources, tests and image assets; distinguish genuine defects from analyzer false positives.
- [x] T002 Create the Spec Kit artifacts in `specs/331-image-delivery-optimization/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`.

## Phase 2: Verified baseline measurements

- [x] T003 Capture production browser requests, `currentSrc`, dimensions and totals on `/`, `/crystal-ball`, `/lucky-meter`, `/reveal` and `/map` at 412x823 DPR 1.75 and 1440x900, plus standard `mobile-390`/`mobile-412` profiles, to confirm the duplicate 420w pedestal request, the 44,899-byte map logo PNG and the 2,609,980-byte card-share logo PNG.
- [x] T004 Confirm already-optimized delivery and false positives: hero AVIF/WebP ladders and single preload, shared sky `<picture>`, Lucky Meter sky, reveal backdrop, card artwork, card WebP fallbacks and PNG masters, `lucky-map-sky` modal preparation, and `images.unoptimized: true`; leave them unchanged.

## Phase 3: User Story 1 - Crystal Ball duplicate pedestal request (Priority: P1)

- [x] T005 [US1] Add `renderedImageWidth()` in `app/lib/resource-readiness.js` to read width descriptors from the painted image's own `srcset` and enclosing `<picture>` sources, and pass that width into `loadedDerivatives` before the `naturalWidth` fallback.
- [x] T006 [US1] Add a `<picture>` master-file width regression test in `__tests__/resource-readiness-image-identity.test.js` covering the 716w crystal pedestal URL with density-corrected `naturalWidth` 309 at 412x823 DPR 1.75.

## Phase 4: User Story 2 - Map logo modern formats (Priority: P1)

- [x] T007 [US2] Generate `public/map-logo-small.avif` (quality 70, effort 6) and `public/map-logo-small.webp` (quality 90, effort 6) from the retained `public/map-logo-small.png` with Sharp `ensureAlpha()`, keeping 160x346 dimensions and transparency, and verify fidelity at the rendered sizes.
- [x] T008 [US2] Wrap the map navigation logo in `app/lucky-map-of-canada/lucky-map-of-canada.js` with an AVIF first, WebP second, PNG last `<picture>` using `display: contents` and unchanged `<img>` attributes/styles.
- [x] T009 [US2] Extend `__tests__/feature-image-social-sharing.test.js` to assert the map logo source order, fallback, metadata, transparency, retained PNG and byte savings.

## Phase 5: User Story 3 - Lucky Card share small logo (Priority: P1)

- [x] T010 [US3] Replace the card share logo load in `app/lucky-card-share.js` with the 232px AVIF/WebP/PNG fallback chain, keeping the 104x104 placement, text fallback and PNG output.
- [x] T011 [US3] Extend `__tests__/feature-image-social-sharing.test.js` to assert the card-share logo order, absence of the BackgroundEraser reference in that renderer and retention of the original asset.

## Phase 6: User Story 4 - Verification and preservation (Priority: P2)

- [x] T012 [US4] Rebuild and verify with browser probes at 412x823 DPR 1.75, 390x844 DPR 3, 1440x900, 1440x900 DPR 2, 1024x768 DPR 2, mobile-390 and mobile-412: single pedestal request, AVIF map logo `currentSrc`, unchanged geometry, zero duplicate requests, all source/fallback URLs HTTP 200, card-share network and PNG output, CLS and visual fidelity.
- [x] T013 [US4] Run the repository's standard Playwright configuration projects for `crystal-ball.spec.ts`, `map-marker-interaction.spec.ts` and `homepage.spec.ts` (including the homepage visual baseline) without updating baselines.
- [x] T014 [US4] Run TypeScript, the full Vitest suite, Prettier checks on Prettier-managed changed files, a clean production build with `.next/cache` cleared and the 495 MiB size measurement, and the lightweight pre-submit verification gate.

## Phase 7: Handoff

- [x] T015 Update `memory-bank/activeContext.md` and `memory-bank/progress.md`, confirm the final diff and file purposes, commit, push and open one regular, non-draft, unmerged PR with the complete `PR_SUBMISSION.md` declaration.

## Dependencies and execution order

- T005 and T006 are independent of the map and card-share asset changes.
- T007 blocks T008; T008 and T009 support the map verification and Playwright checks.
- T010 and T011 support the card-share network verification.
- T012 and T013 follow all implementation tasks; T014 follows the spec artifacts and precedes T015.

## Parallel opportunities

- T005/T006 (readiness), T007-T009 (map logo) and T010/T011 (card share) touch different files and can be implemented in one batch.
