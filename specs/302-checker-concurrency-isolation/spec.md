# Feature Specification: Isolate pull-request checker concurrency

**Feature Branch**: `fix/pr-checker-concurrency-isolation`

**Created**: 2026-12-15

**Status**: Implemented — local verification complete; PR review repair applied;
current `main` merged to clear conflicts after PR #2174 merged separately.

**Input**: Owner direction (2026-12-15): fix the concurrency race in PR Scope
Verification and Verification Integrity so `issue_comment` runs cannot cancel
`pull_request_target` runs. Keep PR #2174 open and unmerged. The owner
authorizes editing the protected workflow files in a separate follow-up branch
or PR. Owner-directed review repair (2026-12-15): fix the valid PR #2175
findings, including binding Verification Integrity's trusted applicability to
the head SHA it classified.

## Context

Both `PR Scope Verification` and `Verification Integrity` run on
`pull_request_target` and on `issue_comment`. Both use workflow-level
concurrency with `cancel-in-progress: true` and a group keyed only by the pull
request or issue number.

GitHub applies workflow-level concurrency before the job-level `if` condition.
Every new issue comment therefore starts the workflow, enters the same group
and cancels an in-progress `pull_request_target` run, even when the comment job
then skips and does no work.

PR #2174 showed the race. An automated review bot posted a comment at
01:20:28Z (comment `7719797970`). The resulting `issue_comment` runs joined the
Scope and Integrity groups and cancelled the in-progress checks for the pull
request head. Their skipped jobs left no replacement result.

Review of PR #2175 found a second risk in the comment-run path. Verification
Integrity classifies applicability once from the pull request head at step
start, while the auditor follows a newly pushed head during its bounded wait.
A push that adds build- or visual-affecting files during an owner approval run
could therefore be audited with the earlier head's inapplicable proof. A
follow-up review found two narrower reuse paths: the audit can follow A → B
while the live head later returns to A, and a pull request body edit can change
the declared visual-impact requirement without changing the head. A third review
found the changed-file list used by the classifier was not yet bound. The
workflow now records the classified head SHA, a fingerprint of the
classification inputs (`head`, `base`, `body`) and a fingerprint of the
canonical changed-file list, compares them with the auditor's report SHA, the
final live pull request snapshot and the live changed-file list, and fails
closed on any mismatch.

## Scope boundaries

In scope:

- Separate `issue_comment` runs from `pull_request_target` runs in both checker
  workflows.
- Keep each comment run in its own group, so an unrelated comment cannot cancel
  another comment's approval run.
- Keep one stable group per pull request for `pull_request_target` runs, so a
  new pull request event still cancels an older superseded run.
- Keep the owner-only `/approve-` gate on comment jobs and every existing
  trigger, permission, checker and threshold unchanged.
- Bind Verification Integrity's trusted applicability to the exact head SHA,
  classification inputs and changed-file list it classified, and fail closed
  if the audited head, final live head, classification inputs or changed-file
  list differ.
- Add focused regression assertions and complete the follow-up on a branch and
  PR that do not touch PR #2174.

Out of scope:

- No change to `protected-files.yml` or any other workflow.
- No change to trusted checker scripts, required checks, approval commands,
  triggers, permissions or dependencies.
- No change to application code, assets, visual baselines, build output or
  deployment configuration.
- No edit, close or merge of PR #2174.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Unrelated comments never cancel the current PR check (Priority: P1)

An owner or automated reviewer checks a pull request while a scope or integrity
run is active. A bot or person posts an unrelated issue comment. The comment
still triggers the workflow, but its skipped run must not cancel the active
`pull_request_target` check.

**Why this priority**: The observed race cancelled the checks that prove the
current head passed and left only a skipped comment run.

**Independent Test**: Inspect both workflow concurrency keys and compare the key
for a `pull_request_target` event with the key for an `issue_comment` event on
the same pull request. The keys must differ, so GitHub places them in separate
groups.

**Acceptance Scenarios**:

1. **Given** an in-progress `pull_request_target` run for PR 2174, **When** any
   issue comment starts an `issue_comment` run for PR 2174, **Then** the two
   runs use different concurrency groups and the comment cannot cancel the PR
   run.
2. **Given** two different issue comments on the same pull request, **When**
   their workflow runs start, **Then** each comment has its own group and one
   cannot cancel the other.
3. **Given** a new `pull_request_target` event for the same pull request,
   **When** it starts while an older PR run is active, **Then** both share the
   stable PR group and the newer run still cancels the superseded one.

### User Story 2 - Owner approval comments still trigger the checks (Priority: P2)

The repository owner posts an `/approve-` command on a pull request. Both
checker workflows must still run for that owner comment, and an unrelated
comment must not cancel that approval run.

**Why this priority**: The owner approval path refreshes scope, governance and
verification evidence. Isolating comments must not disable it.

**Independent Test**: Inspect the comment job condition and confirm only a
repository-owner comment on a pull request that starts with `/approve-` runs
the job, and confirm each comment run gets its own concurrency group.

**Acceptance Scenarios**:

1. **Given** an owner comment starting with `/approve-` on a pull request,
   **When** the workflow starts, **Then** the checker job is eligible to run.
2. **Given** a bot or non-owner comment, or an owner comment without the
   approval prefix, **When** the workflow starts, **Then** the job stays
   skipped as before.
3. **Given** an owner approval run in progress, **When** another issue comment
   starts, **Then** the other comment cannot cancel the approval run.

### User Story 3 - Existing checker guarantees stay intact (Priority: P3)

