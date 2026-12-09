# Implementation Plan: Community Map Starter Story Presentation

**Branch**: fix/community-story-presentation | **Date**: 2026-12-09 | **Spec**: spec.md

**Input**: Feature specification from specs/286-community-story-presentation/spec.md

## Summary

Replace the 20 starter records' synthetic-looking labels and third-person vignettes with ordinary invented Canadian full names and distinct first-person accounts. Show starter full names in the map UI, retain first-name-only display for future visitor submissions, explain the starter context once in the map introduction, and keep share metadata accurate.

## Technical Context

**Language/Version**: JavaScript, React, Next.js App Router; repository runtime Node.js 26.x  
**Primary Dependencies**: Existing Next.js / React stack; no dependency changes  
**Storage**: Existing Neon PostgreSQL table public.lucky_stories; no schema changes  
**Testing**: Existing Vitest mapper/copy guards and Playwright Community Map / pagination specs  
**Target Platform**: Cloudflare Workers/OpenNext  
**Project Type**: Web application  
**Performance Goals**: No runtime or rendering performance change intended  
**Constraints**: Keep output below the 495 MiB build ceiling; preserve creator record 5, row count, IDs, location strings, timestamps and approval states; no map redesign, artwork, dependency or submission-flow changes  
**Scale/Scope**: Twenty existing starter records and the existing Community Map story presentation

## Constitution Check

- **Single source of truth**: AGENTS.md remains authoritative. The task uses one new Spec Kit feature directory and the current map/story modules.
- **Verify before acting**: The live story table, mapper, map presentation, story UI tests, visual impact map and QA workflows were inspected before the update.
- **Protect core systems**: The owner explicitly requested this story-content update. No database schema, authentication, payment, secrets or deployment configuration changes are included.
- **Scope**: Only starter story fields, story-name presentation/share text, tests, Spec Kit artifacts and Memory Bank task state change.
- **Resource conservation**: No new dependencies, paid services, image assets or baseline updates.

## Research

No additional external research is needed. Names are invented examples; no real person's identity or address was searched or used. Existing map records and code are the source of truth for locations, dates, IDs and behaviour.

## Project Structure

- app/lucky-stories.js: identify the fixed starter IDs, expose full names for those IDs, and keep visitor display names first-name-only.
- app/lucky-map-of-canada/lucky-map-of-canada.js: one starter explanation in the introduction; natural names and neutral attribution in cards/recent activity; starter-aware share metadata.
- __tests__/lucky-stories-pagination.test.js: mapper coverage for starter full names, creator note and future visitor privacy.
- __tests__/homepage-content-refresh.test.js and tests/visual/homepage-content-refresh.spec.ts: align the map introduction guards.
- tests/visual/lucky-stories-pagination.spec.ts: verify natural starter names and pagination.
- tests/visual/map-marker-interaction.spec.ts: verify labels are absent, story names render, and starter/creator/visitor share payloads remain correct.
- memory-bank/activeContext.md and memory-bank/progress.md: record current task state and the verified milestone.
- specs/286-community-story-presentation/: specification, plan, tasks and requirements checklist.

## Design and Risk Controls

- Resolve starter provenance from the fixed existing IDs only. Never infer it from a display name or story text.
- Keep firstName unchanged and expose displayName as the full stored name only for starter IDs; future visitor display names remain first-name-only.
- Do not add a surname to or modify creator record 5.
- Keep the map's artwork, layout, controls, province selection, pagination, reaction flow, submission flow and canonical story URLs unchanged.
- Share metadata for starter entries says "starter story"; it does not claim that a real visitor submitted the story.
- Remove individual fiction/visitor status labels from cards and recent activity. The one map-introduction explanation provides the context.
