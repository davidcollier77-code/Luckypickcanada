# Implementation Plan: Unreferenced Public Image Cleanup (Phase One)

**Branch**: `freebuff/public-image-cleanup-phase-one` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

## Summary

Delete nine tracked files that no code or test references: eight superseded responsive
derivatives of the homepage hero and homepage artwork plus the 480 w Lucky Meter
derivative, and one stray root-level capture. Two Spec Kit records still name removed
paths; because the gate permits one feature directory per pull request, both are
recorded here as follow-up instead of being corrected. Re-measure the Memory Bank image
counts from the tree.

No application code changes. Every surviving `srcSet`, `<picture>` source and preload
target is verified to resolve after the deletion.

## Technical Context

- **Files deleted**: 8 under `public/`, 1 at the repository root. Total 2,123,881 bytes.
- **Files edited**: `memory-bank/activeContext.md`, `memory-bank/progress.md`, and the three artifacts in this feature directory.
- **Deferred corrections**: `specs/064-sitewide-gold-cta/spec.md` (the capture sentence) and `specs/230-lucky-meter-dimensional-artwork/{spec,plan}.md` (the 480 w WebP) still name removed paths. Editing either would put a second feature directory in this change set, which `scripts/verify-speckit-task.sh` rejects.
- **Verification**: full unit suite, `tsc --noEmit`, the Spec Kit gate against `main` at `5b67a624`.
- **Deployment**: `public/` is served as static output, so 2,123,881 bytes stop being deployed. The 495 MiB production build gate is unaffected in any meaningful way and is measured by CI.
- **Dependencies**: none.

## Constitution Check

- **Preserve artwork and visuals**: every deleted file is superseded or stray; each served width, master, baseline and Spec Kit evidence image is retained.
- **Smallest correct change**: deletions plus two Memory Bank updates; no refactor and no re-encoding.
- **No protected-area weakening**: no security, auth, payment, deployment, workflow, dependency or governance file is touched.
- **Evidence before claims**: the image counts were re-measured from the merged tree with `git ls-tree -r -l` rather than decremented, and the suite runs against the deletions.
- **Deferred work stays deferred**: the card WebP fallbacks, the source PNG masters and both stale records are untouched, with their measured sizes and locations recorded in the spec.

Result: PASS.

## Project Structure

```text
public/
├── homepage-hero-lucky-pick-canada-1024w.{avif,webp}   deleted (duplicate of the 1024 w master)
├── homepage-hero-lucky-pick-canada-400w.{avif,webp}    deleted (below the 669 w ladder)
├── FB_IMG_1785107325979-1100w.{avif,jpg,webp}          deleted (outside the 551/800/master ladder)
└── assets/lucky-meter-artwork-480w.webp                deleted (scene loads the 880 w masters)
copilot_image_1785515250260.jpeg                        deleted (stray root capture)
specs/064-sitewide-gold-cta/spec.md                     NOT corrected — deferred (FR-005)
specs/230-lucky-meter-dimensional-artwork/{spec,plan}.md NOT corrected — deferred (FR-005)
specs/258-unreferenced-public-image-cleanup/            this record
memory-bank/activeContext.md, progress.md               re-measured counts and milestone
```

## Complexity Tracking

None. The change is nine deletions, two Memory Bank updates and this feature's three artifacts.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| A deleted width is still requested by a component | The ladders in `Hero.js`, `HomePage.js` and the Lucky Meter scene were read directly; the full suite re-checks the hero and homepage assertions |
| A document still points at a deleted path | The exact-basename sweep covers code, tests and records, but it cannot see a compound shorthand such as `…-480w.avif/.webp`; a manual read found two such records, which are named in FR-005 and deferred rather than claimed clean |
| The cleanup is read as authorization for the deferred tiers | The card WebP fallbacks and source masters are explicitly out of scope, with their sizes recorded so a later decision starts from measured numbers |
| History size is assumed to shrink | Not claimed: the tree shrinks, existing Git objects do not |
