# Feature Specification: The Meter Answers the Sound (High Tier)

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-272`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Owner instruction: "Continue with PR 2 and then PR 3 from my earlier plan, and ask me only
for the specific details you're missing before building." The owner then answered the five scope
questions:

1. **Tier** — high tier only.
2. **Elements** — the twelve-chamber cell glow and active chamber liquid brightness, the crystal
   vessel emissive intensity, the existing tier light rig breathing and the existing bounded particle
   motes. No separate beat animation on the medallion or the wheel; their authored movement and
   appearance are preserved.
3. **Envelope** — the existing shared envelope bands: level and bass drive the existing glow and
   emissive brightness; highs influence the sparkle and intensity of the existing particle motes;
   transients drive restrained accents through the existing light rig and its authored pulse decay. No
   second analyser, audio context, playback engine or audio source. It must follow the sound the site
   already plays, including the existing Meteor Shower, Cosmic Lightning and Fireworks cues; no
   meteor-specific cue and no background music.
4. **PR 3** — balanced and constrained, reusing the same bindings and envelope behaviour, with a
   fuller response on balanced and smaller, cheaper deviations on constrained; no extra scene nodes or
   expensive shader work; no CSS-fallback-only substitute for the constrained 3D implementation.
5. **Workbench** — keep the existing Creative Workbench: no second preview page, duplicate renderer,
   separate four-slider panel or unnecessary controls. Reuse its forced-tier selection, deterministic
   seed, inspection and capture capabilities; add only the minimum development-only tuning hook.

The owner also required: "Verify that the existing Workbench can inspect the actual production meter
using the shared rendering system without introducing a second renderer or a parallel imitation. If that
requires a larger architectural change, stop and report the limitation rather than quietly expanding
the Workbench."

**Follows**: PR #2127, the squash merge of Spec 271 (PR 1 of the approved three-PR plan), at `main`
`7fc502a2900658f6c71e5b2f4425e25ece4d4586`. Spec 272 targets `main` after that merge and does not
rewrite the merged Spec 270 or PR 1.

## Scope

This second of the three approved PRs makes the production three-dimensional Lucky Meter answer the
sound the visitor already hears, on the high performance tier only, and lets the existing Creative
Workbench inspect that real meter:

1. the production scene in `app/lib/lucky-meter/meter-scene.js` requests the existing
   `reactiveAudio` capability on the high tier through the existing requirements contract, receives
   the existing shared `surface.reactive`, and binds the four approved visual systems — the twelve
   chamber cells (level), the selected chamber's liquid (bass), the crystal vessel (level), the
   bounded particle field (highs) and the tier light rig (level and transient) — through the existing
   `bindValue` function;
2. the same scene applies those values inside its existing per-frame `update` and releases every
   binding in its existing `dispose`;
3. the optional `quality` the scene already accepts is resolved through the existing
   `getRenderQuality` helper before the shared surface is created, so the requested plan and the built
   stage agree on one tier, and the existing production stage component forwards an optional `quality`
   prop it now accepts;
4. the existing development-only `/workbench/creative` route gains one descriptor that mounts the
   production `LuckyMeterStage` itself, through the same preview mechanism the final episode uses, so
   the high-tier response is inspected on the real scene rather than on the Spec 218 prototype;
5. that route's existing four sliders scale the meter's four envelope bands through an optional
   `audioTuning` prop and one `setAudioTuning` on the scene, normalised by the shared four-band
   normaliser in `sky-audio-scene.js`; identity `1` is exactly the production response.

The balanced and constrained tiers keep their present response: they do not request reactive audio,
do not create an analyser and do not move a single scalar. PR 3 adds them. The sound, cues, playback,
analyser, renderer, artwork, geometry, seasonal palettes, medallion and wheel movement, timings,
percentage outcome and the three celebration experiences are unchanged. No new route, renderer, audio
context, analyser, player, sound, cue, asset or dependency is added.

Out of scope: the balanced and constrained tiers (PR 3), any visitor-facing tuning control, any new
preview page or second renderer inside the Workbench, `app/globals.css`, any new public route, any
change to the finale, and any protected file, governance file or deployment configuration.

## Context

1. `createCreativeSurface` already creates `surface.reactive` when the resolved plan reports
   `audioReactive`, and that object already exposes `getEnvelope`, `bindValue`, `bindLightRig`,
   `bindParticleField`, `onBeat`, `refresh` and `dispose` (`app/lib/graphics/audio-reactivity.js`).
2. `selectGraphicsTechnologies` already honours `reactiveAudio`, reduced motion and audio support
   (`app/lib/graphics/technologies.js`); `createCreativeSurface` already passes `reducedMotion` and the
   resolved quality through to that selector and to the stage (`app/lib/graphics/runtime.js`).
3. `createLuckyMeterScene` already receives an optional `quality`, already resolves `high`,
   `balanced` and `constrained` from `stage.quality.tier`, and already publishes its materials and
   uniforms once per frame in `update` (`app/lib/lucky-meter/meter-scene.js`).
4. The chamber fill material already declares `uGlow` (internal illumination), the crystal material
   already declares `uBrightness`, `createLightRig` already exposes `pulse`, and
   `createParticleField` already exposes `setIntensity`.
5. `app/lib/graphics/workbench.js` already mounts a production component for a scene with
   `preview: 'sky-writing'`, and `components/graphics/CreativeWorkbench.jsx` already branches on that
   descriptor, refuses capture and skips surface creation for it.
6. `components/LuckyMeterStage.jsx` already mounts the production scene on its own canvas and already
   carries reduced motion and context-loss handling.
7. `app/lib/lucky-meter/sky-audio-scene.js` already exports the four tuning bands, the identity
   default and the clamp `normalizeTuning`, and the workbench already renders four sliders over them.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The high-tier meter answers the existing sound (Priority: P1)

As a visitor on a high performance device, the Lucky Meter's cells, the selected chamber's liquid, the
crystal vessel, the light rig and the drifting motes respond to the celebration sound the page already
plays, without changing its artwork, movement or timing.

**Why this priority**: This is the approved visual behaviour of PR 2; everything else supports it.

**Independent Test**: Create the production scene with the high tier and a shared reactive surface,
pump an envelope through the captured bindings and assert that the published cell, vessel and particle
values change, and that the medallion and wheel transforms do not.

**Acceptance Scenarios**:

1. **Given** the high tier, **When** the scene is created, **Then** the requirements ask for
   `reactiveAudio: true`, the plan reports it, and every binding is registered on the shared
   `surface.reactive`.
2. **Given** the balanced or the constrained tier, **When** the scene is created, **Then** reactive
   audio is not requested, no binding exists and the authored values are exactly unchanged.
3. **Given** a live envelope, **When** a frame is drawn, **Then** the twelve cells' internal glow and
   the selected chamber's liquid follow level and bass, the crystal brightness follows level, the light
   rig takes restrained level and transient accents and the motes take level and highs.
4. **Given** reduced motion, **When** the scene is created, **Then** no reactive object exists and no
   value moves.
5. **Given** the scene is disposed, **When** the bindings are released, **Then** every binding is
   released exactly once and the existing teardown still runs.
6. **Given** the workbench's four sliders, **When** a band is scaled, **Then** only that band's
   contribution changes on the next frame, the scene is not restarted, and a value outside
   `0…1` is clamped while an unknown band is ignored.

### User Story 2 — One tier for the plan and the stage (Priority: P1)

As the developer, the tier the scene requests and the tier the shared stage builds are the same, so a
forced high tier in the Workbench really exercises the high-tier plan.

**Why this priority**: A request for high-tier reactivity that resolves to a balanced stage would
silently bind nothing, or bind to a stage the visitor never receives.

**Independent Test**: Call the scene with an explicit high quality and assert the resolved plan and the
stage quality are both `high`; call it with no quality and assert the shared helper's answer is used.

**Acceptance Scenarios**:

1. **Given** an explicit `quality`, **When** the scene is created, **Then** that quality is passed to
   the shared surface and the tier is derived from it.
2. **Given** no quality, **When** the scene is created, **Then** the shared `getRenderQuality` answer
   is used for both the request and the stage.
3. **Given** the production stage component, **When** no `quality` prop is passed, **Then** its
   behaviour is exactly as before.

### User Story 3 — The Workbench inspects the real meter (Priority: P2)

As the developer, the existing Creative Workbench shows the production meter itself, not the Spec 218
prototype, so a high-tier sound response is judged on the scene the visitor receives.

**Why this priority**: The owner explicitly asked for this verification and ruled out a parallel
imitation.

**Independent Test**: Read the workbench catalogue, mount the new descriptor's branch, and assert the
real stage component is rendered with the forced tier, while the prototype descriptor keeps its own
behaviour and the workbench route remains development-only.

**Acceptance Scenarios**:

1. **Given** the workbench catalogue, **When** the meter descriptor is read, **Then** it declares the
   `three` renderer and 3d dimension with a `preview` marker and the forced-tier, seed and stage
   capabilities.
2. **Given** that descriptor, **When** the page mounts it, **Then** the production `LuckyMeterStage`
   renders in the existing stage frame with the workbench tier and reduced-motion state.
3. **Given** that descriptor, **When** capture is requested, **Then** it is refused exactly as the
   other preview scene's capture is refused.
4. **Given** the Spec 218 prototype descriptor, **When** it is read, **Then** it is unchanged and the
   workbench page is still development-only.

### Edge Cases

- A device with WebGL but no audio analysis support: the plan disables reactive audio and no binding
  runs.
- An analyser that never attaches or throws: the shared envelope stays neutral and the authored values
  remain; the scene never throws.
- Hidden page: the shared envelope already freezes; the scene's own animation loop is untouched.
- A lost and restored context: the existing recovery path runs unchanged, and a binding released by a
  disposed surface is never applied again.
- A scene created for a preview page and disposed on unmount: teardown releases every binding before
  the surface is disposed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The production meter MUST request `reactiveAudio` through the existing requirements
  contract, on the high tier only.
- **FR-002**: The scene MUST resolve one quality before creating the shared surface, through the
  existing `getRenderQuality` helper, and pass it on, so the plan and the stage agree on the tier.
- **FR-003**: The scene MUST bind the shared `surface.reactive` to the twelve cells' existing
  internal glow (level), the selected chamber's existing liquid brightness (bass), the existing
  crystal brightness (level), the existing tier light rig (level and transient) and the existing
  bounded particle field (highs), using only the existing `bindValue` function.
- **FR-004**: The scene MUST apply those values inside its existing per-frame `update`, and MUST
  publish the authored value exactly when no reactive object exists.
- **FR-005**: The scene MUST release every binding in its existing `dispose`.
- **FR-006**: The balanced and constrained tiers MUST NOT request reactive audio, create a binding or
  move any authored value in this PR.
- **FR-007**: The medallion and the wheel MUST keep their authored movement and appearance; no
  separate beat animation is added to them.
- **FR-008**: The scene MUST NOT create an analyser, audio context, player, cue, sound or frame loop;
  it MUST use only the existing shared envelope.
- **FR-009**: Reduced motion MUST leave the meter exactly as the authored scene presents it.
- **FR-010**: The production stage component MUST accept an optional `quality` prop and MUST behave
  exactly as before when it is absent.
- **FR-011**: The workbench catalogue MUST gain one meter descriptor that mounts the production stage
  component through the existing `preview` mechanism, and MUST keep the Spec 218 prototype descriptor
  unchanged.
- **FR-012**: The workbench page MUST render that descriptor in its existing stage frame with the
  existing forced tier and reduced-motion state, MUST refuse capture for it exactly as for the other
  preview scene and MUST remain development-only.
- **FR-013**: The rig's authored pulse decay and the particle field's authored intensity MUST
  remain the ones the lighting and particle modules already publish; the scene only adds to them.
- **FR-014**: No new route, renderer, runtime, audio system, analyser, dependency, asset, sound or cue
  MAY be added.
- **FR-015**: The scene MUST accept an optional four-band tuning patch, normalise it with the shared
  normaliser, and publish it live through one `setAudioTuning`; identity `1` MUST be exactly the
  production response and `0` MUST leave the authored value.
- **FR-016**: The production stage component MUST accept an optional `audioTuning` prop, pass its
  first value into creation and later values through the live seam without restarting the scene; a
  visitor route passes nothing.

### Success Criteria *(mandatory)*

- **SC-001**: With the high tier, a resolved plan reports reactive audio and six bindings exist;
  with either other tier, zero bindings exist and every authored value is unchanged.
- **SC-002**: A pumped envelope moves the cells, the selected chamber, the crystal and the motes while
  the medallion and wheel transforms stay exactly as the scene authored them.
- **SC-003**: Reduced motion produces no reactive object, and disposal releases every binding exactly
  once.
- **SC-004**: A forced high tier in the workbench reaches the production meter on the same tier, and
  the workbench route remains development-only.
- **SC-005**: The focused suites, TypeScript, the full unit suite, the pre-submission gate and the
  production build (strictly below 495 MiB) pass locally.

## Key Entities

- **Reactive plan**: the existing resolved `audioReactive`, `tier` and `reducedMotion` facts.
- **Binding holder**: a plain number per approved property, written by the shared envelope between
  frames and read by the existing `update`.
- **Workbench descriptor**: the catalogue entry that mounts a production component through `preview`.

## Assumptions

- The shared envelope already follows every celebration cue the site ships, so no cue-specific work is
  needed.
- The high tier is the only tier this PR changes; PR 3 covers the other two.
- The existing workbench tier controls can force the tier through the stage component's new optional
  `quality` prop without a second renderer.
