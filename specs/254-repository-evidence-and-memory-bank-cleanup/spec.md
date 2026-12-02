# Feature Specification: Repository Evidence and Memory Bank Cleanup

**Feature Branch**: 254-repository-evidence-and-memory-bank-cleanup
**Created**: 2026-12-02
**Status**: Implemented in task branch; automated verification pending; full Git-history rewrite deferred
**Input**: Owner authorization to remove screenshots that are not useful, clean redundant Spec Kit/evidence clutter, restore the four Memory Bank files to useful context, and investigate safe removal of screenshots from Git history.

## User Scenarios & Testing

### User Story 1 — Keep useful visual evidence without repository screenshot accumulation (Priority: P1)

A maintainer can distinguish production artwork, automated regression baselines, curated feature evidence and temporary browser captures. The repository retains only screenshots that materially support a current feature record or an approved baseline.

**Independent Test**: Compare the before/after tree inventory, verify all public assets, all three Playwright baselines and all Spec Kit evidence images remain, and verify that deleted images were duplicates, unreferenced captures or redundant intermediate frames.

**Acceptance Scenarios**
1. Given a screenshot is a production asset, a committed Playwright baseline or a curated Spec Kit evidence image, when cleanup runs, then it remains unchanged.
2. Given a generated capture is unreferenced, superseded or a redundant intermediate frame, when cleanup runs, then only the identified file is removed and the associated evidence record remains accurate.
3. Given a capture utility or opt-in Playwright test creates a new screenshot, when it runs, then the output is written to ignored test-results/ or is ignored by the artifact-raster policy.

### User Story 2 — Keep Memory Bank files useful at task initialization (Priority: P1)

An agent can load four short, distinct files describing product identity, current work, verified technical context and meaningful milestones without reading hundreds of lines of completed task transcripts.

**Independent Test**: Read all four files and confirm they have distinct responsibilities, accurate current platform/runtime facts, no stale open-PR status and no duplicated task-by-task review/CI transcripts.

**Acceptance Scenarios**
1. Given project identity is stable, when the Memory Bank is read, then projectBrief.md remains concise and unchanged.
2. Given a task is active, when activeContext.md is read, then it describes only the current task and real outstanding work.
3. Given architecture or tooling has changed, when techContext.md is read, then it contains current verified facts and not historical troubleshooting transcripts.
4. Given work is completed, when progress.md is read, then only durable milestones and decisions are recorded.

### User Story 3 — Understand and safely stage Git-history cleanup (Priority: P1)

The owner can distinguish current-tree cleanup from actual removal of historical Git objects and can see the prerequisites and risks before any history rewrite.

**Independent Test**: Compare the current repository tree and GitHub repository-size metadata, inspect branch/tag reachability, and verify that the submitted cleanup does not claim to remove prior historical objects.

**Acceptance Scenarios**
1. Given a screenshot is deleted from the current tree, when Git history is inspected, then the report explains that the older blob remains reachable until the relevant refs are rewritten.
2. Given there are many remote branches and tags, when a history rewrite is proposed, then every ref is inventoried and a recoverable full mirror/bundle exists before any force update.
3. Given a full mirror or complete ref inventory is unavailable, when cleanup is submitted, then no destructive history rewrite or force-push is attempted and the limitation remains explicit.

## Requirements

- **FR-001**: Preserve all public/ media assets, all three committed Playwright screenshot baselines and every image stored inside the seven Spec Kit feature folders that contain curated image evidence.
- **FR-002**: Remove only the 82 inventoried generated/redundant raster captures and two generated report JSON files listed by the implementation change; do not delete evidence directories or specifications wholesale.
- **FR-003**: Reduce the Spec 170 screenshot set to its ten indexed representative before/after frames while retaining the complete captured performance/debug measurements in the four remaining reports.
- **FR-004**: Replace the four exact duplicate Spec 192 before-images with references to the byte-identical canonical Spec 184 captures before deleting the duplicate copies.
- **FR-005**: Send the opt-in responsive-composition and generic site-screenshot utility outputs to ignored test-results/.
- **FR-006**: Ignore generated raster screenshot formats under artifacts/ without ignoring public/, Spec Kit evidence images or Visual QA baselines.
- **FR-007**: Add regression coverage for ignore behavior, capture output locations and existence/reference of retained evidence.
- **FR-008**: Preserve all four Memory Bank core files. Keep projectBrief.md unchanged; consolidate activeContext.md, techContext.md and progress.md into their distinct responsibilities.
- **FR-009**: Do not modify AGENTS.md, .docs/, Playwright configuration, baseline images, application artwork, application behavior, dependencies, workflows, deployment configuration or production data.
- **FR-010**: Do not claim a Git-history purge from a current-tree deletion commit. Any historical rewrite must first have a full mirror and recovery bundle, an exhaustive ref inventory, a reviewed branch/tag disposition and a separately verified rewrite procedure.
- **FR-011**: Identify and document the placeholder-only shell at `specs/010-enhance-homepage-golden/` (three files, 58 bytes). Preserve it unchanged in this PR because the fail-closed Spec Kit gate requires all changed task artifacts to belong to one feature directory.
- **FR-012**: Inventory Spec Kit ID collisions without renumbering folders in this cleanup. The audit must identify each duplicate numeric prefix and preserve all affected source records until cross-references and branch history can be reconciled.

## Success Criteria

- **SC-001**: The current-tree cleanup removes 82 raster captures and two generated report files totalling 97,463,607 bytes (92.95 MiB).
- **SC-002**: All 116 public/ images, all 46 Spec Kit evidence images and all three Playwright baselines remain unchanged.
- **SC-003**: The Spec 170 evidence index names only retained screenshot files, and all captured performance/debug metrics remain available.
- **SC-004**: New screenshot outputs from the adjusted capture utilities and the responsive-composition evidence test go to ignored test-results/; the regression test protects this contract.
- **SC-005**: The Memory Bank remains four files with distinct purposes; the project brief is unchanged and obsolete task transcripts are removed from the other three.
- **SC-006**: The PR and report explicitly state that historical Git objects have not been purged. The full history rewrite remains a separate migration until its backup/ref prerequisites are met.
- **SC-007**: Identify the three placeholder-only files in Spec 010 and preserve them unchanged in this PR to keep the changed Spec Kit artifact set within one feature directory; all 263 feature folders remain present.
- **SC-008**: Record all 16 duplicate numeric IDs (32 folders) without renumbering them or breaking historical references.

## Assumptions and Scope Boundaries

- The repository's three Playwright baselines and the 46 raster images under Spec Kit feature evidence folders are useful and must remain.
- A screenshot is not disposable solely because it is old; evidence references, byte identity, capture purpose and usefulness determine retention.
- This task does not renumber or truncate valid historical Spec Kit folders. The placeholder-only Spec 010 directory is recorded for a separate cleanup because the current Spec Kit gate does not permit a second changed feature directory in this PR.
- No application UI, artwork, runtime functionality, external service, deployment or production data is changed.
- A normal PR deleting files does not itself remove prior Git objects. A history rewrite is a separate, high-impact operation and is not disguised as part of the current-tree cleanup.
