# Active Context — Repository accumulation prevention (Spec 255)

**Updated:** 2026-12-02
**Base:** `main` at the cleared-history root commit `050ec644` ("chore(repository): drop generated screenshot evidence and restart history")
**Task branch:** `freebuff/f405d10802b8995fa3f5120e`
**Spec Kit feature:** `specs/255-accumulation-prevention`

## Current task

Stop new image and binary accumulation instead of only cleaning up after it. The
scope is prevention: repair the retention test that the evidence cleanup left
broken, add the missing ignore rules, point the fade capture harness at an
ignored destination, and prepare accumulation awareness as an explicit shared
requirement for both ChatGPT and Freebuff, which a dedicated governance pull
request delivers.

## Verified repository state at the start of this task

- Tracked raster images: 167 files, 107,374,393 bytes (107.37 MB / 102.40 MiB).
- `specs/`: 46 images, 73.76 MB. `public/`: 117 images, 29.19 MB. `tests/visual/__screenshots__/`: 3 baselines, 3.33 MB. Repository root: 1 unrelated image, 1.10 MB.
- 264 Spec Kit feature folders. `specs/217-lucky-meter-reveal-delivery` alone holds 45.39 MB across 15 PNGs.
- 19 `specs/` images have no reference from any spec, document, source file or test: 32.27 MiB.
- `artifacts/` no longer exists, yet 183 references to it remain in `specs/`, `docs/` and this Memory Bank.

## Completed in this task

- Repaired `__tests__/artifact-retention.test.js`. It previously asserted the presence of ten deleted `artifacts/` captures and read a deleted `artifacts/capture-site-screenshots.cjs`, so it could not pass in the required Application Verification job. It now guards the real invariants: ignored capture destinations, ignored root-level browser captures, ignored Playwright report directories, trackable `public/` assets and baselines, the three present baselines, and the fade harness destination.
- Added ignore rules for `playwright-report/`, `blob-report/` and browser captures dropped at the repository root, and replaced the comment that described `specs/` as the place to keep captures.
- Changed `specs/217-lucky-meter-reveal-delivery/evidence/fade-bench.cjs` so `--capture` writes into ignored `test-results/lucky-meter-reveal-delivery/fade-visual/` instead of beside the committed JSON, and so a Git-tracked `--shot-dir` is refused unless `--allow-tracked-target` is passed. Its README reproduction note now matches.
- Prepared the shared accumulation-awareness requirement as a 🟢 `[BOTH — CHATGPT AND FREEBUFF]` subsection of `AGENTS.md`, together with the governance-test assertions and the 215-line budget it needs. It is deliberately not part of this change set: `AGENTS.md` may change only in a dedicated governance pull request, so it ships separately (`specs/256-accumulation-awareness-governance`) and awaits owner authorization.
- Corrected this Memory Bank: the `artifacts/` capture policy, the stale public-image and feature-folder counts, and the once-outstanding history question.

## Explicitly preserved

- All 117 `public/` image assets and every AVIF/WebP derivative the site references.
- All three committed Playwright baselines under `tests/visual/__screenshots__/`.
- All 46 `specs/` evidence images. No image was deleted, moved or regenerated in this task.
- Application code, artwork, workflows, dependencies, deployment configuration and existing Playwright assertions.
- `.specify/` and `.docs/`, which stay read-only during normal tasks.

## Git history

The owner cleared repository history on 2026-12-02. Verified state: remote `main` is the single root commit `050ec644`, byte-identical to the local tree, with no ancestors and no `artifacts/` paths. Old objects remain reachable only from local Freebuff workspace refs in this sandbox; they are not part of the repository. No history work is part of this task.

## Verification status

- The retention test and the governance test were executed locally; results are recorded in the task report.
- Local Node.js is 24.x while the repository pins 26.x, so any Node-26-only verification is reported as unverified rather than passed.
- Playwright and Visual QA are PR-triggered and are not claimed locally.
