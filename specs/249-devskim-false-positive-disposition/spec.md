# Feature Specification: DevSkim False-Positive Alert Disposition

**Feature Branch**: `fix/devskim-false-positive-disposition-20261130`
**Created**: 2026-11-30
**Status**: Implemented — source and ledger changes prepared; PR verification pending
**Input**: Owner request to resolve the five findings currently recorded in `devskim-alerts.md` without weakening security scanning or changing site behaviour.

## Problem Statement

The root DevSkim ledger contains four historical `DS173237` errors and one `DS172411` note. The entries need individual dispositions. A scanner finding must not be called a vulnerability merely because its rule matched, and a ledger row must not be removed without evidence that the corresponding finding has been corrected or properly suppressed.

The four `DS173237` entries point to long hexadecimal literals in `scripts/test-refresh-docs.js`. Those literals were already replaced with generated synthetic fixture values. The current main-branch report update added no new `DS173237` rows, confirming that those four old entries are stale.

The `DS172411` entry points to the shared daily-reset countdown's `setTimeout`. The callback is a local arrow function and its delay is numeric, derived from `Date.now()`; no request value or string is evaluated. The existing suppression marker was placed before the call, while DevSkim's documented inline-suppression format places the comment at the end of the flagged source line. The placement is corrected without changing executable code.

## User Scenarios & Testing

### User Story 1 — The ledger contains only current, distinct findings (Priority: P1)

As the repository owner, I need historical findings removed only after source evidence shows they no longer occur, so the ledger reflects actionable findings rather than carrying resolved alerts indefinitely.

**Independent Test**: Inspect all five current rows, verify each source location and its disposition, and confirm that the ledger heading, explanatory text and append marker remain intact.

### User Story 2 — A safe timer is documented without weakening the scanner (Priority: P1)

As the repository owner, I need the numeric-delay timer callback to retain a narrow, source-local DevSkim suppression, so a false positive does not remain in the report and real string-based timer execution remains detectable.

**Independent Test**: Confirm the callback is callable, the delay is numeric and request-independent, and the DevSkim directive appears at the end of the same flagged source line. The existing DevSkim workflow must run its scanner, suppression tests and real-SARIF replay on the pull request.

## Requirements

- **FR-001**: Preserve all four existing synthetic-token fixture behaviours and do not reintroduce a quoted 30-or-more-character lowercase hexadecimal literal.
- **FR-002**: Remove only the four `DS173237` ledger rows whose source literals have already been replaced and whose subsequent main-branch report did not append new findings for those locations.
- **FR-003**: Keep the countdown callback, numeric delay calculation, timer ownership, timing and cleanup logic unchanged.
- **FR-004**: Place the existing `DS172411` suppression directive at the end of the exact source line containing the reviewed callable timer.
- **FR-005**: Remove the corresponding stale `DS172411` ledger row while retaining the ledger heading, explanation, append marker and automated append workflow.
- **FR-006**: Do not change DevSkim rules, scan globs, workflow triggers, permissions, SARIF processing, global suppression behaviour, dependencies or any application behaviour.

## Edge Cases

- A different timer in the countdown component must not be hidden by a file-wide exception; no file-wide exception is introduced.
- A string argument, opaque callback, request-derived delay or another rule remains outside this finding's disposition.
- The next default-branch scan remains the authoritative evidence that GitHub Code Scanning has closed the historical alerts.

## Assumptions

- The four `DS173237` entries are historical because the synthetic tokens were already replaced on main and the later main-branch report update contains no new entries for that rule.
- The daily-reset timer is safe because its callback is a local function and its delay is computed numerically from the local clock. This does not imply that all uses of `setTimeout` are safe.
- DevSkim's pull-request scan and its existing real-SARIF replay remain the authoritative automated verification for the corrected suppression.
