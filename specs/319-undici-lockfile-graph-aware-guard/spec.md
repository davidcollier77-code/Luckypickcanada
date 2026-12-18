# Feature Specification: Make the Undici Lockfile Guard Match the Resolved Graph

**Feature Branch**: `chatgpt/319-undici-lockfile-graph-aware-guard`

**Created**: 2026-12-18

**Status**: Implemented; GitHub verification pending

**Input**: Repair the failing Undici guard exposed by PR #2205 without changing its dependency updates, the existing major-scoped security overrides, or Dependabot's narrow maintenance scope.

## User Scenarios & Testing

### User Story 1 — Valid dependency updates pass when an overridden major is unused (Priority: P1)

As a repository maintainer, I need the Undici security guard to reflect the versions actually present in pnpm's lockfile graph, so routine dependency updates do not fail merely because a major-scoped override currently has no consumer.

**Why this priority**: PR #2205 retains all three configured overrides, but its updated graph contains Undici 6.29.1 and 8.13.1 only. Requiring a 7.30.2 lockfile snapshot when no dependency resolves Undici 7 rejects a valid graph.

**Independent Test**: Run the focused Undici guard against the current main graph and the lockfile graph from PR #2205. Both should pass when every version actually present matches its configured major's patched release, even though the PR graph has no Undici 7 snapshot or edge.

**Acceptance Scenarios**:

1. **Given** the manifest contains the `undici@6`, `undici@7` and `undici@8` overrides, **When** the lockfile graph contains only majors 6 and 8, **Then** the guard passes without requiring an unused major-7 lockfile entry.
2. **Given** a lockfile graph contains all three majors, **When** the guard runs, **Then** each major must resolve to its own configured patched version.
3. **Given** the lockfile graph contains a version below its configured patched release, **When** the guard runs, **Then** it fails.

### User Story 2 — Preserve fail-closed security regression coverage (Priority: P1)

As a reviewer, I need the guard to keep rejecting missing manifest overrides, unexpected Undici majors, inconsistent lockfile snapshots and resolved edges, and vulnerable 8.12.x resolutions, so correcting the unused-major assumption does not weaken the security policy.

**Why this priority**: The original regression guard protects a cross-major security boundary. The repair must change only the incorrect assumption about which packages appear in the current graph.

**Independent Test**: Review the manifest assertions and lockfile checks, then run the focused Vitest file against the repository graph.

**Acceptance Scenarios**:

1. **Given** any of the three major-scoped manifest overrides is removed or changed, **When** the guard runs, **Then** it fails.
2. **Given** the lockfile snapshot set and resolved-edge set differ, **When** the guard runs, **Then** it fails.
3. **Given** a resolved major has no configured patched release or resolves to a different version, **When** the guard runs, **Then** it fails.
4. **Given** an Undici 8.12.x edge appears, **When** the guard runs, **Then** it fails.

## Edge Cases

- A supported major can remain configured in `package.json` without appearing in the current lockfile when no dependency consumes it.
- An empty or unparseable snapshot/edge result must not pass vacuously.
- An unexpected Undici major must fail rather than being silently accepted.
- The snapshots and resolved edges must describe the same set of versions.
- A 6.x or 7.x consumer must never be forced across its major to satisfy the 8.x consumer.

## Requirements

### Functional Requirements

- **FR-001**: The guard MUST continue to assert the exact `undici@6`, `undici@7` and `undici@8` override values and the absence of a bare `undici` override.
- **FR-002**: The guard MUST require non-empty Undici snapshot and resolved-edge sets.
- **FR-003**: The guard MUST require the distinct snapshot versions and resolved-edge versions to match.
- **FR-004**: The guard MUST compare every version actually present in the lockfile graph with the configured patched release for that version's major.
- **FR-005**: A lockfile major with no configured patched version MUST fail.
- **FR-006**: The guard MUST continue to reject Undici 8.12.x edges and versions below their major's patched floor.
- **FR-007**: The change MUST NOT modify `package.json`, `pnpm-lock.yaml`, application/runtime code, dependency policy, Playwright configuration or visual baselines.

## Success Criteria

### Measurable Outcomes

- **SC-001**: The current main lockfile graph with Undici 6.29.1, 7.30.2 and 8.13.1 passes.
- **SC-002**: The #2205 lockfile graph with Undici 6.29.1 and 8.13.1, and no major-7 consumer, passes.
- **SC-003**: A changed version, unexpected major, empty parse result or snapshot/edge mismatch fails the guard.
- **SC-004**: All three major-scoped manifest overrides remain independently asserted.

## Assumptions

- The major-scoped overrides are policy and stay in `package.json`, even when a major is not used by the current dependency graph.
- The pnpm lockfile records the dependency graph actually resolved for the current importer set; unused override entries do not require synthetic snapshots.
- This is a test-contract repair only. Dependency updates and lockfile generation remain the responsibility of the separate Dependabot PR.
