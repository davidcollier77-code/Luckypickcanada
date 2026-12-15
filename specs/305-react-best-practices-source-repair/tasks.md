# Tasks: Restore the React Best-Practices Documentation Source

**Input**: Design documents from specs/305-react-best-practices-source-repair/

**Prerequisites**: spec.md, research.md and plan.md

## Phase 1: Inspect and Specify

- [X] T001 Read the current AGENTS.md, all four Memory Bank core files, .docs/manifest.json, the React best-practices snapshot, attribution metadata, PR_SUBMISSION.md and relevant QA workflows.
- [X] T002 Inspect PR #2179 and confirm the exact failing source URL, HTTP 404 and report status.
- [X] T003 Verify the upstream REFERENCE.md file, its Git blob SHA and byte-for-byte equality with the existing snapshot; distinguish it from SKILL.md.
- [X] T004 Review Spec Kit, PR-scope, protected-file, Application Verification, Visual QA, build-applicability and consolidated-report requirements.

## Phase 2: Plan and Implement — User Story 1 (P1)

**Goal**: Restore the official full-guide source while preserving the existing snapshot and updater safeguards.

- [X] T005 Change only the URL for /vercel-labs/agent-skills/react-best-practices in .docs/manifest.json to the verified upstream REFERENCE.md raw URL.
- [X] T006 Verify that source type, ID, inventory, creation/polishing group membership and ordering remain unchanged.
- [X] T007 Preserve .docs/creation/_vercel-labs_agent-skills_react-best-practices.md without rewriting or replacing it.
- [X] T008 Keep scripts/refresh-docs.js, scripts/test-refresh-docs.js and .github/workflows/refresh-docs.yml unchanged so retries, integrity checks, snapshot preservation, failure reporting and schedule remain intact.

## Phase 3: Provenance — User Story 2 (P2)

**Goal**: Keep the human-maintained attribution record consistent with the operational source registry.

- [X] T009 Update only the active React best-practices source path in .docs/AGENT_SKILL_ATTRIBUTION.md from AGENTS.md to REFERENCE.md; preserve the repository, SKILL.md metadata reference and MIT license statement.
- [X] T010 Point .specify/feature.json to specs/305-react-best-practices-source-repair and add this feature's specification, research, plan, tasks and requirements checklist.

## Phase 4: Verify and Hand Off

- [X] T011 Parse the manifest and verify the corrected URL, source type, inventory membership, both routed groups and exact one-value semantic manifest change.
- [X] T012 Confirm the upstream REFERENCE.md and existing local snapshot have the same content and Git blob SHA; verify the attribution path and MIT statement.
- [X] T013 Review the full intended path list against the task scope and confirm that no updater code, regression test, workflow, dependency, application file or generated snapshot is changed.
- [ ] T014 Run the existing Node.js 26 documentation-refresh regression suite in an authorized environment. NOT RUN in ChatGPT: the owner-provided ChatGPT setup restriction prohibits repository shell scripts/project test commands, and the available runtime is Node.js 22.16.0 while the repository requires Node.js 26.x. The PR's Application Verification runs the suite.
- [ ] T015 After the owner merges the source correction, confirm that the next normal scheduled documentation refresh processes this source without the retired AGENTS.md HTTP 404. PENDING — requires owner merge and a subsequent normal workflow run.

## Dependencies and Execution Order

Source verification precedes specification and planning. The single manifest URL and attribution path are changed only after the candidate file is proven to match the snapshot. GitHub PR checks follow creation. The end-to-end refresh depends on owner merge and the next normal schedule.

## Parallel Opportunities

No parallel implementation is warranted for this tightly scoped metadata correction.

## Implementation Strategy

Deliver one regular, non-draft PR containing the exact source mapping, matching provenance update and Spec Kit artifacts. Do not alter the bot's auto/docs-refresh branch, manually dispatch the refresh or merge the PR. Owner merge followed by the next normal refresh provides the end-to-end confirmation.
