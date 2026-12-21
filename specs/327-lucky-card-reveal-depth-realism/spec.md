# Feature Specification: Lucky Card Reveal physical depth and realism

**Feature Branch**: `freebuff/dcff6c24c259bbd95ddebe87`

**Created**: 2026-12-20

**Status**: In progress

**Input**: Owner creative direction (2026-12-20): give Lucky Card Reveal more physical depth, dimensionality and realism using only the existing Canvas 2D and CSS/Motion architecture. Improve card thickness and perspective during the flip, directional lighting, shadows, reflections and depth separation, natural physical reactions to electrical impacts, environmental lighting that connects the effects to the card, more realistic electrical discharges and molten-metal interaction, and spatial layering of foreground, card and background. Keep every card front and back artwork completely untouched. Do not introduce a new renderer or rebuild the card experience; do not confuse realism with more glow or more particles.

## Context and live audit findings

The current reveal (Spec 323 baseline in `app/lucky-card-reveal.js`) is a two-pass Canvas 2D sequence around one CSS 3D flip card:

- **Card body.** Both faces sit on the same plane inside `cardFlipRef`; there is no thickness, so the card becomes a paper-thin sheet edge-on mid-flip. The flip container has `preserve-3d`, but the intermediate wrapper has no perspective of its own, and nothing shades either face as it turns away from the viewer.
- **Lighting and shadows.** Card elevation is only a `shadow-2xl` plus `cardPolishFrameStyle`. The card never casts a reacting lift shadow when it jumps, and nothing reflects the tier accent or the effects on the floor. The stage palette is fixed; nothing on the card face reacts to the beam side or to the molten pool below it.
- **Electrical discharges.** Every bolt is a chain of constant-width round strokes with the same core on the background and foreground canvases, so the two planes read at the same distance. Branches are uniform rather than tapering to tips.
- **Physical impact reactions.** Card impacts use fixed symmetric shake keyframes (`x: [-8, 8, -4, 4, 0]`, `rotateZ: [-1.5, 1.5, ...]`) regardless of which corner the beam comes from, so the hit reads as a generic wobble instead of a directional force.
- **Environmental lighting.** The background canvas paints a centered glow only; the beam side of the backdrop and the floor under the card do not receive the strike's light, and the card edges receive no rim light from the beam or from the molten pool. Rear and front arcs share the same geometry and intensity, so foreground/card/background planes are weakly separated.
- **Electrical/molten interaction.** The electrical aftermath and the molten metal are drawn as independent systems: arcs never attach to metal, metal never shows plasma-lit highlights, and no local re-ignition flare marks where a discharge meets liquid metal.
- **Guardrails found.** `__tests__/lucky-card-reveal-presentation.test.js` pins the exact import list, the two `<CardFinish>` usages, the `cardPolishFrameStyle` regex, the tier ring box-shadow string, the stage `entranceMotion` calls and the exact canvas calls `material.rimFlows.forEach(drawRimFlow)`, `drawPoolBand(material.pools)` and `material.drips.forEach(drawDrip)`. `tests/visual/lucky-card-reveal-vfx.spec.ts` samples canvas pixels at ~1.9 s and ~2.25 s post-flip (background electric > 50, foreground electric > 60, foreground metal > 180, foreground painted > 350), layer z-index/blend, once-only storage and all fallback paths. All of these stay valid.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Card body thickness and dimensional flip (Priority: P1)

While the card flips, the visitor sees a real card body: foil rims and a paper core edge catch the light as the card turns, one face darkens as it rotates away, and the other face arrives catching the light. The card fronts and backs keep their existing artwork, frames, finish layers and flip timing.

**Why this priority**: Card thickness and face shading are the strongest missing physical cues during the hero flip moment.

**Independent Test**: Trigger a real draw and sample the DOM during charging: the flip container has a thickness stack of edge slices with distinct `translateZ` offsets inside a `preserve-3d` context, both art faces keep `backface-visibility: hidden`, and face-shading overlays reach a visible opacity during the rotation before returning to zero.

**Acceptance Scenarios**:

