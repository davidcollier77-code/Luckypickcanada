# Active Context — Lucky Meter arrival polish (Spec 284)

**Updated:** 2026-12-09
**Base:** `main` at `e2c6c7e` (Spec 282 and Spec 283 merged).
**Task branch:** `freebuff/540dc809b78f4bdc6741a9b4`
**Spec Kit feature:** `specs/284-lucky-meter-arrival-polish`
**PR:** #2145 — https://github.com/davidcollier77-code/Luckypickcanada/pull/2145; regular, non-draft and unmerged for owner review.

## Current task

Make the Lucky Meter introduction arrive as one complete scene, replace the synthetic arrival
whoosh with natural woodland audio, and keep the full `/lucky-meter` route from scrolling away while
the experience is active.

## Implemented

- `LuckyMeterStage` reports `onReady` only after the complete 3D canvas is fully opaque (the complete
  CSS fallback is retained until opacity ≥ 0.99), when the CSS fallback is the final renderer, or
  when the parent locks the bounded fallback. `forceFallback` keeps the complete CSS meter if the
  bounded wait expires.
- `LuckyMeterArrivalLeaves` draws the 34-leaf resting pile while the readiness gate still hides the
  layer, calls `onReady` after that first draw, and starts its clock only when `active`. Its
  reduced-motion path holds the still pile for the authored resting pause and then reports cleared.
- `DailyResonance` combines the stage and leaf signals: a 5 s stage bound, a 1.2 s leaf bound, and a
  single `arrivalReady` reveal that unhides the complete stage and resting pile together. The
  introduction clock starts from that reveal. `data-arrival-pending`, `data-arrival-ready` and
  `data-arrival-ready-ms` expose the gate and measured wait.
- `components/LuckyMeterArrival.module.css` no longer animates the scene box. The retained light
  bloom starts at the reveal and brightens during the breeze.
- The arrival cue is now two genuine Mixkit recordings: `arrivalWind` (natural breeze through trees)
  and `arrivalRustle` (dry leaves), layered with a 700 ms wind fade-in, two short rustle accents and
  scheduled fade-outs. The wind is silent by 5.6 s and the last rustle by 5.9 s, before the 6.3 s
  Start gate; Start still fades any remaining arrival audio. The cinematic whoosh remains in
  `app/lucky-card-reveal.js`, not the Lucky Meter.
- `app/lib/lucky-meter/experience-scroll.js` and `use-experience-scroll-lock.ts` lock the full route
  with a fixed body, hidden document overflow, scrollbar padding, `touch-action: pinch-zoom`, a reset
  to the top and a saved `history.scrollRestoration`. The cleanup restores every inline style and the
  previous history setting. The compact widget never locks; `dockReady` unlocks the closing note and
  footer.
- `app/lucky-meter/layout.js` records `history.scrollRestoration` before hydration, keeps the
  original in `sessionStorage`, sets `manual` and scrolls to the top, so a refresh cannot land
  halfway down the experience. The client helper prefers the original for a later Forward visit.
- Tests cover stage readiness, leaf readiness, the audio layers and delivery, the Start gate, scroll
  lock/restoration and the first-frame/scroll/footer Playwright checks.

## Review follow-up

- Repaired the verified advisories: the rustle fade starts after its 400 ms fade-in; Start cancels queued arrival play/fade timers; the compact widget keeps its immediate arrival instead of the full-route readiness gate; a forced CSS fallback disposes the unseen Three.js scene; the closing note and footer are hidden and out of the tab order while locked; and the 390×568 short-portrait layout keeps Start in the viewport.
- The first-frame Playwright check captures Start in the same readiness snapshot as the scene, removing the race that failed Visual QA shard 2 on the initial head.
- The scroll-to-top on restore was not changed: it is the intentional top reset, and the finished-dock check proves the note and footer are reachable by scrolling.
- The low history-entry restoration finding is repaired safely: the inline script saves the real original in `sessionStorage`, and the lock prefers it over a later entry's `manual` value. A Back traversal can still leave the inactive meter entry marked manual because the browser only exposes that property on the active entry, but the next Forward visit now restores the real original. The focused scroll-lock test covers this path.

## Verified

- Focused scroll-lock Vitest: 6 tests passed; the focused six-file review set is 90 tests.
- Full Vitest: 147 files, 1,814 tests passed after the scroll-restoration follow-up.
- TypeScript `--noEmit`: exit 0.
- Clean production build: exit 0; `.next` + `public` = 418.64 MiB, below 495 MiB.
- `./freebuff-verify.sh --pre-submit`: exit 0; 435 Python checker tests OK.
- Playwright `tests/visual/lucky-meter-arrival-entry.spec.ts`: 10 passed, 2 skipped across
  desktop 1440×900, mobile 390×844 and mobile 412×915, with the 360×780 first-frame/scroll check on
  the desktop project. The skipped cases are only the mobile duplicates of that self-sized viewport.
- `tests/visual/shard-plan.json` arrival weight updated to 247,500 ms; the scheduling test passes.
- Production A17 check at 360×780, DPR 3, 4 GB: passed. Production arrival spec: 5/5 passed. Combined `.next` + `public`: 476,344,561 bytes (454.28 MiB), below 495 MiB after the scroll-restoration follow-up.
- `./freebuff-verify.sh --pre-submit`: 435 Python checker tests passed.
- Local production-build first-frame probe at 390×844: at readiness the leaf canvas reported phase
  `resting`, 34 leaves and 38,510 non-transparent pixels while Start was still hidden (`data-ready`
  false, opacity 0); a canvas capture confirms the resting pile.

## Not verified

- No subjective listening review was possible. The Mixkit licence, source pages and signal
  measurements are documented in `public/sounds/lucky-meter-arrival-audio-sources.md`; the owner
  should audition both WAVs.
- Direct visits may stay silent until a user gesture unlocks the browser audio context; this is the
  existing Howler/autoplay policy, not a new restriction.
- No physical iOS/Android device was available. The scroll lock/restoration was verified in
  Chromium at the four planned viewports.
- The workspace runs Node 24.22.1 while the repository pins Node 26.x; CI's pinned runtime remains
  authoritative. Chromium needed the repository's private library prefix before Playwright launched.
- If Canvas 2D is unavailable, the decorative leaf layer cannot draw; the complete meter still
  appears and the bounded fallback releases Start at 6.3 s.
- A full-page first-frame screenshot is not reliable in this headless environment because the
  compositor can stall after readiness and the capture can land after the 5.6 s leaf exit. The
  readiness DOM, painted canvas pixel count, canvas capture and Playwright first-frame assertions
  cover the first frame instead.

## Preserved

- Four seasonal palettes, every colour value, number and percentage selection, tier rules,
  persistence and result behaviour are unchanged.
- Wheel choreography, percentage progression, wheel/percentage synchronisation and wheel audio
  cues and timing are unchanged.
- The complete CSS fallback remains the no-WebGL and bounded-stall presentation.
- Spec 282's settled-pile composition and authored 2.8 s hold + 2.8 s breeze + 0.7 s quiet beat are
  preserved.

## Next

- Keep the PR open and unmerged for owner review.
- The owner should audition the two arrival WAVs and, if desired, verify scroll behaviour on a
  physical iOS Safari device.
