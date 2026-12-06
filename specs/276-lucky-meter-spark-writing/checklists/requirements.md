# Requirements quality checklist: Lucky Meter Spark Writing

**Purpose**: Reviewer-owned check that the Spec 276 requirements are complete, measurable and
consistent with the protected areas they touch.
**Created**: 2026-12-06
**Feature**: `specs/276-lucky-meter-spark-writing/spec.md`

## Measurability

- [x] CHK001 The dust size is expressed as a projected CSS size with a numeric target and a
      tolerance, independent of device pixel ratio.
- [x] CHK002 Distinct-mote counts are stated for both full and constrained tiers at midpoint and
      hold, rather than as a vague "more visible".
- [x] CHK003 Distribution is measurable: top-band count, horizontal span and the forbidden lower
      band each carry a number.
- [x] CHK004 Hold retention has its own threshold instead of being implied by the midpoint one.
- [x] CHK005 The wipe has a measurable mid-window condition (partial clip) and a layout invariant.

## Consistency and preservation

- [x] CHK006 The requirements keep the existing Points object, counts, seed and schedule; no second
      particle surface or renderer is permitted.
- [x] CHK007 Message, typography, timing, spacing, layout, cursor, hold, storage and tiers are
      explicitly out of scope.
- [x] CHK008 Reduced motion is covered for both the dust and the wipe.
- [x] CHK009 `app/globals.css` protection is acknowledged and the wipe is scoped to a CSS module.
- [x] CHK010 The dust is described as accompaniment; the requirements never claim it forms letters.
- [x] CHK011 The wake path cannot restart a failed surface, and the scene keeps its settle stop.

## Verification

- [x] CHK012 The before/after capture plan covers both viewports at midpoint and hold.
- [x] CHK013 Build-size, full-suite, TypeScript and pre-submission checks are named as success
      criteria.
- [x] CHK014 No existing checker, workflow, baseline or test is weakened by the requirements.

## Notes

- Items are marked only after review of the spec against these criteria.