1. **Given** any tier is drawing, **When** the card is mounted, **Then** a `data-card-edge="stack"` layer with seven slices spans an 8 px card body between the back face (`translateZ(+4px)`) and the mirrored front face (`rotateY(180deg) translateZ(+4px)`), with the two outer slices rendered as tier-tinted foil rims and the inner slices as a lit paper core.
2. **Given** the final flip runs, **When** the card rotates from back to front, **Then** a back-face shade and a front-face shade ramp from 0 to visible and back to 0 within the existing 1.2 s flip window, so each face darkens while turning away and brightens as it arrives.
3. **Given** the card image elements and finish layers, **When** the diff is reviewed, **Then** neither card artwork source, neither `<picture>` block, `CardFinish`, the gloss/specular/bevel layers, the tier ring or the card frames' border are changed.

---

### User Story 2 — Directional lighting, realistic shadows and reflections (Priority: P1)

The card reads as a lit physical object in a space: the beam's corner decides which card edge and which side of the scene is lit, the card casts a contact shadow that lifts and returns with the jump, and a soft tier-tinted reflection sits below the revealed card on the floor.

**Why this priority**: Directional light and grounding shadows are what make flat elements read as physical objects occupying depth.

**Independent Test**: Run the real flow and read the computed styles: the resting contact shadow is visible, its opacity and horizontal scale drop while the card jumps during the flip and return afterwards; the front/back plasma overlays peak during the final charge and flip; the revealed state shows the tier reflection element with matching color; the card's shadow stack keeps directional darkening.

**Acceptance Scenarios**:

1. **Given** any tier, **When** the final charge and flip play, **Then** the card-face plasma overlay, lit from the real final-beam corner for that tier (Standard left-middle, Premium right-top, Flagship left-bottom), reaches a visible opacity and fades to 0 shortly after the flip ends.
2. **Given** the final flip throw, **When** the card jumps upward, **Then** the contact shadow shrinks horizontally and fades, then returns to rest as the card settles, with the same 1.2 s flip timing.
3. **Given** the card is revealed, **When** the stage settles, **Then** a soft tier-metal reflection sits on the floor below the card without covering the card or the controls.
4. **Given** reduced motion, **When** the visitor draws, **Then** no lighting overlay stays visible, the static shadow and reflection still ground the card, and the reveal completes as before.

---

### User Story 3 — Natural physical reactions to electrical impacts (Priority: P1)

Each hit knocks the card away from the beam's real corner and then pulls it toward the beam while it resists, with damped oscillation and 3D tilt instead of a symmetric wobble. Flash, impact and settle timings stay on the existing contact and flip milestones.

**Why this priority**: Directional, damped reactions link cause and effect so the hits feel like physical forces.

**Independent Test**: Inspect the source contract and the real browser run: non-final hit keyframes derive their knock direction from each hit's beam corner, the final impact kicks away from the final beam corner and resets on the throw, and contact/flip timings (`HIT_DURATION`, `HIT_CONTACT_OFFSET`, `FINAL_FLIP_TIME`, `FINAL_FLIP_DURATION`) are unchanged.

**Acceptance Scenarios**:

1. **Given** a non-final hit, **When** contact occurs at `hitStart + HIT_CONTACT_OFFSET` (0.4 s), **Then** the card is pushed away from that hit's beam corner with a damped rebound, a torque tilt and a residual pull/tremor toward the beam, ending back at rest before the next hit.
2. **Given** the final hit, **When** contact occurs, **Then** the impact kick is directed away from the final beam corner (including upward when the final beam origin is below the card) and includes a slight 3D tilt, the throw resets horizontal offset and tilt, and the throw, settle, drift and flip keyframes keep their exact `at` times and durations.
3. **Given** reduced motion, **When** the visitor draws, **Then** no impact sequence runs and the card reveals statically.

---

### User Story 4 — Environmental lighting connecting effects to card and scene (Priority: P1)

While a beam strikes, the card edges facing the beam catch blue-white rim light, the backdrop on the beam side receives a directional halo, and an elliptical pool of light falls on the floor beneath the card. After the flip, the molten pool lights the card bottom with a warm tier-colored spill and a lit lower rim.

**Why this priority**: Shared directional light between the effect, the card and its surroundings is the main cue that they occupy one physical scene.

**Independent Test**: Sample real foreground/background canvas pixels during charging and post-flip and read the DOM overlay states: struck frames paint light around the card edges on the foreground canvas and on the beam side plus floor of the background canvas, and the front molten overlay peaks during the runoff then returns to zero.

**Acceptance Scenarios**:

