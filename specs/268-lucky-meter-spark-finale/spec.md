# Feature Specification: The Little Spark Finale — a Message Written Across the Night Sky

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spark-finale`

**Created**: 2026-12-04

**Status**: Draft

**Input**: Owner instruction: "One important addition to the Phase 4 plan before moving to Build. This is the grand finale of the entire Lucky Meter refinement, from the first PR through the supporting components. The objective has always been to create an experience that grabs visitors' attention and leaves them with something memorable. I don't want this phase to become merely a missing-flourish repair and CSS cleanup. The actual writing across the night sky needs to be beautiful and memorable. It should feel like an elegant message being written across the sky, with graceful movement, beautiful illuminated lettering and a satisfying golden finish. The writing itself is the centrepiece, not just the effects surrounding it. Please inspect the actual existing Little Sparks collection and its messages. These are the positive, uplifting and motivational messages we've already chosen. They are an important part of the experience. Use the existing collection; do not replace, rewrite or create another collection. Preserve the existing selection, weighting, daily history and message behaviour. Evaluate whether the current writing animation and typography already deliver the visual quality we're aiming for. Identify what genuinely needs improvement to achieve that memorable sky-writing effect. Don't add effects just for the sake of adding them, and don't change working behaviour unnecessarily. Keep the existing message content, animation architecture, accessibility, responsive layout and established timing requirements intact unless the plan identifies a specific, justified need. Please make this ambition explicit in the Spec 268 user stories, requirements, acceptance criteria and visual evaluation approach. The missing flourish and CSS cleanup are still part of the phase, but they must support the overall finale rather than define it. I want this to be the moment visitors remember about the Lucky Meter."

Additional owner instruction, 2026-12-04: "I approve D1–D4. One important verification gate: before changing any typography or font configuration, verify the current sky-writing font in a real browser on the existing production baseline. Inspect the actual rendered font, not just the CSS font-family declaration. Confirm whether the loaded Next.js Playfair font is being used, whether the italic face is genuinely loaded, and whether the browser is falling back to another serif font. If the fallback finding is confirmed, implement the correct font fix. If it is not confirmed, do not make an unnecessary font-policy change."

## Scope

The finale of the Lucky Meter: the moment after the tier celebration when the Crystal Ball's
GoldenLeaf writes the Little Spark across the night sky. This specification covers the writing
itself — its type, its movement, its line stability, its finish — together with the closing flourish
and the sky-writing CSS cleanup that supports them. It also covers the browser verification of the
font origin that gates any typography or font-policy change.

Out of scope: the Lucky Spark collection and its thirty messages (their ids, text, order, selection,
weighting, daily history and persistence are frozen and are only consumed here), the wheel and
receptacle materials, the tier contract, the seasonal palettes, the plaque, the colour bar, the banner,
the selection maths, the reveal choreography and timings, the audio, the 3D scene, the Creative
Workbench instrument, the page composition, the production deployment and the visitor routes.

## The required outcome

The Spark must read as a sentence being written across a still night sky and must be the part a visitor
remembers: illuminated italic gold lettering in the loaded display face at the measured composition-safe size, arriving as a
written stroke, in a line that never re-flows or hops while it is being drawn, closing with a drawn
gold flourish that completes before Home and the countdown arrive. The flourish and the CSS cleanup are
supporting work for that finale; they are not its definition.

## Browser verification of the current font (gate, completed)

On the existing production baseline (`https://luckypickcanada.ca/lucky-meter`, real Chromium, 2026-12-04),
measured on the live page:

- **The loaded Next.js Playfair font is used.** The platform font of an element carrying the finale's
  class is `Playfair Display` / `PlayfairDisplay-Regular` with `isCustomFont: true`. The resolved
  `font-family` is `"Playfair Display", "Iowan Old Style", Georgia, serif`, and the production build
  publishes that family name beside `"Playfair Display Fallback"`. There is **no** fallback to Iowan Old
  Style or Georgia.
