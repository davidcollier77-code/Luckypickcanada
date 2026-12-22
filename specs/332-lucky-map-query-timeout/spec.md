# Feature Specification: Bound the Community Map province-page database request

**Feature Branch**: `chatgpt/332-lucky-map-query-timeout`

**Created**: 2026-12-22

**Status**: Ready for implementation

**Input**: Owner-authorized repair of Cloudflare Worker cancellation issue #2230 using the captured successful `GET /map` trace and the current `getLuckyStoryMap()` request sequence.

## User Scenarios & Testing

### User Story 1 - Map requests fail safely when the live province feed stalls (Priority: P1)

A visitor opens the Community Map. The map continues to use its live, province-scoped SQL page read so pagination and newly submitted stories remain current. If that one outbound database request stops responding, the Worker cancels the outbound fetch after a bounded interval and returns through the existing map error path instead of waiting indefinitely for the Worker runtime to cancel the whole request.

**Why this priority**: Issue #2230 records intermittent production cancellations on `GET /map`. The historical event trace is unavailable because Workers Traces were disabled when the cancellations occurred. The successful diagnostic request shows that the map request performs a live Neon fetch after its summary/cache work. Current source confirms that `fetchStoryPage()` is the live province-page read that follows `loadStorySummary()`. A bounded fetch makes that operation fail predictably without removing the required live query.

**Independent Test**: Use the existing `getLuckyStoryMap()` unit-test harness. Verify a normal province-page result completes with an abort signal whose timer is cleared, and simulate a fetch that never resolves until aborted. Advance fake time to the eight-second deadline and verify the map returns its existing unconfigured/error payload.

**Acceptance Scenarios**:

1. **Given** a live province-page SQL request that completes normally, **When** the map loads, **Then** the existing stories, totals, province filters, offset paging and `hasMore` behavior remain unchanged, and the timeout is cleared after success.
2. **Given** a live province-page SQL request that does not resolve, **When** eight seconds elapse, **Then** the Neon HTTP fetch receives an abort signal, the pending query rejects, and `getLuckyStoryMap()` follows its existing safe error fallback.
3. **Given** summary-only requests or a map request with no valid feed page to read, **When** the map data is generated, **Then** no province-page timeout is started.
4. **Given** the timeout fires, **Then** the application does not retry the SQL query, alter cached summaries, change story records, or weaken the live-feed requirement.

## Edge Cases

- The query resolves immediately before the timeout: the timer is cleared and must not abort a completed request.
- The timeout fires while the database promise is pending: the query rejects and the existing catch path returns `emptyLuckyStoryMap()`.
- The database is unavailable or rejects for another reason: the existing error handling remains authoritative.
- Summary-only refreshes and invalid/zero page sizes do not start the feed query or its timer.
- The caller disconnects while the database request is pending: the bounded timeout still limits the fetch if no caller-abort signal is available in this server-component path.
- A slow but healthy query taking less than the eight-second bound completes normally.

## Requirements

### Functional Requirements

- **FR-001**: The live province-page SQL read in `fetchStoryPage()` MUST pass a per-query `AbortSignal` to the Neon HTTP driver through its documented query-level `fetchOptions.signal`.
- **FR-002**: The signal MUST abort after **8,000 ms** if the query remains pending.
- **FR-003**: The timeout MUST be cleared in a `finally` block whether the query succeeds or rejects.
- **FR-004**: The existing SQL text, parameterization, page size, two-row lookahead, province filtering, 24-hour predicate, ordering and result mapping MUST remain unchanged.
- **FR-005**: On timeout, the existing `getLuckyStoryMap()` catch path MUST return its existing safe `emptyLuckyStoryMap()` result. No retry or stale feed substitution is permitted.
- **FR-006**: No database schema, stored story, cache policy, API contract, security control, Cloudflare deployment setting, dependency, or unrelated integration MAY change.
- **FR-007**: Focused unit tests MUST verify the abort signal is passed, the timer is cleared after a successful query, and a stalled query is aborted at the eight-second deadline.

## Success Criteria

- **SC-001**: The focused unit suite proves the normal query remains successful and its signal remains un-aborted after the timeout window because the timer was cleared.
- **SC-002**: The focused unit suite proves a stalled query is aborted at 8,000 ms and the map returns the existing safe error payload.
- **SC-003**: Existing pagination, All-Time/24-hour filtering, story preservation and API contracts remain covered and unchanged.
- **SC-004**: The full Vitest suite, TypeScript check, applicable PR verification categories, and required build validation pass on the current PR head; any unavailable check is reported honestly.
- **SC-005**: No Neon database contents or schema, KV contents, Worker deployment configuration, or unrelated application integrations are changed.

## Assumptions

- The current `@neondatabase/serverless` package supports query-level `fetchOptions`, including a per-query `signal`; this is documented by Neon and matches the existing `database.query(sql, params)` call style.
- The map's existing error payload is the correct bounded-failure behavior; adding a retry or substituting cached province pages would risk duplicating database load or breaking the live-feed contract.
- Eight seconds is a conservative per-fetch ceiling relative to the successful sampled map request; it is not a claim about the failed requests' original duration.
