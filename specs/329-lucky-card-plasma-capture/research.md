# Research: Lucky Card Reveal plasma capture

## Repository findings

- Current component: `app/lucky-card-reveal.js` (5652 lines), JSX-in-`.js`; cannot be rendered directly in Vitest, so structural guards + Playwright real-flow tests remain the coverage model.
- Spec 327/328 already provide 8 px body, 7 slices, 1100 px perspective, lighting overlays, directional Motion reactions, tapered discharges, post-flip molten aftermath, guarded lifecycle and three-tier browser coverage. These must not be reimplemented.
- Live production `/reveal` (verified 2026-12-21) has 7 edge slices and 16 finish layers, matching the merged code.
- `11253.mp4` is not present in the workspace; no frame-level reference was available.

## Measured existing audio envelopes (decoded in Chromium, 40 ms bins)

| Cue | Duration | Onset | Peak | Active end | Notes |
| --- | --- | --- | --- | --- | --- |
| standard_beam_shot | 1.35 s | 0.18 s | 0.32 s | 0.73 s | Good approach before 0.4 s contact |
| standard_final_beam | 3.11 s | 0.12 s | 0.87 s (sustained 0.64–1.0) | 1.62 s | Peak lands near contact with seek 0.45 |
| standard_beam_impact | 6.04 s | 0.26 s | 0.74–0.87 s | ~4.2 s | Ramp 0.26–0.55; schedule previously started at 0.72 seek 0.19 s before contact, skipping onset |
| standard_card_shake | 0.90 s | 0.08 s | 0.40 s | 0.76 s | Schedule moved to contact −0.03 s |
| standard_final_lock | 1.10 s | clicks at 0–0.12 s and 0.20–0.28 s | — | 0.31 s | Two clicks; new schedule puts them at contact and flip start |
| standard_final_discharge | 6.83 s | low sputters 0.44/0.80 s | 2.32 s swell (0.72–0.77 through 2.0–2.6 s) | 6.33 s | Previous 2.1 s window + immediate fade cut the swell; new seek 1.45 s and delayed fade align it with flip landing/reveal |
| standard_reveal_snap | 1.45 s | 0.04–0.12 s | 1.23 s | 1.40 s | Previous early fade muted the 1.23 s peak; new schedule lands it at flip end |
| standard_electrical_arc | 2.81 s | 0.25 s | 0.41 s | 2.60 s | Flickers/post-flip arc unchanged |
| beam_energy (legacy) | 0.20 s | 0.00 s | 0.00 s | 0.04 s | Single blip; not a usable tension riser |

`standard_final_beam.mp3` and `standard_final_discharge.mp3` are byte-identical to Mixkit preview assets 2596 and 2601, confirming the bundled standard set is Mixkit-sourced. The new plasma-charge bed uses the same provider and licence family.

## New audio source

- **Mixkit 904 "Electricity reactor buzz"**, https://mixkit.co/free-sound-effects/electricity/ , asset preview `https://assets.mixkit.co/active_storage/sfx/904/904-preview.mp3` (12.06 s, 375 KB, 44.1 kHz mp3), Mixkit Sound Effects Free License.
- Measured envelope: low-level continuous buzz, peak 0.26, RMS 0.072, active entire 12 s — suitable as a continuous bed whose gain ramps from 0.05 to a tier peak (0.46/0.52/0.58) at final contact, holds through the latch and fades over 1.6 s to flip end + 0.4 s. Bundled locally as `public/sounds/lucky-card-plasma-charge.mp3`; no hotlink.

## Technical choices

- No new clock: all capture state derives from `elapsed`, `hitLocalTime`, `totalHits`, `particlesRef` seed and the existing `rafStartTimeRef`.
- Live frame reads: `readCardMetrics(cardRef.current)` + `readProjectedCardWidth` once per frame; bounded drawing only around the card.
- Capture sites use normalized perimeter positions so the same code hugs the card, shrinks with projected width during the flip, and works on all viewport sizes.
- Pre-flip Canvas time boundaries change only inside the Canvas drawing: contact/wrap/approach are aligned to the existing 0.4 s contact and 0.6 s flip milestones; Motion keyframes, audio constants, storage and completion deadlines stay bit-identical.
- Reduced motion, canvas failures, context loss and detail scaling reuse existing gates and the `detail` factor.
