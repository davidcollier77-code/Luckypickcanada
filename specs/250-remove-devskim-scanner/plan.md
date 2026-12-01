# Implementation plan — remove DevSkim

**Feature**: 250-remove-devskim-scanner
**Date**: 2026-12-01

## Context

DevSkim is a required pull request check whose result is also one of the seven
categories of the consolidated verification report. Removing the scanner
therefore has to unwind three coupled layers at once: the workflow and its
lineage of Python helpers, the required-check contract, and the report's
category contract that `PR_SUBMISSION.md` documents. Anything left behind
becomes either dead code or a permanent NOT RUN.

## Decisions

- **Delete, do not disable.** Commenting out the workflow would leave
  `DevSkim scan and Security upload` in the required list and every pull request
  would fail `Verification Integrity` for a check that can never run.
- **Report goes from seven categories to six.** The DevSkim category owned
  scanning, suppression, SARIF handling and the code-scanning alert accounting.
  With the scanner gone the category has no subject. Its CodeQL-specific alert
  accounting is transferred into QA Checker as supporting security evidence,
  because dropping it would silently lose CodeQL visibility and adding a
  seventh security category would contradict the requested six-category
  contract.
- **Read CodeQL from what it actually publishes.** GitHub's code-scanning
  default setup has no workflow file here; it publishes a check run named
  `CodeQL` from GitHub Advanced Security on the PR head (empirically confirmed
  on this repository). The per-alert detail comes from the open code-scanning
  alert list. Both are required before a clean result is allowed, so the report
  never claims a clean CodeQL result before the evidence exists. `CodeQL` is
  never added to the required-check list.
- **`PR_SUBMISSION.md` is a governance file.** Its category list, its table and
  its handoff checklist are updated to six categories, so the change is declared
  under `governance_changes` and needs the owner's `/approve-governance` digest.
- **Markers are removed, not rewritten.** `/* DevSkim: ignore DS… */` and the
  bare `// DevSkim: ignore DS…` comments are dropped. No expression, delay,
  callback or literal changes; only the comments that suppressed the scanner.
- **Historical records stay.** `specs/`, `.specify/features/` and `artifacts/`
  contain past Spec Kit plans and audit inventories that mention DevSkim. They
  are records, not configuration, and deleting them would rewrite history.
- **Gate scope removal is part of the change.** `verify-speckit-task.sh`
  exempted `chore/devskim-report-update-*` branches from Spec Kit artifacts.
  That branch family can no longer exist, so the scope and its allowlist are
  removed and the self-test's cross-scope case is retargeted to the Spec Kit
  updater branch, which still exists.

## Structure

- Deletions: `.github/workflows/devskim.yml`, `devskim-alerts.md`, four Python
  helpers, two Python suites, `__tests__/devskim-dedup.test.js`.
- Report: `pr_verification_report.py` (category tuple, category function,
  `--alerts`, alert helper), `test_pr_verification_report.py`,
  `.github/workflows/pr-verification-report.yml`,
  `verify_pr_verification_status.py`, `test_verify_pr_verification_status.py`.
- Tests and docs: `verification-applicability.test.js`,
  `checker-suite-workflows.test.js`, `qa-review-comment.test.js`,
  `workflow-action-pins.test.js`, `actions-cache-policy.test.js`,
  `freebuff-verify.test.js`, `freebuff-verify.sh`, `visual-qa.yml`,
  `.github/pull_request_template.md`, `PR_SUBMISSION.md`, `README.md`,
  `spec-kit-gate.yml`, `checker_suite.py`, `review_pr_changes.py`,
  `scripts/verify-speckit-task.sh`, `scripts/test-verify-speckit-task.sh`.
- Markers: `functions/api/oracle.js`, `app/api/oracle/route.js`,
  `app/lib/adaptive-performance.js`, `app/lib/resource-readiness.js`,
  `app/lib/graphics/assets.js`, `app/share-lucky-pick-button.js`,
  `app/lucky-card-share.js`, `components/CosmicEventStage.jsx`,
  `components/daily-reset-countdown.js`, `components/DailyResonance.tsx`,
  `components/LuckyGenerator.tsx`, `app/admin/suggestions/route.test.js`,
  `__tests__/security-payment.test.js`, `__tests__/lucky-reveal-phase3.test.js`,
  `tests/visual/lucky-meter-daily-resonance.spec.ts`.

## Verification plan

- `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` (391 tests).
- Focused Vitest for every touched suite, then the full suite and build through
  `./freebuff-verify.sh`.
- `bash scripts/test-verify-speckit-task.sh` for the gate change.
- `git grep -i devskim` to prove no live reference remains.

## Risks

- A report contract change can break the sticky comment: the count assertion and
  the heading assertion in two suites guard that, and the renderer refuses a
  category mismatch at build time.
- Removing the alert fetch could hide a real CodeQL finding from the report. The
  Security tab still owns it; this trade-off is declared in the specification.
