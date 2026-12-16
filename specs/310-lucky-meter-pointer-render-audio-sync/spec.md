# Feature Specification: Lucky Meter fixed maple-leaf pointer, dimensional polish and tier-accurate audio

**Feature Branch**: `freebuff/e02fb01c09bb4fce1a5b9d89`

**Created**: 2026-12-16

**Status**: Implemented — local verification complete; prepared for PR review; audio previews supplied, subjective listening and physical-device checks unverified

**Input**: Owner direction (2026-12-16): restore the fixed gold maple-leaf pointer with its curved supporting arm at 7:30 in the production Three.js Lucky Meter scene and keep the CSS fallback consistent; make the rendered meter crisp, dimensional and premium without changing layout, palettes or thresholds; separate the Meteor Shower sound from lightning; make lightning immediate and thunder delayed by distance; make firework bursts crisp, the finale layered and the willow crackle bounded by the last visible spark; remove audio gaps, early sounds, overlapping impacts, clipping and sounds that outlast their effects; extend tests across all three tiers; deliver reviewable evidence and a non-draft PR.

## Context

The Lucky Meter is one Three.js scene (`components/LuckyMeterStage.jsx` + `app/lib/lucky-meter/meter-scene.js`) with a Canvas 2D leaf arrival, a WebGL cosmic event engine, and a Howler/Web Audio cue map (`app/lib/lucky-meter/audio.js` + `event-audio.js`). This task builds on Specs 164, 217, 304 and 306 without adding a renderer, preloader, clock, audio system or dependency.

Observed problems addressed:

- The production scene had a pouring spout but no fixed maple-leaf pointer or curved arm; the CSS fallback and the layout data were the only places that still described a pointer.
- Environment lighting, materials, glass, reflections and selected-chamber contrast read flat and washed out.
- Meteor Shower reused the generic cinematic impact recording and had no sizzle/burn separation; lightning used a slow swell instead of an immediate arc; thunder was capped to two rumbles; firework pops, silver bursts and the willow crackle used full recordings that started late or rang for seconds after the visible effect; the finale mix and overlapping impact layers could clip; finale launch cues were queued outside the painted frame.

## User Scenarios & Testing

### User Story 1 — Fixed gold maple-leaf pointer with its curved arm (Priority: P1)

A visitor sees a gold maple-leaf pointer on a curved supporting arm fixed at 7:30 in both the live Three.js scene and the CSS fallback. The leaf is outside the wheel rim on the 225° ray, the selected chamber sits beneath it, and the central decorative leaf stays intact.

**Independent Test**: Run the layout, dimensional-renderer, stage and browser checks. The production scene graph contains the pointer group with the shared `buildPointerLeafGeometry` leaf, six veins, curved arm, finial and collar; its pose is fixed at 7.5 with leaf centre on the 225° ray; selection emphasis remains on the aligned chamber; CSS fallback renders the pointer, arm, vessel and wheel together and reports `data-pointer="7.5"`.

**Acceptance Scenarios**:

1. **Given** the production Three scene, **When** the meter mounts at any quality tier, **Then** the gold pointer, its veins, curved arm and spout metals are present in the scene graph, fixed at 7:30, and do not move with the wheel.
2. **Given** any selected chamber, **When** the selection animates, **Then** the selected chamber aligns beneath the fixed pointer and its rim plus glass stay distinguishable while non-selected chambers stay legible.
3. **Given** WebGL is unavailable, **When** the page renders the CSS fallback, **Then** the fallback pointer, its arm and the fallback wheel/vessel are visible and share the 7.5 position hook.

### User Story 2 — Crisp, dimensional and premium rendering across tiers (Priority: P1)

The meter reads as a dimensional gold housing with polished edges, glass chambers, reflections, defined materials, lighting and shadows, and a clear selected colour, on desktop and constrained phones, while keeping the full-detail scene and surface-aware density architecture.

**Independent Test**: Inspect the material/shader/selection unit tests, the render-quality spec (3x Galaxy A17 profile plus live density change plus constrained 2 GB/Save-Data phone), responsive composition spec, and browser captures at 1280×800 desktop and 390×844 mobile.

**Acceptance Scenarios**:

