# Feature Specification: Weekly Live-Site Accessibility Monitoring

**Feature Branch**: `freebuff/3cf0d3a5d88cba4891355fda`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Establish an automated, weekly, site-wide accessibility monitoring system for LuckyPickCanada that scans every public-facing page and reports findings through GitHub Issues. Implement a separate GitHub Actions workflow that runs every Wednesday against the live production website. Keep it completely independent of PR verification so it never delays or affects PR checks. Use the axe accessibility tooling introduced in PR #2085. Expand coverage beyond the existing six routes by discovering and inventorying every public-facing page on the site. Include desktop and mobile layouts and important interactive states. Do not silently omit pages that cannot be scanned; document coverage limitations. After each scan: generate a detailed report identifying pages scanned, accessibility violations, severity, WCAG rule, affected elements and recommended remediation; publish the detailed report as a GitHub Actions artifact and provide a concise summary; create or update a single ongoing GitHub Issue for accessibility findings, avoiding duplicate issues and repeated reporting of unchanged violations; clearly distinguish new findings, previously reported unresolved findings and resolved findings; notify the repository owner through GitHub Issues when new findings are discovered; if a scan finds no outstanding problems, report that clearly and update or close the existing tracking Issue as appropriate. Do not automatically fix website code or create implementation PRs. Preserve the existing PR accessibility checks introduced in #2085 and do not increase their runtime or make them depend on the scheduled workflow. Keep the implementation maintainable, resource-efficient and compatible with the existing GitHub Actions and Cloudflare deployment setup. Avoid unnecessary dependencies, paid services and additional infrastructure. Complete the Spec Kit workflow, verification and normal PR submission. Open a regular, non-draft PR and leave it unmerged for owner review."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Weekly findings arrive in one place (Priority: P1)

As the repository owner, I need every Wednesday to produce a current accessibility picture of the live site in one known GitHub Issue, so that a regression introduced between releases is visible without reading crawler logs or repeating manual audits.

**Why this priority**: The PR audit introduced in #2085 protects reviewed code before merge, but it never looks at the deployed site, covers only six routes, and is necessarily tied to a pull request. Nothing currently notices a regression caused by content, a deployment, a third-party script or a runtime state.

**Independent Test**: Trigger the workflow manually against production. Confirm it completes, uploads a report artifact, and creates or updates exactly one tracking issue whose body describes the run.

**Acceptance Scenarios**:

1. **Given** the workflow's Wednesday schedule, **When** GitHub runs it, **Then** the production site is scanned, a detailed report artifact is uploaded, and the job summary states the counts.
2. **Given** an existing tracking issue, **When** a later scan runs, **Then** that same issue is updated rather than a second issue being created.
3. **Given** an unchanged finding from the previous scan, **When** the next scan runs, **Then** it is listed as previously reported and no duplicate notification is posted.

---

### User Story 2 — Coverage is complete and honest (Priority: P1)

As the repository owner, I need every public-facing page, both layouts and the important non-destructive interactive states to be scanned, and every page or state that cannot be scanned to be named with a reason, so that a green report is trustworthy.

**Why this priority**: A monitor that silently drops pages gives false assurance. The site now has more public routes than the six in the PR suite: legal pages, an embeddable widget, a dynamic share route, redirects and development-only routes.

**Independent Test**: Compare the report's page table and limitations section with the application's public routes and the production status codes; every public page is either scanned or listed with a verified reason.

**Acceptance Scenarios**:

1. **Given** the public inventory, **When** the monitor runs, **Then** each page is scanned at desktop (1440×900) and mobile (390×844) widths.
2. **Given** the homepage, map and story form, **When** the monitor runs, **Then** the declared interactive states are reached with ordinary visitor actions and scanned.
3. **Given** a route that is a redirect, a development-only page, a JSON API or an unbounded dynamic route, **When** the report is generated, **Then** it appears under documented coverage limitations with the reason.
4. **Given** a page that fails to load during a run, **When** the report is generated, **Then** the failure is recorded, its previous findings stay open, and no resolution is claimed.

