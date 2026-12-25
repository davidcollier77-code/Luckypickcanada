# Implementation Plan: Wait for shared database initialization before Community Map reads

**Branch**: `chatgpt/340-community-map-db-init-order` | **Date**: 2026-12-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/340-community-map-db-init-order/spec.md`

## Summary

Replace the map loader's separate `ensureLuckyStoriesTable(database)` call with an await of the existing `initializeDatabase()` function. It joins the module-level `initPromise` that `getSql()` starts when creating the Neon client. Map summary and feed reads therefore wait until the shared table-initialization sequence settles, removing the redundant map-local table-creation call.

No trace, retry, new timeout, schema change, cache change, API change or UI change is included. The existing eight-second abort around the live province-page query remains unchanged.

## Technical Context

**Language/Version**: Existing JavaScript in the Next.js App Router application; project runtime is Node.js 26.x.

**Primary Dependencies**: Existing Neon serverless client, `app/lib/db-init.js` shared initializer, existing Vitest test harness.

**Storage**: No direct database connector or data mutation is used by this task. Runtime startup continues to use the existing `CREATE TABLE IF NOT EXISTS` initializer; this task changes only when the map awaits it.

**Testing**: `__tests__/lucky-stories-pagination.test.js`; full Vitest and TypeScript through PR Application Verification.

**Target Platform**: Cloudflare Workers using the existing OpenNext runtime.

**Project Type**: Existing single Next.js application.

**Performance Goals**: Add no queries, retries or second initializer. Wait only for the shared initialization promise already started by `getSql()`.

**Constraints**: Preserve the eight-second province-page Neon fetch abort, SQL and bound parameters, map payload, live paging, cache policy, safe fallback, visual identity and platform configuration. Production build must remain strictly below 495 MiB.

**Scale/Scope**: One map-loader await change, one focused unit regression, the Spec Kit pointer/artifacts and the current Active Context snapshot.

## Evidence and Root-Cause Assessment

1. Current `app/lib/db-init.js` stores a shared module-level `initPromise`. On first client creation, `getSql()` starts `initializeDatabase()` in the background and returns the client without awaiting the initializer.
2. Current `getLuckyStoryMap()` then calls `ensureLuckyStoriesTable(database)` directly. That is a separate tagged-template DDL request and does not wait for the shared promise that also creates `lucky_story_reactions`.
3. Map queries include a left join against `lucky_story_reactions`. Therefore, on first initialization or after a retry, summary/feed reads can overlap with the shared table-creation sequence.
4. The issue records three Cloudflare cancellations on `GET /map`, but the historical event evidence does not prove which exact operation was cancelled. The source-level race is confirmed; its relationship to each historical cancellation is not proven telemetry.
5. The repair reuses `initializeDatabase()` and its existing promise. It does not alter `app/lib/db-init.js`, table definitions, SQL queries, data, KV, the map page or the existing query timeout.

## Constitution Check

- **Single source of truth**: Live `AGENTS.md`, current source and current Spec Kit definitions govern.
- **Verify before acting**: Current issue state, main commit, PR #2233, relevant source and existing tests were inspected from GitHub.
- **Implementation sequence**: Specify → plan → tasks → implement → test → review → report → PR.
- **Protect core systems**: No database schema/records, credentials, authentication, payment, security, hosting or deployment configuration is changed.
- **Preservation**: The map UI, artwork, layout, styles, stories, cache semantics and live feed contract remain unchanged.
- **Resource conservation**: No dependency, external service, trace sampling or paid usage is added.

**Gate**: PASS for this bounded application-layer ordering correction.

## Project Structure

```text
app/lucky-stories.js
  await the existing shared database initializer before map reads

__tests__/lucky-stories-pagination.test.js
  deferred-initializer ordering regression

.specify/feature.json
  point at Spec 340

specs/340-community-map-db-init-order/
  spec.md
  plan.md
  tasks.md

memory-bank/activeContext.md
  current verified handoff snapshot
```

**Structure Decision**: Keep the correction in the existing map data function and its existing unit-test file. Do not change the initializer module, map route/component, cache module or database layer.

## Design and Risk Controls

- Replace only the map-specific table-creation call with `await initializeDatabase()`.
- Reuse the existing `initPromise`; do not add another promise, lock, retry, timeout or database abstraction.
- Leave `ensureLuckyStoriesTable()` intact for other call sites.
- Keep all map summary and feed SQL, parameters, ordering, page sizes, province logic and fallback unchanged.
- Keep the existing `queryWithTimeout()` and its eight-second abort untouched.
- The regression uses a deferred promise to prove map reads cannot begin before the shared initializer resolves.

## Verification Plan

- Focused regression: `__tests__/lucky-stories-pagination.test.js`.
- Full Vitest suite and TypeScript: PR Application Verification.
- Spec Kit artifact check: Spec Kit Gate and its regression tests.
- Production build, OpenNext/Wrangler validation and 495 MiB guard: applicable build workflow.
- Browser coverage: retain Visual QA because the map data source supplies rendered route content. No manual browser evidence or baseline changes are required.
- Local Node/pnpm-dependent project checks are not run unless the required Node 26 toolchain is available. Report any blocked local check precisely; PR CI remains required.

## Complexity Tracking

No new abstraction or dependency. The change removes one redundant map-specific DDL call and awaits the initializer already used by the application.
