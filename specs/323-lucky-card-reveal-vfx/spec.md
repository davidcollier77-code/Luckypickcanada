# Feature Specification: Lucky Card Reveal electrical-plasma strike and molten-metal runoff

**Feature Branch**: `freebuff/922a6a8739ab3b2d14baeef8`

**Created**: 2026-12-19

**Status**: Implemented and merged as PR #2212 (`6a87b92`, 2026-12-19); post-merge permanent browser regression coverage added 2026-12-19 (follow-up PR #2213 open and unmerged; current-head Visual QA timeout repair; Node v26.15.1 re-verification recorded)

**Input**: Owner request (2026-12-19): refine the Lucky Card Reveal post-flip effects so the electrical beam, charge and impact read as blue-white plasma and a separate tier-specific molten metal emerges from the charged card edges as thick, connected, gravity-driven liquid metal with attached drips. Preserve selection, weighting, anti-repeat, daily state, collection, card data/artwork, wording, quotes, sharing, navigation, all audio files/cues/scheduling/timing, Canvas 2D, existing graphics/motion/readiness systems, flip timing and adaptive performance. Make every completion/fallback path reveal the result and reset generating state exactly once. Add focused real-flow QA for all tiers, desktop/mobile, reduced motion, unavailable Canvas 2D, context loss, and impact-map/shard coverage, then implement and open one regular PR.

## Context and live audit findings

The production `/reveal` sequence was recorded and inspected for Standard, Premium and Flagship on desktop (1440×1100 capture; 1440×900 QA viewport) and mobile (390×844), with deterministic tier routing applied in the browser before the draw. The current experience shows:

- **Repeated strikes** are smooth glowing ribbons. Non-final hits alternate blue and pink; the final hit uses the tier metal color. A smooth elliptical wrap ring surrounds the card. Branching electrical filaments are sparse and flicker weakly; contact reads as a central radial flash rather than a physical electrical strike with directional sparks and secondary discharges.
- **Post-flip electrical residue** is a few thin blue edge lines for roughly the first second after the flip, then nothing. The foreground/background canvas layering exists (`z-index: -10` background with `screen` blending; foreground `z-index: 30`; card `z-index: 20`) but the post-flip passes are visually shallow.
- **Molten metal is effectively absent.** `particlesRef.current` seeds `rimFlows`, `pools` and `drips`, but `drawMoltenBurnout` only reads `energyArcs`, `backPools`, `surfaceFilaments`, `bursts` and `splatter`. The seeded flow/pool/drip structures are genuinely unused. The visible result is thin electric arcs plus scattered tier-colored specks and a static halo; there is no continuous liquid metal, no connected pool, and no attached drip.
- **Lifecycle defects were verified in source and in the running app.** The normal Canvas loop is the only path that clears generating state. Reduced motion reveals immediately but never clears `isGenerating`, leaves canvases mounted and holds `beginActiveExperience` active. A missing background 2D context returns from the frame loop without scheduling completion or reveal; context loss cancels the animation frame without starting a fallback; a draw exception has no recovery. The fallback timer is only created after the animation has already reached its end. Under React Strict Mode in development, the unmount-only effect permanently leaves `isMountedRef.current = false` after the simulated remount, and the memoised motion sequence is disposed without re-creation, so a draw stalls forever in the generating state.
- **QA gaps were verified.** `tests/visual/impact-map.json` has no rule for the Lucky Card reveal; `tests/visual/mobile-accessibility.spec.ts` audits `/reveal` only before any draw; and there is no Playwright spec that drives the real reveal, checks the post-flip canvas layers/colors, or exercises reduced-motion/Canvas fallback/context-loss paths.

All findings are from the working tree and the running production build; no audio, selection, storage, artwork, text or navigation behavior is changed by this feature.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Blue-white electrical strike and consequential impact (Priority: P1)

