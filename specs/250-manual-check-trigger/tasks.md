# Tasks — manual check trigger

**Feature**: `250-manual-check-trigger`
**Status**: Complete

## Phase 1 — Confirm the gap

- [X] T001 Confirm the three required check names in
  `.github/scripts/verify_pr_verification_status.py`: `Application Verification`,
  `DevSkim scan and Security upload`, `Validate OpenNext build artifacts`.
- [X] T002 Confirm each is produced only by a `pull_request`-triggered job
  (`visual-qa.yml` `verify`, `devskim.yml` `lint`,
  `validate-open-next-repair.yml` `validate`).
- [X] T003 Confirm no `pull_request` run exists for the affected head, that all
  four workflows are `active`, and that Actions is enabled with
  `allowed_actions: all`.
- [X] T004 Record the documented mechanism: a `GITHUB_TOKEN`-created pull request
  produces approval-required runs that execute no jobs and create no check runs.

## Phase 2 — Authorization contract

- [X] T005 Add `.github/scripts/resolve-run-checks-target.sh` with the
  pull request, owner, exact-command, current-head and same-repository rules.
- [X] T006 Emit empty outputs and make no API call for every other event.
- [X] T007 Emit `head_sha`, `pr_number`, `base_sha` and a delimiter-quoted
  `body`, and note the authorized revision in the job summary.

## Phase 3 — Workflow wiring

- [X] T008 `devskim.yml`: add `issue_comment` (`created`), pull-request
  concurrency group, `resolve` job, `needs: resolve` on `lint`, head checkout.
- [X] T009 `validate-open-next-repair.yml`: same, plus `needs: [changes, resolve]`
  on `validate` and the PR-number fallback for the classifier; the fail-closed
  full build for non-`pull_request` events is unchanged.
- [X] T010 `visual-qa.yml`: same, plus resolved number/base/head/body for the
  classifier and `needs: [changes, resolve]` on `verify` and `visual`.
- [X] T011 Leave `devskim.yml`'s `update-report` job main/schedule-only, and every
  existing trigger, check name and `permissions` block unchanged.

## Phase 4 — Tests and gates

- [X] T012 Add `__tests__/run-checks-trigger.test.js`: trigger, preserved
  triggers, preserved check names, resolver wiring, head-checkout count, job
  gating, and seven resolver behaviour cases with a stubbed `gh`.
- [X] T013 Run the focused suite and confirm it passes.
- [X] T014 Mutation-check the suite: drop the owner gate, the current-head
  comparison and the fork refusal in turn; each must fail the suite.
- [X] T015 Parse all three workflows with `js-yaml`, and `bash -n` the resolver.
- [X] T016 Run `./freebuff-verify.sh`, including the Spec Kit gate and the build
  size measurement.
- [X] T017 Update `.specify/feature.json` and the Memory Bank, then open a
  regular, non-draft PR against `main`.
