# Feature Specification: The Sky Answers — a Scene Lit by the Existing Sound

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-270`

**Created**: 2026-12-05

**Status**: Draft

**Input**: Owner instruction: "I approve the two-PR plan, with audio folded into Spec 270, PR 2 stacked on PR 1, and the proposed CSS-variable hooks. Switch to Build Mode, verify that 'main' contains #2124, and begin Spec 269. For each PR, review the reviewers' feedback and independently validate their suggested fixes. Get each PR as close to merge-ready as possible so all I need to do is provide the required approvals and complete my final review."

**Follows**: PR #2125, squash-merged into `main` at `5e900452`; it was Spec 269 (`specs/269-lucky-meter-spark-resume`). Spec 270 targets `main` and is rebased onto that merge. It does not rewrite or alter the merged PR 1.

## Scope

Spec 270 expands the DOM/CSS scene around the Little Spark so the night sky around the written
sentence answers the sound the visitor is already hearing. The existing shared Howler audio graph
drives a small set of CSS custom properties on the finale; two new decorative DOM layers, a field of
stars and a low horizon glow, follow those properties with only opacity and transform. The sentence,
its writing, its typography, its timings, the storyboard, the thirty Sparks, selection, history,
storage, the celebration, Home and the countdown stay exactly as they are.

The audio is the existing Howler mix. No recording, sound file, player, AudioContext, analyser,
resource preloader, renderer, dependency, route or production deployment is added. The shared
`createAudioReactive` envelope and its existing `AnalyserNode` tap are reused.

`app/globals.css` is a protected file. The owner approved the CSS-variable hooks for this phase, so
this specification includes the exact hooks and the two decorative layer rules. The repository owner's
`/approve-protected-files <digest>` command remains mandatory before merge; no declaration in this
document replaces it.

Out of scope: changing the Spark message, the written line, the flourish, the 3,800–5,200 ms window,
any storyboard stage, the celebration, selection, weighting, history, storage, audio assets, audio cue
map, volume, playback, the 3D meter, the Creative Workbench, public routes, the production deployment,
or the Spec 269 branch and its artifacts.

## Context

1. `app/lib/lucky-meter/audio.js` already owns the Lucky Meter Howler set; every cue is an existing
   same-origin recording, created once and prepared by the resource-readiness path.
2. `app/lib/graphics/audio-reactivity.js` already attaches one shared `AnalyserNode` to Howler's
   existing `masterGain`, keeps the tap silent through a zero-gain branch, captures same-origin HTML5
   cues, freezes a hidden page, disables itself under reduced motion and never throws. It exposes
   `level`, `bass`, `mids`, `highs`, `transient`, `peak`, `beat` and `available`.
3. `components/DailyResonance.tsx` already emits the `spark-write` cue at the storyboard's
   `sparkStartDelayMs` and passes the existing reduced-motion state into the finale.
4. `components/LuckyMeterSkyWriting.tsx` already owns the DOM scene: the arriving shaft, aurora,
   ribbon, waiting ember, word-by-word line, one maple-leaf cursor and the closing flourish. Every
   layer is decorative except the written line and the single accessible copy.
5. `app/globals.css` already defines `.lucky-sky-writing` and its layers, including the reduced-motion
   block that removes transitions and animation. The approved additions are confined to this
   sky-writing section and its existing reduced-motion block.
6. The previous phase froze audio and CSS; this phase is where the approved audio-reactive scene and
   CSS-variable hooks belong. The 3D meter and every existing audio file remain untouched.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The sky answers the Spark's sound (Priority: P1)

As a visitor watching the Little Spark being written, the new stars and the low horizon glow very
gently follow the sound I am already hearing, so the finished moment feels like one living scene
rather than a sentence placed over a static picture.

**Why this priority**: This is the approved DOM/CSS expansion and the reason the existing audio is
folded into Spec 270; without it, the phase has no visible outcome.

**Independent Test**: Mount the finale in the `writing` state with a deterministic reactive envelope,
advance its animation frames, and assert the four CSS hooks change together and the decorative layers
stay absolutely positioned. Repeat with the production audio path and confirm no new sound file is
prepared.

**Acceptance Scenarios**:

1. **Given** the Spark is `writing`, **When** the shared envelope reports a level, **Then** the finale's
   `--lucky-sky-audio-level`, `--lucky-sky-audio-bass`, `--lucky-sky-audio-highs` and
   `--lucky-sky-audio-transient` properties are set to clamped values.
2. **Given** the shared envelope is loud, **When** a frame updates, **Then** the stars' opacity and the
   horizon's scale change only by CSS `opacity` and `transform`; no text, flourish or meter moves.
3. **Given** the Spark is `written` or the component unmounts, **When** the scene stops, **Then** the
   animation loop is cancelled, the reactive object is disposed and the four hooks are removed.
4. **Given** the existing `spark-write` cue, **When** it plays, **Then** the scene follows that same
   existing sound; no second cue, file, player or context is created.

---

### User Story 2 — The resting scene is always complete (Priority: P1)

As a visitor with reduced motion, without audio support or on a hidden page, I still see the complete
written Spark and the authored resting sky; nothing depends on sound analysis and nothing throws.

**Why this priority**: The existing finale must remain beautiful and complete when reactivity cannot
run; a scene enhancement must never become a requirement for the line.

**Independent Test**: Mount with reduced motion, with an unavailable analyser, with a throwing
analyser and with a hidden document; assert no frame loop, no analyser read and no CSS hook is written,
and the `waiting`/`written` states render exactly as before.

**Acceptance Scenarios**:

1. **Given** reduced motion, **When** the finale mounts, **Then** no reactive object, frame loop or
   analyser read starts, and the complete line, flourish and resting layers are shown.
2. **Given** no audio graph, **When** the Spark writes, **Then** the envelope stays neutral, the scene
   keeps its authored resting state and no error reaches the page.
3. **Given** a hidden document, **When** frames stop, **Then** the existing shared envelope freezes
   instead of reading the analyser; the written line is unaffected.
4. **Given** a malformed or missing envelope value, **When** the hook is written, **Then** it clamps to
   `0` and never throws.

---

### User Story 3 — One scene to tune, with no layout change (Priority: P2)

As the developer, I can tune the sky's response in the existing sky-writing section and one small
module, and the new layers cannot change the page's composition at 320 px, 390 px, landscape phones or
desktop.

**Why this priority**: The finale's composition and maintainability matter; the scene must remain a
decorative addition rather than a second layout.

**Independent Test**: Read the sky-writing CSS and assert the new layers are absolute, `aria-hidden`,
pointer-transparent and present in the reduced-motion block; compare the finale's box before and after
the layers at the existing composition assertions.

**Acceptance Scenarios**:

1. **Given** `app/globals.css`, **When** the sky-writing section is inspected, **Then** the four hooks
   have `0` defaults and the two new layers are absolutely positioned decorative layers.
2. **Given** the existing 320 px, 390 px, landscape and desktop compositions, **When** the layers are
   present, **Then** the meter, written line, flourish, Home and countdown keep their positions.
3. **Given** reduced motion, **When** the sky-writing block is inspected, **Then** the new layers are
   included in the existing animation/transition removal.

---

### Edge Cases

- A browser without an audio graph keeps the authored resting scene; no placeholder sound is added.
- A late `spark-write` cue is measured on the next scan; the scene recovers without a second analyser.
- A page hidden mid-writing freezes the envelope, and a visible page resumes from neutral smoothing.
- A torn-down and rebuilt Howler context is reattached by the existing shared tap; a failed read never
  breaks the line.
- A future clock, invalid resume start, legacy payload and another day's result remain Spec 269 behaviour.
- The new layers stay behind the line and never intercept pointer or assistive-technology input.
- The 320 px composition and the landscape-phone row remain unchanged because the layers are absolute.
- A missing or corrupt CSS hook falls back to `0`; no scene rule requires a JavaScript value.

## Requirements *(mandatory)*

- **FR-001**: The scene MUST consume the existing Howler mix through the existing shared
  `createAudioReactive`/`attachHowlerAnalyser` system; it MUST NOT create an `AudioContext`, an
  analyser, a new player, a new sound file, a new cue or a new dependency.
- **FR-002**: The scene MUST use the existing `spark-write` cue and the existing volume and rate; no
  cue mapping, audio asset, playback or resource preparation may change.
- **FR-003**: The finale MUST expose exactly these CSS hooks: `--lucky-sky-audio-level`,
  `--lucky-sky-audio-bass`, `--lucky-sky-audio-highs` and `--lucky-sky-audio-transient`, with a resting
  value of `0`.
- **FR-004**: The scene module MUST clamp every hook to `0…1`, format a stable decimal value and never
  throw for a missing, non-numeric or malformed envelope.
- **FR-005**: The scene MUST start only while the Spark is `writing`, at most one frame loop at a time,
  and MUST cancel that loop, dispose the reactive object and remove all four hooks when the state
  becomes `written` or the finale unmounts.
- **FR-006**: The reactive object MUST be created with the existing reduced-motion state; under reduced
  motion the scene MUST not create it, start a frame loop or read the analyser.
- **FR-007**: An unavailable audio graph MUST leave the authored resting sky, with no error, no visible
  fallback sound and no blocked writing.
- **FR-008**: The two new DOM layers MUST be decorative (`aria-hidden="true"`), absolutely positioned,
  pointer-transparent and behind the written line; they MUST add no height, width or layout.
- **FR-009**: The new star field and horizon glow MUST use only CSS `opacity`, `transform` and
  background painting; no per-frame React state, no filter-heavy effect and no competing renderer.
- **FR-010**: The existing `.lucky-sky-writing__text`, word, glyph, cursor, flourish, aurora, shaft and
  ribbon declarations MUST keep their current typography, size, timing and side effects.
- **FR-011**: The Spark message, thirty-Spark collection, selection, weighting, history, storage,
  storyboard, 3,800–5,200 ms window, celebration, Home and countdown MUST remain unchanged.
- **FR-012**: The 320 px composition, the 390 px reading, the landscape-phone row and the desktop
  composition MUST remain unchanged; the finale's box MUST not grow.
- **FR-013**: The new layers and hooks MUST be included in the existing reduced-motion block that
  removes animation and transitions.
- **FR-014**: The production build MUST remain strictly below 495 MiB, and no new public asset may be
  added.
- **FR-015**: `app/globals.css` is protected; the approved CSS-variable hooks and the two decorative
  layer rules are the only protected-file changes. The PR description MUST include the exact human
  authorization declaration, and the owner's `/approve-protected-files <digest>` command remains
  mandatory.
- **FR-016**: Focused Vitest/RTL tests, TypeScript, the full suite, the pre-submission gate and the
  build MUST pass; PR-triggered checks remain for CI and are not claimed locally.

## Success Criteria *(mandatory)*

- **SC-001**: A deterministic envelope writes all four CSS hooks to clamped values in one frame, and
  the decorative star field and horizon consume them without moving the line or meter.
- **SC-002**: Stopping or unmounting the scene cancels the one frame loop, disposes the reactive object
  and removes all four hooks; a subsequent start creates only one new loop.
- **SC-003**: Reduced motion, no audio graph, a throwing analyser and a hidden page all leave the
  complete written Spark and authored resting scene with no loop, no analyser read and no throw.
- **SC-004**: The existing 320 px, 390 px, landscape and desktop composition assertions pass with the
  two new absolute layers; the finale's measured box does not grow.
- **SC-005**: The message, collection, selection, history, storage, storyboard and every existing
  sky-writing declaration are unchanged by source and test comparison.
- **SC-006**: Focused tests, `pnpm exec tsc --noEmit`, the full suite, `--pre-submit` and `pnpm build`
  pass, and the measured production output is strictly below 495 MiB.

## Assumptions

- The existing shared audio system is available on `/lucky-meter`; no new audio asset or licence is
  required.
- The browser supports CSS custom properties and `calc()`; a browser without them keeps the `0`
  fallback and the authored artwork.
- `app/globals.css` remains protected; owner approval is obtained for the declared hooks and layers.
- Visual and layout verification belongs to CI Visual QA; no screenshot baseline or capture is committed.
- Spec 270 targets `main` after the merged PR #2125; it does not alter or rewrite the merged PR 1.
