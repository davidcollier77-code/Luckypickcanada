# Implementation Plan: Lucky Meter permanent public naming

**Branch**: `freebuff/5fffe8671045d5a26a95f6a3` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/343-lucky-meter-permanent-naming/spec.md`

## Summary

Replace every remaining alternative public product name for the `/lucky-meter` experience with "Lucky Meter" (or "LUCKY METER" where the design is uppercase), update the affected unit and Playwright expectations, add a focused naming regression guard, refresh the intentionally changed homepage visual baselines and record the permanent naming decision in the Memory Bank. No route, logic, artwork, animation, audio, contract or technical identifier changes.

## Technical Context

**Language/Version**: JavaScript/TypeScript for the existing Next.js 16.5.3 App Router / React 19.3.1 application; Node.js 26.15.1 and pnpm 10.30.3 in this workspace.

**Primary Dependencies**: None added or changed.

**Storage**: No storage, database, API or analytics change.

**Testing**: Vitest source/component guards in `__tests__/lucky-meter-naming.test.js` and updated existing unit guards; updated Playwright selectors and a rendered naming regression in `tests/visual/homepage-content-refresh.spec.ts`.

**Target Platform**: Next.js App Router deployed to Cloudflare Workers through the existing OpenNext adapter; Chromium desktop and mobile Playwright projects.

**Project Type**: Web application.

**Performance Goals**: No new dependency, network request, asset, renderer or animation work.

**Constraints**: Preserve routes, canonical URL, links, daily readings, calculation logic, artwork, layouts, styling, animations, audio, component contracts, storage keys, API contracts, analytics identifiers, technical data structures and historical Spec Kit records. Keep the production build strictly below 495 MiB.

**Scale/Scope**: Visitor-facing content in `app/` and `components/` plus `components/CosmicBackground.tsx`; affected tests; `tests/visual/__screenshots__/` homepage baselines; Spec 343 records; Memory Bank.

## Constitution Check

- `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the four Memory Bank files, `.docs/manifest.json`, `.freebuff/seo.md`, `.freebuff/testing.md` and both Playwright skill files were read before implementation.
- No protected file, governance file, dependency, workflow, secret, payment, database, authentication or deployment configuration is changed. `.specify/feature.json` is task state.
- The required Spec Kit sequence specify → plan → tasks → implement is recorded under `specs/343-lucky-meter-permanent-naming/`. No research, data-model or contract artifacts are needed.
- The entertainment-only product boundary and existing platform configuration are preserved.

## Design Decisions

1. **One official name.** Visitor-facing content uses "Lucky Meter"; the homepage feature heading keeps its uppercase presentation as "LUCKY METER". The homepage kicker becomes the neutral "YOUR DAILY READING" and the CTA becomes "Check the Lucky Meter". The accessibility status becomes "Opening your Lucky Meter".
2. **Metadata.** `app/lucky-meter/page.js` sets the title, Open Graph title and Twitter title to "Lucky Meter | Lucky Pick Canada" and all descriptions mention the Lucky Meter while keeping the canonical `/lucky-meter` URL. `app/lucky-meter/layout.js` and `app/widget/daily-meter/layout.js` use the same title. The root layout keyword "luck generator" becomes "lucky meter".
3. **Reading surfaces.** `components/DailyResonance.tsx` uses "Lucky Meter" for its screen-reader H1 in every state and for its accessible kicker (displayed uppercase by existing CSS). `components/CosmicBackground.tsx` uses "Lucky Meter interactive dashboard" for its aria-label.
4. **Unreferenced legacy component.** `components/LuckyGenerator.tsx` is not imported by any route; its visible legacy wording is not public-facing. Its file name, component name and internal identifiers stay unchanged. `lucky-number-generator` resource/graphics IDs, the separate "Daily Lucky Card generator" FAQ wording and technical generation functions stay unchanged.
5. **Regression coverage.** Add `__tests__/lucky-meter-naming.test.js` covering page/Open Graph/Twitter metadata, layout titles, keywords, navigation, footer, hero, homepage card/CTA/status text, FAQ, About surfaces, closing note, reading heading/kicker and absence of previous public product names in active visitor-facing sources. Update existing unit and Playwright expectations to the new naming and add a rendered homepage/`/lucky-meter` naming test in `tests/visual/homepage-content-refresh.spec.ts`.
6. **Visual baselines.** The homepage hero copy, navigation label and footer label are visible pixels in the committed `homepage-viewport.png` baselines for desktop, mobile-390 and mobile-412. Refresh only those three baselines with Playwright and declare them under `visual_baseline_updates`; all other baselines stay untouched.
7. **Durable documentation.** Record the permanent naming decision in `memory-bank/projectBrief.md`, `memory-bank/techContext.md`, `memory-bank/activeContext.md` and `memory-bank/progress.md`. Historical Spec Kit records stay unchanged.

