# Tasks: Crystal Ball mobile pedestal image delivery

**Input**: Design documents from `/specs/344-crystal-ball-mobile-pedestal-candidate/`

**Prerequisites**: plan.md, spec.md

## Phase 1 — Setup and evidence

- [x] T001 [P] Record pre-change evidence from current main: production HTML/CSS inspection, local production build baseline lighthouse runs (`/tmp/lh-before-{1,2,3}.json`), LCP/network probe at 412x823 DPR 1.75, and runtime animation/CSS comparison for the `ballInnerGlow` finding.
- [x] T002 [P] Create the Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`) and point `.specify/feature.json` at `specs/344-crystal-ball-mobile-pedestal-candidate`.

## Phase 2 — Implementation (User Story 1 & 2)

- [x] T003 [US1] Generate `public/assets/crystal-ball-pedestal-576w.avif` (576x704, AVIF q65 effort 6, 123,249 B) and `public/assets/crystal-ball-pedestal-576w.webp` (576x704, WebP q82 effort 6, 175,326 B) from `public/assets/crystal-ball-pedestal.png` with Sharp; verify dimensions, alpha, bytes and fidelity at 541x661 against the 716w master and PNG.
- [x] T004 [US1] Update `app/components/CrystalBall/CrystalBall.tsx` AVIF and WebP srcset lists to `420w, 576w, 716w` and update the comment; leave `sizes`, fallback, intrinsic dimensions, alt text, eager/high priority and decoding untouched.
- [x] T005 [US2] Visually review the rendered 576w page at 412x823 DPR 1.75 against the 716w baseline and confirm no visible degradation, clipping, distortion or colour shift. Done: at 541x661 the 576w AVIF is PSNR 31.58 dB / SSIM 0.9715 vs PNG and 31.63 dB / SSIM 0.9729 vs the 716w master (existing 420w: 20.56 dB / 0.8192; 716w vs PNG: 37.96 dB / 0.9908); rendered 541x661 artwork and full-page screenshots were visually reviewed with no visible difference.

## Phase 3 — Regression coverage and verification

- [x] T006 [US1] Update `__tests__/feature-image-social-sharing.test.js` exact srcset strings and add 576w asset metadata/byte guards; update `__tests__/resource-readiness-image-identity.test.js` with a painted 576w picture dedupe case.
- [x] T007 [US1] Extend `tests/visual/crystal-ball.spec.ts` for the new candidate regex/srcsets and add selection coverage at DPR 1.75 (412x823 plus representative portrait viewports, landscape, desktop DPR 1 and high-density DPR 3); update `tests/visual/impact-map.json` pedestal asset mapping.
- [x] T008 [US1] Run focused Vitest suites, `pnpm exec tsc --noEmit`, Prettier write/check on changed supported files, and Crystal Ball Playwright specs via the existing wrapper/config. Done: focused Vitest 3 files / 79 tests passed (`feature-image-social-sharing`, `resource-readiness-image-identity`, `playwright-smart-scheduling`); `pnpm exec tsc --noEmit` passed; `CI=1 ./scripts/playwright-cli.sh test tests/visual/crystal-ball.spec.ts` passed 12 tests with 6 expected project skips; `crystal-ball-interactions.spec.ts` passed 4 tests. Prettier passes on the unit guard, impact map, `.specify/feature.json` and Spec 344 files; the three drift-baseline files (`CrystalBall.tsx`, `resource-readiness-image-identity.test.js`, `crystal-ball.spec.ts`) were kept minimal and not whole-file reformatted, matching prior task practice.
- [x] T009 [US1] Rebuild production, probe all representative viewports and DPRs for selected URL, transfer bytes, priority, layout/overflow, no duplicates and desktop unchanged; record before/after matched Lighthouse mobile runs (3+ each, same version/port/flags) and medians. Done: 18 fresh-load production probes all had one pedestal request, zero errors, unchanged sky selection and no overflow; 576w selected at 360x640, 360x780, 390x844, 412x823 and 430x932 DPR 1.75 plus 320x568 DPR 2; 420w at DPR 1/desktop and 320x568 DPR 1.75; 716w at 390x844 DPR 3, desktop DPR 2 and 844x390 DPR 1.75. Matched Lighthouse 13.9.0 mobile Slow 4G local production: before (3 runs) Performance 88/89/87 (median 88), median FCP 1212.7 ms, LCP 3912.9 ms, TBT 69 ms, CLS 0.0084, Speed Index 1373.6 ms, total 904,585 B, image 348,937 B, pedestal 228,062 B (716w AVIF); after (runs 2-4; run 1 failed NO_NAVSTART and was excluded) Performance 94/94/94 (median 94), median FCP 1208.6 ms, LCP 3085.8 ms, TBT 59 ms, CLS 0.0085, Speed Index 1208.6 ms, total 801,202 B, image 245,523 B, pedestal 124,648 B (576w AVIF, encoded 123,249 B). Accessibility/Best Practices/SEO remained 100. Image-delivery estimate fell 224 KiB -> 123 KiB (remaining compression-only suggestions); 100 target not reached without quality/loading compromise.
- [x] T010 [US2] Measure production build size (`.next` + `public` strictly below 495 MiB), review the complete diff for scope/preservation, update Memory Bank (`activeContext.md`, `progress.md`, `techContext.md`, `projectBrief.md` as needed), and run `SPEC_KIT_BASE_REF=<main SHA> ./freebuff-verify.sh --pre-submit`. Done: production build passed; after clearing rebuildable `.next/cache` as the validation workflow does, `.next` + `public` = 103,221,350 bytes (98.44 MiB), below 495 MiB (with cache it was 522,695,885 bytes). Memory Bank health check: four small text files, no binaries; updated `activeContext.md`, `progress.md` and `techContext.md` (`projectBrief.md` needs no stable-identity change). `SPEC_KIT_BASE_REF=2e3a0998fb651c5dd0fd0fa31db7f537268260fb ./freebuff-verify.sh --pre-submit` passed (whitespace, Spec 344 gate, 454 Python QA checker tests).

## Phase 4 — PR handoff

- [ ] T011 [P] Commit the scoped change, push the branch, open one regular non-draft PR with complete `PR_SUBMISSION.md` declarations and QA scope JSON, inspect the PR verification report and report final measurements, limitations and whether the 100 target was reached.

## Phase 5 — PR review follow-up

- [x] T012 [US1] Address advisory PR review findings without widening scope: replace the Playwright exact `encodedBodySize` equality with a unique-request/path assertion and a 100,000–150,000 byte band, and correct the DPR 2 selection guidance to use the `sizes` slot multiplied by DPR (576w for narrow DPR 2 portrait phones, 716w for wider DPR 2 slots). Done: Crystal Ball Playwright focused test passed (1 passed, 2 expected project skips); `pnpm exec tsc --noEmit` passed; Prettier check passed on the edited Spec Kit and Memory Bank files; `SPEC_KIT_BASE_REF=2e3a0998fb651c5dd0fd0fa31db7f537268260fb ./freebuff-verify.sh --pre-submit` passed (whitespace, Spec 344 gate, 454 Python QA checker tests).

## Dependencies

- T001–T002 precede implementation.
- T003–T005 implement the image change; T006–T007 add/update regression coverage.
- T008–T010 verify; T011 hands off to the owner.
