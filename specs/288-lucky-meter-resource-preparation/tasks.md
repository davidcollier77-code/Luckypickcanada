---

description: "Task list for Lucky Meter resource preparation"
---

# Tasks: Lucky Meter resource preparation

**Input**: Design documents from `/specs/288-lucky-meter-resource-preparation/`

**Prerequisites**: plan.md (required), spec.md (required for user stories)

**Organization**: Tasks are grouped by the four approved improvements. They ship as one change; the phases exist for traceability, not for separate delivery.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 = one preparation period, US2 = responsive sky, US3 = artwork reuse, US4 = truthful readiness

## Phase 1: Setup

- [X] T001 Record the baseline request timeline and arrival readiness with a 360 x 780 DPR-3 context against the production build (`probe.mjs`, temporary and removed before hand-off)
- [X] T002 Confirm the current Spec Kit artifacts, QA checkers, impact map and production build limit that apply to this task

---

## Phase 2: Foundational

**Purpose**: Shared hub capabilities the stories depend on.

- [X] T003 [US2] Add responsive image descriptor support, candidate selection and derivative-aware reuse in `app/lib/resource-readiness.js`
- [X] T004 [US3] Add `prepareResource`, `getPreparedResourceResult` and `whenPreparedResource` to `app/lib/resource-readiness.js`
- [X] T005 [US4] Add `invalidatePreparedResource` to `app/lib/resource-readiness.js`
- [X] T006 [US3] Make the texture adapter return an upload-ready, correctly oriented bitmap in `app/lib/graphics/adapters.js`

**Checkpoint**: The hub can prepare one resource, report the prepared payload, and forget it on release.

---

## Phase 3: User Story 1 - One preparation period (Priority: P1)

**Goal**: Audio leaves the document-load window and is prepared through the hub from the press or after the route settles.

**Independent Test**: A direct `/lucky-meter` visit makes no audio request in the document-load window; a homepage press starts every heavy Lucky Meter request before the destination commits.

- [X] T007 [US1] Make every Lucky Meter `Howl` fetch-free at construction and load cues explicitly with real readiness in `app/lib/lucky-meter/audio.js`
- [X] T008 [US1] Remove the mount-time eager audio call from `components/DailyResonance.tsx` and keep the non-blocking Start activation
- [X] T009 [US1] Keep the press-driven intent preparation and the route-settled preparation as the only entry points in `components/ResourceReadiness.jsx` and `__tests__/lucky-meter-audio-delivery.test.js`

---

## Phase 4: User Story 2 - Responsive sky (Priority: P2)

**Goal**: The hub prepares the derivative the browser displays on the device, including DPR-3 phones.

**Independent Test**: On a 360 x 780 DPR-3 context the prepared sky and the page's `currentSrc` are the 1400 w file.

- [X] T010 [US2] Register the night-sky candidate set and `sizes` in `app/lib/resource-readiness-manifest.js`, remove the 640 w background warm-up and bump `lucky-meter` to version 4
- [X] T011 [US2] Extend `__tests__/resource-readiness-image-identity.test.js` and `__tests__/resource-readiness-manifest.test.js` for selection, narrower-derivative rejection and candidate assets
- [X] T012 [US2] Add the DPR-3 selection and single-artwork checks to `tests/visual/lucky-meter-arrival-entry.spec.ts`

---

## Phase 5: User Story 3 - Artwork reuse (Priority: P3)

**Goal**: One fetch and one decode of the reference artwork per visit, with identical reflections.

**Independent Test**: The scene creates its texture from the prepared bitmap and makes no second artwork request.

- [X] T013 [US3] Request and lease the prepared artwork in `components/LuckyMeterStage.jsx`
- [X] T014 [US3] Consume the prepared bitmap in `app/lib/lucky-meter/meter-scene.js` and keep `TextureLoader` as the fallback
- [X] T015 [US3] Cover the single-resource API, the lease, the invalidation and the texture adapter contract in `__tests__/resource-readiness-single-resource.test.js`, with the scene's single-request behaviour checked in the arrival spec

---

## Phase 6: User Story 4 - Truthful readiness (Priority: P2)

**Goal**: A ready audio resource means every requested cue is loaded; a released set is no longer ready.

**Independent Test**: The audio prepare promise settles only after all requested cues report loaded, and releasing the set invalidates the hub record.

- [X] T016 [US4] Invalidate the prepared audio record from `releaseLuckyMeterAudio` and expose per-cue readiness in `app/lib/lucky-meter/audio.js`
- [X] T017 [US4] Surface non-visual audio readiness on the route in `components/DailyResonance.tsx`
- [X] T018 [US4] Cover awaited readiness, failure, timeout and release invalidation in `__tests__/lucky-meter-audio-delivery.test.js`

---

## Phase 7: Polish and verification

- [X] T019 [P] Update the Memory Bank (`memory-bank/activeContext.md`, `techContext.md`, `progress.md`) with the durable decisions and measurements
- [X] T020 Run `pnpm exec tsc --noEmit`, the full Vitest suite and the production build; measure and record the build size below 495 MiB (1,859 tests passed; 457.70 MiB)
- [X] T021 Run the focused Playwright arrival spec against the production build and record the result (8/8 passed)
- [X] T022 Re-run the measurement probe and compare every baseline value
- [ ] T023 Run `./freebuff-verify.sh --pre-submit`, check the full diff and open the PR per `PR_SUBMISSION.md`

---

## Dependencies and Execution Order

- T003–T006 block the story work that uses them (US2, US3, US4 paths).
- T007 blocks T008 and the honesty assertions in T016–T018.
- T010 depends on T003.
- T013 depends on T004 and T006; T014 depends on T013.
- Verification tasks run after all implementation tasks.

## Implementation Strategy

Implement in the order above as one change. No phase is delivered or verified in isolation; the Playwright and probe checks confirm all four improvements together, which is the owner's explicit requirement.
