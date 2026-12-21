# Tasks: Lucky Pick Canada engraved metal collectible card family

**Input**: `specs/328-lucky-card-metal-collectibles/spec.md`, `plan.md`

## Phase 1 — Discovery and guardrails

- [x] T001 Inspect all 11 front assets (PNG/WebP/AVIF) for dimensions, alpha bounds and visible geometry
- [x] T002 Inspect card mappings, tier data, reveal implementation, graphics/readiness docs, Specs 094/101/323/327 and existing tests
- [x] T003 Capture baseline `/reveal` evidence and diagnose the oversized cream/yellow backing and stored-state back-face issue
- [x] T004 Write Spec 328 artifacts and point `.specify/feature.json` at the feature

## Phase 2 — Asset family

- [x] T005 Back up source PNGs to ignored `artifacts/source-cards/` and build shared `560x810` metal chassis renderer (tier palettes, machined rims, aperture, hallmark)
- [x] T006 Normalize 10 existing front artworks into the shared chassis preserving full artwork bounds and tier identity
- [x] T007 Rebuild Lucky Golden Pick as engraved/enamel gold metal with moonlit mining scene, pickaxe, rocks, gold and exact composited lettering
- [x] T008 Export all 11 fronts in PNG, WebP and AVIF in place; verify dimensions, alpha silhouette, file size and untouched card backs
- [x] T009 Review contact sheet and side-by-side Golden Maple Clover vs Lucky Golden Pick; iterate until they read as one manufacturer's collection

## Phase 3 — Reveal construction and choreography

- [x] T010 Fix card-back presentation using the untouched asset fitted inside the shared body; fix stored/replay/reduced-motion front orientation
- [x] T011 Replace paper-core edge slices with tier-matched dark metal body slices and rims; remove Coast-to-Coast styling exception
- [x] T012 Add shared metal finish layers (brushed sheen, rim light, engraving/relief shading, traveling sweep) within existing CardFinish/timeline
- [x] T013 Improve anticipation, lift, perspective flip, directional shading, traveling reflection, contact shadow/reflection, settle and final artwork reveal; keep timings/audio/effects/reduced motion/fallbacks
- [x] T014 Ensure canvas plasma/molten layers interact cleanly with the metal card without intensity inflation; all 11 cards get equal treatment

## Phase 4 — Tests and QA

- [x] T015 Add narrowly scoped front-card asset rule to `tests/visual/impact-map.json` and update selector tests
- [x] T016 Extend `__tests__/lucky-card-reveal-presentation.test.js` for all-11 asset geometry/chassis, dark metal slice contract, unified Coast handling, stored front fix, metal finish and choreography guards
- [x] T017 Extend `tests/visual/lucky-card-reveal-vfx.spec.ts` for all 11 actual asset rendering, silhouette/transparency, no backing slab, materials, lighting/reflections/shadows, stored front, reduced motion, replay and image failure
- [x] T018 Run focused Vitest, TypeScript, Prettier and clean production build; measure build size below 495 MiB
- [x] T019 Run production Playwright visual/selection/daily-limit suites plus desktop, mobile and 360 px checks and screenshot review; fix defects

## Phase 5 — Handoff

- [x] T020 Review full diff and update evidence/Memory Bank/shard plan as needed
- [x] T021 Run `./freebuff-verify.sh --pre-submit`, commit, push and open regular PR per `PR_SUBMISSION.md`; inspect PR report and hand off
