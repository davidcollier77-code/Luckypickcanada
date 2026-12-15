# Implementation Plan: Isolate pull-request checker concurrency

**Branch**: `fix/pr-checker-concurrency-isolation` | **Date**: 2026-12-15 | **Spec**:
`specs/302-checker-concurrency-isolation/spec.md`

**Input**: Feature specification from `specs/302-checker-concurrency-isolation/spec.md`

## Summary

Change the workflow-level concurrency groups in
`.github/workflows/pr-scope-verification.yml` and
`.github/workflows/verification-integrity.yml` so the event name and an issue
comment ID are part of each group. `issue_comment` runs get a unique group per
comment and cannot cancel `pull_request_target` runs or each other.
`pull_request_target` runs keep one stable group per pull request and keep
cancelling superseded runs. Verification Integrity also records the head SHA,
classification-input fingerprint and changed-file-list fingerprint used for
applicability classification and fails closed if the auditor's report head, the
final live head, the classification inputs or the changed-file list differ
after the audit. Add focused workflow-hygiene assertions and record the durable
facts. No checker script, trigger, permission, application file, build output or
deployment configuration changes.

## Technical Context

**Language/Version**: GitHub Actions YAML expressions; JavaScript (Vitest) for the workflow contract tests; Node.js 26.x and pnpm 10.30.3 are the repository toolchain.

**Primary Dependencies**: None added. The existing GitHub Actions workflow features and Vitest are sufficient.

**Storage**: None.

**Testing**: Focused Vitest workflow tests, all Python QA-checker regression suites and `./freebuff-verify.sh --pre-submit`.

**Target Platform**: GitHub Actions on `pull_request_target` and `issue_comment` for pull requests targeting `main`.

**Project Type**: Repository CI verification workflows in a single Next.js application repository.

**Performance Goals**: No runtime or build impact. Avoid extra queued runs that would be superseded by the next PR event; continue to cancel superseded `pull_request_target` runs.

**Constraints**: Do not change `pull_request_target` cancellation semantics, the owner-only `/approve-` comment gate, checker scripts, permissions, triggers, timeouts, protected-file definitions or any other workflow. Keep trusted applicability bound to the classified head SHA, classification inputs (`head`, `base`, `body`) and canonical changed-file list and fail closed on any audit/live mismatch. The production build must remain below 495 MiB; this change adds no application code or dependency. Keep PR #2174 open and unmerged on its branch.

**Scale/Scope**: Two workflow files, one existing Vitest file, one Spec Kit feature directory, the feature pointer and three Memory Bank files.

## Constitution Check

*GATE: Must pass before Phase 0 and again after design.*

- **Single source of truth**: PASS — `AGENTS.md` and `PR_SUBMISSION.md` are unchanged; the work follows the required Spec Kit and PR process.
- **Verify before acting**: PASS — both workflow files, the existing workflow tests, the QA scope checker, the protected-file list and the PR #2174 failure evidence were inspected.
- **Protect core systems**: PASS — the owner explicitly authorized editing these checker workflow files in a separate follow-up PR. No payment, database, authentication, hosting, deployment or secret configuration changes.
- **Resource conservation**: PASS — no new dependency, service or paid usage.
- **Development workflow**: PASS — specify, plan, tasks and implement stages run in order; the Spec Kit gate remains active.
- **QA requirements**: PASS — existing checkers and checks are preserved; no threshold, trigger or owner gate is weakened.
- **Preservation**: PASS — no visitor-facing behaviour, artwork, animation, audio, layout, data boundary or production asset changes.
- **Build size**: PASS — workflow YAML and test/documentation text only; no build output change is expected.

## Inspection findings (baseline)

- `.github/workflows/pr-scope-verification.yml` lines 23–25 use
  `group: pr-scope-${{ github.event.pull_request.number || github.event.issue.number }}`
  with `cancel-in-progress: true`.
- `.github/workflows/verification-integrity.yml` lines 24–26 use
  `group: verification-integrity-${{ github.event.pull_request.number || github.event.issue.number }}`
  with `cancel-in-progress: true`.
- Both workflows trigger on `pull_request_target` and `issue_comment`, and both
  jobs skip comment runs unless the comment is from the repository owner and
  starts with `/approve-`.
- GitHub evaluates workflow-level concurrency before the job `if`. On PR #2174,
  an automated review comment (`7719797970`) at 01:20:28Z triggered skipped
  comment jobs that joined the same groups and cancelled the active
  `pull_request_target` Scope and Integrity runs.
