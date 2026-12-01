# Remove DevSkim from the repository

**Feature**: 250-remove-devskim-scanner
**Date**: 2026-12-01
**Status**: implemented (amended 2026-12-01: CodeQL evidence moves into QA Checker)

## Problem

DevSkim runs as a first-class repository check: `.github/workflows/devskim.yml`
scans on pull requests, on `main`, on a weekly schedule, uploads SARIF to the
Security tab, appends findings to the tracked `devskim-alerts.md` ledger through
an automation pull request, and owns one of the seven categories of the
consolidated PR verification report. The owner has decided the scanner is no
longer wanted, so every part of it must go: the workflow, the tracked ledger,
the six Python helpers that summarise, suppress, append and replay its SARIF, its
tests, the inline suppression markers it required in application and test source,
the required-check entry that made it mandatory for every pull request, and the
report category that presented its result.

A partial removal would be worse than none: a required check with no workflow
would report NOT RUN forever and block every pull request.

## Requirements

- FR-001: `.github/workflows/devskim.yml` and `devskim-alerts.md` are deleted.
- FR-002: the DevSkim Python helpers (`append_devskim_findings.py`,
  `summarize_devskim_findings.py`, `suppress_devskim_false_positives.py`,
  `verify_devskim_sarif_replay.py`) and their suites are deleted, together with
  the Vitest suite that exercised the append-only ledger.
- FR-003: `DevSkim scan and Security upload` is removed from
  `verify_pr_verification_status.py`'s required checks, so no pull request is
  asked for a check that no longer exists.
- FR-004: the consolidated report publishes **six** categories; the DevSkim
  category is removed from `pr_verification_report.py`, its tests,
  `PR_SUBMISSION.md`, `.github/pull_request_template.md` and the report
  workflow, and no remaining category is renamed or merged.
- FR-005: the report workflow keeps fetching open code-scanning alerts, keeps
  passing `--alerts` and keeps `security-events: read`, because the DevSkim
  category's alert accounting is transferred to QA Checker as supporting
  security evidence rather than dropped (amendment below). CodeQL remains
  active through GitHub's default setup.
- FR-006: every `DevSkim: ignore DS…` marker and every prose reference to the
  scanner is removed from application code, components, tests and helper
  scripts without changing executable behaviour.
- FR-007: the Spec Kit gate no longer carries a `devskim-report` automation
  scope or a `devskim-alerts.md` allowlist, and its self-test no longer
  fabricates a DevSkim branch.
- FR-008: historical Spec Kit artifacts under `specs/` and `.specify/features/`
  remain untouched as records of past work; only live configuration changes.
- FR-009: no scanner replacement is added, no other workflow behaviour changes,
  and `AGENTS.md` is not modified.

## Scenarios

- A pull request opens: `Application Verification`, `Validate OpenNext build
  artifacts`, `PR Scope Verification` and the remaining report categories run
  as before, and nothing waits for a DevSkim check.
- The report renders six numbered categories in the established order, with
  `### 1.` through `### 6.`.
- A pull request that touches none of the removed files shows no DevSkim entry
  anywhere in the repository's live configuration.
- The weekly schedule no longer opens `chore/devskim-report-update-*` branches.

## Success criteria

- `git grep -i devskim` finds nothing in live configuration, source, tests or
  documentation (`specs/`, `.specify/features/` and historical `artifacts/`
  excepted, and documented as such).
- `./freebuff-verify.sh` passes: frozen install, Python checker suites, the full
  Vitest suite, the type check, the Next.js build and the 495 MiB size gate.
- The Spec Kit gate self-test passes with the DevSkim automation scope removed.
- The production build remains strictly below 495 MiB.

## Out of scope

- Removing CodeQL, which is GitHub's code-scanning default setup with no
  workflow file in this repository.
- Deleting historical planning records (`specs/`, `.specify/features/`,
  `artifacts/`) that mention the scanner.
- Any change to `AGENTS.md`, dependencies, the lockfile or deployment settings.

## Amendment 1 — the six-category contract keeps CodeQL visible

Date: 2026-12-01. The initial implementation removed the DevSkim category's
code-scanning alert accounting along with the category. That lost CodeQL
visibility, so the alert accounting is transferred into QA Checker instead.

- FR-010: the consolidated report publishes exactly six categories, in this
  order: QA Checker, PR Scope Verification, Protected File Changes, Verification
  Integrity, Governance and Workflow Verification, Dependency Health &
  Vulnerability Review. No seventh category is created and no other category is
  renamed or merged.
- FR-011: QA Checker reports CodeQL's security result as supporting evidence:
  the `CodeQL` check run's conclusion on the exact current head and the open
  code-scanning alerts for the pull request, with counts, severity breakdown and
  the existing high/critical handling.
- FR-012: CodeQL results are read from what the default setup actually
  publishes. On this repository that is a check run named exactly `CodeQL`
  owned by GitHub Advanced Security (verified: `success` with "No new alerts in
  code changed by this pull request", and `failure` with "1 critical / 5 high"
  on an earlier head). No workflow name or required check is invented, and
  `CodeQL` is not added to any required-check list.
- FR-013: the report cannot publish a clean CodeQL result before the evidence
  exists. A missing, in-progress, cancelled, foreign-SHA or unreadable `CodeQL`
  run, a missing or unreadable alert list, or a failed CodeQL run with no open
  alert, is `WARNING` or `FAILED`, never a pass.
- FR-014: every alert is attributed by its SARIF `tool.name` and counted once.
  Only alerts whose tool is CodeQL are CodeQL findings; historical DevSkim
  alerts that remain in the Security tab are reported as another scanner and are
  never relabelled, counted or judged as CodeQL.
- FR-015: the other five categories keep their existing responsibilities,
  pass/fail rules, protected-file authorization, scope declarations, approval
  digests, governance evidence, dependency-advisory attribution and the weekly
  Dependabot arrangement unchanged, and the report stays bound to the exact
  current head SHA.

## Limitations

- CodeQL's own check run may finish after the report's bounded wait. The report
  then publishes QA Checker as `WARNING` with the reason instead of guessing,
  and a later refresh updates it; this is fail-closed by design.
- Historical DevSkim alerts may remain in the Security tab. They are attributed
  to DevSkim, never to CodeQL, and this task does not dismiss or delete them.
- The ChatGPT Library startup instructions describe a separate seven-category
  contract. They are outside this repository and need a separate owner update.
- PR-triggered checks for this change can only be observed after the pull
  request is opened.
