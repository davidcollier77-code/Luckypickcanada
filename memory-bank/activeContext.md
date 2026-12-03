# Active Context — Unreferenced public image cleanup (Spec 258)

**Updated:** 2026-12-03
**Base:** `main` at `5b67a624` (includes #2103, #2107 and #2104)
**Task branch:** `freebuff/public-image-cleanup-phase-one`
**Spec Kit feature:** `specs/258-unreferenced-public-image-cleanup`

## Current task

Remove tracked rasters that nothing references, in the order the owner authorized. The
2026-12-02 measurement found 52 files / 46,322,321 bytes (44.18 MiB) in four tiers; this
task covers only the responsive derivatives whose widths the components never request
and the one stray repository-root capture — nine files, 2,123,881 bytes.

Deferred by the owner, and untouched here:

- the eleven card WebP fallbacks (836,526 bytes) — an image-delivery decision, because
  `LUCKY_CARD_IMAGES` maps AVIF only and the documented standard asks for a WebP fallback;
- the thirteen source PNG masters (9,522,418 bytes) — the only full-quality originals
  behind the served AVIFs;
- the nineteen zero-reference `specs/` evidence images (33,839,496 bytes) — a Spec Kit
  evidence question, not a deployment one.

## Verified repository state after this change

- Tracked rasters: **154 files, 105,234,619 bytes** (was 163 / 107,358,500).
- `public/`: **105 image files, 28,142,588 bytes** (was 113 / 29,170,136).
- `specs/`: 46 images, 73,761,509 bytes — unchanged.
- `tests/visual/__screenshots__/`: the same three baselines, unchanged.
- Spec Kit feature folders: 268, including this record (was 265 at `2eb78f59`; `specs/256` and `specs/257-automation-reliability` arrived with #2104 and #2107).
- Repository root: no tracked image remains.
- Every figure above is read from `git ls-tree -r -l`, not decremented by hand.

## Completed in this task

- Deleted the eight superseded responsive derivatives: `homepage-hero-lucky-pick-canada-1024w` (a duplicate of the 1024 w master the ladder already names), `homepage-hero-lucky-pick-canada-400w`, `FB_IMG_1785107325979-1100w` in all three formats, and `assets/lucky-meter-artwork-480w.webp`.
- Deleted the stray root capture `copilot_image_1785515250260.jpeg`.
- Recorded, without correcting them, the two Spec Kit records that still name a removed path. The Spec Kit gate allows one feature directory per pull request, so `specs/064-sitewide-gold-cta/spec.md` (which still describes the capture as an unrelated root-level image) and `specs/230-lucky-meter-dimensional-artwork/spec.md` and `plan.md` (which still list the removed 480 w WebP among the delivered derivatives) both need their own small change.
- Re-measured the counts above from the tree. The first record of this work subtracted the nine files from a baseline measured before #2103 and so overstated the totals by four files and 15,893 bytes; the numbers here replace it.

## Explicitly preserved

- Every width each component actually declares: the hero at 669 w / 768 w / 1024 w master, the homepage artwork at 551 w / 800 w / master, and the Lucky Meter artwork at its 880 × 1184 masters (`/assets/lucky-meter-artwork.avif` and `.webp`). The 716 w figure belongs to the Crystal Ball pedestal ladder, not the Lucky Meter artwork.
- All three approved visual regression baselines, all 46 `specs/` evidence images, the card WebP fallbacks, the source PNG masters, and every other `public/` asset.
- Application code, components, styles, workflows, dependencies and deployment configuration.

## Verification status

- The full unit suite and the type check were run against the deletions; results are recorded in the task report.
- Local Node.js is 24.x while the repository pins 26.x; CI is the authority.
- Visual QA and the production build are PR-triggered and are not claimed locally. `public/` is a visually classified path, so this change declares `visual_impact.required: true` rather than asserting it cannot render differently.

## Automation reliability and owner authorization, merged on `main` before this change

Delivered by #2107 (`543687db`) and #2104 (`5b67a624`); recorded here so the next task
starts from verified state rather than rediscovering it.

- The four `pull_request_target` gates (PR Scope Verification, PR Verification Report,
  Protected File Changes, Verification Integrity) require an account-level Actions event
  policy that allows the event for exactly those four workflow files. Only the repository
  owner can make that change; no repository change can substitute for it without
  weakening the trust boundary. GitHub enforces a default block on `pull_request_target`
  in public repositories from 2026-12-02 unless a policy allows it.
- `.github/scripts/protected_file_approval.py` owns the owner authorization digest (head
  SHA + complete description text + exact sorted protected files) and the single command
  `/approve-protected-files <digest>`; `protected-files.yml` uses it instead of an
  Environment deployment approval, keeps trusted default-branch checkout and fail-closed
  detection, and re-evaluates on `edited` and `issue_comment`.
- Repository Actions settings: Actions enabled, `allowed_actions: all`,
  `default_workflow_permissions: write`. No `UPDATER_SCHEDULER_ACTIVE` repository
  variable, so both updaters keep their native schedules; every updater run now records
  its trigger time so a schedule can be proven from its own log.
- Repository secrets present: `CLOUDFLARE_API_TOKEN`, `UPDATER_DISPATCH_TOKEN` and four
  AI/context keys. No secret value is read or recorded here.
- Each new head's four gate runs remain the live evidence for that policy; this pull
  request publishes its own results in its consolidated verification report.
