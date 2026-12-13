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
- [ ] Device support is confirmed on at least one target browser or device — **OPEN**; only
  software-rendered results exist (see [evidence.md](../evidence.md))
- [ ] The compile bound is chosen from a trace

## Device-support gate

**Status: OPEN (2026-12-13).** No target browser or device is confirmed to expose
`KHR_parallel_shader_compile`.

- [ ] Desktop Chrome on hardware is recorded.
- [ ] A real mobile or tablet browser is recorded.
- [ ] At least one target reports the extension.
- [ ] Every result is recorded in [evidence.md](../evidence.md).

The 2026-12-13 probe covered five configurations in this VM. All used SwiftShader and found no
support. That is not a hardware result. See [evidence.md](../evidence.md) for the runs, limits and
the device-neutral hardware check. Do not start Phase 2 before this gate passes. The owner may
close the experiment as not applicable only after every target is recorded as unsupported.

## Notes

- The extension is absent in this VM's SwiftShader renderer; this environment cannot measure the
  benefit. The device-support task is the first gate.
- Variant B (defer the first 3D frame) is preferred if it keeps the arrival experience; variant A
  (await before start) is the simpler comparison.
- A later `meter-ready` is a trade-off, not an automatic pass. The owner decides whether it is
  acceptable.
