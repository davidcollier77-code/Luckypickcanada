# Active Context — Automation reliability and owner authorization (Spec 257)

**Updated:** 2026-12-03
**Base:** `main` at `2eb78f59a4cf9084bd47baeb9a8f4476c16dcf53`
**Task branch:** `freebuff/automation-reliability`
**Spec Kit feature:** `specs/257-automation-reliability`

## Current task

Restore reliable operation of the repository's GitHub Actions automation and
replace the protected-file Environment deployment approval with an
equally-strong owner command in the pull-request conversation.

## Verified repository state at the start of this task

- The four `pull_request_target` gates (PR Scope Verification, PR Verification
  Report, Protected File Changes, Verification Integrity) produce check suites
  with conclusion `STARTUP_FAILURE` and zero check runs on every current head.
  Every non-`pull_request_target` workflow (CodeQL default setup, Application
  Verification, Visual QA, Spec Kit Gate, Validate OpenNext, schedules, pushes)
  still runs. GitHub enforces a default block on `pull_request_target` in public
  repositories from 2026-12-02 unless an Actions event policy allows it.
- Repository Actions settings: Actions enabled, `allowed_actions: all`,
  `default_workflow_permissions: write`. No `UPDATER_SCHEDULER_ACTIVE`
  repository variable, so both updaters keep their native schedules.
- Repository secrets present: `CLOUDFLARE_API_TOKEN`, `UPDATER_DISPATCH_TOKEN`
  and four AI/context keys. No secret value is read or recorded here.
- Scheduled runs completed successfully in the last 48 hours (Update Spec Kit
  2026-12-01T23:37Z; Refresh Documentation 2026-12-02T08:02Z and 12:28Z). Their
  observed wall-clock times do not line up tightly with the declared
  Tuesday/Friday Atlantic crons, which is why every updater run now records its
  trigger time (T009).

## Completed in this task

- Added `.github/scripts/protected_file_approval.py`: one shared implementation
  of the owner authorization digest (head SHA + complete description text +
  exact sorted protected files) and the single authorizing command
  `/approve-protected-files <digest>`.
- Replaced the `protected-file-authorization` Environment deployment approval in
  `.github/workflows/protected-files.yml` with that command, kept trusted
  default-branch checkout and fail-closed detection, and added `edited` and
  `issue_comment` triggers so a description edit or an approval re-evaluates the
  gate. The `AGENTS.md` classifier is unchanged.
- The consolidated report now publishes the identical command, says whether the
  owner command for the current digest is already present, and no longer
  describes an Environment gate.
- Updated `PR_SUBMISSION.md`, `.github/pull_request_template.md`,
  `.github/CODEOWNERS` and the AGENTS.md protection report to match.
- Added trigger-time recording to the Spec Kit updater.

## Explicitly preserved

- Every existing workflow, schedule, required check, security scan and
  notification. Nothing was disabled, skipped or weakened to obtain a green
  result.
- The pull-request head is still never checked out or executed by any privileged
  gate; only the trusted default branch is.
- Application code, artwork, assets, dependencies, deployment configuration and
  data boundaries.

## Outstanding

- The four `pull_request_target` gates need an account-level Actions event policy
  that allows the event for those four workflow files. Only the repository owner
  can make that change; no repository change can substitute for it without
  weakening the trust boundary.
- Live verification of this pull request's own gates waits on that policy.
