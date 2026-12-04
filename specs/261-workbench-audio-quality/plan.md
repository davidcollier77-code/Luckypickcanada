# Implementation Plan: Lucky Meter Audio Output Quality in the Creative Workbench

**Branch**: `freebuff/d808c3b22b7b2e7b066c214e` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: [Feature specification](./spec.md)

## Summary

Give the existing development-only Creative Workbench (`/workbench/creative`, gated by `isWorkbenchEnabled`) the ability to audition every Lucky Meter cue, temporarily tune preview volume and playback rate, and measure the audio the site actually produces. The measurement is one extra `AnalyserNode` branch on Howler's existing `masterGain`, read through a pure analysis core that also analyses the decoded recording, so the live output and its reference are compared by the same code. Everything is development-only; the visitor playback path, the shared sound-reactivity analyser and the Resource-Readiness Hub are untouched.

The Workbench's own regression and accessibility suite lives in `tests/workbench/` with a dedicated `playwright.workbench.config.ts`, so the standard Playwright discovery, the shard planner, the impact map, the scheduler tests and every PR checker keep their current contents.

## Technical Context

**Language/Version**: JavaScript/JSX (App Router `components`), TypeScript for the isolated Playwright suite; Node.js 26.x, pnpm 10.30.3.

**Primary Dependencies**: Existing `howler` 2.2.4 for the prepared sound set; `@playwright/test` 1.65.1 and `@axe-core/playwright` 4.14.0 for the isolated suite; `vitest` 5.1.2 for pure-module tests. No new dependency.

**Storage**: No application storage. Temporary captures live in `os.tmpdir()/lucky-pick-workbench/<session>/`, outside the Git tree, with quotas and an abandoned-session sweep.

**Testing**: Vitest for the pure analysis, preview-tuning and capture-store modules; the isolated Workbench Playwright suite for the API, measurement, comparison, recovery and axe checks. Standard `pnpm run test` and `pnpm run test:visual` must not collect the Workbench suite.

**Target Platform**: Browsers on the production stack (Cloudflare Workers through OpenNext) for the visitor path; Chromium for the Workbench suite.

**Project Type**: Web application with a development-only sandbox route.

**Performance Goals**: The tap adds one analyser read per measurement window (12 frames × 2048 samples), not a per-frame loop. No audio is downloaded or decoded by a preview tuning change.

**Constraints**: Production build plus `public/` strictly below 495 MiB; no change to the shared analyser's `fftSize`; no monkey-patching; no `AudioWorklet`; no second `AudioContext`; no change to PR checkers, visual QA, shard planning, scheduling, accessibility monitoring or `freebuff-verify.sh`; one Vitest exclusion entry only.

**Scale/Scope**: Lucky Meter only — 12 cues, one panel, one measurement module, one additive export on the sound module, one isolated suite.

## Constitution Check

- The four Spec Kit stages are completed in order; the artifacts are this folder's `spec.md`, `plan.md`, `tasks.md`.
- The change extends the existing graphics, resource-readiness and audio systems. It adds no competing renderer, registry, preloader or player: the tap is on Howler's own graph and the cues are the existing `Howl` instances.
- Production behaviour is preserved: no visitor route imports the panel or the measurement module, and the existing sound set, authored volumes and preparation logic are unchanged apart from one additive frozen export.
- No workflow, classifier, protected governance file, dependency, secret, database, payment or authentication configuration is modified.
- The production build limit is measured locally after the implementation.
- Workbench testing stays outside every automated PR check by construction (separate directory + separate config), not by weakening an existing check.

## Project Structure

### Documentation (this feature)

```text
specs/261-workbench-audio-quality/
├── spec.md
├── plan.md
├── tasks.md
└── evidence/audio-quality-local.json   # text evidence produced by the isolated run
```

### Source Code (repository root)

