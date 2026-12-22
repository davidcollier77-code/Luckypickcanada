# Implementation Plan: Bound the Community Map province-page database request

**Branch**: `chatgpt/332-lucky-map-query-timeout` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/332-lucky-map-query-timeout/spec.md`

## Summary

Bound the live province-page Neon HTTP request used by `GET /map`. The source order is `getLuckyStoryMap()` → `loadStorySummary()` (including the all-time KV cache-aside path) → `fetchStoryPage()`. Issue #2230's historical invocation trail ended with a `fetch` after `kv_put` and then runtime cancellation. The failed requests cannot be reconstructed because detailed tracing was disabled at that time. The subsequent successful trace confirms a live Neon fetch after the KV work, and source inspection identifies `fetchStoryPage()` as the required live read at that point in the request.

Use a fresh `AbortController` and an eight-second timer for that query only. Pass its signal through the Neon query-level `fetchOptions`. Always clear the timer in `finally`. If the fetch stalls, the query rejects and the existing `getLuckyStoryMap()` catch returns the established unconfigured map payload. Do not retry, remove the live query, serve a cached feed page, or broaden the change to unrelated integrations.

## Technical Context

**Language/Version**: JavaScript in the existing Next.js App Router application; repository runtime is Node.js 26.x.

**Primary Dependencies**: Existing `@neondatabase/serverless` 1.x driver (package manifest currently specifies `^1.2.2`); Cloudflare Workers native `AbortController`; existing Vitest.

**Storage**: No storage mutation. The change only passes a per-request abort signal to the existing read query. No database schema or record changes.

**Testing**: `__tests__/lucky-stories-pagination.test.js`; full Vitest suite and the existing PR Application Verification workflow.

**Target Platform**: Cloudflare Workers through the existing OpenNext runtime.

**Project Type**: Existing single Next.js application.

**Performance Goals**: Normal province-page queries remain unchanged. A stalled province-page fetch is bounded to 8,000 ms; its timeout is cleared immediately when the fetch settles.

**Constraints**: Preserve SQL, bound parameters, pagination, two-row lookahead, All-Time/24-hour filtering, cached summary semantics, story data and UI. No retry, dependency, schema, route, security, Wrangler, or deployment changes. Production build remains strictly below 495 MiB.

**Scale/Scope**: One private helper and one call-site change in `app/lucky-stories.js`, two focused tests in `__tests__/lucky-stories-pagination.test.js`, Spec Kit artifacts, `.specify/feature.json`, and current Memory Bank task context.

## Evidence and Root-Cause Assessment

1. Cloudflare issue #2230 is a genuine intermittent `GET /map` Worker cancellation, not a false positive. The two historical canceled invocations had no detailed traces because tracing was disabled at the time.
2. A successful controlled `GET /map` request produced a trace with a total duration of approximately 1.592 seconds. Its telemetry includes a KV read, KV write, and outbound Neon HTTP spans. The final observed Neon fetch completed in approximately 93 ms. This is a successful baseline, not a reproduction of the failure.
3. Current `app/map/page.js` awaits `getLuckyStoryMap()`. In `app/lucky-stories.js`, `getLuckyStoryMap()` awaits the summary/cache path before calling `fetchStoryPage()`. That live page query is required for current story content and pagination.
4. Spec 321 explicitly protects the live feed read; removing it or substituting a cached page is not an acceptable fix. The narrowly scoped, evidence-aligned repair is to bound that outbound fetch and rely on the existing error fallback when it times out.

## Constitution Check

- **Single source of truth**: Current `AGENTS.md` governs the repair. `app/lucky-stories.js` remains the data-path owner; Spec 321 remains read-only.
- **Verify before acting**: Current main source, issue #2230, the successful Worker trace, Neon driver API documentation, Spec 321, existing pagination tests, current QA workflows and PR submission requirements were inspected.
- **Implementation sequence**: Specify → plan → tasks → implement → test → review → report → PR.
- **Protect core systems**: No database/schema/data, credentials, auth, payments, security, hosting, deployment, Wrangler, or workflow changes.
- **Resource conservation**: No dependencies, new runtime services, retries, or paid usage.

**Gate**: PASS. The bounded query signal is a code-level safeguard and does not modify database contents or schema.

## Project Structure

```text
app/lucky-stories.js
  private timeout helper + bounded fetchStoryPage() query

__tests__/lucky-stories-pagination.test.js
  success/timer-cleanup and stalled-query abort regression tests

specs/332-lucky-map-query-timeout/
  spec.md
  plan.md
  tasks.md
.specify/feature.json
  points at Spec 332

memory-bank/activeContext.md
  records the current issue/PR task and verified evidence
```

**Structure Decision**: Extend the existing map data module and its existing focused unit test. No new module, route, dependency, data model, migration, cache or UI component is needed.

## Design and Risk Controls

- Use the Neon query-level third argument: `{ fetchOptions: { signal: abortController.signal } }`. Neon documents this as its supported per-query fetch timeout mechanism.
- Keep the timer local to one `fetchStoryPage()` call and clear it in `finally`; do not reuse an already-aborted signal across requests.
- Do not alter the query text or parameter list. The map's page size and lookahead are unchanged.
- Do not add an automatic retry. A retry on a failing upstream could increase load and extend the Worker request.
- On abort, use the existing `getLuckyStoryMap()` catch and safe fallback. Preserve all existing error handling for non-timeout failures.
- No direct Neon account/database access is required or performed.

## Verification Plan

- Focused regression: `__tests__/lucky-stories-pagination.test.js`.
- Full unit suite and TypeScript: PR Application Verification.
- Spec Kit artifacts: Spec Kit Gate.
- Build and 495 MiB limit: Validate OpenNext Repair; the application source change keeps build validation applicable.
- Browser QA: retain Visual QA because this map data module supplies rendered page content; do not weaken or bypass browser checks.
- Review: PR scope/code-quality review, protected-file detection, verification-integrity audit, governance report and dependency-health review.
- Local project checks are subject to the current ChatGPT startup runtime gate; unavailable checks will be marked BLOCKED rather than represented as passed.

## Complexity Tracking

No constitution violations. No new abstraction beyond the small timeout helper is introduced.
