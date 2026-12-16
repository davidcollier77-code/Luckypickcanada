# Feature Specification: Lucky Meter preparation, grounded arrival and gold-and-white finale refinement

**Feature Branch**: `freebuff/42752c79eb76c484690f6308`

**Created**: 2026-12-15

**Status**: Implemented — local verification complete

**Input**: Owner direction (2026-12-15): make the Lucky Meter opening feel deliberate rather than stalled, make the resting leaves read as settled on an implied surface with no visible ground, build the fireworks to a dominant gold-and-white chrysanthemum and willow finale whose foreground rain crosses the result interface, and end the willow crackle with the actual spark lifetime.

## Context

This feature builds on Specs 304 (grounded leaves and welcome voice), 288/296 (resource preparation and entry readiness), 164 and 199 (cinematic and fireworks direction). It changes four linked areas of the existing `/lucky-meter` experience and keeps the Resource-Readiness Hub, experience registry, entry transition, Three.js scene, Canvas 2D leaf layer and Howler/Web Audio engine as their single owners.

Measured baseline (production build, Chromium headless, software WebGL, 2026-12-15):

- Desktop 1440×900 committed entry: click→navigation 549 ms; navigation→Start-ready 16,553 ms (total 17,102 ms). Hub settled 8/8 at 2,421 ms, arrival ready at 2,713 ms, overlay gone at 11,636 ms after an 8,189 ms main-thread long task (software WebGL program compile/render), leaves cleared at 16,875 ms, Start ready at 17,629 ms.
- Phone 390×844: click→navigation 265 ms; navigation→Start-ready 15,488 ms (total 15,753 ms). Hub settled 8/8 at 1,537 ms, arrival ready at 1,833 ms, overlay gone at 10,224 ms after a 7,811 ms software-WebGL long task, leaves cleared at 15,404 ms, Start ready at 16,102 ms.
- CPU profile showed the long task after reveal is software WebGL rendering (`(program)`, Three.js render/shader program cache and uniforms), an upper bound on a host without a GPU. Audio loading/decoding (14 shipped recordings backing 26 playable cue names, 3,589,613 bytes, 0.64–1.18 s on the local host) was a gating hub resource despite being nonessential for entry; the leaf canvas painted a full-width dark ellipse at `y 0.885`; and the previous finale mix (`finaleBoom` 0.96 + `fireworkBurst` 0.72×0.5) peaked at 1.0145 (clipping), while the opening red pop peaked at 0.3684. The willow crackle source is 22.739 s long and was only faded/stopped by the stage-complete timer.

## Scope boundaries

In scope:

- Split entry-critical resources from non-gating audio in the existing hub snapshot/classification, order critical visual resources before audio, and keep a failed or delayed audio resource from blocking or delaying entry while preserving honest readiness and the existing entry wording/timeline.
- Refine the 34-leaf resting composition and breeze: no ground pool/floor/horizon, flat foreshortened leaves with tight contact shadows, perspective size/depth, overlap and variation; outward, staggered, tumbling, ascending clearance that does not drop to the bottom and does not alter meter layout or storyboard timing.
- Refine the fireworks finale: red-and-white/red-and-silver opening bursts stay smaller; gold/amber/white finale becomes the clearly dominant larger, fuller, faster, brighter spherical chrysanthemum plus long willow streamers; all four finale shells must spawn even when opening bursts are still alive; substantial full-width foreground gold-and-white sparks with delay, gravity, drag, varied brightness/size/speed/trajectory cross the result interface above all result-UI layers (content `z-20`, dock `z-40`, below the entry overlay `z-70`), pointer-transparent, with natural decay. The existing storyboard timing for the message and Final Spark/Share/Home dock is unchanged.
- Refine audio: keep the layered finale boom, remove the measured clipping peak while keeping it much louder/fuller than ordinary pops; tie willow crackle fade/stop to the engine's actual last visible finale spark rather than a fixed timer; clean up on normal completion, unmount, event change/day rollover, replay, visibility change and reduced motion.
- Extend Vitest and Playwright (existing desktop/tablet/mobile projects and 360×780, 390×844, 412×915) to prove these behaviours, update Spec Kit and the four Memory Bank files, record real measurements and keep the production build below 495 MiB.

Out of scope:

