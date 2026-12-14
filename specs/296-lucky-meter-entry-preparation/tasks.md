---

description: "Task list for the prepared Lucky Meter entry"
---

# Tasks: Prepared Lucky Meter entry

**Input**: Design documents from `/specs/296-lucky-meter-entry-preparation/`

**Prerequisites**: `plan.md` (required), `spec.md` (required)

**Status**: Implemented. The measured baseline was recorded before any production file changed. The owner then extended the scope to the complete reading; Phase 9 records that extension. Open items are listed at the end and are verification work, not missing implementation.

**Organization**: Tasks are grouped by user story. US1 = the seamless press entry, US2 = complete preparation, US3 = honest progress, US4 = failure handling, US5 = every visitor. They ship as one change; the phases exist for traceability.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US5 as defined in `spec.md`

## Phase 1: Setup

- [x] T001 Record the cold-entry, repeat-entry and direct-visit baseline with a temporary probe in `/tmp` against a production build at 390 × 844, 360 × 780 DPR 3 and 1440 × 900; keep the raw JSON in `/tmp` and record only the summary in the evidence
- [x] T002 Confirm the applicable Spec Kit artifacts, the visual impact map's fail-closed behaviour for the new `app/lib/lucky-meter/entry-*.js` paths, and the production build limit before editing

---

## Phase 2: Foundational

**Purpose**: The shared readiness and chunk capabilities the stories depend on.

- [x] T003 [US3] Add `subscribeToExperienceReadiness(id, listener)` to `app/lib/resource-readiness.js`, fired on snapshot publication and on that experience's resource state change, using the existing records and the `subscribeToAdaptivePlan` precedent
- [x] T004 [US2] Add literal `cosmic` and `skyWriting` loaders to `app/lib/graphics/engine-chunks.js`
- [x] T005 [US2] Add `chunks: ['three', 'cosmic', 'skyWriting']` to the `lucky-meter` descriptor in `app/lib/graphics/experiences.js`
- [x] T006 [US2] Add the entry-preparation sound scope to `app/lib/lucky-meter/audio.js`: full set on a capable connection, opening six plus the finale cue on a constrained tier, Save-Data or a slow connection; keep every source, volume, rate, layer, delay, fade, sequence and playback owner unchanged
- [x] T007 [US2] Point the derived `lucky-meter-audio` resource at the new entry-preparation function and declare its real widest-scope bytes in `app/lib/graphics/experiences.js`
- [x] T008 [US2] Bump the `lucky-meter` manifest version in `app/lib/resource-readiness-manifest.js` so stale prepared state is dropped, and keep the existing resource order with audio last

**Checkpoint**: The hub can be observed while it prepares, and every gated resource is registered.

---

## Phase 3: User Story 1 - One seamless press entry (Priority: P1) 🎯 MVP

**Goal**: The press opens one full-screen transition that covers the navigation and ends on the complete reveal.

**Independent Test**: A cold press at 390 × 844 shows one transition with the exact wording, and the first visible Lucky Meter frame is the complete resting composition. A direct visit shows no transition.

- [x] T009 [US1] Add `app/lib/lucky-meter/entry-transition.js` with `beginLuckyMeterEntry`, `reportLuckyMeterEntryRoute`, `endLuckyMeterEntry`, `subscribeLuckyMeterEntry`, `getLuckyMeterEntryState` and the `wasActive` and pathname guards; it starts the critical hub run and owns no fetch, adapter, queue or cache
- [x] T010 [US1] Add `app/lib/lucky-meter/entry-readiness.js` as a pure classifier of the hub snapshot, the gated id list and the destination signals
- [x] T011 [P] [US1] Add `components/LuckyMeterEntryTransition.jsx` and its CSS module: Milky Way veil, gold light, one maple leaf from `mapleClipPath()`, the exact wording, the ring, the bounded wait and full cleanup
- [x] T012 [US1] Mount the transition once in `app/layout.js` next to `ResourceReadiness`, outside the route subtree
- [x] T013 [US1] Start the entry from the existing `beginLuckMeterArrival` press path in `app/homepage/HomePage.js` without adding work before the `flushSync` acknowledgement, and keep the existing audio-context unlock
- [x] T014 [US1] Start the same entry from the delegated homepage press handler in `components/ResourceReadiness.jsx` for `/lucky-meter` links while the path is `/`, so the hero link and the gold control behave the same
- [x] T015 [US1] Report the destination's reveal once, for the full route only, from the existing reveal effect in `components/DailyResonance.tsx`; leave `data-arrival-pending`, the stage bound and the leaf bound unchanged
- [x] T016 [US1] Exit the transition only after the route reports its reveal, over the authored exit, and skip it entirely when readiness is already complete before its first paint