```text
app/lib/graphics/audio-measurement.js       # new: pure analysis core, tap, reference cache, preview tuning
app/lib/lucky-meter/audio.js                # additive: frozen cue -> source/volume export
components/graphics/WorkbenchAudioPanel.jsx # new: audition, tuning, measurement, A/B, recovery UI
components/graphics/CreativeWorkbench.jsx    # panel mount + window.__creativeWorkbench v3
app/lib/graphics/README.md                  # Workbench documentation

tests/workbench/capture-store.ts            # new: temporary capture store with quotas and sweep
tests/workbench/workbench-global-setup.ts   # new: capture session + route warm
tests/workbench/workbench-global-teardown.ts# new: session cleanup
tests/workbench/workbench-audio-quality.spec.ts # new: isolated regression + axe suite
playwright.workbench.config.ts              # new: desktop-only, one worker, CREATIVE_WORKBENCH=1

__tests__/graphics-workbench-audio-measurement.test.js # new: pure core unit tests
__tests__/workbench-capture-store.test.js              # new: store unit tests
vitest.config.mts                            # one exclusion entry
```

**Structure Decision**: The existing single Next.js application layout stays as it is. The only new directory is `tests/workbench/`, deliberately outside `tests/visual` so the standard Playwright config (`testDir: './tests/visual'`) and the shard planner (`SPEC_DIRECTORY = 'tests/visual'`) never see it.

## Design

### 1. Measurement tap (`app/lib/graphics/audio-measurement.js`)

- `createAudioMeasurement()` imports `howler` lazily, reads `Howler.ctx` and `Howler.masterGain`, and builds `masterGain → AnalyserNode(fftSize 2048, smoothing 0) → GainNode(0) → destination`.
- The zero gain keeps the audible mix intact; the path to the destination is what makes the browser pull the analyser.
- No analyser is created while the context is suspended: the call reports `context-suspended` so a caller does not measure zeros and call it a pass. `no-graph` covers a context that does not exist yet, `unsupported` covers a failed connect, `no-samples` covers a window where every frame is exactly zero.
- `dispose()` disconnects only the branch it created. The shared analyser used by `audio-reactivity.js` is never touched, and its `fftSize` (64) is never changed.

### 2. Analysis core (same module, pure)

- `analyseSamples(samples, sampleRate)` computes RMS, peak, clipping share (|x| ≥ 0.999), band shares (below 250 Hz, 250 Hz–2 kHz, above 2 kHz) and spectral centroid from a Hann-windowed radix-2 FFT.
- `analysePcm(channelData, sampleRate)` scans the decoded recording for its loudest 2048-sample window and returns those metrics. The live tap is sampled the same way (several consecutive 2048-sample frames, loudest frame wins), so the comparison is not sensitive to where playback started.
- The tolerances are exported as one frozen table: level 4 dB, clipping 0.1 %, silence floor −60 dBFS, reference floor −45 dBFS, band share ±0.10, centroid ±25 %.

### 3. Preview tuning (same module)

- `applyPreviewTuning(sound, { authoredVolume, volume, rate })` calls only `sound.volume(authored × multiplier)` and `sound.rate(rate)`; it never calls `load`, `play` or `unload`, and never decodes.
- `restoreAuthoredTuning(sound, { authoredVolume })` puts the authored volume back and rate 1.
- The audio module's new `LUCKY_METER_SOUND_SOURCES` export supplies the authored volume and the recording paths, so the Workbench does not duplicate cue data.

### 4. Reference cache (same module)

- `createReferenceCache({ context })` fetches the same-origin recording and decodes it on Howler's existing context (`decodeAudioData`), keeping at most two decoded references in LRU order.
- It is cleared on teardown; no decoded buffer outlives the panel.

### 5. Panel (`components/graphics/WorkbenchAudioPanel.jsx`)

- Cue selector, volume multiplier and rate sliders, audition, reset, capture A/B, compare, recovery — all labelled and keyboard reachable, results in an `aria-live` region.
- Ownership: the panel records whether the Lucky Meter sound set already existed when it prepared it. It releases the set on unmount only when it created it, and only if the module still holds that same set.
- Tuning state is held per cue so reset restores the authored value for every touched cue.

