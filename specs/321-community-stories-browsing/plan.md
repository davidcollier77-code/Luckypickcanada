# Implementation Plan: Community Stories consistent time filter, compact activity and concise form

**Branch**: `freebuff/c467ceb04716ed437dacc723` | **Date**: 2026-12-19 | **Spec**: `specs/321-community-stories-browsing/spec.md`

**Input**: Feature specification from `specs/321-community-stories-browsing/spec.md`

## Summary

Fix the timeframe data path so All-Time and Last 24 Hours agree across the map markers, province feed and Recent Canadian Activity. The SQL queries already accept a 24-hour window, but the summary path can reuse a cached rolling-window snapshot (whose stories can age out while the cache is served) and the client keeps the previous timeframe's activity/counts while the new requests are pending or if a stale response arrives. The rolling 24-hour summary will be computed fresh on every request (all-time summary caching stays), the server will defensively filter windowed recent stories and feed rows against the 24-hour cutoff, and the client will reset window-scoped summary state immediately on a timeframe change, ignore superseded responses and never render older stories while Last 24 Hours is active.

Make Recent Canadian Activity entries compact (first name, short preview, relative date and "Read full story") using native buttons, the existing `openStory` interaction and the existing `.map-activity-card` focus/hover styles, while keeping the section, every province/territory grouping and the three-per-region limit. Shorten the submission form introduction, rename the visible Name label to "First name", and leave every form control, limit, protected field and submission behaviour unchanged. Extend the existing Vitest and Community Map Playwright coverage.

## Technical Context

**Language/Version**: JavaScript / JSX on the existing Next.js App Router stack; repository runtime Node.js 26.x (workspace Node 24.22.1 used for local checks, as in recent specs)

**Primary Dependencies**: Existing React, Next.js, Vitest, Playwright; no dependency, lockfile or infrastructure change

**Storage**: No database or schema change. Existing `lucky_stories` rows, the twenty starter stories and creator note ID 5 are read-only and untouched. Existing KV summary cache is used for the all-time summary only; rolling 24-hour summaries are read fresh from SQL.

**Testing**: Existing Vitest suites `__tests__/lucky-stories-pagination.test.js`, `__tests__/lucky-stories-refresh.test.js`, `__tests__/lucky-map-refresh.test.jsx`, `__tests__/homepage-content-refresh.test.js`, `__tests__/button-experience.test.js` and the Community Map Playwright specs `tests/visual/map-marker-interaction.spec.ts` and `tests/visual/lucky-stories-pagination.spec.ts`

**Target Platform**: Cloudflare Workers / OpenNext via the existing configuration; unchanged

**Project Type**: Single Next.js web application

**Performance Goals**: No runtime or bundle-size increase. Rolling 24-hour summaries run two small bounded queries per request instead of serving a possibly stale cached snapshot; all-time summary caching is preserved.

**Constraints**: Preserve every existing story and its fields, starter provenance, creator note ID 5, share metadata/behaviour, map artwork, Milky Way background, map introduction wording, layout, navigation, controls, existing visual baselines, form options/limits/honeypot/Turnstile/submission route, and the existing three-story page size and three-per-region activity limit. Build must stay strictly below 495 MiB.

**Scale/Scope**: `app/lucky-stories.js` (summary cache policy, context normalization and windowed response guards), `app/lucky-map-of-canada/lucky-map-of-canada.js` (timeframe state freshness, client timeframe guard, compact activity markup and form copy/label), their unit/Playwright tests, Spec 321 artifacts, `.specify/feature.json` and Memory Bank updates. No CSS file, data migration, API POST contract or new module changes.

### Root-cause findings (data flow trace)

