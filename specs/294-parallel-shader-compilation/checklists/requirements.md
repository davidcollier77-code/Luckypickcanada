# Specification Quality Checklist: Parallel shader compilation

**Purpose**: Validate specification completeness and quality before the experiment starts
**Created**: 2026-12-13
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details in user outcomes
- [x] Focused on visitor value and behaviour
- [x] Written for a technical stakeholder
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria name the compared profiles and conditions
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded to one experiment
- [x] Dependencies and assumptions identified

## Experiment Readiness

- [x] The implementation is behind a development-only switch
- [x] The fallback path is defined
- [x] The failure-diagnostics requirement is explicit
- [x] The decision and kill criteria are stated
- [x] Adoption is separate from the experiment
- [ ] Device support is confirmed on at least one required target — **OPEN**; only
  software-rendered results exist (see [evidence.md](../evidence.md))
- [ ] The compile bound is chosen from a trace

## Device-support gate

**Status: OPEN (2026-12-13).** No required target is confirmed to expose
`KHR_parallel_shader_compile` on WebGL 2.

The required and supplemental targets are defined once in
[evidence.md](../evidence.md#target-matrix). Eligibility needs `webgl2.khr: true`: Three.js 0.187
creates only a WebGL 2 context, so a WebGL 1 result is supplemental.

- [ ] Desktop Chrome on hardware is recorded, with the WebGL 2 extension list and renderer.
- [ ] One real Android Chrome or iOS Safari browser on a phone or tablet is recorded, with the same
  fields.
- [ ] At least one required target reports the extension on WebGL 2.
- [ ] Every required target has a conclusive result; a failed WebGL 2 context is retried or
  replaced, not counted as unsupported.
- [ ] Every result is recorded in [evidence.md](../evidence.md).

The 2026-12-13 probe covered five software-rendered configurations in this VM and found no support.
That is not a hardware result. See [evidence.md](../evidence.md) for the runs, limits and the
device-neutral hardware check. Do not start Phase 2 before this gate passes. The owner may close the
experiment as not applicable only after both required targets have conclusive results and neither
is eligible.
A pass is technical eligibility; owner direction is still required before the experiment starts.

## Notes

- The extension is absent in this VM's SwiftShader renderer; this environment cannot measure the
  benefit. The device-support task is the first gate.
- Variant B (defer the first 3D frame) is preferred if it keeps the arrival experience; variant A
  (await before start) is the simpler comparison.
- A later `meter-ready` is a trade-off, not an automatic pass. The owner decides whether it is
  acceptable.
