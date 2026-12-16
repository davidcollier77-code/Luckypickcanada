# Implementation Plan: Accessibility monitor error-document and HTTP-error scan rejection

**Branch**: `freebuff/8d294ecc1846e9fd093a8e40` | **Date**: 2026-12-16 | **Spec**: `specs/311-accessibility-monitor-error-scan-rejection/spec.md`

**Input**: Feature specification from `specs/311-accessibility-monitor-error-scan-rejection/spec.md`

## Summary

Correct `.github/scripts/accessibility-monitor/scan.mjs` so `navigate()` inspects the final main-document response from `page.goto()` (including the existing retry path) and rejects HTTP status codes of 400 or higher, then checks the settled rendered DOM for the actual `#__next_error__` element and rejects it even on HTTP 200. Both checks run before interactive-state steps and before `AxeBuilder`, so rejected pages return the existing `failed` scan result with empty `violations` and a diagnostic reason. Extend `__tests__/accessibility-monitor.test.js` with real scanner-path regression tests using only module-boundary mocks for Playwright and axe. Validate the corrected scanner against the live production site with `--no-issue-sync` to a temporary output directory. No application, metadata, layout, error UI, axe rule/exclusion, inventory, viewport, schedule, workflow-trigger, dependency, service, secret or infrastructure change.

## Technical Context

- **Language/Version**: JavaScript ESM on Node.js 26.15.0 (repository requires 26.x), pnpm 10.30.3.
- **Primary Dependencies**: Existing `playwright` 1.65.2 and `@axe-core/playwright` 4.14.x; no dependency added.
- **Storage**: None; the live validation uses `--no-issue-sync` and writes only to a temporary output directory.
- **Testing**: Vitest 5.1.2 (jsdom environment) in `__tests__/accessibility-monitor.test.js`; existing pure comparison tests plus new scanner tests with `vi.mock()` at the Playwright/axe boundary.
- **Target Platform**: Weekly GitHub Actions monitor on Node.js 26 against `https://luckypickcanada.ca`.
- **Project Type**: Single Next.js App Router repository; only monitor scripts/tests and Spec Kit/Memory Bank records change.
- **Performance Goals**: No application runtime or build change; monitor scan cost unchanged except rejecting failed navigations earlier.
- **Constraints**: Preserve navigation retry once for retryable errors; preserve redirects/normal pages; do not touch `specs/248-weekly-accessibility-monitoring/`, app code/layouts/metadata, `app/global-error.js`, axe tags/exclusions, page inventory, viewports, workflow schedule/triggers, dependencies, services, secrets or infrastructure; issue #2191 lifecycle remains monitor-owned.
- **Scale/Scope**: One scanner helper (`navigate()`), one test file, Spec Kit feature 311 artifacts, `.specify/feature.json` pointer and Memory Bank updates.

## Constitution Check

- **Single source of truth**: Scanner validation belongs in `scan.mjs`'s `navigate()` path used by every scan job; tests call the real `scanPageInventory()` path and only mock the external Playwright/axe modules; findings comparison remains owned by `findings.mjs`.
- **Verify before acting**: Existing scanner/tests and `.freebuff` testing/troubleshooting references were inspected; live production validation runs with the branch script and `--no-issue-sync`; no runtime cause for run 3 is invented.
- **Implementation sequence**: specify → plan → tasks → implement completed for feature 311.
- **Protect core systems**: No payment, authentication, database, hosting, deployment, secret, workflow, package/lockfile or protected governance configuration changes. No application file changes.
- **Resource conservation**: No new dependency or service; one temporary live report directory; no committed screenshots/captures.

## Project Structure

### Documentation (this feature)

```text
specs/311-accessibility-monitor-error-scan-rejection/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
.github/scripts/accessibility-monitor/scan.mjs   # final-response HTTP status + settled DOM error-document rejection
__tests__/accessibility-monitor.test.js          # real scanner-path regression tests with Playwright/axe boundary mocks
```

### Governance and Memory (this task)

```text
.specify/feature.json
memory-bank/activeContext.md
memory-bank/progress.md
memory-bank/techContext.md
```

**Structure Decision**: Existing single Next.js app; the correction stays in the monitor scanner, its existing unit test file, and the required Spec Kit/Memory Bank records. Historical `specs/248-weekly-accessibility-monitoring/` is not modified.

## Design decisions

### 1. Capture and inspect the final main-document response

- `navigate()` assigns the return value of `page.goto()` to a local `response` on every attempt; after the existing try/catch retry path, `response` is the final attempt's response.
- The retry condition (`ERR_ABORTED|Timeout|net::ERR_`), `waitForLoadState('domcontentloaded')` catch, single retry and timeout/wait options stay unchanged. HTTP error responses do not throw from `page.goto()` and therefore are not retried; they are inspected after navigation.
- `const status = response?.status?.();` and `const finalUrl = response?.url?.() || url;`. If `status >= 400`, `navigate()` throws `Navigation returned HTTP <status> for <finalUrl>.` The thrown error is caught by `scanJob()` and converted to the existing failed-scan shape with `reason`, `durationMs`, identity and `violations: []`.
- Valid redirects keep working because Playwright returns the final response and URL after redirects; 2xx/3xx final responses do not fail.

