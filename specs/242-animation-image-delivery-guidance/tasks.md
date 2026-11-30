---
description: "Tasks for shared animation and image-delivery standards"
---

# Tasks: Shared Animation and Image-Delivery Standards

**Input**: Design documents from `/specs/242-animation-image-delivery-guidance/`

**Prerequisites**: plan.md and spec.md

**Tests**: Extend the existing governance regression assertion as required by FR-008. Local execution remains outstanding when the required Node.js 26.x and pnpm 10.30.3 environment is unavailable.

## Phase 1: Inspect and align

- [X] T001 Read the current `AGENTS.md`, `.docs/manifest.json`, graphics rendering architecture, relevant Motion/Three.js/image references, package declarations, Memory Bank and applicable governance/QA checker definitions.
- [X] T002 Confirm the current graphics ownership boundaries and the existing AVIF/WebP guidance; keep major dependency upgrades and visual changes out of scope.

## Phase 2: Shared standards

- [X] T003 Add the concise `[BOTH — CHATGPT AND FREEBUFF]` animation and image-delivery subsection under the existing shared `Graphics and creative work` section in `AGENTS.md`.
- [X] T004 Extend `__tests__/agent-governance-single-source.test.js` to assert the new standards and retain the existing 200-line limit.
- [X] T005 Update `.specify/feature.json`, `memory-bank/activeContext.md` and `memory-bank/progress.md` with the current task state and durable decision.

## Phase 3: Review and verification

- [X] T006 Review the complete changed-file scope against the dedicated AGENTS.md protection rules and exact-path/governance approval requirements.
- [X] T007 Review the prepared documentation and regression assertions for clarity, consistency, duplication and preservation of existing architecture.
- [ ] T008 Run the focused governance Vitest test and applicable local verification in a supported Node.js 26.x / pnpm 10.30.3 environment; report the actual result from the authorized PR workflows if local execution remains unavailable.

## Completion Summary

- **Scope**: One shared governance subsection, one existing regression assertion, the feature pointer, three Spec Kit artifacts and two Memory Bank task records.
- **Application changes**: None. No dependency, lockfile, artwork, image, animation, visual baseline, workflow or production configuration is changed.
- **Outstanding verification**: T008 remains open. The startup preflight found Node.js 22.16.0 and no pnpm CLI; the repository requires Node.js 26.x and pnpm 10.30.3. No local Vitest, full gate or production build pass is claimed.
- **Owner gates**: The dedicated governance PR still requires the current `/approve-governance <digest>` owner comment and the independent `protected-file-authorization` environment approval.
