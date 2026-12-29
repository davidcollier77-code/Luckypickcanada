# Implementation Plan: Desktop homepage welcome visibility

**Branch**: `freebuff/4cbc62ea09670e661a09cce9` | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/341-desktop-hero-welcome-visibility/spec.md`

## Summary

Add one desktop-only CSS media query at the end of `themes/default/hero.css` (`@media (min-width: 1024px)`) that arranges the existing hero elements inside `.hero-artwork-column` as a two-column CSS grid. The emblem artwork window spans the left column at its existing width-derived proportions; the upper maple-leaf divider, the existing `.hero-welcome` panel, the lower maple-leaf divider and the existing Explore artwork window stack in the right column in their current DOM order. All base rules, mobile/tablet `max-width` media queries, artwork sources, golden shimmer frames, wording, navigation, Explore behaviour and Hero markup stay unchanged. No edit to `app/homepage/Hero.js` is needed because the existing element order supports the grid placement.

At 1440 × 900 the layout keeps the emblem at its original 696 px width and places the complete welcome panel beside it (measured in prototype: panel y = 276.3–484.4 px, emblem y = 70–810.9 px). At 1366 × 768 the emblem measures 646 px wide (y = 70–757.6 px) and the welcome panel sits at y = 249.7–457.8 px. Both viewports keep scroll position 0 and show the complete heading, tagline and explanatory paragraph. Below 1024 px no new rule applies, so mobile and tablet presentation stays unchanged.

## Technical Context

**Language/Version**: CSS for the existing Next.js 16.5.3 App Router / React 19.3.1 application; Node.js 26.15.1 and pnpm 10.30.3 in this workspace.

**Primary Dependencies**: None added or changed. Existing Tailwind CSS, hero artwork `<picture>` sources, preload and gold shimmer CSS are reused.

**Storage**: N/A.

**Testing**: Vitest source guard for the desktop-only layout rules in a new `__tests__/homepage-desktop-welcome-visibility.test.js`; focused Playwright regression in `tests/visual/homepage.spec.ts` measuring the welcome panel and its text at 1366 × 768 and 1440 × 900; existing unit and Playwright suites unchanged and unweakened.

**Target Platform**: Next.js App Router deployed to Cloudflare Workers through the existing OpenNext adapter; browsers rendering the existing CSS Grid layout.

**Project Type**: Web application.

**Performance Goals**: No runtime JavaScript, asset, request, font or dependency change. CSS change is one small media query. No layout shift or animation change; the gold shimmer frames stay in the existing artwork windows.

**Constraints**: Desktop-only adjustment contained in one `min-width: 1024px` media query; mobile and tablet breakpoints and styles must stay unchanged; welcome typography must not shrink; artwork, proportions, image sources, gold effects, wording, navigation, Explore control and all non-hero homepage sections must stay intact; production build must remain strictly below 495 MiB.

**Scale/Scope**: `themes/default/hero.css`, two focused test files, one refreshed desktop visual baseline (`tests/visual/__screenshots__/desktop/homepage-viewport.png`), Spec 341 artifacts, `.specify/feature.json` and Memory Bank records. `app/homepage/Hero.js` is inspected and deliberately unchanged.

## Constitution Check

- Current `AGENTS.md`, `PR_SUBMISSION.md`, `.specify/memory/constitution.md`, the QA applicability classifiers and the six-category verification contract were reviewed before implementation.
- No protected file, governance file, dependency, workflow, secret, payment, database or deployment configuration is changed. `.specify/feature.json` is task state, not governance.
- Required sequence is specify → plan → tasks → implement, recorded under `specs/341-desktop-hero-welcome-visibility/`. No optional research, data-model or contract artifacts are needed: the task is a single CSS layout correction verified in the existing browser harness.
- The change is presentation-only CSS plus tests. No new renderer, timeline, preloader, graphics system, asset or audio work is involved.
- The desktop screenshot baseline change is intentional and limited to the affected feature and desktop viewport; the owner must approve it with `/approve-visual-baselines` on the pull request.

## Design Decisions

1. **Desktop-only CSS grid instead of shrinking the artwork or writing.** At desktop widths the current vertical stack places a 740.9 px-tall emblem window above the welcome panel. Shrinking the column enough to fit vertically would reduce the artwork to roughly 376 px wide and force the panel wider than the dividers, or would narrow the panel until the writing wraps heavily and still overflows. Instead, a single `@media (min-width: 1024px)` block arranges the existing elements side by side:
   - `.hero-artwork-column` becomes a grid with `width: min(100%, 88.5rem)`, columns `minmax(0, 1fr) minmax(0, 40.5rem)`, rows `1fr auto auto auto auto 1fr`, centered items and `column-gap: clamp(1rem, 2.5vw, 2rem)`.
   - `.hero-art-slice--emblem` spans the left column across all rows (`grid-column: 1; grid-row: 1 / -1`), keeping its existing aspect ratio, image and shimmer frame.
   - `.hero-art-divider--top`, `.hero-welcome`, `.hero-art-divider--bottom` and `.hero-art-slice--explore` share the right column (`grid-column: 2; width: 100%`) in rows 2–5, retaining their existing DOM order, margins and base styles.
2. **Keep the welcome panel readable and at its existing size.** In the right 40.5 rem (648 px) column the panel keeps its existing padding, border, gold-edged gradient, colours and typography (title 15.2 px, tagline 24.8 px, paragraph 16 px). Its width grows only from 640.3 px to 648 px, so the paragraph wraps in three lines instead of four; no font size is reduced and the writing is never hidden, clipped or overlapped.
3. **Preserve the artwork scale and proportions.** At 1440 px the emblem keeps its original 696 px width because the 88.5 rem column fits the 40.5 rem welcome column, the gap and the original artwork width inside the 1440 px viewport; at 1366 px it takes the remaining 646 px and keeps the 1024:1090 aspect ratio. Both dividers and the Explore window keep their 1024:84 and 1024:200 aspect ratios, row offsets and shimmer frames.
4. **Leave mobile, tablet and Hero.js unchanged.** The new rules live only inside `min-width: 1024px`; existing base rules and the `max-width: 680px`, `620px` and `380px` blocks are untouched. `app/homepage/Hero.js` markup, wording, navigation, preload and Explore component stay unchanged, so DOM order, accessible names and behaviour remain identical.
5. **Focused regression coverage.** Add `__tests__/homepage-desktop-welcome-visibility.test.js` to guard that the desktop override is a single `min-width: 1024px` block, places the emblem and welcome column by grid, does not hide or shrink writing or alter mobile blocks, and keeps the required artwork/typography rules. Add one Playwright test in `tests/visual/homepage.spec.ts` (desktop project only) that loads `/`, leaves scroll position at 0, and at 1366 × 768 and 1440 × 900 verifies the full panel and its three text elements are visible inside the viewport and panel, unclipped, unoverlapped, readable, unshrunk, not overlapping the artwork, with no horizontal overflow. Refresh only the desktop visual baseline; mobile baselines stay untouched and must still pass.

## Project Structure

### Documentation

```text
specs/341-desktop-hero-welcome-visibility/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source and tests

