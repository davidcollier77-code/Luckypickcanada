# Feature Specification: Lucky Meter Audio Output Quality in the Creative Workbench

**Feature Branch**: `freebuff/d808c3b22b7b2e7b066c214e`

**Created**: 2026-12-03

**Status**: Implemented (see `tasks.md` for the per-task record)

**Input**: Give the existing development-only Creative Workbench the tools to audition, temporarily tune and measure the real Lucky Meter audio output, so audio quality can be judged from measured signal instead of by ear alone — without touching the visitor playback path.

## User Scenarios & Testing

### User Story 1 — Measure the real Lucky Meter output (Priority: P1)

As the person reviewing a Lucky Meter audio change, I need the Workbench to play an existing Lucky Meter cue and report the measured output level, peak, clipping share, spectral balance and spectral centroid of the audio the site actually produces, so a claim about "volume" or "muddiness" becomes a number I can compare.

**Why this priority**: Without a measurement of the real graph output, every audio-quality discussion is an opinion. The measurement is the foundation the remaining tools build on.

**Independent Test**: Open `/workbench/creative` with `CREATIVE_WORKBENCH=1`, call `playCue('segmentOpen')` then the Workbench audio API's measurement call, and confirm it reports a capability result plus metrics computed from the live mix.

**Acceptance Scenarios**:

1. **Given** the Workbench is mounted and the visitor-equivalent playback path has produced an audio graph, **When** a cue is measured, **Then** the Workbench reports RMS level (linear and dBFS), sample peak, clipping share, three band shares, spectral centroid and the number of analysed frames.
2. **Given** a browser or context that cannot produce samples, **When** measurement is requested, **Then** the Workbench reports `supported: false` with a machine-readable reason (`no-graph`, `context-suspended`, `no-samples`, `unsupported`) instead of zeroes presented as a real measurement.
3. **Given** the measurement tap is attached, **When** a visitor-equivalent cue plays, **Then** the audible output is unchanged: the tap is a read-only branch through a zero-gain node and the shared `Howler.masterGain` mix keeps its own path.

### User Story 2 — Tune preview volume and playback rate without reloading audio (Priority: P2)

As the person tuning a cue, I need to change preview volume and playback rate on the already-loaded recording and hear the result immediately, so I can judge a candidate setting without a reload, a second decode or a stutter.

**Why this priority**: A tuning control that re-downloads or re-decodes the recording cannot be used to judge attack, tail or loudness honestly.

**Independent Test**: Load a cue, change the preview multiplier and rate, and confirm the same loaded `Howl` instance is used, the authored volume is restored by reset, and the browser performed no extra network request or decode.

**Acceptance Scenarios**:

1. **Given** a cue already prepared through the existing Lucky Meter sound set, **When** the preview volume multiplier changes, **Then** the existing `Howl` receives `volume(authored × multiplier)` and no new `Howl` is created, loaded or decoded.
2. **Given** a preview rate, **When** it is applied, **Then** the existing `Howl` receives `rate(r)` and the recorded source is not reloaded.
3. **Given** preview tuning is active, **When** the operator resets, **Then** every touched cue returns to its authored volume and rate.

### User Story 3 — Compare against a reference and against an A/B snapshot (Priority: P2)

As the person judging a change, I need to compare the measured output with the decoded recording and with an earlier snapshot, so I can separate a real gain-staging problem from a playback-window artefact.

**Why this priority**: An absolute number is hard to judge; a difference against a known reference or against the previous setting is what makes a regression visible.

**Independent Test**: Measure a cue at authored settings, capture snapshot A, apply a 0.5× preview multiplier, capture snapshot B, and confirm the comparison reports a level difference near −6 dB and the band/centroid deltas.

**Acceptance Scenarios**:

1. **Given** a cue is measured, **When** it is compared with the decoded reference, **Then** the report contains the level difference in dB, the band-share differences and the centroid difference, each with a pass/fail result against the documented tolerance.
2. **Given** snapshots A and B exist, **When** they are compared, **Then** the Workbench reports the level, band and centroid deltas between them.
3. **Given** a decoded reference is cached, **When** the same cue is compared again, **Then** the cached decode is reused and at most two decoded references are retained.