- `__tests__/checker-suite-workflows.test.js` already reads both workflow files
  and guards checker gates; no existing assertion pinned these concurrency
  groups before this task.
- PR #2175 review found that the owner-comment path classifies applicability
  once, then the auditor follows a newly pushed head during its wait. A new
  commit with build- or visual-affecting files could be audited using the old
  head's inapplicable proof. Follow-up review found the guard must also cover an
  A → B → A head change (compare the audited report SHA) and metadata-only
  changes to the declared visual impact (compare the PR `head`, `base`, `body`
  classification inputs). A third review found the changed-file list used by
  the classifier must also be bound, because a push sequence between the initial
  `pr.json` and `files.json` fetches could pair one head's metadata with
  another head's files. The existing checker script stays unchanged; the
  workflow captures and compares all of those values, including the live file
  list, after the audit, failing closed on any mismatch.

## Phase 0 — Research

No additional research is needed. The failure mechanism and GitHub Actions
concurrency behavior are established by the workflow configuration and the
observed cancellation. `pr-verification-report.yml` records the repository's
existing precedent for carefully preserving check-run concurrency semantics.

## Phase 1 — Design

### Concurrency keys

Use one expression in each workflow, prefixed with the workflow name:

```text
pr-scope-${{ github.event_name }}-${{ github.event.pull_request.number || github.event.issue.number }}-${{ github.event.comment.id || 'pr' }}
verification-integrity-${{ github.event_name }}-${{ github.event.pull_request.number || github.event.issue.number }}-${{ github.event.comment.id || 'pr' }}
```

Resulting keys for examples:

| Event | PR/issue | Comment ID | Scope key | Integrity key |
| --- | --- | --- | --- | --- |
| `pull_request_target` | 2174 | absent → `pr` | `pr-scope-pull_request_target-2174-pr` | `verification-integrity-pull_request_target-2174-pr` |
| `issue_comment` | 2174 | `7719797970` | `pr-scope-issue_comment-2174-7719797970` | `verification-integrity-issue_comment-2174-7719797970` |
| `issue_comment` | 2174 | `7719797971` | `pr-scope-issue_comment-2174-7719797971` | `verification-integrity-issue_comment-2174-7719797971` |

- `pull_request_target` runs for one PR still share a key, so a newer push or
  description edit still cancels the older run with `cancel-in-progress: true`.
- Each issue comment has a distinct key, so skipped bot comments cannot cancel
  active PR runs or an owner approval run. Two owner approval comments also stay
  independent.
- The job-level owner `/approve-` guard, triggers, permissions, timeouts and
  checker invocations stay unchanged.
- Add a short comment above each concurrency block to explain the isolation so a
  later cleanup does not collapse the group expression back to one key.

### Review repair: classified-head binding

PR #2175 review confirmed that an owner approval comment run can classify
applicability for an older head and then follow a newer head during the
auditor's wait. Follow-up review found two narrower reuse paths: an A → B → A
head change (where the final live head matches but the audit evaluated B) and a
PR body edit changing `visual_impact.required` while the head stays the same. A
third review found the changed-file list used by the classifier also needs
binding, because the initial `pr.json` and `files.json` fetches are separate API
calls. The fix stays in the workflow and leaves the trusted checker script
unchanged:

1. the applicability step reads `.head.sha`, a canonical SHA-256 fingerprint of
   `{head, base, body}` from the fetched `pr.json`, and a canonical SHA-256
   fingerprint of the sorted changed-file paths from the fetched `files.json`,
   writing them as the `classified_head`, `classified_metadata` and
   `classified_files` step outputs before running `compute-applicability.sh`;
2. the audit step receives those outputs as `CLASSIFIED_HEAD`,
   `CLASSIFIED_METADATA` and `CLASSIFIED_FILES` and asks the auditor to write its
   machine-readable report with `--json "$REPORT_FILE"`;
3. after the auditor returns, the audit step re-fetches the live pull request and
   changed-file list, extracts `audited_head` from the report's `pr.head_sha`,
   computes the live metadata and file-list fingerprints, and exits non-zero
   when any snapshot is empty or differs from `CLASSIFIED_HEAD`,
   `CLASSIFIED_METADATA` or `CLASSIFIED_FILES`, publishing a NOT VERIFIED
   summary instead of the stale audit summary.