---

### User Story 3 — Findings are actionable and trackable (Priority: P1)

As the repository owner, I need each finding to identify the page, layout, state, WCAG rule, severity, affected element and recommended correction, and to be tracked across runs as new, still open or resolved, so that review and fixes can be planned.

**Why this priority**: A count is not actionable. Without stable identity, unchanged findings would be re-reported every week and a transient scan failure would look like a fix.

**Independent Test**: Review the artifact and issue body against a known finding; confirm the fields, the three status groups and the stable identity across two runs.

**Acceptance Scenarios**:

1. **Given** a violation, **When** the report is rendered, **Then** it names the route, state, viewport, rule id, impact, WCAG tags, affected selector, axe failure summary, remediation description and guidance URL.
2. **Given** the same violation on two consecutive scans, **When** the second run completes, **Then** it stays in the open set with its original first-seen date.
3. **Given** a fixed violation, **When** the next scan finds it gone, **Then** it is listed as resolved and removed from the stored state.
4. **Given** a page that could not be scanned, **When** the run completes, **Then** its findings are marked not re-verified rather than resolved.

---

### User Story 4 — Monitoring never interferes with delivery (Priority: P2)

As the repository owner, I need the scheduled monitor to stay independent of pull-request verification and the existing deployment, so it cannot delay a PR, change a required check or add cost.

**Why this priority**: The PR accessibility gate must keep its runtime and behaviour. The monitor is a reporting system, not a merge gate.

**Independent Test**: Inspect the workflow triggers, concurrency group, permissions and dependencies, and confirm the PR workflows are byte-identical.

**Acceptance Scenarios**:

1. **Given** the new workflow, **When** its triggers are inspected, **Then** it has only a Wednesday schedule and manual dispatch, no pull-request trigger and no workflow dependency.
2. **Given** the PR accessibility suite and both Visual QA shards, **When** the diff is reviewed, **Then** they are unchanged and do not reference the monitor.
3. **Given** a scan finds violations, **When** the workflow finishes, **Then** no website code is changed and no implementation pull request is created.

### Edge Cases

- **First run with no issue.** The issue is created only when there is something to report; a clean first run publishes the artifact and summary without creating a noise issue.
- **Old issue exists and the site is now clean.** The issue is updated with the clean result and closed; a later finding reopens it.
- **Sitemap unavailable.** The declared inventory is scanned and the sitemap failure is listed as a limitation rather than the run being abandoned.
- **Sitemap lists a new page.** It is added to the scan automatically and labelled as discovered.
- **Optional interactive state unreachable.** The state is skipped with its reason; the rest of the page and run continue.
- **Every scan fails.** The run exits non-zero, publishes the failure report, and leaves the tracking issue and its stored state untouched.
- **Element order changes.** `:nth-child()` is ignored in the identity, so an unchanged violation is not reported as resolved plus new.
- **Turnstile frame.** The cross-origin challenge document is excluded as an element, exactly as the PR suite documents; no rule is disabled.
- **Third-party consent or payment state.** Checkout and Turnstile-protected submissions are not scanned and are listed as limitations.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A separate GitHub Actions workflow MUST run every Wednesday and on manual dispatch against `https://luckypickcanada.ca`.
- **FR-002**: The workflow MUST NOT have a pull-request trigger, share a concurrency group with PR checks, or be a required check, so it cannot delay or affect PR verification.
- **FR-003**: The monitor MUST inventory all public pages: a declared canonical list plus every same-origin `sitemap.xml` entry, including `/`, `/reveal`, `/crystal-ball`, `/map`, `/lucky-meter`, `/about`, `/privacy`, `/terms`, `/widget/daily-meter` and one representative dynamic reveal share link.
- **FR-004**: Every page MUST be scanned at desktop and mobile layouts, and the documented non-destructive interactive states MUST also be scanned.
- **FR-005**: The scan MUST use the repository's existing Playwright and `@axe-core/playwright` tooling and the WCAG 2.2 A/AA tag set, with no rule disabled and no second scanner.
- **FR-006**: The detailed report MUST identify pages scanned, violations, severity, WCAG rule, affected elements and recommended remediation, and MUST be uploaded as a GitHub Actions artifact.
- **FR-007**: A concise run summary MUST be written to the job summary.
- **FR-008**: The monitor MUST maintain exactly one tracking issue, updating it rather than creating duplicates.
- **FR-009**: The issue and report MUST distinguish new findings, previously reported unresolved findings and resolved findings.
- **FR-010**: The repository owner MUST be notified through the issue when new findings are discovered, without a comment for unchanged findings.
- **FR-011**: A scan with no outstanding findings MUST say so clearly, update the issue body, and close an open tracking issue.
- **FR-012**: The monitor MUST NOT change website code or open implementation pull requests.
- **FR-013**: Coverage limitations MUST be listed in the report and issue with a reason; a page or state that cannot be scanned MUST NOT be silently omitted.
- **FR-014**: Findings MUST be tracked between scans with stable identity, so unchanged findings are not re-reported and a failed scan never marks findings resolved.
- **FR-015**: The implementation MUST add no dependency, paid service, secret or infrastructure beyond the existing GitHub Actions and repository tooling.

