# Requirements checklist: Arrival after the entry layer

**Purpose**: Confirm the specification is complete, testable and within the owner's scope before approval.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Scope and preservation

- [x] CHK001 The change is one derived gate in the destination, not a second preloader or a revert of PR #2167.
- [x] CHK002 `components/LuckyMeterEntryTransition.jsx`, `app/lib/lucky-meter/entry-transition.js` and `app/lib/lucky-meter/entry-readiness.js` are unchanged.
- [x] CHK003 The readiness facts, the exit condition and the 340 ms fade are unchanged.
- [x] CHK004 The wording, the maple leaf, the gold ring and the transition layout are unchanged.
- [x] CHK005 The meter, artwork, aurora, leaves, breeze, celebration, result panels, Spark, audio, selection and reveal order are unchanged.
- [x] CHK006 `data-arrival-pending`, the CSS reveal rule, `setArrivalReady` and `reportLuckyMeterEntryRoute` are unchanged.

## Arrival behaviour

- [x] CHK007 The introduction does not start while the entry phase is `preparing`.
- [x] CHK008 The introduction starts when the entry phase becomes `revealing`.
- [x] CHK009 A direct visit behaves exactly as before.
- [x] CHK010 The compact widget is unaffected.
- [x] CHK011 The bounded Start fallback cannot run behind the layer and keeps its existing duration.
- [x] CHK012 An introduction that has started is not restarted or rewound when the entry ends.

## Verification

- [x] CHK013 A focused test covers the hold, the start, the direct visit and the no-revive sequence.
- [x] CHK014 The homepage press is checked on the slow phone profile against the production build.
- [x] CHK015 TypeScript, the focused suite and `./freebuff-verify.sh --pre-submit` pass.
- [x] CHK016 The production build stays strictly below 495 MiB.
