# Implementation Plan: Lucky Card Reveal electrical-plasma strike and molten-metal runoff

**Branch**: `freebuff/922a6a8739ab3b2d14baeef8` | **Date**: 2026-12-19 | **Spec**: `specs/323-lucky-card-reveal-vfx/spec.md`

**Input**: Feature specification from `specs/323-lucky-card-reveal-vfx/spec.md`

## Summary

Keep the existing Lucky Card Reveal architecture and timing, but make the pre-flip electrical sequence genuinely electric and give the post-flip stage real physical layering: blue-white branching plasma strikes with consequential contact flashes/sparks/secondary bursts, then a separate tier-colored molten metal that emerges from the card edges, runs down the sides, pools along the bottom and forms one or two heavy attached drips before cooling and fading inside the existing 4.2 s window. In parallel, harden the reveal lifecycle into one idempotent completion/reveal path with start-time deadlines, context-loss/exception fail-open handling, reduced-motion completion, Strict Mode remount safety and visibility reconciliation. Add real-flow Playwright coverage, a dedicated impact-map rule, shard registration and contract-accurate structural test updates.

## Technical Context

**Language/Version**: JavaScript/TypeScript on Next.js 16.5.1, React 19.3.1, Node 26.x required and locally verified on Node v26.15.1 (earlier implementation runs occurred on Node v24.22.1 and remain historical records)

**Primary Dependencies**: Existing React, `howler` (audio, unchanged), existing `motion`, resource-readiness and graphics-capability helpers. No new dependencies.

**Storage**: Existing browser localStorage keys only (`lucky-pick-canada-todays-lucky-moment`, `unlockedCards`); no schema change.

**Testing**: Vitest 5.1.2, Playwright 1.66.0 (desktop 1440×900, mobile-390 390×844, mobile-412 412×915), TypeScript `tsc --noEmit`, Prettier, `./freebuff-verify.sh --pre-submit`, production build size check.

**Target Platform**: Web app on mobile and desktop browsers supporting Canvas 2D; also constrained devices, reduced-motion users and failure/fallback paths.

**Project Type**: Single Next.js web application with app source, Vitest tests and Playwright visual QA.

**Performance Goals**: Keep the effect bounded to card-local geometry (no full-screen gradient fills), cap particle/branch/drip counts and scale optional detail with the existing graphics profile; preserve the existing ~9.2 s / 10.8 s / 12.4 s tier timelines and 60 fps-friendly Canvas 2D drawing.

**Constraints**: Canvas 2D only, no new renderer/runtime/timeline/preloader/dependency; preserve all flip/contact timing, audio files/cues/scheduling/timing, selection, weighting, anti-repeat, daily state, collection, artwork/wording/quotes, sharing and navigation; combined production output strictly below 495 MiB.

**Scale/Scope**: `app/lucky-card-reveal.js` plus one new Playwright spec, `tests/visual/impact-map.json`, `tests/visual/shard-plan.json`, focused structural/scheduling test updates, Spec Kit artifacts/evidence and Memory Bank updates.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Single Source of Truth**: Reuses the existing reveal component, tier palette, particle state, graphics capabilities and QA scheduling files; no parallel implementation or duplicated constants. Pass.
- **II. Verify Before Acting**: Live production recordings, frames, source inspection, dev Strict Mode reproduction and test/workflow inspection were performed before design. Pass.
- **III. The Implementation Sequence**: INSPECT → IDENTIFY → UNDERSTAND completed; this plan precedes implementation; implement → test → double-check → report → PR follows. Pass.
- **IV. Protect Core Systems**: Card data, selection/weighting, anti-repeat, daily/collection persistence, wording/quotes, artwork, sharing, navigation, audio assets/cues/scheduling/timing and flip choreography are out of scope and guarded by existing tests and diff review. Pass.
- **V. Resource Conservation & Control**: No new dependency or renderer; deltas are concentrated in the existing component and test/QA configuration; bounded drawing and profile-based detail scaling keep mobile cost controlled; production build size will be measured below 495 MiB. Pass.

### Post-Design Constitution Check

The design below adds no dependency or new subsystem. It extends the existing Canvas 2D draw routine and lifecycle refs inside `app/lucky-card-reveal.js`, uses the existing `getGraphicsProfile()` and context-loss/RAF helpers, and updates QA files in place. No protected presentation/audio/selection path changes are required. Pass.

## Project Structure

### Documentation (this feature)

```text
specs/323-lucky-card-reveal-vfx/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    └── measurements.md          # created during verification (ignored captures stay out of git)
```

