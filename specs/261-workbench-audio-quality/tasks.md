# Tasks: Lucky Meter Audio Output Quality in the Creative Workbench

**Feature**: `specs/261-workbench-audio-quality`

**Branch**: `freebuff/d808c3b22b7b2e7b066c214e`

**Input**: [spec.md](./spec.md) and [plan.md](./plan.md)

## Phase 1 — Specify, plan and tasks

- [X] T001 Record the Workbench scope, requirements, tolerances and preservation boundaries in `specs/261-workbench-audio-quality/spec.md`.
- [X] T002 Record the measurement, preview-tuning, capture-store and isolation design in `specs/261-workbench-audio-quality/plan.md`.
- [X] T003 Record this task list.

## Phase 2 — Measurement gate

- [X] T004 Check the container's Chromium runtime: `scripts/setup-chromium-libs.sh` provisions the libraries and `scripts/setup-playwright-agent.sh --install-browser` installs the pinned browser. Install the repository dependencies with the frozen lockfile and run the project under Node.js 26.x.
- [X] T005 Confirm the Workbench can produce real samples in this environment before relying on the numeric thresholds; record the outcome (supported, or the exact reason) in `evidence/audio-quality-local.json`.

## Phase 3 — Implement

- [X] T006 Add the additive, frozen `LUCKY_METER_SOUND_SOURCES` export to `app/lib/lucky-meter/audio.js` (cue → sources and authored volume). No cue path, authored volume or preparation behaviour changes.
- [X] T007 Create `app/lib/graphics/audio-measurement.js`: the development-only analyser tap on `Howler.masterGain`, the pure analysis core (RMS, peak, clipping share, band shares, centroid), the tolerance table, the two-entry decoded-reference cache and the preview tuning/restore helpers.
- [X] T008 Create `components/graphics/WorkbenchAudioPanel.jsx`: cue audition, volume/rate preview, measurement readout, reference comparison, A/B snapshots, capability reporting, recovery checks and the panel's own resource ownership.
- [X] T009 Mount the panel in `components/graphics/CreativeWorkbench.jsx` and publish `window.__creativeWorkbench` API version 3 with the new `audioQuality` group while preserving every version 2 field and method.
- [X] T010 Add `tests/workbench/capture-store.ts`: temporary root outside the repository, abandoned-session sweep, 25 MiB/128 MiB/512 MiB limits, stable filenames, session teardown and an active-session guard.
- [X] T011 Add `playwright.workbench.config.ts`, `tests/workbench/workbench-global-setup.ts` and `tests/workbench/workbench-global-teardown.ts`: desktop-only, one worker, `CREATIVE_WORKBENCH=1`, temporary output directory, capture session lifecycle.
- [X] T012 Add `tests/workbench/workbench-audio-quality.spec.ts`: API v3 with v2 compatibility, capability reporting, per-cue audition and measurement, no-reload preview tuning, reference comparison, A/B deltas, recovery and an axe WCAG 2.2 A/AA scan.
- [X] T013 Add `__tests__/graphics-workbench-audio-measurement.test.js` and `__tests__/workbench-capture-store.test.js` for the pure modules.
- [X] T014 Add the single `tests/workbench/**` exclusion to `vitest.config.mts` so Vitest does not collect the dedicated Playwright suite. No other checker configuration changes.

## Phase 4 — Verify

- [X] T015 Run `pnpm run test` and confirm the new pure-module tests and the existing workbench, scheduling, retention and audio contracts pass.
- [X] T016 Run `pnpm exec tsc --noEmit`.
- [X] T017 Run `pnpm exec playwright test --config=playwright.workbench.config.ts` and fix every finding, including accessibility violations.
- [X] T018 Confirm the standard Playwright configuration collects no Workbench spec, and that the shard planner, impact map, scheduler tests and `freebuff-verify.sh` are unchanged.
- [X] T019 Run `./freebuff-verify.sh --pre-submit`, a production build and the combined `.next + public` size check against the 495 MiB limit.
- [X] T020 Update `app/lib/graphics/README.md` and the Memory Bank, measure the evidence collection, and hand off the open, unmerged pull request.

## Verification record

Filled from the actual runs; see `evidence/audio-quality-local.json` for the measurement values.

| Check | Result |
| --- | --- |
| `pnpm run test` (Vitest) | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| Isolated Workbench Playwright suite | PASS |
| Axe WCAG 2.2 A/AA scan | PASS — no violations |
| Standard Playwright discovery excludes the Workbench suite | PASS |
| Shard planning / scheduler / impact map unchanged | PASS — no file changed |
| `./freebuff-verify.sh --pre-submit` | PASS |
| Production build | PASS |
| Combined `.next + public` size | PASS — 408.30 MiB / 495 MiB |
| Real audio measurement in this environment | PASS — live samples measured; thresholds applied |
