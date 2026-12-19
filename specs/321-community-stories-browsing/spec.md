# Feature Specification: Community Stories consistent time filter, compact activity and concise form

**Feature Branch**: `freebuff/c467ceb04716ed437dacc723`

**Created**: 2026-12-19

**Status**: Draft

**Input**: Owner request: make the All-Time and Last 24 Hours filters consistent across the province feed, map marker counts and Recent Canadian Activity; stop older stories from appearing in Last 24 Hours after refreshes or cached responses; make Recent Canadian Activity entries compact without losing stories, province groupings or the three-per-region limit; shorten the submission form introduction, rename the visible Name label to First name and keep every form contract unchanged; preserve every existing story and the current visual identity.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trust the timeframe filter everywhere (Priority: P1)

A visitor chooses All-Time or Last 24 Hours and sees one consistent window in the map markers, province counts, province story feed, empty states and Recent Canadian Activity. Last 24 Hours never shows a story older than the rolling 24-hour window, including when the page refreshes its summary or when a summary is served from cache. All-Time still shows the full published collection and the existing all-time total statistic.

**Why this priority**: The recorded mobile walkthrough showed no stories on the map in Last 24 Hours while Recent Canadian Activity still displayed older stories. Filtering must be enforced in the server data path and cache policy, with a client that never leaves stale older stories visible.

**Independent Test**: Load the map against fixtures and unit mocks for an All-Time collection containing both recent and older stories and for a collection with no recent stories; switch timeframes and inspect the map markers, marker labels, province heading, province cards, feed cards, activity entries and empty states. Also verify the data layer never returns or reuses a cached windowed summary containing stories older than 24 hours.

**Acceptance Scenarios**:

1. **Given** stories inside and outside the last 24 hours, **When** Last 24 Hours is selected, **Then** map markers, marker labels, province counts, province feed cards, Recent Canadian Activity entries and empty states include only stories inside the rolling 24-hour window.
2. **Given** no stories inside the last 24 hours, **When** Last 24 Hours is selected, **Then** the map shows its 24-hour empty state with no markers, the selected province shows 0 stories and a timeframe-aware empty message, Recent Canadian Activity shows its 24-hour empty state with no older entries, and the All-time statistic keeps its existing value and meaning.
3. **Given** Last 24 Hours is active, **When** the summary refresh runs or a cached summary response is received, **Then** stories older than 24 hours never appear in activity, feed or counts.
4. **Given** Last 24 Hours is active, **When** the province feed requests more pages, **Then** every page request keeps the three-story page size and the 24-hour window, and no older story is appended.
5. **Given** All-Time is selected again, **When** the response arrives, **Then** the full collection, province counts, activity and existing all-time total statistic are restored.

---

### User Story 2 - Scan Recent Canadian Activity without repetitive bulky cards (Priority: P2)

A visitor on a phone scans the nationwide Recent Canadian Activity section, which keeps every province and territory grouping and every current story entry, but shows compact entries with the first name, a short preview, the relative date and a clear "Read full story" action. Selecting an entry opens the complete story in the province feed through the existing story-opening interaction.

**Why this priority**: The activity section currently repeats long previews in large cards, adding heavy scroll length on mobile. Compacting it improves browsing while keeping the same content and interaction.

**Independent Test**: Render the activity section with stories across several provinces, check entry content, grouping, the three-per-region limit, touch target size, keyboard focus and the accessible name; select an entry and verify the correct full story opens in the province feed.

**Acceptance Scenarios**:

1. **Given** published stories across provinces, **When** Recent Canadian Activity renders, **Then** every province or territory grouping remains and each region shows at most three entries, with at most 39 entries nationwide.
2. **Given** an activity entry, **Then** it shows the first name, a short preview shorter than the full preview, the relative date and "Read full story", and remains a single native button with a visible focus state and at least a 44 px touch target.
3. **Given** an activity entry, **When** the visitor selects it, **Then** the existing story-opening interaction selects that story's province, shows the complete story in the province feed with its existing share and celebration controls, and keeps the three-per-region limit unchanged.
4. **Given** no stories for the active timeframe, **Then** the section remains present with a timeframe-aware empty message.

---

### User Story 3 - Share a story with a concise inclusive form (Priority: P2)

