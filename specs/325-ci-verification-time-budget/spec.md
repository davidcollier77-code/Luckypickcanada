# Feature Specification: 15-minute PR verification budget

**Feature Branch**: `freebuff/4191a97d6c08e0e883909e99`

**Created**: 2026-12-20

**Updated**: 2026-12-20 — six-shard per-project follow-up

**Status**: Implemented; verification in progress

**Input**: Owner request (2026-12-20): reduce Luckypickcanada pull-request CI verification from its excessive waiting time to a decisive result within 15 minutes under normal GitHub runner availability without compromising safety, correctness, coverage, exact-head evidence, protected-file/scope/governance assurance, or the six checker categories.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - A legitimate non-rendering, non-build change avoids expensive work (Priority: P1)

A pull request that changes only reviewed maintenance scripts, unit tests under `__tests__/`, or documentation/spec artifacts does not trigger a production build, OpenNext validation or Playwright browser shards. The always-required Application Verification still runs the full unit suite, QA-checker tests, docs-refresh regression tests and TypeScript check. Any unknown script, application path, style, asset, visual test or build configuration still requires the corresponding checks.

**Why this priority**: Run `50598216601` (PR #2216, Spec 324) changed `scripts/bootstrap-node.sh`, `__tests__/bootstrap-node.test.js`, Spec Kit artifacts and `.specify/feature.json`. The trusted visual selector still treated the script as a rendering path, selected all 27 Playwright specs, ran both browser shards (shard 1 22.5 min, shard 2 cancelled at the 25-minute timeout) and the cinematic job, and `Validate OpenNext Repair` run `50598216616` ran the build, OpenNext and Wrangler validation for a script no application or build file imports.

**Independent Test**: Run the real visual classifier, selector, and build/visual applicability classifier on reviewed scripts and nested `__tests__/` files and confirm `visual_required=false` and `build_required=false`; run the same tools on an unknown script and a UI change and confirm both checks remain required.

**Acceptance Scenarios**:

1. **Given** a change set containing only exact reviewed maintenance scripts, **When** visual and build applicability are classified, **Then** both checks are reported not applicable.
2. **Given** a change set containing any `__tests__/` unit test, helper or fixture, **When** visual applicability is classified, **Then** visual QA is not required while Application Verification still runs the Vitest suite.
3. **Given** a new or unknown `scripts/` path, **When** applicability is classified, **Then** both build and visual QA remain required (fail-closed).
4. **Given** a reviewed script plus a UI component or stylesheet change, **When** applicability is classified, **Then** both build and visual QA remain required.

---

### User Story 2 - Full Playwright coverage completes inside the 15-minute budget (Priority: P1)

A rendering-affecting pull request runs the complete applicable Playwright suite across six parallel shards, with the cinematic suite still isolated on its own single-worker runner. Every spec file, every required project and every assertion remains covered. The redundant three-project repetition of `lucky-meter-responsive-composition.spec.ts`, which sets its own explicit viewport in every test, is removed from normal runs without dropping any viewport; the spec adds self-contained mobile-emulated context checks and opt-in capture mode still runs the file in every project so project-specific evidence captures are preserved.

**Why this priority**: The committed 26-spec worker-time total is about 4,931,000 ms (82 minutes; excluding cinematic). With two shards and two workers per runner the recorded full green run `50252240934` took 21.2 minutes (shard 1) and 22.5 minutes (shard 2) from job start, and shard 2 was cancelled at 25 minutes in run `50598216601`. Doubling the independent shard count doubles concurrency on separate runners while keeping the proven two-worker limit on each four-vCPU runner.

**Independent Test**: Run the shard planner with `--shards 6` and two-worker makespan simulation against the committed per-project green weights and assert exact single assignment of all discovered specs with a makespan balance ratio below 1.1; assert the visual workflow schedules six shards, excludes the cinematic spec from the regular shards exactly once, and still runs the cinematic job once on its own runner. Assert `playwright.config.ts` runs the responsive composition spec only in the desktop project outside capture mode while every explicit viewport in that file remains present, and that capture mode re-includes it in every project.

**Acceptance Scenarios**:

1. **Given** all discovered specs and committed weights, **When** planned into six shards, **Then** every spec is assigned to exactly one shard, none is dropped or duplicated, and estimates balance within 1.1.
2. **Given** a rendering-affecting pull request, **When** Visual QA runs, **Then** the four required regular shard jobs run concurrently and the cinematic suite runs once on its dedicated single-worker job only when required.
3. **Given** the responsive composition spec, **When** Playwright runs normally, **Then** it runs once and still exercises 1440, 820, 844, 390 landscape, 320, 360, 390, 412 and 430 widths, plus self-contained mobile-emulated 390 and 412 px contexts; opt-in capture mode still runs it in every project for project-specific evidence captures.

---

### User Story 3 - Owner receives a truthful decision within 15 minutes (Priority: P1)

The consolidated PR Verification Report and the Verification Integrity audit stop waiting after a bounded 13.5-minute window inside a 15-minute job budget. If applicable checks have settled, the report describes settled current-head evidence. If any check is still running, missing, cancelled, stale or incomplete at the deadline, it stays `PENDING`/`NOT RUN`/`FAILED` and is never described as passed. Browser, application and cinematic job timeouts stay generous so valid work is not killed by the reporting deadline.

**Why this priority**: Report workflow run `50598216634` waited 25 minutes 27 seconds and then published FAILED after shard 2 was cancelled. The previous reporting job allowed 35 minutes and the integrity audit 40 minutes (with a 1,800-second wait), holding the owner result far past 15 minutes even though application verification takes about 90 seconds and the reworked browser suite is projected around 12 minutes.

**Independent Test**: Run the workflow-contract and wait-loop tests: assert both trusted workflows use `--wait-seconds 810`, poll every 10 seconds and have `timeout-minutes: 15`; assert the six distinct Visual QA shard names are all required and a pending, missing or cancelled required/conditional check is never reported passed; assert Verification Integrity remains strictly head-bound with no `workflow_run` trigger or `checks: write` while PR Verification Report keeps its non-cancelling report-comment refresh, and the wait exits at its deadline with honest evidence.

**Acceptance Scenarios**:

1. **Given** a current head whose applicable checks settle within the budget, **When** the wait runs, **Then** it returns as soon as blocking checks settle and the report describes their exact-head results.
2. **Given** a check that is still running or never created at the deadline, **When** the wait expires, **Then** the audit returns NOT VERIFIED with PENDING/NOT RUN and the report publishes a truthful result without claiming a pass.
3. **Given** a rendering change, **When** the visual workflow runs, **Then** the six shards count as required checks and any failed, cancelled or pending shard blocks the browser group.
4. **Given** any workflow change, **When** tests run, **Then** all six checker categories, exact-head binding, protected-file authorization, scope approvals and governance checks remain intact.

---

### Edge Cases

- A changed script is not on the exact reviewed allowlist (including `scripts/measure-performance.mjs`, a renamed path or a new file): both build and visual QA stay required.
- A mixed PR contains a reviewed script plus an unmapped UI path or visual test: the selector's existing fail-closed fallback still selects every spec and requires the cinematic suite.
- `tests/visual/shard-plan.json` is missing, invalid or stale: the planner still degrades to equal weights and never drops a spec.
- A shard receives no selected specs after subset selection: it reports `spec_count=0` and skips dependency install, Chromium, build and Playwright execution.
- A PR changes selection inputs (`tests/visual/impact-map.json`, `select-visual-specs.mjs`, `plan-playwright-shards.mjs`): cinematic remains required as before.
- A change to `playwright.config.ts` still requires visual QA and is mapped to the full suite.
- GitHub runner queueing or a runner outage delays job start beyond the 13.5-minute wait: the report publishes an honest incomplete result at the deadline; it never claims a pass. If upstream checks finish later, PR Verification Report refreshes only its sticky comment; no default-branch `workflow_run` is claimed to rewrite the closed head check.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Visual applicability MUST treat only exact reviewed maintenance scripts and all paths under `__tests__/` as non-rendering, mirrored exactly in `classify-visual-changes.sh` and `select-visual-specs.mjs`.
- **FR-002**: Build applicability MUST exempt the same exact reviewed maintenance scripts in `pr_applicability.py`; unknown scripts and all build-affecting paths MUST keep the build required.
- **FR-003**: The reviewed script allowlist MUST cover only existing reviewed maintenance/tooling/test/diagnostic scripts and MUST NOT use a `scripts/**` wildcard; new or unknown scripts MUST fail closed in every classifier.
- **FR-004**: Visual QA MUST run Playwright in six regular shards (`Visual QA (shard 1/6)` through `(shard 6/6)`), each with two workers, assigning every discovered spec to exactly one shard, planning per-project task durations with a two-worker longest-processing-time makespan estimate, and excluding the cinematic spec exactly once.
- **FR-005**: The cinematic Lucky Meter suite MUST remain a separate single-worker job and MUST stay required whenever the selection or trusted audit requires it.
- **FR-006**: `lucky-meter-responsive-composition.spec.ts` MUST run once outside opt-in capture mode while preserving every explicit viewport it tests and self-contained mobile-emulated layout coverage; capture mode MUST keep producing project-specific evidence captures in every project; no assertion or viewport may be removed.
- **FR-007**: `tests/visual/shard-plan.json` and the shard planner MUST use six shards with per-project green-run weights (`version: 2`, `shards: 6`, `workers: 2`) and no silent coverage loss; `update-playwright-shard-plan.mjs` MUST emit per-project medians, skip failed rows and emit six shards; `summarize-playwright-timings.mjs` MUST exclude failed attempts from durations and name retried tests.
- **FR-008**: The consolidated report MUST recognize and display all six regular shard results and the cinematic result inside QA Checker; the install-timing reporter MUST support the six shard names and retain historical two- and four-shard compatibility.
- **FR-009**: Verification Integrity and PR Verification Report MUST bound their current-head wait to 810 seconds with a 10-second poll interval inside a 15-minute job timeout; they MUST NOT wait 1,560/1,800 seconds or use 35/40-minute job budgets. Verification Integrity MUST remain strictly head-bound to `pull_request_target` and owner-approval comment events with no `workflow_run` trigger and no `checks: write` permission, because a default-branch refresh cannot update a closed PR-head check and a shared cancellation group could cancel the head-bound audit; late upstream completions MAY refresh only the sticky report comment through the existing non-cancelling PR Verification Report path, without weakening the owner-only comment gate or comment-run concurrency isolation.
- **FR-010**: Application Verification, Visual QA shard and cinematic job timeouts MUST remain generous (25, 25 and 20 minutes) so valid work is not killed by the reporting deadline.
- **FR-011**: Incomplete, pending, cancelled, skipped, stale or missing checks MUST never be reported as passed; the audit MUST require all six distinct Visual QA shard checks and keep exact-head SHA binding and fail closed.
- **FR-012**: All six checker categories MUST remain exactly as defined in `PR_SUBMISSION.md`, with every existing security, scope, protected-file, governance and dependency assurance preserved.
- **FR-013**: The production build MUST keep the strict `< 495 MiB` limit and no production application code, dependencies or paid CI infrastructure may be added.
- **FR-014**: Every checker-criterion change MUST be documented with its purpose, current scope/inefficiency, revised scope, equivalent-or-stronger protection rationale and regression tests, both in this Spec Kit feature and in `PR_SUBMISSION.md`.
- **FR-015**: Regression tests MUST prove that reviewed non-rendering/non-build changes skip unnecessary build and browser work while unknown/uncertain and genuinely affecting changes still trigger the appropriate checks, and that six-shard/15-minute wait behavior stays intact.
- **FR-016**: The task MUST follow Spec Kit stages specify → plan → tasks → implement and open one regular, non-draft, open, unmerged PR with truthful measured before/after timing evidence.

- **FR-017**: The heavy Resonance Card spec MUST be split into a shared helper and three spec files while preserving all 12 tests, assertions, projects and viewports; the shared share-preview helper MUST tolerate one bounded retry only for the explicit `timeout` error code without removing any visibility or image-size assertion, and compact timing artifacts MUST upload on every run while bulky reports remain failure-only.

### Constraints

- No production behaviour or unrelated application code changes.
- No new dependencies, no paid CI, no weakening of security or coverage thresholds.
- No broad path exemptions; unknown paths stay fail-closed.
- No removal of the cinematic job, its single-worker isolation or its coverage.

## Key Entities

- **Applicability classifiers**: trusted Bash visual classifier, JS spec selector, Python build/visual applicability module.
- **Playwright sharding**: workflow matrix, shard planner, committed weights, Playwright project configuration.
- **Verification reporting**: trusted audit script, consolidated report renderer, report/audit workflows, install-timing reporter.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A reviewed-script-only or `__tests__/`-only change requires neither the production build nor Visual QA, while an unknown script or UI change still requires them.
- **SC-002**: A full rendering-change verification run completes all six regular Visual QA shards and the cinematic job, with green results when the code is correct, in materially less wall-clock time than the recorded 21–25 minute two-shard runs; measured after durations are recorded in the PR handoff.
- **SC-003**: The report and integrity workflows have a clearly enforced 15-minute maximum budget with an 810-second wait and 10-second polling, and publish truthful NOT RUN/FAILED/PENDING states when evidence is incomplete at the deadline.
- **SC-004**: All six checker categories remain present and unchanged in name and responsibility; protected-file, scope, governance, dependency and exact-head checks are intact.
- **SC-005**: Regression tests cover classifier allowlist/unknown fail-closed behavior, six-shard per-project coverage and balance, viewport deduplication with explicit viewport retention, report/audit deadlines and truthful incomplete evidence.
- **SC-006**: The complete diff contains only the authorized workflow, script, config, test, Spec Kit and governance-documentation changes, with measured before/after timings in the PR.

## Assumptions

- Normal GitHub-hosted `ubuntu-latest` runner availability; external queue latency cannot be eliminated by repository configuration.
- Six shards plus cinematic, application verification and other PR workflows remain within GitHub's concurrent-job capacity.
- Two Playwright workers per four-vCPU runner remains the proven safe concurrency limit.
