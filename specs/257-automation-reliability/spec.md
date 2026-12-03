# Feature Specification: Automation Reliability and Owner Authorization

**Feature branch**: `freebuff/f405d10802b8995fa3f5120e`
**Created**: 2026-12-03
**Status**: Implemented

## User Scenarios & Testing

### Primary user story

As the repository owner, I authorize a protected-file change with one command in
the pull-request conversation instead of navigating an Actions deployment
screen, and I can see from the run itself when the scheduled updaters actually
fired.

### Acceptance scenarios

1. **Given** a pull request that changes `AGENTS.md`, **when** the protected-file
   gate runs, **then** it reports the exact command
   `/approve-protected-files <digest>` that authorizes *that* head and *that*
   description.
2. **Given** the owner posted that command, **when** the gate re-evaluates, **then**
   the authorization check passes and the consolidated report can reach `PASSED`.
3. **Given** the owner authorized a head, **when** a new commit or a description
   edit lands, **then** the earlier command no longer satisfies the gate and a
   fresh digest is required.
4. **Given** the description carries `Human Authorization: APPROVED`, **when** no
   owner command matches the current digest, **then** the gate fails: a
   declaration is never authorization.
5. **Given** a comment written by anyone other than the repository owner,
   **when** it contains the exact command line, **then** it never authorizes.
6. **Given** a scheduled Spec Kit updater run, **when** it starts, **then** it
   records the runner UTC time and the Atlantic time in its log so the
   Tuesday/Friday schedule can be verified from evidence rather than assumed.

### Edge cases

- The changed-file list cannot be read: detection fails closed and authorization
  cannot be skipped.
- The pull request changes between detection and authorization: the recomputed
  digest differs from the one the owner was shown, so the run fails closed and
  asks for a fresh command.
- `AGENTS.md` changes outside a dedicated governance pull request: the existing
  classifier still refuses the change before authorization is considered.
- A Dependabot pull request changes `package.json`: the submitter declaration is
  not applicable, but the owner authorization gate is still required.

## Requirements

- **FR-001**: Authorization MUST be one exact comment written by the
  authenticated repository owner. Nothing else may authorize a protected-file
  change.
- **FR-002**: The authorization digest MUST bind the current head SHA, the
  complete pull-request description text and the exact sorted list of protected
  files the pull request changes.
- **FR-003**: Any new commit, description edit or change to that protected-file
  list MUST invalidate an earlier authorization.
- **FR-004**: The `Human Authorization: APPROVED` declaration MUST remain
  required, and MUST never be read as authorization.
- **FR-005**: Detection MUST remain fail-closed and MUST keep running only
  trusted default-branch code; the pull-request head is never checked out.
- **FR-006**: The consolidated verification report MUST publish the identical
  command the gate verifies, produced by one shared implementation.
- **FR-007**: The gate MUST re-evaluate on `edited` pull requests and on owner
  approval comments, so a description edit or a new approval is reflected
  without a further commit.
- **FR-008**: Scheduled updater runs MUST record their trigger time so the
  declared Atlantic schedule can be verified from run evidence.
- **FR-009**: No other automation, scan, schedule, required check or security
  control may be disabled, skipped or weakened by this change.

## Success Criteria

- **SC-001**: One owner comment authorizes a protected-file change; the owner
  never needs to open an Actions deployment screen.
- **SC-002**: A stale command never authorizes a changed head, description or
  file list, proven by regression tests.
- **SC-003**: The gate and the report emit byte-identical commands for the same
  pull-request state, proven by a workflow-contract test.
- **SC-004**: Every scheduled updater run carries its UTC and Atlantic trigger
  time in its log.
