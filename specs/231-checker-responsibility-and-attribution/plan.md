# Implementation Plan: Checker Responsibility Separation and Scanner Attribution

**Branch**: `freebuff/aac87650d0ca949b03007e3b` | **Date**: 2026-11-28
**Spec**: spec.md

## Summary

Attribute every code-scanning alert to the scanner whose SARIF produced it, keep
the DevSkim category as the only owner of those alerts, delete the two unused
`checker_suite.py` modes that duplicated that reporting and the QA Checker's
Playwright evidence, and drop a nonexistent path from the scheduler verification
trigger. No scanner, check, test, visual baseline or category is removed.

## Technical Context

- **Language/Version**: Python 3 (stdlib only) for the checkers; Node.js 26 for the
  Playwright tooling; GitHub Actions YAML.
- **Primary files**: `.github/scripts/pr_verification_report.py`,
  `.github/scripts/checker_suite.py`, `.github/workflows/deploy-updater-scheduler.yml`,
  `PR_SUBMISSION.md`, and their tests.
- **Testing**: `python3 -m unittest` for the Python suites;
  `vitest run __tests__/checker-suite-workflows.test.js` for the workflow contract.
- **Constraints**: read-only checkers, no new dependency, no second report, no change
  to the seven category names or the single sticky comment.

## Design

### Scanner attribution

`_alert_scanner(alert)` reads `alert.tool.name`, the top-level SARIF tool the
code-scanning alerts API records on every alert, and falls back to `unknown`. The
nested `rule` object carries no tool field, so a first draft that read
`rule.tool.name` resolved every real alert to `unknown`. No workflow or script in
the repository emits a rule-nested tool, so that shape is not read at all and a
test pins that only the API field is consulted. `devskim_category()` groups open alerts by
scanner and severity, sums the total from that grouping so each alert is counted
once, and names the scanners in the evidence line and in the status summary. The
severity gate is unchanged: any high or critical alert still fails the category.

### Single ownership

`security-summary` and `browser-summary` are removed with their renderers, markers
and titles, together with the `--alerts`/`--checks` CLI options. `MARKERS` therefore
holds exactly the two modes the consolidated report calls. The removed tests are
replaced by a responsibility-separation test that asserts the retired modes are
gone and that the CLI rejects them, so a future re-introduction fails.

### Scheduler trigger accuracy

Only the `PR_SUMMARY.md` line is removed from the `pull_request` path filter. The
schedule, the dispatch preflight, the canary and the deploy job are untouched.

## Verification

1. `python3 -m py_compile` on every edited Python file.
2. `PYTHONPATH=.github/scripts python3 -m unittest test_checker_suite test_pr_verification_report`
   — 136 tests, including the four new attribution tests.
3. `pnpm exec vitest run __tests__/checker-suite-workflows.test.js` for the workflow
   contract.
4. `./freebuff-verify.sh` for the full local gate, including the Spec Kit gate.

## Rollout and Rollback

Both edits are self-contained in trusted base-branch code that the report workflow
checks out from `main`. Reverting the two scripts restores the previous grouping and
the dormant modes; no data, workflow permission or scanner configuration is involved.