### Source Code (repository root)

```text
app/
├── lucky-card-reveal.js          # VFX draw redesign + lifecycle/fallback fixes
└── lib/                          # existing graphics/motion/readiness helpers (unchanged, consumed only)

tests/visual/
├── lucky-card-reveal-vfx.spec.ts # new real-flow visual/fallback coverage
├── impact-map.json               # new reveal rule
└── shard-plan.json               # new spec weight

__tests__/
├── lucky-card-reveal-presentation.test.js # update import/contract assertions only
└── playwright-smart-scheduling.test.js    # count/weight/impact-rule assertions
```

No new source modules, components, routes, assets or dependencies.

## Phase 0: Research & Decisions

1. **Keep the two-pass Canvas 2D architecture.** The existing background canvas (`z-index: -10`, `screen` blend) and foreground canvas (`z-index: 30`) are already positioned correctly around the card (`z-index: 20`). Use `bg` for rear electrical arcs/glow, impact rings and soft tier-metal light spill/rim reflection behind the card; use `fg` for near electrical arcs/tendrils and the adhering molten ribbons, pools, drips, highlights and contact shadows. No DOM/CSS layout change is needed.
2. **Redesign in place rather than adding an engine.** `particlesRef.current` and the render loop already exist. Keep the existing seeded structure names (`rimFlows`, `pools`, `drips`) and make them meaningful: define deterministic per-draw geometry anchored to card metrics (normalized edge coordinates plus curvature/phase/width controls). Add separate arrays for pre-flip electric branch paths/impact nodes/sparks and post-flip electric arcs/sparks, keeping electrical blue-white (`14,165,233` / `46,166,255` / `226,249,255` family) and removing pink/tier-colored electrical use. Metal palettes stay Standard bronze (`224,148,64` hot `255,230,196` deep `106,50,18`), Premium silver/pewter (`200,204,208` hot `240,242,245` deep `70,74,80`), Flagship gold (`238,166,50` hot `255,244,194` deep `104,54,8`).
3. **Electric strike geometry.** Replace smooth ribbons/tier-colored final beams with jagged multi-point lightning paths that redraw/flicker each substep, with 2–3 branches per primary arc, wrap currents along the card perimeter, a concentrated white-hot contact core, and contact-driven directional sparks plus 2–3 secondary expanding arc/ring bursts. Use existing `TIER_HITS`, `HIT_DURATION`, `HIT_CONTACT_OFFSET`, `FINAL_FLIP_TIME`, `FINAL_FLIP_DURATION`, `FINAL_FLIP_END`, `POST_FLIP_DISSIPATION`; tier escalation changes arc count, branch count, glow radius, spark count and line weight only.
4. **Molten-material geometry and timing.** Use linear elapsed seconds from draw start / post-flip start rather than smoothed progress so post-flip choreography is deterministic: electrical aftermath strong 0–2.3 s; molten emerges at ~0.15 s; side flows travel down ~0.15–1.4 s; connected bottom pools gather ~0.75–2.4 s; 1–2 substantial drips neck and sag ~1.2–2.6 s; cooling shifts toward tier base/deep and fades to 4.2 s. Render ribbons as layered thick tapered strokes/bezier shapes (deep shadow body, tier base body, hot inner sheen, narrow specular highlight + rounded ends/caps), pools as connected overlapping bottom lobes with highlights and contact shadow, drips as attached teardrop/neck-plus-bulb shapes drawn with weighted sag and highlight; add sparse tier-metal droplets only as secondary splash, never as the main molten body.
5. **Profile scaling without losing the narrative.** Import `getGraphicsProfile()` from `./lib/graphics-capabilities.js` (use its density/constrained signal to scale optional branch/spark/extra-ribbon counts and glow complexity; always draw both electrical and molten components including at least one pool and one attached drip). Record any new import in the presentation structural test.
6. **Lifecycle single completion path.**
   - Restore `isMountedRef.current = true` and a fresh motion sequence when the mount effect sets up, so Strict Mode's setup → cleanup → setup cycle leaves the component drawable; defer disposal of the superseded sequence to a microtask (or keep until real unmount) so Strict Mode cleanup cannot kill the live sequence.
   - Add `finishReveal(transactionId)` (idempotent per draw transaction): bail if stale/not mounted/finished; clear fallback/deadline timers, cancel RAF, reveal stage/result if not already revealed, stop active audio only on teardown, clear generating, unmount canvases, release active-experience hold, remove listeners, mark completed. A separate idempotent `revealResult(transactionId)` ensures the result stage and daily/collection writes happen once when the flip ends (and immediately under reduced motion/fail-open).
   - Establish a reveal-deadline timer and a completion-deadline timer at draw start (using tier-derived timings plus small safety slack, not only after the loop ends). Every timer callback reconciles state and calls the idempotent reveal/finish functions.
   - Guard RAF scheduling and each frame with try/catch; if the background context is null, a frame throws, or context loss occurs, cancel RAF and run fail-open: if before reveal, allow the card flip/motion to finish and reveal/finish at the flip-end boundary (using the deadline); if after reveal, finish immediately. `contextrestored` must not restart a completed draw.
   - Reduced motion: call `executeRevealState()` then reveal/finish immediately (or via the same synchronous finish path) without holding audio/active experience or leaving canvases.
   - Add a `visibilitychange` listener to re-check deadlines/timers when visible; clear it, RAF, timers, audio and active holds on real unmount; guard async audio continuations with transaction/mounted checks.