1. **Filter controls → province feed**: `changeTimeframe` clears `feedStories` and requests `/api/lucky-stories?province=…&offset=0&limit=3&hours=24`; paging, province selection, story opening and returning to the map also pass `hours: 24` while Last 24 Hours is active. The route parses this through `parseLuckyStoriesQuery` (`hours = '24' ? 24 : null`) and `getLuckyStoryMap` passes it to the windowed count, recent-activity and feed-page SQL. Those queries are correct, so the live feed and map panel are empty when no story is inside the window.
2. **Summary refresh and KV caching**: `startLuckyStoriesRefresh` requests `/api/lucky-stories?summary=1&hours=24` for the active window, and `loadStorySummary` caches `fetcher()` under `lucky-stories-summary:window=24h` with 60 s fresh + 300 s stale-while-revalidate serving. A windowed snapshot written while a story was still inside 24 hours can be served after that story has aged out of the rolling window, while the non-cached feed SQL returns nothing — producing an empty map/feed beside older Recent Canadian Activity entries. Also, the KV guard checks `cfCtx?.waitUntil` even though OpenNext provides `{ env, ctx, cf }`, so the intended cache context resolution needs normalizing (`ctx.waitUntil` or top-level `waitUntil`).
3. **Client state**: `changeTimeframe` clears only the feed; the previous timeframe's `summary.provinceCounts` and `summary.recentStories` remain rendered until both the feed and summary responses arrive. On a slow or failed request (or a filmed walkthrough captured during that gap), the feed/panel shows empty while Recent Canadian Activity still displays older stories. The client also trusts any returned `recentStories` array without checking the rolling window.

### Planned corrections

- `loadStorySummary`: resolve the Cloudflare execution context from `context.ctx` or `context`; use KV cache-aside only for the all-time summary (`hours == null`); always compute rolling-window summaries fresh from SQL. Keep summary cache invalidation deleting both the all-time key and any legacy `window=24h` key so older cached entries cannot be served.
- `getLuckyStoryMap`: compute the 24-hour cutoff once per windowed request and defensively remove any story older than the cutoff from `recentStories` and feed `stories` before returning them.
- `LuckyMapOfCanada`: on `changeTimeframe`, immediately reset window-scoped state (`provinceCounts` to `{}` for 24h or `allTimeProvinceCounts` for all-time, and `recentStories` to `[]`); scope incoming `recentStories` by the active window; derive activity and `displayStories` through a single 24-hour guard (`createdAt` within the rolling window) so cached or late responses cannot render older stories. Keep the all-time total statistic from `summary.totalStories`.
- Empty states: make the province panel and Recent Canadian Activity messages timeframe-aware for 24h while keeping existing all-time text.
- Recent Canadian Activity: keep the heading/section and province `<section aria-label="${name} recent stories">` groupings and `slice(0, 3)` limit; render each story as a compact native `<button className="map-activity-card" data-story-id=… onClick={() => openStory(story)}>` with `minHeight: 44px`, first name, `createActivityPreview()` short preview (80-character ceiling), relative date and "Read full story →" cue. Use inline compact spacing so `themes/default/map.css` and visual baselines stay untouched.
- Submission form: replace only the intro paragraph with the shorter inclusive wording and change the visible label `Name` to `First name`; keep `name="name"`, `required`, `maxLength="40"`, all other fields/options/limits/honeypot/Turnstile/submission attributes unchanged.
- Tests: extend Vitest for windowed SQL over counts/recent/feed, no cached rolling-window summaries, legacy KV key ignored, server-side cutoff filtering, all-time total statistic, provider/refresh behavior, source guards for the new form copy/label/compact activity/filter guard; extend Playwright `map-marker-interaction.spec.ts` and `lucky-stories-pagination.spec.ts` for All-Time/24h consistency across markers, counts, feed and activity, empty 24h state with no stale older stories (including a delayed all-time summary response and a stale cached 24h summary response), three-story paging with hours, three-per-region activity limit (at most 39), compact accessible activity entries opening the correct full story, the First name label/form contract and shorter inclusive intro, and preserved share/story data.

## Constitution Check

