# Active Context — Playwright QA Efficiency and Evidence Hygiene (Spec 263)

**Updated:** 2026-12-04
**Base:** `main` at `6a56ca63` (the workspace is a shallow checkout with no `origin/main` ancestry)
**Task branch:** `freebuff/bc65b968e84f564d4f7b1301`
**Spec Kit feature:** `specs/263-qa-playwright-efficiency`

## Current task

Visual QA classified a change correctly but then always ran all 18 Playwright specs in two shards plus a dedicated cinematic job, and every run uploaded its reports for 14 days. The owner asked for selective execution, a corrected impact map, a conditional cinematic job, a root-level shell-script exemption, a tighter artifact policy and an evidence-image audit — with every required check preserved and the work left as an unmerged pull request.

## Implemented

- **One selection decision.** `select-visual-specs.mjs` now returns `cinematic_required` alongside `mode`/`specs`, treats an unrecognised `--mode` as a fail-closed selection, and publishes the decision to `GITHUB_OUTPUT`. `visual-qa.yml` computes it once in the `changes` job and publishes `selection_mode`, `selected_specs` and `cinematic_required`; every fallback is the full suite plus a required cinematic job. Only a positive `mode=subset` narrows anything.
- **Subset planning.** `plan-playwright-shards.mjs --select` refuses a name it cannot discover, assigns each selected spec to exactly one shard, keeps the single cinematic exclusion and always reports `spec_count`. Planning now runs before any install, every expensive shard step is gated on `spec_count != '0'`, and an empty filter is never handed to Playwright.
- **Impact map.** `app/lib/adaptive-performance.js` left the Lucky Meter rule; `app/lib/adaptive-performance.js`, `app/lib/use-adaptive-plan.js`, `app/lib/resource-readiness.js`, `app/lib/audio.js`, `app/lib/graphics/**` and `middleware.ts` joined the full-suite rule. The map rule now matches the committed `app/lucky-map-of-canada/**` and includes `lucky-stories-pagination.spec.ts`; the Lucky Meter rule includes `crystal-ball-daily-limit.spec.ts`, which loads `/lucky-meter` and asserts its reveal countdown. Turnstile patterns stay un-broadened because `app/turnstile-field.jsx` is shared with the homepage and the map page.
- **Conditional cinematic job.** The job runs only when the selection requires it. `compute-applicability.sh` computes `visual_cinematic_required` from the trusted base copy of the selector and stays `unknown` when the pull request changes the selector or the map. The auditor audits that job separately only on a positive `false`: a missing or skipped run becomes a `SKIPPED — NOT APPLICABLE` record, and a failure still blocks. `true` and `unknown` both keep a missing or skipped run a blocking `NOT RUN` and are waited for; only a positive inapplicability proof excuses the job. `verification-integrity.yml` and `pr-verification-report.yml` forward the same flag, so the gate and the consolidated report cannot disagree.
- **Root-level scripts.** `classify-visual-changes.sh` exempts a path with no `/` ending in `.sh`; `review_pr_changes.py` mirrors it. `scripts/**` remains fail-closed.
- **Artifacts.** All three Playwright uploads are `if: failure()` with three-day retention and a missing-file warning; the accessibility monitor moved from 30 to 14 days with its schedule and scan untouched.
- **Evidence.** All fifteen Spec 217 fade captures have unique file and decoded-pixel digests, so the six candidates are not duplicates and all are retained. Spec 147's captures gained their SC-003/T013 citations and Spec 170's index was corrected to the five committed filenames.

## Verification

- `pnpm run test` — 126 files, 1529 tests passed. `pnpm exec tsc --noEmit` clean.
- Checker suite `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` — 435 tests, OK; `scripts/test-verify-speckit-task.sh` fixtures all pass.
- Direct probes of the classifier, selector and planner for the Crystal Ball, Lucky Meter, shared-module, unmapped, unknown-mode, unknown-name and empty-shard cases.
- YAML parse of the three edited workflows.
- GitHub Actions results are pending; the workflow behaviour is not claimed as run.

## Review repairs (PR #2112)

- Pullfrog's P1 was valid: `pr-verification-report.yml` forwarded only `--build-required` and `--visual-required`, so the consolidated report would have reported a legitimately skipped cinematic job as a blocking `NOT RUN`. The flag is now forwarded there too, and `__tests__/verification-applicability.test.js` pins both workflows.
- Pullfrog's P2 on `unknown` was valid against Spec 263 US3 scenario 2: only `true` blocked a never-created cinematic job. `unknown` now blocks and is waited for, and the pinned tests were updated.
- Pullfrog's P2 on the map was valid: `crystal-ball-daily-limit.spec.ts` loads `/lucky-meter` and asserts its "Next Reveal In" countdown, so it was added to the Lucky Meter rule; SC-001 moves from 7 to 8 of 18.
- Amazon Q's review found no blocking defects, and the Actions verification report passed all six categories.

## Open handoff

The pull request is regular, non-draft and unmerged for owner review. The introducing change set is unmapped, so its own run requires the cinematic suite, and the base applicability computation reports `unknown` because this pull request changes the selector — the new logic cannot create a false failure while it is being introduced.

## Completed predecessor: Spec 262 changed-code review scope (merged as #2111)

- The `dependency-addition` rule now reports only entries the patch shows inside a dependency block; script, engine and `pnpm` entries are never reported, and an entry whose block header is outside the hunk is not guessed at.
- `_dependency_entry_lines` resets at each hunk, ignores the document's own opening brace, counts braces outside quoted strings and decides membership from the section at the start of the line. Both review repairs (wholly added manifest, entry sharing its closing-brace line) are pinned.
- A fully inline dependency block is an accepted miss, and removed lines stay skipped because counting their braces hides a real addition when a block header replaces a different one.

## Completed predecessor: Spec 261 workbench audio quality (merged as #2110)

- Development-only `AnalyserNode` tap on `Howler.masterGain`, radix-2 FFT core, documented tolerance table, decoded-reference cache and preview tuning helpers.
- `window.__creativeWorkbench` version 3 with an `audioQuality` group; all version 2 fields preserved.
- Decisions worth keeping: the measurement tap is never shared with the visual analyser; level uses the cue's loudest frame while band shares and centroid use an energy-weighted average; auditioning replaces the previous audition; measurement harnesses must not assume a cue's loud part is early.
- Workbench captures live outside the repository with quotas, a stable filename per capture and a session sweep; a root inside the repository is refused.