1. **Given** an active strike, **When** contact approaches and holds, **Then** the foreground canvas draws a directional rounded rim light on the card border that is brightest on the side facing the beam origin and fades to the far side, following the card's current viewport box and its projected body width while the card turns edge-on.
2. **Given** an active strike, **When** the beam contacts the card, **Then** the background canvas paints a directional halo on the beam side and an elliptical floor pool under the card, both bounded around the card and fading after release.
3. **Given** the post-flip runoff, **When** the molten pool gathers, **Then** the card bottom receives a bounded tier-colored light spill and a lower edge rim on the foreground canvas, mirrored by a DOM under-light overlay that peaks around 2 s and returns to 0 by 4.2 s.

---

### User Story 5 — Realistic discharges, molten-metal interaction and spatial layering (Priority: P1)

Electrical channels taper and concentrate into a white-hot core like real plasma, foreground arcs read closer and crisper than softer background arcs, and the blue-white electrical aftermath visibly interacts with the tier-colored molten metal: arcs attach to the metal surface with local re-ignition glints, metal catches plasma highlights, and the floor reflects the tier glow.

**Why this priority**: Realistic discharge shape, depth separation and cross-material interaction make the two systems feel physically present in the same space.

**Independent Test**: Run the production Playwright spec: post-flip sampling still finds blue-white electricity on both canvases and tier metal on the foreground canvas; source guards confirm tapered ribbon passes, rear-arc depth transform, metal arc attachment, re-ignition flare, metal plasma highlight and floor reflection. Frame review confirms the layering and interaction.

**Acceptance Scenarios**:

1. **Given** any electrical stroke, **When** it is drawn, **Then** it is rendered as a tapered ribbon channel with layered outer glow, blue body, hot core and narrow white filament instead of constant-width strokes, and tips narrow toward their ends.
2. **Given** the post-flip arcs, **When** rear and front arcs are active together, **Then** rear arcs are slightly scaled and offset behind the card with wider, softer, core-less strokes and dimmer sparks, while front arcs stay crisp with a hot core and a contact glint where they attach to the card edge.
3. **Given** the molten stage overlaps the electrical aftermath, **When** the metal and electricity coexist, **Then** three to six tier-scaled metal arcs bridge metal anchor points with a blue-white channel, a white/cyan contact glint and a local tier-metal re-ignition glow; side ribbons and pool highlights carry a plasma-lit glint that fades with the electrical energy.
4. **Given** the background metal layer, **When** the pool gathers, **Then** an elliptical tier-colored floor reflection pool appears beneath the card and fades with the molten material.
5. **Given** all changes, **When** the tier pixel checks run, **Then** background electric > 50, foreground electric > 60, foreground metal > 180 and foreground painted > 350 remain satisfied on desktop and both mobile projects, and the blue-white electrical identity and tier metal palettes are unchanged.

---

### User Story 6 — Guards, QA and preserved behaviour (Priority: P2)

Existing structural, lifecycle, audio and QA contracts stay green, a new real-flow browser test protects the depth features, and no runtime behaviour outside presentation changes.

**Why this priority**: The refinement must not regress the Spec 323 lifecycle, audio, storage, accessibility, selection or artwork guarantees.

**Independent Test**: Run focused Vitest guards, a new Playwright depth test on all three projects, the existing full Lucky Card reveal spec, TypeScript, Prettier, a clean production build under 495 MiB, and `./freebuff-verify.sh --pre-submit`.

**Acceptance Scenarios**:

1. **Given** the refined component, **When** focused structural guards run, **Then** all existing presentation/tier/audio/capability guards pass and a new depth contract block pins the thickness stack, lighting overlays, directional lighting helper, tapered discharges, metal arcing/floor reflection and unchanged timings and imports.
2. **Given** the production build, **When** the Lucky Card reveal Playwright spec runs, **Then** a new depth test passes on desktop 1440×900, mobile-390 and mobile-412 alongside every existing tier, fallback, audio and visibility test.
3. **Given** the full diff, **When** it is reviewed, **Then** card data, selection, weighting, storage, wording, sharing, navigation, audio files/cues/scheduling, dependencies, renderer, preloader and timelines are unchanged, and the production output stays strictly below 495 MiB.

---

### User Story 7 — Focused regression coverage and shared lighting definitions (Priority: P2)

