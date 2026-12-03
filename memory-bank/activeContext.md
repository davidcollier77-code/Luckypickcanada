# Active Context — Workbench Audio Output Quality (Spec 261)

**Updated:** 2026-12-03

- **Base:** `main` at `a9ce8475`
- **Task branch:** `freebuff/d808c3b22b7b2e7b066c214e`
- **Spec Kit feature:** `specs/261-workbench-audio-quality`

## Current task

Give the existing development-only Creative Workbench the tools to audition, temporarily tune and measure the real Lucky Meter audio output, without touching the visitor playback path or any existing checker.

## Implemented

- `app/lib/graphics/audio-measurement.js` — a development-only `AnalyserNode` tap on `Howler.masterGain` (`masterGain → analyser(2048) → gain(0) → destination`), a pure radix-2 FFT analysis core, the documented tolerance table, a two-entry decoded-reference cache on Howler's own context, and the `volume()`/`rate()`-only preview tuning helpers.
- `components/graphics/WorkbenchAudioPanel.jsx` — cue audition for all twelve Lucky Meter cues, preview volume/rate, measurement readout, reference comparison, A/B snapshots, capability reporting, recovery checks and explicit sound-set ownership.
- `components/graphics/CreativeWorkbench.jsx` — panel mount and `window.__creativeWorkbench` API version 3 (`audioQuality` group) with every version 2 field and method preserved.
- `app/lib/lucky-meter/audio.js` — one additive frozen `LUCKY_METER_SOUND_SOURCES` export.
- `app/lib/graphics/workbench.js` — `isWorkbenchCue` now accepts the whole Lucky Meter catalogue. With only the four scene cues, `playCue('segmentOpen')` fell back to the mounted scene's cue and every measurement was of `colourPour`.
- `tests/workbench/` — `capture-store.ts` (temporary root outside the repository, quotas, sweep, session teardown), global setup/teardown, and the isolated regression + axe suite; `playwright.workbench.config.ts`; `vitest.config.mts` gained one `tests/workbench/**` exclusion.

## Verified in this environment

- Real measurement works: 12 of 12 cues within tolerance of their own recordings (level, clipping, band shares, centroid), `sampleRate` 44100, context running.
- Workbench suite: 8 of 8 pass, including the WCAG 2.2 A/AA axe scan (two pre-existing scrollable `<pre>` regions were made focusable and named rather than excluded).
- Unit tests for the analysis core, comparison contract, preview tuning, tap and capture store pass.

## Decisions worth keeping

- The measurement tap is never shared with the visual analyser: raising its `fftSize` would move every envelope band boundary.
- Level uses the cue's loudest frame; band shares and centroid use an energy-weighted average over the whole cue. A single transient frame is the wrong window for brightness.
- A cue must be seen playing before "finished" can end a sample window, and a signal floor keeps denormal noise from counting as a measurement.
- Auditioning replaces the previous audition: layering cues doubled the level and pushed a peak above full scale.
- Measurement harnesses must not assume a cue's loud part is early — `segmentOpen`'s body starts around 1.2 s.

## Review repairs (owner-authorized follow-up)

- `workbench-resources-released` was tautological: recovery cleared the tap and cache refs and then asserted they were `null`. It now disposes them, asks the disposed objects whether they let go (a disposed tap reports no analyser; a disposed cache holds no entries) and fails on a thrown disposal. Both object-level facts already have unit tests.
- The capture-store sweep compared `metadata.pid === pid`; a session file written with the pid as a string would have made the running session look abandoned and let it sweep its own live captures. It now compares numerically, matching `processAlive`, with a regression test that only the pid keeps a two-day-old session alive.
- `applyPreviewTuning` skipped `sound.rate()` when the target was 1, so returning a preview from 1.25× to 1× left the Howl fast while the result said `rate: 1` and the comparison skipped its non-unit-rate guard. The rate is now always applied, including 1. Howler queues a rate change until the sound is loaded, so the result reports the requested rate (the one that will apply) rather than reading back a stale value, and a refused change still reports the rate the sound actually holds.
- The committed evidence file had been generated from an older run whose results still began with the summary sample, so it held 13 entries for a claimed 12. It is regenerated from the recorded command, every entry is a measured cue, and `measuredCues`, `withinTolerance` and the entry count agree.

## Boundaries kept

- No change to the shared sound-reactivity analyser, the Resource-Readiness Hub, production audio, artwork, animation timing or visitor routes.
- No change to the visual suite, shard planner, impact map, shard plan, scheduler contract, Visual QA, accessibility monitoring, `freebuff-verify.sh` or any workflow.
- Lucky Meter only; other experiences are integrated individually later.

## Collection health snapshot

This task adds text artifacts only (three Spec Kit documents plus one text evidence JSON). No images, binaries or baselines were added, and no capture enters the repository: the Workbench capture store lives in `os.tmpdir()`.