A visitor taps “Reveal Today's Luck”. Each repeated strike and the final strike read as an intense electrical/plasma event: blue-white energy beams with flickering, branching tendrils wrapping the card, followed by a clear flash, directional sparks and secondary electrical bursts that visibly originate from the strike contact. The electrical identity stays blue-white for every tier, with richer intensity and complexity on higher tiers, and remains visually separate from the tier-colored metal.

**Why this priority**: The current beam/wrap color and smooth ribbon shape contradict the intended electrical identity and make the final strike read like tier-colored light rather than an electrical charge.

**Independent Test**: Trigger the live reveal for each tier and inspect/capture the charge, contact and flip phases; check that visible electrical features are blue-white, branch/flicker, contact produces flash + sparks + secondary bursts, and canvas pixels include electric-blue content during the post-flip aftermath on both canvas layers.

**Acceptance Scenarios**:

1. **Given** the reveal is generating during any non-final or final strike, **When** the beam contacts and wraps the card, **Then** the beam, wrap and contact glow are blue-white, include jagged branching filaments and irregular flicker, and produce a concentrated contact flash with directional sparks and secondary arcs/rings.
2. **Given** the final flip has completed, **When** the electrical aftermath plays on the revealed card, **Then** blue-white arcs/tendrils crackle around and across the card from charged edges, with rear arcs/glow behind the card and foreground arcs over/at the edges, and no electrical feature adopts the tier's molten-metal color.
3. **Given** Standard, Premium and Flagship are each revealed, **When** compared at the same charge/impact/aftermath milestones, **Then** Premium is visibly richer than Standard and Flagship is the richest (more arcs/branches/sparks, stronger glow) while all three share the blue-white electrical identity.

---

### User Story 2 — Separate tier-specific molten-metal runoff (Priority: P1)

After the card flips and the electrical charge heats its edges, a separate molten material appears from the card edges. It reads as thick, luminous liquid metal: it adheres to the edges, flows down both sides under gravity, gathers into connected pools along the lower edge, forms one or two substantial attached drips that sag with weight and surface tension, shows believable highlights and depth, cools from white-hot to the tier metal, and fades away. Standard uses warm bronze, Premium uses silver/pewter and Flagship uses gold; higher tiers carry more volume and detail. It must not look like generic fire, lava, smoke, sparks or unrelated glowing dots.

**Why this priority**: The seeded liquid-metal structures are unused and the visible payoff lacks the primary requested molten material; the separate material identity is the heart of the request.

**Independent Test**: Capture the post-flip window for all tiers on desktop and mobile, inspect foreground/background frames, and verify continuous side ribbons, connected bottom pools and attached lower-edge drips with tier-specific metal colors and visible cooling/fade by the end of the existing 4.2 s post-flip window.

**Acceptance Scenarios**:

1. **Given** the card has just finished flipping, **When** the post-flip stage progresses, **Then** the electrical aftermath continues blue-white while molten material emerges along the card edges in the active tier metal (bronze, silver/pewter or gold), stays visually distinct from the blue-white electricity, and is drawn over the card edge in the foreground with a soft tier glow/reflection behind the card.
2. **Given** the molten stage is underway, **When** a viewer inspects the card edges, **Then** viscous ribbons have flowed down the sides into connected pools along the bottom edge, with one or two substantial attached drips hanging below the lower edge, showing thickness, rounded bulbous weight, specular highlights and shadowed/dimensional body shading rather than isolated dots or sparks.
3. **Given** the molten stage approaches the end of its 4.2 s window, **When** the final frames play, **Then** the metal cools from hot/bright to its tier color, dims and fades cleanly, leaving the revealed card stable with no residual canvas or leftover glowing particles.
4. **Given** Standard, Premium and Flagship are compared, **When** the post-flip stage is viewed, **Then** each keeps its own metal identity and Flagship shows the most volume/detail/light, Premium the next, and Standard the most restrained version.

---

### User Story 3 — Reliable once-only reveal completion and cleanup on every path (Priority: P1)

