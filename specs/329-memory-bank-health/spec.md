# Feature Specification: Memory Bank health and context consolidation

**Feature Branch**: `chatgpt/329-memory-bank-health`
**Created**: 2026-12-21
**Status**: Implemented — repository automation and reviewer handoff remain pending.

**Input**: Owner authorized a repository maintenance pass to make the Memory Bank useful, current and distinct again, create a pull request, review the resulting automated/advisory findings and leave the PR open and unmerged.

## Context and audit findings

- All four required Memory Bank files were read in full and compared with the live `main` branch and current governance.
- Before this change, `activeContext.md` was 576 lines and approximately 101 KB. It described Spec 328's PR #2221 as open/unmerged and retained the pre-merge base SHA, although GitHub showed that PR merged into `main` at 2026-12-21 12:42:11 UTC.
- Before this change, `techContext.md` was 818 lines and approximately 124 KB. It mixed durable architecture with lengthy per-feature implementation detail, repeated measurements and historical verification transcripts.
- Before this change, `progress.md` was 862 lines and approximately 121 KB. It repeated detailed implementation and verification narratives already retained in the relevant Spec Kit records, including volatile PR/branch status.
- `projectBrief.md` was concise and correctly focused on project identity, user-facing boundaries, platform context and the separation between Memory Bank files. It is intentionally preserved without cosmetic rewriting.
- The live `AGENTS.md` already defines the four files' responsibilities, requires freshness/duplication/staleness checks, prohibits arbitrary byte/line caps and requires collection-accumulation measurement. No governance change is required.

## User Scenarios & Testing

### User Story 1 — Reliable current handoff (P1)

A future agent opens the Memory Bank and can identify the repository snapshot and latest milestone without being misled by old branches, open/merged PR statuses or an obsolete base SHA.

**Acceptance scenarios**

1. **Given** the current Memory Bank snapshot, **When** an agent reads `activeContext.md`, **Then** it sees the verified main commit and the latest milestone, and is told to query GitHub for volatile branch/PR/check state.
2. **Given** historical tasks, **When** an agent reads `activeContext.md`, **Then** completed historical tasks are not presented as current work or an assumed backlog.

### User Story 2 — Durable technical context (P1)

A future agent can locate the correct application, graphics, Lucky Meter, Lucky Card, audio, data and QA entry points without reading a duplicated transcript of individual Specs.

**Acceptance scenarios**

1. **Given** a technical task, **When** an agent reads `techContext.md`, **Then** it finds verified architecture and source paths, with task-specific detail delegated to current code and the corresponding Spec Kit record.
2. **Given** a feature-specific measurement or implementation contract, **When** an agent needs detail, **Then** the technical context points to the relevant Spec Kit records rather than copying old test logs.

### User Story 3 — Durable milestone history (P1)

A future agent can understand the important project evolution while using the numbered Spec Kit records for implementation and verification details.

**Acceptance scenarios**

1. **Given** the milestone index, **When** an agent reviews project progress, **Then** it sees significant dated outcomes grouped by period and linked feature ranges.
2. **Given** an old PR discussion or CI run, **When** it is not a durable milestone, **Then** it remains in GitHub/Spec Kit history rather than being repeated in the Memory Bank.

## Edge Cases

- A PR may merge immediately after a Memory Bank snapshot is written; the snapshot must direct agents to query GitHub rather than preserve a claim that the PR remains open.
- A detailed feature contract may still be useful after implementation; retain it in its Spec Kit directory rather than deleting it because a Memory Bank summary is shortened.
- Exact binary duplicates may still be cited by separate evidence records; preserve them unless their redundancy and lack of independent reference are proven.
- A file's size alone is not evidence that its content is unnecessary; do not introduce byte or line limits.

## Requirements

- **FR-001**: Preserve all four core Memory Bank files and their distinct roles.
- **FR-002**: Keep `projectBrief.md` unchanged because its current content is concise, relevant and correctly scoped.
- **FR-003**: Rewrite `activeContext.md` as a dated snapshot of the latest verified main state, with no stale branch/PR status cache and no historical tasks presented as active.
- **FR-004**: Consolidate `techContext.md` to stable, currently verified cross-cutting architecture, source entry points, system boundaries and durable QA facts. Link task details to their Spec Kit records.
- **FR-005**: Consolidate `progress.md` into a durable milestone index. Remove repeated PR/CI transcripts, stale status claims and per-test output already preserved in Spec Kit evidence.
- **FR-006**: Keep all existing Spec Kit feature directories, governance files and evidence files. This task does not authorize deletion or rewriting of historical evidence.
- **FR-007**: Measure Memory Bank sizes/lines and Spec Kit binary/evidence accumulation from the live repository; identify byte-identical duplicate groups and decide whether removal is justified by actual references.
- **FR-008**: Add this task's complete Spec Kit artifacts and update `.specify/feature.json` to point at this feature.
- **FR-009**: Do not change application code, dependencies, CI workflows, `AGENTS.md`, `.docs/` or protected deployment/data configuration.

## Key Entities

- **Memory Bank core file**: one of `projectBrief.md`, `activeContext.md`, `techContext.md`, `progress.md`.
- **Spec Kit feature record**: the task-scoped specification, plan, tasks, checklist and evidence under `specs/329-memory-bank-health/`.
- **Evidence collection**: committed, referenced images/audio/documents retained beneath Spec Kit feature directories.

## Success Criteria

- **SC-001**: All four Memory Bank core files remain present and each has a distinct, clearly described purpose.
- **SC-002**: The active snapshot uses the verified main SHA and does not describe an obsolete PR/branch as currently open.
- **SC-003**: Architecture information is preserved in a compact, source-linked technical reference; detailed feature implementation and test evidence remain in their Spec Kit records.
- **SC-004**: Progress records durable milestones without routine PR/CI transcripts or repeated per-test results.
- **SC-005**: The Spec Kit and evidence collection is measured; no historical evidence is deleted without proof that it is redundant and unreferenced.
- **SC-006**: The task has a complete spec, plan, tasks list, quality checklist and measurement evidence.

## Assumptions

- The owner authorized Memory Bank maintenance and creation of the PR, but did not authorize changing repository governance or deleting historical Spec Kit/evidence files.
- Current branch, PR and check status are volatile and must be verified live from GitHub.
- The Memory Bank is contextual project documentation; `AGENTS.md` and live repository state remain authoritative.