```text
themes/default/hero.css                                      # desktop-only hero grid media query
__tests__/homepage-desktop-welcome-visibility.test.js        # focused source guard
tests/visual/homepage.spec.ts                                # focused desktop welcome-visibility test
tests/visual/__screenshots__/desktop/homepage-viewport.png   # refreshed desktop baseline only
.specify/feature.json                                        # active Spec Kit task pointer
memory-bank/activeContext.md                                 # current task handoff snapshot
memory-bank/progress.md                                      # durable milestone entry
memory-bank/techContext.md                                   # verified desktop hero layout fact (if durable)
```

**Structure Decision**: Keep the production change inside the existing hero stylesheet and existing test files. No new application module, component, dependency, asset or stylesheet is introduced; `app/homepage/Hero.js` stays unchanged.

## Verification Plan

| Check | Command / method |
| --- | --- |
| Browser baseline measurement | Pre-change Playwright measurement at 1366 × 768, 1440 × 900, 1024 × 900, 820 × 900, 390 × 844 and 412 × 915 recorded before editing |
| Formatting | `pnpm exec prettier --write` / `--check` on the new unit test and `.specify/feature.json`; whole-file Prettier checks on `themes/default/hero.css` and `tests/visual/homepage.spec.ts` already fail on untouched baseline, so do not reformat unrelated lines and keep new lines in surrounding style |
| Focused unit regression | `pnpm exec vitest run __tests__/homepage-desktop-welcome-visibility.test.js __tests__/homepage-hero-layout.test.js __tests__/first-screen-and-naming.test.js __tests__/homepage-heading-structure.test.js __tests__/homepage-content-refresh.test.js __tests__/homepage-hero-preload.test.js __tests__/homepage-nav-gold-shimmer.test.js` |
| TypeScript | `pnpm exec tsc --noEmit` |
| Desktop Playwright | `pnpm exec playwright test tests/visual/homepage.spec.ts --project=desktop` (including new 1366 × 768 and 1440 × 900 test and refreshed desktop baseline) |
| Mobile Playwright | `pnpm exec playwright test tests/visual/homepage.spec.ts --project=mobile-390 --project=mobile-412` and mobile baseline comparison; confirm layout measurements unchanged before/after |
| Wider mobile/tablet matrix | Existing first-screen width matrix at 320–1440 px and focused 820 × 900 measurement before/after |
| Repository pre-submit | `SPEC_KIT_BASE_REF=<base-sha> ./freebuff-verify.sh --pre-submit` |
| Production build and size | Clean `pnpm run build`, measure combined `.next` + `public` bytes (reporting both with and without `.next/cache` if present) and confirm strictly below 495 MiB (519,045,120 bytes) |
| QA applicability/scope review | Run `.github/scripts/pr_applicability.py --classify-build --classify-visual` on the final change list and self-review against all six PR report categories |
| Screenshot evidence | Temporary captures only under `/tmp`, never committed; only the desktop baseline is committed |

## Risks and Mitigations

- **Desktop baseline change fails automated Visual QA until approved.** The desktop `homepage-viewport.png` baseline intentionally changes. Refresh only that file, declare it in `visual_baseline_updates`, and tell the owner the required `/approve-visual-baselines <digest>` command from the PR report.
- **Mobile regression risk from CSS cascade.** Contain every new rule in one `min-width: 1024px` media query placed after existing mobile styles (which use `max-width`, so they cannot overlap). Verify mobile screenshot baselines match without modification and mobile measurements match pre-change values.
- **Grid row expansion with a spanning emblem.** Use explicit rows with `1fr` spacers on top and bottom and auto rows for the right-column elements; verify measured positions at 1024, 1180, 1280, 1366 and 1440 widths and no horizontal overflow.
- **Text/font width variance.** The 648 px right column gives the heading/tagline/paragraph existing max-widths; keep the writing's font sizes and add threshold assertions in the browser test. If any environment cannot fit the full text, the test fails visibly rather than hiding content.
- **Prettier baseline failures.** `themes/default/hero.css` and `tests/visual/homepage.spec.ts` fail whole-file Prettier on untouched `main`; do not reformat unrelated code. Format the new unit test and feature pointer; record the baseline formatting limitation in the PR.

## Complexity Tracking

No constitution violations or additional architecture are introduced. One desktop media query and two focused regressions cover the complete scope.
