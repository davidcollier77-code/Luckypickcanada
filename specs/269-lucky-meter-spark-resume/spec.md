# Feature Specification: The Spark Resumes — Saved Start and Font Resilience

**Feature Branch**: `freebuff/de975cee3a5a1fa1a3a9d487-spec-269`

**Created**: 2026-12-05

**Status**: Implemented — verification in progress

**Input**: Owner instruction: "I approve the two-PR plan, with audio folded into Spec 270, PR 2 stacked on PR 1, and the proposed CSS-variable hooks. Switch to Build Mode, verify that 'main' contains #2124, and begin Spec 269. For each PR, review the reviewers' feedback and independently validate their suggested fixes. Get each PR as close to merge-ready as possible so all I need to do is provide the required approvals and complete my final review."

## Scope

Spec 269 makes the Little Spark survive a refresh and a slow font without replaying itself. It
persists the one wall-clock start of the writing, resumes the exact revealed glyph from that start,
completes the writing exactly once when the window has already passed, and gates the first glyph on
the genuine italic face inside the existing start delay. It also keeps a legacy payload (no saved start)
from restarting more than once and ignores a saved start from another day.

This specification does not change the Spark message, its selection, weighting, daily history, the
3,800–5,200 ms writing window, the storyboard timings, the tier celebration, Home or the countdown,
`app/globals.css`, the audio cues (they belong to Spec 270), the DOM scene expansion (Spec 270), the
3D scene, the Creative Workbench, the production deployment or the visitor routes.

## Context

1. The Spark's character schedule is absolute: each character has one cumulative deadline, and the
   last deadline is exactly `getSparkWritingMs(message)` inside the frozen 3,800–5,200 ms window.
   The writer already catches up after a late frame.
2. Before this change the saved payload knew only whether the Spark had completed. A refresh during
   the writing restarted the line from its first glyph, and a refresh after the window had passed
   could leave a writing state that could never complete.
3. The italic Playfair face is requested with `preload: false`, so the first glyph may arrive before
   the genuine italic face and be swapped later, moving the first letters.
4. The merged base `2727525a` (`#2124`) contains the sky-writing finale; this feature starts from it.
5. The approved two-PR plan places the audio cues and the DOM scene expansion in Spec 270, stacked on
   this PR. The CSS-variable hooks for those layers are also Spec 270 work; this PR touches no CSS.

## User Scenarios & Testing *(mandatory)*

### User Story 1 — The Spark resumes exactly (Priority: P1)

As a visitor who refreshes while the Little Spark is being written, I see the sentence continue from
the exact glyph I had already reached, without the completed line being rewritten or replayed.

**Why this priority**: A refresh that restarts the centrepiece breaks its illusion and the "moment I
remember" objective.

**Independent Test**: Seed a valid result with a saved start half-way through the window, render the
meter, and assert the exposed revealed count is the same prefix, every resumed glyph has no entrance
animation, and the completed count stays the same.

**Acceptance Scenarios**:

1. **Given** a saved start and a valid result for today, **When** the meter mounts, **Then** the
   writer resumes at the exact glyph for that elapsed time.
2. **Given** the resumed writer, **When** it mounts, **Then** every already-written glyph is present
   with `data-resumed="true"` and no entrance animation, and exactly one writing tip is on the edge.
3. **Given** the resumed writer, **When** the remaining schedule finishes, **Then** completion is
   reported and persisted once, the saved start is cleared, and the flourish appears.

---

### User Story 2 — The first glyph waits for the real italic (Priority: P1)

As a visitor, the first written glyph is already set in the genuine italic Playfair face, so the first
letters never jump when a fallback is swapped for the real face.

**Why this priority**: The line is the centrepiece; a visible first-letter swap undermines the
"illuminated italic" quality the finale is built on.

**Independent Test**: Resolve the gate with an already-loaded face, with a face that loads before the
bound, with a face that never loads, and with no font support; each path must start the writing inside
the existing 1,300 ms delay and never throw.

**Acceptance Scenarios**:

1. **Given** the italic face is already loaded, **When** the start delay elapses, **Then** the writing
   begins synchronously at that delay without an extra wait.
2. **Given** the face is still loading, **When** the start delay has not elapsed, **Then** the gate
   waits at most 1,200 ms, inside that delay, and starts as soon as the face settles.
3. **Given** the face cannot load or is unsupported, **When** the start delay elapses, **Then** the
   writing begins with the fallback italic and the finale is not blocked.
4. **Given** reduced motion, **When** the reading is restored, **Then** the full line is presented at
   once and the gate is skipped.

---

### User Story 3 — Completion and legacy payloads finish exactly once (Priority: P1)

