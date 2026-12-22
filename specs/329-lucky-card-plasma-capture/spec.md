# Feature Specification: Lucky Card Reveal magical plasma capture choreography

**Feature Branch**: `freebuff/d648d98b3d0d44af234b5860`

**Created**: 2026-12-21

**Status**: In progress

**Input**: Owner creative direction (2026-12-21): refine the Lucky Card Reveal so the magical plasma feels like a living supernatural force that tries to capture, claim and almost manifest the hidden card. Each strike must visibly connect and produce a directional physical card reaction; the plasma must progressively latch onto corners and edges, pull against the card while it resists, suggest the hidden card with controlled outline light and brief washes, then decisively grip, tighten and pull it through the existing 3D flip while the connections follow it, transferring into the existing tier-specific aftermath. Preserve Spec 327/328 depth, lighting, tier identities, artwork, timing, lifecycle, audio system/assets where possible, and extend tests, production browser QA and the regular PR handoff.

## Context and live audit findings

The current `/reveal` implementation (Spec 327 PRs #2219/#2220 and Spec 328 PR #2221, verified live and in `app/lucky-card-reveal.js`) already owns the physical foundation and must be preserved:

- **Working:** 8 px card body / 7 edge slices / 1100 px perspective / backface-hidden faces; metal finish layers; five `[data-card-lighting]` overlays with tier beam angles; directional non-final knock/rebound/fight/relax; final anticipation, directional kick, throw, off-axis tumble flip, reset and settle; contact/core shadows and tier reflection; blue-white tapered ribbon lightning, branches, contact flare, sparks and secondary bursts across two Canvas 2D passes (background `z-index -10` screen, foreground `z-index 30`); post-flip tier molten metal flows, pools, drips, metal arcs and electrical aftermath; reduced-motion gating, guarded completion, fail-open, context-loss and visibility reconciliation; Standard/Premium/Flagship hit counts 3/4/5.
- **Existing audio assets:** Standard/premium/flagship recognized tiers use the fetched `standard_*.mp3` Howler/Web Audio set (beam shot, final beam, beam impact, final lock, final discharge, reveal snap, electrical arc, card shake) with authored Howl volumes. The legacy `beam_energy.mp3` is a 0.2 s legacy blip, not a tension riser. Measured cue envelopes show the impact onset was scheduled 0.19 s before contact, the final lock clicks were scheduled at 0.13 s/0.33 s (before contact and flip), the final discharge's authored swell (file 2.3 s) was truncated by the 2.1 s window and premature fade, and the reveal snap's authored peak (file 1.23 s) fell inside an early fade. No sustained plasma-charge bed exists. `11253.mp4` was not present in the workspace, so it could not be used as a reference.
- **Missing for the requested capture:**
  1. The plasma exists only inside each hit window; nothing gathers before the first hit or persists between hits. There is no concentrated core, no flowing filaments and no probing tendrils.
  2. The beam visually reaches the card at 0.2 s while the card reaction and impact audio land at 0.4 s. The wrap ellipse is a flattened ring centred on the static card box, so it does not follow the knock/rebound and does not hug the card perimeter.
  3. Every wrap current retracts and disappears after its hit; nothing accumulates around corners/edges, follows the perimeter or pulls taut against the card.
  4. There is no controlled light travelling around the card outline and no brief energy wash across the surface during strikes; the card is not shown "almost manifesting" before the flip.
  5. The final capture only shrinks an ellipse radius and approximates the card lift with a hand-computed Y curve; it does not track the real card centre, scale, projected width or flip rotation, and no grip/latch/constriction visual exists at final contact.
  6. Pre-flip electrical drawing stops at flip end and the post-flip molten pass starts independently with no handoff from the energy that seized the card.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The magic gathers (Priority: P1)

Before the first strike and between strikes, a living blue-white plasma presence builds around the card: a bright concentrated core, flowing orbital filaments and smaller tendrils that reach toward the card and retract, growing stronger with each hit.

**Why this priority**: The energy must feel intentional before the first contact, not like unrelated lightning bolts.

**Independent Test**: Run the real `/reveal` flow and sample both canvases during the first 0.35 s and in the idle gap after the first hit: electric pixels are painted around the card (outside its artwork interior) with no strike yet, and the painted energy around the card is greater before the final capture than at the start.

**Acceptance Scenarios**:

1. **Given** a draw starts, **When** elapsed time is before the first contact, **Then** the background pass paints a pulsing plasma core on the beam side and orbital filaments around the live card box, and the foreground pass adds restrained near-side filament segments and reaching tendril tips outside the card.
2. **Given** a hit has ended and the next has not started, **When** the card is at rest between hits, **Then** the plasma core, filaments and already-latched connections remain visible and slowly pulse instead of vanishing.
3. **Given** the tier is Premium or Flagship, **When** the gather builds, **Then** count/size/intensity scale with the existing `tierPower`/`detail` budget while Standard stays the baseline, and the card artwork interior remains readable.

---

### User Story 2 — Each strike visibly connects and the card reacts (Priority: P1)

Every strike reaches the card edge on the contact milestone, produces a contact flare at that point, and the card jolts away from the actual beam direction then rebounds into its damped resistance shake; the energy stays anchored to the card's live position while it moves.

**Why this priority**: Cause and effect must be unambiguous and synchronized with the existing knock and impact audio.

**Independent Test**: Sample the live card box and both canvases across a non-final hit: before contact the beam approaches and ends at the card edge facing the beam origin; at contact the card transform moves away from that corner and the canvas contact/ring centre matches the live card box within a small tolerance.

**Acceptance Scenarios**:

1. **Given** a non-final hit, **When** the hit starts, **Then** the beam grows from its screen corner and first touches the live card perimeter at `hitStart + HIT_CONTACT_OFFSET` (0.4 s), matching the existing card knock and impact audio timing.
2. **Given** the contact moment, **When** the card jolts/rebounds and trembles, **Then** the wrap currents, contact flare and persistent grip sites use the card's live viewport centre/size each frame, so they travel with the card instead of staying at its old centre.
3. **Given** all non-final hits, **When** the choreography runs, **Then** the existing authored knock, fight and relax keyframes and hit counts are unchanged.

---

### User Story 3 — The plasma grabs the card progressively (Priority: P1)

The magic visibly latches onto the card after each hit. Gripping hooks curl around corners and catch edges, a light thread follows the perimeter, tethers stretch from the beam-side plasma mass to the latched sites, and the tension changes as the card is knocked away and pulled back. Attachments accumulate and persist through later hits.

**Why this priority**: This is the central requested improvement: the energy must claim the card rather than strike it and leave.

**Independent Test**: Use a page-side canvas sampler across the hits: count electric pixels in a ring band just outside/at the card border after each contact and in the gap after the hit retracts; the latched perimeter coverage grows monotonically across hits and never returns to zero between hits, while the card's interior electric pixels stay bounded.

**Acceptance Scenarios**:

1. **Given** the first contact completes, **When** the beam retracts, **Then** at least the first set of grip hooks, tether strands and perimeter thread remain painted around the live card box.
2. **Given** each subsequent hit, **When** its contact lands, **Then** more corner/edge sites latch in clockwise order around the card so the captured perimeter fraction grows with the hit count and reaches 100% at the final grip.
3. **Given** a latched site, **When** the card moves during its knock/rebound/fight tremors, **Then** the hook and tether endpoints follow the live card perimeter and change length/orientation with it.

---

### User Story 4 — Suggesting the hidden card without altering its artwork (Priority: P1)

Controlled light runs around the card outline, the captured edges brighten, and a brief translucent energy wash crosses the face at each contact, suggesting that magic is revealing what is hidden without repainting or obscuring the card.

**Why this priority**: The card is the star and must stay readable while the magic appears to manifest it.

**Independent Test**: Sample the foreground canvas in the perimeter band and the card interior just after contact and at rest: outline/edge light is visible and grows around the perimeter, while any surface wash is brief and bounded (interior electric pixels return near their resting low level between contacts and the artwork remains readable).

**Acceptance Scenarios**:

1. **Given** any hit contact, **When** 0–0.35 s after contact elapses, **Then** a low-alpha blue-white wash sweeps across the card face from the beam side with `screen` blending and fades completely; it never persists or replaces artwork.
2. **Given** the capture has started, **When** a frame is drawn, **Then** a restrained outline tracer runs around the live card perimeter and the already-captured portion glows brighter (100% bright at final grip).
3. **Given** all effects, **When** the diff and DOM are reviewed, **Then** no card artwork, image source, `CardFinish` layer, `[data-card-lighting]` overlay, frame style, wording or tier ring is changed.

---

### User Story 5 — Decisive final capture, tracked flip and transfer into the aftermath (Priority: P1)

At the final hit, the plasma seizes the whole card: a contact flare, tightening grip rings, all grip sites latched and the core pulled against the card; the card kicks and then is thrown through the existing 3D flip while the outline, hooks and tethers follow its real movement, scale and projected width. When the flip lands, the grip releases into the revealed card and the existing molten/electrical aftermath.

**Why this priority**: The final capture and flip is the emotional peak and must feel connected to the energy that caused it.

**Independent Test**: Sample the final hit and flip: all grip sites are active before the throw, foreground electric pixels stay near the moving/projected card box through mid-flip, the flip reaches 180° and the existing reveal stage appears at the unchanged time; post-flip sampling passes the existing electric/molten thresholds and a short transfer effect is present near card edges right after the reveal.

**Acceptance Scenarios**:

1. **Given** the final hit starts, **When** the beam reaches final contact at `finalHitStart + 0.4`, **Then** the card's existing final impact kick runs, the grip reaches 100% by the flip start (0.6 s), tightening rings collapse onto the card and the plasma core pulls toward it.
2. **Given** the flip runs from 0.6 s to 1.8 s, **When** the card lifts, scales, tumbles and rotates to 180°, **Then** the capture outline/hooks/tethers are drawn from the live card frame and the projected flip width each frame, and the beam/ring remain attached to the card centre until flip end.
3. **Given** flip end at `finalHitStart + 1.8`, **When** the post-flip pass starts, **Then** a short blue-white release/transfer (≤0.6 s) drains the captured outline into the revealed card edges while the existing `drawMoltenBurnout` flows, pools, drips, metal arcs and electric aftermath run unchanged for 4.2 s; all pre-existing thresholds still pass.
4. **Given** any tier, **When** the reveal ends, **Then** all canvases are removed, overlays are back below 0.1, storage is written once, no page errors occur and reduced motion still mounts zero canvases.

---

### User Story 6 — Audio that builds, hits and latches in sync (Priority: P1)

Impacts have crisp onsets on the contact moment, the growing plasma is audible as building energy and tension, the final latch clicks on contact and again at the pull into the flip, the flip discharge swell lands with the turn/reveal, the reveal snap lands at flip end, and existing tier-specific reveal cues, hit counts and volumes remain.

**Why this priority**: Audio is half of the physical contact and capture feel; the current schedule misaligns key transients.

**Independent Test**: Inspect the decoded envelope measurements and instrumented Web Audio schedule: each impact onset is scheduled at `contact - 0.02` with the source's onset seek so it becomes audible right at contact; the final lock is scheduled at `contact - 0.04` so its second click lands at flip start; the discharge swell and reveal snap peaks fall on flip end; a sustained plasma-charge bed ramps from reveal start to the final contact and fades out through the flip; all existing sound files/cues and Howl volumes stay.

**Acceptance Scenarios**:

1. **Given** Standard, Premium or Flagship, **When** the draw runs, **Then** a local, licensed, professionally recorded plasma-charge bed starts at reveal start, rises in gain until final contact (tier-scaled peak), holds through the latch and fades out around flip end, through the existing Web Audio scheduler and Howler fallback.
2. **Given** any non-final hit, **When** the schedule is inspected, **Then** the impact cue starts 0.02 s before contact at its measured onset seek and the card shake follows 0.03 s before contact, with the existing escalating volumes.
3. **Given** the final hit, **When** the schedule is inspected, **Then** the final lock starts 0.04 s before contact (two clicks at contact and flip start), the final discharge starts at flip start with the measured swell landing near flip end/reveal, the reveal snap peak lands at flip end, the existing flickers and post-flip arc remain, and every cue uses the authored local file.
4. **Given** the diff, **When** audio is reviewed, **Then** no synthetic/procedural audio, hotlinked asset, new audio system or new dependency is added; the new cue is bundled locally with documented provider, title, ID, URL, licence and edits.

---

### User Story 7 — Guarded, tested, performance-bounded delivery (Priority: P2)

Existing structure and browser tests stay green with updated/added coverage, and the production build stays below 495 MiB.

**Why this priority**: The refinement must not regress Spec 327/328 guarantees or delivery limits.

**Independent Test**: Run focused Vitest guards, the full production Lucky Card reveal Playwright spec on desktop/mobile-390/mobile-412 with new capture and audio-sync tests, TypeScript, Prettier, clean production build size, frame review at all key moments for all tiers, and `./freebuff-verify.sh --pre-submit`.

**Acceptance Scenarios**:

1. **Given** the refined component, **When** structural guards run, **Then** all Spec 327/328 contracts remain pinned and a new plasma-capture contract pins the new helpers, site progression, live-frame tracking, wash bounds, unchanged timings/artwork/sequence and audio sync offsets.
2. **Given** a production build, **When** the reveal Playwright spec runs, **Then** existing tests and new capture/audio-scheduling tests pass on all three projects without weaker thresholds.
3. **Given** the full diff, **When** reviewed, **Then** only the reveal component, reveal tests, new local audio asset/source documentation, Spec Kit artifacts, evidence and Memory Bank change; build output is strictly below 495 MiB.

---

### Edge Cases

- Reduced motion: no canvases, no 2D contexts, no capture animation; existing synchronous reveal and storage behavior unchanged.
- Canvas 2D unavailable/authored draw exception/context loss: new helpers run only inside the existing guarded frame body; failure paths unchanged.
- Low-detail profile (`particleScale < 0.9`): fewer filaments/tendrils and fewer path segments; the core, latched hooks, outline tracer and final grip remain present.
- Card lifted/scaled/turned: capture frame uses `readCardMetrics` + `readProjectedCardWidth`; edge-on mid-flip collapses the outline/hooks to the projected body width.
- Card off-centre or scrolled: all pre-flip and post-flip capture geometry uses live viewport coordinates.
- Background tab: no new timer or clock; frame loop stops and deadline reconciliation stays authoritative.
- Repeated/interrupted draw: all state is derived from `particlesRef`/elapsed and canvas is cleared each frame; audio stop loops include the new cue.
- Unrecognized tier fallback: existing legacy audio path and standard visual fallback remain; new cue failure does not silence other cues.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Plasma gathering MUST be painted continuously from reveal start through flip end: a bright pulsing core, flowing orbital filaments and probing tendrils around the live card box, scaling with gather progress, tier power and existing detail.
- **FR-002**: Each non-final strike MUST approach from its screen corner and first touch the live card perimeter at the existing contact time (hitStart + 0.4 s), with the wrap ring/currents using the card's live box and an oval that hugs the perimeter.
- **FR-003**: Existing non-final and final Motion keyframes, timings, hit counts and directional reactions MUST remain unchanged.
- **FR-004**: Capture attachment sites (12 ordered corner/edge sites) MUST latch progressively with completed hits and current wrap progress, persist across hits, follow the live card perimeter each frame, draw hooks/coils, contact glints and taut tethers to a beam-side plasma core, and reach 100% by the final flip start.
- **FR-005**: A controlled outline light MUST run around the live card perimeter, brighter over the captured portion and 100% at final grip; illuminated edges remain directional; a brief bounded screen-blended wash MAY cross the face for ≤0.35 s after contact (stronger/longer ≤0.8 s during final grip) without changing artwork.
- **FR-006**: Final capture MUST add latch/tighten visuals (contact flare, constriction rings collapsing onto the card, core pull, all sites gripped) at final contact→flip, and all connections MUST track live centre, scale, height and projected flip width through the throw and 180° flip.
- **FR-007**: The post-flip transfer MUST render a short (≤0.6 s) blue-white release/absorb effect on the revealed card edges while the existing `drawMoltenBurnout` aftermath and 4.2 s window run unchanged.
- **FR-008**: Audio impacts MUST land their measured onset on the contact moment; card shake follows contact; final lock clicks land on contact and flip start; final discharge swell lands with flip end; reveal snap peak lands at flip end; existing cue files/volumes/flickers/post-flip arc stay.
- **FR-009**: A sustained, local, licensed, professionally recorded plasma-charge cue MUST start at reveal start, ramp gain to a tier-scaled peak at final contact, hold through latch and fade out around flip end in both the Web Audio and Howler fallback paths; no synthetic/procedural audio or hotlink is allowed.
- **FR-010**: No new renderer, dependency, animation clock, timeline, preloader, resource registry, audio system, route, DOM lighting marker, artwork or wording change is allowed.
- **FR-011**: Structural guards and real-flow Playwright tests (desktop 1440×900, mobile-390, mobile-412) MUST cover gather, live-card contact/reaction tracking, progressive persistent attachments, bounded wash/readability, final grip→flip tracking, post-flip transfer/aftermath thresholds, audio schedule sync, reduced motion and cleanup; existing assertions/thresholds remain.
- **FR-012**: Prettier, `tsc --noEmit`, production build strictly below 495 MiB, production Playwright suites, `./freebuff-verify.sh --pre-submit`, Spec Kit artifacts, evidence and Memory Bank updates MUST be completed.

### Key Entities

- **Capture frame**: live card viewport metrics `{cx, cy, w, h}` plus projected flip width/ratio derived each rendered frame from `cardRef`/`cardFlipRef`.
- **Capture site**: one of 12 normalized perimeter positions taken clockwise from the top-left corner; `captureLevel * 12 - index` gives each site's grip weight.
- **Capture level**: `(completedHits + smoothstep(0.26, 0.52, hitLocalTime)) / totalHits`, clamped 0–1; drives site latches, perimeter thread and core pull.
- **Plasma core**: beam-side mass derived from the live frame and the active beam corner; source of tethers and filaments.
- **Audio schedule**: Web Audio/Howler cue delays, seeks, gains and fades derived from `HIT_CONTACT_OFFSET`, `FINAL_FLIP_TIME`, `FINAL_FLIP_DURATION` and measured asset envelopes.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Real production browser sampling shows plasma energy painted before the first contact and persisting between hits; progressive perimeter capture increases across hits; interior artwork wash stays bounded and clears.
- **SC-002**: At contact the card's directional knock is unchanged and the canvas capture/hook geometry tracks the live card box (within tolerance) across knock/rebound/flip.
- **SC-003**: Final grip reaches 100% before the flip; foreground electric pixels remain near the card through mid-flip; flip reaches 180° and the reveal stage appears at the unchanged time; existing post-flip electric/metal/painted thresholds pass.
- **SC-004**: Instrumented Web Audio schedule confirms impact/latch/discharge/snap offsets against the existing contact/flip milestones and the plasma-charge ramp; existing cue URLs/volumes stay; the new cue is documented and local.
- **SC-005**: Full reveal Playwright spec (existing + new tests) passes on desktop, mobile-390 and mobile-412 against a production build; focused Vitest, TypeScript, Prettier, clean build < 495 MiB and `./freebuff-verify.sh --pre-submit` pass.
- **SC-006**: Frame captures at gathering, each strike/contact, progressive grip, final latch, mid-flip and completed tier reveal show the intended connected cinematic event with readable artwork for all three tiers on desktop and mobile.

## Assumptions

- `11253.mp4` is not available in the workspace; implementation uses the owner's written direction, current live `/reveal`, current code and existing assets.
- Existing `standard_*.mp3` files are professionally produced Mixkit assets already bundled and licensed; the new plasma-charge cue uses a Mixkit Sound Effects Free License recording bundled locally with attribution metadata.
- Existing reveal timings, completion lifecycle and tier hit counts are authoritative; audio schedule offsets and Canvas drawing may be refined without changing those milestones.