### User Story 4 — Isolated regression and accessibility protection (Priority: P3)

As the repository maintainer, I need the Workbench regression and accessibility checks to run only when explicitly invoked for Workbench development, so the existing PR checkers, visual QA, shard planning and CI quality gates are unchanged.

**Why this priority**: The Workbench is a development sandbox. Adding it to the automated PR pipeline would change what every unrelated pull request runs.

**Independent Test**: Run the dedicated Workbench command and confirm it executes; run the standard Playwright and Vitest commands and confirm neither collects the Workbench suite.

**Acceptance Scenarios**:

1. **Given** the Workbench suite, **When** the standard `playwright.config.ts` run discovers tests, **Then** no Workbench spec is collected, and the shard planner, impact map and scheduler tests are unchanged.
2. **Given** the Workbench suite, **When** `pnpm run test` runs, **Then** Vitest does not collect it.
3. **Given** the Workbench page, **When** the isolated accessibility scan runs, **Then** it reports no WCAG 2.2 A/AA violations, and any violation found is fixed rather than excluded.
4. **Given** the production audio path, **When** the Workbench is not open, **Then** no measurement tap, preview tuning or capture behaviour is mounted by any visitor route.

### Edge Cases

- The audio context is suspended because the Start press has not happened yet; measurement must report `context-suspended`, not a silent pass.
- Howler has not created its context at all (no cue has played); measurement must report `no-graph`.
- A cue file fails to load; auditioning reports the failure and the Workbench stays usable.
- A rate change on a cue whose authored source is a media element is refused by the browser; the Workbench reports the refusal instead of pretending the rate applied.
- The measurement window catches only silence at the head of a recording; the comparison must report the silence floor rather than a meaningless −∞ dB pass.
- A machine cannot produce real samples at all (no audio device, muted/blocked graph); the capability report says so and the numeric tolerances are recorded as unverified rather than silently relaxed.
- A capture file exceeds a per-file or per-session quota; the store refuses or evicts inside its own temporary root only.
- A previous Workbench session was killed; the next startup sweeps its abandoned captures.
- An active session must never be swept, and nothing outside the dedicated temporary root may ever be deleted.

## Requirements

### Functional Requirements

