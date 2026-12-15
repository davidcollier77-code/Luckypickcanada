# Feature Specification: Restore the React Best-Practices Reference Source

**Feature Branch**: chatgpt/305-react-best-practices-source-repair

**Created**: 2026-12-15

**Status**: Source correction implemented; post-merge documentation refresh pending

**Input**: Owner request to permanently correct the failed React best-practices document download reported by documentation refresh PR #2179.

## User Scenarios & Testing

### User Story 1 — Refresh the complete React best-practices guide (Priority: P1)

When the Documentation Library updater processes the Vercel React best-practices entry, it retrieves the official full guide represented by the existing local snapshot, rather than a retired upstream path.

**Why this priority**: The current source returns HTTP 404 and causes the scheduled refresh to fail. The document is already present locally and exactly matches the upstream full reference, so the source pointer can be corrected without replacing or rewriting the guide.

**Independent Test**: Fetch the corrected source URL and compare its full content with the existing local snapshot. Then, after the correction is merged, confirm that the next normal updater run reports the source as unchanged or successfully updated, with no download failure for this entry.

**Acceptance Scenarios**:

1. **Given** the corrected manifest, **When** the configured URL is fetched, **Then** it returns the complete React best-practices reference and matches the current local snapshot byte-for-byte.
2. **Given** the next normal documentation refresh after merge, **When** the updater processes this library ID, **Then** it no longer requests the retired AGENTS.md path or reports its HTTP 404.
3. **Given** the replacement source becomes unavailable or returns invalid content, **When** the updater processes it, **Then** the existing retry, integrity-validation, failure-reporting and snapshot-preservation safeguards remain active.

### User Story 2 — Keep source provenance accurate (Priority: P2)

Maintainers can identify the actual upstream file used by the local React best-practices reference.

**Why this priority**: The attribution record must agree with the authoritative manifest so the same stale path is not reintroduced during future maintenance.

**Independent Test**: Confirm that the attribution record identifies REFERENCE.md, retains the upstream repository and MIT license statement, and that the manifest's ID, type, inventory and group routing remain unchanged.

**Acceptance Scenarios**:

1. **Given** the corrected source mapping, **When** maintainers inspect the attribution record, **Then** it identifies skills/react-best-practices/REFERENCE.md as the full-guide source.
2. **Given** the correction, **When** the manifest is compared with its base version, **Then** only the intended URL value differs.

## Edge Cases

- The upstream team changes or removes REFERENCE.md; the updater must fail closed and preserve the last known-good snapshot.
- SKILL.md remains available but contains skill metadata and quick-reference material rather than the complete compiled guide; it must not be substituted for the full reference.
- The automated refresh branch contains older snapshots and timestamps; its baseline preparation must continue to take authoritative source mappings from main.
- Other documentation sources may fail independently; this correction must not hide or reclassify their failures.

## Requirements

### Functional Requirements

- **FR-001**: The source entry /vercel-labs/agent-skills/react-best-practices MUST use https://raw.githubusercontent.com/vercel-labs/agent-skills/main/skills/react-best-practices/REFERENCE.md.
- **FR-002**: The source entry MUST retain its existing library identifier, URL source type, inventory membership and creation/polishing group memberships.
- **FR-003**: The attribution record MUST identify skills/react-best-practices/REFERENCE.md as the upstream full-guide source and retain the MIT license attribution.
- **FR-004**: The existing React best-practices snapshot MUST remain unchanged because it already exactly matches the verified upstream REFERENCE.md file.
- **FR-005**: The updater's retry, content validation, integrity checks, fail-closed report and last-known-good snapshot preservation MUST remain unchanged.
- **FR-006**: Other manifest sources, group order, inventory, githubShas and lastUpdated MUST remain unchanged by this source correction.
- **FR-007**: The next normal documentation refresh after merge MUST verify that the corrected source is processed without the retired-path download failure.

## Key Entities

- **Documentation source entry**: The owner-maintained source URL, stable library ID, source type, inventory membership and routed groups.
- **Local documentation snapshot**: The current complete React best-practices Markdown file that must be preserved.
- **Source attribution record**: The human-maintained repository and license provenance for the reference material.

## Success Criteria

### Measurable Outcomes

- **SC-001**: The corrected raw upstream URL returns HTTP 200 and its full content has the same Git blob SHA and bytes as the checked-in snapshot.
- **SC-002**: The semantic manifest diff contains exactly one value change: the React best-practices source URL.
- **SC-003**: The attribution metadata names REFERENCE.md and retains its repository and MIT license information.
- **SC-004**: The PR changes no generated documentation snapshot, updater implementation, updater regression test, dependency, workflow or application file.
- **SC-005**: After owner merge, the next normal refresh completes without the retired AGENTS.md download failure for this document.

## Assumptions

- The complete guide is the content represented by the existing 108,212-byte snapshot, not the shorter SKILL.md entrypoint.
- The upstream REFERENCE.md file remains the intended full compiled source because its current Git blob SHA exactly matches the checked-in snapshot.
- The next scheduled refresh after owner merge is the appropriate end-to-end test; this task does not manually dispatch the workflow.
- Other failures in future refresh reports must still be reported rather than being hidden by this source correction.
