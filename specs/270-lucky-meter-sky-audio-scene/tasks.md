---
description: "Task list for the sound-lit sky scene"
---

# Tasks: The Sky Answers

**Feature**: `specs/270-lucky-meter-sky-audio-scene`

**Prerequisites**: spec.md, plan.md

**Tests**: Included, because the CSS hooks, one-loop lifecycle and resting fallback are observable
contracts.

**Organization**: Tasks are grouped by user story so each is independently testable.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story the task serves

## Phase 1: Setup

- [x] T001 Verify PR #2125 was `CLEAN` at `8fa1a63a`; it is now squash-merged as `5e900452`, and
      `freebuff/de975cee3a5a1fa1a3a9d487-spec-270` is rebased onto that `main`.
- [x] T002 Read the existing Howler set, shared audio reactivity, finale component and sky-writing CSS
      before editing; confirm no second audio or CSS scene system is needed.
- [x] T003 Confirm the owner-approved CSS-variable hooks and the protected-file authorization
      requirements for `app/globals.css`.

---

## Phase 2: Foundational

**Purpose**: Establish the CSS-hook map and the one-loop scene lifecycle.

- [x] T004 [P] Create `app/lib/lucky-meter/sky-audio-scene.js` with the four hook names and the
      clamped writer/clearer.
- [x] T005 Add the one-loop `createSkyAudioScene` over the existing `createAudioReactive`, with
      idempotent start/stop, frame cleanup, reactive disposal and no-throw fallbacks.

**Checkpoint**: The scene can write a deterministic envelope and clean up without a component.

---

## Phase 3: User Story 1 — The sky answers the Spark's sound (Priority: P1) 🎯 MVP

**Goal**: The existing `spark-write` audio lights the new stars and horizon while the line is written.

**Independent Test**: Mount the `writing` finale with a deterministic reactive envelope, advance the
frames, assert all four hooks, then stop and assert the loop and hooks are gone without a new sound.

- [x] T006 [US1] Attach a finale ref and run the scene only while `state === 'writing'`; dispose on
      `written` and unmount in `components/LuckyMeterSkyWriting.tsx`.
- [x] T007 [US1] Render the `__stars` and `__horizon` decorative layers, `aria-hidden` and before the
      existing text.
- [x] T008 [US1] Add the four `0` defaults, the two absolute layer rules and their opacity/transform
      hooks in `app/globals.css`.
- [x] T009 [P] [US1] Add the clamping, one-loop, cleanup and no-new-audio tests in
      `__tests__/lucky-meter-sky-audio-scene.test.js`.
- [x] T010 [P] [US1] Add the decorative-layer and CSS-hook assertions in
      `__tests__/lucky-meter-sky-writing.test.jsx`.

**Checkpoint**: The sound-lit scene is independently testable and the line remains unchanged.

---

## Phase 4: User Story 2 — The resting scene is always complete (Priority: P1)

**Goal**: Reduced motion, no audio, a throwing analyser and a hidden page keep the authored scene.

**Independent Test**: Exercise reduced motion, a null/throwing reactive factory, unavailable audio and
a hidden document; assert no loop, no analyser read and no throw.

- [x] T011 [US2] Guard the component scene with the existing reduced-motion state so no reactive
      object or frame loop starts.
- [x] T012 [US2] Add the reduced-motion and unavailable/throwing paths to the module and its focused
      tests.
- [x] T013 [US2] Add the new layers to the existing reduced-motion animation/transition block in
      `app/globals.css`.

**Checkpoint**: Every fallback shows the complete line and resting sky.

---

## Phase 5: User Story 3 — One scene to tune, with no layout change (Priority: P2)

**Goal**: The new layers are maintainable, decorative and absolute at every composition.

**Independent Test**: Read the sky-writing CSS, assert the hooks/defaults, absolute positioning,
pointer transparency and reduced-motion coverage; the existing composition assertions pass.

- [x] T014 [US3] Add the CSS maintainability/layout assertions for the hooks and layers.
- [x] T015 [US3] Confirm the existing 320 px, 390 px, landscape and desktop composition tests pass
      unchanged.

**Checkpoint**: The scene can be tuned in one CSS section and one module without moving the page.

---

## Phase 6: Verification

- [x] T016 Run the focused suites and `pnpm exec tsc --noEmit`.
- [x] T017 Run `pnpm run test`.
- [x] T018 Run `SPEC_KIT_BASE_REF=8fa1a63a ./freebuff-verify.sh --pre-submit`.
- [x] T019 Run `pnpm build` and measure the combined `.next` + `public` strictly below 495 MiB.
- [x] T020 Update the Memory Bank and `scripts/verify-speckit-task.sh`.
- [ ] T021 Prepare the PR against `main` (after the merged #2125) with the exact protected-file declaration and owner approval command.

---

## Dependencies & Execution Order

- **Setup**: no dependencies.
- **Foundational**: depends on Setup; blocks the scene.
- **User Story 1**: depends on the hook/lifecycle module.
- **User Story 2**: depends on the module and component lifecycle; independent of the exact layer
  values.
- **User Story 3**: depends on the CSS hooks and layers; independent of the audio path.
- **Verification**: depends on every story.
- **PR**: after verification, based on `main` after the merged PR #2125; the merged PR is not rewritten.

## Implementation Strategy

Deliver the existing-envelope CSS hooks and one-loop scene first (MVP), then the resting fallbacks,
then the CSS/layout maintainability and full verification. Spec 270 follows the merged PR #2125 and
does not rewrite it.