Browser tests protect the depth work against reduced-motion leaks, replay state leaks and per-tier lighting/geometry drift across Standard, Premium and Flagship, while genuinely shared DOM/Canvas lighting definitions live in named constants without changing any rendered value or timing.

**Why this priority**: The original PR review found per-tier errors that only real browser rendering could catch, and duplicated lighting literals make those errors easy to reintroduce.

**Independent Test**: Run the extended production Playwright reveal spec on desktop and both mobile projects, plus the updated structural guards: reduced motion exercises all five overlays as disabled with no canvas created or 2D context requested, a next-day replay resets the reveal and completes a new draw, each tier proves its rendered geometry, plasma gradient angle and final-impact kick, and shared constants produce identical computed CSS/Canvas values.

**Acceptance Scenarios**:

1. **Given** reduced motion is emulated, **When** the visitor draws, **Then** all five `[data-card-lighting]` overlays exist with computed opacity `<= 0.01` and never rise during the observation window, zero canvases are added and zero 2D contexts are requested after the click, and the static contact shadow and tier reflection ground the revealed card.
2. **Given** a completed Standard reveal stored for yesterday, **When** the page reloads and the visitor draws again, **Then** the page mounts at a clean baseline (draw button visible, no stage/reflection/canvas, five overlays at `<= 0.01`, card and flip transforms at rest) and the second Premium draw completes a full reveal with depth peaks, final 180° flip, reflection, replaced daily record, appended collection entry, one collection event and no page errors.
3. **Given** each tier is drawing, **When** the browser renders the card, **Then** the seven-slice thickness stack, `preserve-3d`, `1100px` perspective, five overlays covering the card with expected blend modes, and contact-shadow placement are verified from computed styles and rects; both plasma face gradients use the tier's screen-space angle (Standard 90°, Premium 225°, Flagship 45°) with identical stops; and rAF samples in the 200 ms before the flip prove the rendered final-impact kick direction (Standard +x/+y/+rotateY, Premium -x/+y/-rotateY, Flagship +x/-y/+rotateY).
4. **Given** any tier completes, **When** the reveal settles, **Then** all five lighting overlays return to `< 0.1` and the revealed tier reflection sits centered below the card.
5. **Given** the shared lighting constants, **When** the component renders and runs, **Then** the DOM plasma gradient text and Canvas palette values are byte-identical to the previous implementation, the shared overlay style, floor ellipse squash, lighting keyframes and post-flip fade offsets are used by both DOM and Canvas consumers where shared, and no card artwork, tier identity, timing or animation aesthetic changes.

---

### Edge Cases

