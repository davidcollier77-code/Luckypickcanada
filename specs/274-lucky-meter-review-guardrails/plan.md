# Implementation Plan: Lucky Meter Review Guardrails

**Branch**: `heydeer/lucky-meter-checks` | **Date**: 2026-12-05 | **Spec**: `specs/274-lucky-meter-review-guardrails/spec.md`

**Input**: Feature specification from `specs/274-lucky-meter-review-guardrails/spec.md`

## Summary

Correct the tier-contract check's opening explanation and gate matrix so it reflects the live implementation: full shader detail on high and balanced, reduced shader sources only on constrained, physical transmission/clear-coat only on high, and sound reactivity only on high with reduced motion off. Retain the Workbench parity check after reviewing its claims and file patterns. Add only the three mandatory Spec Kit artifacts; do not change application source or infrastructure.

## Technical Context

**Language/Version**: Markdown; no application language/runtime change.

**Primary Dependencies**: None. No package or tool dependency is added.

**Storage**: Git-tracked repository documentation.

**Testing**: Source-to-guidance review against `app/lib/graphics/materials.js` and `app/lib/lucky-meter/meter-scene.js`; current-head Spec Kit Gate, Application Verification, PR Scope Verification and consolidated PR Verification Report.

**Target Platform**: GitHub pull-request review guidance.

**Project Type**: Repository documentation and reviewer configuration.

**Performance Goals**: No runtime or performance change.

**Constraints**: Preserve existing application behaviour, visuals, artwork, animation, audio, build configuration, dependencies and QA workflows. Keep the build and browser checks under the existing trusted applicability classifiers. Do not weaken a checker or claim unrun verification.

**Scale/Scope**: Two reviewer-check Markdown files and three Spec Kit artifacts in one existing PR.

## Constitution Check

| Gate | Result |
| --- | --- |
| Authoritative instructions | Pass — follow current `AGENTS.md` 🟢 Shared and 🟣 ChatGPT-only instructions. |
| Spec Kit sequence | Pass — specify, plan, tasks and implement are recorded in this feature. |
| Source of truth | Pass — tier statements follow the live material library and meter scene. |
| Preservation | Pass — no visitor-facing code, artwork, rendering, audio, animation or behaviour changes. |
| Protected files | Pass — none of the five paths is a protected file. |
| Resource conservation | Pass — no dependencies, paid services, generated captures or unrelated files. |
| QA integrity | Pass — keep the fail-closed Spec Kit gate and all six PR checker categories intact. |
| Build limit | No build input changes; the trusted current-head classifier decides whether build validation applies. |

## Design and Changes

### Tier contract

The check names each boundary independently. It records that `shaderDetail` is full for high and balanced, reduced only for constrained, and lists only the effects removed from the constrained fill, chamber-glass and vessel-crystal fragment sources. It separates physical transmission/clear-coat from shader detail and sound reactivity, including the reduced-motion condition. It explicitly prevents a general sheen label from incorrectly including the separately implemented vessel liquid-surface sheen.

The existing uniform-map rule remains: a uniform absent from a selected program must not be created or written on that tier. The example remains the constrained fill program's `uBubbles` guard.

### Workbench parity

Retain `.agents/checks/workbench-shares-production-values.md` after review. Its scope remains the Lucky Meter and Workbench modules. It requires shared production exports for duplicated tunables, the correct component finish family on production surfaces, and dependency direction from Workbench to production only.

### Repository structure

Only these files are changed:

```text
.agents/checks/
├── lucky-meter-tier-contract.md
└── workbench-shares-production-values.md

specs/274-lucky-meter-review-guardrails/
├── spec.md
├── plan.md
└── tasks.md
```

## Verification Plan

- Inspect the complete five-file PR diff and ensure the only reviewer-check content change is the tier-contract correction.
- Confirm the exact repository paths and source names used by both checks.
- Let the current-head Spec Kit Gate validate all three required task artifacts.
- Let the current-head Application Verification and PR Verification Report provide executable QA evidence.
- Let the trusted build and visual classifiers determine whether OpenNext build validation and Playwright are applicable; do not force them for Markdown-only changes.
- Report local checks that are blocked by the ChatGPT execution boundary accurately; do not substitute a claim of local success.

## Complexity Tracking

No constitution violations or added implementation complexity. No new runtime, renderer, workflow, dependency or test framework is introduced.