- **FR-001**: The Workbench MUST expose measurement of the real Lucky Meter mix through one development-only `AnalyserNode` tapped from the existing `Howler.masterGain`, fed through a zero-gain node, disposed on unmount.
- **FR-002**: Measurement MUST NOT monkey-patch Howler, replace the shared analyser used by sound reactivity, create a second `AudioContext`, or ship an `AudioWorklet` processor.
- **FR-003**: Measurement MUST report level (linear and dBFS), sample peak, clipping share, three band shares, spectral centroid and frame count, and MUST report explicit capability `supported` flags with a machine-readable `reason`.
- **FR-004**: The Workbench MUST expose per-cue audition for every cue in the Lucky Meter sound set, reusing the existing prepared sound set and the existing cue→source map.
- **FR-005**: Preview volume and playback-rate changes MUST apply to the already-loaded `Howl` through `volume()` and `rate()` only; no reload, no second decode, no new `Howl`.
- **FR-006**: A reset MUST restore every touched cue to its authored volume and rate.
- **FR-007**: The Workbench MUST decode the referenced recording for comparison, cache at most two decoded references, and release that cache on teardown.
- **FR-008**: The Workbench MUST compare measured output with the decoded reference and report pass/fail against the documented tolerances: level |ΔRMS| ≤ 4 dB, clipping share of |x| ≥ 0.999 ≤ 0.1 %, silence floor −60 dBFS when the reference RMS is above −45 dBFS, band shares ±0.10 absolute, centroid ±25 %.
- **FR-009**: The Workbench MUST support exactly two A/B snapshots with an overwrite-on-recapture policy and report their deltas.
- **FR-010**: The Workbench MUST offer recovery checks that stop preview playback, restore authored tuning, release only Workbench-owned resources, and confirm the shared audio graph and sound reactivity remain intact.
- **FR-011**: The Workbench MUST release only resources it created: it MUST NOT unload a Lucky Meter sound set or shared analyser that existed before the panel mounted.
- **FR-012**: `window.__creativeWorkbench` MUST report API version 3 while preserving every version 2 field and method.
- **FR-013**: Feature code MUST be gated to the development-only Workbench route; no visitor route may mount the panel, the measurement tap or preview tuning.
- **FR-014**: The Resource-Readiness Hub, the sound-reactivity system and the production Lucky Meter playback path MUST remain functionally unchanged.
- **FR-015**: Workbench captures MUST be written only to a temporary store outside the Git-tracked repository, with a 25 MiB per-file, 128 MiB per-session and 512 MiB total limit, a 12-hour abandoned-session sweep at startup, cleanup at session end, and reuse of a stable filename instead of accumulating numbered copies.
- **FR-016**: The capture store MUST never delete an active session, anything outside its dedicated temporary root, site artwork or assets.
- **FR-017**: The Workbench regression and accessibility suite MUST live outside the standard Playwright `testDir`, MUST be runnable only through its own explicit command, and MUST NOT be added to PR checkers, automated PR workflows, visual QA, accessibility monitoring, shard planning, scheduling or `freebuff-verify.sh`.
- **FR-018**: A single exclusion entry in `vitest.config.mts` MUST keep Vitest from collecting the dedicated Workbench suite; no other shared checker configuration may change.
- **FR-019**: The Workbench accessibility scan MUST run WCAG 2.2 A/AA rules with no rule disabled, and any violation MUST be fixed.
- **FR-020**: The Lucky Meter sound module MUST gain only an additive, frozen cue→source export; no cue source, authored volume or preparation behaviour may change.

### Key Entities

- **Measurement tap**: one development-only analyser branch on the existing Howler master gain, with disposal.
- **Measurement sample**: level, peak, clipping share, band shares, centroid, frame count and timestamp for one cue audition.
- **Cue preview**: cue name, authored volume, multiplier, rate and the reused `Howl` identity.
- **Reference comparison**: cue, decoded-reference metrics, live metrics, per-metric deltas and pass/fail against the tolerances.
- **A/B snapshot**: slot (`A` or `B`), cue, tuning, metrics and capture timestamp.
- **Capture session**: temporary directory identity, process id, start time, files and quota accounting.

### Success Criteria

- **SC-001**: A reviewer can obtain a numeric level, spectral and clipping report for every Lucky Meter cue from the Workbench without any visitor-route change.
- **SC-002**: Changing preview volume or rate produces no additional audio request, no additional decode and no new `Howl` instance.
- **SC-003**: Reference and A/B comparisons state pass/fail against the documented tolerances, or state that measurement is unsupported with a reason.
- **SC-004**: The standard Playwright and Vitest commands collect zero Workbench specs; shard planning, the impact map, the scheduler tests and `freebuff-verify.sh` are unchanged.
- **SC-005**: The Workbench accessibility scan reports no WCAG 2.2 A/AA violations.
- **SC-006**: Abandoned captures are swept at the next startup and every session ends with its captures removed; no capture path is inside the repository.
- **SC-007**: The production build plus `public/` stays strictly below 495 MiB, and no visitor route ships the measurement or tuning code.

## Assumptions

- The existing Lucky Meter sound set already provides the cue→recording mapping through its `Howl` construction options; exposing the map as an additive frozen export is cheaper and safer than duplicating paths in the Workbench.
- Headless Chromium can run a real Web Audio graph with `--mute-audio`; muting the browser output does not stop the graph from producing analysable samples. If a given environment cannot, capability reporting states it and the thresholds are recorded as unverified.
- The Workbench remains a development tool: it is reached only with the development gate (`CREATIVE_WORKBENCH=1` in a production-like review environment, always available in development).
- The three committed homepage baselines and the existing visual-QA route list are out of scope and unchanged.
- Lucky Meter is the only experience in scope; other experiences are integrated individually later.