- Changing number/colour selection, percentage, tiers, seasonal palettes, result content, reveal logic, storyboard timing, persistence, share, navigation or event choice; altering meter artwork, lighting, glass, reflections or Milky Way art.
- New dependencies, services, remote speech, a second preloader/renderer/clock/readiness system or new audio infrastructure.
- Weakening or bypassing checkers, changing approved baselines without owner authorization, or claiming physical-device/hardware verification from emulation.

## User Scenarios & Testing

### User Story 1 - Entry preparation is deliberate and audio never blocks it (Priority: P1)

A visitor commits to the Lucky Meter from the homepage. The existing “Preparing your Lucky Meter…” transition and “Welcome to your Lucky Meter.” voice are unchanged; the hub stops showing audio as required work, requests visual chunks/artwork before audio, reports every resource's `entryCritical` flag, and exits based on entry-critical resources plus the destination's reveal. A failed, slow or policy-skipped audio resource leaves the experience usable and honest.

**Independent Test**: Classify hub snapshots with audio pending/failed/skipped while all critical resources settle; drive the transition and verify it exits on reveal without waiting for audio; verify the hub's manifest snapshot exposes `entryCritical` and requests critical resources before audio.

**Acceptance Scenarios**:

1. **Given** a snapshot where all entry-critical resources are settled and audio is still preparing, **When** the route has revealed, **Then** the entry classification is ready and the ring reports the entry-critical settled share, while still truthfully reporting the deferred audio state.
2. **Given** the audio resource fails or is skipped, **When** critical resources settle and the route reveals, **Then** entry completes, the meter works, and late cues are not played after a failed audio load.
3. **Given** a direct visit or a restored result, **When** the meter mounts, **Then** no entry overlay appears and the existing reveal path still reports readiness.

### User Story 2 - Leaves rest on an implied surface and leave on the breeze (Priority: P1)

On the first visible frame the 34 maple leaves lie relatively flat on an implied surface around the meter base, with near leaves larger, far leaves smaller, varied rotation/spacing/overlap and tight contact shadows immediately beneath each leaf. No brown ground, floor, platform, strip, pool or horizon is rendered. After the existing 2.8 s still hold, leaves lift individually with slight outward pre-lift slide, rotation, tumbling, flutter and outward/upward drift, clear the meter and the viewport without dropping to the bottom, and fade with the existing staggered timing.

**Independent Test**: Sample the composition at desktop and phone sizes; inspect the first visible canvas frame; drive the breeze and assert lift delays, distinct directions, upward/outward clearances and removal; take canvas/browser captures at desktop and phone.

**Acceptance Scenarios**:

1. **Given** the first visible frame at 1440×900 and 390×844, **When** the canvas is painted, **Then** all leaves are inside the foreground band, fallen flat (foreshortened), individually shadowed with no base pool, and the hold is pixel-stationary.
2. **Given** the hold has completed, **When** the breeze runs, **Then** leaves start at varied delays, slide outward before rising, tumble, travel left and right, clear the meter bounds, never collect at the bottom, and all become invisible before the existing storyboard total.

### User Story 3 - Finale is the unmistakable gold-and-white climax with foreground rain (Priority: P1)

Opening bursts stay small red-and-white/red-and-silver pops. The finale is a much larger, faster, denser, brighter gold-and-white spherical chrysanthemum with long golden willow streamers. A substantial foreground rain of varied gold-and-white sparks falls under gravity and drag across the whole screen, visibly in front of the meter, colour/number panels, message, Share/Home controls and countdown layers (when those layers are present per the existing storyboard), without blocking clicks, and decays naturally near the end without shortening the finale.

**Independent Test**: Run the fireworks engine on high/balanced quality and measure opening versus finale particle counts, speeds, sizes, palette membership and screen extent; inspect points on the foreground batch across the result UI regions and in front of every overlay layer; capture desktop/phone frames around the finale and late foreground rain. Include a run where opening bursts are still alive when the finale opens.

**Acceptance Scenarios**:

1. **Given** the opening bursts, **When** particles are emitted, **Then** they use only red/white/silver palettes and stay clearly smaller in count, speed, size and radius than the finale.
2. **Given** the finale starts, **When** it spawns, **Then** the gold/white chrysanthemum, core, willow streamers, far shell and full-width delayed foreground rain use gold/white tones, exceed the opening in scale and fill the viewport; foreground points are near-canvas points above all UI z-layers with `pointer-events-none`.
3. **Given** the finale runs to completion, **When** the event ends, **Then** particles decay and clear, the stage completes at its documented duration, and constrained devices keep the existing no-foreground/reduced-budget safeguards.