Whether the Canvas sequence runs normally, the visitor prefers reduced motion, Canvas 2D is unavailable, a context is lost, a rendering error occurs, the tab is hidden/shown, the component remounts under development Strict Mode, or the visitor navigates away, the card result is always revealed and the generating state is reset exactly once, with animation frames, timers, listeners and active-experience holds cleaned up safely.

**Why this priority**: Verified lifecycle defects can leave the interface stuck or hide the result; this is required for the refined visual effect to be safe to ship.

**Independent Test**: Drive the real `/reveal` flow under normal, reduced-motion, Canvas-unavailable and context-loss conditions; verify result/stage visibility, canvas removal, generating-state reset, single daily-reveal and collection writes, and no error/stuck state. Run focused source/lifecycle guards and a development Strict Mode smoke check.

**Acceptance Scenarios**:

1. **Given** a normal draw on any tier, **When** the reveal runs, **Then** both canvases mount and animate the sequence, the result becomes revealed at the flip end, the daily reveal and collection are written once each, the generating state clears exactly once at the end of the post-flip window, the canvases unmount, the active-experience hold releases, and repeating/duplicate completion calls cannot write again or change the result.
2. **Given** the visitor prefers reduced motion, **When** they trigger a draw, **Then** the card result is revealed immediately, generating state is cleared, no animation loop or lingering canvas/active-experience hold remains, and the daily reveal/collection are stored once.
3. **Given** Canvas 2D is unavailable or a 2D context cannot be obtained, **When** the visitor triggers a draw, **Then** the result is still revealed and generating state clears by the flip-end boundary (without waiting forever or throwing), the card/choreography progress is not blocked, and no canvas loop runs.
4. **Given** a canvas context is lost before the flip ends, **When** loss occurs, **Then** the animation frame is safely cancelled, the result is still revealed at the flip-end boundary, generating clears once, and listeners/timers are cleaned up; if loss occurs after reveal, generating clears immediately and the result stays visible.
5. **Given** the canvas sequence throws or the tab is hidden/shown or unmounted mid-sequence, **When** the failure/visibility/teardown occurs, **Then** no stale callback writes storage or leaves generating state stuck, the active-experience hold releases, and the result is revealed/complete where the page still exists.
6. **Given** development React Strict Mode simulates a remount, **When** the visitor triggers a draw, **Then** the mounted guard and motion sequence remain usable and the draw completes normally rather than stalling.

---

### User Story 4 — Focused real-flow QA, impact mapping and maintainable guards (Priority: P2)

Repository QA actually exercises the real Lucky Card reveal: a new visual spec drives all three tiers on desktop and the configured mobile viewports, checks canvas layering/colors/completion, reduced-motion/Canvas/context-loss fallbacks, and the impact map/shard planning select and schedule the new spec. Existing structural guards remain intact and are updated only where the refined contract legitimately changes.

**Why this priority**: The current QA would not catch stale electrical color, missing molten runoff, or stuck fallback paths; the new coverage must prevent regression without weakening existing checks.

**Independent Test**: Run the new Playwright spec against a production build on desktop/mobile projects, run the selector/shard unit tests, and confirm an `app/lucky-card-reveal.js` change selects the reveal spec (and required always-run specs) rather than relying on fail-closed unknown mapping.

**Acceptance Scenarios**:

1. **Given** the new visual spec exists, **When** the selector runs with a change to `app/lucky-card-reveal.js`, **Then** subset mode selects the new reveal spec plus the always-run specs and relevant reveal accessibility/selection specs, and the new spec is reachable from the impact map.
2. **Given** the new visual spec runs in the configured browser projects, **When** it triggers the real reveal for Standard, Premium and Flagship, **Then** it verifies foreground/background canvas layering, electric-blue and tier-metal painted content during the post-flip window, reveal-stage visibility, single storage/collection writes, generating completion and canvas removal, on desktop and mobile.
3. **Given** reduced motion, unavailable Canvas 2D and context loss scenarios run, **When** the visitor triggers the reveal, **Then** each scenario asserts the revealed result, cleared generating state, storage once and safe cleanup without arbitrary long sleeps.
4. **Given** existing structural, presentation, audio-delivery, accessibility and shard-plan tests run, **When** the refined contract is applied, **Then** all existing checks still pass (with only contract-accurate expectation updates such as the declared imports and new spec weight/count), no threshold is weakened, and the production build remains strictly below 495 MiB.

