# Implementation Plan: Homepage SEO metadata and image-alt review

**Branch**: `freebuff/2d2d794a09df8235df12b66a` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/339-homepage-seo-metadata-alt/spec.md`

## Summary

Replace only the shared `siteDescription` value in `app/layout.js` with the owner-approved 158-character wording, keeping it as the single source for the standard meta description, Open Graph description, Twitter description and WebSite JSON-LD. Preserve every other root metadata value and every feature route. Add one focused source-guard test file for the description and homepage image-alt semantics; keep all six verified decorative or redundant homepage images at explicit `alt=""` and record Bing's six-instance alt warning as a scanner heuristic. No artwork, layout, copy, feature, accessibility or browser-test change is needed.

## Technical Context

**Language/Version**: JavaScript/TypeScript, React 19, Next.js 16.5.1 App Router; Node.js 26.x and pnpm 10.30.3.

**Primary Dependencies**: None added or changed.

**Storage**: N/A.

**Testing**: Vitest source guards in a new `__tests__/homepage-seo-metadata-alt.test.js`; existing homepage, hero-layout, Milky Way, social-sharing, heading and axe-core accessibility tests stay unchanged.

**Target Platform**: Next.js App Router deployed to Cloudflare Workers through the existing OpenNext adapter.

**Project Type**: Web application.

**Performance Goals**: No runtime, asset, request or layout change. Root metadata description becomes shorter (358 to 158 characters), reducing HTML bytes slightly.

**Constraints**: Preserve the title, canonical URL, keywords, social image URLs and dimensions, social image alt, icons, viewport, feature-page metadata and homepage body copy. Do not alter artwork, layouts, hero crops, animation, audio, navigation, paid reveals, feature behaviour, analytics, payment logic, sitemap, `robots.txt` or unrelated routes. Production build must remain strictly below 495 MiB.

**Scale/Scope**: `app/layout.js`, one new test file, Spec 339 artifacts, `.specify/feature.json` and Memory Bank records.

## Constitution Check

- Current `AGENTS.md`, `PR_SUBMISSION.md`, the QA applicability classifiers and the six-category verification contract were reviewed before scoping.
- No protected file, governance file, dependency, workflow, secret, payment, database or deployment configuration is changed. `.specify/feature.json` is task state, not governance.
- Required sequence is specify → plan → tasks → implement, recorded under `specs/339-homepage-seo-metadata-alt/`.
- One feature directory; no optional artifacts are warranted because the task has no data model, external contract or unresolved research.
- No new graphics, asset, audio or preloader work is involved.

## Investigation Findings

The live homepage `https://luckypickcanada.ca/` was fetched on 2026-12-24 (112,811 bytes):

- All four description surfaces — `meta[name="description"]`, `meta[property="og:description"]`, `meta[name="twitter:description"]` and the WebSite JSON-LD — publish the same 358-character description from `siteDescription` in `app/layout.js`.
- The page contains 8 `<img>` elements: 6 explicit `alt=""`, 2 non-empty descriptions (hero emblem and Facebook group cover), and 0 missing `alt` attributes.
- The 6 empty alternatives were inspected in source and rendered HTML:

| # | Source | Element / image | Evidence that empty alt is correct |
| --- | --- | --- | --- |
| 1 | `app/components/SkyBackdrop.js` | `/assets/crystal-ball-bg-desktop.jpeg` (mobile/desktop picture) | Decorative Milky Way backdrop; its container has `aria-hidden="true"`. |
| 2 | `app/homepage/Hero.js` | upper divider crop of `/homepage-hero-lucky-pick-canada.webp` | Repeated crop of the flattened hero painting inside `<div ... aria-hidden="true">`. |
| 3 | `app/homepage/Hero.js` | lower divider crop of `/homepage-hero-lucky-pick-canada.webp` | Repeated crop inside `<div ... aria-hidden="true">`. |
| 4 | `app/homepage/Hero.js` | Explore crop of `/homepage-hero-lucky-pick-canada.webp` | Same painting again beside `ExploreLuckButton`, which has `aria-label="Explore your luck. Scroll down to the Play and Explore section."` and visible `sr-only` text; the lead emblem already describes the painting. |
| 5 | `app/homepage/HomeStaticSections.js` | `/community-stars-bg.webp` | Documented "Decorative card backdrop" behind the Community Stories content. |
| 6 | `app/homepage/HomePage.js` | `/1784889264858.png` (704 × 1524) | Inspected image: gold ring around a red maple leaf and green four-leaf clover on white. It is the repeated brand emblem, not a reveal card, number, colour or day. The adjacent Lucky Reveals heading, description, choice labels and prices already communicate the offering. |

