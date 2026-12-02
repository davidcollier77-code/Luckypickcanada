# Feature Specification: Visual QA Wall Clock and Report Settlement

**Feature Branch**: `freebuff/146ac0e8585556f3530f4aea`

**Created**: 2026-12-01

**Status**: Draft

**Input**: Owner instruction after the read-only audit: "Fix the PR verification report race the audit found, since its wait expires while a shard is still running and leaves a red check on a PASSED report. Then do Group A: split the heavy lucky-meter spec and scope the six viewport-independent specs to desktop, opening one non-draft PR against main without weakening coverage."

## Context

The audit measured the two defects below against `main` at `377fae5c`; neither is inferred from a check name.

**Report race.** `pr-verification-report.yml` waited 600 s for sibling checks, while a Playwright shard may run for
1500 s (its own `timeout-minutes: 25`). On PR #2095 the head's `PR verification report` check started at 18:05:06,
ended `failure` at 18:15:35 when the bounded wait expired with shard 1 still running, and the report comment was
republished as **Overall: PASSED** at 18:28:53 by the later `workflow_run` refresh. Only a pull-request-context run
can attach a check run to the head, so the head kept a red required check against a passing report after the merge.
The same class appears on #2092 (`failure`) and #2093 (`success, success, failure`).

**Shard imbalance.** The former `tests/visual/lucky-meter-daily-resonance.spec.ts` carried 1 092 610 ms of the
2 312 150 ms committed weight — 47 % of all browser work in one file. Because `fullyParallel: false`, tests inside a
file run serially on one worker, so the planner's whole-file LPT assignment put that single file on shard 1 and left
it there: shard 1 measured 1238 s of test time against shard 2's 495 s, from sums the planner considered balanced to
within 0.5 %. Shard 1 had 3.4 minutes of headroom under its 25-minute timeout.

**Triple repetition.** Six specs reference neither `viewport` nor `testInfo.project.name`: `security-headers`,
`crystal-ball-daily-limit`, `crystal-ball-follow-up-outage`, `crystal-ball-greeting`, `crystal-ball-interactions`
and `lucky-reveal-selection`. They ran byte-identically in all three projects, worth 473 s of the same committed
weight.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The report describes the head it is published against (Priority: P1)

As the repository owner, I need the consolidated report to wait for the current head's checks for at least as long as
the slowest check can run, so that a pull request whose browser work is still queued is never published as FAILED and
then contradicted by a later refresh.

**Why this priority**: A required check that says `failure` while the report says `PASSED` trains the owner to ignore
the gate and can block a merge that is actually green.

**Independent Test**: Read `pr-verification-report.yml` and confirm the wait is at least the longest
`timeout-minutes` in `visual-qa.yml`, and that the job timeout still exceeds the wait plus collection and publishing.

**Acceptance Scenarios**:

1. **Given** the report job starts while shard 1 is still running, **When** the wait polls, **Then** it keeps waiting
   until the shard settles or the 1560 s bound expires, instead of publishing a verdict after 600 s.
2. **Given** a head whose checks settle inside the bound, **When** the report renders, **Then** the published
   report and the head's check run describe the same result.
3. **Given** a check that never settles, **When** the bound expires, **Then** the audit still reports the real
   incomplete result — waiting remains not a gate.

### User Story 2 — One slow spec cannot own a shard (Priority: P1)

As the repository owner, I need the Daily Resonance browser coverage split into independent spec files, so that its
work can run on more than one worker and one shard is no longer defined by a single file.

**Why this priority**: It is the direct cause of the 30-minute shard and of the 3.4-minute timeout headroom.

**Independent Test**: Run the committed planner over the discovered files and confirm that no single spec is more
than half of a shard's estimate.

**Acceptance Scenarios**:

1. **Given** the split files, **When** the planner assigns shards, **Then** every spec appears in exactly one shard
   and no shard's estimate is dominated by one file.
2. **Given** the split files, **When** Playwright runs, **Then** every assertion that existed before still exists,
   with the same fixtures, timeouts and skip conditions.
3. **Given** an impact-map consumer, **When** a lucky-meter path changes, **Then** all three split files are
   reported as affected instead of being reported unreachable.

### User Story 3 — Repeated identical runs are removed, not coverage (Priority: P1)

As the repository owner, I need the six viewport-independent specs to run once, in the desktop project, so that the
same assertions stop consuming three executions each.

**Why this priority**: It is 20 % of browser work spent on identical repeats.

**Independent Test**: Enumerate the mobile projects' `testIgnore` and confirm it names exactly those six specs, and
that each of those specs reads no viewport.