- **The italic face is not loaded.** Among 25 Playfair faces in `document.fonts`, **zero** are italic;
  every face is `normal`. Loading `italic 600 16px "Playfair Display"` resolves to the regular face, and
  the platform font that renders italic text is `PlayfairDisplay-Regular` — a synthesised oblique.
- Therefore the font-family declaration is correct and **must not be changed**; the justified font fix
  is limited to loading the genuine italic cut.

## Context

1. The thirty Little Sparks live in `app/lib/lucky-meter/sparks-and-seasonal-colours.js` (`spark-01`…`spark-30`),
   `little-sparks.js` re-exports them, `selection.js` draws uniformly excluding only the newest Spark,
   and `storage.js` keeps one Spark in history. Their messages are 38–74 characters and every one
   currently writes in exactly 3 800 ms, because the 32 ms-per-character raw time is clamped up by
   `sparkMinMs: 3800`; the punctuation weighting (1.6×) redistributes that fixed window rather than
   extending it. None of this changes.
2. The finale component in `components/LuckyMeterSkyWriting.tsx` renders the message word by word, one
   character at a time, with a maple-leaf writing tip and its comet trail, above a light shaft and an
   aurora, and nothing under reduced motion.
3. The typography is split across two conflicting declarations of `.lucky-sky-writing__text`: one requests
   Cormorant Garamond 500 at `clamp(1.05rem, 1.9vw, 1.42rem)` and one requests Playfair Display 600;
   the later one wins for the properties it sets, so the line today renders in Playfair at reading size.
4. Each word is a non-breaking inline block, but a word grows glyph by glyph, so the word being written
   can still hop to the next line mid-word — the completed words do not move, the current one does.
5. Each glyph enters with a 520 ms fade from 0.3 em, 4 px blur and a 1.4° rotation. At 51–100 ms per
   glyph several glyphs are mid-blur at once, so the line condenses in instead of being written.
6. When the line is promoted to `written` the writing tip is removed immediately, and the flourish that
   the stylesheet already animates (`:864`, `:882`, `:1027`) is never rendered: the finale has no
   closing stroke.
7. The sky-writing reduced-motion overrides sit ahead of later base rules, so for the line and the
   flourish the reduced-motion values do not currently take effect.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The message is the finale (Priority: P1)

As a visitor who has just finished a reading, I see the Little Spark written across a still night sky
in warm illuminated italic gold — one elegant line in the loaded display face at the measured composition-safe size, arriving
as a written stroke and closed by a drawn gold flourish — and it is the moment I remember about the
Lucky Meter.

**Why this priority**: The owner's whole objective is this moment; the flourish and the cleanup serve it.

**Independent Test**: Complete a reading at 390 px and at 1440 px and record five beats (10 %, 35 %,
60 %, 85 %, written) against the visual rubric below.

**Acceptance Scenarios**:

1. **Given** a completed reading, **When** the Spark begins, **Then** the line renders in the loaded
   Playfair Display family (the platform font is `Playfair Display`, not Iowan Old Style or Georgia).
2. **Given** the Spark writing, **When** glyphs arrive, **Then** they arrive in order with a short
   directional ink-in and the line reads as written rather than typed or condensed.
3. **Given** the written Spark, **When** the writing finishes, **Then** a gold flourish is drawn under
   the line and completes before Home and the countdown appear.
4. **Given** any completed reading, **When** the finale is shown, **Then** the message text is exactly
   one of the thirty existing Sparks, unchanged.

---

### User Story 2 — Written into a still sky (Priority: P1)

As a visitor, I watch a sentence being written into sky that has already made room for it: no finished
word ever moves, the current word never hops to another line mid-word, and the tiny golden tip stays on
the writing edge.

**Why this priority**: A line that jumps while it is being written cannot read as elegant; stability is
part of the beauty, not polish on top of it.

**Independent Test**: At two writing beats, compare the box of the first completed word and the position
of the tip; they must be identical. Repeat at 390 px and 1440 px.

**Acceptance Scenarios**:

1. **Given** a word that has started, **When** it is being written, **Then** its full width is already
   reserved, so it never wraps mid-word and no completed glyph moves.
2. **Given** the writing tip, **When** each glyph arrives, **Then** the tip sits at that glyph's edge.
3. **Given** the final line, **When** it wraps, **Then** the wrap is decided by whole words and the
   meter beneath does not move.

---

### User Story 3 — The finale closes (Priority: P1)

As a visitor, the written line is closed by a single drawn gold stroke under it, and only then do Home
and the countdown return.

**Why this priority**: The closing stroke is the "satisfying finish" the owner asked for; without it the
writing simply stops.

**Independent Test**: In the written state at 390 px and 1440 px, confirm the flourish is drawn, its box
adds no height to the finale, and `lucky-meter-home` appears only after it completes.

**Acceptance Scenarios**:

1. **Given** the written Spark, **When** the flourish is drawn, **Then** it is one gold stroke under the
   line, complete inside the existing 2 800 ms hold.
2. **Given** reduced motion, **When** the Spark is shown, **Then** the line and the flourish are both
   complete at once, with no cursor, no glyph animation and the countdown immediately.
3. **Given** the production build, **When** a visitor loads the meter, **Then** the finale imports no
   additional renderer, particle system or sound.

---

### User Story 4 — One sky-writing style to tune (Priority: P2)

As the developer, I can open one sky-writing rule set — one line declaration, no dead panel selectors,
one reduced-motion block that actually applies — so the finale can be tuned in one place.

**Why this priority**: The finale must be maintainable as the centrepiece; the cleanup exists to serve it.

**Independent Test**: Read the sky-writing section and the reduced-motion block: one line declaration, no
dead selectors, one reduced-motion block placed after every base rule it overrides.

**Acceptance Scenarios**:

1. **Given** `app/globals.css`, **When** the sky-writing rules are inspected, **Then** the line is
   declared once with the measured composition-safe size and 1.55 line-height.
2. **Given** reduced motion, **When** the sky-writing rules are inspected, **Then** its overrides come
   after the base rules they supersede and therefore take effect.

---

### Edge Cases

- A Spark that is shorter than the reserved height (most messages are 38–74 characters) still writes in
  the approved 3 800–5 200 ms window and does not move the meter.
- A restored finished Spark renders immediately, in `written`, with the flourish complete and no replay.
- A Spark resumed mid-write after a reload continues without replaying the completed line.
- A word that would end exactly at the line break wraps as a whole word; the tip follows it.
- A font that cannot be downloaded still renders a legible italic line and never blocks the finale.
- A tier whose message slot carries the tier sentence instead of the Spark keeps its existing height.
- Too narrow a viewport (320 px) keeps the composition contract.

## Requirements *(mandatory)*

- **FR-001**: The finale MUST consume the existing thirty Little Sparks exactly as they are; no message,
  selection, weighting, daily history, persistence or timing behaviour changes.
- **FR-002**: The finale's line MUST keep resolving to the loaded Playfair Display face; the browser
  verification above proves this is the current production render, so no font-family change is made.
- **FR-003**: The loaded Playfair Display MUST include a genuine italic face, and the finale's italic
  MUST come from that face rather than a synthesised oblique; the current production baseline has no
  italic face (0 of 25), so this is the only justified font-policy change.
- **FR-004**: The line MUST use the measured composition-safe size — `clamp(1.05rem, 1.9vw, 1.42rem)` with a 1.55
  line-height. A larger display-scale size MUST NOT push the bowl or plaque below the tested viewport or
  alter the existing responsive composition.
- **FR-005**: The message slot MUST reserve the finished line's height so the meter, Home and the
  countdown never move when the Spark arrives.
- **FR-006**: Each glyph MUST arrive in order with a short directional ink-in using opacity and transform
  only — no per-glyph blur filter during the finale.
- **FR-007**: A word MUST reserve its full width from its first glyph, so no completed glyph moves and
  no word wraps mid-word, and the writing tip MUST sit at the writing edge.
