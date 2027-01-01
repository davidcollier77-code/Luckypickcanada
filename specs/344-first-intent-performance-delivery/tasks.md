---
description: "Task list for first-intent performance delivery without fidelity loss"
---

# Tasks: First-intent performance delivery without fidelity loss

**Input**: Design documents from /specs/344-first-intent-performance-delivery/

**Prerequisites**: spec.md and plan.md.

**Organization**: Tasks are grouped by user story; tests and verification are explicit because the requested outcome includes regression checks.

## Phase 1: Specify and prepare

- [x] T001 Read current shared/ChatGPT governance, startup README/script and run the prescribed startup preflight; inspect the live repository state and feature pointer.
- [x] T002 Read the current Spec Kit constitution/templates, manifest and task-relevant QA / PR workflow requirements.
- [x] T003 Create the Spec 344 spec, plan and tasks artifacts and move the active feature pointer to this feature.

## Phase 2: User Story 1 - Intent-only audio delivery (Priority: P1)

**Goal**: Defer the existing Lucky Meter and Reveal sound sets until the visitor's first pointer/keyboard/committed intent without changing a cue or its playback behavior.

**Independent Test**: Initial direct route load leaves the relevant sound resources unfetched; first intent prepares the same resources and existing readiness gates still protect playback.

### Regression coverage

- [x] T004 [US1] Update __tests__/reveal-audio-delivery.test.js to assert first-intent-only standard and legacy audio initialization, existing cue URL set, single fetched bytes passed to Howler, original volumes, cleanup, and Web Audio fallback.
- [x] T005 [US1] Update __tests__/resource-readiness-manifest.test.js to assert Lucky Meter and Reveal intent-only descriptors and add a hub-level test proving a route skip can be retried on a committed entry trigger.

### Implementation

- [x] T006 [US1] Extend app/lib/resource-readiness.js with a non-terminal prepareOnIntent audio skip for non-committed preparation; pass the descriptor flag through app/lib/graphics/experiences.js.
- [x] T007 [US1] Mark Lucky Meter opening audio and all three shared Reveal cue resources as non-entry-critical and intent-only; bump the changed experience versions in app/lib/resource-readiness-manifest.js.
- [x] T008 [US1] Add pointer-enter, pointer-down and focus intent handlers to the existing Lucky Meter Start control using the current creative-experience hook; extend components/ResonanceButton.tsx with optional event callbacks.
- [x] T009 [US1] Refactor app/lucky-card-reveal.js so standard and legacy sound setup starts only at first CTA intent, shares one preparation promise with click, keeps existing cue URLs/volumes and waits before audio use.

## Phase 3: User Story 2 - Stable Reveal card layout (Priority: P1)

**Goal**: Reserve the existing card wrapper footprint before the card face mounts.

**Independent Test**: The source guard verifies exact minimum heights at base/medium, while the browser suite checks the same card geometry and no mount-time shift.

- [x] T010 [US2] Reserve 437 px base / 485 px medium in the existing Reveal card stage wrapper without modifying the card itself.
- [x] T011 [US2] Add the reserved wrapper-height assertion to __tests__/lucky-card-reveal-presentation.test.js.

## Phase 4: User Story 3 - Static map shell and dialog-only sky (Priority: P1)

**Goal**: Render the existing map intro while story data is pending and stop downloading the dialog-only sky on route arrival.

**Independent Test**: The static fallback includes the same heading and intro; the route resource list excludes the sky and the conditional dialog still uses the original URLs.

- [x] T012 [US3] Replace the /map full-screen loading spinner fallback with the themed static navigation/header/intro shell in app/map/page.js.
- [x] T013 [US3] Remove MAP_SKY from the map route resource list and increment the map experience version in app/lib/resource-readiness-manifest.js; preserve the existing conditional modal AVIF/WebP background.
- [x] T014 [US3] Extend __tests__/lucky-map-image-loading.test.js for the static shell content and dialog-only sky registration boundary.

## Phase 5: Cross-cutting verification and PR handoff

- [ ] T015 Run configured Prettier on changed supported files and check formatting.
- [ ] T016 Run focused and adjacent Vitest suites under Node.js 26.x; resolve any failures.
- [ ] T017 Run pnpm exec tsc --noEmit under Node.js 26.x.
- [ ] T018 Run existing desktop, mobile, short-landscape and tablet Playwright checks through the governed CI workflow; verify visual fidelity, initial audio request timing, card CLS and map LCP.
- [ ] T019 Run production build and measure combined output strictly below 495 MiB.
- [ ] T020 Review the full diff, current-head CI evidence and all six applicable PR QA checker categories; open one regular non-draft PR and hand it off unmerged.

## Dependencies & Execution Order

- T001-T003 complete the required governance and Spec Kit preparation before implementation.
- T004-T009 implement and verify the audio boundary; the hub contract precedes both component integrations.
- T010-T011 implement and guard the Reveal layout reservation.
- T012-T014 implement and guard the map shell and deferred dialog background.
- T015-T019 must complete in the governed Node.js 26 environment before PR handoff. T020 depends on a complete truthful verification report.

## Notes

- No audio files, artwork, screenshot baselines, dependencies, renderer settings, animation clocks, cadence values, visual effects or playback mixes are changed.
- All source and regression edits are prepared for one batched commit; runtime verification remains outstanding until the Node.js 26 CI jobs execute.
