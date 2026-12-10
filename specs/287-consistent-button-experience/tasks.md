# Tasks: Consistent Button Experience

**Input**: Design documents from `specs/287-consistent-button-experience/`

**Prerequisites**: `plan.md`, `spec.md`

**Organization**: Tasks are grouped by user story so each story can be checked on its own.

## Phase 1: Setup

- [x] T001 Create `specs/287-consistent-button-experience/spec.md`, `plan.md` and `tasks.md` with the complete task scope.
- [x] T002 Verify the Mixkit “Light switch sound” source page and the Mixkit Sound Effects Free License in `/tmp`, then record the decision in `public/sounds/button-click-audio-source.md`.

---

## Phase 2: Foundational (blocking prerequisites)

- [x] T003 Replace `public/sounds/button-click.wav` with the trimmed, normalized single-press derivative of the verified Mixkit recording.
- [x] T004 Update `app/lib/audio.js` with `preloadButtonClick()` and a single-instance, gesture-safe, 45 ms deduplicated `playButtonClick()`.
- [x] T005 Add the site-wide first-interaction preload and capture-phase press listener to `components/ResourceReadiness.jsx`.
- [x] T006 Add the shared 2 px / 60 ms press rule, pointer cursor and reduced-motion alternative to `app/globals.css`.

**Checkpoint**: One recording and one press path exist for every button.

---

## Phase 3: User Story 1 - Consistent press feedback (Priority: P1)

**Goal**: Every button family presses in by about 2 px with reduced shadow in about 60 ms.

**Independent Test**: Measure gold, secondary and plain button families at 360, 768 and 1440 px with mouse, touch and keyboard, then repeat with reduced motion.

- [x] T007 [US1] Update `themes/default/map.css` press rules for story links, secondary actions, province markers, province cards and activity cards to 2 px and 60 ms without losing centring transforms.
- [x] T008 [US1] Add the reduced-motion static press state and remove movement for all shared families.
- [x] T009 [US1] Add `cursor: pointer` to clickable gold buttons and `not-allowed` to disabled gold buttons.

**Checkpoint**: Press feedback is consistent across the mapped button families.

---

## Phase 4: User Story 3 - Compact Crystal Ball controls (Priority: P1)

**Goal**: Share is compact at the top left, Return Home is compact at the top right, and the two shortcuts are gone.

**Independent Test**: Open `/crystal-ball` at 360, 768 and 1440 px; compare both controls with `.lucky-home-btn`; activate Share and Home.

- [x] T010 [US3] Add the compact Share and Return Home controls, share handler and status message to `app/components/CrystalBall/CrystalBall.tsx`.
- [x] T011 [US3] Add the top-action layout and remove the unused bottom navigation styles in `app/components/CrystalBall/CrystalBall.module.css`.
- [x] T012 [US3] Update the Crystal Ball seek button press to 2 px and 60 ms with reduced-motion handling.

**Checkpoint**: The Crystal Ball has exactly the two required top actions.

---

## Phase 5: User Story 4 - Correct broken navigation (Priority: P2)

**Goal**: The X link is gone and every generated map story URL uses `/map`.

**Independent Test**: Inspect the footer, open and share a story, and request a legacy map URL with a query.

- [x] T013 [US4] Remove the broken X (Twitter) anchor from `app/layout.js`.
- [x] T014 [US4] Change `storyUrl`, `openStory` and `returnToMap` in `app/lucky-map-of-canada/lucky-map-of-canada.js` to generate `/map`; keep the permanent legacy redirects.

**Checkpoint**: Footer and map navigation contain no verified broken destination.

---

## Phase 6: User Story 5 - Accessible dialogs and filters (Priority: P1)

**Goal**: Focus stays in each open dialog, returns to its opener, and the filter and close-target defects are fixed.

**Independent Test**: Tab through each dialog, close it, inspect the accessibility tree and the close target, and tab during the Lucky Meter introduction.

- [x] T015 [US5] Create `app/lib/focus-trap.js` with the shared containment, inert, initial-focus and restore contract.
- [x] T016 [US5] Apply the focus trap to `app/checkout-modal.jsx` and keep Escape and pageshow behaviour.
- [x] T017 [US5] Apply the focus trap and `aria-pressed` filters to `app/lucky-map-of-canada/lucky-map-of-canada.js`.
- [x] T018 [US5] Add dialog semantics, accessible name, initial focus, focus trap and restoration to `app/collection-binder.js`.
- [x] T019 [US5] Give the checkout close control a 44 × 44 px hit area in `app/globals.css` without enlarging the glyph.
- [x] T020 [US5] Add and restore `inert` on the footer and closing note in `app/lib/lucky-meter/experience-scroll.js`.

**Checkpoint**: All five accessibility requirements are implemented and ready to test.

---

## Phase 7: Polish and verification

- [x] T021 [P] Add `__tests__/button-experience.test.js` and `__tests__/focus-trap.test.js`; update `__tests__/lucky-meter-scroll-lock.test.js`.
- [x] T022 [P] Add `tests/visual/button-experience.spec.ts` for 360, 768 and 1440 px press, keyboard, dialog, Crystal Ball, URL and audio checks.
- [x] T023 Run the focused Vitest suites and `tsc --noEmit`.
- [x] T024 Run the production build and measure `.next` + `public`: **419.68 MiB (440,066,048 bytes)**, below the 495 MiB cap.
- [x] T025 Run the Playwright spec against the production build: **24 passed, 6 intentional desktop-only skips**. Press/keyboard checks at 360/768/1440, reduced motion, Crystal Ball pair, Share/Home, footer X, legacy query redirects, checkout/binder/map focus, filters, Lucky Meter inert and audio all passed. Touch `:active`, audible review and physical devices were unavailable and are recorded as limitations.
- [x] T026 Update the Memory Bank with durable facts and the task result (`activeContext.md`, `progress.md`, `techContext.md`).
- [x] T027 Run `./freebuff-verify.sh --pre-submit`, review the full diff and prepare one regular, non-draft PR for owner review.

---

## Dependencies & Execution Order

- Phase 2 blocks every story.
- US1 and US3 are independent after Phase 2.
- US4 is independent after Phase 2.
- US5 depends on T015 for T016–T018.
- Verification follows all implementation tasks.

## Implementation Strategy

1. Complete the audio asset and shared press path.
2. Complete the Crystal Ball controls and navigation corrections.
3. Complete the focus-trap and accessibility fixes.
4. Verify at the three requested widths, then submit.