- **Single source of truth**: `AGENTS.md` governs the task; `app/lucky-stories.js` remains the single owner of story mapping, provenance and summary reads; `app/lucky-map-of-canada/lucky-map-of-canada.js` remains the owner of map presentation, form copy and activity rendering.
- **Verify before acting**: Current source, API route, refresh helper, KV cache helper, tests, Playwright specs, SQL window clauses, Cloudflare context shape, active branches/open PRs and Spec Kit state were inspected. Live production API checks confirmed the server returns correct 24-hour data while the cache/client paths still need hardening.
- **Implementation sequence**: Specify → plan → tasks → implement → test → review diff → report.
- **Protect core systems**: No payment, authentication, database content/schema, deployment, secret, dependency, workflow or governance change; no protected-file change.
- **Resource conservation**: No new dependency, asset, screenshot baseline, database work or paid service. Only the small required source/test/artifact files change.

**Gate**: PASS. No constitution conflict identified.

## Project Structure

### Documentation (this feature)

```text
specs/321-community-stories-browsing/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/
    └── requirements.md
```

`specs/286-community-story-presentation/`, `specs/315-community-stories-luck-copy/` and other prior Spec Kit artifacts remain read-only historical context.

### Source Code (repository root)

```text
app/lucky-stories.js                                  # cache only all-time summary; normalise waitUntil; filter windowed rows
app/lucky-map-of-canada/lucky-map-of-canada.js        # timeframe state reset/guard, compact activity, form copy/label
__tests__/lucky-stories-pagination.test.js            # windowed SQL/cache/cutoff and preservation coverage
__tests__/lucky-stories-refresh.test.js               # API 24h/window contract coverage
__tests__/lucky-map-refresh.test.jsx                  # 24h summary refresh URL/guard coverage
__tests__/homepage-content-refresh.test.js            # new form copy/label and preserved form/map contracts
tests/visual/map-marker-interaction.spec.ts           # timeframe consistency, empty 24h, activity interaction/accessibility
tests/visual/lucky-stories-pagination.spec.ts         # 24h pagination, form First name/short intro, activity limits
.specify/feature.json                                 # point to Spec 321
memory-bank/activeContext.md                          # current task state after verification
memory-bank/progress.md                               # verified milestone after checks
memory-bank/techContext.md                            # concise durable filter/activity/form facts
```

**Structure Decision**: Existing single Next.js application. No new runtime modules, routes, components, styles or dependencies. Tests extend the existing focused unit files and two Community Map Playwright specs already selected by the impact map; no impact-map or shard-plan change is required.

## Design and Risk Controls

- **Rolling-window cache**: Skip KV entirely when `hours` is set. Normalise `getCloudflareContext()` as `const executionContext = context?.ctx?.waitUntil ? context.ctx : context?.waitUntil ? context : null;` so the intended cache works in the OpenNext `{ env, ctx, cf }` shape and in existing test doubles. Do not serve any cached payload for 24-hour requests.
- **Server cutoff guard**: Use one helper `isStoryWithinHours(createdAt, hours, now)` (or local filter) in `getLuckyStoryMap` for windowed `recentStories` and feed `stories`. Keep all SQL window predicates and parameter binding unchanged.
- **Client freshness**: Keep request-token handling for feed pages and effect cleanup for summary refreshes; additionally reset summary counts/recent stories at the timeframe switch and filter rendered activity/feed by `createdAt` against the rolling window. Avoid changing `summary.totalStories` semantics or the all-time statistic label.
- **Activity accessibility**: Native `<button type="button">` with `className="map-activity-card"`, visible focus outline from existing theme CSS, 44 px minimum height, concise visible text, no nested interactive elements. Keep `aria-label="${province.name} recent stories"` groupings and the exact `openStory` call so selecting an entry selects the province and opens the full story with its existing share/celebrate controls.
- **Form point edit**: Replace only the form intro `<p>` text and the `Name` label text before the `name="name"` input. Do not touch the route, validation labels, Turnstile field, honeypot, limits, options or submission handler.
- **No CSS change**: Activity compactness and focus behavior use inline styles and the existing `.map-activity-card` rule already present in `themes/default/map.css`; existing screenshot baselines stay untouched.
- **Testing approach**: Add focused unit tests for cache bypass, cutoff filtering, windowed SQL and refresh; add Playwright tests using local fixtures that emulate server windowing, stale cached responses and delayed all-time responses, without a live database or Turnstile.

## Complexity Tracking

No Constitution Check violations. The change needs no new abstraction, dependency, data model or route.
