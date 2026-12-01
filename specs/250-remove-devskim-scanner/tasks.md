# Tasks — remove DevSkim

**Feature**: 250-remove-devskim-scanner
**Date**: 2026-12-01

## Phase 1 — Remove the scanner

- [x] T001 Delete `.github/workflows/devskim.yml` (scan, suppression, SARIF
      upload, ledger updater, notification).
- [x] T002 Delete `devskim-alerts.md`.
- [x] T003 Delete `append_devskim_findings.py`, `summarize_devskim_findings.py`,
      `suppress_devskim_false_positives.py`, `verify_devskim_sarif_replay.py`,
      `test_summarize_devskim_findings.py`,
      `test_suppress_devskim_false_positives.py` and
      `__tests__/devskim-dedup.test.js`.

## Phase 2 — Unwind the contracts

- [x] T004 Remove `DevSkim scan and Security upload` from `REQUIRED_CHECKS`.
- [x] T005 Remove the DevSkim category from `pr_verification_report.py`,
      including `DEVSKIM_CHECK`, `devskim_category`, `_alert_scanner`,
      `--alerts` and the `main()` evidence block.
- [x] T006 Drop the alert fetch, the `--alerts` argument, the `DevSkim`
      `workflow_run` entry and `security-events: read` from
      `pr-verification-report.yml`.
- [x] T007 Renumber the category list, the table and the handoff checklist in
      `PR_SUBMISSION.md` to six categories, and record the CodeQL consequence.
- [x] T008 Update `.github/pull_request_template.md`, `README.md`,
      `freebuff-verify.sh`, `spec-kit-gate.yml`, `checker_suite.py`,
      `review_pr_changes.py` and `visual-qa.yml`.

## Phase 3 — Tests, markers and gate

- [x] T009 Delete the DevSkim tests from `test_pr_verification_report.py`,
      retarget the six-category assertions, and remove the orphaned `--alerts`
      fixture arguments.
- [x] T010 Update `test_verify_pr_verification_status.py`,
      `verification-applicability.test.js`, `checker-suite-workflows.test.js`,
      `qa-review-comment.test.js`, `workflow-action-pins.test.js`,
      `actions-cache-policy.test.js` and `freebuff-verify.test.js`.
- [x] T011 Remove every `DevSkim: ignore DS…` marker and prose mention from
      application, component, test and helper source without changing behaviour.
- [x] T012 Remove the `devskim-report` automation scope and the
      `devskim-alerts.md` allowlist from `verify-speckit-task.sh`, and retarget
      the self-test's cross-scope fixture.

## Phase 4 — Verification

- [x] T013 Python checker suites pass (391 tests).
- [x] T014 Focused Vitest suites pass; full suite and build run through
      `./freebuff-verify.sh`.
- [x] T015 `bash scripts/test-verify-speckit-task.sh` passes.
- [x] T016 `git grep -i devskim` shows no live configuration or source
      reference; historical `specs/`, `.specify/features/` and `artifacts/`
      records are declared as intentionally retained.