A visitor opens the Community Stories form and reads a shorter introduction that still welcomes the full range of lucky moments and says a story does not need to involve winning money or receiving a prize. The visible field label is "First name" so visitors know stories display first names only. The input keeps its existing name attribute, required validation and 40-character maximum, and every other form control, limit, protected field and submission behaviour stays unchanged.

**Why this priority**: The form introduction is longer than needed and the "Name" label conflicts with the first-name-only public display.

**Independent Test**: Open the form in Playwright without a Turnstile site key or submission; verify the shorter inclusive paragraph, the visible "First name" label, the unchanged input name/required/maxlength, the thirteen province options, story limits, honeypot, Turnstile field and disabled submit state.

**Acceptance Scenarios**:

1. **Given** the Community Stories form is open, **Then** the introduction is shorter than the previous version and states that luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences, and that a story does not need to involve winning money or receiving a prize.
2. **Given** the form is open, **Then** the first field's visible label is "First name" while the input keeps `name="name"`, `required` and `maxlength="40"`.
3. **Given** the form, **Then** the province selector still has thirteen options, the story field still has 20-600 limits and the character counter, the honeypot remains hidden, Turnstile remains unchanged, the endpoint and method are unchanged and no real story is submitted.

---

### User Story 4 - Preserve every story and the existing visual identity (Priority: P1)

The map artwork, Milky Way background, layout, navigation, controls, story cards, reveal/share/celebration interactions, map introduction and existing visual baselines stay unchanged. No existing story record is modified, deleted, recreated, reseeded or relabelled, and no per-card fictional or illustrative labels are added.

**Why this priority**: This is a presentation and filtering task. Data integrity and visual identity must not change.

**Independent Test**: Review the diff and run mapper/provider tests confirming IDs, first names, narratives, timestamps, provinces, approval and reaction counts, starter provenance, creator note ID 5 and share payload behavior are unchanged; confirm the map introduction and baseline images are untouched.

**Acceptance Scenarios**:

1. **Given** the completed change, **Then** no story content, ID, timestamp, province, approval state, reaction count, starter flag or share metadata logic is changed and no database schema or submission contract changes.
2. **Given** the map, **Then** the artwork, background, layout, navigation, controls, map introduction and existing visual baselines are unchanged; no individual card gains a fictional/illustrative label or badge.
3. **Given** the changed files, **Then** only the focused data path, map component, tests, Spec 321 artifacts, feature pointer and Memory Bank are changed.

---

### Edge Cases

