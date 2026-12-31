# Tasks: Lucky Meter permanent public naming

**Input**: Design documents from `/specs/343-lucky-meter-permanent-naming/`

**Prerequisites**: `spec.md` and `plan.md`.

**Organization**: Tasks are grouped by user story so content, tests, visual baselines and durable documentation are traceable.

## Phase 1 — Setup and audit

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the four Memory Bank files, `.docs/manifest.json`, `.freebuff/seo.md`, `.freebuff/testing.md` and both Playwright skill files; inspect the branch, worktree and active Spec Kit records.
- [x] T002 Audit active visitor-facing content for alternative names; locate "Luck Generator" and "Daily Resonance Ritual" in metadata, navigation, homepage, FAQ, About pages, closing note, reading component and route/widget layouts, and confirm `components/LuckyGenerator.tsx` is unreferenced.
- [x] T003 Create the Spec 343 artifacts under `specs/343-lucky-meter-permanent-naming/` and update `.specify/feature.json`.

## Phase 2 — User Story 1: one official public name (P1)

- [x] T004 [US1] Update `app/lucky-meter/page.js` metadata title, Open Graph title, Twitter title and all three descriptions; keep the canonical `/lucky-meter` URL. Update `app/lucky-meter/layout.js` and `app/widget/daily-meter/layout.js` titles.
- [x] T005 [US1] Update `app/layout.js` keyword and footer navigation label, `app/homepage/Hero.js` navigation label and welcome copy, and `app/homepage/HomePage.js` kicker, heading, description, CTA, status text and comments.
- [x] T006 [US1] Update `app/homepage/faq-content.js`, `components/AboutSection.tsx`, `app/about/page.js`, `app/lucky-meter-client/LuckyMeterClient.js`, `components/DailyResonance.tsx` headings/kicker, `components/CosmicBackground.tsx` aria-label and the `app/lib/lucky-meter/event-audio.js` comment.

## Phase 3 — User Story 2: regression coverage, preservation and verification (P2)

- [x] T007 [US2] Update affected unit tests (`first-screen-and-naming`, `homepage-content-refresh`, `homepage-heading-structure`, `homepage-seo-metadata-alt`, `homepage-hero-layout`, `homepage-desktop-welcome-visibility`, `mobile-accessibility`, `components/AboutSection`, `daily-resonance-daily-experience`, `lucky-meter-cinematic-lifecycle`, `button-experience`) and Playwright selectors (`homepage`, `homepage-content-refresh`, `sitewide-gold-cta`, `lucky-meter-arrival-entry`, `lucky-meter-complete-entry`, `crystal-ball`, `button-experience`).
- [x] T008 [US2] Add `__tests__/lucky-meter-naming.test.js` covering metadata, navigation, homepage, FAQ, About surfaces, closing note, reading surfaces, absence of old public names and preserved technical identifiers; add the rendered naming regression in `tests/visual/homepage-content-refresh.spec.ts`.
- [x] T009 [US2] Run Prettier on changed supported files, focused Vitest suites and `pnpm exec tsc --noEmit`. Done: Prettier passes on the new test, Spec 343 records, `.specify/feature.json` and clean-baseline changed files; drift-baseline files were not reformatted. Focused Vitest: 14 files / 153 tests passed. `pnpm exec tsc --noEmit` passed.
- [x] T010 [US2] Run focused Playwright checks, refresh only the three affected homepage viewport baselines and rerun the affected browser specs. Done: refreshed `tests/visual/__screenshots__/{desktop,mobile-390,mobile-412}/homepage-viewport.png` and visually reviewed them; production Playwright passed for homepage/content-refresh/baseline/first-screen (21 passed, 6 expected skips), arrival-entry (3 desktop), complete-entry (2 desktop, 1 mobile-390), mobile H1 and axe checks, and updated crystal-ball/button-experience/gold-CTA selectors.
- [x] T011 [US2] Run a fresh production build, measure combined output below 495 MiB and confirm built output contains the new naming. Done: `pnpm run build` passed; `.next` + `public` = 470,623,424 bytes (448.82 MiB including `.next/cache`, 103,118,056 bytes / 98.34 MiB excluding cache), strictly below 495 MiB; built HTML contains the new title/description/keywords, `LUCKY METER`, `YOUR DAILY READING`, `Check the Lucky Meter` and no old public names.
- [x] T012 [US2] Update the Memory Bank (`projectBrief.md`, `techContext.md`, `activeContext.md`, `progress.md`) and run `SPEC_KIT_BASE_REF=77004ed ./freebuff-verify.sh --pre-submit`, the applicability classifier and the complete diff review. Done: Memory Bank updated; pre-submit passed (whitespace, Spec 343 gate, 454 Python QA checker tests); classifier and diff review completed before PR creation.
- [ ] T013 [US2] Commit the scoped change, push the branch, open one regular non-draft unmerged PR with all declarations and evidence, inspect the consolidated PR Verification Report and hand off to the owner.

## Dependencies

- T001–T003 precede implementation.
- T004–T006 implement the naming correction; T007–T008 add and update regressions.
- T009–T013 follow implementation and verification before PR handoff.
