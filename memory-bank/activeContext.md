# Active Context

**Updated:** 2026-12-15

**Base:** main at `e61bcbe` (Spec 300, PR #2171, merged). Task branch `fix/pr-checker-concurrency-isolation`.

## Current task (implemented) — Isolate checker workflow concurrency (Spec 302)

`PR Scope Verification` and `Verification Integrity` shared workflow-level
concurrency groups keyed only by PR/issue number with `cancel-in-progress: true`.
GitHub evaluates workflow concurrency before the job `if`, so every issue comment
— including skipped bot comments — could cancel an in-progress
`pull_request_target` check. PR #2174 hit this race when issue comment
`7719797970` cancelled the active Scope and Integrity runs.

**Implemented:** both workflow concurrency groups now include the event name and
`github.event.comment.id || 'pr'`. `issue_comment` runs get a unique group per
comment and cannot cancel PR runs or each other; `pull_request_target` runs keep
one stable group per pull request and still cancel superseded runs. Triggers,
permissions, timeouts, checker invocations, `cancel-in-progress: true` and the
owner-only `/approve-` comment gate are unchanged.

**Review repair:** PR #2175 review found that an owner approval comment run
could classify applicability for an old head and then follow a newer head during
the auditor's wait. Follow-up review also found that an A → B → A head change or
a PR body edit changing the visual-impact declaration could reuse stale
classification while the head matched. A third review also found the changed-file
list used by the classifier was not bound to the snapshot. Verification
Integrity now records the classified head SHA, a SHA-256 fingerprint of
`{head, base, body}` from `pr.json`, and a canonical SHA-256 fingerprint of the
sorted changed-file paths from `files.json` before running the trusted
classifier. It passes them to the audit step, requests the auditor's `--json`
report, re-fetches the live pull request and changed-file list after the audit,
and fails closed with a NOT VERIFIED summary unless the audited report head,
final live head, live metadata fingerprint and live file-list fingerprint all
match the classified snapshot. The trusted checker script is unchanged. The
workflow tests compare the complete active concurrency entries and complete
normalized folded owner-only job condition, and pin the classified-snapshot
guard after the auditor returns and before summary publication.

**Tests:** post-review focused Vitest 2 files / 27 tests pass
(`checker-suite-workflows` 19, `verification-applicability` 8), including the
second repair's audited-head, metadata-fingerprint and guard-ordering
assertions and the third repair's changed-file-list fingerprint assertions.
`./freebuff-verify.sh --pre-submit` passes (Spec Kit gate, whitespace and 435
Python checker tests). Clean production build from the unchanged application
tree: `.next` + `public` = 424.44 MiB, below 495 MiB.

**Spec Kit feature:** `specs/302-checker-concurrency-isolation/`

**Status:** implementation complete; carried on a separate branch and PR so
PR #2174 stays open and unmerged. Because trusted `pull_request_target` and
`issue_comment` runs use the default-branch workflow, this grouping protects PR
runs only after merge.

## Completed task — Complete live Lucky Meter (Spec 300)

**Task branch:** `fix/lucky-meter-live-instrument` (PR #2171, merged).

**Spec Kit feature:** `specs/300-lucky-meter-live-instrument/`

Restore the complete, correctly functioning premium 3D Lucky Meter on mobile,
tablet and desktop. One instrument, one reveal; only responsive scale and
drawing-buffer density may change. The five-second `stageFallbackLocked` timer
in `components/DailyResonance.tsx` must not replace a slow but working scene, and
the fix must not be a longer timeout.

PRs #2169 (Spec 298) and #2170 (Spec 299) are closed and were not carried into
this branch; their reviewer findings informed the diagnosis only.

## Root causes

1. `DailyResonance` armed a 5 s timer at mount and passed `forceFallback` to
   `LuckyMeterStage`, which skipped scene creation or disposed a scene that was
   already initializing.
2. `meter-scene.js` armed a 3 s first-frame watchdog after the surface started;
   a slow first render (programme compile, software rendering) stopped the
   surface permanently.
3. `resolveRenderQuality({ renderSurface })` required six threads and a native
   canvas ≤ 2.2 MP for `high`, and kept the constrained floor. That removed
   lights, shadows, the coated well and geometry by device or memory hint.

## Implemented

- Both elapsed-time paths are removed. `onReady` requires a produced frame and
  its presentation (two animation frames). Context loss clears readiness and
  reports the failure; a restore re-announces only after a new presented frame.
- The complete CSS composition remains the fallback for no WebGL, a rejected
  scene, a frame error and context loss. The retirement poll follows the canvas's
  real opacity and has no elapsed bound.
- The surface path returns the full `high` profile at every capability; the
  measured canvas selects only `maxPixelRatio` from the 2.2 MP ladder.
- Focused tests and the graphics contract documents record the new contract.

## Review repairs (2026-12-14)

PR #2171's review found one failed test and four valid findings. All are fixed:

1. `lucky-meter-stage.test.jsx` called the deleted `onContextRestored` option.
   The test now asserts the stage supplies no restore callback and that the
   scene's second `onReady` returns the canvas.
2. A reduced-motion context restore scheduled through the paused loop and drew
   nothing. `stage.js` now draws its one static frame directly; a focused stage
   test covers it.
3. A mounted meter kept its creation-time density when its canvas grew.
   `resolveRenderQuality` reports the surface budget, and `stage.js` refits
   density to the new canvas within 2.2 MP. Viewport callers keep their fixed
   tier cap; both paths are tested.
4. The complete-visual promotion had amplified the sound response on formerly
   balanced or constrained devices. The capability layer now reports the former
   device-based `reactiveTier`, and the scene scales its audio response from it.
5. The contract's frame-monitor and resize wording now matches the code.

## Measured (production build, SwiftShader, 2026-12-14)

| Size | Renderer | Canvas CSS | Buffer | Ratio |
| --- | --- | --- | --- | --- |
| 390 × 844 DPR 3 | three | 359 × 472 | 1077 × 1416 | 3.0× |
| 820 × 1180 DPR 2 | three | 480 × 632 | 960 × 1264 | 2.0× |
| 1440 × 900 DPR 2 | three | 480 × 632 | 960 × 1264 | 2.0× |

- First ready time: 13,051 ms at 390 × 844 DPR 3 and 9,663 ms at DPR 1 — both
  would have been forced to the CSS meter by the removed limits.
- Finished reading: the colour plaque names the stored colour (Pine Green) with
  its chip, the number plaque shows the stored number (44), both inside the
  instrument, no overflow at any size.
- Live reveal: the wheel stops at 225 − 11 × 30 = 255° and holds; percentage,
  colour id/name, chip and Lucky Number all match the stored reading (19,
  Silver Frost `#AAB7C4`, 50).
- Hue sweep: Evergreen, Ruby Red and Sapphire tint the vessel liquid, rim and
  spout glow to their own hue.
- Live pour captured on the production build with a fake clock at all three sizes.
  At fill 0.300 and pour 0.300 the stream was visible from the spout into the
  part-filled bowl; wheel, percentage, colour name and chip matched the stored
  reading and the number plaque was still empty. The final frame showed the
  stored number in its own plaque.

| Size | Stored reading | Mid-pour angle / percentage / colour | Final number |
| --- | --- | --- | --- |
| 390 × 844 DPR 3 | 49 %, 7, Forest Green `#405B42` | 345° / 49 / Forest Green | 7 |
| 820 × 1180 DPR 2 | 68 %, 47, Burnt Orange `#C45A24` | 195° / 68 / Burnt Orange | 47 |
| 1440 × 900 DPR 2 | 11 %, 26, Burnt Orange `#C45A24` | 195° / 11 / Burnt Orange | 26 |

## Verification

- `pnpm exec tsc --noEmit` passes.
- Focused Vitest: 5 files, 128 tests pass. Full suite: 159 files, 1,922 tests pass.
- Production build completes; `.next` + `public` measure 462.30 MiB, below 495 MiB.
- Live capture: 3/3 profiles pass; canvas 3.0× on the phone and 2.0× on tablet and
  desktop; no overflow at any size.

## Limitations

- Software rendering only; no physical phone, GPU thermals or audible review.
- CI remains authoritative for the full visual suite, the OpenNext build and the
  495 MiB limit.