---

### User Story 5 — Permanent regression coverage for the review fixes (Priority: P2)

A future change must not quietly regress the three review repairs: slow audio that outlasts the click-time fallback, post-flip molten metal that follows the card after the countdown appears and after a scroll, and tab hide/show deadline reconciliation. Permanent browser tests in `tests/visual/lucky-card-reveal-vfx.spec.ts` exercise the real `/reveal` flow on desktop and both mobile projects and protect these behaviors without changing runtime behavior, timings, visuals, audio cues or storage.

**Why this priority**: The original follow-up verification used temporary probes that were removed before commit. Without permanent tests, a later change could reintroduce a late animation restart, detached runoff, or missed visibility reconciliation and still pass the existing tier/fallback tests.

**Independent Test**: Run the Lucky Card reveal Playwright spec against the production build on desktop 1440×900, mobile-390 390×844 and mobile-412 412×915; confirm all existing tier/fallback tests and the three new regression tests pass, and refresh the shard weight from the measured three-project duration.

**Acceptance Scenarios**:

1. **Given** Standard audio stays pending past the click-time reveal fallback, **When** the audio finally completes, **Then** the card remains revealed, the generating state clears, both canvases unmount without a second animation start, storage is written once and no page error occurs.
2. **Given** the reflected countdown has appeared above the revealed card, **When** the post-flip molten metal is sampled, **Then** the foreground metal bounds and centroid track the card's current viewport box instead of the pre-countdown position.
3. **Given** the page scrolls while the post-flip molten metal is visible, **When** the next frames draw, **Then** the foreground metal moves with the card by the same viewport shift rather than remaining at its previous position.
4. **Given** the tab is hidden while the reveal is charging and virtual time moves past the reveal deadline, **When** the tab becomes visible, **Then** the result reveals once while generating/canvases remain until the completion deadline; returning past the completion deadline finishes once with one storage write and no page errors.
5. **Given** the spec duration changes, **When** the production test run completes, **Then** `tests/visual/shard-plan.json` records the newly measured three-project duration, keeps the shard balance below the scheduler's 1.1 tolerance and leaves all runtime behavior unchanged.

---

### Edge Cases

