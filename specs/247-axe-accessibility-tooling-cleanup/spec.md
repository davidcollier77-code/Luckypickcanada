# Feature Specification: Dormant Tooling Removal and Automated Accessibility Auditing

**Feature Branch**: `freebuff/3cf0d3a5d88cba4891355fda`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Remove the 14 dormant development dependencies identified in the completed tooling audit — cssnano, eslint, eslint-config-prettier, eslint-plugin-jest-dom, eslint-plugin-jsx-a11y, eslint-plugin-prettier, eslint-plugin-react, eslint-plugin-react-hooks, eslint-plugin-testing-library, prettier, husky, lint-staged, stylelint and stylelint-config-standard — after reconfirming they remain unused, and remove their orphaned transitive dependencies where the dependency graph permits. Install @axe-core/playwright at a version compatible with the repository's installed Playwright dependencies, let axe-core resolve normally, keep the existing @playwright/test installation and configuration, and fully integrate axe into the existing tests/visual/mobile-accessibility.spec.ts accessibility suite so automated WCAG 2.2 A/AA checks run against the audited visitor routes through the existing desktop, mobile-390 and mobile-412 Playwright projects. Preserve the existing manual accessibility assertions; axe supplements them. Failures must identify the route, rule, impact, affected element and recommended correction. Fix application-owned violations; no blanket exclusions or suppressions, and any unavoidable third-party exclusion must be narrowly scoped, justified and documented. Preserve Playwright configuration, shard planning, visual baselines and QA workflows; Visual QA must run automatically on the PR; no separate workflow, duplicate browser installation or second accessibility scanner. Regenerate pnpm-lock.yaml with Node.js 26.x and pnpm 10.30.3, confirm a frozen-lockfile install, keep Dependabot's weekly npm and GitHub Actions configuration unchanged, preserve security scanning, unit tests, TypeScript checks, production builds, Playwright checks and Cloudflare deployment, complete the Spec Kit stages, keep the production build strictly below 495 MiB, and update the Memory Bank including the superseded owner decision."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The repository installs only tooling that actually runs (Priority: P1)

As the repository owner, I need the fourteen development packages that no script, configuration, workflow or source file uses to be removed from the dependency graph, so that every installed package earns its place, weekly dependency updates stop proposing changes to dead tooling, and the install surface stops carrying unpatched transitive advisories that nothing consumes.

**Why this priority**: The completed tooling audit verified that ESLint, its six companion packages, Prettier, Stylelint with its shared config, Husky, lint-staged and cssnano have no configuration file, no npm script, no workflow step and no code reference anywhere in the repository, and that no such configuration has ever existed on any branch. Keeping them is pure maintenance cost and supply-chain surface.

**Independent Test**: Read `package.json`, `pnpm-lock.yaml`, every npm script, every workflow and every source import, and confirm that none of the fourteen names remains and that nothing that could reference them still exists. Then run a frozen-lockfile install and the full verification script.

**Acceptance Scenarios**:

1. **Given** the current `package.json`, **When** the fourteen declared packages are removed, **Then** no `lint`, `format`, `prepare` or other script, configuration file, workflow step or source import references them.
2. **Given** the regenerated lockfile, **When** it is searched for the removed names and their exclusive transitive branches, **Then** only packages that some remaining tool still needs appear.
3. **Given** the project still pins pnpm 10.30.3 and Node.js 26.x, **When** a frozen-lockfile install runs, **Then** it succeeds and resolves every remaining dependency exactly as committed.

---

### User Story 2 — Accessibility regressions are caught automatically on every pull request (Priority: P1)

As the repository owner, I need the audited visitor routes to be scanned with the axe rule engine against WCAG 2.2 A and AA criteria inside the existing Playwright accessibility suite, so that accessibility regressions fail the existing pull-request verification instead of reaching visitors.

**Why this priority**: The repository has strong hand-written accessibility assertions — one main landmark, uniquely named navigation regions, skip-link focus behaviour, tap-target geometry, a mobile reading-size floor and a visible focus ring on every stop — but no rule-engine sweep. Colour contrast, accessible names, ARIA relationships, form labelling, heading order and duplicate identifiers are not covered by those manual assertions, and the retired `eslint-plugin-jsx-a11y` was never configured to cover them either.

