# Verification Evidence — The Meter Answers the Sound (High Tier, Spec 272)

**Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-272`

**Base**: `main` at `7fc502a2900658f6c71e5b2f4425e25ece4d4586`, the squash merge of PR #2127
(Spec 271, PR 1 of the approved three-PR plan). Spec 272 targets `main` after that merge and does not
rewrite the merged Spec 270 or PR 1.

**Date produced**: 2026-12-05, locally with Node 26.14.0 and pnpm 10.30.3.

## Executed locally

| Check | Command | Result |
| --- | --- | --- |
| Focused scene, stage and workbench suites | `pnpm exec vitest run __tests__/lucky-meter-dimensional-renderers.test.js __tests__/lucky-meter-stage.test.jsx __tests__/graphics-creative-workbench.test.js` | PASS — 3 files, 71 tests |
| Standalone TypeScript | `pnpm exec tsc --noEmit` | PASS — no diagnostics |
| Whitespace | `git diff --check` | PASS — no whitespace errors |
| Full unit suite | `pnpm run test` | PASS — 130 files, 1,596 tests |
| Pre-submission checks | `SPEC_KIT_BASE_REF=7fc502a2 ./freebuff-verify.sh --pre-submit` | PASS — whitespace, the changed Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`) and the Python QA-checker regression suites; the report recorded one `test-quality` advisory for a focused test in `__tests__/hero.test.js`, outside this diff |
| Production build | `pnpm build` | PASS — Next.js 16.4.6 compiled, type-checked and generated every static page, including the development-only `/workbench/creative` |
| Combined `.next` + `public` size | `du -sb .next public` | PASS — 433,023,584 + 34,522,963 = 467,546,547 bytes = 445.89 MiB, strictly below 495 MiB |

## Not executed locally

- Playwright, Visual QA and the PR-triggered GitHub Actions. They remain CI work; no screenshot,
  baseline or CI pass is claimed here.
- A browser visit to `/workbench/creative`. The mounted production meter is covered by the unit
  suites and the source contract, but its rendered composition was not inspected in a browser by this
  agent. CI Visual QA owns rendered verification.

## What the focused tests prove

- With the high tier the requirements ask for `reactiveAudio`, the plan reports it and six bindings
  are registered; with the balanced tier no binding exists.
- With no reactive surface the twelve cells keep `uGlow` exactly `1` and the crystal keeps its
  authored brightness `1.08`, so the balanced and constrained tiers are unchanged.
- A pumped envelope lifts the cells, the selected chamber (a little further than its neighbours) and
  the crystal, while the wheel's rotation stays exactly where the scene put it.
- `setAudioTuning` scales the four bands live, clamps to `0…1`, ignores an unknown band, returns the
  authored response at `0` and never asks for a second surface.
- Disposal releases all six bindings exactly once and then disposes the shared surface.
- The production stage forwards an explicit `quality`, an initial `audioTuning` and later patches
  through the live seam, and passes `null` for both on a visitor route.
- The workbench catalogue exposes the `lucky-meter-stage` descriptor with the `three` renderer and
  its 3d dimension and no capture, keeps the Spec 218 prototype untouched, and the page mounts the
  real component with its forced tier and tuning.

## Deliberate binding choices

The approved systems are bound through the existing `bindValue` function, except where a shared
binder cannot express the approved band:

- The shared particle binding follows level, while the approved band for the motes is the highs. The
  field's authored intensity is published in `update` after the binders run, so the highs band is
  bound with `bindValue` and added to that authored intensity through the field's own
  `setIntensity`.
- The rig's breathing and its restrained transient accent are two bands, and `bindLightRig` takes one
  fixed pair of gains. Both bands are bound with `bindValue` and published through the rig's own
  `pulse`, whose decay stays authored by `lighting.js`.

Neither choice creates an analyser, frame loop, material or node; both use the existing shared
envelope.

## Review repairs

- The audition backstop no longer treats a cue that has not finished loading as zero-length: a zero
  or unknown `duration()` keeps the 12 s cap, so the first play of a deferred cue stays awake for
  the recording instead of letting the settled meter stop mid-cue.
- The Spec Kit artifacts name the descriptor's real `three` renderer and 3d dimension, and record the
  current 71 focused tests.
