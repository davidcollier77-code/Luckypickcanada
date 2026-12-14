# Requirements checklist: Lucky Meter instrument and arrival restoration

**Purpose**: Confirm the specification is complete, testable and within the owner’s scope before implementation is authorized.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Scope and preservation

- [x] CHK001 The change is one readiness correction, one arrival-gate correction and one leaf-model refinement. It is not a revert of #2157, #2167 or #2168.
- [x] CHK002 The 3D geometry, materials, lighting, reflections, shaders, adaptive quality, audio, reading, percentages, persistence and sharing are out of scope.
- [x] CHK003 The entry layer’s appearance, wording, fade, readiness classification and 12 s / 20 s outer bound remain unchanged. Only a shared helper is moved.
- [x] CHK004 No second renderer, preloader, animation clock, dependency or visual baseline change is allowed.

## Evidence

- [x] CHK005 The simplified instrument is confirmed as the CSS fallback by a direct visual comparison with a forced no-WebGL run, not assumed.
- [x] CHK006 The five-second destination lock is reproduced firing before the first visible frame on the production build.
- [x] CHK007 The arrival is measured starting before the entry fade paints, with the hold and breeze consumed behind the cover.
- [x] CHK008 The geometry audit confirms the complete scene still exists and was not changed by the three PRs.
- [x] CHK009 The fallback reason is separated from the open hypotheses, including the owner’s specific device trigger.

## Readiness behaviour

- [x] CHK010 No destination timer can lock the fallback while the entry phase is `preparing`.
- [x] CHK011 A direct visit’s start bound is cancelled when the scene reports its surface.
- [x] CHK012 The scene watchdog is disarmed by the first produced frame and still reports a genuine no-frame failure.
- [x] CHK013 If the cover leaves without a ready stage, the complete CSS fallback is shown once, with reason `entry-exit`. The page is never blank or permanently pending.
- [x] CHK014 `onReady` still means the complete meter is visible; the opaque-canvas and final-fallback paths both work.

## Arrival behaviour

- [x] CHK015 The leaf clock, bloom and Start fallback start only when the entry is `idle`.
- [x] CHK016 The first fully visible frame contains the resting mound and the complete instrument. The DOM and canvas pixels confirm both layers at `data-arrival="true"`; the combined live screenshot was blocked by the software host’s 8–9 s screenshot stall.
- [x] CHK017 The mound meets the central-distribution, crown/base and overlap metrics.
- [x] CHK018 The breeze is one primary direction with a visible crossing lift front; no leaf moves before the hold.
- [x] CHK019 Reduced motion keeps a still pile for the authored hold and plays no breeze cue.
- [x] CHK020 No-WebGL and context-loss runs remain complete and usable.

## Verification

- [x] CHK021 Focused unit tests cover the new bounds, the surface signal, the watchdog disarm, the idle gate and the leaf model.
- [x] CHK022 The A17-class profile and the 390/412 mobile projects pass before tablet and desktop.
- [x] CHK023 Tablet (768 × 1024) and desktop (1440 × 900) are visually reviewed. The 390/768/1440 captures were inspected; owner review remains.
- [ ] CHK024 The physical Galaxy A17 check is completed, or explicitly recorded as outstanding in the PR. **Outstanding**: no physical device in this environment.
- [x] CHK025 TypeScript, the selected visual specs, `./freebuff-verify.sh --pre-submit` and the production build pass; the build is strictly below 495 MiB. Pre-submit passed with the Spec Kit gate and 435 Python QA-checker tests; the clean build is 414.82 MiB.
- [x] CHK026 The three committed homepage baselines are unchanged.