- Reduced motion is active before the draw; no canvas loop, no canvas left mounted, and no active-experience hold remains after the immediate reveal.
- `getCanvas2DContext` returns null for the background canvas (or both canvases), or a canvas ref is missing when the startup frame runs.
- Foreground context is null while background works; reveal must still complete safely.
- `contextlost` fires before the flip end, during the flip, or after reveal during the 4.2 s runoff; fallback must reveal/complete at most once and cancel work safely. `contextrestored` arriving later must not restart a completed draw or double-complete.
- A drawing helper throws mid-frame; the error must be contained, RAF cancelled, and the result revealed/completed without an unhandled exception loop.
- The tab is hidden during the timeline (RAF paused/throttled) and becomes visible after deadlines; deadlines must be reconciled and completion must still occur once.
- Teardown occurs while audio resume/decode/preload is still awaiting; stale async continuation must not start a canvas loop, write storage, or call setState after unmount.
- Repeated calls to the completion/reveal functions (timer + loop, context loss + timer, visibility reconciliation + timer) must not write daily state twice, mount/rerender twice into generating, or restart effects.
- Viewport variation: desktop 1440×900 (effects clipped to viewport), mobile 390×844 and 412×915; card is 280×405 CSS px; effect shapes remain bounded and do not paint unconstrained full-screen gradients.
- Lower-end/constrained devices use the existing graphics profile to reduce extra counts/branching while retaining the complete visual narrative (electrical arcs, molten ribbons, connected pool and attached drips).
- Unknown or missing tier falls back to Standard behavior as existing tier presentation does; existing daily-lock reload path renders the stored card without triggering the animation.
- Existing image error fallback, sharing, collection binder, countdown and navigation remain unchanged.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Electrical energy MUST remain blue-white across every tier and every strike phase (approach beam, wrap, lock, contact flash, post-flip afterglow arcs/sparks); it MUST NOT use pink as the alternating strike color or adopt tier metal colors for beams, rings or flashes. Tier escalation MUST come from intensity, width/density, branching, spark counts and glow.
- **FR-002**: Repeated strikes and the final charge MUST read as electrical/plasma: jagged lightning geometry with flickering brightness, branching tendrils/filaments along beams and around the wrap, and a concentrated contact flare. Existing hit/contact/flip timing values MUST be preserved.
- **FR-003**: Each strike contact MUST produce visible consequences: a clear blue-white flash, directional streaks/sparks emitted from the contact area, and secondary electrical discharges (for example expanding ring/arc bursts) that are tied to the strike rather than random ambient particles.
- **FR-004**: After the flip, a separate molten-metal material MUST emerge from the charged/struck card edges using the existing tier identity: warm bronze for Standard, silver/pewter for Premium, and gold for Flagship. It MUST stay visually distinct from the blue-white electricity.
- **FR-005**: The molten material MUST read as actual liquid metal: thick luminous continuous ribbons that adhere to and flow down the card sides, gather into connected pools along the lower card edge, and form one or two substantial attached drips along the lower edge with rounded weight, necks/bulbs, specular highlights, shadowed body gradients, slight viscous motion and gravity. It MUST NOT degrade into glowing dots, sparks, generic fire, lava or smoke.
- **FR-006**: The molten stage MUST cool from hot/white-hot toward the tier metal and fade completely within the existing `POST_FLIP_DISSIPATION` (4.2 s) post-flip window, leaving no residue. The existing total sequence durations and lift/flip/settle choreography MUST remain unchanged.
- **FR-007**: The two existing Canvas 2D passes MUST be used for depth: the background canvas behind the card MUST carry rear electrical arcs/glow, impact rings and soft tier-colored metal light spill/reflection; the foreground canvas above the card MUST carry front/near electrical arcs and the adhering liquid-metal ribbons, pools and drips. Existing z-index/blend layering roles MUST be preserved.
- **FR-008**: Tier escalation MUST be visible and ordered Standard < Premium < Flagship in post-flip richness/detail/volume while each keeps its distinct metal color and the same universal blue-white electrical identity. Unknown tiers MUST resolve to Standard.
- **FR-009**: The implementation MUST use the existing Canvas 2D implementation and established graphics/motion/resource-readiness systems only. No new renderer, animation runtime, timeline, preloader, dependency or external asset is allowed.
- **FR-010**: Drawing MUST be bounded and localized: no unconstrained full-screen gradient fills, no unbounded particle growth, and detail counts MUST respect the existing graphics profile/adaptive approach so the effect stays responsive on lower-end mobile devices and desktop. Coordinates/shapes MUST scale from the measured card metrics and remain within the viewport-safe region around the card.
- **FR-011**: Completion and reveal MUST be idempotent and exactly-once per draw: the card result/stage and daily-reveal/collection persistence MUST occur once, and the generating state MUST reset once and remove the canvases. No completion path may allow a second write or restart.
- **FR-012**: The normal Canvas path MUST still reveal at the flip-end boundary and complete at the end of the post-flip window; it MUST also have fallback deadlines/timers established at draw start (not only after the loop ends) plus guarded RAF scheduling so a stalled/missing frame cannot leave the flow incomplete.
- **FR-013**: Under reduced motion, triggering the draw MUST reveal the result immediately, clear generating state, avoid starting/sustaining a Canvas animation loop or active-experience hold, and persist daily/collection state once.
- **FR-014**: When Canvas 2D is unavailable or contexts cannot be created, or a frame throws, the draw MUST fail open: cancel safe loop work, still reveal the result and clear generating state by the flip-end boundary without unhandled exceptions, leaving the rest of the card presentation intact.
- **FR-015**: Context loss on either reveal canvas MUST be observed through the existing context-loss helper and handled safely: cancel RAF/loop work, release listeners, and guarantee reveal + single completion (immediately if already revealed, or at the flip-end boundary if before reveal), without double completion on later `contextrestored`.
- **FR-016**: Visibility changes, teardown/unmount and development Strict Mode remount MUST be safe: reconcile deadlines when visible, clear RAF/timers/listeners/audio/active holds on real unmount, restore mounted state and a usable motion sequence after Strict Mode remount, and prevent stale async audio or timer callbacks from acting on superseded/unmounted draws.
- **FR-017**: Card selection and weighting, anti-repeat protection, daily state, stored quote/date, collection unlock behavior, card data and artwork, wording/quotes, sharing, collection binder, countdown, navigation and all audio files, Howl/Web Audio cue mappings, volumes, scheduling and timing MUST remain unchanged.
- **FR-018**: QA MUST add a focused Playwright spec that exercises the real `/reveal` flow for Standard, Premium and Flagship on configured desktop and mobile projects, asserting layer order, post-flip foreground/background painted content including electric-blue and tier-specific metal pixels, reveal-stage visibility, once-only storage/collection writes, completion/canvas removal, and reduced-motion/unavailable-Canvas-2D/context-loss fallback behavior.
- **FR-019**: The visual impact map MUST include a dedicated Lucky Card reveal rule matching the reveal implementation and selecting the new spec (plus relevant existing specs), the new spec MUST be registered in shard-plan weights with balanced shards, and existing smart-scheduling/selector/discovery tests MUST be updated accurately without weakening fail-closed behavior.
- **FR-020**: Existing structural guards (presentation, tier presentation, audio delivery, accessibility, graphics capabilities, motion integration, prefetch policy) MUST continue to pass; any expectation updates MUST reflect the refined contract only. Changed supported files MUST pass Prettier; production build MUST stay strictly below 495 MiB; Spec Kit artifacts, checklist, evidence/measurements and Memory Bank updates MUST be maintained.
- **FR-021**: A permanent Playwright regression test MUST hold Standard audio past the click-time reveal fallback, verify the card reveals while audio is still held, release the audio and verify the late continuation finishes the existing transaction without restarting the animation or writing again.
- **FR-022**: A permanent Playwright regression test MUST verify that post-flip foreground molten metal remains attached to the current card viewport box after the countdown appears and after a real page scroll, moving with the card.
- **FR-023**: A permanent Playwright regression test MUST simulate the tab hidden/visible lifecycle and virtual time passing the reveal and completion deadlines, verifying reconciliation reveals once at the reveal deadline, finishes once at the completion deadline, removes canvases and does not duplicate writes or throw page errors.
- **FR-024**: Changing the Playwright spec duration MUST refresh `tests/visual/shard-plan.json` from the measured production three-project run, update its provenance note and keep the smart-scheduling test count and shard balance valid without changing runtime behavior.