### Key Entities

- **Page inventory entry**: a public path, its human label and whether it was declared or discovered in the sitemap.
- **Scan**: one page, interactive state and viewport combination with a status, duration and zero or more violations.
- **Finding**: one violated element for one axe rule, with a stable fingerprint, severity, WCAG tags, selector, remediation and first/last seen timestamps.
- **Tracking issue state**: the hidden JSON block in the issue body holding open findings and the last run's summary.
- **Coverage limitation**: a page, state or scan that was not scanned, with the verified reason.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The workflow runs once per week on Wednesday and never on a pull request.
- **SC-002**: A production run scans 10 public pages in 2 layouts plus 3 interactive states in both layouts — 26 route/state/viewport scans — and completes in under 5 minutes of job time.
- **SC-003**: The report artifact contains the page table, every finding's rule, severity, WCAG tags, selector, remediation and guidance, the three status groups and the limitations list.
- **SC-004**: Two consecutive scans with unchanged findings keep the same issue number, produce no new-findings notification and preserve each finding's original first-seen date.
- **SC-005**: A fixed finding appears under resolved and is removed from the next stored state; a page that failed to scan keeps its findings open.
- **SC-006**: A scan with no outstanding findings closes an open tracking issue and says so in the issue, summary and report.
- **SC-007**: No PR workflow, PR accessibility test, Playwright configuration, dependency, lockfile, application file or deployment setting changes.
- **SC-008**: The full unit suite, TypeScript check, Spec Kit gate and production build pass locally, and the measured build remains strictly below 495 MiB.

## Assumptions

- The Wednesday schedule (`17 9 * * 3`) is acceptable; the offset avoids GitHub's top-of-the-hour scheduler queue.
- Scans run sequentially against production to keep the load small; the measured 26-scan run took about 49 seconds locally, and the workflow adds dependency and browser installation time.
- The existing `GITHUB_TOKEN` with `issues: write` is sufficient for the tracking issue; no new secret or integration is needed.
- The production site is publicly reachable without authentication for all scanned routes.
- A representative dynamic share link is sufficient for the unbounded `/reveal/[revealId]` route; scanning arbitrary visitor IDs would be unbounded and is not attempted.
- Automated axe rules define only the automatically detectable part of WCAG 2.2 A/AA; human-judgement criteria remain outside the monitor.
- Findings are reported for owner review and approval; corrective work is always a separate, authorized task.