7. **QA design.** Add `tests/visual/lucky-card-reveal-vfx.spec.ts` using the established deterministic browser override (stub `crypto.getRandomValues` after load and before clicking reveal): desktop and mobile projects exercise Standard/Premium/Flagship real draws; assert canvas count/layer styles, post-flip foreground/background ImageData presence of electric-blue and correct tier-metal pixels, canvas removal/reveal-stage/generating-state reset, one daily record and collection write, and no duplicate storage after settling; exercise reduced motion, Canvas 2D unavailable via `getContext` override, and context loss via `WEBGL_lose_context`? — use the component's actual context-loss dispatch (`getContext` wrapper/webgl `WEBGL_lose_context` or `canvas.dispatchEvent(new Event('contextlost'))` matching the real listener) with outcome assertions. Add reveal rule to `tests/visual/impact-map.json` matching `app/lucky-card-reveal.js`/`app/lucky-card-reveal*` and selecting the new spec plus `lucky-reveal-selection.spec.ts`; add shard weight and update `playwright-smart-scheduling.test.js` count/keys/rule and presentation import assertion. Keep all existing thresholds and always-run specs.

## Phase 1: Design & Contracts

### Data model (in-memory effect description)

- **Reveal VFX state**: `{ seed, tier, profile, metrics, electricArcs, electricSparks, strikes, rimFlows, pools, drips, splashes, postStartAt }`.
  - `rimFlows`: left/right edge ribbons with side, normalized start/end y, width, phase, speed, wave amplitude, taper and highlight offset.
  - `pools`: connected bottom-edge lobes with normalized x, radius/width/height, overlap, phase and highlight position.
  - `drips`: 1–2 attached drips with normalized x, neck width, bulb radius, target length, start/delay, gravity curve and highlight.
  - Strike/impact state: per-hit flicker seeds, branch points, contact node, spark velocities/lifetimes, secondary burst rings.
  - Post-flip electrical arcs: anchored start/end targets on card edges/corners and 2–4 midpoint jitter per arc, each with flicker phase/lifetime; sparks emitted from impact nodes with velocity + drag.
- **Lifecycle state (refs only)**: `activeDrawTransactionRef`, `revealedRef`, `completedRef`, `revealDeadlineTimerRef`, `finishDeadlineTimerRef`, `fallbackTimerRef`, `rafRef`, `canvasCancelledRef`, `failureHandledRef`, visibility listener cleanup, and mount/Strict Mode setup flags. No persisted state.

### Interface contracts

- **Existing reveal behavior**: Clicking the reveal button still starts audio/resource work and sets generating state, paints charge/beam/hit/flip choreography at the existing times, flips the card at the existing final flip window, reveals the existing stage/result at flip end, persists the same daily/collection data, and settles at the existing end time.
- **Canvas layering**: Background canvas stays `fixed inset-0 -z-10` (`mix-blend-mode: screen`), card stays `z-20`, foreground canvas stays `fixed inset-0 z-30`; the post-flip molten ribbons/pools/drips are visible in the foreground pass over the card edge while the tier glow/reflection/ring/rear arcs appear in the background pass.
- **Visual identity**: Electric blue-white only; pink never used for electric hits/wrap/final beam; tier palette only for molten metal and its spill. Standard bronze, Premium silver/pewter, Flagship gold.
- **Completion contract**: `revealResult` and `finishReveal` are transaction-guarded and idempotent; every failure path calls the same primitives; once completed, no timer/RAF/context-restore/visibility callback may write storage or change stage; unmount cleanup releases everything.
- **QA contract**: `select-visual-specs.mjs --mode subset` returns the reveal spec for `app/lucky-card-reveal.js`; `tests/visual/shard-plan.json` has a numeric weight for `lucky-card-reveal-vfx.spec.ts`; discovered spec count and plan keys match; shard balance stays below the existing 1.1 ratio; impact map remains fail-closed for unmatched app changes.

