# Tasks: Homepage SEO metadata and image-alt review

**Input**: Design documents from `/specs/339-homepage-seo-metadata-alt/`

**Prerequisites**: `spec.md` and `plan.md`.

**Organization**: Tasks follow the two findings and keep implementation limited to the root description, its focused regression coverage and the documented false-positive evidence.

## Phase 1 — Setup and inspection

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, the four Memory Bank files, `.docs/manifest.json`, `.freebuff/seo.md`, `.freebuff/testing.md`, `.docs/polishing/_dequelabs_axe-core.md`, `.docs/testing/_vitest-dev_vitest.md`, Spec 333, the root layout, homepage components, hero/social/Milky Way/heading/accessibility tests and the QA workflows/checkers relevant to this task.
- [x] T002 Verify the live `main` branch (`b8c4ae21171bff2fe276a3480cd5231ff563786b`), the clean task branch, no open pull requests, and no duplicate active branch for this task. Inspect the live homepage HTML and record the 358-character description, 8 images, 6 explicit empty `alt` values and 0 missing `alt` attributes.
- [x] T003 Create the Spec Kit artifacts in `specs/339-homepage-seo-metadata-alt/spec.md`, `plan.md`, `tasks.md` and `checklists/requirements.md`; update `.specify/feature.json`.

## Phase 2 — User Story 1: concise, consistent homepage description (P1)

- [x] T004 [US1] Replace only the `siteDescription` constant in `app/layout.js` with the exact 158-character wording, preserving all four metadata references and every other metadata field.
- [x] T005 [US1] Add `__tests__/homepage-seo-metadata-alt.test.js` coverage for the exact wording and length, one `siteDescription` source referenced by the standard, Open Graph, Twitter and WebSite JSON-LD surfaces, and preserved title, canonical, keywords and social image metadata.

## Phase 3 — User Story 2: correct image-alt semantics (P1)

- [x] T006 [US2] Verify the six `alt=""` elements against source, container semantics and the inspected `/1784889264858.png` asset: all six are decorative or redundant, so no image markup changes; record per-element evidence in the Spec and PR.
- [x] T007 [US2] Add regression coverage in `__tests__/homepage-seo-metadata-alt.test.js` proving the meaningful hero emblem and Facebook group cover have useful alternatives and the six decorative/redundant images retain explicit empty alternatives without weakening existing hero-layout, Milky Way or accessibility tests.

## Phase 4 — User Story 3: preservation, verification and handoff (P2)

- [x] T008 [US3] Run configured Prettier on changed supported files. Passed on `__tests__/homepage-seo-metadata-alt.test.js` and `.specify/feature.json`. `app/layout.js` fails whole-file `prettier --check` on untouched `main` content too (163 baseline diff lines), so whole-file `--write` was rejected to avoid out-of-scope reformatting; the changed description line follows surrounding style.
- [x] T009 [US3] Run focused Vitest and the full unit suite and TypeScript. Passed: focused 8 files / 91 tests; full suite 174 files / 2,312 tests; `pnpm exec tsc --noEmit`.
- [x] T010 [US3] Run the production build, verify the built homepage HTML and measure combined `.next` + `public` size. Passed: build completed; `.next` + `public` = 468,583,803 bytes (446.88 MiB, including `.next/cache` 365,562,777 bytes), strictly below 495 MiB. Built `.next/server/app/index.html` publishes the exact 158-character description in the standard meta, `og:description`, `twitter:description` and WebSite JSON-LD, with the old description absent, title/canonical/keywords/social image metadata preserved, 8 images / 6 explicit empty alt / 2 meaningful alt / 0 missing alt, and distinct feature route descriptions.
- [x] T011 [US3] Run `SPEC_KIT_BASE_REF=b8c4ae21171bff2fe276a3480cd5231ff563786b ./freebuff-verify.sh --pre-submit` and review the complete diff against QA requirements. Passed exit 0: whitespace checks, Spec 339 artifact gate and 454 Python QA checker tests. `pr_applicability.py` confirms build and visual QA remain required for `app/layout.js`; no existing Playwright or accessibility rule was weakened. No image, layout, artwork, copy, feature, route, analytics, payment, sitemap or robots file changed.
- [x] T012 [US3] Update `memory-bank/activeContext.md` and `memory-bank/progress.md`, commit the scoped change, push the task branch and prepare one complete regular, non-draft, unmerged PR with every required declaration and handoff evidence.

## Dependencies

- T001–T003 precede implementation.
- T004 and T005 deliver the metadata correction and its guard.
- T006 and T007 confirm and guard the alt-text decision; no production image markup change is expected.
- T008–T012 follow implementation and verification.
