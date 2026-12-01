# Implementation Plan: DevSkim False-Positive Alert Disposition

**Feature**: `specs/249-devskim-false-positive-disposition/spec.md`
**Branch**: `fix/devskim-false-positive-disposition-20261130`
**Date**: 2026-11-30

## Summary

Complete one narrowly scoped security-maintenance task:

1. Verify the four `DS173237` rows are historical records for source literals already removed from `scripts/test-refresh-docs.js`.
2. Correct the placement of the existing `DS172411` suppression directive on the daily-reset countdown's exact flagged line.
3. Remove the five stale ledger rows while preserving the report structure and automatic append mechanism.

No new suppression family, exception filter, scan exclusion, workflow, dependency or application behaviour is introduced.

## Technical Context

- **Source**: JavaScript component code and Markdown report ledger.
- **Scanner**: Existing Microsoft DevSkim action and its checked-in reporting/suppression pipeline.
- **Runtime**: No Node.js project code or tests are required for the one-line comment-position change.
- **Storage**: `devskim-alerts.md` remains the shared append-only report, with the existing heading and marker.
- **Dependencies**: None added or changed.

## Evidence and Design

### DS173237

The four entries identify `scripts/test-refresh-docs.js` at lines 194, 195, 749 and 768 in the historical scan. The current source constructs synthetic 56-character values at runtime from short seeds instead of storing those values as quoted literals. The current main-branch report update added only the new `DS172411` entry and did not append further `DS173237` rows. The four old ledger records can therefore be removed without suppressing the rule.

### DS172411

The reported operation is `window.setTimeout` with an inline arrow callback and a numeric delay derived from `Date.now()`. The timer does not evaluate a string. Microsoft DevSkim's documented syntax places an inline suppression comment at the end of the line where the issue is detected. The existing directive is moved to that position; no logic or timing changes.

### Preservation

- Keep the scanner's default rules, scan paths, triggers, permissions and action version.
- Keep the suppression helper and its allowlists unchanged.
- Keep the SARIF replay and upload path unchanged.
- Keep all executable tokens in the daily-reset component unchanged; only the comment position changes.
- Preserve the ledger's heading, explanation and append marker.

## QA and Verification

The changed component path remains subject to the existing fail-closed Visual QA classifier, so both existing Playwright shards remain required. The existing OpenNext build applicability workflow also determines build requirements from the complete change set. The PR-triggered DevSkim pipeline must prove the corrected inline directive is honoured and that suppression tests plus real-SARIF replay pass.

Local repository tests and builds are not claimed: the available workspace does not have the repository's required Node.js 26.x runtime or a checked-out working tree. PR-triggered results are reported as pending until actually observed.

## Risks

- If DevSkim still reports the timer after the directive is moved to the documented end-of-line position, the PR scan will expose that result; it must not be called resolved without the scanner evidence.
- Existing GitHub Code Scanning alert status is not directly asserted here. The next `main` scan after merge is the authoritative closure evidence.