### User Story 4 - Fireworks audio matches the visual lifecycle (Priority: P1)

The layered finale boom is measurably stronger than an opening pop and never clips. The willow crackle starts with the visible golden cascade, fades as the last visible finale sparks fade, and stops no later than the actual last visible spark; it does not continue after sparks vanish or after tab hide, unmount, event change, replay or reduced motion.

**Independent Test**: Measure the decoded/rendered audio envelopes (peak and RMS) for opening pops and the finale mix; drive the fireworks engine and record cue timestamps against actual particle lifetimes; test playback lifecycle with mocks for fade/stop calls on completion, visibility hidden, unmount, event/day change, replay and reduced motion.

**Acceptance Scenarios**:

1. **Given** the finale cue mix, **When** rendered offline, **Then** its peak is below full scale and its peak/RMS are clearly above an ordinary opening pop, with the layered boom preserved.
2. **Given** the finale spawns willow and golden-rain particles, **When** the last visible spark reaches the end of its life, **Then** the crackle fade begins before that moment and the sound is stopped at/before it, tied to actual particle lifetimes rather than an unrelated timeout.
3. **Given** a hidden tab, component unmount, day rollover, replay, or reduced motion, **When** the lifecycle event occurs, **Then** all sustained finale/arrival sounds and their timers are faded/stopped or never started, and no stale timers can start new audio.

### Edge Cases

- Audio resource fails, 404s, is skipped by adaptive policy, or resolves after the entry has ended.
- A pre-press hover/focus intent run briefly reports audio `skipped`; the committed entry then widens it to `pending` while critical resources remain complete.
- Reduced motion skips the breeze, WebGL loop and fireworks cues; leaves draw once at rest and the completed result appears calmly.
- Short/landscape viewports clip leaves at the bottom unless fitted; fitting preserves the no-ground-pool claim and keeps leaf and shadow inside the frame.
- WebGL foreground context unavailable/lost: far canvas continues, foreground canvas stays transparent, controls stay clickable; constrained tier has no near surface by existing design.
- Software/slow WebGL can cross the existing 42/18 fps adaptive governor, reducing quality and marking the near surface dead; the foreground near layer is then intentionally dropped by the existing safeguard while the far layer continues.
- Opening pops still alive when the finale opens must not suppress any finale shell or starve foreground rain.
- Visibility hidden during the finale or crackle fade pauses the engine; sustained audio is faded/stopped immediately so no tail runs behind a frozen or hidden scene; on return the engine resumes without replaying stale crackle.
- Event duration shorter/longer than 12 s, replay after refresh, midnight rollover and component unmount mid-finale.

## Requirements

### Functional Requirements