**Checkpoint**: The press entry is covered end to end, and the direct visit is unchanged.

---

## Phase 4: User Story 2 - The complete experience is prepared (Priority: P1)

**Goal**: Every gated resource, including the celebration and finale chunks, is prepared before entry ends, within the tier's memory budget.

**Independent Test**: A cold press requests every gated resource from the press, settles them before the reveal, and never repeats a settled request.

- [x] T017 [US2] Confirm the two new chunk resources appear in the derived `lucky-meter` registration and are still `background: false`, so homepage idle work does not request them
- [x] T018 [US2] Verify the celebration and finale chunks resolve to the same modules the existing `next/dynamic` imports use, so no module is bundled twice
- [x] T019 [US2] Verify the artwork is still fetched and decoded once, the sky is still prepared at the selected derivative, and the scene's existing image path is unchanged
- [ ] T020 [US2] Record which resources are settled at the reveal, by id, as the "ready at reveal" evidence

**Checkpoint**: The reveal never exposes a missing gated resource.

---

## Phase 5: User Story 3 - Progress reflects real preparation (Priority: P2)

**Goal**: The ring shows the settled share of real resources, or an indeterminate indicator when readiness cannot be measured.

**Independent Test**: Holding one request stops the arc at the real share; releasing it advances the arc; with no snapshot the ring is indeterminate.

- [x] T021 [US3] Drive the ring from the classifier's `settled / total`, with `ready`, `skipped` and `failed` settled and every other state pending; show no numeric percentage
- [x] T022 [US3] Switch to the indeterminate indicator when the snapshot is missing, the experience is unregistered or the total is zero
- [x] T023 [US3] Add the non-visual `data-entry-*` diagnostics: state, trigger, settled, total, determinate, prepared milliseconds and exit reason
- [x] T024 [US3] Stop every subscription, timer and listener on exit, unmount and route change

---

## Phase 6: User Story 4 - Failure never traps the visitor (Priority: P2)

**Goal**: A failed, blocked or missing resource ends the entry and leaves the existing fallbacks in charge.

**Independent Test**: Blocking the artwork still reaches the complete CSS meter; blocking every request still leaves the route usable.

- [x] T025 [US4] Count hub failures as settled and never wait on a reported failure or on a policy skip
- [x] T026 [US4] Add the outer bounded wait (12 s normal, 20 s slow or Save-Data) with cleanup, and let the page's existing 5 s stage and 1.2 s leaf bounds own the reveal after it
- [x] T027 [US4] End the entry on a pathname change, a cancelled navigation, a modified link and an offline start
- [x] T028 [US4] Confirm the transition adds no error copy and that the existing optional-audio, no-WebGL and CSS-fallback behaviour is unchanged

---

## Phase 7: User Story 5 - The transition works for every visitor (Priority: P3)

**Goal**: Responsive, reduced-motion and accessible at every size.

**Independent Test**: The wording and ring fit at 360 × 780, 390 × 844, 412 × 915, 820 × 1180, 1180 × 820 and 1440 × 900; reduced motion shows a static transition.

- [ ] T029 [P] [US5] Finish the responsive CSS at those six sizes with dynamic viewport units, safe-area insets and no overflow or clipping
- [ ] T030 [P] [US5] Add one `prefers-reduced-motion: reduce` block that removes every rotation, pulse, fade and transform while the arc still advances
- [x] T031 [US5] Add the polite status region, keep focus where it is, add no focusable element and no focus trap, and keep the surface pointer-capturing but non-interactive
- [x] T032 [US5] Confirm the wording is exactly “Preparing your Lucky Meter…” with the ellipsis character

---

## Phase 8: Polish and verification

- [x] T033 [P] Extend `__tests__/lucky-meter-entry-readiness.test.js` for every resource state, the determinate rule and the failure and skip cases
- [x] T034 [P] Extend `__tests__/lucky-meter-entry-transition.test.jsx` for the wording, the guards, no minimum duration, the bounded exit, cleanup and reduced motion
- [x] T035 [P] Extend `__tests__/resource-readiness-manifest.test.js` for the two derived chunks, the audio weight and the version
- [x] T036 [P] Extend `__tests__/lucky-meter-audio-delivery.test.js` for the entry scope and confirm the cue map, volumes and playback owner are unchanged
- [ ] T037 Extend `tests/visual/lucky-meter-arrival-entry.spec.ts` for press entry, no partial reveal, overlay exit, unchanged direct visit, reduced motion, blocked-resource exit and repeat entry, at desktop, mobile-390 and mobile-412
- [x] T038 Run `pnpm exec tsc --noEmit`, `pnpm test`, the focused arrival spec and `pnpm run build`; record the production build size against the 495 MiB limit
- [ ] T039 Measure the first-load JS and CSS delta for `/` and `/lucky-meter`; if the overlay adds more than 4 KiB gzip JS or 3 KiB gzip CSS to the shared layout, move it to an intent-preloaded dynamic chunk and re-measure
- [x] T040 Re-run the cold, repeat and direct probes and record every value against T001, including long tasks, blocking time, heap and the ready-at-reveal list
- [x] T041 Update `memory-bank/activeContext.md`, `techContext.md` and `progress.md` with the durable decisions and the measured results
- [ ] T042 Run `./freebuff-verify.sh --pre-submit`, review the full diff, and open the PR per `PR_SUBMISSION.md` after owner approval