As a visitor who refreshes after the Spark window has already passed, I see the Spark complete and Home
arrive; as a visitor with an older stored result, the Spark restarts at most once and then records a
start so the next refresh resumes.

**Why this priority**: A saved result must never become an unfinished Spark that can never complete.

**Independent Test**: Seed an elapsed start beyond the window and assert the completion is written once;
seed a legacy payload without a start and assert exactly one restart and a saved start; seed another
day's start and assert it is ignored.

**Acceptance Scenarios**:

1. **Given** a saved start older than the whole window, **When** the meter mounts, **Then** the Spark
   is completed, the saved start is cleared and Home arrives.
2. **Given** a legacy payload without a saved start, **When** the meter mounts, **Then** the writing
   restarts once and the new start is persisted.
3. **Given** a saved start from another local date, **When** the day does not match, **Then** the start
   is ignored and the stale result is never shown as today's.
4. **Given** a completed Spark, **When** the day rolls over or a new reading starts, **Then** the saved
   start, the resumed elapsed time and the writing flags are cleared.

---

### Edge Cases

- A saved start in the future (clock skew) resumes at zero elapsed time instead of waiting forever.
- A corrupt, negative or non-numeric start loads as no start; the Spark restarts once.
- A result completed but with an unfinished writing state finishes once at mount, not twice later.
- A refreshed component that has reached the whole window reports completion once; it does not leave a
  cursor or a writing line that can never finish.
- Reduced motion restores the complete line, the flourish, Home and the countdown at once.
- A refresh after the Spark completed shows the finished line, the flourish and the dock immediately.

## Requirements *(mandatory)*

- **FR-001**: The stored meter payload MUST persist the Spark's one wall-clock start as
  `sparkStartedAt`; a missing, corrupt or non-positive value MUST load as no start.
- **FR-002**: The saved start MUST be written at the first glyph, after the font gate, and MUST never
  be overwritten by a later resume.
- **FR-003**: A refresh during the writing MUST resume at the exact revealed glyph, computed from the
  saved start and the existing absolute character schedule, and MUST NOT replay finished glyphs.
- **FR-004**: Every resumed glyph MUST be presented immediately with `data-resumed="true"` and no
  entrance animation; the tip MUST remain the single writing tip on the edge.
- **FR-005**: A saved start older than `getSparkWritingMs(message)` MUST complete the Spark once,
  clear the saved start and dock Home.
- **FR-006**: A legacy payload without a saved start MUST restart the writing once and record a start;
  a subsequent refresh MUST resume.
- **FR-007**: A saved start MUST be ignored when the stored result is not for today's local date.
- **FR-008**: The genuine italic Playfair face MUST be requested before the first glyph, with a
  bounded wait of at most 1,200 ms inside the existing 1,300 ms start delay; the gate MUST never throw.
- **FR-009**: An already-loaded, unsupported or reduced-motion path MUST start synchronously at the
  existing start delay, without an extra microtask or wait.
- **FR-010**: The message, selection, weighting, daily history, storyboard schedule, 3,800–5,200 ms
  window, celebration, Home and countdown behaviour MUST remain unchanged.
- **FR-011**: The saved start MUST be cleared on completion, a new reading and local midnight, and
  MUST be saved as `null` for a new reading.
- **FR-012**: The storage version MUST remain unchanged, so an existing payload is still readable and
  a legacy payload is handled without a migration reset.
- **FR-013**: No CSS, audio cue, DOM scene, renderer, dependency or public route MAY change in this
  phase; those belong to Spec 270 and later work.

## Success Criteria *(mandatory)*

- **SC-001**: A refresh with a saved start resumes at exactly the revealed count of that elapsed time,
  with no completed glyph replayed.
- **SC-002**: The completed count and the saved start are among today's values; another day's start is
  ignored and never shown.
- **SC-003**: A saved start beyond the writing window finishes the Spark once; a legacy payload
  restarts once and records a start.
- **SC-004**: The font gate starts synchronously for an already-loaded or unsupported face, waits at most
  1,200 ms for a loading face, never rejects and never blocks the finale.
- **SC-005**: The message text, Spark selection, daily history and the 3,800–5,200 ms window are
  identical to the base, and the focused tests, full suite, typecheck, pre-submission checks and build
  pass with the build below 495 MiB.
- **SC-006**: Reduced motion presents the complete line and the flourish with no cursor and Home at
  once, as before.

## Assumptions

- No new dependency is added; the gate uses the browser's own `FontFaceSet`.
- The workspace restores dependencies under Node 26 (`26.x`), the repository's declared engine.
- Visual and layout checks remain in CI Visual QA, as in Spec 268; no committed baseline or capture is
  added.
- Spec 269 does not touch `app/globals.css`; the CSS-variable hooks approved for the scene and audio
  belong to the stacked Spec 270.