**Independent Test**: Run the accessibility suite across the three configured projects against a local dev server and confirm that every audited route is scanned with the WCAG 2.2 A/AA tag set and reports no violations.

**Acceptance Scenarios**:

1. **Given** the audited routes `/`, `/reveal`, `/crystal-ball`, `/map`, `/about` and `/lucky-meter`, **When** the accessibility suite runs, **Then** each route is scanned for WCAG 2.0, 2.1 and 2.2 Level A and AA rules in every configured project.
2. **Given** a scan that finds a violation, **When** the test fails, **Then** the failure names the route, project, rule identifier, impact, the affected element's target and the rule's documented correction guidance.
3. **Given** the previously existing manual accessibility assertions, **When** the suite runs, **Then** every one of them still executes and asserts the same behaviour.

---

### User Story 3 — Findings are fixed at their source, never suppressed (Priority: P1)

As the repository owner, I need every application-owned violation found by the new audit to be corrected in the application, with no blanket rule exclusions and no suppression of legitimate findings, so that the new gate is meaningful from its first run.

**Why this priority**: A scanner that is enabled with broad exclusions provides false assurance. The owner explicitly required correction of application-owned violations and a narrow, justified, documented exclusion only where a third-party widget makes a rule impossible to satisfy.

**Independent Test**: Review the rule set actually requested, the exclusion list and the application diff; confirm that each exclusion names a specific third-party element and the reason, and that no rule was disabled globally.

**Acceptance Scenarios**:

1. **Given** a violation caused by application markup, styling or content, **When** the audit reports it, **Then** the application is corrected and the rule stays enabled.
2. **Given** a third-party widget whose internal document the site cannot control, **When** an exclusion is unavoidable, **Then** it is limited to that widget's element, documented next to the audit, and does not disable the rule for the rest of the page.

---

### User Story 4 — Every existing protection keeps working (Priority: P2)

As the repository owner, I need the dependency and test changes to leave Dependabot, security scanning, unit tests, the TypeScript check, the production build, Visual QA sharding, the committed visual baselines and the Cloudflare deployment exactly as they are.

**Why this priority**: These are the repository's verification and deployment gates. A cleanup that quietly weakens one of them would cost far more than the dormant packages it removes.

**Independent Test**: Review the complete diff and confirm it contains only the dependency manifest, the regenerated lockfile, the accessibility suite, the Spec Kit records, the feature pointer and the Memory Bank, plus any narrowly scoped application correction; then run the full verification script and confirm the production build stays below the size cap.

**Acceptance Scenarios**:

1. **Given** the changed `package.json`, **When** the existing applicability classifier evaluates it, **Then** Visual QA remains required for the pull request rather than being skipped.
2. **Given** the existing Playwright configuration and shard plan, **When** the diff is reviewed, **Then** neither is modified, so spec discovery, shard assignment and baseline comparison are unchanged.
3. **Given** the Dependabot configuration, **When** the diff is reviewed, **Then** the weekly npm and GitHub Actions entries are byte-identical.

### Edge Cases