### Key Entities

- **Daily reveal record**: The existing `lucky-pick-canada-todays-lucky-moment` localStorage entry (`cardId`, `quote`, `revealDate`) and `unlockedCards` collection array. Shape and behavior are unchanged; only their write-once timing is guaranteed by the lifecycle.
- **Reveal effect material state**: In-memory per-draw particle/flow description (seed, tier intensity/detail scale, impact nodes, electric arcs/sparks, `rimFlows`, `pools`, `drips`, molten splashes) consumed by the Canvas 2D passes. No persistence or external contract.
- **Reveal completion state**: Per-draw transaction/deadline state (active transaction id, reveal deadline, finish deadline, failure flag, RAF/timer/listener refs) ensuring idempotent reveal and completion. Not persisted.
- **Visual QA mapping**: `tests/visual/impact-map.json` rule and `tests/visual/shard-plan.json` weight linking `app/lucky-card-reveal.js` to the new visual spec and shard scheduling.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: For Standard, Premium and Flagship on desktop and mobile viewports, live post-flip canvas sampling detects substantial electric-blue content on both background and foreground canvases and tier-metal color content on the foreground canvas during the post-flip overlap window; zero electrical beam/wrap/flash features use pink or tier metal colors.
- **SC-002**: Capture review of all three tiers shows continuous side flow ribbons, connected lower-edge pools and one or two attached bulbous drips in the correct tier metal, with rear glow/foreground body depth, cooling and clean fade by 4.2 s; no visual regression of card artwork, flip timing, stage text, controls or background.
- **SC-003**: Normal real-flow browser tests verify two canvases during the sequence, reveal stage visible at flip end, generating state cleared and canvases removed by sequence end, daily-reveal and collection writes each exactly once, and no further writes after settling — across all tiers and viewport projects.
- **SC-004**: Reduced-motion real-flow tests reveal within 2 seconds (no canvas loop/canvas left and no active generating state); unavailable Canvas 2D and context-loss tests reveal the result and clear generating state within the tier flip-end deadline plus 1 second, with exactly one reveal/collection write and no unhandled page errors.
- **SC-005**: Source/structural guards and a development Strict Mode smoke check confirm every completion path is idempotent, timers/listeners/RAF/audio/active-experience holds clean up, and a Strict Mode draw no longer stalls.
- **SC-006**: `select-visual-specs.mjs --mode subset` selects `lucky-card-reveal-vfx.spec.ts` for a change to `app/lucky-card-reveal.js`, every discovered spec remains reachable, shard planning covers the new spec with balanced recorded weights, and the new visual spec passes in all configured projects against a production build.
- **SC-007**: All focused and full repository unit tests, TypeScript check, Prettier check on changed supported files, `freebuff-verify.sh --pre-submit`, and the production build pass; combined production output is strictly below 495 MiB (measured and recorded).
- **SC-008**: Final diff and structural tests confirm no changes to card selection/weighting, anti-repeat/daily logic, collection behavior, card data/artwork, wording/quotes, sharing, navigation, or existing audio files, cue mapping, scheduling and timing.
- **SC-009**: The three permanent browser regression tests for slow audio after the click-time fallback, card-attached metal after the countdown and scroll, and tab hide/show deadline reconciliation pass on desktop and both mobile projects, while the spec weight reflects the measured three-project duration and shard balance stays below 1.1.
- **SC-010**: The follow-up diff changes only the Playwright spec, shard plan, impact-map scoping for the shard plan, scheduling regression test, Spec Kit/evidence/Memory Bank records and no runtime source file; all existing behavior, visuals, audio, storage and timings remain unchanged.