- **FR-008**: The writing MUST keep its existing 3 800–5 200 ms window and the storyboard's character
  and punctuation schedule; no stage, hold or dock timing may change.
- **FR-009**: When the line is written, a gold flourish MUST be drawn under it as the closing beat.
- **FR-010**: The flourish MUST add no layout: it is an absolutely positioned decorative stroke inside
  the finale, so the finale's box, the meter's position and every viewport composition are unchanged.
- **FR-011**: The flourish MUST complete inside the existing 2 800 ms final hold and before Home and the
  countdown arrive; it keeps its 160 ms delay and 1 000 ms draw.
- **FR-012**: The flourish MUST be decorative and hidden from assistive technology, and the completed
  line MUST remain exposed exactly once, only after the writing has finished.
- **FR-013**: Reduced motion MUST present the complete line and the complete flourish at once, with no
  cursor, glyph or flourish animation.
- **FR-014**: The sky-writing CSS MUST be one rule set: one line declaration using the measured
  composition-safe size (`clamp(1.05rem, 1.9vw, 1.42rem)`) and 1.55 line-height, no dead panel selectors,
  and one reduced-motion block ordered after the base rules it overrides.
- **FR-015**: The 320 px composition (stage above the Spark, the Spark above the dock), the 390 px
  reading, the desktop composition and the existing responsive-composition assertions MUST be unchanged.
- **FR-016**: The production build MUST remain strictly below 495 MiB, measured with the new italic face.
- **FR-017**: No new dependency, particle effect, extra sound, second renderer or competing animation
  system may be added.

## Success Criteria *(mandatory)*

- **SC-001**: Browser verification on a real Chromium records the finale's platform font as Playfair
  Display and its italic as a loaded Playfair italic face, with no synthetic oblique; the measurement is
  recorded in `evidence.md`.
- **SC-002**: The box of the first completed word is identical at two sampled writing beats, at 390 px
  and at 1440 px.
- **SC-003**: The flourish is complete before `lucky-meter-home` appears, at both viewports, and adds no
  height to the finale.
- **SC-004**: The 320 px composition assertions pass unchanged and the line is readable and unclipped at
  390 px and 1440 px.
- **SC-005**: `pnpm exec vitest run __tests__/lucky-meter-sky-writing.test.jsx`, `pnpm run test`,
  `pnpm exec tsc --noEmit` and `./freebuff-verify.sh --pre-submit` pass, and the measured production
  build is strictly below 495 MiB.
- **SC-006**: Reduced motion shows the complete line and flourish, with no cursor and the countdown
  immediately.
- **SC-007**: The thirty Sparks are unchanged — their ids and messages are identical — and the selection,
  exclusion and history tests pass.

## Visual evaluation approach

Five beats — 10 %, 35 %, 60 %, 85 % and written — at 390 px and 1440 px, judged against one rubric:

1. Does it read as a sentence being written in the sky, in the loaded Playfair italic, at the measured composition-safe size without clipping at the tested viewports?
2. Does the tip stay on the writing edge, and has any completed word moved between beats?
3. Does the flourish close the line, and is it complete before Home arrives?
4. Is the line legible and unclipped at both viewports, with the 320 px composition intact?
5. Does reduced motion present the finished line and flourish complete?

Objective checks belong to CI Visual QA: word-box stability between two samples, the flourish complete
before Home, and the contrast/legibility of the gold at both sizes. No local browser is run for these and
no captured image is committed; `evidence.md` records the browser font verification, which is the one
measurement taken in a real browser.

## Assumptions

- No committed screenshot baseline covers the Lucky Meter, so no baseline is updated and no capture is added
  to the repository.
- Playfair is not preloaded (`preload: false`); the new italic face is fetched only on routes that render
  the finale.
- `.lucky-spark-quote` / `.lucky-spark-quote__mark` are unused too, but they belong to the older Little
  Spark family rather than Sky Writing; this phase leaves them untouched for a separate decision.
- The merged receptacle phase is already in `main`; this feature starts from `62d55c89`.