## Phase 2: Implementation Steps

1. Read the complete relevant lifecycle, particle seeding, frame/render and JSX sections of `app/lucky-card-reveal.js`; snapshot current invariants before editing.
2. Implement lifecycle primitives/deadlines/fallbacks/Strict Mode restoration in `app/lucky-card-reveal.js`, keeping audio scheduling and reveal timings unchanged.
3. Implement blue-white electrical strikes/contact consequences and tier-colored molten ribbons/pools/drips in `app/lucky-card-reveal.js`, consuming/redesigning `rimFlows`/`pools`/`drips`, using linear post-flip time and graphics profile scaling, preserving bg/fg layers.
4. Update `__tests__/lucky-card-reveal-presentation.test.js` import expectations; add `tests/visual/lucky-card-reveal-vfx.spec.ts`; update `tests/visual/impact-map.json`, `tests/visual/shard-plan.json`, and `__tests__/playwright-smart-scheduling.test.js`; add/update any focused lifecycle guards required by the contract.
5. Build production, run new Playwright spec on all projects, inspect real post-flip captures for all three tiers on desktop/mobile, and iterate on drawing until the molten/electrical effect is visually convincing and distinct.
6. Verify fallbacks in real browser (reduced motion, unavailable Canvas 2D, context loss), dev Strict Mode smoke, focused/full tests, Prettier, pre-submit gate, build size, evidence and Memory Bank updates.

## Phase 3: Verification & Rollout

- Focused Vitest (reveal presentation, tier presentation, audio delivery, mobile accessibility, graphics capabilities, motion integration, smart scheduling) then full `pnpm test` where practical.
- `pnpm exec tsc --noEmit`; Prettier check/write on changed supported files.
- Clean production build (`rm -rf .next && pnpm run build`) and combined size measurement `< 495 MiB`; production Playwright new spec across projects; real capture/frame review and measurements in `specs/323-lucky-card-reveal-vfx/evidence/measurements.md`.
- `SPEC_KIT_BASE_REF=<base> ./freebuff-verify.sh --pre-submit`, diff review against preserved-behavior requirements, re-read `PR_SUBMISSION.md`, then commit/push/open one regular non-draft PR.

## Complexity Tracking

No constitutional violations. The only added source import is the existing `getGraphicsProfile` helper; complexity remains within the existing component and QA configuration. The additional Playwright spec adds one focused test file and one impact-map/shard entry, keeping shard balance within the existing threshold.

## Follow-up regression coverage (2026-12-19)

**Goal**: Keep the PR #2212 review repairs protected by permanent browser tests without changing runtime behavior. The original follow-up used temporary probes that were removed before commit, leaving late-audio continuation, post-countdown/scroll card anchoring and visibility deadline reconciliation covered only by structural string guards.

**Design**:

1. Extend `tests/visual/lucky-card-reveal-vfx.spec.ts` with focused real-flow tests that reuse the existing deterministic Standard setup, probe installation/cleanup registry and storage-once assertions.
2. **Late audio after fallback**: route `**/sounds/standard_*.mp3` behind a Node-held gate before `openReveal`; click and wait for the click-time reveal fallback to show the Standard stage while audio is still held and two canvases remain; release the gate and assert the late continuation removes both canvases, reaches `presented`, leaves the stage/heading visible, writes daily/collection once and raises no page errors.
3. **Card-attached post-flip material**: wait for the revealed stage and `Resets in:` countdown, sample foreground `z-index: 30` Standard metal pixels after the post-flip material develops, and assert their top/side/bottom bounds sit on the current card viewport box; scroll the real page by 120 px, wait two animation frames, sample again and assert the metal bounds and centroid move by the same viewport shift as the card. Coordinates are normalized from the canvas backing store to viewport CSS pixels.
4. **Tab hide/show reconciliation**: in page context temporarily override `document.visibilityState` and add an offset to `performance.now` (restored through the existing cleanup registry), dispatch `visibilitychange` while hidden with time past the reveal deadline to prove nothing reconciles, return visible at a virtual time between the reveal and completion deadlines to assert reveal-once/keep-generating, then return past completion to assert finish-once/canvas removal/once-only storage.
5. **Shard refresh**: run the production Playwright spec across desktop 1440×900, mobile-390 390×844 and mobile-412 412×915 with the JSON reporter; replace the `lucky-card-reveal-vfx.spec.ts` weight and provenance notes in `tests/visual/shard-plan.json` with the measured three-project duration; confirm the 27-spec count and shard balance ratio stay within the scheduler test's 1.1 tolerance.
6. **No runtime edits**: `app/lucky-card-reveal.js`, audio, graphics, selection/storage logic and visual baselines stay untouched. Update only the Playwright spec, shard plan, Spec Kit artifacts/evidence and Memory Bank, then run Prettier, focused Vitest, TypeScript, a clean production build size check, the measured Playwright run, `freebuff-verify.sh --pre-submit`, commit/push and open one regular non-draft PR.