### 2. Detect the Next.js error document after settle

- After the existing `document.fonts?.ready` wait and `SETTLE_MS` delay, `navigate()` evaluates a DOM predicate for `#__next_error__` (`document.querySelector(selector) !== null`) in the page.
- If present, `navigate()` throws `Navigation rendered the Next.js error document #__next_error__ for <finalUrl>.` This happens even when the final HTTP response was 200.
- A DOM evaluation failure propagates (fail closed) rather than silently continuing to axe. Both failures happen inside `navigate()`, before `applyState()` and before `new AxeBuilder(...)`, so axe never runs on a rejected document.

### 3. Regression tests on the real scanner path

- `__tests__/accessibility-monitor.test.js` imports `scanPageInventory` from the real scanner module. `vi.mock('playwright')` supplies a fake browser/context/page chain; `vi.mock('@axe-core/playwright')` supplies a fake builder that records `withTags`, `exclude` and `analyze` calls. No scanner helper is duplicated.
- The fake `page.evaluate` executes the real predicate against the jsdom document, so the `#__next_error__` check uses the production DOM detection function. Tests clear `document.body` before/after each case.
- Cases cover: normal HTTP 200 page without the marker (axe runs and violations are summarized; tags/exclusion unchanged); HTTP 4xx and 5xx responses (failed, reason has status and URL, empty violations, axe not called, interactive steps not applied); HTTP 200 Next.js error document (failed, reason identifies `#__next_error__` and URL, axe not called, steps not applied); existing retry path (retryable first error then 200 scans with two goto calls; retry then HTTP 500 fails with final status; non-retryable error is not retried); and fail-safe comparison (real failed scanner results for HTTP 500 and error document feed `diffFindings()` and keep previous findings unverified, never resolved).
- `afterEach` calls `vi.restoreAllMocks()` and clears the DOM to satisfy mock-restore and isolation expectations.

### 4. Live production validation

- After the implementation and tests pass, run `node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync --output <temporary directory>` with the branch code and the repository's installed Playwright/Chromium and axe tooling.
- Do not set issue-sync environment variables or invoke any issue write. Read the complete `report.md`/`report.json`, especially desktop `/lucky-meter`, and record whether it scanned the normal page with genuine axe results or reported a real HTTP/Next.js error as a failed scan with its reason. Do not call an incomplete or failed scan clean; do not change rules/routes to get a clean result.

## Verification plan

- `pnpm exec prettier --write` then `--check` on changed supported source/configuration files (`__tests__/accessibility-monitor.test.js`; Markdown/JSON are not in Prettier's supported changed-source scope unless needed — check the configured formatter result before claiming).
- Focused Vitest on `__tests__/accessibility-monitor.test.js`, then broader suite if feasible.
- `pnpm exec tsc --noEmit`.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=6f978e6420af33a7b736f9dfc620b9757b85f569`.
- Production build only if needed/authorized; measure `.next` + `public` and confirm strictly below 495 MiB.
- Live production monitor run with `--no-issue-sync` and temporary output; inspect complete report.

## Verification record

Recorded on 2026-12-16 in the local Freebuff workspace:

- Prettier write/check on `.github/scripts/accessibility-monitor/scan.mjs` and `__tests__/accessibility-monitor.test.js`: PASS.
- Focused Vitest (`__tests__/accessibility-monitor.test.js`): 42 tests PASS (11 new scanner-path tests).
- Full Vitest (`pnpm exec vitest run --maxWorkers=8`): 163 files / 2,024 tests PASS.
- `pnpm exec tsc --noEmit`: PASS.
- Production build `pnpm build`: PASS; `.next` 401,803,247 bytes + `public` 36,831,969 bytes = 438,635,216 bytes (418.32 MiB including `.next/cache`), strictly below 495 MiB.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=6f978e6420af33a7b736f9dfc620b9757b85f569`: PASS (whitespace, Spec Kit task artifact gate, Python QA checker suites).
- Live production validation with branch code, `--no-issue-sync` and output `/tmp/a11y-monitor-311` (no issue-sync credentials): exit 0; 10 pages, 26 scans, 26 `scanned`, 0 failed, 0 skipped, 0 findings. Complete report reviewed; desktop `/lucky-meter` scanned the normal page with 0 genuine axe violations in 6920 ms; mobile-390 `/lucky-meter` scanned with 0 violations in 6368 ms. No tracking issue was updated (`issueUrl: null`); issue #2191 remained open and unchanged.
- Limitation: the healthy live site exercised the normal-page path; HTTP error and `#__next_error__` rejection are proven by the deterministic regression tests rather than by inducing errors against production.

## Complexity Tracking

No constitution violations. One scanner helper changes, one test file extends, and required Spec Kit/Memory Bank records are added/updated.
