# Implementation Plan: Automation Reliability and Owner Authorization

**Feature**: `specs/257-automation-reliability`
**Branch**: `freebuff/f405d10802b8995fa3f5120e`
**Created**: 2026-12-03

## Summary

Replace the protected-file Environment deployment approval with an
equally-strong, digest-bound owner command in the pull-request conversation, and
make scheduled updater runs self-evidencing about their trigger time.

The Environment gate was not weak, but it was friction: it requires navigating
the Actions deployment screen per run, and it binds nothing — the reviewer
approves "a deployment", not a specific head, description and file set. The
replacement is strictly more precise: it binds the exact commit, the exact
description text and the exact protected files, and it is still authenticated by
GitHub as the repository owner's own account.

## Technical Context

- GitHub Actions, `pull_request_target` + `issue_comment` for the gate; the
  pull-request head is never checked out.
- `.github/scripts/protected_file_approval.py` is the single implementation of
  the digest and the command; the gate (`protected-files.yml`) and the report
  (`pr_verification_report.py`) both use it, so the owner is never shown a
  command the gate will not accept.
- SHA-256 over canonical JSON (`command`, `head_sha`, `body`,
  sorted `protected_files`), matching the existing
  `check_qa_pr_scope._approval_digest` style.
- No new dependency, no new service, no new secret, no paid usage.

## Design decisions

1. **One command, one module.** The digest is computed in one place. The gate
   runs it as a CLI; the report imports it. A workflow-contract test asserts the
   protected-file lists in the gate and the report are identical, because a
   drifted list would silently make every digest mismatch.
2. **Recompute and compare.** The authorization job recomputes the digest from
   live API evidence and fails closed if it differs from the digest the detection
   job published, so a mid-flight change can never be authorized by an older
   command.
3. **The declaration stays, the authorization is separate.** The exact
   `Human Authorization: APPROVED` text is still required and is still reported
   as the submitter's attestation; the checker never reads it as authorization.
4. **Triggers.** `pull_request_target` keeps `opened`, `synchronize`, `reopened`
   and now `edited`; `issue_comment` re-evaluates the gate when the owner posts
   an approval (or any `/approve-` command, which the report also consumes).
   Every other comment is ignored by the job condition.
5. **Why not `pull_request`.** A `pull_request`-triggered gate executes the
   workflow file from the pull-request head with a write-capable token for
   same-repository branches, which is exactly the boundary this gate exists to
   hold. The privileged event must stay `pull_request_target` for this gate, the
   scope gate, the integrity audit and the consolidated report.
6. **Schedule observability.** The Spec Kit updater now logs the runner UTC time
   and the Atlantic time at the start of every run, before the daily-success
   guard can skip it, so the declared Tuesday/Friday schedule is verifiable from
   run evidence.

## Constitution check

- Protected files are changed only with explicit owner authorization (the owner
  directed this change) and still pass the protected-file gate.
- No security control is removed: the authorization is still owner-only,
  authenticated, fail-closed, and now bound to more of the reviewed state than
  before.
- No application code, artwork, asset, dependency, deployment or data boundary
  changes.
- Production build size is unaffected (no application change).

## Risks

| Risk | Mitigation |
| --- | --- |
| The gate and the report compute different digests | One shared module plus a workflow-contract test comparing both protected-file lists |
| An approval survives a commit or description edit | The digest binds head SHA and the complete description; tests prove a stale command never authorizes |
| The removal of the Environment gate lowers assurance | The replacement is authenticated by the owner's GitHub identity and binds the exact reviewed state; the declaration remains required and is never authorization |
| A `pull_request_target` workflow is blocked by the repository/account event policy | Reported to the owner as the one setting only an account administrator can change; no security control is relaxed to work around it |
| Schedule timing drifts unnoticed | Every updater run now records its UTC and Atlantic trigger time |
