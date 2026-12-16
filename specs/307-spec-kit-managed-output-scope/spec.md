# Feature Specification: Spec Kit updater managed-output scope

**Feature Branch**: `fix/spec-kit-managed-output-scope`

**Created**: 2026-12-16

**Status**: Implemented; PR verification pending

**Input**: Repair the failed Spec Kit Gate and Governance reporting for PR #2185. The scheduled updater changed `.specify/scripts/bash/common.sh`, which is recorded as a managed file in the existing Spec Kit integration manifest, but the two trusted-updater allowlists recognize only integration metadata and integration manifests.

## User Scenarios & Testing

### User Story 1 — Legitimate Spec Kit updates pass the maintenance gate (Priority: P1)

As the repository owner, I need the scheduled `update/spec-kit` automation to update all of its installed Spec Kit integration output families without having to create a feature specification, plan and task list for the updater itself.

**Why this priority**: The current gate rejects a legitimate managed integration update and leaves the scheduled update PR blocked even after the owner has approved the update.

**Independent Test**: A GitHub Actions-authored PR on the same-repository `update/spec-kit` branch, with a complete non-empty diff containing only the established managed Spec Kit output families, receives the trusted maintenance exemption in the Spec Kit task-artifact gate and the Governance report. The observed `.specify/scripts/bash/common.sh` change is included.

**Acceptance Scenarios**:

1. **Given** an eligible `update/spec-kit` PR changes `.specify/scripts/bash/common.sh`, **When** the Spec Kit Gate runs, **Then** the automation exemption is applied and feature task artifacts are not required.
2. **Given** an eligible updater PR changes an installed Bash integration script, Python integration helper, Markdown template, integration manifest or integration-state file, **When** both trusted-updater verifiers run, **Then** both apply the same narrow maintenance scope.
3. **Given** the same PR evidence is used by the consolidated report, **When** Governance is evaluated without feature-development declarations, **Then** the report records `SKIPPED — NOT APPLICABLE` for non-applicable feature reporting rather than a failure.

### User Story 2 — Unexpected changes remain fail-closed (Priority: P1)

As the repository owner, I need the maintenance exemption to reject unexpected files, mixed-purpose changes and untrusted PRs so the updater cannot be used as a general-purpose bypass.

**Why this priority**: The exemption is a trust boundary. Making it broader than the actual installed integration outputs would weaken normal feature-task enforcement.

**Independent Test**: Regression tests prove that a human author, wrong branch, forked head, missing branch evidence, incomplete/empty diff, mixed application or documentation changes, nested managed directories, unlisted file extensions and arbitrary `.specify/` files do not qualify.

**Acceptance Scenarios**:

1. **Given** a path such as `.specify/feature.json`, `.specify/scripts/bash/unmanaged.txt` or a nested script/template path, **When** the updater verifier examines it, **Then** the maintenance exemption is denied.
2. **Given** an otherwise eligible updater PR also changes an application, workflow, or `.docs/` path, **When** the verifier examines the full diff, **Then** the maintenance exemption is denied.
3. **Given** a PR is authored by a human, targets a fork, uses an unknown branch or lacks complete GitHub evidence, **When** the verifier runs, **Then** ordinary task-artifact and Governance requirements remain in force.

## Edge Cases

- A direct child of `.specify/scripts/bash/` or `.specify/templates/` is not managed output unless that exact path appears in the installed manifest and explicit allowlist; lookalike `.sh`, `.py` or `.md` files remain rejected.
- A nested child under `.specify/scripts/bash/` or `.specify/templates/` is not managed output.
- A Markdown template must be a direct child of `.specify/templates/`.
- Only the exact `generic.manifest.json` and `speckit.manifest.json` files are updater-managed manifests; an unlisted manifest in the same directory remains rejected.
- `.specify/.gitignore` is an installed integration file; other arbitrary root-level `.specify/` files remain excluded.
- The documentation updater's `auto/docs-refresh` scope and Dependabot's independent maintenance exemption remain unchanged.
- Rename/copy source paths must continue to satisfy the same updater allowlist.
- GitHub's changed-file count, same-repository identity, actor type, head/base SHAs and branch evidence remain mandatory.

## Requirements

### Functional Requirements

- **FR-001**: The Spec Kit Gate MUST recognize only the existing trusted Actions author, same-repository `update/spec-kit` branch, complete non-empty changed-file evidence and exact managed-output scope.
- **FR-002**: The `update/spec-kit` path allowlist MUST include only `.specify/init-options.json`, `.specify/integration.json`, `.specify/integrations/generic.manifest.json` and `.specify/integrations/speckit.manifest.json` from the integration-state/manifest group.
- **FR-003**: The allowlist MUST include only the exact integration files listed by the installed `.specify/integrations/speckit.manifest.json`: six Bash scripts (`setup-plan.sh`, `resolve-template.sh`, `check-prerequisites.sh`, `create-new-feature.sh`, `common.sh`, `setup-tasks.sh`), `markdown_sections.py`, the five named templates, and `.specify/.gitignore.
- **FR-004**: The allowlist MUST NOT use directory or extension patterns for Spec Kit files. A direct-looking but unlisted `.sh`, `.py`, `.md` or `.manifest.json` path MUST remain rejected. Nested paths, feature state, constitution files and unrelated paths MUST remain rejected unless the exact path is explicitly listed.
- **FR-005**: The Python scheduled-updater verifier used by the consolidated Governance report MUST enforce the same accepted and rejected path families as the shell Spec Kit Gate.
- **FR-006**: Regression tests MUST exercise the observed `.specify/scripts/bash/common.sh` failure, every accepted output family, and representative unexpected paths in both verification paths.
- **FR-007**: The report-level Governance regression MUST prove that the same legitimate Spec Kit updater evidence produces the authorized not-applicable result.
- **FR-008**: Existing documentation-refresh, Dependabot, ordinary feature-task, protected-file, scope-approval and verification-integrity behavior MUST remain unchanged.
- **FR-009**: The workflow triggers, permissions, checkout behavior, job conditions and verification steps MUST remain unchanged.

## Success Criteria

- **SC-001**: The current `.specify/scripts/bash/common.sh` path is accepted for an otherwise fully verified `update/spec-kit` PR by both the shell gate and Python updater verifier.
- **SC-002**: The accepted exact paths match the current installed Spec Kit integration manifest's files and the explicitly listed updater metadata paths; both verifiers use identical exact-path sets.
- **SC-003**: Regression tests reject arbitrary `.specify/` paths, nested managed-output paths, unsupported extensions, mixed-purpose changes and untrusted updater evidence.
- **SC-004**: The report-level test records `SKIPPED — NOT APPLICABLE` for verified feature-development reporting without labelling the skipped item as passed.
- **SC-005**: The existing six-category report, updater schedules, workflow permissions and other verification checks remain unchanged.

## Assumptions

- `.specify/integrations/speckit.manifest.json` is the existing record of installed Spec Kit integration files; its current entries include `.specify/scripts/bash/common.sh`, other direct Bash integration scripts, Python helpers, Markdown templates and `.specify/.gitignore`.
- The updater's legitimate branch and author evidence remains `github-actions[bot]` on `update/spec-kit`; PR content and approval comments do not create the exemption. An upstream integration that adds or renames a managed file must receive a separately reviewed allowlist update before that new path is exempt.
- GitHub Actions supplies the required runtime and is the authoritative environment for executable verification.
