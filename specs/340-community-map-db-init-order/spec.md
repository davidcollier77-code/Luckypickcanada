# Feature Specification: Wait for shared database initialization before Community Map reads

**Feature Branch**: `chatgpt/340-community-map-db-init-order`

**Created**: 2026-12-25

**Status**: Implemented; PR verification pending

**Input**: Owner-directed, narrowly scoped reliability repair for Cloudflare cancellation alert #2249 / #2230 on `GET /map`.

## Investigation Summary

The current `getSql()` implementation creates the shared Neon client and starts `initializeDatabase()` in the background. It returns the client before that initializer has finished creating the map-related tables. The map path then separately calls `ensureLuckyStoriesTable()`, which creates only the stories table and does not await the shared initializer. The map summary and feed reads can therefore begin while the shared initializer may still be creating the reactions table used by map queries.

This is a confirmed source-level initialization-order race. The available Cloudflare issue evidence does **not** prove that this exact race caused each historical cancellation. The repair addresses this confirmed race without enabling or capturing another Workers Trace, as requested by the owner.

## User Scenarios & Testing

### User Story 1 — Map reads wait for shared database setup (Priority: P1)

A visitor opens the Community Map. The server waits for the existing shared database initialization promise to settle before starting any summary or feed query. The map continues to use the existing summary/cache path, live province feed and safe error fallback.

**Why this priority**: Concurrent table initialization and map reads can overlap on a first request or after the initializer resets its shared promise. Waiting for the shared promise is the smallest correction to the confirmed ordering defect.

**Independent Test**: Hold the existing initializer on a deferred promise in the current `getLuckyStoryMap()` unit-test harness. Verify no Neon query or tagged-template database call begins while initialization is pending; release it and verify the existing map payload loads.

**Acceptance Scenarios**:

1. **Given** shared database initialization is pending, **When** `getLuckyStoryMap()` is called, **Then** it starts no summary, activity, linked-story or province-feed reads until initialization settles.
2. **Given** the shared initializer resolves, **When** the map loader resumes, **Then** the existing summary and live province-feed queries run and the map payload retains its current shape and values.
3. **Given** the shared initializer or a subsequent map query fails, **When** the map loader handles the failure, **Then** the existing `getLuckyStoryMap()` catch path continues to return `emptyLuckyStoryMap()`.
4. **Given** the map's live province-page request is pending, **Then** the existing eight-second Neon fetch abort and fallback behavior remain unchanged.

## Edge Cases

- The initializer has already completed: the existing resolved promise is awaited without repeating table creation.
- The initializer is currently running: the map joins and waits for that same promise instead of issuing a second stories-table creation call.
- The initializer fails and resets its shared promise: map reads do not begin until that initialization attempt settles; existing query and map error handling remain authoritative.
- The database is not configured: `getLuckyStoryMap()` continues to return the existing empty map payload before attempting initialization.
- A later request retries initialization after a prior failed attempt: no new initialization mechanism or cache is introduced.

## Requirements

### Functional Requirements

- **FR-001**: `getLuckyStoryMap()` MUST await the existing `initializeDatabase()` function before starting any map summary, activity, linked-story or province-page database read.
- **FR-002**: The map loader MUST use the shared initializer rather than issuing its separate `ensureLuckyStoriesTable()` call.
- **FR-003**: The implementation MUST reuse the current module-level initialization promise and existing table creation definitions in `app/lib/db-init.js`; it MUST NOT add a second initialization mechanism.
- **FR-004**: The map response shape, summary/cache behavior, province filtering, SQL text/parameters, pagination, story mapping, fallback payload and eight-second province-page query timeout MUST remain unchanged.
- **FR-005**: No database schema or records, KV data/policy, secrets, payment/auth/security configuration, Cloudflare deployment configuration, dependency, visual asset, style, map UI or unrelated integration MAY change.
- **FR-006**: A focused unit regression MUST verify that the map performs no database reads while shared initialization is pending and resumes after initialization resolves.
- **FR-007**: The issue's historical cancellation cause MUST remain explicitly unproven unless existing evidence establishes it. This task MUST NOT enable or capture Workers Traces.

## Key Entities

- **Shared database initialization**: Existing module-level promise in `app/lib/db-init.js` that creates the application's existing tables.
- **Map payload**: Existing summary, counts, recent activity, linked story and live province-page data returned by `getLuckyStoryMap()`.

## Success Criteria

- **SC-001**: The focused regression demonstrates zero summary, activity, linked-story, feed or tagged-template database calls while the shared initializer remains pending.
- **SC-002**: After initialization resolves, existing map queries execute and the loader returns its existing configured payload.
- **SC-003**: Existing tests continue to cover pagination, cache behavior, summary filtering, safe fallback and the eight-second live-page abort.
- **SC-004**: CI verifies the focused and full Vitest suites, TypeScript, Spec Kit artifact gate, required production build under 495 MiB, and applicable Playwright checks on the PR head.
- **SC-005**: No database contents/schema, KV state, Worker deployment setting, UI, artwork, styles, dependencies or unrelated integrations are changed.

## Assumptions

- `getSql()` starts the initializer synchronously far enough to register the shared promise before returning the Neon client; this is the current implementation in `app/lib/db-init.js`.
- Awaiting `initializeDatabase()` from the map loader joins that existing promise and does not create another initialization path.
- The historical Cloudflare cancellation evidence does not identify the specific statement that was cancelled; this fix addresses the confirmed initialization race rather than claiming a proven one-to-one root cause.
