# Evidence and measurements — Lucky Card Reveal plasma capture (Spec 329)

Measured locally on 2026-12-21 with Node v26.15.1 and pnpm 10.30.3, against the production build. All browser checks ran in headless Chromium (software rendering) with `CI=1`, `--workers=1` and `--retries=0`.

## Production build and budget

- Command: `rm -rf .next && NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=1536 pnpm run build` (exit 0, "Build completed successfully"). The heap cap avoided an environment OOM on the 3.9 GB workspace VM; no project configuration changed.
- Size immediately after the clean build: `.next` 422,739,553 B + `public` 43,543,123 B = **466,282,676 B = 444.682 MiB**, strictly below the 495 MiB cap (50.318 MiB headroom).
- Compared with the Spec 328 baseline (465,391,698 B = 443.832 MiB): +890,978 B (+0.850 MiB), of which the new bundled audio asset accounts for 375,465 B and the public source document 1,262 B; the rest is the added runtime Canvas/audio code.
- One new locally bundled asset: `public/sounds/lucky-card-plasma-charge.mp3` (Mixkit 904 "Electricity reactor buzz", 12.06 s, 44.1 kHz MP3, 375,465 B; Mixkit Sound Effects Free License; documented in `public/sounds/lucky-card-audio-sources.md`). No new dependency, renderer, clock, timeline, preloader, registry, audio system, route or DOM lighting marker.

## Code quality and structural checks

- `pnpm exec prettier --check app/lucky-card-reveal.js __tests__/lucky-card-reveal-presentation.test.js __tests__/reveal-audio-delivery.test.js tests/visual/lucky-card-reveal-vfx.spec.ts` — PASS.
- `pnpm exec tsc --noEmit` — PASS (exit 0).
- `git diff --check` — PASS (exit 0).
- `pnpm exec vitest run __tests__/lucky-card-reveal-presentation.test.js __tests__/reveal-audio-delivery.test.js` — **31 tests passed** (25 presentation + 6 audio delivery). Existing Spec 327/328 guard strings, keyframes, timings, tier hit counts (3/4/5), overlays/five lighting markers, cleanup/context-loss/reduced-motion gates and thresholds are preserved; new blocks pin the capture choreography contract, live-metric/projected-width tracking, audio ramp/retiming, and plasma-charge delivery/licence metadata.

## Real-flow browser verification

| Check | Result |
| --- | --- |
| `tests/visual/lucky-card-reveal-vfx.spec.ts` full suite, desktop + mobile-390 + mobile-412 | **57/57 passed**, 8.7 min, no retries |
| New capture test (all tiers, 3 projects) | **3/3 passed** (desktop 37.6 s, mobile-390 37.3 s, mobile-412 37.3 s) |
| New audio schedule test (all tiers, 3 projects) | **3/3 passed** (~3–4 s each) |
| Adjacent `tests/visual/lucky-reveal-selection.spec.ts` + `tests/visual/crystal-ball-daily-limit.spec.ts` | **13/13 passed**, 43.6 s |

The new capture test loops Standard (3 hits), Premium (4 hits) and Flagship (5 hits) through the real `/reveal` flow and checks:

1. **Gather before contact** — plasma is painted around the card before the first detected motion (ring electric pixel samples above 200; e.g. 1,643 at t=336 ms in the Premium desktop calibration run), while the foreground core of the artwork face stays clear (≤12 % of core pixels at gather samples, effectively 0 before the wash).
2. **Contact and reaction** — for every non-final strike, contact energy at the card edges exceeds 1,500 ring pixels, the brief foreground wash crosses the card face (fgCore > 300, threshold 12 alpha so translucent wash is counted), and the card moves at the contact milestone in the authored direction (x/y kick).
3. **Progressive persistent capture** — after beams retract, attachments remain around the card (gap ring averages observed 5,683–10,841 across calibration runs), capture does not shrink between hits, and the brief wash clears from the card face before the next strike (gap fgCore < 50 % of contact peak).
4. **Readable artwork** — over all pre-flip samples the translucent wash covers less than 90 % of the sampled core pixels even at its peak, and strong/opaque foreground electric pixels (alpha ≥ 110) cover less than 20 % of the core. Observed peaks stay under these bounds on all three tiers and viewports.
5. **Final latch and flip tracking** — the final grip peaks at 8,974–10,223 ring pixels and 2,236–2,352 foreground latch pixels in calibration runs; during the 3D turn, the card rotates past 25° and moves > 8 px while capture pixels follow the projected card (ring > 300, foreground ring > 80); the reveal stage appears after the flip end (800–1,900 ms after flip start) and post-flip release/reveal energy is present (foreground ring > 60).
6. **Audio schedule** — an instrumented `AudioContext` probe maps buffer durations to cues and asserts the Web Audio source/gain timings per tier: impact at `contact − 0.02` (seek 0.24 s, 1.2 s duration, fade 0.85 s), shake at `contact − 0.03` (0.62 s, fade 0.35 s), lock at `contact − 0.04` (0.85 s, fade 0.15 s), discharge at flip start (seek 1.45 s, 2.7 s, fade 1.5 s), snap at `flipEnd − 0.62` (seek 0.6 s, 0.85 s, fade 0.25 s), the unchanged post-flip arc, and the plasma charge bed: delay 0, ramp to tier peak 0.46/0.52/0.58 at final contact, hold, and 1.6 s fade ending at `flipEnd + 0.4 s`. The Standard dev probe measured the charge source at delay 0 with a 5.4 s play window, gain ramp 0.46 at 3.6 s (final contact), hold at 3.8 s, fade to 0.001 at 5.4 s (flip end + 0.4 s), and matching impact/shake/lock/discharge/snap offsets. Howler fallback mirrors the retimed delays and scheduled fades.