- Reduced motion: edge slices, resting shadow and tier reflection render statically; all lighting overlays stay at opacity 0; no RAF or canvas loop starts.
- Canvas 2D unavailable, context lost or a draw helper throws: the existing fail-open path is untouched; new canvas helpers only run inside the guarded frame body.
- The revealed countdown and page scroll move the card: the post-flip molten light, metal and arcs use `postFlipMetrics` each frame like the existing metal; pre-flip rim lighting follows the card's current viewport box for shake and tilt and narrows with the projected card-body width while the flip turns the card edge-on, without changing the strike aim.
- Repeated or interrupted draw: the initial prep resets every animated card property (`x`, `y`, `scale`, `rotateX`, `rotateY`, `rotateZ`, `opacity`, `filter`), the flip `rotateY`, every lighting overlay opacity and the contact-shadow transform/opacity before new keyframes run, and both plasma overlays finish at 0.
- Tab hidden/shown: deadline reconciliation is untouched; Motion overlays only run with the sequence.
- Low-detail graphics profile (`particleScale < 0.9`): electrical, molten and metal-arc counts scale down with the existing `detail` factor; the narrative (tapered arcs, pool, drip, floor reflection, at least two metal arcs) stays present.
- Mobile viewports: all new lighting shapes are bounded to the card vicinity and viewport; no horizontal overflow or new interactive targets are introduced.
- `coast-to-coast-tale` keeps its authored frame; the lighting overlays, edge stack, shadow and reflection apply to it too.
- Strict Mode and repeated teardown: refs point to mounted or null elements; sequence pushes guard `if (ref.current)`.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The flip card MUST render a physical body between its faces: an edge stack (`data-card-edge="stack"`, `data-card-thickness`) of seven slices spanning 8 px, outer slices as tier-tinted foil rims, inner slices as a lit paper core, with the back face at `translateZ(+4px)` and the front face at `rotateY(180deg) translateZ(+4px)` inside the existing `preserve-3d` flip container that gains its own perspective.
- **FR-002**: Card fronts, backs, artwork sources, `<picture>` blocks, `CardFinish`, gloss/specular/bevel layers, tier ring string and frame border MUST remain unchanged; `cardPolishFrameStyle` may only gain directional shadow depth.
- **FR-003**: Back and front face shade overlays MUST ramp from 0 to visible and back to 0 across the existing 1.2 s flip window, moving with each face.
- **FR-004**: A contact shadow (`data-card-shadow="contact"`) MUST be visible at rest, shrink horizontally and fade while the card jumps during the flip, and return to rest within the flip window; a revealed tier-tinted floor reflection (`data-card-reflection`) MUST sit below the card and honour reduced motion.
- **FR-005**: Directional plasma light overlays (`data-card-lighting="back-plasma"` and `front-plasma`), colored blue-white and angled from the real final-beam corner per tier in the same screen-space direction on both faces, MUST animate on the existing final-contact → flip → post-flip timeline and each finish at 0.
- **FR-006**: A warm tier-metal under-light overlay (`data-card-lighting="front-molten"`) MUST peak during the molten stage and return to 0 within the existing 4.2 s post-flip window, using the tier metal palette.
- **FR-007**: Non-final hit reactions MUST push the card away from that hit's beam corner with damped rebound, torque/3D tilt and a residual pull/tremor toward the beam, and settle to rest; the final impact MUST kick away from the final beam corner (including upward when that corner is below the card) with slight 3D tilt, and the throw, settle, drift and flip entries MUST keep their exact `at` times, durations and easings.
- **FR-008**: Every electrical stroke MUST be drawn as a tapered ribbon channel with layered outer glow, blue body, hot core and white filament passes using the existing blue-white `ELECTRIC` palette; branches taper toward their tips.
- **FR-009**: During strikes, the foreground canvas MUST draw a directional card-border rim light toward the beam origin following the card's current viewport box and projected body width through the flip, and the background canvas MUST draw a beam-side halo and an elliptical floor light pool, all bounded around the card and fading after release.
- **FR-010**: Post-flip rear arcs and sparks MUST read farther away (slight scale/offset, wider softer core-less strokes, lower alpha) than near arcs (crisp core, attachment glint), preserving the existing background/foreground layer roles.
- **FR-011**: The molten aftermath MUST include tier-scaled electric-to-metal arcs (three Standard, five Premium, six Flagship; three on condensed detail) attached to existing metal anchors with a blue-white channel, contact glint and local tier-metal re-ignition glow, plasma-lit glints on molten ribbons and pools, a bounded warm spill and lower rim on the card bottom, and an elliptical tier-colored floor reflection pool on the background pass.
- **FR-012**: All changes MUST remain inside `app/lucky-card-reveal.js` runtime code plus tests and Spec Kit/Memory Bank records; no new renderer, dependency, preloader, timeline, route, asset or global stylesheet rule is allowed.
- **FR-013**: The refinement MUST preserve selection, weighting, anti-repeat, daily/collection storage, wording, sharing, navigation, audio files/cues/scheduling, lifecycle fallbacks, accessibility and reduced-motion behaviour.
- **FR-014**: Structural guards MUST pin the new depth contract, and a new real-flow Playwright test MUST verify the thickness stack, perspective, face shading, contact shadow lift, plasma/molten overlays, tier reflection and clean completion on desktop and both mobile projects.
- **FR-015**: Changed supported files MUST pass Prettier; `tsc --noEmit` MUST pass; the production build MUST be strictly below 495 MiB; `./freebuff-verify.sh --pre-submit` MUST pass; Spec Kit artifacts, evidence and Memory Bank MUST be updated.
- **FR-016**: Reduced-motion browser coverage MUST prove all five lighting overlays stay disabled (`<= 0.01` computed opacity and never rising), no canvas element is added and no 2D context is requested after the draw, the static shadow/reflection remain, and the reveal completes once.
- **FR-017**: Replay browser coverage MUST prove that a stored previous-day reveal resets on reload (no stage, reflection or canvas; overlays disabled; card and flip transforms at rest; draw button available) and that the second draw produces a complete reveal with depth peaks, final 180° flip, reflection, replaced daily storage, appended collection and no errors. The test must state that the supported next-day flow is used because the UI has no in-place redraw before the stored date rolls over.
- **FR-018**: Three-tier browser coverage MUST verify actual rendered geometry (seven edge slices, thickness/perspective, both backface-hidden faces, five overlays covering the card with expected blend modes, contact-shadow placement), the rendered plasma gradient angle and identical stops on both faces (Standard 90°, Premium 225°, Flagship 45°), the rendered final-impact kick direction from rAF samples before the flip (Standard `+x/+y/+rotateY`, Premium `-x/+y/-rotateY`, Flagship `+x/-y/+rotateY`), final overlay opacities `< 0.1` and reflection placement after completion.
- **FR-019**: Shared lighting definitions MUST be consolidated only where genuinely shared: module-level `ELECTRIC` palette feeding the DOM plasma gradient stops and Canvas stops, shared blue RGB literal, `CARD_LIGHT_OVERLAY_STYLE`/base overlay style, `LIGHT_FLOOR_ELLIPSE_SQUASH`, `CARD_LIGHTING_KEYFRAMES` and `CARD_LIGHTING_FADE_AFTER_FLIP`. Computed DOM strings, Canvas colors, timings and animation aesthetics MUST remain identical.