---

## Phase 9: Complete-experience extension (owner follow-up)

**Goal**: pressing Start must not trigger avoidable first-use loading, decoding, compilation or initialization for the reveal, celebration or finale.

- [x] T043 [US2] Let a critical hub run prepare its scoped audio even when the plan defers speculative audio; keep background and hover deferral
- [x] T044 [US2] Include both finale layers (`finaleBoom` and `fireworkBurst`) in the constrained entry scope
- [x] T045 [US2] Add the `CosmicEventStage` wrapper chunk to the descriptor; it is a separate 1.9 KB chunk from the shared engine
- [x] T046 [US2] Measure whether a temporary 1x1 surface removes the celebration's compile; it does not (same three programs at Start), so the warm-up and its resource were removed
- [x] T047 [US2] Add a bounded Spark-face warm-up that resolves the real generated family from `--font-playfair`
- [x] T048 [US2] Let a chunk module export `prepareForExperience()` and make the module adapter await it, so readiness includes the extra work
- [x] T049 [US2] Register the wrapper and font warm-up in the descriptor; bump the manifest to version 7
- [x] T050 [P] Add unit coverage for the adapter hook, the font warm-up and the constrained audio scope
- [x] T051 [P] Add `tests/visual/lucky-meter-complete-entry.spec.ts`: full flow, tablet viewport, constrained profile and reduced motion
- [x] T052 Measure every request that starts after Start on the unchanged build and after the extension
- [x] T053 Update `spec.md`, `plan.md` and the Memory Bank with the complete-experience scope and the measured result
- [x] T054 Run `pnpm exec tsc --noEmit`, the focused tests, the complete-flow browser spec and `pnpm run build`; commit to PR #2167
- [x] T055 [US2] Report the labels the settled entry skipped, and make the complete-flow test require the Spark face not to be skipped instead of counting a skip as a real warm-up
- [x] T056 [US2] Investigate sharing the meter's WebGL context so the celebration's programs compile once; four production-build runs measured 10.6–27.9 ms of celebration setup, of which a far-only share removes 4.9–11.8 ms, and the option is recorded as not implemented
- [x] T057 [US2] Re-measure the context-to-first-draw interval with timestamped instrumentation and a CDP trace at documented conditions; remove the unsupported animation-timing explanation, record the 403–800 ms main-thread `Commit` blocks behind the long far draw, the authored first near particle behind the near draw, and the unverified visible-presentation item
- [x] T058 [US2] Qualify the warm-up measurement's Chromium 156 record against the 159.0.8154.6 first-draw probe; compare only the identical program counts, not the old millisecond values, and state the desktop-versus-`mobile-390` environment difference
- [x] T059 [US2] Correct the stale SwiftShader browser notes in `playwright.swiftshader.config.ts` and `.agents/skills/playwright-cli/references/lucky-pick-canada.md` to name the current 159.0.8154.6 pin, keep the historical 156.0.8078.4 measurement separate, re-check the documented launch arguments on Chrome for Testing 159.0.8154.6, and record that no original warm-up log was found so the warm-up browser version stays unconfirmed
- [x] T061 [US2] Resolve the valid review findings: report the route reveal for a restored result, guard and cancel modified or secondary presses, end the entry on a Back navigation, scope the critical audio exemption to the entry trigger, report an empty Spark font load as skipped, restore the exit fade, use the adaptive plan for the slow entry bound, and tighten the constrained and arrival test assertions

## Dependencies and execution order

- T003 blocks T009, T010 and T021–T024.
- T004 and T005 block T017–T020.
- T006 and T007 block T018 and T036.
- T008 blocks T037's clean cold-entry run.
- T009, T010 and T011 block T012–T016.
- T015 blocks T016 and T037.
- T001 and T002 precede every production edit.
- Verification tasks T033–T042 run after all production edits.

## Implementation strategy

Implement in the order above as one reviewable change, after the owner approves `spec.md` and `plan.md`. The first increment is US1 with US2's chunk additions: the transition plus complete preparation is the coherent, demonstrable entry experience. US3 and US4 follow in the same change because the transition must not ship without honest progress and a bounded exit. No phase is deployed or verified in isolation.