### 6. API v3 (`components/graphics/CreativeWorkbench.jsx`)

- `window.__creativeWorkbench.version` becomes `3`; every version 2 field and method is preserved (`getState`, `selectScene`, `setStage`, `setTier`, `setSeed`, `setReducedMotion`, `setTime`, `play`, `pause`, `playCue`, `playHtml5Cue`, `capture`, `readCapture`, `listScenes`).
- New `audioQuality` group: `capabilities`, `measure`, `preview`, `resetPreview`, `captureSnapshot`, `compareSnapshots`, `compareReference`, `recovery`, `report`.
- `getState()` keeps its v2 keys and adds `audioQuality` with the latest capability, measurement, snapshot and comparison summaries. `getState()` stays synchronous and cheap (no audio work per call).

### 7. Capture store (`tests/workbench/capture-store.ts`)

- Root: `os.tmpdir()/lucky-pick-workbench`. `resolveCaptureRoot()` refuses a root inside the repository.
- `beginSession()` sweeps abandoned sessions (dead pid or older than 12 h), then creates `session-<pid>-<utc>/session.json`.
- `saveCapture()` writes a stable filename (overwrite, not append), enforces 25 MiB per file, 128 MiB per session and 512 MiB total by deleting the oldest files inside the root only, then re-measures.
- `endSession()` removes the session directory; a best-effort `process.on('exit')` covers an abnormal return. An active session is never swept.

### 8. Isolated suite

- `playwright.workbench.config.ts` derives from `playwright.config.ts` (same pattern as `playwright.swiftshader.config.ts`): `testDir: './tests/workbench'`, desktop project only, `workers: 1`, `retries: 0`, `webServer.env.CREATIVE_WORKBENCH = '1'`, `outputDir` inside the temporary root, launch arguments `--autoplay-policy=no-user-gesture-required` and `--mute-audio` (the graph still runs; only the OS output is muted).
- `tests/workbench/workbench-audio-quality.spec.ts` covers API v3 with v2 compatibility, capability reporting, per-cue audition and measurement, no-reload preview tuning, reference comparison, A/B deltas, recovery, and an axe WCAG 2.2 A/AA scan with no disabled rules.
- One `vitest.config.mts` exclusion (`tests/workbench/**`) stops Vitest collecting the Playwright file. Nothing else in any checker changes.

## Verification Plan

1. `pnpm run test` (Vitest) — includes the new pure-module tests and the existing workbench, scheduling and retention contracts.
2. `pnpm exec tsc --noEmit`.
3. `pnpm exec playwright test --config=playwright.workbench.config.ts` — the isolated suite, including the axe scan.
4. A discovery check that the standard Playwright config collects no Workbench spec and that the shard planner and scheduler tests are unchanged.
5. `./freebuff-verify.sh --pre-submit` for the routine local gates.
6. A production build and a `du -sk .next public` measurement against the 495 MiB limit.
7. If the environment cannot produce real samples, the capability report and the spec/tasks record the numeric thresholds as unverified; they are not relaxed.

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| The tap changes audible output | Zero-gain branch, `masterGain` keeps its own path, dispose disconnects only the branch |
| The shared analyser's band boundaries move | The shared analyser is never modified; the tap is a separate node with its own `fftSize` |
| A preview change reloads the recording | Only `volume()` and `rate()` are called; unit test asserts no `load`/`play`/decode call |
| The Workbench set is unloaded by the panel | The panel records ownership and only releases a set it created |
| Workbench tests enter the PR pipeline | Separate directory + separate config; discovery checks in the isolated suite and the untouched scheduler test |
| Captures leak into Git or accumulate | Root outside the repository, stable filenames, quotas, sweep and session teardown |
| Headless audio produces no samples | Explicit `no-samples` capability and unverified thresholds rather than a false pass |