- **FR-001**: Hub resource snapshots MUST include `entryCritical` (default `true`) derived from the experience descriptor; only `lucky-meter-audio` is marked `entryCritical: false`.
- **FR-002**: Lucky Meter entry classification MUST count/ring only entry-critical resources for progress and readiness, MUST require the entry-critical set settled and the route revealed, and MUST expose deferred non-critical counts/state without treating pending audio as failure. Legacy snapshots without any deferred declaration MUST keep the previous requirement that the hub run ended; when a deferred declaration exists the hub state may remain `preparing` while deferred audio is pending or failed.
- **FR-003**: Entry-critical visual resources (sky, route, Three.js chunk, artwork, celebration/Spark/font chunks) MUST be requested before the audio resource so audio loading/decoding cannot consume the limited early request slots ahead of visuals.
- **FR-004**: The transition MUST keep the exact wording “Preparing your Lucky Meter…”, the existing ring, exit timing/reason bounds, cancellation, retry, direct-route and reduced-motion behavior; diagnostics MUST expose critical and deferred settled totals truthfully.
- **FR-005**: The welcome voice MUST remain exactly “Welcome to your Lucky Meter.” and non-blocking; event cue playback MUST skip a sound whose Howler state is known and not loaded so a delayed/failed audio load cannot play late cues.
- **FR-006**: The leaf canvas MUST NOT draw any ground pool, floor, platform, strip or horizon; the Milky Way, meter and layout MUST remain unchanged.
- **FR-007**: Resting leaves MUST lie relatively flat against the implied plane via foreshortening, with depth-based size, varied rotation/spacing/overlap, back-to-front paint order, and subtle tight contact shadows immediately beneath each leaf that fade with lift.
- **FR-008**: The resting hold MUST remain completely stationary for the existing hold duration; leaves MUST then lift with varied delays, a slight outward slide before lift, rotation/tumble/flutter, outward and upward drift clearing the meter (including full-width phone canvases), and MUST NOT all move the same way, disappear together, or fall to the bottom.
- **FR-009**: Opening fireworks MUST remain the smaller red-and-white/red-and-silver bursts with no gold/amber; the finale MUST use a gold-and-white/amber palette and be substantially larger, faster, fuller and brighter as a spherical chrysanthemum with long golden willow streamers.
- **FR-010**: The finale MUST emit substantial foreground gold-and-white rain with varied brightness, speed, size, trajectory, delayed cascade, gravity/drag fall and natural decay; foreground points MUST render on the near surface above the meter, colour/number panels, message, Share/Home and countdown layers (content `z-20`, dock `z-40`, foreground canvas `z-50`, entry overlay `z-70`) and stay pointer-transparent.
- **FR-011**: The finale boom layer mix MUST preserve layered weight while keeping the combined peak below digital clipping and clearly above ordinary opening pops in peak and RMS; the willow crackle MUST fade and stop tied to the actual finale spark lifetime computed by the engine, with no audible crackle after the sparks vanish.
- **FR-012**: Sustained audio and timers MUST clean up on normal completion, unmount, event/day change, replay, visibility hidden and reduced motion; no new dependencies, renderer, clock or audio infrastructure.
- **FR-013**: Finale shells MUST be exempt from the opening live-burst cap so still-burning opening bursts can never suppress or starve the chrysanthemum, core, willow, far shell or full-width foreground rain.

## Success Criteria

- **SC-001**: Entry classification reports ready when all entry-critical resources are settled and the route revealed even while audio is `queued`/`preparing`/`failed`/`skipped`; transition diagnostics show critical vs deferred counts honestly; audio requests are ordered after critical visuals (verified from manifest + runtime request order).
- **SC-002**: First visible canvas frames at 1440×900 and phone sizes show flat, overlapping, individually shadowed leaves in the lower composition with zero ground-pool ellipse pixels; hold frames are identical; breeze removes all leaves before the existing timeline with varied lift starts and outward directions.
- **SC-003**: Engine measurements show finale counts, speeds, sizes and radius well above opening bursts, gold/white palette only for finale, and near-batch points covering the result-UI regions with foreground canvas z-index above all UI and pointer-events none.
- **SC-004**: Offline audio measurement shows finale peak < 1.0 (measured 0.9528), finale peak/RMS clearly above opening red/silver pops (2.3 s RMS 0.1489 and 6 s RMS 0.1398 vs red peak 0.3684/RMS 0.0789 and silver peak 0.201/RMS 0.0119), and cue/particle timing shows crackle fade/stop aligned to the last visible finale spark lifetime, with lifecycle cleanup tests passing.
- **SC-005**: Focused Vitest, typecheck, Playwright desktop/tablet/mobile and documented phone viewports pass; production build combined `.next` + `public` stays strictly below 495 MiB (measured 466.63 MiB including `.next/cache`, 89.00 MiB excluding cache); Spec Kit tasks/checklist and four Memory Bank files are updated with real results and limitations.

## Assumptions

- The existing storyboard timings (2.8 s hold, 2.8 s breeze, 1.9 s flight, 12 s celebration) remain authoritative; measured findings justify resource ordering and audio sync changes, not shortening the arrival or finale.
- Headless Chromium on this VM renders WebGL in software and has no physical GPU, speaker output or physical phone; browser timings, live captures and audio envelope measurements are reported as emulation/offline measurements.
- Resource-Readiness Hub and entry classification are extended additively, so existing snapshots/tests without `entryCritical` keep defaulting to entry-critical.

## Verification Outcomes (2026-12-15)

