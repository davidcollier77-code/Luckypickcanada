# Tasks: Automation Reliability and Owner Authorization

**Feature**: `specs/257-automation-reliability`
**Branch**: `freebuff/f405d10802b8995fa3f5120e`

## Phase 1 — Specify, plan, tasks

- [X] T001 Record the observed failure: the four `pull_request_target` gates
      (PR Scope Verification, PR Verification Report, Protected File Changes,
      Verification Integrity) start with zero jobs on the current heads, while
      `pull_request`, `push`, `schedule` and `workflow_run` runs continue.
- [X] T002 Write `spec.md` (FR-001–FR-009, SC-001–SC-004) and `plan.md` with the
      design decisions and risks.
- [X] T003 Audit the automation inventory for other reliability problems
      (schedules, Dependabot, CodeQL default setup, notifications, retry and
      concurrency behaviour) and record the findings in the PR description.

## Phase 2 — Implement

- [X] T004 Add `.github/scripts/protected_file_approval.py`: the digest binds
      head SHA, complete description text and the exact sorted protected files;
      `approve-protected-files` is the only authorizing command.
- [X] T005 Replace the Environment deployment approval in
      `.github/workflows/protected-files.yml` with the owner command, keeping
      trusted-branch checkout, fail-closed detection and the AGENTS.md
      classifier unchanged.
- [X] T006 Add `edited` and `issue_comment` triggers so a description edit and an
      approval comment re-evaluate the gate.
- [X] T007 Publish the identical command in the consolidated report's
      Protected File Changes category, and report whether the owner's command is
      already present.
- [X] T008 Update `PR_SUBMISSION.md`, `.github/pull_request_template.md`,
      `.github/CODEOWNERS` and the AGENTS.md protection report so the documented
      approval experience matches the implementation.
- [X] T009 Record the trigger time (UTC and Atlantic) at the start of every Spec
      Kit updater run.

## Phase 3 — Verify

- [X] T010 Add `test_protected_file_approval.py` regression tests: owner-only,
      exact line, stale head, edited description, wider file set, declaration is
      not authorization, malformed evidence fails closed.
- [X] T011 Extend `__tests__/checker-suite-workflows.test.js` with the workflow
      contract: no Environment gate, the new triggers, the shared module, and
      identical protected-file lists in the gate and the report.
- [X] T012 Run the checker unit suites, the Vitest governance and workflow
      contract suites, the Spec Kit gate and the AGENTS.md protection classifier.
- [ ] T013 Observe live verification runs for this pull request once the
      account-level Actions event policy allows the four `pull_request_target`
      gates. **NOT RUN — blocked by the repository event policy, not by this
      change.**
