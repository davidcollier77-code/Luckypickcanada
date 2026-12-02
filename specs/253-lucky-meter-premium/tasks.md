# Tasks: Lucky Meter Premium Construction and Reveal Presentation

**Input**: Design documents from `specs/253-lucky-meter-premium/`

**Prerequisites**: `spec.md`, `plan.md`

**Tests**: Required — the dimensional-renderer suite, the stage suite, the arrival-leaf suite and
the Playwright layout suite. Two tests change deliberately because the owner's requested
behaviour replaces what they asserted; no check is skipped.

## Phase 1: Meter construction

- [X] T001 Enlarge and reshape the chamber cell: bevel-rounded colour block, glass face layer,
      dark gasket and a raised gold frame, with the exact palette HEX still driving the block.
- [X] T002 Add the layered gold housing detail: extra machined bands, a studded plate border and
      tapered spokes.
- [X] T003 Instance the repeated static gold parts so added detail does not add draw calls.
- [X] T004 Rebuild the bowl as a closed thick-walled lathe with cut facets, a polished rim and a
      liquid body held inside the inner wall.
- [X] T005 Extend the crystal shader with a real reflection band, wall-thickness depth and two-wall
      response, bounded per quality tier.
- [X] T006 Enrich the reflection environment and the centre well (fuller laurel, engraved well
      surface) without adding lights beyond the resolved budget.

## Phase 2: Reading presentation

- [X] T010 Replace the colour panel's HEX with the readable name and season, plus a colour chip.
- [X] T011 Remove the HEX from screen-reader announcements.
- [X] T012 Update the four tests that asserted a visitor-facing HEX to assert the readable name
      and the absence of a HEX.

## Phase 3: Composition

- [X] T020 Raise the phone stage size and offset it lower while keeping the reserved space above.
- [X] T021 Keep desktop, tablet and landscape framing as they are.

## Phase 4: Sequences

- [X] T030 Add an assembly phase to the arrival leaves: leaves fall into a layered pile, settle,
      then lift on the existing wind inside the existing duration.
- [X] T031 Rewrite the arrival-motion coverage to assert accumulation, settle and lift, keeping the
      total-duration assertion.
- [X] T032 Give the Spark finale presentation-only arrival lighting, depth and glow while keeping
      the saved artwork, cursor, timing and character schedule.

## Phase 5: Verification

- [X] T040 Focused Vitest suites for the changed modules (72 tests).
- [X] T041 Full `pnpm run test` (1,432 tests) and `pnpm exec tsc --noEmit` (exit 0).
- [X] T042 `./freebuff-verify.sh`: frozen install, Spec Kit gate (with `SPEC_KIT_BASE_REF=FETCH_HEAD`
      because the local `main`/`origin/main` refs were stale), Python checker suites, tsc, Vitest and the
      Next.js build all pass. A clean build measured 426,176,512 bytes (406.44 MiB) including `public`,
      strictly below 495 MiB; the script's cache-inclusive 617.37 MiB is accumulated `.next` dev cache.
- [X] T043 Playwright responsive-composition suite on the desktop project: 8/8 layout tests pass
      (320, 360, 390, 412, 430, landscape, tablet, desktop) on a private port, after the 360 case
      exposed a 2 px overflow that the final phone sizing fixes. The cinematic stored-state suites
      are exercised by the repository's Visual QA workflow on the pull request.
- [X] T044 Memory Bank update and the owner handoff.

## Phase 6: Seasonal palette follow-up

- [X] T050 Construct the twelve chamber fill and glass materials from the palette the visitor's
      local date resolves, keeping the fixed highlight colour only as the no-palette fallback and
      leaving the parent palette path untouched.
- [X] T051 Verify the seasonal colours in the rendered wheel: focused Vitest (seasonal colours,
      stage, arrival leaves), `tsc --noEmit`, and a live WebGL capture on the current date sampled
      for all twelve palette HEX values.

## Phase 7: Review follow-ups

- [X] T060 Guard the crystal shader's inner-wall term against a zero-length radial normal, which
      the closed bowl's upward-facing floor triangles produce, so the bowl floor can no longer take
      a NaN colour or alpha.
- [X] T061 Return a pre-drop arrival leaf as explicitly hidden (`visible: false`, `alpha: 0`) instead
      of relying on the renderer's alpha threshold, with a focused test for a leaf still waiting.
- [X] T062 Remove the unused `drawSpacedText` helper and correct the wreath comment to the actual
      per-side counts: nine on the high tier, six on the constrained one.
- [X] T063 Assert on the built scene that all twelve chamber fill and glass materials carry the
      palette the local date resolves, before any parent palette arrives.
