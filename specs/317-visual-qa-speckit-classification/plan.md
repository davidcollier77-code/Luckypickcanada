# Implementation Plan: Visual QA Spec Kit Classification

**Branch**: `317-visual-qa-speckit-classification` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/317-visual-qa-speckit-classification/spec.md`

## Summary

Add an exact two-path non-rendering exception for the reviewed Spec Kit verifier and its regression harness. Keep the Bash classifier and JavaScript selector aligned. Preserve fail-closed behavior for every other script and preserve the selector's full-suite fallback for all-non-rendering input.

## Technical Context

**Language/Version**: Bash 3.2-compatible shell and JavaScript ES modules; repository Node.js 26.x for Vitest.

**Primary Dependencies**: Existing Git, Bash and Vitest tooling only; no dependency changes.

**Storage**: N/A. The test harness's temporary Git repositories are created under the system temporary directory and removed by its EXIT trap.

**Testing**: `__tests__/visual-qa-chromium-cache.test.js` exercises the real Bash classifier; `__tests__/playwright-smart-scheduling.test.js` exercises the exported selector and its fail-closed behavior.

**Target Platform**: GitHub Actions Ubuntu runner and local supported development shells.

**Project Type**: CI classification and test-maintenance change.

**Performance Goals**: A proven Spec Kit-only change must be classified before the browser matrix is scheduled. Visual QA must skip Chromium installation, its browser-suite production build and Playwright jobs. Independent OpenNext build validation remains unchanged and continues to follow its own trusted build-applicability rules.

**Constraints**: Exact-path allowlist only; no general `scripts/**` exemption; no weakening of the browser gate for application, visual test, stylesheet, asset or unknown script changes; no workflow or Playwright configuration edits.

**Scale/Scope**: Two classifier files, two existing regression test files, three Spec Kit feature artifacts and the active feature pointer; no application runtime or production build output changes.

## Constitution Check

- **Single source of truth**: The trusted workflow classifier remains the authority for whether browser QA is applicable. The selector mirrors the same exact paths so mixed rendering PRs do not widen because of these non-rendering paths.
- **Verify before acting**: Both scripts and the current workflow/tests were inspected before the proposed exception.
- **Implementation sequence**: Specify, plan and tasks are maintained in this feature folder before implementation.
- **Protect core systems**: No payment, authentication, database, security, hosting, deployment or secrets changes.
- **Resource conservation**: No new package, runner, external service or paid infrastructure.
- **Testing**: Regression tests prove standalone skip, mixed UI retention, unknown-script fail-closed behavior and selector fallback.
- **Browser preservation**: Playwright remains the required automated browser framework for visual changes. This change only avoids scheduling it when the trusted path classifier proves the PR cannot affect rendered output.

## Project Structure

### Documentation

```text
specs/317-visual-qa-speckit-classification/
├── spec.md
├── plan.md
└── tasks.md
```

### Source and tests

```text
.github/scripts/classify-visual-changes.sh
.github/scripts/select-visual-specs.mjs
__tests__/visual-qa-chromium-cache.test.js
__tests__/playwright-smart-scheduling.test.js
.specify/feature.json
```

**Structure Decision**: Extend the existing two coordinated classifiers and their existing test suites. Do not add a new utility, workflow, browser framework, test file or dependency.

## Complexity Tracking

No constitution violations or new abstractions. The two exact path strings are intentionally duplicated in the classifier and selector because the workflow classifier controls whether the selector runs, while the selector must apply the same evidence when a real rendering path is also present. Regression tests guard their parity.
