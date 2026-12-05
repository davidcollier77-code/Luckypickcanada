# Implementation Plan: One Finale, Shared Systems and a Workbench Preview

**Feature**: `specs/271-lucky-meter-shared-systems-workbench`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-271`

**Base**: `main` at `e3c6ada0310b59ebfcbec4ef021e78f5b99f7b16`, the squash merge of PR #2126
(Spec 270). Spec 271 is the first of the three approved PRs and targets `main`; the merged Spec 270 is
not rewritten or altered.

## Summary

Three existing systems now describe the finale accurately and one development-only route tunes it:
the `lucky-meter` registry advertises `reactiveAudio: true`, the Visual QA impact map maps the finale
and its wrappers to the four specs that prove them, and `/workbench/creative` mounts the production
finale itself with four live band controls. The tuning seam is one optional argument and one setter on
the existing scene module, and one optional prop on the finale. No new route, scene, audio system,
dependency, asset or protected-file change is introduced. Visitor frames are unchanged.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2 (dev).

**Runtime**: Node `26.x` (`package.json` engines); locally Node 26.14.0 and pnpm 10.30.3.

**Graphics**: Existing `app/lib/graphics/workbench.js` catalogue, normaliser, plan resolver and stage
presets; existing `createCreativeSurface` and `buildWorkbenchScene`; existing
`app/lib/lucky-meter/sky-audio-scene.js`.

**Audio**: Existing Howler mix and shared `createAudioReactive` envelope; the tuning seam scales the
already-written hook values and never creates an audio object.

**Tests**: Vitest 5 and React Testing Library; additions to the four existing suites. Playwright stays
in CI Visual QA.

**Constraints**: production build strictly below 495 MiB; no new public route, asset, dependency or
protected file; reduced motion and resting state preserved; one frame loop and one reactive object.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — implements PR 1 of the owner's approved three-PR plan. |
| Verify before acting | Pass — `main` at `e3c6ada0` is the merged Spec 270; the branch is reset onto it. |
| Spec Kit sequence | Pass — specify and plan precede tasks and implementation. |
| Existing graphics/audio systems | Pass — the registry, the workbench catalogue and the existing audio-reactive scene are extended, not duplicated. |
| Preservation | Pass — message, timing, flourish, typography, cue, layout and the 3D meter frames are untouched. |
| Protected files | Pass — no protected file changes; no declaration or approval command is needed. |
| Resource conservation | Pass — no dependency, sound, image, route or paid service is added. |
| Build limit | Pass — one descriptor field, one map rule, one scene descriptor and one component branch; measure the build before handoff. |

## Changes

| Area | Before | After | Why |
| --- | --- | --- | --- |
| Registry | `lucky-meter` requirements omitted reactive audio | the same descriptor advertises `reactiveAudio: true` | The derived plan and tests must describe the finale's real behaviour. |
| Impact map | finale changes ran the whole suite | one precise finale rule selects the four finale specs | Precise change matching without weakening fail-closed coverage. |
| Scene module | fixed multipliers | optional `tuning` patch and `setTuning` | The four properties are live, clamped and one loop only. |
| Finale | no tuning input | optional `audioTuning` prop | The production seam can be tuned by the developer only. |
| Workbench catalogue | no preview descriptor | one finale descriptor with `preview` | The real component is mounted, not a second scene. |
| Workbench page | always a canvas + builder | a DOM frame for the preview scene | No canvas, capture or second loop for a DOM scene. |
| Workbench controls | clock, Play/Pause, Capture | four live sliders, cue kept, capture refused | Tune the real property response live. |

## Files

| File | Change |
| --- | --- |
| `app/lib/graphics/experiences.js` | Add `reactiveAudio: true` to `lucky-meter`. |
| `tests/visual/impact-map.json` | Add the finale rule for `components/LuckyMeterSkyWriting*` and `components/DailyResonance*`. |
| `app/lib/graphics/workbench.js` | Add the finale scene descriptor with `preview: 'sky-writing'`, renderer `dom`. |
| `app/lib/lucky-meter/sky-audio-scene.js` | Add the tuning bands, normaliser, `tuning` argument and `setTuning`. |
| `components/LuckyMeterSkyWriting.tsx` | Add `audioTuning`, the scene ref and the tuning effect. |
| `components/graphics/CreativeWorkbench.jsx` | Mount the real finale for a preview scene, add four sliders, `setAudioTuning`, the capture guard and the `getState()` field. |
| `__tests__/graphics-creative-workbench.test.js` | Accept the `dom` renderer, assert the finale descriptor and guard the preview's completion and shared tuning. |
| `__tests__/lucky-meter-sky-audio-scene.test.js` | Tuning scaling/clamping and a live patch without restart. |
| `__tests__/lucky-meter-sky-writing.test.jsx` | The tuning prop threads through without restarting. |
| `__tests__/playwright-smart-scheduling.test.js` | The finale rule selects the four specs and requires the cinematic suite. |
| `specs/271-lucky-meter-shared-systems-workbench/{spec,plan,tasks,evidence}.md`, `checklists/requirements.md` | This feature's artifacts. |
| `.specify/feature.json` | Points at this feature directory. |
| `memory-bank/activeContext.md`, `memory-bank/progress.md` | Current state and durable milestone. |

## Design

### A diagnostics-only registry field

`reactiveAudio` already exists in the experience requirements contract and is already read by
`resolveVisualPlan`/`resolveWorkbenchPlan` and by the tests. Adding it to the `lucky-meter` descriptor
changes only the resolved plan: `components/DailyResonance.tsx` discards the hook result, so no visitor
frame, cue or layout reads it. No `technologies.js` change is needed; the existing requirements logic
supplies the value.

### A precise impact-map rule

One rule matches `components/LuckyMeterSkyWriting*` and `components/DailyResonance*` and selects the
four specs that mount or import the finale. It deliberately does not match a blanket `components/LuckyMeter*`
pattern: other meter components are shared with different specs, and a broad rule would silently narrow
them. Unmapped paths, an empty change set, an unreachable spec and a full sweep still select every spec,
and a selected cinematic spec still requires the dedicated single-worker job.

### A live tuning seam

`writeSkyAudioVariables(element, envelope, tuning)` scales each band by its multiplier and then clamps, so
the default identity tuning is exactly the previous response. `normalizeTuning` ignores unknown keys and
non-numeric values, and clamps every multiplier to `0…1`; it can attenuate a band but never amplify it
past the authored maximum. `createSkyAudioScene({ tuning })` stores the multipliers once, and
`setTuning(patch)` merges a patch over them between frames without touching the reactive object or the
frame loop. `LuckyMeterSkyWriting` passes its initial `audioTuning` when it creates the scene and pushes
later values through a separate effect keyed on the prop and the state.

### The workbench preview

The catalogue gains one descriptor: id `sky-answers`, `preview: 'sky-writing'`, renderer `dom`, cue
`segmentOpen`, duration 5, seed 270 and the existing `spark-01` message. When the selected scene has a
preview, the page marks itself ready, clears the surface, builder and capture refs and renders the real
`LuckyMeterSkyWriting` in the existing stage frame with `state="writing"`, the live tuning, compact
layout and the reduced-motion state. The state normaliser, plan resolver and stage presets are unchanged;
other scenes keep the exact canvas path. `setAudioTuning(patch)` clamps and stores the four bands
through the scene module's own normaliser, and the sliders call it. The preview tracks the finale's
`writing`/`written` state and promotes it when the writer finishes, so the closing flourish renders and
the scene loop stops exactly as it does for a visitor. The capture returns `preview-scene` without a
canvas. The page's existing development gate is untouched.

## Risks

- **Registry misread as a renderer change**: the field is plan-only; the tests pin the plan and the
  Daily Resonance hook result keeps its existing behaviour.
- **A too-broad map rule**: the rule names only the finale and its wrappers; fail-closed tests cover
  unmapped and shared paths.
- **A second loop or scene**: `setTuning` mutates only the multipliers, and the preview mounts the
  production component with a stable scene identity.
- **Preview capture**: the capture returns `preview-scene` before touching a missing canvas.
- **Tuning NaN or amplification**: unknown keys are ignored, every value is clamped to `0…1`, and the
  default identity tuning reproduces the old values exactly.
- **Build size**: no asset or dependency is added; measure the build before handoff.

## Verification

- `pnpm exec vitest run __tests__/graphics-creative-workbench.test.js __tests__/lucky-meter-sky-audio-scene.test.js __tests__/lucky-meter-sky-writing.test.jsx __tests__/playwright-smart-scheduling.test.js`
- `pnpm exec tsc --noEmit`
- `pnpm run test`
- `SPEC_KIT_BASE_REF=e3c6ada0 ./freebuff-verify.sh --pre-submit`
- `pnpm build`, with the combined `.next` + `public` strictly below 495 MiB.

## Build order

1. Record the branch and the existing registry, map, scene and workbench contracts.
2. Add the registry field and the precise impact-map rule.
3. Add the tuning seam to the scene module and the finale prop.
4. Add the preview descriptor and the workbench preview branch.
5. Add the focused tests and correct the existing assertions.
6. Run the checks, update the Memory Bank and prepare the PR against `main` after the merged #2126.