This closes the false-pass paths: a run that audits a new head, returns to the
classified head, or observes changed classification inputs or changed files
cannot complete successfully.

### Regression tests

Extend `__tests__/checker-suite-workflows.test.js` with focused assertions for
both workflows that:

1. extract and compare the complete active `concurrency` entries (ignoring
   comments), so the exact group expression and `cancel-in-progress: true` are
   pinned with no extra key or suffix;
2. normalize the complete folded job `if` condition and compare it exactly, so
   `&&` and `||` cannot be recombined while still containing each predicate;
3. assert Verification Integrity records `classified_head`,
   `classified_metadata` and `classified_files` before classifying, passes them
   to the audit step, writes the report JSON, reads the live head, live metadata,
   live file list and audited report SHA after the auditor returns, and exits
   non-zero before publishing the summary on a mismatch; the test also asserts
   the guard follows the captured auditor exit status.

No application code, TypeScript source or production dependency changes are
needed.

### Design artifacts

`research.md`, `data-model.md`, `contracts/` and `quickstart.md` are not needed
because there is no persisted data, external interface or manual validation
flow beyond the focused automated tests.

## Project Structure

### Documentation (this feature)

```text
specs/302-checker-concurrency-isolation/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
.github/workflows/
├── pr-scope-verification.yml      # concurrency group isolated by event/comment
└── verification-integrity.yml     # concurrency group isolated by event/comment

__tests__/
└── checker-suite-workflows.test.js  # pinned isolation and preserved guard

.specify/feature.json                # active Spec 302 pointer
memory-bank/
├── activeContext.md                 # current follow-up task
├── techContext.md                   # durable concurrency contract
└── progress.md                      # milestone record
```

**Structure Decision**: Single repository CI workflow layout. No new source
module, test file or dependency is needed.

## Expected files

| File | Change |
| --- | --- |
| `.github/workflows/pr-scope-verification.yml` | Isolate concurrency group by event and comment ID; add explanation. |
| `.github/workflows/verification-integrity.yml` | Isolate concurrency group by event and comment ID; add explanation and the classified-head fail-closed guard. |
| `__tests__/checker-suite-workflows.test.js` | Assert exact active concurrency blocks, the complete owner-only gate and the classified-head guard. |
| `specs/302-checker-concurrency-isolation/spec.md` | Feature specification. |
| `specs/302-checker-concurrency-isolation/plan.md` | This implementation plan. |
| `specs/302-checker-concurrency-isolation/tasks.md` | Dependency-ordered tasks and verification results. |
| `specs/302-checker-concurrency-isolation/checklists/requirements.md` | Specification quality checklist. |
| `.specify/feature.json` | Point to Spec 302 while this task is active. |
| `memory-bank/activeContext.md` | Record the Spec 302 task and PR #2174 status. |
| `memory-bank/techContext.md` | Record the durable checker concurrency contract. |
| `memory-bank/progress.md` | Record the completed concurrency isolation milestone. |

No change is expected in `AGENTS.md`, `PR_SUBMISSION.md`, `.github/workflows/protected-files.yml`,
`.github/scripts/**`, application code, assets, baselines, `package.json` or
`pnpm-lock.yaml`. The classified-head repair is confined to the trusted
workflow and its regression test; the checker script remains unchanged.

## Risks and mitigations

- **A future edit drops one part of the group expression**: the explanatory
  comment and the exact regression test guard both workflows.
- **Changing `cancel-in-progress` breaks superseded PR runs**: it stays `true`;
  only the group key changes.
- **Comment gating is accidentally broadened**: the tests compare the complete
  normalized folded condition, including operator grouping.
- **A head, metadata or file-list change reuses stale applicability**: the
  workflow records the classified head, classification-input fingerprint and
  canonical changed-file fingerprint and fails closed after the audit if the
  audited report SHA, final live head, live inputs or live file list differ;
  the regression test pins both the guard placement after the auditor return and
  summary publication after the guard.
- **Trusted workflow timing**: `pull_request_target` and `issue_comment` run
  from `main`, so the new grouping protects runs only after this follow-up
  merges. This is documented in the PR handoff; the current PR cannot change its
  own trusted workflow.
- **Other workflows**: `protected-files.yml` has a similar comment trigger but
  is outside the owner's stated scope and is not edited.

## Complexity Tracking

No constitutional violations. The change is limited to two concurrency group
expressions, explanatory comments, the classified-head guard in Verification
Integrity, focused regression tests and task records.
