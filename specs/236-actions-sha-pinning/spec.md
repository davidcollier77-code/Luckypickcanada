# Feature Specification: Immutable GitHub Actions References and Accurate Version Comments

**Feature Branch**: `freebuff/c24436fe0efaccf1965e5676-actions-sha-pinning`

**Created**: 2026-11-29

**Status**: Implemented — verification recorded in `tasks.md` and the pull request

**Input**: User description: "Review the GitHub Actions workflows for mutable action references and stale version comments. Pin eligible actions to verified full commit SHAs, using the official upstream repository and matching release. Keep the existing action versions. Correct version comments to match the pinned releases. Preserve workflow triggers, permissions, conditions and behaviour. Do not modify Pullfrog, Amazon Q or Graphite."

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Every third-party action reference in the QA and documentation workflows is immutable (Priority: P1)

As the repository owner, I need every eligible `uses:` reference to resolve to an immutable commit rather than a mutable tag, so a compromised or retargeted tag cannot change what runs in this repository's workflows.

**Why this priority**: A mutable tag (`@v4`, `@v6`, `@v7.0.2`) can be moved by the upstream owner or an attacker. Four references across two workflows were still tags while the rest of the repository already used full commit SHAs.

**Independent Test**: Inspect every `uses:` line in `.github/workflows` and confirm that all references outside the excluded reviewer workflow are full 40-character commit SHAs, and that each SHA is the commit the named release tag points to in the official upstream repository.

**Acceptance Scenarios**:

1. **Given** `refresh-docs.yml`, **When** the workflow is read, **Then** `actions/checkout` is pinned to `11d5960a326750d5838078e36cf38b85af677262` (`v4.4.0`) and `actions/setup-node` to `249970729cb0ef3589644e2896645e5dc5ba9c38` (`v6.5.0`).
2. **Given** `visual-qa.yml`, **When** the workflow is read, **Then** `actions/cache` is pinned to `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` (`v6.1.0`) and `actions/upload-artifact` to `cf430e030ddbb5b0abf93d22962f4752f3646cd9` (`v7.0.2`).
3. **Given** the pinned references, **When** each SHA is resolved in its upstream repository, **Then** it is the commit object of the named release tag, so pinning moved no version.

---

### User Story 2 — Version comments name the release the commit belongs to (Priority: P2)

As a reviewer, I need the trailing comment on each pinned reference to name the release that commit actually is, so an audit does not have to re-resolve SHAs by hand and a wrong comment cannot mislead a future upgrade decision.

**Why this priority**: Two `pnpm/action-setup` references in `deploy-updater-scheduler.yml` carried the same SHA as the correctly commented `v6.1.1` references elsewhere but were labelled `# v4.0.0`. The label was stale, not the pin.

**Independent Test**: Compare every `# vX.Y.Z` comment in `.github/workflows` with the release tag that owns its SHA.

**Acceptance Scenarios**:

1. **Given** `deploy-updater-scheduler.yml`, **When** both `pnpm/action-setup` steps are read, **Then** each is labelled `# v6.1.1`, matching the SHA's annotated tag.
2. **Given** the whole workflow directory, **When** comments and SHAs are compared, **Then** no comment names a release other than the one its SHA belongs to.

---

### User Story 3 — Excluded reviewers and workflow behaviour are untouched (Priority: P1)

As the repository owner, I need the excluded review integrations and every trigger, permission, condition and step to remain exactly as they are, so this maintenance change cannot alter how the repository is reviewed or how any workflow runs.

**Why this priority**: The change is reference pinning only. Any behavioural drift — a changed trigger, permission, condition, input or step order — would be an unrequested regression in protected CI.

**Independent Test**: Review the complete diff and confirm it contains only `uses:` lines, their comments and one test assertion; confirm `pullfrog.yml` is byte-identical; confirm each edited workflow still parses as YAML with the same keys.

**Acceptance Scenarios**:

1. **Given** `.github/workflows/pullfrog.yml`, **When** the diff is reviewed, **Then** the file is not modified and still contains `pullfrog/pullfrog@v0` and `actions/checkout@v6`.
2. **Given** the three edited workflows, **When** their YAML is parsed, **Then** `on`, `permissions`, `concurrency`, `jobs`, step names, step order, conditions and `with` inputs are unchanged.
3. **Given** `.amazonq` and Graphite configuration, **When** the diff is reviewed, **Then** no Amazon Q or Graphite file is modified.

## Edge Cases

- A tag that is an annotated tag object: the pinned value must be the **commit** the tag resolves to, not the tag object's own SHA (`pnpm/action-setup` `v6.1.1` is an annotated, signed tag).
- A `uses:` line inside a heredoc or a shell string is not a workflow reference and must not be rewritten.
- A reference belonging to the excluded reviewer workflow stays mutable by owner instruction, even though every other reference is pinned.
- A newer major of an action exists (`actions/checkout` `v7`, `actions/setup-node` `v7`): this task pins the version already in use and does not upgrade it.
- A test asserting the previous tag string must be updated with the pin, not deleted, so the caching contract stays covered.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every `uses:` reference in `.github/workflows` outside `pullfrog.yml` MUST be a full 40-character commit SHA.
- **FR-002**: Each pinned SHA MUST equal the commit the named upstream release tag points to, verified against the official upstream repository.
- **FR-003**: A trailing `# vX.Y.Z` comment MUST name the release that owns the pinned SHA.
- **FR-004**: Action versions MUST NOT change: this is SHA pinning plus comment correction, not an upgrade.
- **FR-005**: Workflow triggers, permissions, concurrency, conditions, step names, step order, inputs, scripts and behaviour MUST be preserved.
- **FR-006**: `.github/workflows/pullfrog.yml`, the Amazon Q configuration and the Graphite configuration MUST NOT be modified, pinned, upgraded or reconfigured.
- **FR-007**: The existing caching guard test MUST keep covering the cache step and assert the pinned reference instead of the mutable tag.
- **FR-008**: No application, dependency, configuration, hosting, secret or deployment file may change.

### Key Entities

- **Workflow reference**: a `uses:` value plus its trailing release comment, in one of the `.github/workflows/*.yml` files.
- **Upstream tag resolution**: the mapping from an action's release tag to its commit SHA, obtained from the official upstream repository (including annotated-tag dereferencing).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero mutable `uses:` references remain outside the excluded reviewer workflow (from 4 to 0).
- **SC-002**: Zero stale release comments remain in `.github/workflows` (from 2 to 0).
- **SC-003**: All edited workflows parse as YAML and the changed-file count outside `specs/`, `memory-bank/` and the single test is exactly four.
- **SC-004**: The focused caching guard test and the full unit suite pass, and `pullfrog.yml` is byte-identical to its base revision.

## Assumptions

- The four references are eligible for pinning because they are maintained actions in official `actions/*` repositories with published release tags.
- The Pullfrog exclusion is absolute and extends to its `actions/checkout@v6` reference, because pinning that line would modify the excluded workflow.
- Amazon Q and Graphite have no GitHub Actions workflow file in `.github/workflows`; their configuration directories are out of scope regardless.
- No action version upgrade is wanted in this task, even where a newer major exists.
