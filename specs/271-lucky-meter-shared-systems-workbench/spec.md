# Feature Specification: One Finale, Shared Systems and a Workbench Preview

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-271`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Owner instruction: "I approve the three-PR plan. PR 1 is the registry `reactiveAudio: true`
for `lucky-meter`, the impact-map recognition of `components/LuckyMeterSkyWriting.tsx` and applicable
`components/DailyResonance*`, and a development-only scene on the existing `/workbench/creative` route.
PR 2 is the high-tier 3D meter and PR 3 the constrained-tier equivalent. For each PR, review the
reviewers' feedback and independently validate their suggested fixes. Get each PR as close to
merge-ready as possible so all I need to do is provide the required approvals and complete my final
review."

**Follows**: PR #2126, squash-merged into `main` at `e3c6ada0`; it was Spec 270
(`specs/270-lucky-meter-sky-audio-scene`). Spec 271 targets `main` after that merge. It does not
rewrite or alter the merged Spec 270.

## Scope

This first of the three approved PRs makes three existing systems tell the truth about the finale and
gives the developer one place to tune it:

1. the `lucky-meter` registry descriptor advertises that its frames already follow the live mix, through
   the existing `technologies.js` requirements logic;
2. the Visual QA impact map recognises `components/LuckyMeterSkyWriting.tsx` and the applicable
   `components/DailyResonance*` components, without loosening its fail-closed behaviour or its precise
   change matching;
3. the existing development-only `/workbench/creative` route mounts the production finale itself and lets
   the developer scale its four existing sky properties live, reusing
   `app/lib/lucky-meter/sky-audio-scene.js` and the existing shared audio system.

None of the three changes is visible on a visitor route. The registry flag is read only by the derived
plan and tests; the workbench route is gated to development; the tuning seam defaults to the identity
response. The written Spark, its message, timing, flourish, typography, audio cue and layout stay exactly
as they are.

Out of scope: the high-tier 3D meter (PR 2) and the constrained-tier equivalent (PR 3), any new public
route, `app/globals.css` (no protected-file change is needed), any new sound, cue, player, analyser,
`AudioContext`, renderer, dependency or asset, and any production visual change.

## Context

1. `app/lib/graphics/experiences.js` already describes every visual experience, including
   `lucky-meter` with `renderer: 'three'`, `dimension: '3d'` and `particles: true`. Its derived plan is
   resolved through the existing `technologies.js` requirements logic and the existing workbench rules.
2. `tests/visual/impact-map.json` already maps `app/lucky-meter/**`, `app/lib/lucky-meter/**`,
   `components/lucky-meter/**`, `components/lucky-meter*` and `components/cosmic-event-engine.js` to the
   five Lucky Meter specs, and unmapped paths already select every spec.
3. `app/lib/graphics/workbench.js` already owns the development scene catalogue, the stage presets, the
   state normaliser and the plan resolver; `/workbench/creative` is already a development-only page.
4. `app/lib/lucky-meter/sky-audio-scene.js` already writes the four clamped CSS properties from the
   shared `createAudioReactive` envelope, runs one frame loop and disposes it cleanly.
5. `components/LuckyMeterSkyWriting.tsx` already mounts that scene only while the Spark is `writing`
   and renders the decorative star field and horizon.
6. `components/graphics/CreativeWorkbench.jsx` already mounts a surface and scene builder for the other
   catalogue scenes, exposes `window.__creativeWorkbench`, and offers the cue, clock, tier, seed and
   capture controls.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The shared systems describe the finale (Priority: P1)

As the developer, the registry and the Visual QA impact map already know that the finale follows the
live mix and which specs prove it, so I do not have to rediscover it for every change.

**Why this priority**: The three-PR sequence builds on an accurate registry and precise selection; an
unmapped finale would either run the whole visual suite or silently run nothing.

**Independent Test**: Read the `lucky-meter` descriptor, resolve its plan, select the impact map for a
finale change and for a `DailyResonance` change, and confirm the finale's four specs and no Turnstile,
map or stories spec is selected while every unmapped path still selects every spec.

**Acceptance Scenarios**:

1. **Given** the `lucky-meter` descriptor, **When** the plan is resolved, **Then** it reports
   `reactiveAudio: true` and keeps its existing renderer, dimension, tier and size rules.
2. **Given** a change to `components/LuckyMeterSkyWriting.tsx`, **When** the map selects specs in subset
   mode, **Then** the finale's four specs are selected and the cinematic suite is required.
3. **Given** a change to `components/DailyResonance.tsx`, **When** the map selects specs, **Then** the
   same four specs are selected and the Turnstile, map and stories suites are not.
4. **Given** any unmapped path, an empty change set or a full sweep, **When** the map selects specs,
   **Then** every discovered spec still runs.

---

### User Story 2 — One finale to tune, live (Priority: P1)

As the developer, I can scale the four sky properties while the finale is writing, and a change takes
effect on the next frame without restarting the loop or mounting a second scene.

**Why this priority**: The workbench preview is only useful if it tunes the production seam, not a copy.

**Independent Test**: Create the scene with a tuning patch, assert the written hooks are scaled and
clamped, push a new patch through `setTuning`, and confirm the loop is not restarted and no second
reactive object is created; mount the finale with `audioTuning` and confirm the same.

**Acceptance Scenarios**:

1. **Given** a tuning patch, **When** a frame is written, **Then** each hook is scaled by its band and
   clamped to `0…1`, and an identity tuning is exactly the production response.
2. **Given** a running scene, **When** `setTuning` is called, **Then** the next frame uses the merged
   patch and the frame loop and reactive object are unchanged.
3. **Given** the finale, **When** its `audioTuning` prop changes, **Then** the scene's `setTuning`
   receives the patch and the scene is not restarted.
4. **Given** no tuning, **When** the finale mounts, **Then** every hook is exactly the authored
   response.

---

### User Story 3 — A development-only preview of the real finale (Priority: P2)

As the developer, `/workbench/creative` shows the production finale in its own stage frame with four
live controls, and the same preview respects the dev gate, reduced motion, the resting state and the
existing capture boundaries.

**Why this priority**: The workbench must show the real component, not a second implementation, and
must never become a visitor route.

**Independent Test**: Select the finale scene, assert the real component is mounted in a DOM frame with
no canvas and no second loop, move each control, assert the scene's tuning changes and the render does
not, then switch to another scene and assert the canvas surface returns.

**Acceptance Scenarios**:

1. **Given** the finale scene, **When** the workbench mounts it, **Then** the real
   `LuckyMeterSkyWriting` is rendered in a DOM frame with no canvas, no surface and no builder.
2. **Given** the four controls, **When** one moves, **Then** `setAudioTuning` scales the live scene and
   the loop is not restarted.
3. **Given** the finale scene, **When** the capture control would run, **Then** it reports
   `preview-scene` instead of capturing a missing canvas.
4. **Given** reduced motion or an unmounted preview, **When** the scene starts or stops, **Then** the
   existing reduced-motion, cleanup and resting-state behaviour is preserved and no loop leaks.
5. **Given** a production build, **When** `/workbench/creative` is requested, **Then** the existing
   development-only gate still refuses it.

---

### Edge Cases

- A scene with no preview descriptor keeps the existing surface and builder path.
- A state change away from the finale disposes the preview and mounts the canvas again.
- An unknown band in a tuning patch is ignored; a `NaN`, negative or above-one value is clamped.
- A preview scene with reduced motion keeps the complete authored line and no frame loop.
- The workbench API and the state snapshot expose the tuning without breaking their existing shape.
- A finale change with an unmapped or unreachable spec still fails closed to the full suite.

## Requirements *(mandatory)*

- **FR-001**: The `lucky-meter` descriptor MUST advertise `reactiveAudio: true` through the existing
  `technologies.js` requirements logic; its renderer, dimension, particles, assets and size rules MUST
  stay unchanged.
- **FR-002**: The impact map MUST add one rule for `components/LuckyMeterSkyWriting*` and
  `components/DailyResonance*` that selects `crystal-ball-daily-limit.spec.ts`,
  `lucky-meter-daily-resonance.spec.ts`, `lucky-meter-daily-resonance-resume.spec.ts` and
  `lucky-meter-responsive-composition.spec.ts`.
- **FR-003**: The new rule MUST NOT select the Turnstile, map, stories or Crystal Ball suites, and it
  MUST NOT weaken the existing fail-closed behaviour, the every-spec requirement for shared chrome or
  the cinematic-suite decision.
- **FR-004**: The scene module MUST accept an optional `tuning` patch, scale each of the four existing
  properties by its band, clamp every band and frame value to `0…1`, and treat the default as the
  identity response.
- **FR-005**: The scene MUST expose `setTuning(patch)`, merging the patch over the live multipliers
  without restarting the frame loop, recreating the reactive object or re-registering the hooks.
- **FR-006**: The finale MUST accept an optional `audioTuning` prop and push it through the live scene
  without restarting it; with no prop the production response MUST be unchanged.
- **FR-007**: The workbench MUST add one scene descriptor for the production finale, mounted through a
  new `preview` field, reusing the existing catalogue, state normaliser and plan resolver.
- **FR-008**: `/workbench/creative` MUST mount the real `LuckyMeterSkyWriting` in its existing stage
  frame when the descriptor has a preview, with no canvas, no surface, no scene builder and no second
  frame loop.
- **FR-009**: The workbench MUST expose four live controls for `level`, `bass`, `highs` and
  `transient`, apply them through `setAudioTuning` and publish the current tuning in
  `window.__creativeWorkbench` and `getState()`.
- **FR-010**: The preview MUST skip the clock, Play/Pause and Capture controls and refuse a capture with
  `preview-scene`, while keeping the existing cue control.
- **FR-011**: The preview MUST preserve the development-only gate, the reduced-motion state, the resting
  scene, the existing cleanup and the single-loop lifecycle.
- **FR-012**: The workbench MUST NOT add a second route, a second scene implementation, a duplicate
  tuning loop or a second audio system.
- **FR-013**: The registry flag MUST remain diagnostics-only: no visitor frame, timing, cue, message,
  flourish, typography or layout may change.
- **FR-014**: The production build MUST remain strictly below 495 MiB, and no new public route, asset,
  dependency or protected file may be added.
- **FR-015**: Focused Vitest tests, TypeScript, the full suite, the pre-submission gate and the build
  MUST pass; PR-triggered checks remain for CI and are not claimed locally.

## Success Criteria *(mandatory)*

- **SC-001**: A resolved `lucky-meter` plan reports `reactiveAudio: true` with every existing field
  unchanged.
- **SC-002**: A finale or `DailyResonance` change selects exactly the four finale specs while every
  fail-closed path still selects every spec.
- **SC-003**: A tuning patch scales and clamps every hook, and an identity tuning produces exactly the
  previously asserted values.
- **SC-004**: A live patch changes the next frame, and neither the frame loop nor the reactive object is
  recreated.
- **SC-005**: The workbench mounts the real finale with no canvas, tunes it live and still renders the
  canvas for every other scene.
- **SC-006**: Focused tests, `pnpm exec tsc --noEmit`, the full suite, `--pre-submit` and `pnpm build`
  pass, and the measured production output is strictly below 495 MiB.

## Assumptions

- The existing shared audio system and the existing `createAudioReactive` envelope remain available; no
  new audio asset, player or licence is required.
- `/workbench/creative` remains a development-only page; the existing gate is the only access control.
- Visual QA belongs to CI; no screenshot baseline, browser run or capture is committed.
- Spec 271 targets `main` after the merged PR #2126 and does not alter that merge.
