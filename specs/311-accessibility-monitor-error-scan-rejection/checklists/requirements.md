# Requirements Checklist: Accessibility monitor error-document and HTTP-error scan rejection

**Purpose**: Confirm the specification is complete, testable and aligned with repository governance.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)
**Review Ownership**: Reviewer-owned requirements-quality review.

## Scope and evidence

- [x] The defect is tied to Accessibility Monitor run 3 and issue #2191: `document-title` and `html-has-lang` target `#__next_error__` on desktop `/lucky-meter`, while mobile reported zero findings and the normal route provides metadata and `lang="en-CA"`.
- [x] The specification states that the underlying runtime cause of the one-off error document is not established and does not invent one.
- [x] The scanner defect is identified in `.github/scripts/accessibility-monitor/scan.mjs`: `navigate()` discards `page.goto()`'s response and never checks the rendered DOM for `#__next_error__` before axe.
- [x] The corrective scope is limited to the scanner, its regression tests, Spec Kit artifacts and Memory Bank records.

## Requirements quality

- [x] HTTP status 400 or higher on the final main-document response (including after retry) is a failed scan with status and URL in the reason.
- [x] The actual `#__next_error__` element in the settled rendered DOM is a failed scan even when HTTP status is 200.
- [x] Both rejections happen before interactive-state steps and before `AxeBuilder`; axe never runs on a rejected document.
- [x] Failed scans return the existing failed-scan shape with identity, reason, duration and empty `violations`.
- [x] Existing retry behaviour for retryable navigation errors and normal successful page/valid redirect handling are preserved.
- [x] Fail-safe comparison keeps previous findings not re-verified when a scan fails; tests prove this with real failed scanner results.

## Scope and preservation

- [x] Regression tests exercise the real scanner/navigation path, not a duplicate helper; only Playwright/axe are mocked at the module boundary.
- [x] Tests cover a normal page, HTTP 4xx and 5xx responses, HTTP 200 Next.js error document, axe run/omission, retry behaviour and fail-safe comparison.
- [x] No Lucky Meter components, page metadata, layouts, global error UI (`app/global-error.js`), axe rules/exclusions, page inventory, viewport coverage, weekly schedule, workflow triggers, dependencies, services, secrets or infrastructure changes are included.
- [x] Completed artifacts in `specs/248-weekly-accessibility-monitoring/` are not altered.
- [x] Live production validation uses branch code with `--no-issue-sync` and a temporary output directory; it does not update or close issue #2191 or edit its stored state, and the complete report (especially desktop `/lucky-meter`) is reviewed without calling incomplete scans clean.
- [x] The feature uses the next valid identifier after active feature 310: `specs/311-accessibility-monitor-error-scan-rejection/`.
