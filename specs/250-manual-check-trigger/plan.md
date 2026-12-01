# Implementation plan — manual check trigger

**Feature**: `250-manual-check-trigger`
**Date**: 2026-12-01

## Context

`.github/workflows/devskim.yml`, `.github/workflows/validate-open-next-repair.yml`
and `.github/workflows/visual-qa.yml` produce the three checks that
`verify_pr_verification_status.py` requires at the current head. All three are
`pull_request`-triggered, so an automation-opened pull request (approval-required
runs, or no runs at all) can never satisfy the audit.

`validate-open-next-repair.yml` is a protected file; `devskim.yml` and
`visual-qa.yml` are not. The change therefore carries the protected-file
declaration and the existing environment authorization gate.

## Decisions

1. **`issue_comment` rather than `workflow_dispatch`.** A comment is the only
   trigger a maintainer can aim at an arbitrary existing pull request head
   without a new commit; `workflow_dispatch` can also be used from the UI, but it
   cannot name a pull request head or carry the pull request's base and body,
   which the visual classifier needs.
2. **One shared resolver script.** `.github/scripts/resolve-run-checks-target.sh`
   owns every rule: pull request, owner, exact command, current head,
   same-repository head. Duplicating that in three workflows would let them
   drift, and a security-relevant rule belongs in one place with one test.
3. **Empty outputs for every other event.** The resolver emits empty
   `head_sha`, `pr_number`, `base_sha` and `body` for `pull_request`, `push`,
   `schedule`, `merge_group` and `workflow_dispatch`, and makes no API call. The
   jobs then fall back to `github.event.pull_request.*` and to the default
   checkout, so their behaviour is unchanged. This is why the resolver job can
   safely sit in front of the required jobs for every event.
4. **`ref: ${{ needs.resolve.outputs.head_sha }}` on the verifying checkouts.**
   An empty `ref` input is the action's default, so a normal pull request keeps
   its merge-ref checkout while a manual run checks out the authorized head.
   `actions/checkout` v7's fork-PR guard does not apply: these are
   `pull_request`/`issue_comment` workflows, not `pull_request_target`/`workflow_run`,
   and the resolver has already refused a fork head.
5. **The resolver itself checks out the trusted base.** It must never run code
   from the revision it is authorizing.
6. **No fork support.** Running a fork head from an `issue_comment` would use the
   base repository's token with `security-events: write` in the DevSkim job,
   which is a privilege the fork did not have. Forks keep using GitHub's
   approval banner.
7. **Concurrency groups follow the pull request.** Each group gained
   `github.event.issue.number` so a manual run joins the pull request's existing
   group instead of colliding on an empty suffix or, for DevSkim, on the
   main/schedule alerts group.
8. **`Validate OpenNext build artifacts` always builds on a manual run.** The
   classifier is `pull_request`-only by design, and it fails closed for every
   other event, so a manual run validates the full build. No new classifier path
   and no new skip rule were added.
9. **`DevSkim`'s `update-report` job is untouched.** It stays limited to
   `push` to `main` and the schedule, so a manual scan can never write the shared
   report.

## Structure

| File | Change |
| --- | --- |
| `.github/scripts/resolve-run-checks-target.sh` | New resolver: authorization, head resolution, output emission. |
| `.github/workflows/devskim.yml` | `issue_comment` trigger, pull-request concurrency group, `resolve` job, `needs: resolve`, head checkout. |
| `.github/workflows/validate-open-next-repair.yml` | Same, plus `needs: [changes, resolve]` on `validate` and the PR number fallback for the classifier. |
| `.github/workflows/visual-qa.yml` | Same, plus resolved number/base/head/body for the classifier and `needs: [changes, resolve]` on `verify` and `visual`. |
| `__tests__/run-checks-trigger.test.js` | Contract and behavioural tests for both halves. |

## Verification plan

1. `pnpm exec vitest run __tests__/run-checks-trigger.test.js` — the trigger,
   check-name, wiring and resolver behaviour.
2. `bash -n .github/scripts/resolve-run-checks-target.sh` and shellcheck-style
   review of quoting; the suite exercises the script through `bash` with a
   stubbed `gh`.
3. Parse all three workflow files with `js-yaml` and confirm the job graph.
4. Mutation sensitivity: remove the owner gate, the current-head comparison and
   the fork refusal in turn, and confirm the suite fails each time.
5. `./freebuff-verify.sh` and the Spec Kit gate.

## Risks

- **A resolver failure would block the required jobs for normal pull requests.**
  Mitigated by making the `pull_request` path API-free and trivial.
- **A manual run verifies a head, not a merge result.** Stated in the PR and in
  the workflow comments; it is the same revision the pull request displays, which
  is what the reviewer is judging.
- **`issue_comment` runs carry a write-capable default token.** Mitigated by the
  owner-only gate, the current-head requirement and the same-repository
  restriction, and by leaving each job's existing `permissions` block as the
  only privilege it has.
