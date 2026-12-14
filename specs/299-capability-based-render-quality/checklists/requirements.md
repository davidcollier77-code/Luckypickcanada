# Requirements checklist: Capability-based render quality

**Purpose**: Confirm the specification is complete, testable and within the owner's scope before
implementation.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Scope and preservation

- [x] CHK001 The work changes one resolver branch and one leaf-layer resolution call. It does not change the instrument's geometry, materials, lighting, shaders, palettes, audio, reading or persistence.
- [x] CHK002 The A17 is one compatibility target. No rule branches on a device model, vendor or user agent.
- [x] CHK003 The 4 GB memory report, the coarse pointer and high DPR do not decide a measured surface's detail tier.
- [x] CHK004 No renderer, preloader, animation clock, dependency or visual asset is added.
- [x] CHK005 PR #2169 and its declarations are not modified.

## Policy

- [x] CHK006 Hardware capability selects the detail tier: the constrained floor first, then `high` for unknown or at least six threads, otherwise `balanced`.
- [x] CHK007 The measured canvas and the 2.2 MP budget select density before any visual detail is removed.
- [x] CHK008 The balanced profile keeps its existing 1.6× density cap on the surface path.
- [x] CHK009 The viewport path, including its 3 MP backing-store gate, coarse-pointer gate and memory rule, is unchanged.
- [x] CHK010 The arrival leaf layer resolves from its own measured canvas and keeps the viewport path when it has no layout size.

## Verification

- [x] CHK011 The matrix covers phone, tablet, desktop, large surface, unknown hints, four threads, constrained and unmeasurable surfaces.
- [x] CHK012 The viewport path returns its previous results for every pinned profile.
- [x] CHK013 Diagnostics name `canvas-surface` for a density step-down and `capability` for sub-six-thread hardware.
- [x] CHK014 TypeScript, the focused suites, the pre-submission gate and a production build pass; the build is strictly below 495 MiB.
- [x] CHK015 The production path is measured in phone, tablet and desktop browser contexts; emulation and physical-device limits are reported separately.
- [x] CHK016 The existing A17 visual check still passes and is not redefined as the policy.