- Focused Vitest: 12 files / 179 tests pass (entry readiness/transition, resource manifest/readiness, arrival leaves/canvas, firework finale simulation, engine cadence, event audio/mix/lifecycle, arrival breeze audio, cosmic stage layer). Firework simulation proves high/balanced zero dropped points, constrained cap 11k with no foreground, and finale spawning with overlapping opening bursts.
- TypeScript: `pnpm exec tsc --noEmit` passes.
- Production build: `.next` 432.73 MiB + `public` 33.90 MiB = 466.63 MiB including `.next/cache` (377.63 MiB); 89.00 MiB excluding cache; below 495 MiB.
- Playwright (production build): arrival spec desktop 15/15 (4.6 min); mobile-390+mobile-412 14 passed / 16 project-skipped (2.9 min); complete-entry desktop 2/2 for whole-reading + tablet (2.2 min), pending-audio entry 1/1 (21.5 s), mobile-390 constrained + reduced-motion 2/2 (1.2 min), mobile-390+mobile-412 whole-reading 2/2 (1.4 min); A17 render quality desktop 2/2 (44.2 s); audio-mix desktop 1/1 (3.0 s, OfflineAudioContext with shipped assets). Arrival desktop includes 360×780 leaf/pixel checks; A17 uses 360×780 DPR 3; complete-entry covers 390×844 and 412×915.
- Live captures inspected under `/tmp` (not Git): desktop 1440×900 first resting frame and mid-breeze; phone 390×844 first resting frame and mid-breeze; desktop peak finale and phone peak finale + late golden rain at 10,090 ms. Live captures on this software-WebGL host cross the existing adaptive fps governor (`qualitySteps=2`, `nearDead=true`) before the finale, so those screenshots show the far-surface finale and rain behind the UI, and the Spark message/dock are not yet present because existing storyboard timing places them after the celebration. The near-surface foreground rain, its UI-region coverage and its z-50 stacking above content/dock are verified by the engine raw-buffer tests and the stage DOM test, not by a physical GPU capture.
- Not verified on physical hardware: real GPU frame rate, phone thermals, audible loudness/timbre through speakers, or real-device touch/pointer behaviour. Audio measurements are offline digital envelope measurements.

## Follow-up Verification Outcomes (2026-12-15, PR #2183)

- **Application Verification repair:** registered `tests/visual/lucky-meter-audio-mix.spec.ts` in `tests/visual/impact-map.json` under the Lucky Meter rule plus a dedicated `public/sounds/**` rule (removed from the shared UI rule so checkout/focus changes do not select it) and `tests/visual/shard-plan.json` (10,000 ms entry), and updated `__tests__/playwright-smart-scheduling.test.js` for 24 discovered specs, Lucky Meter/sound selection and checkout/focus exclusion. Smart-scheduling suite passes 34/34.
- **Complete-entry Playwright:** both trace intervals are cleared on `pagehide`; capable/tablet tests click at the earliest actionable Start without waiting for audio first, record live destination `data-audio-ready` at that boundary, and assert it settles to `"true"` by the end of the reading because deferred audio may legally still be settling at Start; the trace still verifies entry-critical resources and the pending-audio case stays unblocked. Desktop whole-reading, pending-audio and tablet tests pass 3/3 on the production build.
- **Reviewer repairs:** airborne leaf flutter is bounded to `scaleY = 1 - 0.1 * sin(flutter) * airborne`; expanded point budgets and live-particle caps apply only to fireworks while meteor/lightning keep the original capacities; finale crackle fade/stop timing refreshes from the live rendered remaining lifetime of finale particles and embers after each painted step and dispatches only after that refresh, so a late raw callback cannot emit a cue early relative to the capped particle step; once the sparks end, their end time is recorded once and estimates freeze, with dispatched timestamps kept separate; deferred skipped audio labels are excluded from critical skipped labels; and the audio-mix spec builds layers from production `EVENT_CUE_LAYERS`, `LUCKY_METER_SOUND_SOURCES` and `WILLOW_CRACKLE_DELAY_MS` while keeping threshold assertions local.
- **Second-round checks:** full unit suite 163 files / 2,009 tests pass; focused Vitest 3 files / 55 tests pass; `pnpm exec tsc --noEmit` passes; clean production build `.next` 383.44 MiB + `public` 33.90 MiB = 417.34 MiB including `.next/cache` 327.38 MiB (89.96 MiB excluding cache), below 495 MiB; Playwright complete-entry desktop 3/3 and audio-mix desktop 1/1 pass on the production build (4 passed, 2 desktop project-skipped); `./freebuff-verify.sh --pre-submit` passes with `SPEC_KIT_BASE_REF=c498602906d1ab4a2d1bad07747c591971d3e01d`.