1. **Given** any quality tier, **When** the scene renders, **Then** the environment panels, polished finish, glass opacity, rim contrast and selected-chamber glow follow the tuned values without changing the meter layout, seasonal palettes, thresholds or 12 s celebration.
2. **Given** a constrained phone, **When** the live scene mounts, **Then** it still uses the Three renderer, keeps the fixed pointer hook and twelve chambers, stays inside the density budget (2.2 MP, ≤3× cap) and has no horizontal overflow.

### User Story 3 — Accurate, distinct and bounded event audio (Priority: P1)

A visitor hears a rushing, burning meteor with no thunder or explosion character; an immediate lightning crack followed by distance-delayed, bounded thunder; crisp opening firework pops, a clearly heavier layered finale and a willow crackle that fades and stops with the last visible spark. Nothing clips, overlaps prematurely or outlasts its effect.

**Independent Test**: Run the audio unit, playback, delivery and Playwright OfflineAudioContext mix tests; render the supplied three 12.2 s audio-only previews from the production map and compare the recorded measurements.

**Acceptance Scenarios**:

1. **Given** Meteor Shower, **When** a meteor enters, burns out or reaches the finale, **Then** the layers are the trimmed whoosh, sizzle and burn thump, never `impactLightning` or a thunder cue; sounds start on the emitting frame and end within their visible effects.
2. **Given** Lightning, **When** each strike fires, **Then** `electrical_arc.mp3` plays immediately at the strike and a separate thunder cue follows at the distance-dependent delay with its own fade envelope; every strike gets thunder without the old two-rumble cap; the full six-strike plus finale sequence keeps headroom and silence after 12 s.
3. **Given** Fireworks, **When** opening shells, the finale rocket, finale boom and willow crackle play, **Then** trimmed bursts stay crisp, the layered finale is louder without clipping, the finale rocket cue launches 520 ms before detonation, and the engine's last-spark schedule fades and stops the crackle before or at the stage end.
4. **Given** all three tiers, **When** their production cue layers and shipped assets are rendered offline, **Then** no measured mix has clipped samples, meteor/finale active ends are bounded, the full lightning and fireworks mixes end in silence inside the 12 s window, and the opening/finale peak and RMS hierarchy holds.

### Edge Cases

- WebGL unavailable: CSS fallback must include the complete pointer and curved arm, not just the wheel.
- Constrained device (2 GB, 2 cores, Save-Data): the live Three constrained tier still mounts with reduced shaders/lights and fewer resources; celebration audio may be deferred to Start, and the constrained entry test verifies the deferred set.
- Overlapping lightning strikes/finale: each strike gets its own thunder with fade; only duplicate cues inside 160 ms and a duplicate finale are suppressed.
- Finale sparks die early or run near stage end: `getFinaleCrackleSchedule` moves fade/stop earlier for early die-off and clamps both to the stage duration.
- Reduced motion, visibility change, unmount, midnight/replay: existing audio stop/fade and lifecycle cleanup remain in place.
- Physical GPU/phone speakers and subjective listening are unavailable in this environment; this spec claims only signal measurements, scene-graph checks, CSS/DOM checks and screenshots rendered in software WebGL.

## Requirements

### Functional Requirements

- **FR-001**: The production Three scene MUST build the pointer from the existing `buildPointerLeafGeometry`, include a curved gold supporting arm with shared spout metals, and keep the central decorative leaf.
- **FR-002**: The pointer MUST stay fixed at 7:30 outside the wheel rim; the selected chamber MUST remain aligned beneath it and visually emphasized; the CSS fallback MUST provide the same complete pointer and arm structure.
- **FR-003**: The scene MUST improve material, lighting, environment, glass/reflection and selected-colour clarity across all quality tiers without changing layout, seasonal palettes, thresholds, arrival leaves or the 12 s celebration timing.
- **FR-004**: The full-detail scene, surface-aware density architecture, 2.2 MP budget, 3× cap and existing constrained tier behavior MUST be preserved; constrained rendering MUST keep the pointer, twelve chambers and Three renderer identity.
- **FR-005**: The Lucky Meter sound set MUST remain the existing 16-key/17-file architecture with no new preloader, renderer, audio system or dependency; the opening six keys stay before Start and the ten celebration files stay fetch-after-commit.
- **FR-006**: Meteor cues MUST use distinct rushed whoosh, sizzle and burn layers and MUST NOT reference `impactLightning` or thunder; lightning MUST use the immediate `electrical_arc.mp3` strike; thunder MUST be a separate cue delayed by apparent distance with bounded fades and MUST NOT be capped to two rumbles.
- **FR-007**: Firework pops MUST use trimmed immediate derivatives; the finale MUST layer the recorded boom with the slowed burst; the willow crackle MUST use the trimmed derivative and fade/stop at the engine's last-spark schedule; the finale rocket cue MUST launch before detonation and be dispatched in the painted frame with the other plan cues.
- **FR-008**: All measured production mixes for Meteor Shower, Lightning and Fireworks MUST stay below full scale with zero clipped samples, end before or at the 12 s stage boundary, and keep the opening/finale loudness hierarchy.
- **FR-009**: Audio source documentation MUST record the new derivatives, their source recordings and edits, the current 16-key set, layers/envelopes and measured offline mix.
- **FR-010**: Tests MUST cover all three celebration tiers across audio, playback/delivery, renderers, stage, render-quality, responsive composition, audio mix and scheduling; existing Playwright impact routing and shard planning MUST be updated where the changed specs require it.
- **FR-011**: Audio-only review previews MUST be supplied for the three tiers, with limitations and objective measurements stated; subjective listening MUST be marked unverified when no audio output is available.

