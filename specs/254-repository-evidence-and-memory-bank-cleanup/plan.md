# Implementation Plan: Repository Evidence and Memory Bank Cleanup

**Branch**: chore/evidence-memory-bank-cleanup-254 | **Date**: 2026-12-02 | **Spec**: specs/254-repository-evidence-and-memory-bank-cleanup/spec.md

## Summary

Retire only verified low-value/redundant screenshots and generated output, prevent new artifact screenshots from being committed, keep every curated Spec Kit and application image, and restore the Memory Bank to its four distinct responsibilities. The current-tree cleanup is separate from a later full Git-history rewrite.

## Technical Context

- **Language/runtime**: Markdown, JSON, JavaScript and TypeScript; repository execution requires Node.js 26.x.
- **Dependencies**: No dependency or lockfile changes.
- **Storage**: Git tree, artifacts/, specs/, public/, test-results/ and memory-bank/.
- **Testing**: Vitest, repository verification gate, Spec Kit gate and Playwright Visual QA.
- **Target**: GitHub repository davidcollier77-code/Luckypickcanada, current base main at 82b041e6c024400bbfa1d152e9cd7715334f4c34.
- **Performance constraints**: No production build or runtime impact. Repository build cap remains 495 MiB.
- **Scope**: Curated evidence cleanup, generated-output routing, regression coverage, Spec Kit health reporting and Memory Bank consolidation.

## Constitution / Governance Check

- Preserve the four required Memory Bank files and distinct responsibilities.
- Preserve Spec Kit source records, all public/ assets and the Playwright baselines.
- Do not modify AGENTS.md, .docs/, protected configuration, application visuals, production settings or user data.
- Do not change Playwright tests' assertions or disable any Visual QA coverage.
- Do not rewrite Git history through an ordinary PR or a partial API reconstruction.

## Spec Kit archive health

- Audited all 263 feature directories. Every directory contained its required `spec.md`, `plan.md` and `tasks.md`.
- Identified `specs/010-enhance-homepage-golden/`: its three files are 19/19/20 bytes and each contains only a title plus `Placeholder`. They remain unchanged in this PR because `verify-speckit-task.sh` fails closed when task artifacts in more than one feature directory change.
- Found 16 duplicated numeric prefixes across 32 folders (141, 156, 164, 175, 200, 222, 227, 230, 241, 249, 033, 034, 052, 055, 060 and 064). The paths remain untouched because reference-safe renumbering requires a separate complete cross-reference migration.
- Kept `specs/036-deep-dive-apps/`: its originating commit records a completed evidence-based GitHub Marketplace app investigation and a historical report, so its brief Spec Kit wrapper is not an empty placeholder.
- Kept the 15 fade experiment images in Spec 217: its evidence README and `captures.json` identify the frames as measured checkpoints across 150–600 ms durations, and they support the measured 300 ms decision.

## Evidence classification and decisions

- **Preserve**: 116 public/ images; 3 Playwright baselines; all 46 Spec Kit evidence images; capture scripts and meaningful numeric reports; screenshots explicitly indexed by feature evidence.
- **Remove**: 4 generic stale browser-proof captures and their generated report; 4 unreferenced Lucky Meter live captures; 10 tracked opt-in responsive-composition output images; 60 redundant/unindexed Spec 170 frame images plus the obsolete first after/ report/frame set; 4 byte-identical Spec 192 before-image duplicates.
- **Canonical duplicate handling**: Spec 192's four before-image links now target the corresponding byte-identical retained Spec 184 files; SHA identity was verified before deletion.
- **Future outputs**: Both the generic site-screenshot utility and responsive-composition opt-in capture now write to ignored test-results/. Raster image formats under artifacts/ are ignored for new files.

## Implementation

1. Update .gitignore with only the raster screenshot extensions under artifacts/.
2. Move the two transient screenshot output paths to test-results/ without changing test expectations or capture semantics.
3. Add a focused regression test for Git ignore behavior, capture output paths and retained evidence references.
4. Update the Spec 170 and Spec 192 evidence text and report indexes, then remove only the 84 inventoried files.
5. Rebuild activeContext.md, techContext.md and progress.md; retain projectBrief.md unchanged.
6. Add the Spec Kit specification, plan, task list, checklist and measured evidence.

## QA Requirements and Verification

- __tests__/artifact-retention.test.js: checks actual git check-ignore behavior, keeps public/ and baselines trackable, confirms both capture destinations and all retained evidence samples.
- scripts/verify-speckit-task.sh and scripts/test-verify-speckit-task.sh: PR must carry one complete Spec 254 feature directory.
- .github/scripts/classify-visual-changes.sh: the changed tests/visual/ path keeps Visual QA required; classifier fail-closed behavior is unchanged.
- .github/workflows/visual-qa.yml: both existing Playwright shards and the existing projects remain intact; no baseline changes.
- PR_SUBMISSION.md: exact path/purpose declaration, six checker categories and current-head evidence required.
- **Local execution limitation**: This ChatGPT environment reports Node.js 22.16.0 and no pnpm CLI; repo projects require Node.js 26.x and pnpm 10.30.3. Node-dependent project tests/builds are not run here. PR-triggered workflows must verify the exact submitted head.

## History-rewrite boundary

At the audit baseline GitHub reported repository size 573,429 KB while the current tree held 460,069,104 tracked bytes. At least 300 branches were visible across the first three branch-list pages; tags and other refs were not exhaustively inventoried. Removing a file from the new tree does not remove the older historical blob.

A rewrite is not performed in this task branch. It requires a full --mirror clone, a verified recovery bundle, complete branch/tag/PR-reference inventory, owner approval of ref disposition, a reviewed git-filter-repo procedure and controlled force updates. The current container cannot resolve GitHub for a full mirror, so a force-push or partial reconstruction would be unsafe.

## Project Structure

- .gitignore
- artifacts/capture-site-screenshots.cjs
- artifacts/lucky-meter-cinematic-v2-qa/
- tests/visual/lucky-meter-responsive-composition.spec.ts
- __tests__/artifact-retention.test.js
- specs/170-lucky-meter-dimensional-environment/evidence.md
- specs/192-lucky-meter-seasonal-cinematic/evidence.md
- memory-bank/
- specs/254-repository-evidence-and-memory-bank-cleanup/

## Risks

- A stale image reference would break historical evidence: the new regression test verifies the ten retained Spec 170 frames and four canonical Spec 184 files.
- Ignoring all of artifacts/ would hide useful scripts and reports: only raster image extensions are ignored.
- Deleting Spec Kit images wholesale would remove curated proof: all 46 Spec Kit images are preserved.
- Treating a current-tree deletion as a Git-history purge would overstate the result: historical rewriting is explicitly separated and deferred.
