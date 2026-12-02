# Implementation Plan: Unreferenced Public Image Cleanup (Phase One)

**Branch**: `freebuff/public-image-cleanup-phase-one` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

## Summary

Delete nine tracked files that no code, test or document references: eight superseded
responsive derivatives of the homepage hero and homepage artwork plus the 480 w Lucky
Meter derivative, and one stray root-level capture. Correct the single document that
names the stray capture, and re-measure the Memory Bank image counts from the tree.

No application code changes. Every surviving `srcSet`, `<picture>` source and preload
target is verified to resolve after the deletion.

## Technical Context

- **Files deleted**: 8 under `public/`, 1 at the repository root. Total 2,123,881 bytes.
- **Files edited**: `specs/064-sitewide-gold-cta/spec.md` (one sentence), `memory-bank/activeContext.md`, `memory-bank/progress.md`.
- **Verification**: full unit suite, `tsc --noEmit`, the Spec Kit gate against `main` at `2eb78f59`.
- **Deployment**: `public/` is served as static output, so 2,123,881 bytes stop being deployed. The 495 MiB production build gate is unaffected in any meaningful way and is measured by CI.
- **Dependencies**: none.

## Constitution Check

- **Preserve artwork and visuals**: every deleted file is superseded or stray; each served width, master, baseline and Spec Kit evidence image is retained.
- **Smallest correct change**: deletions plus one corrected sentence; no refactor and no re-encoding.
- **No protected-area weakening**: no security, auth, payment, deployment, workflow, dependency or governance file is touched.
- **Evidence before claims**: the reference count was repeated immediately before deleting, and the suite runs against the deletions.
- **Deferred work stays deferred**: the card WebP fallbacks and the source PNG masters are untouched, with their measured sizes recorded in the spec.

Result: PASS.

## Project Structure

```text
public/
├── homepage-hero-lucky-pick-canada-1024w.{avif,webp}   deleted (duplicate of the 1024 w master)
├── homepage-hero-lucky-pick-canada-400w.{avif,webp}    deleted (below the 669 w ladder)
├── FB_IMG_1785107325979-1100w.{avif,jpg,webp}          deleted (outside the 551/800/master ladder)
└── assets/lucky-meter-artwork-480w.webp                deleted (scene uses the 716 w masters)
copilot_image_1785515250260.jpeg                        deleted (stray root capture)
specs/064-sitewide-gold-cta/spec.md                     corrected sentence
specs/257-unreferenced-public-image-cleanup/            this record
memory-bank/activeContext.md, progress.md               re-measured counts and milestone
```

## Complexity Tracking

None. The change is nine deletions, one corrected sentence and two Memory Bank updates.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| A deleted width is still requested by a component | The ladders in `Hero.js`, `HomePage.js` and the Lucky Meter scene were read directly; the full suite re-checks the hero and homepage assertions |
| A document still points at a deleted path | The zero-reference count covered documents as well as code; the one document that named the stray capture is corrected in this change |
| The cleanup is read as authorization for the deferred tiers | The card WebP fallbacks and source masters are explicitly out of scope, with their sizes recorded so a later decision starts from measured numbers |
| History size is assumed to shrink | Not claimed: the tree shrinks, existing Git objects do not |
