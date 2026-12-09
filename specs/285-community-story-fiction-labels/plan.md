# Implementation Plan: Community Story Fiction Labels

**Branch**: fix/fictional-community-story-labels | **Date**: 2026-12-09 | **Spec**: spec.md

## Summary

The live story rows mark the 20 fictional character names with the suffix (fictional character), and each fictional narrative begins with Fictional vignette:. The public story mapper exposes separate fictional-seed and creator-note provenance flags. The map renders truthful three-way labels, and share titles/descriptions use the same classification so fictional vignettes are never described as visitor submissions.

## Technical Context

**Language/Version**: JavaScript, React, Next.js App Router  
**Primary Dependencies**: Existing Next.js and React stack; no new dependencies  
**Storage**: Existing Neon public.lucky_stories rows; no schema changes  
**Testing**: Existing Vitest story-pagination unit tests and Playwright map coverage  
**Target Platform**: Cloudflare Pages/Workers through existing OpenNext deployment  
**Constraints**: No changes to map layout, artwork, story count, IDs, dates, locations, schema, submission/reaction flows, share actions or story URLs. Share metadata text must accurately reflect provenance.

## Constitution Check

- Single source of truth: current AGENTS.md and live source inspected.
- Verify before acting: the live story collection was inspected and the 20 fictional rows were updated separately from the creator's note.
- Protected database changes: explicitly requested by the owner; no schema changes.
- Scope: only story data and the map story presentation/mapping/tests.

## Project Structure

- app/lucky-stories.js: maps fictional seed and creator-note provenance into the public story data.
- app/lucky-map-of-canada/lucky-map-of-canada.js: truthful labels, explanatory copy and provenance-aware share metadata.
- __tests__/lucky-stories-pagination.test.js: mapper regression coverage for all three provenance types.
- __tests__/homepage-content-refresh.test.js and tests/visual/homepage-content-refresh.spec.ts: keep the map-introduction source and browser assertions aligned with the approved copy.
- tests/visual/map-marker-interaction.spec.ts: verify recent-activity labels and the three share-payload variants.
- specs/285-community-story-fiction-labels/: task artifacts.

## Risks and Mitigations

- Keep the existing first-name display field unchanged and expose separate server-mapped booleans for the fictional seed IDs and retained creator-note seed ID.
- The client consumes provenance flags only; it does not infer provenance from a display name or repeat database-ID comparisons.
- Share actions and URLs remain available, but the outgoing title and description must accurately identify fictional vignettes, the creator's note and genuine visitor submissions.