### Key Entities

- **Card edge slice**: derived presentation style per slice index (translateZ, foil rim or paper core gradient). Not persisted.
- **Beam light direction**: per-tier final beam origin (−1/0/1 on each axis), knock direction and the screen-space gradient angle shared by both faces (the front face's own `rotateY(180deg)` and the container's final `rotateY(180deg)` cancel, so the revealed front is not mirrored). Pure function of tier.
- **Lighting overlay refs**: `cardShadowRef`, `backShadeRef`, `frontShadeRef`, `backPlasmaRef`, `plasmaLightRef`, `moltenLightRef`; animated only by the existing `useAnimate` sequence.
- **Molten arc link**: seeded normalized metal anchor pair with delay, duration, flicker and width; consumed only by the foreground pass of `drawMoltenBurnout`.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Real browser sampling shows seven edge slices with seven distinct computed transforms, `preserve-3d` on the flip container, hidden backfaces on both faces, and the contact shadow opacity dropping by at least 0.1 during the flip while face shades and plasma overlays exceed 0.4 opacity.
- **SC-002**: After completion the front molten overlay and back plasma overlay opacities are below 0.1, the tier reflection element exists, both canvases are removed and storage is written once, with no page errors.
- **SC-003**: The full Lucky Card reveal Playwright spec (existing 11 tests plus the new depth test) passes in the desktop, mobile-390 and mobile-412 projects against a production build, including the unchanged electric/metal pixel thresholds.
- **SC-004**: Focused Vitest guards pass, `tsc --noEmit` passes, Prettier check passes on changed supported files, the production build size is measured below 495 MiB, and `./freebuff-verify.sh --pre-submit` passes.
- **SC-005**: Frame captures of the real reveal show the visible card edge during the flip, directional card/floor lighting and metal-attached arcs without card artwork changes.
- **SC-006**: The reduced-motion browser test proves all five overlays are disabled (`<= 0.01`), zero canvas additions and zero 2D context requests occur, and the static shadow/reflection stay present.
- **SC-007**: The replay browser test proves the previous-day reset baseline and a complete second reveal on the production build across desktop and both mobile projects.
- **SC-008**: The per-tier browser checks pass for Standard, Premium and Flagship on desktop and both mobile projects, including rendered geometry, plasma angles, kick direction, final overlay return and reflection placement.
- **SC-009**: Structural guards pass with shared lighting constants pinned and no weakened prior assertions; Prettier, focused Vitest, TypeScript, production build size, Playwright and `freebuff-verify.sh --pre-submit` pass.

## Assumptions

- The Windows-style card edge slices plus faces' `translateZ` offsets are enough to read as thickness without a WebGL or new renderer.
- Motion's existing `animate(sequence)` with absolute `at` positions can drive new overlay opacity/shadow keyframes without changing timings or adding a timeline.
- The extra DOM layers (seven slices, two shadows/reflections, five overlays) remain within the existing budget and below the 495 MiB production limit.
- Per-project Playwright shard weights from the last green CI run remain the recorded source; the new test lives in the already-registered `lucky-card-reveal-vfx.spec.ts` so impact mapping and scheduling need no new entries.
