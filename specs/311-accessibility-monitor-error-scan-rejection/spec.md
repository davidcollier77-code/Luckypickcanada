# Feature Specification: Accessibility monitor error-document and HTTP-error scan rejection

**Feature Branch**: `freebuff/8d294ecc1846e9fd093a8e40`

**Created**: 2026-12-16

**Status**: Implemented — scanner correction, regression tests, pre-submission checks and live production validation complete; prepared for PR review

**Input**: Owner direction (2026-12-16): correct the weekly accessibility monitor so HTTP error responses and Next.js error documents are reported as failed scans, not successful axe scans with misleading accessibility violations. Resolve the scanner defect documented in issue #2191. Keep the change narrowly scoped to the monitor scanner, its regression tests, Spec Kit artifacts and Memory Bank records.

## Context

Accessibility Monitor run 3 reported two new findings on `/lucky-meter` (desktop, default state): `document-title` and `html-has-lang`, both targeting `#__next_error__`. The mobile scan of the same route one second later reported zero findings. The normal route already provides page metadata (`app/lucky-meter/page.js`, `app/lucky-meter/layout.js`) and the root layout supplies `<html lang="en-CA">` (`app/layout.js`). The reason that the single desktop navigation reached an error document is not established by the available evidence and is not invented by this specification.

The defect is in `.github/scripts/accessibility-monitor/scan.mjs`. Its `navigate()` helper awaits `page.goto()` but discards the returned response. The scanner never inspects the main document's HTTP status and never checks the rendered DOM for the Next.js `#__next_error__` document before passing the page to axe. An error document can therefore be marked `scanned`, and its missing title and language are reported as ordinary accessibility findings.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — HTTP error responses fail the scan before state steps or axe (Priority: P1)

When a monitored route's final main-document navigation response has an HTTP status of 400 or higher, the monitor records that route/state/viewport as a failed scan with the status and URL in the reason. It does not apply interactive-state steps and never runs axe against the error response.

**Why this priority**: A 4xx/5xx response is not a successful page load. Treating it as `scanned` turns server or routing errors into misleading accessibility findings and can hide real coverage gaps.

**Independent Test**: Run the real `scanPageInventory()` scanner path with Playwright and axe mocked at the module boundary for HTTP 404 and 5xx responses. Each scan returns `status: 'failed'`, empty `violations`, a reason containing the status and URL, and axe `analyze()` is not called.

**Acceptance Scenarios**:

1. **Given** a route navigation whose final response is HTTP 404 or 500, **When** the monitor scans it, **Then** the result is `failed` with `violations: []`, the reason includes the HTTP status and response URL, and axe does not run.
2. **Given** a scan job with interactive steps and an error response, **When** the monitor navigates, **Then** no interactive-state selector is touched and the scan fails before axe.

---

### User Story 2 — A rendered Next.js error document fails the scan even with HTTP 200 (Priority: P1)

When navigation settles and the rendered DOM contains the actual `#__next_error__` element, the monitor records a failed scan even if the HTTP response was 200. It does not apply interactive-state steps or run axe against the error document.

**Why this priority**: Next.js can render an error document shell with a successful HTTP status. Missing title and language in that shell are symptoms of a failed page load, not accessibility findings on the normal route.

**Independent Test**: Run the real scanner path with a mocked HTTP 200 response and a DOM containing `#__next_error__`. The scan returns `failed`, empty `violations`, a reason identifying the Next.js error document and URL, and axe is not called. A normal page without the element still scans.

**Acceptance Scenarios**:

1. **Given** an HTTP 200 response whose rendered DOM contains `#__next_error__`, **When** the monitor checks the settled page, **Then** the scan is `failed` with `violations: []`, the reason identifies the Next.js error document, and axe does not run.
2. **Given** an HTTP 200 response whose DOM contains no `#__next_error__` element, **When** the monitor scans a normal page, **Then** the scan succeeds and axe runs normally.

---

### User Story 3 — Normal navigation, retry behaviour and fail-safe finding comparison are preserved (Priority: P2)

Normal successful pages and valid redirects continue to scan with axe. A retryable navigation error retries once and inspects the final response from the successful retry. A failed scan leaves previous findings for that route/state/viewport not re-verified, never resolved or silently removed.

**Why this priority**: The correction must not weaken existing monitoring behaviour or allow a transient failure to look like a fixed accessibility finding.