### Key Entities

- **Pointer layout**: fixed 7:30 position, leaf scale/position/rotation/tilt, curved arm, aligned selected chamber.
- **Sound set**: 16 keys, 17 files, opening vs celebration separation, trimmed WAV derivatives and existing full recordings.
- **Cue layer**: sound key, rate, volume, delay, fade-in/fade-out envelope, jitter.
- **Thunder delay**: apparent depth → far/near/finale cue and delay.
- **Crackle schedule**: willow cue time, fade start/end, stop time derived from last visible spark and bounded by stage duration.

## Success Criteria

### Measurable Outcomes

- **SC-001**: The production pointer leaf centre lies on the 225° ray at radius 1.30 (outside the 1.06 rim) at all tiers, with arm and veins present and `data-pointer="7.5"` in both live and fallback DOM.
- **SC-002**: Offline mixes measure: Meteor pass peak 0.4386 / finale 0.7991; Lightning strike 0.7057 / finale 0.7928 / full sequence peak 0.7928 with zero clipped samples and silence after 11.95 s; Fireworks opening 0.4499 / finale with crackle 0.9245 / full tier 0.9245 with zero clipped samples and silence after the stop marker.
- **SC-003**: Targeted Vitest suites, TypeScript check, Playwright audio-mix, A17 render-quality, fallback/resume and focused entry tests pass locally where executable; the production build is measured strictly below 495 MiB.
- **SC-004**: Three audio-only previews (`evidence/preview-meteor.wav`, `preview-lightning.wav`, `preview-fireworks.wav`) are generated from the production map and referenced by this feature for owner audition.

## Assumptions

- Existing seasonal palettes, thresholds, 12 s storyboard timing and meter layout are preserved because the request asks for restoration and refinement, not redesign.
- The five trimmed derivatives are edits of recordings already shipped by the repository; no new external asset licence is introduced.
- Software WebGL screenshots and emulated device hints verify structure and identity but not physical GPU performance, phone thermals or speaker output.
- Subjective audio quality is left for owner review using the supplied previews; no listening claim is made here.

## Verification status and evidence

See `plan.md` "Verification record" and `tasks.md` for executed commands and limits. Local checks completed: TypeScript PASS; full Vitest 163 files / 2,013 tests PASS; Playwright audio-mix 3/3 PASS on dev and production; A17 render-quality 3/3 PASS on dev; production constrained-phone and CSS fallback checks 2/2 PASS; Prettier write/check PASS; production build PASS with `.next` + `public` = 438,641,377 bytes (418.32 MiB including `.next/cache`, 90.64 MiB without cache), strictly below 495 MiB; `./freebuff-verify.sh --pre-submit` PASS with `SPEC_KIT_BASE_REF=8fd10721de73204c816e13e98d3656de1ec59fca`. Permanent evidence in `specs/310-lucky-meter-pointer-render-audio-sync/evidence/` is limited to the three requested audio-only review previews (2,342,444 bytes each, 48 kHz stereo 16-bit PCM, 12.2 s, rendered offline from the production cue map; peaks 0.7991 / 0.7928 / 0.9245). Temporary browser screenshots were kept in `/tmp` and are not committed, per the repository's capture collection policy.
