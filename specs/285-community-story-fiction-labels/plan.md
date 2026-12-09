# Implementation Plan: Community Story Fiction Labels

**Branch**: fix/fictional-community-story-labels | **Date**: 2026-12-09 | **Spec**: spec.md

## Summary

The live story rows now mark the 20 fictional character names with the suffix (fictional character), and each fictional narrative begins with Fictional vignette:. Preserve that data distinction in the public story mapper and render clear labels in the map's introduction, province cards, and recent activity. Keep the creator's existing note distinct.

## Technical Context

**Language/Version**: JavaScript, React, Next.js App Router  
**Primary Dependencies**: Existing Next.js and React stack; no new dependencies  
**Storage**: Existing Neon public.lucky_stories rows; no schema changes  
**Testing**: Existing Vitest story-pagination unit tests and Playwright map coverage  
**Target Platform**: Cloudflare Pages/Workers through existing OpenNext deployment  
**Constraints**: No changes to map layout, artwork, story count, IDs, dates, locations, or submission/reaction/share flows.

## Constitution Check

- Single source of truth: current AGENTS.md and live source inspected.
- Verify before acting: the live story collection was inspected and the 20 fictional rows were updated separately from the creator's note.
- Protected database changes: explicitly requested by the owner; no schema changes.
- Scope: only story data and the map story presentation/mapping/tests.

## Project Structure

- app/lucky-stories.js: map stored fictional marker into public story data.
- app/lucky-map-of-canada/lucky-map-of-canada.js: truthful labels and explanatory copy.
- __tests__/lucky-stories-pagination.test.js: mapper regression coverage.
- specs/285-community-story-fiction-labels/: task artifacts.

## Risks and Mitigations

- Name truncation could hide the fictional marker: keep the existing first-name field for display and add a separate boolean flag from the full stored display name.
- Future genuine submissions must not be mislabelled: only the explicit seed-ID allowlist marks fiction; the creator's existing record receives its own label.