**Independent Test**: Run the real scanner path for a normal 200 page and for a retryable first-attempt error followed by a 200 retry; assert axe ran once with the expected violations/empty results and retry preserved. Combine a real failed scanner result with `diffFindings()` and assert previous findings remain in `unverified` and `nextState`, not `resolved`.

**Acceptance Scenarios**:

1. **Given** a normal HTTP 200 page without `#__next_error__`, **When** the monitor scans it, **Then** state steps run as before, axe runs with the existing WCAG tags and Turnstile exclusion, and the scan is `scanned`.
2. **Given** a retryable navigation error on the first attempt and a successful final response on the retry, **When** the monitor navigates, **Then** it retries once and inspects/uses the final response; when the retry returns HTTP 500, the scan fails with that status and URL.
3. **Given** a previous finding for a route/state/viewport, **When** the current scan for it fails because of an HTTP error or Next.js error document, **Then** the finding stays not re-verified and is not resolved or removed.

### Edge Cases

- Valid redirects that end on a successful 2xx page remain successful scans; the final response from `page.goto()` is the checked response.
- A retry follows the existing retryable pattern (`ERR_ABORTED`, `Timeout`, `net::ERR_`); an HTTP error response is not retried as a navigation exception, it is inspected and returned as a failed scan.
- If the final retry also returns a 4xx/5xx response, that final response fails the scan with its status and URL.
- The DOM check runs after the existing font-readiness/settle delay, matching the requirement that navigation has settled before the rendered DOM is inspected.
- Optional interactive states still return `skipped` when navigation succeeded but the optional step is unreachable; navigation/HTTP/error-document failure returns `failed`, not `skipped`.
- The underlying runtime cause of the one-off run 3 error document is not inferred or claimed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `navigate()` MUST capture the final main-document response returned by `page.goto()` on every attempt and inspect the response from the final attempt, including after the existing retry path.
- **FR-002**: An HTTP status of 400 or higher on the final main-document response MUST be treated as a failed scan before interactive-state steps and before `AxeBuilder` runs; the diagnostic reason MUST include the HTTP status and URL.
- **FR-003**: After navigation has settled, the scanner MUST detect the actual `#__next_error__` element in the rendered DOM and treat its presence as a failed scan, including when the HTTP response is 200, before state steps and before `AxeBuilder` runs.
- **FR-004**: A rejected navigation MUST produce the existing failed-scan result shape: scan identity (route, label, state, stateLabel, viewport), `status: 'failed'`, a useful `reason`, `durationMs`, and `violations: []`.
- **FR-005**: `AxeBuilder` MUST NOT run for any scan rejected by HTTP status or Next.js error-document detection.
- **FR-006**: The existing navigation retry behaviour MUST be preserved: retry once for retryable navigation errors, and do not change how normal successful pages or valid redirects are handled.
- **FR-007**: Findings comparison MUST remain fail-safe: a failed scan leaves its previous findings not re-verified, never resolved or silently removed.
- **FR-008**: Regression tests MUST exercise the real scanner/navigation path (`scanPageInventory()` and its `navigate()`/`scanJob()` code), not a duplicate helper, with only Playwright/axe mocked at the boundary. They MUST cover a normal successful page, HTTP 4xx and 5xx responses, an HTTP 200 Next.js `#__next_error__` document, axe invocation/omission, existing retry behaviour, and fail-safe comparison after a real failed scan.
- **FR-009**: Scope MUST remain narrow: no changes to Lucky Meter components, page metadata, layouts, global error UI (including no `app/global-error.js`), axe rules/exclusions, page inventory, viewport coverage, weekly schedule, independent workflow triggers, dependencies, services, secrets or infrastructure. Completed historical artifacts in `specs/248-weekly-accessibility-monitoring/` MUST NOT be altered.
- **FR-010**: The branch's corrected scanner MUST be validated against the live production site with `--no-issue-sync` and a temporary output directory; validation MUST NOT update or close issue #2191 or edit its stored monitor state. The complete report MUST be reviewed, especially desktop `/lucky-meter`, which must either scan the normal page with genuine axe results or report a real HTTP/Next.js error as a failed scan with its reason.

### Key Entities