## Assumptions

- The existing `/reveal` route and `app/lucky-card-reveal.js` remain the single Lucky Card reveal experience; no new route or component split is required.
- The existing `POST_FLIP_DISSIPATION = 4.2` s window and flip/contact timings are sufficient for the refined effect; no choreography timing change is needed.
- The existing two full-viewport Canvas 2D elements (background behind card, foreground above card) remain the rendering surfaces; pixel ratio/bounded backing-store behavior stays as-is unless bounded detail scaling is needed.
- Deterministic tier routing in browser tests may override `crypto.getRandomValues` in the page before triggering the draw; product selection logic and weighting are not changed.
- The existing graphics profile (`getGraphicsProfile`) is an appropriate existing adaptive signal for trimming optional counts on constrained devices without removing the core electrical or molten narrative.
- Audio scheduling continues unchanged; lifecycle cleanup only stops active audio on unmount/teardown as it already does, and no new audio behavior is introduced.
- The local Freebuff environment was corrected to Node v26.15.1, matching the repository requirement and CI, and PR #2213 verification was rerun on that runtime; earlier implementation records made on the image's Node v24.22.1 are kept as historical results.
- The tab hide/show test may simulate `document.visibilityState` and advance `performance.now` in the page to reproduce hidden-tab deadline reconciliation deterministically; product code and runtime behavior are not changed.
