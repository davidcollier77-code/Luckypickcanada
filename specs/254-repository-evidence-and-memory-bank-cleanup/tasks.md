# Tasks: Repository Evidence and Memory Bank Cleanup

**Input**: specs/254-repository-evidence-and-memory-bank-cleanup/
**Prerequisites**: Spec and plan reviewed; AGENTS.md, PR_SUBMISSION.md, .docs/manifest.json, QA requirements and all four Memory Bank files inspected.

## Phase 1 — Inventory and preservation (completed)

- [X] T001 Read the full current AGENTS.md, PR_SUBMISSION.md, the manifest and the four Memory Bank core files.
- [X] T002 Inventory the current main tree at base SHA 82b041e6c024400bbfa1d152e9cd7715334f4c34, including image counts, paths, byte sizes and duplicate blob SHAs.
- [X] T003 Classify images by purpose and references. Preserve all public/ assets, all three Visual QA baselines and all 46 Spec Kit evidence images.
- [X] T004 Inspect the Playwright config, Visual QA workflow, visual classifier, PR checker requirements and screenshot-producing code paths.

## Phase 2 — Safe evidence cleanup (completed in task branch)

- [X] T005 Remove only the 82 inventoried generated/redundant raster screenshots and two generated report JSON files (97,463,607 bytes).
- [X] T006 Reduce Spec 170 to its ten indexed representative before/after frames, preserving the four report JSON performance/debug measurements.
- [X] T007 Replace Spec 192's four duplicate before-image links with byte-identical canonical Spec 184 captures, then remove the four duplicate files.
- [X] T008 Route the opt-in responsive-composition and generic site-screenshot utility outputs to ignored test-results/.
- [X] T009 Ignore raster screenshot formats under artifacts/ while keeping scripts, reports, public assets, baselines and Spec Kit evidence trackable.
- [X] T010 Add __tests__/artifact-retention.test.js to guard ignore behavior, capture paths and retained evidence.

## Phase 3 — Memory Bank consolidation (completed in task branch)

- [X] T011 Keep projectBrief.md unchanged; rewrite activeContext.md as one current task, techContext.md as verified technical facts and progress.md as durable milestones.
- [X] T012 Remove stale open-PR/merge statuses, completed task transcripts and historical troubleshooting detail from the working Memory Bank while preserving substantive milestones.

## Phase 4 — Spec Kit and PR verification (pending CI)

- [X] T013 Add the Spec 254 specification, plan, tasks, checklist and implementation evidence.
- [X] T014 Review changed paths against the current six PR checker categories and the visual applicability rules.
- [ ] T015 Run the Spec Kit gate, focused Vitest test, full verification gate, TypeScript check, build-size verification and both Playwright shards on the exact PR head; record actual results only.
- [ ] T016 Complete PR submission self-review and owner handoff; leave the regular non-draft PR open and unmerged.

## Phase 5 — Full Git-history rewrite (separate outstanding migration)

- [ ] T017 Obtain a full mirror clone and verified recovery bundle containing all required refs.
- [ ] T018 Inventory every branch, tag and any relevant PR/hidden ref; agree which historical branches remain supported and which can be retired.
- [ ] T019 Review and test a git-filter-repo removal plan against the backup, with proof that protected source assets, Spec Kit records and approved baselines remain.
- [ ] T020 Only after the full-ref plan and owner approval, execute the history rewrite, controlled force updates, collaborator reclone instructions and post-rewrite verification. Do not treat the current-tree cleanup PR as completion of this phase.