- **Scan job**: route, label, state, stateLabel, viewport, viewport options, interactive steps and optional flag.
- **Scan result**: scan identity plus status (`scanned`, `failed` or `skipped`), duration, violations and reason.
- **Main-document response**: the Playwright response from `page.goto()`, carrying final HTTP `status()` and `url()` after redirects.
- **Next.js error document marker**: the rendered DOM element `#__next_error__`.
- **Previous finding**: a stored finding identity whose route/state/viewport may be not re-verified when its scan fails.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Targeted regression tests pass and prove a normal page runs axe, HTTP 4xx and 5xx responses fail without running axe, an HTTP 200 `#__next_error__` document fails without running axe, navigation retry still works, and a real failed scan keeps previous findings not re-verified.
- **SC-002**: A live production run of the branch's scanner with `--no-issue-sync` completes, writes its report to a temporary directory, and leaves issue #2191 and its stored state untouched. The complete report is reviewed; desktop `/lucky-meter` either scans the normal page with genuine axe results or reports a real HTTP/Next.js error as a failed scan with its reason.
- **SC-003**: No axe rules are disabled or suppressed, no route is omitted, and no application, metadata, layout, global-error, workflow, inventory, viewport or dependency change is included.
- **SC-004**: Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`) exist for this feature, `.specify/feature.json` points to it, Memory Bank records are updated only with verified facts, and historical `specs/248-weekly-accessibility-monitoring/` artifacts remain unchanged.
- **SC-005**: Prettier write/check on changed supported files, targeted Vitest, `tsc --noEmit`, `./freebuff-verify.sh --pre-submit` and changed-file review pass or record exact blockers; the production build size is measured if the build is run and remains strictly below 495 MiB.
- **SC-006**: One regular, non-draft PR against `main` is opened with the complete declarations and truthful verification report, left open and unmerged for the owner.

## Assumptions

- The one-off runtime cause of the run 3 error document is unknown and is not guessed; the correction hardens the monitor's classification of any HTTP/Next.js error result.
- The normal production `/lucky-meter` route serves its page metadata and `lang="en-CA"`; live validation re-checks the current production response rather than assuming it.
- Live validation uses the workflow's existing Playwright/Chromium and axe tooling only; no new service, browser system or secret is introduced.
- The issue lifecycle remains owned by the existing accessibility monitor; a later merged, successful production run decides whether issue #2191 can clear genuine findings.

## Verification status and evidence

Recorded on 2026-12-16 in the local Freebuff workspace:

- `pnpm exec prettier --write` then `--check` on `.github/scripts/accessibility-monitor/scan.mjs` and `__tests__/accessibility-monitor.test.js`: PASS. Prettier also normalized existing formatting in those two changed files; no logic outside the scanner fix and new tests changed.
- Targeted Vitest (`pnpm exec vitest run __tests__/accessibility-monitor.test.js`): 42 tests PASS, including 11 new real scanner-path regression tests.
- Full Vitest (`pnpm exec vitest run --maxWorkers=8`): 163 files / 2,024 tests PASS.
- `pnpm exec tsc --noEmit`: PASS.
- Production build: `pnpm build` PASS; `.next` 401,803,247 bytes + `public` 36,831,969 bytes = 438,635,216 bytes (418.32 MiB including `.next/cache`), strictly below 495 MiB.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=6f978e6420af33a7b736f9dfc620b9757b85f569`: PASS (whitespace, Spec Kit task artifact gate, Python QA checker suites).
- Live production validation: `node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync --output /tmp/a11y-monitor-311` with `GITHUB_TOKEN` and `GITHUB_REPOSITORY` unset: exit 0. Report: 10 pages, 26 route/state/viewport scans, all 26 `scanned`, 0 failed, 0 skipped, 0 outstanding findings, 0 new, 0 previously reported, 0 not re-verified, 0 resolved. Desktop `/lucky-meter`: `scanned`, 0 violations, 6920 ms; mobile-390 `/lucky-meter`: `scanned`, 0 violations, 6368 ms. Full `report.md`, `report.json` and `summary.md` reviewed in the temporary directory only (not committed); `issueUrl` was null and no issue sync occurred.
- Issue #2191 was read-only verified after validation: still open with the same stored monitor state and `updated_at` `2026-12-16T20:09:37Z` (not updated by this task).
- Limitation: the live production run was healthy, so it exercised the normal-page path; HTTP 4xx/5xx and HTTP 200 `#__next_error__` rejection are verified by the deterministic scanner-path regression tests, not by altering the live site.
- Collection note: `specs/311-accessibility-monitor-error-scan-rejection/` contains four Markdown files only (no binary evidence); live reports stayed in `/tmp`; no cleanup of unrelated historical records was required.