The fix must change only concurrency grouping and the classified-head binding
that protects applicability from a head change. Existing triggers,
permissions, checker scripts, required evidence and owner authorization gates
must remain unchanged, and PR #2174 must stay open and unmerged on its own
branch.

**Why this priority**: A concurrency repair must not weaken a protected gate or
disturb the open Lucky Meter pull request.

**Independent Test**: Review the final diff: only the two concurrency blocks,
the classified-head guard in Verification Integrity, focused workflow-hygiene
tests, Spec Kit artifacts, feature pointer and Memory Bank context may change.
Check live PR state separately.

**Acceptance Scenarios**:

1. **Given** the completed change, **When** the workflow files are compared
   with the base, **Then** only explanatory comments, the concurrency group
   expressions and the classified-snapshot guard differ.
2. **Given** the completed change, **When** the repository tests run, **Then**
   existing workflow, applicability and checker assertions still pass.
3. **Given** the follow-up work, **When** PR #2174 is inspected, **Then** it
   remains open, unmerged and on its original branch.

### Edge Cases

- An `issue_comment` event occurs on a plain issue rather than a pull request:
  the job still skips, and the unique comment group cannot cancel any PR check.
- `github.event.pull_request.number` is absent on `issue_comment`, while
  `github.event.comment.id` is absent on `pull_request_target`: the existing
  number fallback and the `'pr'` comment fallback must keep producing valid,
  distinct groups.
- Two owner approval comments are posted close together: each gets its own
  group, so neither cancels the other.
- Two `pull_request_target` events happen close together, such as a push and a
  description edit: both use the same per-PR key and keep the existing
  cancel-superseded behaviour.
- A new commit lands after Verification Integrity classifies applicability but
  before the audit finishes, or the audited head and final live head differ
  from the classified snapshot (including an A → B → A head change): the job
  fails closed and does not publish the stale verification summary as evidence
  for the current head.
- The pull request body's declared visual impact or the pull request base
  changes while an owner approval audit waits: the classification-input
  fingerprint differs and the job fails closed so a fresh run recomputes
  applicability.
- A push sequence changes the changed-file list between the initial `pr.json`
  and `files.json` fetches, or during the audit: the canonical file-list
  fingerprint differs at the post-audit comparison and the job fails closed.
- The workflow fix is committed on a branch but not yet on `main`: trusted
  `pull_request_target` and `issue_comment` runs for a pull request use the
  default-branch workflow, so the new grouping takes effect only after merge.
  This limitation must be reported accurately, not bypassed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Both `pr-scope-verification.yml` and
  `verification-integrity.yml` MUST include the triggering event name in their
  workflow-level concurrency group.
- **FR-002**: Both workflows MUST include the issue comment ID in the group for
  `issue_comment` runs, so every comment run is isolated from every other
  comment run.
- **FR-003**: Both workflows MUST keep a stable group per pull request for
  `pull_request_target` runs and MUST keep `cancel-in-progress: true`, so newer
  pull request events still cancel superseded runs.
- **FR-004**: Both workflows MUST keep the owner-only `/approve-` condition for
  `issue_comment` jobs and MUST NOT change their triggers, permissions, job
  timeouts or checker invocations.
- **FR-005**: Regression tests MUST assert the complete active concurrency
  settings for both workflows, the complete owner-only `/approve-` job
  condition, and the classified-head, audited-head, classification-input and
  changed-file-list binding with its placement after the auditor returns.
- **FR-006**: The follow-up MUST be delivered on a branch and PR separate from
  PR #2174; PR #2174 MUST remain open and unmerged.
- **FR-007**: No application runtime, visualization, build, dependency or
  deployment behaviour may change.
- **FR-008**: Verification Integrity MUST record the pull request head SHA,
  classification inputs (`head`, `base`, `body`) and canonical changed-file
  list used for applicability classification and MUST fail closed when the
  auditor's report head, the final live head, the classification inputs or the
  live changed-file list differ from that snapshot, without reporting the
  stale result as current-head verification.

### Key Entities *(include if data involved)*

No persisted data is involved. The relevant technical values are:

- **Pull request or issue number**: the existing fallback number from
  `github.event.pull_request.number || github.event.issue.number`.
- **Event name**: `pull_request_target` or `issue_comment`.
- **Comment ID**: the unique ID for an `issue_comment` run, with a stable `pr`
  fallback for non-comment runs.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For the same pull request number, a `pull_request_target` event
  and an `issue_comment` event always evaluate to different concurrency group
  keys in both workflows.
- **SC-002**: Two different comment IDs on the same pull request always
  evaluate to different group keys in both workflows.
- **SC-003**: Two `pull_request_target` events on the same pull request always
  evaluate to the same group key, and `cancel-in-progress` remains `true`.
- **SC-004**: The focused workflow tests and `./freebuff-verify.sh --pre-submit`
  pass, and the final diff contains no trusted checker-script or application
  change.
- **SC-005**: PR #2174 remains open, non-draft, unmerged and on its own branch,
  while this task lives on a separate branch.
- **SC-006**: A Verification Integrity run whose audited head, final live head,
  classification inputs or changed-file list differ from its classified
  snapshot exits non-zero and never counts as current-head verification.

## Assumptions

- GitHub Actions evaluates workflow-level concurrency before job-level `if`, as
  observed in the PR #2174 cancellation.
- `github.event.comment.id` is available on `issue_comment` runs and
  `github.event.pull_request.number` is available on `pull_request_target`
  runs; the existing fallback expression covers the other event.
- Because both workflows run from the trusted default branch for these events,
  the new grouping protects PR runs only after the change merges to `main`.
  The current follow-up PR cannot retroactively change its own trusted
  `pull_request_target` workflow.
