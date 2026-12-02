# Implementation Plan: Shared Animation and Image-Delivery Standards

**Branch**: `242-animation-image-delivery-guidance` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/242-animation-image-delivery-guidance/spec.md`

## Summary

Add one concise nested subsection to the 🟢 shared graphics rules in `AGENTS.md`, then extend the existing governance regression test so both agents receive durable guidance on animation-library responsibilities, performance, image formats and preservation. No application implementation or dependency changes are in scope.

## Technical Context

**Language/Version**: Markdown and JavaScript test source; repository project runtime is Node.js 26.x.

**Primary Dependencies**: Existing repository dependencies only. Current `package.json` declares `framer-motion ^13.1.0` and `gsap ^3.15.1`; no dependency change is required or authorized.

**Storage**: Repository governance, Spec Kit and Memory Bank files only.

**Testing**: Existing `__tests__/agent-governance-single-source.test.js`; protected-file and PR-scope GitHub workflows.

**Target Platform**: GitHub repository. No application deployment.

**Project Type**: Next.js application repository; this task changes governance documentation and its regression assertion only.

**Performance Goals**: No production runtime or rendering change.

**Constraints**: Keep the new rule under 🟢 shared requirements; preserve existing toolkit guidance; retain the `AGENTS.md` 200-line limit; no application code, packages, lockfile, assets, screenshot baselines, workflows or production configuration changes. Protected-file and owner-approval requirements remain mandatory.

**Scale/Scope**: Eight exact changed paths: one governance file, one existing regression test, three Spec Kit records, one feature pointer and two Memory Bank task records.

## Constitution Check

- **Single source of truth**: PASS — durable rules live only in `AGENTS.md`; the specification and Memory Bank describe this task.
- **Verify before acting**: PASS — current governance, manifest, graphics architecture, Motion/Three.js/image references, live package declarations and applicable checker definitions were inspected.
- **Preserve core systems**: PASS — no renderer, timeline, resource-readiness system, application code, dependency or production resource is changed.
- **Resource conservation**: PASS — no new dependency, service, paid tool or asset is introduced.
- **Development workflow**: PASS — specify, plan and tasks records are maintained in the current numbered Spec Kit layout.
- **QA and governance**: PASS — the existing governance regression, exact-path scope checker, dedicated AGENTS.md classifier and protected-file environment gate were inspected. Their approval requirements remain unchanged.
- **Visual preservation**: PASS — no visitor-facing artwork, animation, audio, image asset, baseline, timing or layout is modified.

## Project Structure

### Documentation (this feature)

```text
specs/242-animation-image-delivery-guidance/
├── spec.md
├── plan.md
└── tasks.md
```

### Source and governance files

- `AGENTS.md` — shared animation and image-delivery rules.
- `__tests__/agent-governance-single-source.test.js` — regression assertions.
- `.specify/feature.json` — active feature pointer.
- `memory-bank/activeContext.md` and `memory-bank/progress.md` — current task and durable milestone.

**Structure Decision**: Use the existing governance section, its existing test and the repository's current Spec Kit/Memory Bank paths. No new test harness, application source, renderer, package or asset is needed.

## Design Decisions

- Framer Motion is preferred only for suitable React/DOM UI animation. The current installed major remains in place; no version or import migration is included.
- Three.js and GSAP retain their distinct existing rendering and choreography responsibilities.
- CSS, Canvas 2D and WebGL remain in use where already suitable.
- GPU acceleration is described as conditional, not guaranteed. Reduced motion and existing fallbacks remain explicit.
- AVIF-first with WebP fallback remains a delivery preference subject to image suitability and preservation of quality, transparency and source artwork.

## Verification and Limitations

The ChatGPT Library startup preflight was run as prescribed. It reported Node.js 22.16.0 and no pnpm CLI, while the repository requires Node.js 26.x and pnpm 10.30.3. Therefore the Node-dependent Vitest regression, repository verification script, build and build-size measurement are not run locally in this session. No local test or build pass is claimed. The changed-file regression and all seven PR checker categories remain subject to their actual GitHub workflow results after PR creation.
