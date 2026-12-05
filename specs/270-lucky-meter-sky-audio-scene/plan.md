# Implementation Plan: The Sky Answers

**Feature**: `specs/270-lucky-meter-sky-audio-scene`

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-270`

**Base**: `main` at `5e90045205807cba04c007304ddada6c7a81e4a4`, the squash merge of PR #2125
(Spec 269). Spec 270 follows that merged PR and targets `main`; the merged PR 1 is not rewritten
or altered.

## Summary

The existing Howler mix now lights the sky around the written Spark. One small lucky-meter module
reuses the shared `createAudioReactive` envelope, writes four clamped CSS custom properties on the
finale and runs at most one frame loop while the Spark is writing. Two new decorative DOM layers — a
star field and a low horizon glow — follow those properties with opacity and transform only. No new
audio, player, analyser, renderer, asset, dependency or timing is introduced. The written line,
typography, flourish, storyboard, storage, selection, history, celebration and layout are preserved.

## Technical Context

**Framework**: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 7.0.2 (dev).

**Runtime**: Node `26.x` (`package.json` engines); locally Node 26.14.0 and pnpm 10.30.3.

**Audio**: Existing Howler 2.2.4 set in `app/lib/lucky-meter/audio.js`; existing shared
`createAudioReactive`/`attachHowlerAnalyser` in `app/lib/graphics/audio-reactivity.js`. No new sound,
file, cue, player, `AudioContext` or dependency.

**CSS**: Existing sky-writing section in `app/globals.css`; owner-approved custom-property hooks and
two absolute decorative layers. Protected file, with the exact human-authorization declaration and the
owner's `/approve-protected-files <digest>` command.

**Tests**: Vitest 5 and React Testing Library; a new pure-module suite plus additions to the existing
sky-writing test. Playwright stays in CI Visual QA.

**Constraints**: production build strictly below 495 MiB; no new public asset; no layout change; the
frozen Spark window and storyboard are untouched; reduced motion and a missing audio graph leave the
authored resting scene.

## Constitution Check

| Gate | Result |
| --- | --- |
| Single source of truth (`AGENTS.md`) | Pass — this phase implements the owner's approved two-PR plan; audio is folded into Spec 270, which follows the merged PR 1. |
| Verify before acting | Pass — PR #2125 was `CLEAN` at `8fa1a63a` and is now squash-merged as `5e900452`; the branch is rebased onto that exact `main` head. |
| Spec Kit sequence | Pass — specify and plan precede tasks and implementation. |
| Existing graphics/audio systems | Pass — the shared `createAudioReactive` analyser is extended through a lucky-meter module; no competing renderer, registry, runtime or preloader. |
| Preservation | Pass — message, selection, weighting, history, storage, storyboard, timings, typography, flourish, 3D scene and routes are untouched. |
| Protected files | Conditional pass — `app/globals.css` changes are limited to the approved hooks and two decorative layers; the human authorization declaration and owner command are mandatory. |
| Resource conservation | Pass — no dependency, sound, image, route or paid service is added. |
| Build limit | Pass — one small module, two tiny test files and a bounded CSS addition; measure the build before handoff. |

## Changes

| Area | Before | After | Why |
| --- | --- | --- | --- |
| Sky scene | the written line and its existing static layers | the same line plus decorative stars and a horizon glow | The approved DOM/CSS expansion gives the finale a scene around the sentence. |
| Audio link | audio played but did not light the DOM scene | the existing shared envelope writes four CSS hooks | Audio is folded into Spec 270 without a second audio system. |
| Audio source | one shared Howler mix and analyser | unchanged; reused by the new scene | No new sound, cue, player, `AudioContext` or preloader. |
| Scene lifecycle | no per-frame scene clock | one frame loop only while `writing`; disposed on `written`/unmount | The scene must never run after the Spark finishes or leak a loop. |
| Resting state | static sky | the same static sky with `0` hook defaults | A missing graph or reduced motion keeps the authored artwork. |
| Reduced motion | the existing line is static | the new layers also stop animating and analysing | Accessibility and authored resting state are preserved. |
| Layout | the existing composition | unchanged; the new layers are absolute and pointer-transparent | The 320/390/landscape/desktop composition must not move. |
| CSS | one sky-writing section | the same section with four defaults and two layer rules in the existing reduced-motion block | The owner approved the exact hooks; one place to tune the scene. |

## Files

| File | Change |
| --- | --- |
| `app/lib/lucky-meter/sky-audio-scene.js` | New module: variable map, clamped writer/clearer and the one-loop scene lifecycle over the existing shared reactive object. |
| `components/LuckyMeterSkyWriting.tsx` | Attach the scene only while `writing`; render the two decorative layers. |
| `app/globals.css` | Protected file: four hook defaults, two absolute decorative layer rules, keyframes and the reduced-motion entries. |
| `__tests__/lucky-meter-sky-audio-scene.test.js` | New pure-module tests for clamping, one loop, cleanup, reduced motion, unavailable/throwing audio and no throw. |
| `__tests__/lucky-meter-sky-writing.test.jsx` | Test the decorative layers, the hook defaults, absolute positioning and reduced-motion coverage. |
| `specs/270-lucky-meter-sky-audio-scene/{spec,plan,tasks,evidence}.md`, `checklists/requirements.md` | This feature's artifacts. |
| `.specify/feature.json` | Points at this feature directory. |
| `memory-bank/activeContext.md`, `memory-bank/progress.md` | Current state and durable milestone. |

## Design

### One shared envelope, one loop

`createSkyAudioScene` receives the finale element and the existing reduced-motion value. It creates
one reactive object with `createAudioReactive({ reducedMotion: false })` only after the caller has
confirmed motion is allowed, starts one `requestAnimationFrame` loop and on every frame:

1. calculates a bounded delta;
2. reads `reactive.update(delta)`;
3. writes the four clamped CSS properties;
4. schedules the next frame.

`stop()` is idempotent: it cancels the frame, disposes the reactive object, nulls it and removes the
four properties. `start()` after `stop()` creates one new reactive object and one new loop. A missing
reactive object, a throwing factory, a throwing analyser or a missing scheduler is a no-op with no
exception. The loop never runs in the `written` state because the component effect is keyed to
`state === 'writing'` and its cleanup runs on the next state.

### CSS hooks

```text
--lucky-sky-audio-level       0…1  overall mix
--lucky-sky-audio-bass        0…1  low band
--lucky-sky-audio-highs       0…1  high band
--lucky-sky-audio-transient   0…1  a single accent
```

The writer formats each as a three-decimal string and clamps NaN, negatives and values above one to
`0`/`1`. The CSS declares `0` defaults on `.lucky-sky-writing`, so a missing hook is the authored
resting state. The star field's opacity and scale follow `highs`/`transient`; the horizon's opacity and
scale follow `level`/`bass`. Both use only opacity and transform, and both are absolute.

### Scene layers

`__stars` is a tiled radial-gradient star field with a slow background drift; `__horizon` is a soft
ellipse glow at the lower edge. Both are `aria-hidden`, `pointer-events: none` and placed behind the
line with negative z-index inside the existing isolated finale. They add no width or height to the
finale; the existing shaft, aurora and ribbon remain in place. Reduced motion removes their animation
and transition, and the scene never writes non-zero hooks in that mode.

## Risks

- **Audio graph absent or blocked**: the shared envelope stays neutral; the scene rests and the line
  still writes.
- **Context rebuilder/late cue**: the shared analyser reattaches on its bounded retry; the scene only
  reads the envelope, so it recovers automatically.
- **Loop leak**: the effect cleanup and the scene's idempotent `stop()` cancel the frame and clear the
  hooks on `written` and unmount.
- **Reduced motion**: no reactive object is created and the new CSS layers are in the existing
  animation/transition removal.
- **Layout drift**: the new layers are absolute and pointer-transparent; no existing text or meter
  rule changes.
- **Protected file gates**: `app/globals.css` is protected; the exact declaration and owner command
  are recorded and awaited before merge.
- **Build size**: no asset/dependency is added; measure the build and keep it below 495 MiB.

## Verification

- `pnpm exec vitest run __tests__/lucky-meter-sky-audio-scene.test.js __tests__/lucky-meter-sky-writing.test.jsx`
- `pnpm exec tsc --noEmit`
- `pnpm run test`
- `SPEC_KIT_BASE_REF=8fa1a63a ./freebuff-verify.sh --pre-submit`
- `pnpm build`, with the combined `.next` + `public` strictly below 495 MiB.

## Build order

1. Record the branch and the existing audio/CSS contracts.
2. Add the CSS-hook writer and one-loop scene lifecycle.
3. Attach the scene to the finale and add the two decorative layers.
4. Add the protected CSS hooks and layer rules.
5. Add the focused and existing tests.
6. Run the checks, update the Memory Bank and prepare the PR against `main` after the merged #2125.
