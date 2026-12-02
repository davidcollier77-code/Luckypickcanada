# Active Context — Repository evidence and Memory Bank cleanup (Spec 254)

**Updated:** 2026-12-02
**Base:** main at 82b041e6c024400bbfa1d152e9cd7715334f4c34
**Task branch:** chore/evidence-memory-bank-cleanup-254
**Spec Kit feature:** specs/254-repository-evidence-and-memory-bank-cleanup

## Current task

Reduce tracked, generated screenshot clutter without removing approved site artwork, automated visual baselines or useful feature evidence. Prevent future generated captures from being committed. Restore the four Memory Bank files to their distinct, concise roles.

## Completed in this task branch

- Removed 82 generated or redundant raster screenshots and two generated report JSON files: 97,463,607 bytes (92.95 MiB) from the current tree.
- Identified the placeholder-only specs/010-enhance-homepage-golden/ directory (three files, 58 bytes). It remains unchanged in this PR because the fail-closed Spec Kit gate rejects changes to task artifacts in a second feature directory; a separate policy-compliant cleanup is required.
- Audited 263 Spec Kit feature folders: all had spec.md, plan.md and tasks.md before cleanup. All 263 folders remain present. The audit found 16 duplicated numeric IDs across 32 folders; they are documented for a separate reference-safe renumbering decision, not changed blindly.
- Removed the four browser-proof captures and report; those were a general live-site capture from 2026-11-02 with no current Spec Kit evidence reference. The capture utility now writes to ignored test-results/browser-proof/.
- Removed four unreferenced Lucky Meter live captures from 2026-11-16.
- Reduced the Spec 170 cinematic capture folder from 70 raster screenshots to 10 indexed representative before/after frames. The four retained reports continue to hold the full recorded performance/debug measurements; their captured-image lists now match the retained sample files.
- Removed the redundant first after/ capture set from Spec 170; it was not the screenshot set referenced by the evidence index.
- Removed four seasonal before-images that were byte-identical to existing Spec 184 after-images. Spec 192 now references the canonical retained copies.
- Moved the opt-in responsive-composition capture output from artifacts/ to ignored test-results/lucky-meter-dimensional-20261123/.
- Added raster screenshot ignore rules for artifacts/ and a regression test for ignored output paths and preserved evidence.
- Rebuilt activeContext.md, techContext.md and progress.md around their distinct responsibilities. The stable product brief remains unchanged.

## Explicitly preserved

- All 116 image assets under public/.
- All three committed Playwright baselines under tests/visual/__screenshots__/.
- All 46 raster images inside the seven Spec Kit feature folders that contain image evidence.
- The before/after capture sets documented by Specs 173, 184, 185, 192, 193, 205 and other feature evidence; the performance reports, capture scripts and measurement data that remain relevant.
- Application artwork, runtime code, dependencies, workflows, deployment configuration and the existing Playwright assertions.

## Verification status

- The live GitHub base tree and all changed files were inspected before edits. The six PR checker categories, visual classifier, Playwright config and relevant workflows were reviewed.
- The 15 Spec 217 fade-visual screenshots were inspected against evidence/README.md and captures.json: they represent named 150–600 ms/opacity checkpoints in the approved fade experiment and remain intact.
- A new Vitest regression test covers the artifact ignore rules, non-ignored public assets/baselines, capture output paths and the retained Spec 170/192 references.
- Local Node-dependent project verification has not been run in this ChatGPT environment: the Library startup preflight reports Node.js 22.16.0 and no pnpm CLI, while the repository requires Node.js 26.x and pnpm 10.30.3. PR-triggered CI results must be read on this exact head; no local pass is claimed.

## Git history remains outstanding

This change removes files from the current tree; it does not erase their older Git objects. At audit time GitHub reported repository size 573,429 KB and the current tree contained 460,069,104 tracked bytes. The first three branch-list pages exposed at least 300 branches; the complete branch/tag/PR-reference inventory was not established.

No history rewrite or force-push has been performed. A safe history purge requires a full mirror of every required ref, a verified recovery bundle, a complete ref inventory and owner-reviewed decisions about stale branches. The current execution environment cannot resolve GitHub for a full Git clone, so rewriting history through partial API file commits would be unsafe. Treat historical object removal as a separate outstanding migration, not as completed by this PR.