- The two meaningful alternatives are the hero emblem (`Lucky Pick Canada emblem with a maple leaf and clover set against a starry sky.`) and the Facebook group cover (`Lucky Pick Canada Community Facebook group cover`). The homepage has no image without an `alt` attribute.
- `specs/333-homepage-page-analysis-findings/` concluded there were no verified missing alternatives and no new WCAG failure. The existing axe-core WCAG 2.2 A/AA, `homepage-hero-layout.test.js`, `milky-way-sky-delivery.test.js`, `feature-image-social-sharing.test.js` and `mobile-accessibility.test.js` contracts remain unchanged.

## Design Decisions

1. **Replace only the shared description value.** In `app/layout.js`, set `siteDescription` to `'Explore daily luck readings, collectible cards, a playful Crystal Ball and Canadian community stories. Entertainment only; no lottery or gambling affiliation.'` (158 characters). The existing four references stay as the single source of truth: `metadata.description`, `metadata.openGraph.description`, `metadata.twitter.description` and `websiteSchema.description`.
2. **Preserve all other metadata.** Title, canonical `/`, keywords array, metadataBase, social image `/luckypickcanada-home-1200x630.jpg` with 1200 × 630 dimensions and existing alt, Twitter card and image, icons and viewport stay byte-for-byte unchanged. Feature route metadata files are untouched.
3. **Keep all six empty alternatives.** No image markup changes. Explicit `alt=""` is the correct accessible treatment for decorative or redundant artwork; adding text would expose duplicate hero artwork or invent a description for a brand emblem already explained by adjacent content. The six-instance Bing alt warning is therefore documented as a scanner heuristic that treats compliant empty values as missing; no keyword-stuffed or duplicate alt is added.
4. **Add one focused regression guard.** New `__tests__/homepage-seo-metadata-alt.test.js` checks the exact description wording and 158-character length, one `siteDescription` constant referenced by all four metadata surfaces, preserved root metadata fields, and homepage image-alt semantics (meaningful hero emblem and Facebook cover alternatives; explicit empty alternatives and `aria-hidden` evidence for the six decorative/redundant images). Existing tests are not duplicated or weakened.
5. **Keep the change surface minimal.** Only `app/layout.js`, the new test, Spec 339 artifacts, `.specify/feature.json` and Memory Bank records change. No application component, stylesheet, asset, workflow or checker is edited.

## Project Structure

### Documentation

```text
specs/339-homepage-seo-metadata-alt/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source and tests

```text
app/layout.js                                # replace siteDescription value only
__tests__/homepage-seo-metadata-alt.test.js  # focused metadata and image-alt regression guard
.specify/feature.json                        # active Spec Kit task pointer
memory-bank/activeContext.md                 # current task handoff snapshot
memory-bank/progress.md                      # durable milestone entry
```

**Structure Decision**: Keep the production change in the existing root metadata module and add one test file under the repository's existing `__tests__/` convention. No new application module, dependency, asset or style sheet is introduced.

## Verification Plan

| Check | Command / method |
| --- | --- |
| Formatting | `pnpm exec prettier --write` / `--check` on the new test and `.specify/feature.json`; `app/layout.js` is not reformatted wholesale because its untouched baseline already fails Prettier check (163 changed lines at `HEAD`), matching the repository's scoped-formatting precedent; the changed description line follows surrounding style |
| Focused regression | `pnpm exec vitest run __tests__/homepage-seo-metadata-alt.test.js` plus related homepage/hero/Milky Way/social/heading tests |
| Full unit suite | `pnpm run test` |
| TypeScript | `pnpm exec tsc --noEmit` |
| Repository pre-submit | `SPEC_KIT_BASE_REF=b8c4ae21171bff2fe276a3480cd5231ff563786b ./freebuff-verify.sh --pre-submit` |
| Production build and size | `pnpm run build`, measure combined `.next` + `public` bytes (excluding `.next/cache`) and confirm strictly below 495 MiB |
| Built HTML metadata | Inspect the built homepage HTML for the exact description on all four surfaces and confirm title, canonical, keywords and social image fields are preserved |
| Applicability/QA review | Run `.github/scripts/pr_applicability.py` on the change set and self-review against all six report categories |

## Risks and Mitigations

- **Bing may still report the six empty alternatives.** The elements are correctly marked decorative/redundant; the PR records exact evidence and recheck guidance instead of manufacturing accessibility defects.
- **Cached live output after deployment.** Search and social crawlers may serve cached metadata until their next crawl; the PR lists the post-deploy recheck steps in Bing URL Inspection and the live HTML.
- **No visual regression expected.** Only the description string changes; the Playwright suite still runs for `app/layout.js` under the existing classifier with unchanged baselines.

## Complexity Tracking

No constitution violations or additional architecture are introduced. Additional research was not needed because the live HTML, source markup, inspected image asset, Spec 333 and existing tests answered every question.
