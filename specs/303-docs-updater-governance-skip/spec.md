# Feature Specification: Trusted documentation updaters pass governance reporting

**Feature Branch**: `fix/docs-updater-governance-skip`

**Created**: 2026-12-15

**Status**: Approved for implementation

**Input**: Owner request to repair the consolidated PR verification report failure where the Governance and Workflow Verification category incorrectly requires feature-development reporting from a trusted scheduled documentation updater.

## User Scenarios & Testing

### User Story 1 — Scheduled documentation refresh is recognised as maintenance (Priority: P1)

As the repository owner, I need the scheduled `auto/docs-refresh` pull request to be reported as documentation maintenance, without failing because it has no feature Spec Kit artifacts or human-only task declarations.

**Independent Test**: A PR authored by `github-actions[bot]`, on `auto/docs-refresh` (or its established nested branch form), with a complete non-empty changed-file list containing only `.docs/**` files from the same repository, receives an authorized `SKIPPED — NOT APPLICABLE` Governance result when governance declarations are absent.

### User Story 2 — Scheduled Spec Kit updater is recognised as maintenance (Priority: P1)

As the repository owner, I need the scheduled `update/spec-kit` pull request to receive the same narrow maintenance treatment for its explicitly approved `.specify/` integration-manifest files.

**Independent Test**: A PR authored by `github-actions[bot]`, on `update/spec-kit` (or its established nested branch form), with a complete non-empty changed-file list containing only the exact paths already allowlisted by the Spec Kit Gate, receives an authorized Governance skip when feature-development reporting is absent.

### User Story 3 — Non-updater PRs remain fail-closed (Priority: P1)

As the repository owner, I need human-authored PRs, unexpected branches, forks, missing or mismatched file evidence and mixed-scope changes to keep the normal Governance requirements.

**Independent Test**: A human author on an updater branch, a bot on an unknown branch, a bot on an updater branch with an out-of-allowlist path, or incomplete changed-file evidence does not receive the maintenance skip and continues through normal Governance validation.

## Edge Cases

- An updater branch with an empty changed-file list must not qualify.
- A reported `changed_files` count that differs from the complete GitHub file list must not qualify.
- Duplicate, malformed, absolute, traversal or backslash paths must not qualify.
- A rename/copy record must include its previous filename, and both the new and previous paths must satisfy the same branch allowlist.
- When a verified updater receives the not-applicable skip, stale or out-of-diff Spec Kit artifact references in the PR body must not leave residual Governance attention warnings.
- A documentation-refresh branch that includes an application or workflow file must not qualify.
- A Spec Kit updater branch that includes a nested or otherwise unapproved `.specify/` path must not qualify.
- The existing Dependabot maintenance exemption must retain its own verification and behavior.
- The existing Governance category must still fail for ordinary PRs whose declarations are missing or contain placeholders.

## Requirements

### Functional Requirements

- **FR-001**: The report MUST recognise only GitHub's reported `github-actions[bot]` author with bot actor type for a scheduled documentation-updater exemption.
- **FR-002**: The PR head MUST belong to the same repository as the base repository and its reported branch MUST match one of the two established updater branch scopes: `auto/docs-refresh` or `update/spec-kit`, including the existing nested-branch form.
- **FR-003**: The GitHub changed-file list MUST be non-empty, well-formed, unique, and complete according to the PR's `changed_files` count; head and base commit SHAs MUST both be present and distinct.
- **FR-004**: Rename/copy records MUST include a safe `previous_filename`, and both previous and current paths MUST satisfy the same updater allowlist.
- **FR-005**: `auto/docs-refresh` MUST allow only safe repository paths under `.docs/**`.
- **FR-006**: `update/spec-kit` MUST allow only `.specify/init-options.json`, `.specify/integration.json`, or one-level `.specify/integrations/*.manifest.json` paths, matching the existing Spec Kit Gate.
- **FR-007**: The Governance category MUST use a distinct, explicit authorized-skip authority for a verified scheduled documentation updater only when ordinary governance declarations are missing.
- **FR-008**: A trusted skip MUST be rendered as `SKIPPED — NOT APPLICABLE`, never as a claim that feature artifacts or human reporting were completed.
- **FR-009**: Protected-file, scope, verification-integrity, QA Checker, dependency-health and other applicable checks MUST remain active and unchanged.
- **FR-010**: The Dependabot maintenance exemption MUST remain unchanged.
- **FR-011**: All unverified, incomplete, malformed, human-authored, forked, mixed-scope or unexpected updater inputs MUST fail closed and continue normal Governance validation.
- **FR-012**: When the scheduled-updater skip is granted, the Governance category MUST clear all non-applicable artifact/reporting attention entries so they cannot override the authorized skip with a warning.

## Success Criteria

- **SC-001**: A verified `auto/docs-refresh` PR with only `.docs/**` paths passes Governance with an explicit not-applicable skip.
- **SC-002**: A verified `update/spec-kit` PR with only the established manifest allowlist passes Governance with an explicit not-applicable skip.
- **SC-003**: Negative regression cases for human authors, wrong bot type, wrong branch, forked head, empty or mismatched file evidence, malformed/duplicate paths, out-of-scope rename/copy sources and mixed scope reject the skip.
- **SC-004**: A verified updater with stale artifact paths in the PR body still receives a clean not-applicable Governance result with no residual attention warnings.
- **SC-005**: Existing Governance, Dependabot, protected-file and report-category tests remain valid.
- **SC-006**: The existing six-category report keeps its category names, order and status vocabulary.
- **SC-007**: No application code, deployment, dependency, visual, permission or updater-schedule changes are introduced.

## Assumptions

- GitHub's pull-request API supplies the bot actor, head ref, head/base repository identity and complete changed-file count/list to the existing report workflow.
- The branch names and file allowlists in `scripts/verify-speckit-task.sh` are the authoritative updater scopes; this repair mirrors those established boundaries rather than creating a new broader exemption.
- GitHub Actions runs the full Python QA-checker regression suite for this PR.