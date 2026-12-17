# Implementation Plan: Community Stories first-name starters and wider luck copy

**Branch**: `freebuff/fd3e98673d418a16c52f2336` | **Date**: 2026-12-17 | **Spec**: `specs/315-community-stories-luck-copy/spec.md`

**Input**: Feature specification from `specs/315-community-stories-luck-copy/spec.md`

**Status**: Implemented and locally verified (2026-12-17); verification results and limitations are recorded in `tasks.md`.

## Summary

Change the public story mapper so both `firstName` and `displayName` contain only that story's first name for every row, including all twenty fixed starter IDs. Starter provenance stays derived from the existing fixed ID set, creator-note handling and all share metadata stay unchanged, and no story content or map structure changes.

Replace the narrow explanatory paragraph in the Community Stories submission form with a natural paragraph that echoes the map introduction, welcomes nine broad kinds of lucky moments and says that winning money or receiving a prize is not required. Update the mapper unit coverage and Community Map Playwright coverage to assert the first-name-only display, unchanged creator note, starter/creator/visitor share descriptions, preserved imagined-example disclosure, broader form copy, form QA without Turnstile or submission, and intact three-story pagination. Keep existing visual baselines untouched.

## Technical Context

**Language/Version**: JavaScript / JSX on the existing Next.js App Router stack; repository runtime Node.js 26.x (workspace Node 24.22.1 used only for local checks as in recent specs)

**Primary Dependencies**: Existing React, Next.js, Vitest and Playwright only; no dependency or lockfile change

**Storage**: No database or schema change. Existing `lucky_stories` rows, including the twenty starter narratives and creator note ID 5, stay untouched

**Testing**: Existing Vitest mapper/source guards (`__tests__/lucky-stories-pagination.test.js`, `__tests__/homepage-content-refresh.test.js`) and Community Map Playwright specs (`tests/visual/map-marker-interaction.spec.ts`, `tests/visual/lucky-stories-pagination.spec.ts`)

**Target Platform**: Cloudflare Workers / OpenNext via the existing configuration; unchanged

**Project Type**: Single Next.js web application

**Performance Goals**: No runtime or bundle-size change of substance; no new client code path

**Constraints**: Preserve map artwork, layout, markers, cards, navigation, filters, reactions, pagination page size 3, recent activity, share controls/payloads/URLs, form fields/options/validation/limits/Turnstile/anti-spam/submission behaviour, historical Spec 286 artifacts and all visual baselines. Build must stay strictly below 495 MiB.

**Scale/Scope**: One mapper expression in `app/lucky-stories.js`, one explanatory paragraph in `app/lucky-map-of-canada/lucky-map-of-canada.js`, related unit/Playwright assertions, new Spec 315 artifacts, `.specify/feature.json` pointer and Memory Bank updates.

## Constitution Check

- **Single source of truth**: `AGENTS.md` governs the task; `app/lucky-stories.js` remains the single owner of provenance and public story mapping, and the existing map component remains the single owner of the form copy.
- **Verify before acting**: Current mapper, map component, form/Turnstile field, API route, mapper/source tests, Community Map Playwright specs, active branches/open PRs, Spec 286 artifacts and relevant workflows were inspected before editing.
- **Implementation sequence**: Specify → plan → tasks → implement → test → review diff → report.
- **Protect core systems**: No payment, authentication, database content/schema, deployment, secret, dependency, workflow or governance change; no protected-file change.
- **Resource conservation**: No new dependency, asset, baseline, screenshot set, database work or paid service. Only the small required source/test/artifact files change.

## Project Structure

### Documentation (this feature)

```text
specs/315-community-stories-luck-copy/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/
    └── requirements.md
```

`specs/286-community-story-presentation/` remains read-only historical context and is not modified.

### Source Code (repository root)

```text
app/lucky-stories.js                                      # map both public name fields to firstName
app/lucky-map-of-canada/lucky-map-of-canada.js           # replace only the form explanatory paragraph
__tests__/lucky-stories-pagination.test.js               # mapper coverage for all 20 starter IDs, creator note, visitors, provenance and metadata
__tests__/homepage-content-refresh.test.js               # source guards for form copy and preserved form/Turnstile/map contracts
tests/visual/map-marker-interaction.spec.ts              # starter/creator/visitor first-name display and share payload coverage
tests/visual/lucky-stories-pagination.spec.ts            # visitor first-name display, broader form copy, form QA and pagination guard
.specify/feature.json                                    # point to Spec 315
memory-bank/activeContext.md                             # current task state after verification
memory-bank/progress.md                                  # verified milestone after checks
memory-bank/techContext.md                               # concise durable mapper/copy fact
```

**Structure Decision**: Existing single Next.js application. No new runtime modules, routes or components are introduced. Tests extend existing focused mapper/source files and the two Community Map Playwright specs already selected for map changes; the impact map and shard plan already cover these specs and need no change.

## Design and Risk Controls

- In `toLuckyStory`, compute `const firstName = safeDisplayName.split(' ')[0];` once and set both `firstName` and `displayName` to it for every row. Keep `STARTER_STORY_IDS.has(storyId)` as the only starter provenance check and leave `isCreatorNote`, `story`, `preview`, `province`, timestamps and reaction counts untouched.
- Do not modify `shareStory`, the map introduction, card rendering or any database/content files. This preserves starter/creator/visitor share titles, descriptions and canonical story URLs.
- Replace only the existing form explanatory `<p>` in `app/lucky-map-of-canada/lucky-map-of-canada.js`. Keep the paragraph plain text without new elements, classes or styles, so layout and visual baselines stay unchanged.
- Keep the form's existing fields, province option source, validation attributes, character limits, hidden `website` honeypot, `TurnstileField` and submit handler unchanged.
- Update test fixtures to represent first-name-only public payloads consistently; use fixed starter ID 1, creator note ID 5 and a later visitor ID (22) in the marker/share coverage. Keep the pagination fixture at seven Ontario stories with three-story pages and offsets 0/3/6.
- Form QA stays read-only: it opens the dialog, checks copy and attributes, exercises native validity and types into fields without submitting or requiring a Turnstile token.
- Run Prettier only on changed supported files, check for unrelated reformatting, and preserve any baseline whose formatting would create out-of-scope churn. Do not update any screenshot baseline.

## Complexity Tracking

No Constitution Check violations. The change needs no new abstraction, dependency or data model.