## Project Structure

### Documentation

```text
specs/343-lucky-meter-permanent-naming/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source, tests, baselines and documentation

```text
app/lucky-meter/page.js                  # page, Open Graph and Twitter metadata
app/lucky-meter/layout.js                # route layout metadata title
app/widget/daily-meter/layout.js         # widget layout metadata title
app/layout.js                            # SEO keyword and footer navigation label
app/homepage/Hero.js                     # primary navigation label and welcome copy
app/homepage/HomePage.js                 # homepage feature heading, kicker, description, CTA and status text
app/homepage/faq-content.js              # FAQ questions and answers
components/AboutSection.tsx              # About section link
app/about/page.js                        # About page references
app/lucky-meter-client/LuckyMeterClient.js # closing feature description
components/DailyResonance.tsx            # screen-reader headings and accessible kicker
components/CosmicBackground.tsx          # aria-label
app/lib/lucky-meter/event-audio.js       # explanatory comment
__tests__/lucky-meter-naming.test.js     # new focused naming regression guard
tests/visual/__screenshots__/*/homepage-viewport.png # intentionally refreshed homepage baselines
.specify/feature.json                    # active Spec Kit task pointer
memory-bank/*.md                         # durable naming decision and milestone records
```

**Structure Decision**: Edit existing files only, plus one focused unit test file and the Spec Kit 343 records. No production component, route, dependency or asset is added.

## Verification Plan

| Check                         | Command / method                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting                    | `pnpm exec prettier --write` / `--check` on new supported files; do not reformat unchanged-baseline files with pre-existing whole-file drift                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Focused unit regressions      | `pnpm exec vitest run __tests__/lucky-meter-naming.test.js __tests__/first-screen-and-naming.test.js __tests__/homepage-content-refresh.test.js __tests__/homepage-heading-structure.test.js __tests__/homepage-seo-metadata-alt.test.js __tests__/homepage-hero-layout.test.js __tests__/homepage-desktop-welcome-visibility.test.js __tests__/mobile-accessibility.test.js __tests__/components/AboutSection.test.tsx __tests__/daily-resonance-daily-experience.test.jsx __tests__/lucky-meter-cinematic-lifecycle.test.jsx __tests__/button-experience.test.js` |
| TypeScript                    | `pnpm exec tsc --noEmit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Browser checks                | `./scripts/playwright-cli.sh test tests/visual/homepage-content-refresh.spec.ts tests/visual/homepage.spec.ts tests/visual/mobile-accessibility.spec.ts` for the configured projects; update only the affected homepage baselines, then rerun                                                                                                                                                                                                                                                                                                                       |
| Repository pre-submit         | `SPEC_KIT_BASE_REF=77004ed ./freebuff-verify.sh --pre-submit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Production build and size     | Fresh `pnpm run build`; measure combined `.next` + `public` bytes against 495 MiB (519,045,120 bytes)                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| QA applicability/scope review | `.github/scripts/pr_applicability.py --classify-build --classify-visual` on the final change list and self-review against all six PR report categories                                                                                                                                                                                                                                                                                                                                                                                                              |
| Diff review                   | Review complete `git diff` and status; confirm no unrelated file changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Risks and Mitigations

- **Old name left in an unsearched location.** A focused source guard scans every active visitor-facing source and the rendered browser regression checks the homepage and `/lucky-meter` body text, title and social metadata.
- **Over-broad replacement.** "Daily Lucky Card generator", descriptive "daily resonance", `lucky-number-generator` IDs and `components/LuckyGenerator.tsx` are deliberately left unchanged and pinned by tests.
- **Visual regression.** Only the three homepage viewport baselines are refreshed; mobile and desktop runs confirm the pixel change comes from the intended wording.
- **Existing Prettier drift.** Only format new files and changed files whose baseline is clean; keep edits in existing files minimal and consistent with surrounding style.

## Complexity Tracking

No constitution violations or additional architecture are introduced.
