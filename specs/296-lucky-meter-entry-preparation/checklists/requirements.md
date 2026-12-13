# Requirements checklist: Prepared Lucky Meter entry

**Purpose**: Confirm the specification is complete, testable and within the owner's scope before approval.
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Scope and preservation

- [x] CHK001 The entry surface is one transition, not a second preloader, registry, renderer or loading system.
- [x] CHK002 The existing Resource-Readiness Hub, graphics registry, engine-chunk registry and audio module are the only preparation paths.
- [x] CHK003 The 3D meter, artwork, materials, lights, particles, reflections, camera and render tier are unchanged.
- [x] CHK004 The arrival storyboard, leaf composition, aurora and celebration visuals are unchanged.
- [x] CHK005 Cue sources, volumes, rates, layers, delays, fades, sequence and playback owner are unchanged.
- [x] CHK006 Selection behaviour, the Start gate and the reveal order are unchanged.
- [x] CHK007 Spec 295 canvas density, DPR caps, MSAA and the render-surface budget are explicitly excluded.
- [x] CHK008 No new dependency is added, and no confetti chunk is added to a route that does not use it.

## Entry behaviour

- [x] CHK009 Preparation starts synchronously on the homepage press.
- [x] CHK010 A press is treated as committed intent and is not suppressed by the hover/focus speculative policy.
- [x] CHK011 The transition survives the client navigation.
- [x] CHK012 The transition never ends before the destination reveals the complete composition.
- [x] CHK013 No partial scene, canvas or element is visible during entry.
- [x] CHK014 No minimum display duration exists.
- [x] CHK015 A direct visit shows no transition.
- [x] CHK016 A repeat entry reuses ready work and is measurably shorter than a cold entry.

## Readiness and progress

- [x] CHK017 Readiness combines the hub's real resource states with the destination's reveal signal.
- [x] CHK018 `ready`, `skipped` and `failed` are settled; every other state is pending.
- [x] CHK019 Progress is a count of real settled resources, never a timer, byte guess or invented percentage.
- [x] CHK020 The indeterminate indicator is used when reliable measurement is unavailable.
- [x] CHK021 Every gated resource is named and mapped to a hub id.
- [x] CHK022 The state that is ready at reveal is listed explicitly, not implied.

## Failure handling

- [x] CHK023 A failed resource counts as settled and cannot hold the transition.
- [x] CHK024 One outer bounded wait exists, with cleanup.
- [x] CHK025 The page's existing 5 s stage and 1.2 s leaf bounds remain authoritative.
- [x] CHK026 A cancelled or modified navigation ends the entry.
- [x] CHK027 An offline or blocked start still leaves the route usable.

## Visual identity, layout and accessibility

- [x] CHK028 The wording is exactly “Preparing your Lucky Meter…”.
- [x] CHK029 The Milky Way atmosphere, restrained gold lighting and one subtle maple-leaf detail are specified.
- [x] CHK030 The maple detail uses the shared flag silhouette and adds no new image or decode.
- [x] CHK031 Six viewport sizes and landscape are covered.
- [x] CHK032 Reduced motion removes every animation on the transition.
- [x] CHK033 The status is announced politely and focus is neither moved nor trapped.
- [x] CHK034 The surface captures pointers but contains no control.

## Performance safeguards

- [x] CHK035 The transition creates no canvas, WebGL context, image decode or frame loop.
- [x] CHK036 The press handler adds no long task.
- [x] CHK037 Heavy audio decode is requested last and scoped by the existing adaptive plan.
- [x] CHK038 Real audio bytes are declared to the hub's existing weight budget.
- [x] CHK039 The artwork is still fetched and decoded once; the sky is still prepared once at the selected derivative.
- [x] CHK040 The shared layout's added JS and CSS are measured, with a stated threshold for switching to a dynamic overlay chunk.
- [x] CHK041 The production build remains strictly below 495 MiB.

## Verification

- [x] CHK042 Unit and component coverage exists for the gate, the state module, the overlay and the derived resources.
- [x] CHK043 The existing arrival spec is extended, and the existing arrival and reveal assertions must keep passing unchanged.
- [x] CHK044 Cold, repeat and direct entry are measured separately.
- [x] CHK045 Main-thread and memory impact are measured, not asserted.
- [x] CHK046 Unavailable evidence (physical phone, hardware GPU, thermal, audible review) is named as unverified.
- [x] CHK047 No production file is changed before owner approval.

## Complete-experience extension

- [x] CHK048 The celebration wrapper chunk is warmed separately from the shared engine chunk.
- [x] CHK049 The celebration shader warm-up was measured, did not remove the stage's compile, and was removed; entry creates no extra WebGL surface or context.
- [x] CHK050 The Spark's face is warmed through the real generated family and never blocks or rejects.
- [x] CHK051 A committed press may prepare its scoped audio; background and hover runs keep the speculative deferral.
- [x] CHK052 Both finale layers are prepared on every tier, because every reading ends with them.
- [x] CHK053 The post-Start request audit is zero on a capable profile and only the six event cues on a constrained one.
- [x] CHK054 The indicator counts the complete resource set, including the Spark-face warm-up, and the full-flow test requires that warm-up not to be skipped.
- [x] CHK055 The full flow is tested at phone, tablet and desktop sizes, plus constrained and reduced-motion profiles.
- [x] CHK056 Sharing the meter's WebGL context was investigated and measured; four runs measured 10.6–27.9 ms of celebration setup, the option is recorded in `spec.md`, and it is not implemented.
- [x] CHK057 The context-to-first-draw explanation is limited to the recorded evidence: the probe states viewport, DPR, browser, renderer and software rendering; long far draws are attributed to measured main-thread `Commit` tasks where present; the near draw is attributed to the authored first near particle; visible presentation remains unverified.
- [x] CHK058 The historical warm-up browser version is explicitly unconfirmed: no original log or reliable evidence was found, the old Chromium 156 record is not replaced with 159, and the config note names 159.0.8154.6 only as the current pin.
