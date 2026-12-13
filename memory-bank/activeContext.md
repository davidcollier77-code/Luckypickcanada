# Active Context — Spec 293 close-out and parallel shader compilation

**Updated:** 2026-12-13

**Base:** main at `8119978` (Spec 292, PR #2163, merged).

**Task branch:** `freebuff/f4f5636895d5c8c7c419aa32`

**Spec Kit feature:** `specs/293-lucky-meter-shader-diagnostics`

**Pull request:** #2164 — closed unmerged. The gate was reverted before closure.

## Current state

Spec 293 is closed. The production diagnostic gate was implemented, tested and measured, then
reverted. The gate and its tests are no longer in the tree. The evidence in
`specs/293-lucky-meter-shader-diagnostics/` and this Memory Bank is retained.

PR #2164 is closed, not merged. No production code from Spec 293 remains.

## Why the gate was reverted

The paired probe found no net saving:

| Profile | Before | After | Result |
| --- | --- | --- | --- |
| Desktop diagnostic total (median) | 523 ms | 511 ms | ~12 ms lower, within run noise |
| Mobile diagnostic total (median) | 7,021 ms | 7,067 ms | 46 ms higher, within run noise |
| Tablet Lighthouse TBT (median) | 23,022 ms | 23,091 ms | 69 ms higher |

The gate moved the driver wait from the information-log call to the compile/link status call; it
did not remove the wait. The earlier 0.45–0.56 s figure was the time spent inside the original log
calls, not saved time. Because the tablet median did not improve and the net effect was noise, the
owner directed a revert.

## Evidence retained

- `specs/293-lucky-meter-shader-diagnostics/spec.md` — requirements and acceptance outcomes.
- `specs/293-lucky-meter-shader-diagnostics/plan.md` — the implemented design.
- `specs/293-lucky-meter-shader-diagnostics/tasks.md` — the task record, including the revert.
- `specs/293-lucky-meter-shader-diagnostics/evidence.md` — paired probe, Lighthouse, visual and
  functional evidence.
- `specs/293-lucky-meter-shader-diagnostics/checklists/requirements.md` — quality checklist.

The durable facts are in `techContext.md`; the milestone and decision are in `progress.md`.

## Next task: Spec 294, parallel shader compilation

The next experiment is planned separately, not implemented here. Spec 294 tests whether
`KHR_parallel_shader_compile` and Three.js `renderer.compileAsync()` can move the compile/link wait
off the main thread on real hardware.

The first fact to establish is extension support. It was unavailable in the SwiftShader test
renderer, so this environment cannot measure the benefit. The plan requires feature detection on
the target browsers and a bounded, fail-open fallback to the current first-render path.

No production change is part of the plan stage. Spec 294 has its own branch, artifacts and review.

## Limits

- Software renderer (SwiftShader), no hardware GPU, no physical phone or tablet.
- Lighthouse variance is larger than the measured net difference.
- `KHR_parallel_shader_compile` was unavailable in the local test renderer, so the parallel
  experiment cannot be validated here until hardware or a supporting browser is available.
- PageSpeed Insights remained unavailable (HTTP 429 quota).

## Scope

Spec 293 changed one production file and two test files, then reverted them. The feature directory
and Memory Bank retain the record. No shader, scene, material, light, texture, renderer option,
quality tier, animation, audio, layout, copy, dependency, configuration or protected file changed.