- **A third-party widget inside the page.** The Turnstile challenge renders a cross-origin frame the site cannot modify; any rule that would only be satisfiable inside that document must not fail the page, and any exclusion must be scoped to that element.
- **Animated or lazily revealed content.** The audit scans the state a visitor first sees; content that appears only after an interaction stays outside the scan rather than being forced open and altering behaviour.
- **The dev-server refresh race.** The existing route loader tolerates one `net::ERR_ABORTED` navigation when `next dev` pushes a Fast Refresh reload; the audit must reuse that loading path so the same race cannot be mistaken for an accessibility failure.
- **A route added later.** A new visitor route that is not added to the audited list is not silently scanned; the list is the single source of route coverage and is asserted non-empty.
- **The same rule failing in all three projects.** Each project reports its own result, because a contrast or target-size failure can be viewport-specific.
- **A rule the site intentionally departs from.** Intentional departures are corrected rather than disabled; the audit requests the full A/AA tag set and disables no rule.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The fourteen audited packages (`cssnano`, `eslint`, `eslint-config-prettier`, `eslint-plugin-jest-dom`, `eslint-plugin-jsx-a11y`, `eslint-plugin-prettier`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-testing-library`, `prettier`, `husky`, `lint-staged`, `stylelint`, `stylelint-config-standard`) MUST be absent from `package.json`.
- **FR-002**: Their orphaned transitive dependencies MUST leave the lockfile, while every package another remaining tool needs MUST stay.
- **FR-003**: `@axe-core/playwright` MUST be installed at a release whose peer requirement the installed `@playwright/test` satisfies, and its `axe-core` dependency MUST resolve normally rather than being pinned or overridden.
- **FR-004**: The existing `@playwright/test` installation, the Playwright configuration, the shard planner, the committed shard weights and the visual baselines MUST remain unchanged.
- **FR-005**: The audit MUST run inside the existing accessibility suite and therefore inside the existing Visual QA shards, with no new workflow, no second browser installation and no additional accessibility scanner.
- **FR-006**: Every audited visitor route (`/`, `/reveal`, `/crystal-ball`, `/map`, `/about`, `/lucky-meter`) MUST be scanned in the `desktop`, `mobile-390` and `mobile-412` projects.
- **FR-007**: The audit MUST request the WCAG 2.0, 2.1 and 2.2 Level A and AA rule tags, and MUST NOT disable a rule globally.
- **FR-008**: A failure MUST report the route, the Playwright project, the rule identifier, the impact, the affected element's target selector, the element's failure summary and the rule's documented correction guidance.
- **FR-009**: Every existing manual accessibility assertion MUST be preserved and MUST keep asserting the same behaviour.
- **FR-010**: Application-owned violations MUST be corrected in application source; any exclusion MUST be limited to a named third-party element, justified and documented beside the audit.
- **FR-011**: `pnpm-lock.yaml` MUST be regenerated with Node.js 26.x and pnpm 10.30.3, and a frozen-lockfile install MUST succeed against it.
- **FR-012**: Dependabot's weekly `npm` and `github-actions` configuration MUST remain unchanged, as MUST every workflow, security scanner and deployment setting.
- **FR-013**: The full unit suite, the TypeScript check, the Python checker suites and the production build MUST pass, and the measured production build MUST stay strictly below 495 MiB.
- **FR-014**: The Spec Kit artifacts MUST be present in the pull request's diff, and the Memory Bank MUST record the cleanup, the audit integration and the superseded earlier owner decision.

### Key Entities

- **Audited route**: a visitor-facing path in the accessibility suite's route list, scanned in every configured project.
- **Accessibility violation**: one axe rule failure with an identifier, impact level, help text, help URL and one or more affected element targets.
- **Third-party exclusion**: a narrowly scoped selector for a widget whose internal document the site does not control, with its justification recorded next to the audit.
- **Dependency graph entry**: a package version and its dependents in the committed lockfile.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero of the fourteen removed package names appear in `package.json` or `pnpm-lock.yaml`.
- **SC-002**: All six audited routes report zero WCAG 2.2 A/AA violations in all three projects — eighteen route-and-viewport combinations.
- **SC-003**: A seeded violation produces a failure message containing the route, project, rule identifier, impact, element target and correction guidance.
- **SC-004**: A frozen-lockfile install, the full unit suite, the TypeScript check, the Python checker suites and the production build all succeed, with the measured build strictly below 495 MiB.
- **SC-005**: The diff outside `specs/`, `memory-bank/` and `.specify/feature.json` contains only `package.json`, `pnpm-lock.yaml`, the accessibility suite and any narrowly scoped application correction required by a discovered violation.

## Assumptions

- The audit uses first-visit page state, matching what the existing accessibility suite already inspects; it does not open dialogs, menus or modals, so it cannot change behaviour.
- The audited route list already covers every visitor-facing page the repository treats as audited; adding routes later is a normal extension of the same list.
- The Turnstile widget is the only cross-origin embedded control in the audited pages, so at most one narrowly scoped third-party exclusion is needed.
- axe-core's rule set for the requested tags is accepted as the definition of automatically detectable WCAG 2.2 A/AA conformance; the audit does not claim to cover rules that require human judgement.
- The repository's Node.js 26.x and pnpm 10.30.3 pins are available to the implementing environment, because the lockfile must be regenerated with exactly those versions.
