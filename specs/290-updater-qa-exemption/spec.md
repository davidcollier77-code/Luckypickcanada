# Feature Specification: Scheduled document updaters pass the Spec Kit task gate

**Feature Branch**: `fix/290-updater-qa-exemption`

**Created**: 2026-12-12

**Status**: Approved for implementation

**Input**: Owner authorization to stop the always-on Spec Kit task-artifact gate from requiring feature-development paperwork for the two routine scheduled document-updater pull requests, while keeping human review and all other QA checks.

## User Scenarios & Testing

### User Story 1 — Documentation refresh is treated as document maintenance (Priority: P1)

As the repository owner, I need the scheduled documentation refresher to update only its approved `.docs/` snapshots without creating a separate feature spec, plan and task list.

**Independent Test**: A pull request from `github-actions[bot]` on `auto/docs-refresh` with a non-empty diff containing only `.docs/**` passes the Spec Kit task-artifact gate without feature artifacts.

### User Story 2 — Spec Kit updater is treated as document maintenance (Priority: P1)

As the repository owner, I need the scheduled Spec Kit updater to update only its approved integration manifests without creating a separate Spec Kit feature for the updater itself.

**Independent Test**: A pull request from `github-actions[bot]` on `update/spec-kit` with a non-empty diff containing only the updater's approved `.specify/` manifests passes the Spec Kit task-artifact gate without feature artifacts.

## Requirements

- **FR-001**: The documentation updater exemption MUST require GitHub's reported PR author to be `github-actions[bot]`.
- **FR-002**: The documentation updater exemption MUST require the explicitly forwarded `auto/docs-refresh` branch scope and a non-empty committed diff containing only `.docs/**` paths.
- **FR-003**: The Spec Kit updater exemption MUST require GitHub's reported PR author to be `github-actions[bot]`.
- **FR-004**: The Spec Kit updater exemption MUST require the explicitly forwarded `update/spec-kit` branch scope and a non-empty committed diff containing only `.specify/init-options.json`, `.specify/integration.json` or one-level `.specify/integrations/*.manifest.json` paths.
- **FR-005**: The two updater exemptions MUST NOT depend on raw Git commit author or committer email metadata; the workflows use different legitimate identity pairs.
- **FR-006**: A human-authored PR, missing comparison base, empty diff, missing forwarded branch, unexpected branch, mixed-scope diff or out-of-allowlist path MUST continue to fail closed and require the normal Spec Kit task artifacts.
- **FR-007**: The Dependabot maintenance exemption and its commit-identity checks MUST remain unchanged.
- **FR-008**: The Spec Kit gate MUST continue to run on every pull request and publish a real pass/fail result; it MUST NOT be skipped by a job-level actor condition.
- **FR-009**: Application verification, scope verification, protected-file authorization, verification integrity, security, dependency review and all other applicable QA checks MUST remain unchanged and active.
- **FR-010**: The two updater workflows' schedules, permissions, changed-file scopes and manual owner review process MUST remain unchanged.

## Success Criteria

- **SC-001**: The docs refresh regression fixture passes using the direct GitHub Actions bot author/committer identity.
- **SC-002**: The Spec Kit updater regression fixture passes using the observed create-pull-request owner-author / Actions-bot-committer identity.
- **SC-003**: A human PR on an updater branch, a missing branch signal, a mixed-scope diff, and an unexpected file remain rejected.
- **SC-004**: The existing Dependabot exemption tests remain unchanged and passing.
- **SC-005**: The always-on Spec Kit workflow continues to run the verifier and its regression suite on every PR.
- **SC-006**: No feature behavior, application source, dependencies, updater schedules or other QA workflow logic changes.

## Out of Scope

- Changing either updater's schedule, permissions, PR title/body or review-request behavior.
- Relaxing the path allowlists or exempting any other automation.
- Skipping, suppressing or weakening any QA checker other than removing the incorrect feature-artifact requirement for these two verified updater scopes.
- Fixing upstream documentation source errors reported separately by the documentation refresher.