**Acceptance Scenarios**:

1. **Given** the mobile projects, **When** Playwright collects tests, **Then** the six viewport-independent specs are
   collected only in the desktop project.
2. **Given** the layout suites (`homepage.spec.ts`, `lucky-meter-responsive-composition.spec.ts`,
   `mobile-accessibility.spec.ts`), **When** Playwright collects tests, **Then** they still run in every project they
   ran in before.

## Requirements *(mandatory)*

- **FR-001**: The report's bounded wait MUST be at least the longest check timeout it waits for, and its job timeout
  MUST still exceed the wait.
- **FR-002**: Waiting MUST remain non-gating: the audit, renderer and status gate continue to decide the result.
- **FR-003**: `tests/visual/lucky-meter-daily-resonance.spec.ts` MUST be split into independent spec files, with the
  shared seeding and waiting helpers in one module.
- **FR-004**: Every test, assertion, timeout, skip condition and opt-in environment flag MUST be preserved.
- **FR-005**: `tests/visual/shard-plan.json` and `tests/visual/impact-map.json` MUST list exactly the discovered spec
  files.
- **FR-006**: The six viewport-independent specs MUST run only in the desktop project, and the scoping MUST be
  expressed once, in `playwright.config.ts`.
- **FR-007**: No existing check, workflow, gate, baseline or security protection may be removed, skipped or weakened.
- **FR-008**: A regression test MUST fail if the report's wait becomes shorter than the slowest check, or if the
  scoped spec list stops matching the evidence that justifies it.

- **FR-009**: A browser spec MUST load a route through the shared `visitRoute` helper in
  `tests/visual/helpers/navigation.ts`, which repeats the document load once when the dev server's Fast Refresh
  reload aborts the navigation with `net::ERR_ABORTED`. The race is absorbed by the loader, never by dropping an
  assertion.
- **FR-010**: The skip-link check MUST read the link's settled position from animation frames — waiting for the
  element's own animation list to report nothing running *and* for its rectangle to hold still across consecutive
  frames — because a transition that has been created but not yet started does not move the element at all.
- **FR-011**: Both repairs MUST change how a reading is taken, not what is required: the focused link, its fully
  in-viewport visible placement, the focus hand-off to `main#main-content`, retries, workers, projects and every
  committed baseline stay exactly as they are.
- **FR-012**: After both repairs a Visual QA run MUST report no test that passed only on retry.

- **FR-013**: Every Playwright run MUST compile the static route graph before the first test opens a page, because
  `next dev` reloads each connected page while it compiles a route and that reload is what destroyed the other
  worker's execution context. The route list MUST be discovered from `app/` rather than written into the config, so a
  new page cannot be added without being warmed, and a warmed route that answers 5xx MUST fail the run before any
  browser work starts.
- **FR-014**: The shared route loader MUST tolerate only `net::ERR_ABORTED`. A settle wait or repeat load that fails
  MUST report the abort that led to it and keep the original error as the cause; no error may be swallowed.
- **FR-015**: The skip-link settle MUST be bounded by Playwright rather than by a deadline computed inside the page,
  so a starved or destroyed renderer fails with a named assertion instead of hanging inside an `evaluate` call.
- **FR-016**: In CI the browser suite MUST run against the production build (`pnpm build` followed by `next start`)
  rather than `next dev`. Warming the route graph was measured to be insufficient: on head `b1d4bf1e` shard 2 still
  lost an execution context, because a server action compiled on first use reloads connected pages the same way a
  first-request page compile does. The warmer stays as a preflight and as the local-dev fix; local runs keep
  `next dev` for its one-second start.

## Success Criteria *(mandatory)*

- **SC-001**: Planner output shows the heaviest spec at or below half of a shard's estimate, with sums within 1.1×.
- **SC-002**: The focused Vitest suites, the QA checker unit tests and `tsc --noEmit` pass.
- **SC-003**: The documented startup command and every existing verification step are unchanged.
- **SC-004**: The production build stays strictly below 495 MiB (no application code changed).

## Assumptions

- The committed per-file weights for the three split files are the measured durations from run 46726886715, and the
  six desktop-only weights are the measured desktop-only durations from run 46747551769; both are refreshed with
  `.github/scripts/update-playwright-shard-plan.mjs` from a run's timings artifact.
- The six scoped specs assert state, storage or HTTP contracts; this was checked by reading each one (no `viewport`,
  no `testInfo.project.name`, no touch API).
- Warming the route graph removes the reload class only for routes a spec addresses statically. No visual spec opens
  the dynamic `/reveal/[revealId]` route, which the regression test pins.