- A story exactly at or just inside the rolling 24-hour boundary stays visible; a story older than 24 hours stays hidden in Last 24 Hours even if a cached summary or delayed response contains it.
- Last 24 Hours has no stories nationwide, or none in the currently selected province while other provinces have recent stories: counts, markers, feed, panel heading, activity and empty states agree with the active window.
- A previous all-time request or summary refresh resolves after switching to Last 24 Hours: it must not restore old counts or activity.
- A 24-hour feed request fails or is still loading: previously displayed all-time stories must not remain in the filtered feed or activity.
- The map has zero stories in 24 hours: the all-time total statistic still shows the existing published total.
- Activity has more than three stories in a province in the summary payload: only the newest three render for that region and no more than 39 nationwide.
- Activity entry with a very long preview: shows a short truncated preview while opening the full narrative only through the existing story interaction.
- Form opened without a Turnstile site key: shows the existing not-configured notice, submit stays disabled and QA does not submit.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Last 24 Hours MUST apply the rolling 24-hour window in SQL to province counts, recent activity and province feed pages, and MUST never return or display stories older than that window in those filtered views.
- **FR-002**: All-Time MUST keep showing the full published collection and the existing all-time total statistic (`Stories on the map (All-time)`) with unchanged meaning.
- **FR-003**: The server summary cache MUST NOT serve a cached rolling 24-hour summary (or any cached value that can contain stories older than 24 hours) for Last 24 Hours requests; the rolling window MUST be computed fresh at request time. All-time summary caching and invalidation MAY remain when the runtime provides KV and `waitUntil`.
- **FR-004**: The client MUST reset window-scoped summary state immediately when the timeframe changes, ignore superseded responses, and never render activity or feed stories older than 24 hours while Last 24 Hours is active, including after summary refreshes or cached responses.
- **FR-005**: Map markers, marker labels, province counts, province heading, province selection counts, feed cards, activity entries and empty states MUST agree with the selected timeframe; empty states MUST describe the active timeframe.
- **FR-006**: The three-story province page size, offset paging and three-per-region Recent Canadian Activity limit (at most 39 nationwide) MUST stay intact in both timeframes.
- **FR-007**: Recent Canadian Activity MUST retain the section, every province/territory grouping, every current story entry and its three-per-region limit, while rendering compact entries with the first name, a short preview, the relative date and a clear "Read full story" cue.
- **FR-008**: Activity entries MUST remain accessible native buttons with visible keyboard focus and at least a 44 px touch target, and selecting an entry MUST use the existing `openStory` interaction to open the complete story in the province feed.
- **FR-009**: The Community Stories form introduction MUST be shorter while retaining the inclusive message that luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences, and that a story does not need to involve winning money or receiving a prize.
- **FR-010**: The visible label for the first form field MUST read "First name"; the input MUST keep `name="name"`, `required` validation and the 40-character maximum. All other fields, the thirteen province/territory options, story 20-600 limits, honeypot, Turnstile integration, submission route/method and validation MUST stay unchanged.
- **FR-011**: No existing story record, ID, first name, narrative, timestamp, province/location assignment, approval status, reaction count, starter provenance, creator note ID 5 or share metadata/behavior MAY change; the database schema and POST submission contract MUST stay unchanged.
- **FR-012**: The map artwork, Milky Way background, layout, navigation, existing controls, map introduction wording, per-card labels and existing visual regression baselines MUST stay unchanged; no fictional/illustrative labels or badges MAY be added to individual cards.
- **FR-013**: Existing unit tests and the Community Map Playwright specs MUST be extended to cover timeframe consistency across map/feed/activity, stale cached/refresh responses, empty filtered results, three-story pagination, three-per-region activity limits, compact accessible activity entries opening the correct full story, the First name label and unchanged form contract, the shorter inclusive introduction, and preservation of story data, provenance and share metadata.

### Key Entities

- **Community Story**: Published story with id, first-name display, narrative, preview, createdAt, province/provinceName, reactionCount, starter/creator provenance and share metadata; read-only for this task.
- **Timeframe**: All-Time (full published collection) or Last 24 Hours (rolling window ending now).
- **Summary Payload**: Province counts for the active window, all-time province counts, all-time total, recent activity (up to three per province, at most 39), default/selected province, province total and paging flags.
- **Activity Entry**: Compact interactive row inside a province grouping of Recent Canadian Activity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Switching between All-Time and Last 24 Hours yields matching map marker counts, province totals, feed pages and activity entries for the selected window; with no recent stories, all three views and their empty states show zero and never show an older story.
- **SC-002**: Unit coverage proves the 24-hour window is applied to counts, recent activity and feed SQL, that cached windowed summaries are not served for Last 24 Hours, and that older stories are filtered from 24-hour results.
- **SC-003**: Playwright coverage proves filter consistency, empty filtered results after the switch and summary refresh, three-story pagination and three-per-region activity entries (at most 39), compact accessible entries opening the correct full story, the First name label with unchanged input contract and limits, and the shorter inclusive form introduction.
- **SC-004**: Diff review and tests confirm no story record, ID, narrative, date, province assignment, starter provenance, creator note or share behavior changed; existing visual baselines, map artwork/introduction and unrelated controls are untouched.
- **SC-005**: Focused Vitest, TypeScript check, relevant Playwright Community Map specs, Prettier on changed supported files, production build below 495 MiB and pre-submit checks pass, or any unavailable check is reported with its exact reason.

## Assumptions

- The Windows runtime and local Node 24.22.1 environment are available for local checks even though `package.json` asks for Node 26.x.
- The live production database is not accessed for writes; all verification uses local mocks/fixtures and preservation is confirmed by the absence of data/schema changes and existing mapper/provider tests.
- The existing all-time KV summary cache can stay for All-Time only; the rolling 24-hour summary is computed fresh on each request.
- Compact activity styling uses inline styles and the existing `.map-activity-card` class so shared theme stylesheets are not modified and unrelated visual baselines stay intact.
- The form QA continues to run without a live Turnstile challenge or real story submission.
