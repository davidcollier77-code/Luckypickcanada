# Tasks: Checker Responsibility Separation and Scanner Attribution

**Input**: spec.md and plan.md
**Prerequisites**: plan.md and spec.md

## Phase 1: Evidence

- [x] T001 Read `PR_SUBMISSION.md` and listed the seven canonical categories and their stated responsibilities.
- [x] T002 Confirmed that `.github/workflows` on `main` has no CodeQL workflow file, then read the live code-scanning default setup: `state: configured`, languages `actions`, `javascript`, `javascript-typescript`, `python`, `typescript`, `query_suite: default`, `schedule: weekly`, `updated_at 2026-11-03T02:34:37Z`.
- [x] T003 Read live analyses for pull request #2066: three `CodeQL` analyses at `refs/pull/2066/head` (`/language:actions`, `/language:python`, `/language:javascript-typescript`, 0 results each) and one `devskim` analysis at `refs/pull/2066/merge`. Both scanners are active and separate.
- [x] T004 Confirmed the repository has zero open code-scanning alerts, so the attribution defect is latent rather than currently visible.
- [x] T005 Traced `checker_suite.py` invocations: only `.github/workflows/visual-qa.yml` (`py_compile` and `unittest`) and `pr_verification_report.py` importing `review_test_quality`/`review_performance`. No workflow invokes `security-summary` or `browser-summary`.
- [x] T006 Grepped `PR_SUMMARY.md` across the repository; the file does not exist. Only `PR_SUBMISSION.md` is canonical.
- [x] T007 Investigated the Updater Scheduler verification failure on run 46168725734 (job `Verify updater scheduler`, 141052046809): `Test approved schedule mapping and safe dispatch behaviour`, `Test Spec Kit customization rebase`, `Install uv` and `Exercise the real safe Spec Kit upgrade` all succeeded; the failure was the PR-only `Run repository governance verification` step at 37 s, and the `Deploy updater scheduler` job was skipped for the pull-request event. This is a failed PR verification job, not a production scheduler failure.
- [x] T008 Measured both Playwright shards in run 46178999555: shard 1 tests 19:03:12→19:19:06 (954 s), shard 2 tests 19:02:56→19:11:35 (519 s); setup plus install plus Chromium plus planning was 60 s and 42 s respectively; artifacts and reporting were 1 s and 3 s.
- [x] T009 Compared the shard plan with the run: `shard-plan.json` predicts 1,153,592 ms and 1,159,026 ms (0.5 % spread) but the measured makespan is 954 s versus 519 s. `lucky-meter-daily-resonance.spec.ts` alone weighs 1,092,610 ms, so it sets a floor no re-weighting of the other files can beat.

## Phase 2: Implementation

- [x] T010 Attribute each open code-scanning alert to the alert's top-level `tool.name` and group the DevSkim category's evidence by scanner.
- [x] T011 State in the category evidence that DevSkim and CodeQL are distinct active scanners, that each alert is counted once, and that CodeQL alerts are never re-counted as DevSkim findings.
- [x] T012 Name the scanners in the failure, warning and clean-scan summaries; keep high and critical alerts failing the category for either scanner.
- [x] T013 Remove `security-summary`, `browser-summary`, `render_security_summary`, `render_browser_summary`, `_alert_severity`, their markers and titles, and the `--alerts`/`--checks` options from `checker_suite.py`.
- [x] T014 Remove the nonexistent `PR_SUMMARY.md` entry from the `deploy-updater-scheduler.yml` pull-request path filter.
- [x] T015 Update the DevSkim row and add the CodeQL attribution paragraph in `PR_SUBMISSION.md`.

## Phase 3: Regression tests

- [x] T016 Add `test_alert_counts_are_attributed_to_the_scanner_that_produced_them`, `test_codeql_alert_is_never_reported_as_a_devskim_finding`, `test_one_alert_from_one_scanner_is_counted_once` and `test_clean_scan_names_both_active_scanners`.
- [x] T017 Replace the removed summary tests with `ResponsibilitySeparationTests`, which assert that only the two changed-code modes remain, that the retired summaries are gone, and that the CLI rejects a retired mode; reduce the unique-marker assertion to two.
- [x] T018 Update `__tests__/checker-suite-workflows.test.js` to assert the retired modes are absent from `checker_suite.py` while the consolidated report still imports both live reviewers.

## Phase 4: Verification and handoff

- [x] T019 `py_compile` on every edited Python file (exit 0).
- [x] T020 `PYTHONPATH=.github/scripts python3 -m unittest test_checker_suite test_pr_verification_report` — 136 tests, OK.
- [x] T021 Run `freebuff-verify.sh` and the workflow-contract Vitest suite.
- [x] T022 Open one regular, non-draft PR and hand off the consolidated report.

## Phase 5: Review repairs

- [x] T023 Pullfrog: `_alert_scanner()` read `rule.tool.name`, but the code-scanning alerts API puts `tool` on the alert itself and gives `rule` no tool field, so every real alert resolved to `unknown`. Read `tool.name`, and only that field: no workflow or script emits a rule-nested tool, so `test_alert_fixture_carries_the_code_scanning_api_shape` also asserts a rule-nested-only alert is not attributed.
- [x] T024 Point the alert fixtures at the API's real payload shape and add `test_alert_fixture_carries_the_code_scanning_api_shape`, so the four attribution tests fail if the wrong shape returns.
- [x] T025 Amazon Q: `checker_suite.py` opened `--files` unconditionally and raised `TypeError` when it was omitted. Declare it `required=True` and pin the usage error with `test_cli_requires_the_files_argument`.