## Verification Outcome

Implementation followed steps 1–6 in order. The final electrical palette is blue-white only, `rimFlows`/`pools`/`drips` are consumed for layered side ribbons, one continuous bottom pool band and one/two attached bulb drips, and every completion path routes through transaction-guarded `executeRevealState`/`finishReveal` with click-time deadlines and fail-open handling. QA additions: `tests/visual/lucky-card-reveal-vfx.spec.ts` (8 tests across 3 projects = 24), dedicated reveal rule plus `lucky-reveal-selection.spec.ts`/`crystal-ball-daily-limit.spec.ts`, weight 132,547 ms in `shard-plan.json` (shard balance 1.0012). Final verification and measurements are recorded in `specs/323-lucky-card-reveal-vfx/evidence/measurements.md`: full Vitest 169 files / 2,219 tests PASS, `tsc --noEmit` PASS, Prettier PASS on all changed supported files, production build 458,828,861 B (437.57 MiB < 495 MiB), final production Playwright new spec 24/24 PASS, adjacent reveal specs 13/13 PASS, dev Strict Mode smoke PASS.

PR #2212 review follow-up updated the weight to 139,499 ms (shard balance 1.0003) and was squash-merged on `main` as `6a87b92`. The follow-up permanent regression coverage (T022–T026) adds three tests to the same spec (11 tests × 3 projects = 33), leaves runtime behavior and visual baselines unchanged, and refreshed the weight to 178,540 ms (planner estimates 2,814,500 / 2,814,940 ms, ratio 1.0002). Local results: new tests 9/9 PASS across all projects; production full spec 33/33 PASS (3.0 m; JSON stats.duration 178,539.771 ms), clean production build 458,884,079 B (437.63 MiB < 495 MiB), focused Vitest 2 files / 50 tests PASS, `tsc --noEmit` PASS, Prettier PASS, `freebuff-verify.sh --pre-submit` PASS. Final details are in `evidence/measurements.md` and the Memory Bank; follow-up PR #2213 opened.

**PR #2213 CI timeout repair (2026-12-19)**: Visual QA run `50518726796` on head `8e1dda636b1047de395615fc6e6905d45384a621` selected all 27 specs because changed `tests/visual/shard-plan.json` matched no impact-map rule, so each shard estimated about 41 minutes and both hit the 25-minute job timeout. Added an explicit empty-specs impact-map rule for `tests/visual/shard-plan.json` (it schedules specs and requires no browser coverage by itself), added smart-scheduling regression coverage, and cancelled both animation-frame handles in the new scroll wait to clear the `animation-frame-without-cancel` advisory. `tests/visual/shard-plan.json` weight/provenance and all existing tests are unchanged; current PR selection is 4/27 specs with shard estimates 317,000 / 275,540 ms, far below 25 minutes.

**Node 26 runtime correction and PR #2213 re-verification (2026-12-19)**: the workspace's earlier setup skipped `scripts/bootstrap-node.sh`, so the non-interactive tool shell kept resolving the image's `/usr/local/bin/node` v24.22.1. The existing bootstrap installed Node v26.15.1 into `$HOME/.local/node-v26`, and validated `node`, `npm` and `npx` symlinks in the existing `$HOME/.local/bin` PATH entry make later shells resolve it without a Node switch or repository bootstrap change. The full documented startup chain passed and stayed on Node v26.15.1. Re-verified under Node v26.15.1: Prettier check PASS, focused Vitest 2 files / 51 tests PASS, full Vitest 169 files / 2,220 tests PASS (91.79 s), `tsc --noEmit` PASS, clean production build 458,875,039 B (437.62 MiB < 495 MiB), one-worker production Playwright reveal spec 33/33 PASS (4.4 m; JSON stats.duration 263,743.593 ms; 0 unexpected/flaky), and `freebuff-verify.sh --pre-submit` PASS. No test code, shard weight or runtime behavior changed.
