# Tasks: Accessibility monitor error-document and HTTP-error scan rejection

**Input**: Design documents from `specs/311-accessibility-monitor-error-scan-rejection/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — regression tests exercise the real scanner/navigation path with only Playwright/axe mocked at the boundary, and live production validation verifies the branch scanner with issue sync disabled.

## Phase 1: Setup and context

- [x] T001 Read `AGENTS.md`, `PR_SUBMISSION.md`, `.docs/manifest.json`, selected `.freebuff/` groups (`testing`, `troubleshooting`) and task-relevant `.docs/` references; read and health-check all four Memory Bank files; inspect issue #2191 evidence and the completed `specs/248-weekly-accessibility-monitoring/` artifacts without modifying them.
- [x] T002 Inspect `.github/scripts/accessibility-monitor/scan.mjs`, `index.mjs`, `findings.mjs`, `pages.mjs`, `__tests__/accessibility-monitor.test.js`, the accessibility-monitor workflow and the applicable QA checker requirements; confirm the active feature is 310 and choose feature identifier 311.
- [x] T003 Write `specs/311-accessibility-monitor-error-scan-rejection/spec.md`, update `.specify/feature.json`, and write `plan.md` and `tasks.md` before implementation.

## Phase 2: Scanner correction

- [x] T004 Update `navigate()` in `.github/scripts/accessibility-monitor/scan.mjs` to capture the final `page.goto()` response on every attempt, preserve the existing single retry for retryable navigation errors, and fail the scan with a reason containing status and URL when the final HTTP status is 400 or higher.
- [x] T005 After navigation settles, detect the actual `#__next_error__` element in the rendered DOM and fail the scan with a reason identifying the Next.js error document and URL even when HTTP status is 200; keep both checks before `applyState()` and `AxeBuilder`, and preserve the existing failed-scan result shape with empty `violations`.
- [x] T006 Confirm no change to valid redirect/normal successful page handling, axe tags/exclusions, page inventory, viewport coverage, workflow schedule/triggers, application/layout/metadata files, dependencies, services, secrets or infrastructure.

## Phase 3: Regression tests

- [x] T007 Add real scanner-path tests to `__tests__/accessibility-monitor.test.js` using module-boundary mocks for Playwright and `@axe-core/playwright`: normal successful page with axe run and summarized violations; HTTP 4xx and 5xx failed scans with status/URL reason, empty violations, axe not invoked and interactive steps not applied; HTTP 200 Next.js `#__next_error__` document failed scan with reason, empty violations and axe not invoked.
- [x] T008 Add retry coverage through the real scanner path: retryable first-attempt navigation error then HTTP 200 scans with two navigations; retry then HTTP 500 fails with the final status and URL; non-retryable navigation error does not retry.
- [x] T009 Add fail-safe comparison coverage: feed real failed scanner results (HTTP 500 and Next.js error document 200) through `collectFindings()`/`diffFindings()` and assert previous findings remain not re-verified and are never resolved or removed.
- [x] T010 Run formatted `pnpm exec vitest run __tests__/accessibility-monitor.test.js` and fix any failures; restore mocks and clear DOM state between tests.

## Phase 4: Live production validation

- [x] T011 Provision the repository's existing Node 26/pnpm/Playwright Chromium tooling as needed and run `node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync --output <temporary directory>` with the branch's corrected code; do not provide issue-sync credentials and do not update or close issue #2191 or edit its stored state.
- [x] T012 Inspect the complete generated report, especially desktop `/lucky-meter`; record whether it scanned the normal page with genuine axe results or reported a real HTTP/Next.js error as a failed scan with its reason. Do not call an incomplete or failed scan clean; do not change rules or omit the route.

## Phase 5: Verification, records and submission

- [x] T013 Run Prettier write/check on changed supported source files, `pnpm exec tsc --noEmit`, focused (and broader where feasible) Vitest, `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=6f978e6420af33a7b736f9dfc620b9757b85f569`, and a production build with measured `.next` + `public` size below 495 MiB if feasible; record exact results and any blockers.
- [x] T014 Add `specs/311-accessibility-monitor-error-scan-rejection/checklists/requirements.md`, update `spec.md` status/verification, update Memory Bank `activeContext.md`, `progress.md` and `techContext.md` with durable verified facts only, and check accumulation in the touched collections.
- [x] T015 Review the complete diff and repository status against applicable QA checker requirements and `PR_SUBMISSION.md`; ensure no unrelated or generated changes remain.
- [x] T016 Commit the change, push the branch, open one regular non-draft PR against `main` with the complete truthful description and QA scope declaration, leave it open and unmerged, and hand off current-head status per `PR_SUBMISSION.md`.
