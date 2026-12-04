# Active Context — Dependency-Entry Scope for the Changed-Code Review (Spec 262)

**Updated:** 2026-12-04
**Base:** `main` at `c3b4590c59e80d35674dba601eab09d2376a4f64` (merged into the task branch to clear the conflict that blocked `pull_request` workflows)
**Task branch:** `freebuff/qa-dependency-rule-scope`
**Spec Kit feature:** `specs/262-qa-dependency-rule-scope`

## Current task

The automated changed-code review reported every added `"key": "value"` line in a `package.json` patch as `dependency-addition`. On PR #2110 it flagged both the new `test:workbench` script and the unrelated `test:visual:swiftshader` rewrite, and suggested `pnpm add test:workbench`. The owner asked for script entries to stop being reported.

## Implemented

- `.github/scripts/review_pr_changes.py` reports `dependency-addition` only for an entry the patch shows inside `dependencies`, `devDependencies`, `peerDependencies` or `optionalDependencies`. `_dependency_entry_lines` tracks the enclosing top-level key across a hunk's context and added lines, ignores braces inside quoted strings and resets at every hunk.
- An entry whose block header is outside the hunk is not guessed at: the rule can miss a dependency added or version-bumped deep inside a sorted block, but it never invents one. The lockfile and the Dependency Health category remain the authoritative dependency signals.
- The document's own opening brace is ignored and membership is decided from the section at the start of the line, so a wholly added `package.json` and an entry sharing its line with the block's closing brace are still reported. Both were Pullfrog's P2 findings and are pinned by regression tests.
- Two further review claims were settled with tests: a fully inline dependency block is an accepted miss because the rule reports per-line entries, and removed diff lines stay skipped because they exist only in the old file (counting their braces hides a real addition when a block header replaces a different one).
- No workflow, severity, finding format, threshold or other rule changed; the reviewer is still advisory, offline and standard-library only.

## Verification

- Focused module: `PYTHONPATH=.github/scripts python3 -m unittest test_review_pr_changes` — 81 tests, OK.
- Complete suite: `python3 -m unittest discover -s .github/scripts -p 'test_*.py'` — 427 tests, OK.
- The real PR #2110 `package.json` hunk now returns `PASS` with zero findings (previously two script-entry warnings).

## Open handoff

PR #2111 is open, non-draft and unmerged, with all three Pullfrog rounds approved. PR #2110 merged as `c3b4590c`; its QA Checker category is `PASSED` and carries the two advisory warnings this task removes. The report runs the trusted `main` copy of the checker, so those warnings clear only after this fix merges. GitHub skips `pull_request` workflows on a conflicted PR, which is why Application Verification and Spec Kit Gate had no runs before this merge.

## Completed predecessor: Spec 261 workbench audio quality (merged as `c3b4590c`)

- **Base:** `main` at `a9ce8475`
- **Task branch:** `freebuff/d808c3b22b7b2e7b066c214e`
- **Spec Kit feature:** `specs/261-workbench-audio-quality`

### Implemented

- `app/lib/graphics/audio-measurement.js` — a development-only `AnalyserNode` tap on `Howler.masterGain` (`masterGain → analyser(2048) → gain(0) → destination`), a pure radix-2 FFT analysis core, the documented tolerance table, a two-entry decoded-reference cache on Howler's own context, and the `volume()`/`rate()`-only preview tuning helpers.
- `components/graphics/WorkbenchAudioPanel.jsx` — cue audition for all twelve Lucky Meter cues, preview volume/rate, measurement readout, reference comparison, A/B snapshots, capability reporting, recovery checks and explicit sound-set ownership.
- `components/graphics/CreativeWorkbench.jsx` — panel mount and `window.__creativeWorkbench` API version 3 (`audioQuality` group) with every version 2 field and method preserved.
- `app/lib/lucky-meter/audio.js` — one additive frozen `LUCKY_METER_SOUND_SOURCES` export.
- `app/lib/graphics/workbench.js` — `isWorkbenchCue` now accepts the whole Lucky Meter catalogue. With only the four scene cues, `playCue('segmentOpen')` fell back to the mounted scene's cue and every measurement was of `colourPour`.
- `tests/workbench/` — `capture-store.ts` (temporary root outside the repository, quotas, sweep, session teardown), global setup/teardown, and the isolated regression + axe suite; `playwright.workbench.config.ts`; `vitest.config.mts` gained one `tests/workbench/**` exclusion.

### Verified in its environment

- Real measurement works: 12 of 12 cues within tolerance of their own recordings (level, clipping, band shares, centroid), `sampleRate` 44100, context running.
- Workbench suite: 8 of 8 pass, including the WCAG 2.2 A/AA axe scan (two pre-existing scrollable `<pre>` regions were made focusable and named rather than excluded).
- Unit tests for the analysis core, comparison contract, preview tuning, tap and capture store pass.

### Decisions worth keeping

- The measurement tap is never shared with the visual analyser: raising its `fftSize` would move every envelope band boundary.
- Level uses the cue's loudest frame; band shares and centroid use an energy-weighted average over the whole cue. A single transient frame is the wrong window for brightness.
- A cue must be seen playing before "finished" can end a sample window, and a signal floor keeps denormal noise from counting as a measurement.
- Auditioning replaces the previous audition: layering cues doubled the level and pushed a peak above full scale.
- Measurement harnesses must not assume a cue's loud part is early — `segmentOpen`'s body starts around 1.2 s.

### Review repairs

- `workbench-resources-released` was tautological: recovery cleared the tap and cache refs and then asserted they were `null`. It now disposes them, asks the disposed objects whether they let go (a disposed tap reports no analyser; a disposed cache holds no entries) and fails on a thrown disposal. Both object-level facts already have unit tests.
- The capture-store sweep compared `metadata.pid === pid`; a session file written with the pid as a string would have made the running session look abandoned and let it sweep its own live captures. It now compares numerically, matching `processAlive`, with a regression test that only the pid keeps a two-day-old session alive.
- `applyPreviewTuning` skipped `sound.rate()` when the target was 1, so returning a preview from 1.25× to 1× left the Howl fast while the result said `rate: 1` and the comparison skipped its non-unit-rate guard. The rate is now always applied, including 1. Howler queues a rate change until the sound is loaded, so the result reports the requested rate (the one that will apply) rather than reading back a stale value, and a refused change still reports the rate the sound actually holds.
- The committed evidence file had been generated from an older run whose results still began with the summary sample, so it held 13 entries for a claimed 12. It is regenerated from the recorded command, every entry is a measured cue, and `measuredCues`, `withinTolerance` and the entry count agree.

### Boundaries kept

- No change to the shared sound-reactivity analyser, the Resource-Readiness Hub, production audio, artwork, animation timing or visitor routes.
- No change to the visual suite, shard planner, impact map, shard plan, scheduler contract, Visual QA, accessibility monitoring, `freebuff-verify.sh` or any workflow.
- Lucky Meter only; other experiences are integrated individually later.

## Collection health snapshot

Measured from the current Git tree: 157 tracked images repository-wide (105,243,988 bytes), 46 images under `specs/` (73,761,509 bytes) and 1,105 files under `specs/` before the merge. Spec 261 adds text artifacts only (three Spec Kit documents plus one text evidence JSON); the Workbench capture store lives in `os.tmpdir()` and no capture enters the repository. Spec 262 adds three text-only Spec Kit files, a Python checker edit, its regression test and Memory Bank text. Neither task adds an image, binary, capture or baseline and neither changes an evidence collection. No cleanup was needed.
