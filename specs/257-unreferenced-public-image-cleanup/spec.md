# Feature Specification: Unreferenced Public Image Cleanup (Phase One)

**Feature Branch**: `freebuff/public-image-cleanup-phase-one`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: Owner instruction: "Go ahead with Phase 1 of the image cleanup: the 19 zero-reference public/ derivatives and the stray root capture, with a spec and its own PR, leaving the card WebP fallbacks and source PNGs for a later decision."

## Why this exists

`specs/255-accumulation-prevention` stopped generated captures from entering the
repository, but it deliberately left every existing file in place. A measurement on
2026-12-02 found 52 tracked rasters that no code, test or document references, in four
tiers totalling 46,322,321 bytes (44.18 MiB):

| Tier | Description | Files | Bytes |
| --- | --- | --- | --- |
| 1 | Superseded responsive derivatives and card WebP fallbacks | 19 | 1,864,074 |
| 2 | Source PNG masters, cited only by Spec Kit records | 13 | 9,522,418 |
| 3 | Zero-reference `specs/` evidence | 19 | 33,839,496 |
| 4 | Stray repository-root capture | 1 | 1,096,333 |

The owner authorized only part of tier 1 plus tier 4, and explicitly deferred the card
WebP fallbacks (11 files, 836,526 bytes) and the source masters, because a WebP
fallback is a delivery-standard decision rather than dead weight and a PNG master is
the only full-quality original behind a served AVIF.

This record therefore covers **nine files, 2,123,881 bytes (2.03 MiB)**: the eight
responsive derivatives and the stray root capture.

The owner's message quoted the tier-1 count of 19 while also directing that the card
WebP fallbacks be left for a later decision. The exclusion is authoritative, so the
eleven card WebP files stay in the tree and remain part of tier 1's measured total.

Measurement method for every path here: exact-basename reference count across all
tracked text files, plus inspection of every `<picture>`, `srcSet` and preload site in
`app/`, `components/` and `pages/`. No path is built dynamically (`grep` found no
`${…}.webp` / `${…}.avif` construction outside static strings), and no code enumerates
`public/` with `readdir` or a glob, so a zero count is meaningful rather than an
artefact of a computed filename.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The site serves no superseded responsive derivative (Priority: P1)

A visitor's browser fetches the hero and homepage artwork from the responsive ladder the
components actually declare. Nothing in the deployment serves a width that the ladder
skipped.

**Why this priority**: unused bytes are shipped to every visitor through the static
asset host, so removing them is the part of this work with a user-visible cost.

**Independent Test**: `app/homepage/Hero.js` declares 669 w, 768 w and the 1024 w master;
`app/homepage/HomePage.js` declares 551 w, 800 w and the master. Every deleted file is a
width outside those ladders.

**Acceptance Scenarios**:

1. **Given** the hero `<picture>` and its preload, **When** the page renders, **Then** every `srcSet` entry still resolves to a committed file.
2. **Given** the `/assets/lucky-meter-artwork` artwork, **When** the Lucky Meter scene loads it, **Then** the AVIF and WebP masters it names still exist.
3. **Given** a deleted `-1024w` or `-400w` derivative, **When** the repository is searched, **Then** no source, test or document names it.

### User Story 2 - The stray capture leaves the tree and its one record is accounted for (Priority: P1)

The unrelated root-level capture is gone, and the single document that names it is
recorded here instead of being silently left behind or quietly rewritten.

**Why this priority**: the repository-root ignore rules added by `specs/255` already
cover this class of file going forward; the tracked instance predates them. Leaving it
also leaves the only stray image at the repository root.

**Independent Test**: `specs/064-sitewide-gold-cta/spec.md` is the only file that names
the capture, and this record states its disposition.

**Acceptance Scenarios**:

1. **Given** the root of the working tree, **When** it is listed, **Then** no image file is tracked there.
2. **Given** the repository, **When** it is searched for the removed capture, **Then** one reference remains — the historical sentence in `specs/064-sitewide-gold-cta/spec.md` — and this record explains why it is not corrected here.

### User Story 3 - The deferred tiers stay measurable and untouched (Priority: P2)

A later decision about the card WebP fallbacks and the source PNG masters starts from
the same measured numbers rather than a fresh audit.

**Why this priority**: the owner deferred them, and an unrecorded partial cleanup would
silently change the totals a later decision depends on.

**Independent Test**: the eleven card WebP files, the thirteen source masters and all
`specs/` evidence are still present, and this record states their sizes.

**Acceptance Scenarios**:

1. **Given** the card artwork, **When** it is listed, **Then** all eleven `.webp` fallbacks are still committed.
2. **Given** the source artwork, **When** it is listed, **Then** all thirteen PNG masters are still committed.

### Edge Cases

- A derivative that is referenced only from a Spec Kit record is not "unreferenced code" but is also not served; none of the nine files is cited by any record, so this case does not arise here.
- `public/1785347037732.png` is unreferenced by code but is required to stay by `specs/112` FR-008; it is deliberately outside this change set.
- A file can be unreferenced today and needed by a future regeneration; that is exactly why the PNG masters are deferred rather than included.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST no longer track the four `homepage-hero-lucky-pick-canada` derivatives whose widths are outside the declared ladder (`-1024w` and `-400w`, AVIF and WebP).
- **FR-002**: The repository MUST no longer track the three `FB_IMG_1785107325979-1100w` derivatives, because the homepage ladder uses 551 w, 800 w and the master.
- **FR-003**: The repository MUST no longer track `public/assets/lucky-meter-artwork-480w.webp`; the scene references only the 716 w masters.
- **FR-004**: The repository MUST no longer track the stray root-level capture `copilot_image_1785515250260.jpeg`.
- **FR-005**: This change MUST NOT modify another feature's Spec Kit artifacts. The one remaining reference to the removed capture, the historical sentence in `specs/064-sitewide-gold-cta/spec.md`, MUST be recorded here for a separate change, because `scripts/verify-speckit-task.sh` permits exactly one feature directory per pull request and this change already owns `specs/257`.
- **FR-006**: The eleven card WebP fallbacks, the thirteen source PNG masters and all `specs/` evidence MUST remain unchanged.
- **FR-007**: Every surviving `srcSet`, `<picture>` source and preload target MUST still resolve to a committed file.
- **FR-008**: The change MUST NOT alter application code, components, styles, visual baselines, workflows, dependencies or deployment configuration.
- **FR-009**: The Memory Bank image counts MUST be re-measured from the repository after the change rather than decremented by assumption.

### Key Entities

- **Tracked raster**: an image file in Git. 167 before this change, 158 after; 105,250,512 bytes after.
- **Public image**: a tracked raster under `public/`, which is deployed as static output. 117 before, 109 after; 28,158,481 bytes after.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nine files and exactly 2,123,881 bytes leave the current tree.
- **SC-002**: The full unit suite passes with the deletions applied, so no test relied on a removed path.
- **SC-003**: Zero references to any of the nine paths remain anywhere in the repository.
- **SC-004**: The deferred tiers are unchanged in file count and byte total (11 card WebP files / 836,526 bytes; 13 masters / 9,522,418 bytes).

## Assumptions

- The reference count from 2026-12-02 is still accurate at implementation time; it was re-checked immediately before the deletions.
- Deleting a file from the current tree does not shrink existing Git objects; that is out of scope, as recorded in `AGENTS.md`.
- The production build size is unaffected beyond the 2.03 MiB of static assets no longer copied, and CI measures it.