Instrumented capture sampling ran at ~60 ms intervals from Canvas mounting; early frames on the software renderer can be sparse, so the tests tolerate sampling phase while requiring the events above across the full sequence.

## Capture review

Six curated 3×2 contact sheets (JPEG, quality 76, total 1,047,007 B) were generated from the production build and reviewed for every tier on desktop 1440×900 and mobile 390×844. Frames per sheet: `1-gather`, `2-first-contact`, `3-progressive-grip`, `4-final-latch`, `5-mid-flip`, `6-aftermath`.

- `standard-desktop.jpg` (145,766 B) and `standard-mobile.jpg` (200,289 B)
- `premium-desktop.jpg` (148,662 B) and `premium-mobile.jpg` (200,163 B)
- `flagship-desktop.jpg` (148,592 B) and `flagship-mobile.jpg` (203,535 B)

Review notes:

- **Gather:** a bright plasma core with short rays and a continuous arc sits on the tier's beam side while a cyan halo and orbital filaments wrap the card; the artwork face is clear before contact on all tiers and viewports.
- **First contact:** the beam visibly terminates at the card perimeter/corner with a contact flare and edge wrap; the card is displaced in the beam direction. Desktop and mobile layouts stay within the viewport with no overflow.
- **Progressive grip:** after the first strike, perimeter hooks/threads and taut tethers remain around the card, with a brighter outline tracer; the card face and lettering stay clearly readable.
- **Final latch:** the final strike produces a decisive contact flare and tightening perimeter/constriction with the core pulled inward. The brief manifestation wash/contact flare is brightest at the left/leading edge (strongest in the Standard mobile frame); the artwork remains readable around it and the wash clears before the flip completes.
- **Mid-flip:** the card is edge-on or turning with capture filaments and the pulling arc hugging the narrowed projected card on all tiers; the Standard and Flagship frames show the back face and the capture ring still attached.
- **Aftermath:** the revealed front (Standard bronze `THE NUMBER SEEKER`, Premium silver `THE NORTHERN LIGHTS`, Flagship gold `LUCKY GOLDEN PICK`) appears with the existing tier metal/molt/reflection and countdown, connected to the capture by the short post-flip release. Layout, wording and controls are unchanged.

Temporary full-resolution captures and the capture script were deleted before commit; only the six referenced contact sheets are kept in the repository.

## Evidence collection health

`specs/329-lucky-card-plasma-capture/` contains the Spec Kit documents plus six referenced JPEG contact sheets (1,047,007 B). No duplicated or superseded captures remain, and temporary captures (`artifacts/`-equivalent `.tmp-captures/`) are removed. Memory Bank files retain prior Spec 323/327/328 history; only the new current-task sections were added.

## Limitations

- The supplied reference `11253.mp4` was not present in the workspace; no frame-level comparison against it was possible.
- Browser verification ran only in headless Chromium with software rendering. No hardware GPU, WebKit/Safari, physical phone, or audible speaker/headphone check was possible; frame pacing and sound feel on real devices remain for the owner and CI shards.
- An independent audio listener was not available: audio synchronization is verified by the instrumented Web Audio schedule probe and decoded-envelope measurements, not subjective listening.
- GitHub Actions checks (application verification, build validation, Visual QA shards, OpenNext/Wrangler validation) run after the PR is opened and are not claimed as passed locally.
