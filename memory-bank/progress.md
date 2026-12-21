# Project Progress — Significant Milestones

## 2026-12-21 — Lucky Card Reveal magical plasma capture (Spec 329)

- On branch `freebuff/d648d98b3d0d44af234b5860` from base `e64c4caad0b54089abc6a979ee487488b0ebbb97` (`main`, Spec 328 merged), refined the existing `/reveal` Canvas/audio choreography without new dependencies or architecture changes. Added live card-box + projected flip-width sampling and shadowed helpers in `app/lucky-card-reveal.js`: `drawPlasmaGather` (bright core outside the silhouette, orbital filaments, clipped probing tendrils), `drawPlasmaCapture` (12 clockwise perimeter sites with progressive hooks, curl fingers, glints, clipped taut tethers, perimeter thread/tracer, final constriction and pulled-in core, bounded translucent manifestation wash), and `drawCaptureRelease` (0.55 s connected handoff before the unchanged molten aftermath). Pre-flip Canvas contacts/wraps now touch and follow the live card through the 3D flip at the existing 0.4 s contact and 0.6–1.8 s flip; Motion keyframes, timings, hit counts, artwork, `CardFinish`, overlays, tier identities, storage/navigation, reduced-motion, fallbacks and lifecycle are preserved.
- Retimed existing audio cues to measured envelopes, added optional gain ramps to `scheduleWebAudio`, and bundled one licensed real recording `public/sounds/lucky-card-plasma-charge.mp3` (Mixkit 904, 375,465 B) through the existing preload/Howl/Web Audio/Howler-fallback system; documented in `public/sounds/lucky-card-audio-sources.md`. No synth audio, hotlinks or duplicate audio system.
- Extended `__tests__/lucky-card-reveal-presentation.test.js` and `__tests__/reveal-audio-delivery.test.js` (31 focused tests pass) and `tests/visual/lucky-card-reveal-vfx.spec.ts` with real-flow capture sampling and instrumented Web Audio schedule tests across all three tiers; added Spec 329 artifacts, evidence `specs/329-lucky-card-plasma-capture/evidence/measurements.md` and six reviewed tier/viewport JPEG contact sheets (1,047,007 B).
- Verified locally (Node v26.15.1, pnpm 10.30.3): Prettier PASS on changed code; `tsc --noEmit` PASS; focused Vitest 2 files / 31 tests PASS; clean production build `.next` 422,739,553 B + `public` 43,543,123 B = **466,282,676 B = 444.682 MiB** (< 495 MiB); production Playwright reveal spec **57/57 PASS** (8.7 min, one worker, no retries) including new capture 3/3 and audio 3/3; adjacent `lucky-reveal-selection.spec.ts` + `crystal-ball-daily-limit.spec.ts` **13/13 PASS** (43.6 s); `git diff --check` PASS. Limitations: supplied `11253.mp4` unavailable; headless Chromium software rendering only; no physical device/GPU/audible audio check. PR #2224 opened as regular, non-draft, open and unmerged for owner review; automated checks ran after creation.
- PR #2224 review follow-up (2026-12-21): repaired the Visual QA shard-1 failure (test pre-flip window drifted into the flip on sparse frames; anchored to detected flip start, thresholds unchanged) and hardened sparse-frame windows; fixed live-contact wrap-current origin, replaced fragile corner index stride, corrected the legacy audio comment, added Web Audio probe cleanup, and added same-frame projected-edge flip tracking. Validated Pullfrog (no issues), overlap behavior (intentional) and audio routing (already correct); shard timing warning remains advisory (weights stale; refresh from next all-green full-suite artifact). Re-verified locally: Prettier PASS; focused Vitest 31/31 PASS; `tsc --noEmit` PASS; clean build `.next` 422,769,844 B + `public` 43,543,123 B = **466,312,967 B = 444.711 MiB** (< 495 MiB); production reveal spec **57/57 PASS** (5.8 min, 2 workers, no retries); adjacent specs **13/13 PASS** (25.6 s); `./freebuff-verify.sh --pre-submit` PASS (454 Python tests OK, only pre-existing unrelated `hero.test.js` advisory). Follow-up pushed for fresh current-head verification.

## 2026-12-21 — Lucky Pick Canada engraved metal collectible card family (Spec 328)

- On branch `freebuff/447f5646dbe1c87c915d7544` from base `1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5` (`main`), rebuilt all 11 mapped front artworks in place as 33 `560x810` PNG/WebP/AVIF assets (same paths) with one transparent machined metal chassis, tier palette (Standard bronze/copper, Premium silver/pewter, Flagship gold), recessed art aperture and `LUCKY PICK CANADA · SERIES 1` hallmark. Lucky Golden Pick was reinterpreted as engraved/enamel gold metal with the moonlit mining scene, pickaxe, rocks, gold and exact composited title/brand/quote/edition text; card backs, mappings, text, quotes, tiers, weights and probabilities are untouched.
- Updated `app/lucky-card-reveal.js` within the existing Motion/Canvas/CSS 3D architecture: dark tier-metal edge slices, shared face metal surfaces, fitted untouched card back, static front on stored/revealed loads, shared brushed/engrave/rim-light/metal-sweep/metal-rim finish layers, Coast styling exception removed, anticipation coil, same-sign weighted throw, off-axis flip tumble, core contact shadow, and traveling metal/rim highlights ending clear. Timings, audio, two-canvas plasma/molten effects, reduced motion, failure paths, storage, daily limit, collection, sharing, navigation and controls are preserved.
- Extended `__tests__/lucky-card-reveal-presentation.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts` (now 17 tests × desktop/mobile-390/mobile-412) and `__tests__/playwright-smart-scheduling.test.js`, added the narrow card-asset impact-map rule and added Spec 328 artifacts with 5 curated JPEG evidence captures (650,960 B). Fixed kick-axis zero-crossing sampling on sparse mobile frames and a tab-test audio re-anchoring race.
- Verified locally (Node v26.15.1, pnpm 10.30.3): Prettier PASS on changed code/config; focused Vitest 4 files / 72 tests PASS; `tsc --noEmit` PASS; `git diff --check` PASS; clean production build `.next` 422,225,302 B + `public` 43,166,396 B = **465,391,698 B = 443.832 MiB** (< 495 MiB, 51.168 MiB headroom); production Playwright reveal spec **51/51 PASS** (4.2 m, 2 workers, no retries) plus tier stress 18/18; adjacent `lucky-reveal-selection.spec.ts` + `crystal-ball-daily-limit.spec.ts` 13/13 PASS; 360 px production probe no horizontal overflow with card 280×405; `SPEC_KIT_BASE_REF=1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5 ./freebuff-verify.sh --pre-submit` PASS (exit 0; Spec Kit artifacts verified, 454 Python QA-checker tests OK, only pre-existing unrelated `__tests__/hero.test.js` focus advisory). Limitations: headless Chromium software rendering only, no WebKit/Safari/handset/GPU/audio verification, shard weights unchanged pending next CI timing artifact. Evidence: `specs/328-lucky-card-metal-collectibles/evidence/measurements.md`. PR opened regular, non-draft, open and unmerged for owner review; automated PR checks run after creation.

## 2026-12-20 — Lucky Card Reveal focused regression coverage (Spec 327, PR #2219 follow-up; PR #2220)

- On `fix/lucky-card-reveal-followup` from merged PR #2219 base `c2bce4b08f21c4b26b9676b8c3fdd09623428983`, consolidated genuinely shared lighting definitions in `app/lucky-card-reveal.js` (`ELECTRIC` module scope, plasma gradient stops, overlay base/blend styles, floor ellipse squash 0.26, lighting keyframes and fade offsets, shared Canvas blue RGB) without changing computed values or timings. With explicit owner approval, aligned final-impact end and throw start via `finalContactAbs`/`FINAL_IMPACT_DURATION` to stop Motion `eraseKeyframes` from deleting Premium/Flagship final-impact kick keyframes (one ULP timestamp difference); Standard unchanged.
- Extended `__tests__/lucky-card-reveal-presentation.test.js` guards and `tests/visual/lucky-card-reveal-vfx.spec.ts`: reduced motion proves five overlays `<= 0.01` never rising, zero canvas elements added (both reveal canvases are gated on `!shouldReduceMotion`), zero 2D context requests and zero canvases remaining, static shadow/reflection; next-day replay proves clean reset baseline and complete Premium second reveal; each Standard/Premium/Flagship test proves rendered geometry (computed `preserve-3d` on flip container and stack, ordered slice matrix `m43` depths `-3.4 .. +3.4 px` spanning `6.8 px`, back/front face separation `-4/+4 px`), plasma angles 90°/225°/45° with identical stops, rAF kick direction/clear signal, final overlay return and reflection placement. Added failure diagnostics and sparse-frame tolerance (500 ms lookback; brightness > 1.1; scale 0.85–0.99; magnitude 0.15x–1.3x target). PR #2220 reviewer follow-up removed an unused type and added rendered-depth measurements plus marker-bound face identification (via `back-plasma`/`front-plasma`) to both the three-tier checks and the older Premium depth test.
- Verified locally (Node v26.15.1, pnpm 10.30.3): Prettier PASS on 3 supported files; focused Vitest 7 files / 101 tests PASS; `tsc --noEmit` PASS; clean production build `.next` + `public` = 459,953,997 B (438.65 MiB < 495 MiB); production Playwright reveal spec 39/39 PASS (desktop 13/13 2.1 m, mobile-390 13/13 2.0 m, mobile-412 13/13 2.0 m; `CI=1 --workers=1 --retries=0`). WebKit 27.2 downloads but cannot launch due to missing host libraries; repository config and QA checks are Chromium-only and reject WebKit/Firefox entries, so no WebKit/Safari verification was performed. Pre-submit gate PASS (exit 0; Spec Kit verified, 454 Python QA-checker tests OK, pre-existing unrelated `__tests__/hero.test.js` advisory). A fourth HeyDeer finding after the follow-up push was verified as valid and fixed: both geometry checks now identify each face through its `back-plasma`/`front-plasma` marker before asserting `m43`/`m11`, so swapped front/back transforms fail. After that test-only fix: Prettier PASS; `tsc --noEmit` PASS; focused production Playwright geometry tests 12/12 PASS (2.7 m); pre-submit gate PASS. Evidence: `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`; temporary probes removed; PR #2220 open, regular, non-draft and unmerged; final fix pushed for current-head report refresh.

## 2026-12-20 — Lucky Card Reveal physical depth and realism (Spec 327)

- Added real card body thickness and flip perspective in `app/lucky-card-reveal.js` only: `CARD_THICKNESS_PX = 8`, 7 rounded-2xl edge slices (foil rims + lit paper core, `z -3.4 .. +3.4 px`), back/front faces at `translateZ(±4 px)`/`rotateY(180deg) translateZ(4px)`, and `perspective: 1100px` on the flip wrapper; artwork, `<picture>` blocks, `CardFinish`, tier ring string and frame border untouched.
- Added directional presentation: `getBeamLightDirection(tier)` and `getBeamKnockDirection(hitIndex)` drive directional knock/grip/relax and final kick; `back-shade`/`front-shade`, `back-plasma`/`front-plasma`, `front-molten` overlays and the lifting `data-card-shadow` ride the existing one-shot Motion sequence; revealed tier reflection pool added; all timings unchanged.
- Upgraded Canvas 2D in place: tapered variable-ribbon `strokeElectricalPoints` discharges, `drawCardStrikeLighting` (card rim gradient + beam-side halo + floor pool), depth-separated rear arcs/sparks vs. front hot-core arcs with contact glints, tier floor reflection pool, front card under-spill/lower rim, six seeded `metalArcTemplates` with glints and re-ignition, plasma specular glints on rim flows and pools.
- Tests: new depth contract block in `__tests__/lucky-card-reveal-presentation.test.js` (4 tests) and new real-flow Playwright depth test in `tests/visual/lucky-card-reveal-vfx.spec.ts` (now 12 tests × 3 projects = 36). Verified locally (2026-12-20): focused Vitest 9 files / 162 tests PASS; `tsc --noEmit` PASS; Prettier PASS; clean production build 460,439,119 B (439.11 MiB < 495 MiB); production Playwright reveal spec 36/36 PASS with existing pixel thresholds; captures reviewed and temporary probes removed. Evidence: `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`.
- PR #2219 review follow-up (2026-12-20): verified and applied all valid external findings in `app/lucky-card-reveal.js` — unmirrored screen-space front plasma angle (`frontAngle: angle`), foreground rim using projected flip width (`readProjectedCardWidth`, computed flip `m11` clamped to 8 px), upward Flagship final kick (`finalKickY` sign flips for a bottom-origin beam), `back-plasma` ending at 0 instead of 0.2, replay baseline resets for animated card/overlay/shadow properties, and removal of the dead `let currentTime = 0;` local. Extended presentation guards and the Playwright depth test (final `back-plasma` opacity; both plasma faces 225deg for Premium). Re-verified locally: Prettier PASS; focused Vitest 9 files / 162 tests PASS; `tsc --noEmit` PASS; clean production build 459,923,761 B (438.62 MiB < 495 MiB); production Playwright reveal spec 36/36 PASS (desktop 12/12, mobile-390 + mobile-412 24/24); temporary production probe confirmed Standard 90deg / Flagship 45deg plasma angles on both faces, flip `m11` reaching 0.0047/0.0719 and final overlay opacities 0; captures reviewed and temporary files removed. PR #2219 remains open, regular, non-draft and unmerged; refreshed current-head report follows the follow-up push.

## 2026-12-20 — Spec 325 six-shard Visual QA follow-up (PR #2217)

- All-green Visual QA run `50613043906` showed the four-shard plan was imbalanced by the heavy Resonance Card spec: desktop 869,800 ms, mobile-390 388,900 ms, mobile-412 212,300 ms; shard 2/4 took 1,109 s of tests and its mobile-390 native-share test failed once at `openShareOnSeededPage` (60 s preview wait after a previous share reopen) before passing on retry.
- Implemented per-project `shard-plan.json` version 2 (`shards: 6`, `workers: 2`) and a planner that simulates the two-worker makespan from per-project task durations; compact `test-results/timings.json` uploads on every shard/cinematic run while bulky reports stay failure-only; summarizer excludes failed attempts and names retried tests; updater emits per-project medians and skips failed rows.
- Split `lucky-meter-resonance-card.spec.ts` into shared `helpers/lucky-meter-resonance-card.ts` plus renders, sharing and recovery specs preserving all 12 tests, assertions, projects and viewports; updated the impact map. The share-preview helper waits with one bounded Retry for the explicit `timeout` error code only (all preview dimension/visibility assertions unchanged).
- Verification: `tsc --noEmit` PASS; focused Vitest 3 files / 111 tests PASS; focused Python unittest 217 tests OK; planner six-shard makespans 395,000–404,684 ms (ratio 1.025); full pre-submit verification recorded in the PR handoff.

## 2026-12-19 — Lucky Card Reveal electrical-plasma strike and molten-metal runoff (Spec 323)

- Confirmed in live production captures/source that `rimFlows`/`pools`/`drips` were unused, non-final strikes alternated blue and pink, the final beam used tier color, and multiple lifecycle gaps could stall generating state (reduced motion, missing context, context loss, draw exceptions, fallback timer placement, dev Strict Mode); `/reveal` had no dedicated visual impact-map rule or real-flow VFX/fallback Playwright coverage.
- Refined `app/lucky-card-reveal.js` in place: all electrical visuals use the blue-white `ELECTRIC` palette with jagged flickering bolts, branches, wrap currents, contact flares/sparks/secondary ring bursts and 20 post-flip arc templates (Standard 15, Premium 18, Flagship 20; condensed 11) split across the existing background (`z -10`, screen blend) and foreground (`z 30`) canvases. Molten metal now uses tier palettes/volumes (Standard bronze 0.96, Premium silver/pewter 1.08, Flagship gold 1.24) and consumes `rimFlows` (gravity-weighted side/top/bottom ribbons with sheen, shadows and bead), `drawPoolBand(material.pools)` (one connected full-width bottom liquid band built from 5 lobe profiles with clipped lobe light, undercuts, sheen and hot seam) and `drips` (1 Standard, 2 Premium/Flagship attached neck-and-bulb teardrops) across the existing linear 4.2 s post-flip window with cooling and fade; profile particleScale trims detail on constrained devices.
- Hardened completion: idempotent transaction-guarded `executeRevealState`/`finishReveal`; click-time reveal/completion deadlines; fail-open `handleRevealFailure` (flip-end deadline before reveal, immediate finish after); visibility deadline reconciliation; context-loss watchers on both canvases; synchronous reduced-motion reveal+finish; Strict Mode mounted restore plus microtask-deferred motion-sequence disposal; `stopAll` clears RAF/timers/audio. Audio files/mappings/scheduling/timing, selection, weighting, daily/collection persistence shape, artwork, wording, sharing and navigation are preserved.
- Added `tests/visual/lucky-card-reveal-vfx.spec.ts` (8 tests × 3 projects = 24 real-flow checks: deterministic Standard/Premium/Flagship reveals, two-canvas layering, two-moment post-flip electric/metal pixel floors, reveal stage/storage-once/canvas removal, revealed axe AA, reduced motion, null 2D contexts, canvas rendering exception, context loss before/after reveal), reveal impact-map rule selecting it plus `lucky-reveal-selection.spec.ts`/`crystal-ball-daily-limit.spec.ts`, shard weight 132,547 ms (balance 1.0012), and updated smart-scheduling/presentation guards for Prettier-formatted source without weakening checks.
- Verified locally (2026-12-19, Node v24.22.1 / pnpm 10.30.3): focused Vitest 6 files/85 tests PASS; full Vitest 169 files/2,219 tests PASS (94.34 s; presentation guard re-run 9/9 after final Prettier); `tsc --noEmit` PASS; Prettier PASS on all 9 changed supported files; clean production build 458,828,861 B (437.57 MiB < 495 MiB); final production Playwright new spec 24/24 PASS (2.3 m, no retries), adjacent reveal specs 13/13 PASS; dev Strict Mode smoke PASS; pre-submit gate PASS. Evidence: `specs/323-lucky-card-reveal-vfx/evidence/measurements.md`; frame captures reviewed for all six viewport/tier combinations and temporary local captures removed before commit. Limitations: headless software Canvas 2D only, no physical handsets/GPU/gamma/audio; that initial PR #2212 verification used Node v24.22.1 (later re-verified under Node v26.15.1). Spec Kit feature: `specs/323-lucky-card-reveal-vfx/`.
- PR #2212 review follow-up (2026-12-19): verified all six external inline findings, the CI listener cleanup advisory and Pullfrog's non-blocking note against head `60638b724ead049fd255df17e9742e54a1d43981`. Fixed valid test hygiene (restored `crypto.getRandomValues` and `Storage.prototype.setItem`, removed the named `unlockedCardsUpdated` listener, restored canvas prototype patches through `test.afterEach`, removed unused `__revealConsoleErrors`); routed foreground-only 2D-context failure to `handleRevealFailure`; re-anchored normal reveal/completion deadlines to the actual animation start after audio preparation while keeping the click-time bounded fallback and completing late continuations instead of restarting; anchored post-flip drawing to the card's current viewport box after countdown insertion and scroll; pinned the contracts in the presentation guard. Pullfrog's note was verified benign (guard intentionally preserves reduced-motion audio scheduling). Re-verified: focused Vitest 4 files/65 tests PASS; `tsc --noEmit` PASS; Prettier PASS; clean production build 458,879,216 B (437.62 MiB < 495 MiB); production Playwright new spec 24/24 PASS (2.3 m; Standard held preload 2 s; fallback foreground-only; JSON duration 139,499 ms); temporary geometry/late-audio probes PASS; shard weight updated to 139,499 ms (balance 1.0003); pre-submit gate PASS. PR #2212 was squash-merged on `main` as `6a87b92` (`6a87b923def75128e739b18c9507e5a3c2451348`).
- Post-merge permanent regression coverage (2026-12-19): merged main into the follow-up branch with no runtime source edits and added three permanent Playwright tests to `tests/visual/lucky-card-reveal-vfx.spec.ts` (11 tests × 3 projects = 33): slow Standard audio held past the click-time reveal fallback, card-attached post-flip molten metal after the countdown and a 120 px scroll, and hidden-tab virtual-time deadline reconciliation. Re-verified: new tests 9/9 PASS; full production spec 33/33 PASS (3.0 m; JSON stats.duration 178,539.771 ms rounded to 178,540 ms); clean production build `.next` 420,115,906 B + `public` 38,768,173 B = 458,884,079 B (437.63 MiB < 495 MiB); shard weight 139,499 → 178,540 ms (shard estimates 2,814,500 / 2,814,940 ms, ratio 1.0002 < 1.1); focused Vitest 2 files / 50 tests PASS; `tsc --noEmit` PASS; Prettier PASS on changed supported files; `freebuff-verify.sh --pre-submit` PASS (exit 0; pre-existing unrelated `__tests__/hero.test.js` advisory). Follow-up PR #2213 opened and left open/unmerged. PR #2213 CI timeout repair (2026-12-19): Visual QA run `50518726796` selected all 27 specs because changed `tests/visual/shard-plan.json` matched no impact-map rule, so both shard jobs exceeded the 25m timeout; added an explicit `specs: []` impact-map rule for the shard plan, a smart-scheduling regression test, and animation-frame cancellation in the scroll wait (advisory resolved; local check 0 findings); shard weight 178,540 and existing tests unchanged; selection 4/27 specs (shard estimates 317,000 / 275,540 ms); Prettier/TypeScript/clean build 458,884,190 B (437.63 MiB < 495 MiB) PASS; one-worker production reveal spec 33/33 PASS (4.5 m; two-worker run 30/33 with 3 unchanged pixel tests passing 6/6 serially). Spec Kit feature: `specs/323-lucky-card-reveal-vfx/`.
- Node 26 runtime correction and PR #2213 re-verification (2026-12-19): the tool shell was non-interactive with no profile/`BASH_ENV`; earlier setup skipped `scripts/bootstrap-node.sh`, leaving Node v24.22.1 active. Ran the existing bootstrap (Node v26.15.1 in `$HOME/.local/node-v26`), exposed `node`/`npm`/`npx` through symlinks in the existing `$HOME/.local/bin` PATH entry (no Node switch or repo environment change), and verified fresh tool/login/interactive shells and the full documented startup chain stay on Node v26.15.1. Re-verified under Node 26: Prettier, focused Vitest 2 files / 51 tests, full Vitest 169 files / 2,220 tests (91.79 s), `tsc --noEmit`, clean build 458,875,039 B (437.62 MiB < 495 MiB), one-worker production reveal spec 33/33 (4.4 m; JSON duration 263,743.593 ms, 0 unexpected/flaky) and pre-submit gate PASS; no test code, shard weight or runtime behavior changed.

## 2026-12-19 — Lucky Meter percentage identity and Meteor Shower burn refinement (Spec 322)

- Audited the live 20-key/24-cue production map before changing assets. Isolated the artificial Meteor ping to legacy `mixkit-meteor.mp3` (`meteorBurn`) narrowband ringing at ~1,222 Hz and ~877 Hz (~721×/~160× local prominence); the whoosh (`lucky-meter-meteor-whoosh.wav`) and Mixkit 3023 sizzle (`lucky-meter-meteor-sizzle.wav`) had no sustained tonal ringing and remain byte-identical. Independently rendered and measured complete Lightning and Fireworks tiers; both showed no defect requiring change, so all their assets, layers, delays, gains, rates and Finale/crackle schedules are preserved.
- Replaced only the two problem recordings with genuine Mixkit Sound Effects Free License derivatives rendered offline in Chromium: `lucky-meter-percentage-counter.wav` (versioned filename; old immutable-cache path `lucky-meter-percentage-motion.wav` removed) is now Mixkit 1053 "Ticking counter" (9.400 s mono 44.1 kHz 16-bit, source offset 0.02 s, rate 0.62, 120 Hz HP, 5 kHz LP, 250 ms in, 280 ms asset fade from 9.12 s, peak 0.86; 829,124 B, RMS 0.0288, 0 clipped), with unchanged 1,900–11,300 ms percentage envelope and calibrated cue volume 0.22; new `lucky-meter-meteor-burn.wav` is Mixkit 1326 "Fast ignition fire" (0.680 s mono 44.1 kHz 16-bit, 60 Hz HP, 4 ms in, 220 ms out from 0.46 s, peak 0.72; 60,020 B, RMS 0.1254, 0 clipped) mapped to `meteorBurn`; legacy `mixkit-meteor.mp3` stays on disk unreferenced. Set remains 20 keys / 20 files, 10 core keys, 24 cues, 8 reveal cleanup keys, 6-entry reveal schedule; `experiences.js` gzip estimate recomputed to 3,927,277 B.
- Updated source/licence docs, Spec 320 evidence supersession note, unit/playback/delivery/visual-helper/list tests and `tests/visual/lucky-meter-audio-mix.spec.ts` without weakening Meteor/Lightning/Fireworks/reading assertions. Delivered 19 new production-map preview WAVs plus the linked unchanged Spec 320 pour preview (48 kHz stereo 16-bit; 21,186,120 B new + 460,844 B reused = 21,646,964 B across 20 audition files, no duplicate pour blob) and `specs/322-lucky-meter-audio-refinement/evidence/measurements.md` covering 35 rendered jobs with zero clipped samples; percentage-only peak 0.1893 / RMS 0.0056 / onset 1.95 s / active end 11.25 s / longest below-0.003 gap 0.25 s / tail 0; full reading peak 0.4159 / RMS 0.0442 / active end 19.90 s / tail 0; Meteor pass/finale peaks 0.4215/0.7955 and complete 12.10 s production-rule tier peak 0.8994 / RMS all 0.0775 / active end 11.40 s / tail 0; Lightning sequence peak 0.8631 / RMS all 0.1671 / active end 11.80 s / tail 0; Fireworks full tier peak 0.9245 / RMS all 0.0808 / active end 11.95 s / tail 0 with finale peak 2.66× red and 2.59× silver.
- Verified locally (2026-12-19, Node v24.22.1 / pnpm 10.30.3): Prettier write/check PASS on 20 changed supported files (4 other changed Markdown files were already Prettier-unclean at base and kept targeted); focused Vitest 9 files / 119 tests PASS (3.61 s); `tsc --noEmit` PASS; full Vitest 169 files / 2,216 tests PASS (60.51 s); production Playwright `lucky-meter-audio-mix.spec.ts --project=desktop` 4/4 PASS (7.2 s, including new full-tier Meteor assertion); clean production build `.next` 418,931,331 B + `public` 38,768,173 B = 457,699,504 B (436.50 MiB < 495 MiB, 58.50 MiB headroom); `SPEC_KIT_BASE_REF=814c7fc6d3f5ebc46325011f3dfae8940c4cd567 ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python QA-checker tests OK; pre-existing unrelated `hero.test.js` advisory). No visual, artwork, layout, choreography, storyboard, percentage-value, navigation, baseline or dependency changes. Limitations: no physical speakers/headphones/microphones or real handsets; signal measurements alone do not prove subjective sound quality, so owner audition and approval of the previews remain required; local Node v24 vs declared 26.x. Spec Kit feature: `specs/322-lucky-meter-audio-refinement/`; follows merged PR #2209 / Spec 320.

## 2026-12-19 — Community Stories consistent time filter, compact activity and concise form (Spec 321)

- Traced the recorded mobile inconsistency through the timeframe controls, province feed, `/api/lucky-stories`, `parseLuckyStoriesQuery`, `getLuckyStoryMap`, summary refresh and KV caching. Root causes: rolling 24-hour summary snapshots were cached in KV for 60 s fresh + 300 s stale-while-revalidate, the KV guard used `cfCtx.waitUntil` instead of OpenNext's `ctx.waitUntil`/top-level helper, and the client cleared only the feed on filter change without filtering incoming/rendered summary stories or guarding late responses.
- Fixed the data path: All-Time summary alone uses KV cache-aside under `lucky-stories-summary`; 24-hour summaries are always computed fresh; both the all-time key and legacy `window=24h` key are invalidated on writes; windowed responses defensively drop `recentStories` and feed rows outside the rolling cutoff while all SQL window predicates and all-time total semantics remain unchanged.
- Fixed the client: synchronous summary reset on timeframe changes, active-window ref guard for refresh callbacks, window scoping on incoming summary/feed payloads and fresh timestamp filtering for rendered feed/activity, plus timeframe-aware 24-hour empty messages for the map, province panel and Recent Canadian Activity. The all-time total statistic remains unchanged.
- Reworked Recent Canadian Activity entries into compact native buttons using the existing `.map-activity-card` CSS and `openStory`, showing first name, 80-character preview, relative date and `Read full story →` with a minimum 44 px touch target; kept the nationwide section, all province/territory groupings, three-per-region slice and 39-entry maximum.
- Shortened only the Community Stories form intro to `Luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences. Share a lucky moment that matters to you. Your story does not need to involve winning money or receiving a prize.` and changed the visible label to `First name`, retaining `name="name"`, `required`, `maxLength="40"`, thirteen province options, story 20-600 limits, honeypot, Turnstile, action/method and map intro verbatim.
- Extended unit and Playwright coverage and verified locally: focused Vitest 6 files / 101 tests PASS; `tsc --noEmit` PASS; clean production build 446.09 MiB via `du -sk` / 436.21 MiB via `du -sb` (< 495 MiB); Playwright Community Map specs 42/42 PASS across desktop/mobile-390/mobile-412 plus mapped `button-experience.spec.ts` 24 passed / 6 project skips; `freebuff-verify.sh --pre-submit` PASS (exit 0; one pre-existing unrelated `hero.test.js` advisory). All 8 changed files already fail Prettier at base, so no whole-file formatting rewrite was applied. No stories, database records/schema, API contract, artwork, CSS or baselines changed. Spec Kit artifacts: `specs/321-community-stories-browsing/`.
- PR #2210 review-follow-up (2026-12-19): fixed server pagination boundaries (always fetch live feed page, `pageStoryCount`/`generatedAt`, `hasMore` from raw page size) and client review findings (stable `displayStories` memo and no-op reaction state bailout; server-clock alignment via `generatedAt`; cursor advance via `pageStoryCount`; pending/error states instead of false empty states; delayed shared-story lookup respects active timeframe). Added regressions for stale KV summary, raw-page cursor, browser clock skew, pending/failed timeframe states, shared-story race and mock cleanup. Re-verified: focused Vitest 7 files / 104 tests PASS; `tsc --noEmit` PASS; clean production build 456,984 KiB via `du -sk` (446.27 MiB) / 457,597,440 B via `du -sb` (436.40 MiB) below 495 MiB; production Community Map Playwright 56 passed in the full desktop/mobile-390/mobile-412 run, one production-speed auto-load race in an existing test corrected and rerun PASS; pre-submit gate PASS. PR description corrected for QA scope JSON and governance labels, checks refreshed; PR remains open and unmerged.
- PR #2210 second review-follow-up (2026-12-19): fixed new valid HeyDeer/Pullfrog findings with a two-row lookahead feed query (full final page `hasMore: false`, next cursor from `pageStoryCount`), live-feed reconciliation and cache invalidation for stale All-Time summary counts, inline absolute centring for loading/error map overlays, and explicit unconfigured-payload error handling. Added unit and browser regressions. Re-verified: focused Vitest 7 files / 105 tests PASS; `tsc --noEmit` PASS; clean production build 457,012 KiB via `du -sk` (446.30 MiB) / 457,620,526 B via `du -sb` (436.42 MiB) below 495 MiB; production Community Map Playwright 57/57 PASS across desktop/mobile-390/mobile-412 in one run (1.9m); pre-submit gate PASS. PR remains open and unmerged.

## 2026-12-18 — Lucky Meter natural recorded audio refinement (Spec 320)

- Audited all 21 keys / 22 files and 32 cues against actual triggers and assets: removed the synthetic-sounding twinkle `segmentOpen` (mapped to message/spark writing), the low-level pitched `dockChime`, the five wine-glass percentage milestone ticks, the number-departure tick, and replaced the granulated wine-glass motion bed, glass-clink vessel finish, three-bell arrival stack, electrical-arc meteor sizzle, electrical-arc lightning strike and magical-impact silver pop with genuine Mixkit recordings.
- Final Lucky Meter set: 20 keys / 20 files (10 core, 10 celebration), 24 playable cues, 8 reveal cleanup keys, 6-entry reveal schedule. New natural derivatives (Mixkit Sound Effects Free License): 3126 water flow loop for percentage motion (volume 0.18, 1,900–11,300 ms continuous), 2367 pen on paper for message write (0.12), 2369 scribble on paper for Spark write (0.20), 1317 water droplet alone for vessel full, 930 warm bell alone for number arrival, 3023 burning asteroid flyby for meteor sizzle, new 2405 thunder strike for lightning strike, 2989 firework bang for silver pop. Wheel, pour, arrival wind/rustle, red firework, launch whistle, willow crackle, finale boom and delayed Mixkit 1296 thunder retained. Legacy shared files retained for other owners.
- Removed the milestone schedule loop from `DailyResonance.tsx` and kept all visual timings/guards, Welcome voice, opening greeting, seasonal palettes, values, choreography and navigation unchanged; updated `audio.js`, `event-audio.js`, `choreography.js`, workbench defaults/allowlists, source/licence docs, tests/visual helpers and `experiences.js` gzip size estimate (4,249,008 B).
- Evidence: 13 production-map preview WAVs (48 kHz stereo 16-bit) plus `specs/320-lucky-meter-natural-audio/evidence/measurements.md`; full reading peak 0.4159 / RMS 0.0445 / 0 clipped / active end 19.9 s / tail 0; Meteor finale 0.7956 / 0.0853 / 1.65 s; Lightning sequence 0.8632 / 0.1836 / 11.8 s / tail 0; Fireworks full tier 0.9245 / 0.0680 / 11.95 s / tail 0.
- Verification: focused Vitest 9 files / 116 tests PASS; full Vitest 169 files / 2,201 tests PASS; `tsc --noEmit` PASS; Prettier checked (three already-unformatted-at-main files kept targeted); clean production build 456,861,371 B (435.70 MiB < 495 MiB); production Playwright `lucky-meter-audio-mix.spec.ts` desktop 4/4 PASS (8.3 s); `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python tests; pre-existing unrelated hero-test advisory). Measurements do not prove subjective quality; owner listening approval is required.
- Post-PR review repairs for PR #2209 (2026-12-18): removed the stale `playEventCue` dependency in `markSparkComplete`; derived Workbench scene cues from `EVENT_CUE_LAYERS` and derived `WORKBENCH_HTML5_CUES` from every catalogue scene cue (restoring `wheelTurn` HTML5 playback for `reactive-crystal`); renamed the message-only writing test and added a Spark-phase playback test that asserts `spark-write` playback and hidden-tab cleanup while Spark writing is active; corrected the contradictory fireworks peak ratio in `evidence/measurements.md` to the measured finale-to-silver 2.59× peak / 7.12× RMS (and 2.66× red peak / 2.05× red RMS). Focused Vitest 2 files / 49 tests PASS; `tsc --noEmit` PASS; Prettier PASS on changed source/test files; pre-submit gate PASS (445 Python tests). PR #2209 remains open and unmerged.

## 2026-12-18 — Resonance Card worker rendering (Spec 318)

- Diagnosed the remaining production Share freeze after Spec 316: the synchronous main-thread still render plus WebGL→2D `drawImage` readback took 6.76 s locally (readback 6.00 s) and 8.2–22.7 s in production/throttled runs, so the 60 s timeout/AbortController and Close/Cancel/Home could not run until it ended.
- Moved the production Three.js still render and readback into a same-origin Web Worker (`app/lib/lucky-meter/resonance-still-worker.js`) using an `OffscreenCanvas` and the existing `createLuckyMeterScene` still mode; the worker returns a transferred `ImageBitmap`, posts stage progress, maps typed errors and disposes its scene. `share-card.js` prepares flipped banner/artwork bitmaps, yields between composition sections, draws/closes the returned bitmap, terminates the worker on success/error/abort/timeout close, closes late bitmaps, and falls back to the compatibility main-thread still if a spawned worker never starts or required APIs are unavailable.
- Made still mode cheaper without visual change: one PMREM environment build and skipped hidden plaque/colour-bar construction while preserving empty named groups. Worker-reachable modules use `globalThis.window`/local `hostWindow` because webpack folds free `typeof window` guards in browser/worker chunks. Live reveal/animations/audio/seasonal/navigation behavior, layout, personalization, preview/sharing semantics and dependencies are unchanged.
- Verification (2026-12-18, production build): seeded timeline post-click main-thread long task 62 ms, dialog +54 ms, worker scene 281 ms / render 405 ms / readback 2764 ms off-main, main drawImage 0 ms, encode 71 ms, preview decode 54 ms; expensive-readback regression passes desktop/mobile-390/mobile-412 (open 47 ms, close 71 ms, cancel 80 ms, maxLongtask 97 ms, maxRenderGap 130.5 ms on desktop); focused Vitest 4 files / 133 tests, full Vitest 169 files / 2,195 tests, `tsc --noEmit`, Prettier PASS; fresh production build 433.71 MiB (<495 MiB); desktop card spec 12/12 PASS (7.2 m), mobile-390/412 13 passed / 1 test-only race fixed and rerun, 10 desktop-only skipped; fit audit 3/3 PASS; SwiftShader mobile-390 fresh + boundary 2/2 PASS; `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python checker tests; pre-existing unrelated `__tests__/hero.test.js` advisory). Explicit SwiftShader expensive-readback test fails only on pre-existing live-meter frames (~4.1–4.5 s) under that software config; documented limitation. Evidence in `specs/318-resonance-card-worker-rendering/evidence/`; Spec 316 evidence untouched. PR pending owner review.

## 2026-12-18 — Resonance Card reliability, preview and sharing (Spec 316)

- Confirmed root cause: the 15,000 ms generation timeout expired during software-WebGL still rendering and PNG encoding, not clipboard access (4× CPU + SwiftShader: scene disposed 12.383 s, `toBlob` started 12.403 s, timeout ~15.236 s before `toBlob` returned; baseline unthrottled 10.3–14.7 s, scene 7.5–11.7 s, encode 2.5–2.9 s; standard flags ~5.3 s; fonts/assets 0.1–0.4 s).
- Raised the bounded preparation window to 60,000 ms (`RESONANCE_CARD_TIMEOUT_MS`), added the truthful 15 s `Still preparing your Resonance Card…` status without percentage, kept Cancel, and cleaned up WebGL contexts/scenes/hosts/leases/listeners/object URLs on cancel/timeout/failure/close with duplicate and stale-result guards.
- Added typed stage metadata and captured causes to `ResonanceCardError` with `describeResonanceCardError` reasons for environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still render, composition, PNG encode, timeout, File creation, preview URL and preview decode. The dialog error state gives Retry and explicit Share as text, never closes or auto-falls back. Added `decodePreviewImage` dimension/decode validation; the single generated PNG bytes are reused for preview, native share and Save PNG.
- Made sharing capability-based: native image share only when `navigator.canShare({ files: [file] })` is explicit true and invoked synchronously from activation; Save PNG always available and primary when unsupported/check throws; separately labelled Share as text; image failure keeps preview usable and reports outcome without clipboard/implied share; `AbortError` keeps preview open without clipboard writes. Removed the old `onFallback` wiring/dead status from `DailyResonance.tsx`; added scoped error styles.
- Removed visible raw HEX from the card plaque meta and preview alt while keeping stored HEX internal for swatch, vessel/materials and palette matching; shared text unchanged. Preserved the production Three.js still + Canvas 2D chrome architecture, 1200 × 1500 output and approved artwork.
- Added/updated focused unit, component and Playwright coverage: fresh-context Start → reading → Share → decoded preview → Save PNG for four desktop and mobile-390/412 visitors with empty storage, distinct readings, byte-identical preview/download hashes, stored-value/alt/canvas-text matching, full uncropped instrument, swatch distance and no visible HEX; >15 s success, timeout/stage failures, capability supported/unsupported/throwing/failure/cancel, text sharing, PNG saving, cancel, duplicate/stale, cleanup, and retained desktop/mobile coverage and plug production-font fit audit.
- Verified locally (2026-12-18): focused Vitest 6 files / 167 tests PASS; full Vitest 169 files / 2,179 tests PASS; `tsc --noEmit` PASS; Prettier check PASS on changed supported files; production build 472.7 MiB (<495 MiB); Playwright desktop 10/10 PASS (6.0 m), mobile-390/412 12 passed / 8 skipped (4.4 m), fit 3/3 PASS (43.6 s); evidence set `card-real-spring.png`, `card-real-autumn.png`, `preview-phone-390.png`, `evidence/measurements.md`; protected files unchanged. Limitations: headless Chromium/software WebGL only, no physical phone/GPU/OS share sheet; native share paths mocked; Node v24.22.1 vs required 26.x.

- Follow-up for PR #2197 (2026-12-18): Fixed the QA Checker advisory in `tests/visual/lucky-meter-resonance-card.spec.ts` by naming the `webglcontextlost` handler, storing the canvas and handler on its tracked entry and removing the listener after assertions; runtime card behavior is unchanged. Changing the card weight from 680,000 ms to 650,000 ms returned the spec to shard 2 and let shard 1 pass (15.9m), but shard 2 still exceeded the 25-minute job limit in Visual QA run 50241630670. A full local two-worker production run of the current spec measured 965.5 s across the three projects (desktop 8.6 min; mobile-390 + mobile-412 7.5 min). After run 50291855182 (head 96bfa60) passed shard 2 in 14.9m while the card shard was cancelled at 25m0s with the 1,210,000 ms weight, `tests/visual/shard-plan.json` keeps the per-spec durations from the full green CI run 50252240934 (head 78a4e3e) and uses a 1,600,000 ms scheduling weight for the card spec (1,151,200 ms measured plus an allowance for its long desktop group and mobile tail); recorded-weight estimates stay balanced at 2,598,900 ms / 2,602,100 ms and per-task simulations are about 18.3 min / 21.9 min. Current-head CI and owner approvals remain pending.

- Review fixes and conflict resolution for PR #2197 (2026-12-18): merged `main` `80858ea` and kept `.specify/feature.json` on Spec 316; fixed valid review findings: `decodePreviewImage` requires `Image.decode()` when available (load fallback only without decode), production still-frame errors forward through `createLuckyMeterScene`'s optional `onError` into the `render-failed` cause, `canShareImageFile` requires `navigator.share`, and Spec 316 evidence/tasks distinguish Playwright browser coverage from Vitest timeout/scene/stale coverage. Re-verified: focused Vitest 7 files / 218 tests PASS; full Vitest 169 files / 2,186 tests PASS; `tsc --noEmit` PASS; Prettier PASS; pre-submit gate PASS with base `80858ea50316bf3fb7571c1639f7515346959a6a`; full Resonance Card Playwright spec locally 22 passed / 8 skipped (8.5 m, no retries). PR remains open/unmerged; fresh protected-file and scope approvals plus current-head checks are pending.

## 2026-12-17 — Community Stories first-name starters and wider luck copy (Spec 315)

- Updated `toLuckyStory` in `app/lucky-stories.js` to use the existing first name for both `firstName` and `displayName` on every row, so all twenty fixed starter IDs (1-4 and 6-21) and visitor submissions display first names only. Fixed-ID `isStarterStory` / `isCreatorNote` provenance, creator note ID 5, all starter narratives, share titles/descriptions/canonical URLs, `shareStory`, the map introduction's imagined-example disclosure and per-card presentation are unchanged.
- Replaced only the explanatory paragraph in the Community Stories submission form in `app/lucky-map-of-canada/lucky-map-of-canada.js` with natural copy that welcomes kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences, and states that a story does not need to involve winning money or receiving a prize. Name/province/story fields, thirteen canonical options, validation, 40/20-600 limits, hidden `website` honeypot, Turnstile field and submission route are untouched.
- Updated mapper/source unit guards (`__tests__/lucky-stories-pagination.test.js`, `__tests__/homepage-content-refresh.test.js`) and Community Map Playwright specs (`tests/visual/map-marker-interaction.spec.ts`, `tests/visual/lucky-stories-pagination.spec.ts`) for all twenty first-name-only starter IDs, visitor privacy, creator-note preservation, ID-based provenance, share payloads, disclosure, broader form copy, form QA without live Turnstile or submission, and preserved three-story pagination.
- Verified locally (2026-12-17, Node v24.22.1 / pnpm 10.30.3): focused Vitest 6 files / 109 tests PASS; full Vitest 169 files / 2,135 tests PASS; `tsc --noEmit` PASS; production build PASS and `.next` + `public` = 445,031,950 B (424.42 MiB including `.next/cache`, below 495 MiB); Playwright two Community Map specs against production build (desktop/mobile-390/mobile-412, `--workers=1 --retries=0`) 27 passed (1.3m); `SPEC_KIT_BASE_REF=abf92d08676fe741f3fb4f1f713be87452171b51 ./freebuff-verify.sh --pre-submit` PASS (exit 0, 445 Python tests). Prettier check PASS on `.specify/feature.json`; the six changed existing JS/TS files fail `--check` at HEAD (whole-file reformatting would add unrelated churn), so formatting was limited to changed hunks. No visual baseline, database, dependency or Spec 286 artifact changed. Limitations: local Node v24.22.1 vs required 26.x; form QA uses fixtures without live Turnstile or submission; changes uncommitted.
- Follow-up for PR #2196 (2026-12-17): Visual QA shard 1 hit the 25-minute limit because fail-closed selection ran all 26 specs when docs/tests/spec/memory paths, changed visual specs, `app/lucky-stories.js` and the impact-map path were unmapped. The selector now ignores classifier-proven non-rendering paths only when a rendering path remains, self-selects changed visual specs, ignores the impact-map path when visual paths remain; the workflow forces the cinematic job when selection inputs change to match the trusted audit; `app/lucky-stories.js` maps to both Community Map specs. For this 18-path PR the selector returns a 6-spec subset (shard 1 ~276,000 ms, shard 2 ~253,200 ms). Focused Vitest 80/80 PASS; Community Map Playwright 27/27 PASS (2.8m); `tsc --noEmit` PASS. The changed-code warning at `tests/visual/lucky-stories-pagination.spec.ts:274` was a `review_pr_changes.py` false positive matching `=` inside the quoted CSS selector; rewritten as explicit `count() > 0`, no finding. PR #2196 remains open and unmerged.
- Review repairs for PR #2196 (2026-12-18): Fixed the self-referential phrase assertions in `__tests__/homepage-content-refresh.test.js` to check `mapSource`; strengthened `tests/visual/lucky-stories-pagination.spec.ts` to require the no-site-key Turnstile warning and disabled submit button; updated `.github/scripts/select-visual-specs.mjs` to honor explicit impact-map rules for non-rendering paths (such as `app/api/oracle/**`) when a rendering path remains while preserving the all-non-rendering fallback, with regression tests. Re-verified under Node v26.15.1: focused Vitest 60/60 PASS; full Vitest 169 files / 2,139 tests PASS; `tsc --noEmit` PASS; Playwright pagination 9/9 PASS; selector CLI mixed Oracle case 11 specs and API-only case all 26; pre-submit gate PASS (445 Python tests).

## 2026-12-17 — Resonance Card sharing (Spec 314)

- Added an on-demand accessible Resonance Card preview dialog opened by both Lucky Meter Share buttons. The production Three.js scene renders the complete settled instrument in opt-in still mode on a transparent 1200 × 1500 high-tier surface capped at 1× pixel ratio; canvas 2D composes only the approved cosmic backdrop, gold frame, masthead, medallion overlay, Little Spark, result plaques, footer, palette strip, URL and entertainment notice. The live reveal path, timing, audio, saved results and approved `design-concepts/` files are unchanged.
- Added pure card model and layout modules: `dateKey` season via production `getSeasonForDateKey`, exact season palettes, retired winter via `getPaletteForStoredColour`, stored colour/finish/Spark/percentage/number independence, legacy colour handling with no selected chamber, deterministic edition/date, typed rejection, fixed card regions and no-truncation text fit helpers with floors.
- Extended `share.js` with optional native image payload (`files` when `navigator.canShare({ files })` accepts the PNG), safe capability check, `copyShareText` and `saveShareFile`; preserved native-first text payload, `buildShareText` output, cancellation (never copies text) and existing status labels/timer fallback. Generation failure closes the dialog and runs the existing text flow; no generic bowl or substitute card exists. Generation reuses the live stage's prepared artwork bitmap, runs fonts/assets in parallel, enforces 15 s timeout/abort and disposes every scene/host/object URL.
- Verified locally on the production build: focused Vitest 6 files / 95 tests PASS; full Vitest 169 files / 2,129 tests PASS; `tsc --noEmit` PASS; Prettier write/check PASS on changed supported JS/JSX/TS/JSON files (globals.css excluded: unformatted baseline, whole-file formatting breaks existing CSS contract tests); Playwright card spec desktop 5/5 PASS (4.5 min), mobile-390 4 passed / 1 skipped, mobile-412 4 passed / 1 skipped; real-font fit audit PASS on all three projects (30 Sparks, 48 colour names, 96 percentages 5–100, 3 tiers, 50 Lucky Numbers, 4 seasons/dates, URL/notice); build `.next` + `public` = 497,264,129 B (474.23 MiB, below 495 MiB); `./freebuff-verify.sh --pre-submit` PASS (exit 0, 445 Python tests) with `SPEC_KIT_BASE_REF=86ada63e652d9a4fe30a3fb29c56928ee0b7d192`; impact map, shard plan and 26-spec smart-scheduling expectations updated.
- Initial evidence (superseded by the owner correction below): six seeded production-rendered fixture cards across Summer 5/5, Spring 72/15, Autumn 52/42, retired Winter 24/12 Evergreen `#2C4A3B`, High 100/50 and Medium 31/1, plus a seeded 390 CSS px phone dialog preview and `specs/314-resonance-card-sharing/evidence/measurements.md`. Measured 1200 × 1500, banner top 153, wheel lip diameter 420, visible vessel foot base 770 (projection target 782), palette strips within 13.3 RGB distance. Limitations: software WebGL only (still generation ~8–13 s against 15 s timeout), no physical phone/OS share sheet or subjective review; visible foot base is 4 px above the nominal 774–790 px pixel band.
- **Owner correction — real visitor card journey (2026-12-17):** The production flow already generated each Resonance Card from the saved completed reading; the misleading 5% impression came from a seeded `SUMMER_FIVE` primary Playwright preview/evidence card and spec/PR wording that described the Summer 5% concept as the requested product. Added a real Start → finish → Share → Save PNG journey in fresh browser contexts with empty Local Storage across four seasons (desktop; Spring/Summer on mobile projects), asserting stored result, visible percentage/tier, preview alt text and downloaded PNG match and that all four visitors produce distinct cards/hashes with no carryover. Production-build runs passed: desktop 1 test 1.4 min; mobile-390 + mobile-412 2 tests 31.7 s. Evidence replaced: four `card-real-*.png` Start-to-Share cards (Winter 73/16 Evergreen `#145A32` Spark 8; Spring 71/45 Blossom Blush `#D4809A` Spark 23; Summer 15/26 Wildflower Gold `#E0B23C` Spark 9; Autumn 19/12 Maple Red `#A83232` Spark 24), retired-winter and High 100/50 fixtures kept, real-Spring `preview-phone-390.png`; removed `card-summer-5.png`, `card-spring.png`, `card-autumn.png` and `card-medium-31.png`. The 5% / 5 reading remains only a boundary fixture in automated tests; no reading-generation logic, percentage, colour, Lucky Number or runtime card code changed. Spec/plan/tasks/checklist/measurements/Memory Bank and shard weight updated.

## 2026-12-17 — Lucky Meter percentage-motion audio polish (Spec 313; merged as PR #2194)

- Added `public/sounds/lucky-meter-percentage-motion.wav` (829,124 B, 9.400 s mono 44.1 kHz 16-bit WAV, peak 0.560, RMS 0.10079, zero clipped), processed offline from the shipped Mixkit 2936 tick derivative with deterministic seed `0x5eed2936` as a band-limited granular glass/crystal bed following production percentage movement energy. Added `percentageMotion` source and `percentage-motion` cue at 1,900 ms (rate 1, volume 0.13, 260 ms fade-in, fade-out from +9,040 ms over 300 ms, stopped exactly at 11,300 ms via existing 60 ms slack), scheduled through the existing storyboard/reading timer; added reading-layer envelope timer cleanup so interruption, hidden tab, rollover, replacement and unmount cancel it without affecting event/arrival timers.
- Sound set is now 21 keys / 22 files (11 core keys / 12 files; constrained entry 13 keys; capable entry 21 keys; route opening 11 keys / 12 files); widest-scope gzip estimate 4,313,415 B. Five percentage accents at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms and `number-depart` remain unchanged; no global volume rise, new dependency, scheduler, preloader, visual change or celebration-audio change.
- Replaced the conflicting inter-tick silence expectations in the existing Playwright audio-mix test with active-window RMS/peak/gap/accent/overlap/balance checks. Focused Vitest 9 files / 114 tests PASS; full Vitest 164 files / 2,042 tests PASS; `tsc --noEmit` PASS; Prettier PASS; Playwright audio-mix desktop production 4/4 PASS (9.3 s): motion body 0.0117–0.0148 RMS, accents 0.0207–0.0254 RMS, longest interval below 0.003 RMS is 0.25 s at the 11.05–11.30 s final fade (Spec 312 baseline 1.95 s), percentage peak 0.1982, full reading peak 0.4124 with 0 clipped, arrival > wheel > pour > vessel hierarchy, later-stage gaps 0 RMS. Production build 492,159,774 B (469.36 MiB including cache, below 495 MiB). Added two 48 kHz stereo 16-bit previews and `evidence/measurements.md`; Spec 312 evidence preserved. `./freebuff-verify.sh --pre-submit` PASS (exit 0) with `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73`. No physical speakers/subjective listening or real-handset thermal test was possible; PR-triggered checks remain pending after PR creation.

## 2026-12-16 — Lucky Meter instrument audio identities (Spec 312)

- Added six real Mixkit reading derivatives rendered offline as mono 44.1 kHz 16-bit WAVs (`wheelTurn`, `wheelStop`, `percentageTick`, `colourPour`, `vesselFull`, `numberArrival`), documented with sources, licence, edits and measurements; the Lucky Meter set became 20 keys / 21 files with 10 core keys / 11 files at that point (now 21 keys / 22 files after Spec 313 above), constrained entry scope 12 keys then, workbench HTML5 `colourPour` updated and `experiences.js` gzip-compressed widest-scope estimate 3,544,104 B then. Old `starship-rail-gun-charge` and magic-sparkle recordings remain for other owners.
- Derived five percentage milestone cues from exported `GENERATION_BEATS` at 4,720 / 6,224 / 7,728 / 9,984 / 11,300 ms; combined schedule has 11 cues including wheel start 1,900, wheel stop 6,300, pour 11,300, vessel-full 13,300, departure 14,800 and arrival 17,700. `DailyResonance` adds a sequence-generation guard, tracks live reading instances and fades/stops reading audio on rollover/cancel/unmount; all storyboard timings, celebration/arrival cues and visuals are unchanged.
- Extended unit, component playback/lifecycle and OfflineAudioContext Playwright mix tests; added 8 preview WAVs and `evidence/measurements.md`. Full sequence peak 0.4124 with 0 clipped; wheel ends by 6.3 s with 0.34 s detent; percentage ticks continue at 7.728 / 9.984 / 11.300 s with silent gaps; pour 2.0 s continuous; arrival body RMS 0.09001 above pour 0.04434 and wheel 0.06873.
- Verified locally: focused Vitest 9 files / 107 tests, full Vitest 164 files / 2,035 tests, `tsc --noEmit`, Prettier check, Playwright audio-mix 4/4 on production (7.3 s), arrival-entry press-preparation PASS (direct-visit gate timed out in software WebGL before audio assertions), production build 440,399,054 B (420.00 MiB incl cache, 92.05 MiB excl cache, below 495 MiB), `./freebuff-verify.sh --pre-submit` PASS with base `80267d0b561be62f8d34b9ee87602a82183fee44`. No physical listening or real-device speaker/thermal test was possible; PR-triggered checks remain pending.

## 2026-12-16 — Accessibility monitor rejects HTTP errors and Next.js error documents (Spec 311)

- `.github/scripts/accessibility-monitor/scan.mjs` `navigate()` now captures the final main-document `page.goto()` response on every attempt (preserving the existing single retry), fails scans with status and URL in the reason for HTTP status 400 or higher, and after the settled DOM check fails scans for an actual `#__next_error__` element even on HTTP 200. Both checks run before interactive-state steps and `AxeBuilder`, returning the existing failed-scan shape with empty `violations`.
- Extended `__tests__/accessibility-monitor.test.js` with real scanner-path regression tests (only Playwright/axe mocked at the module boundary) covering normal pages, valid redirects, HTTP 400/404/500/503, HTTP 200 Next.js error documents, retry success/failure/non-retryable errors, axe run/omission, and fail-safe retention of previous findings as not re-verified.
- Verified locally: focused 42 tests, full Vitest 163 files / 2,024 tests, `tsc --noEmit`, Prettier, pre-submit gate, production build 438,635,216 bytes (418.32 MiB including cache, below 495 MiB). Live production validation with `--no-issue-sync` to temporary `/tmp/a11y-monitor-311` (issue-sync env unset): all 26 scans `scanned`, 0 failed, 0 skipped, 0 findings; desktop `/lucky-meter` scanned the normal page with 0 genuine axe violations in 6920 ms. Issue #2191 remains open and unchanged; the existing monitor owns its lifecycle after a merged production run.

## 2026-12-16 — Lucky Meter pointer, dimensional polish and tier-accurate audio (Spec 310; merged as PR #2190)

- Restored the production fixed gold maple-leaf pointer with curved supporting arm at 7:30 (shared leaf geometry, veins, spout metals, root sibling of the wheel); leaf centre sits on the 225° ray at radius 1.30 and the selected chamber aligns beneath it. CSS fallback keeps the complete pointer/arm structure.
- Tuned materials, environment, glass/reflection shaders, lighting and selected-chamber contrast across all quality tiers without changing layout, palettes, thresholds, 12 s choreography, density ladder, 2.2 MP budget or 3× cap.
- Replaced generic event sound reuse with five trimmed derivatives (meteor whoosh/sizzle, silver burst, red firework burst, willow crackle) and a 16-key/17-file set: meteor uses rushing/sizzle/burn layers only, lightning uses immediate `electrical_arc.mp3`, thunder follows each strike with distance-dependent delay and bounded fades, firework pops stay crisp, the finale is layered, and the willow crackle fades/stops on the last-spark schedule. Engine plan beats, queued cues, finale rocket launch (520 ms lead) and finale spawn dispatch on the painted frame.
- Added three-tier OfflineAudioContext Playwright mix tests, fixed-pointer renderer/stage/layout tests, constrained-phone live-scene test, CSS fallback arm check and updated shard weights/scheduling assertions. Updated source-guard tests for Prettier formatting/class order and 16-key counts.
- Local verification passed: TypeScript, full Vitest (163 files / 2,013 tests), audio-mix (dev + production), A17 render-quality, production constrained/fallback checks, Prettier check, pre-submit gate, production build (438,641,377 bytes / 418.32 MiB combined including cache, below 495 MiB). Three audio-only review previews supplied under `specs/310-lucky-meter-pointer-render-audio-sync/evidence/`; subjective listening and physical-device checks remain unverified.

## 2026-12-16 — Shared Prettier formatting workflow in agent governance (Spec 309; merged in PR #2189)

- Added one shared `AGENTS.md` Code formatting subsection for ChatGPT and Freebuff. It directs both agents to format only explicit changed/added supported source/configuration paths, check the same paths, exclude generated/ignored outputs, lockfiles and unrelated paths, review the diff, and avoid adding scripts, dependencies, hooks or editor settings.
- Extended `__tests__/agent-governance-single-source.test.js` to protect shared-section placement, the write/check commands, the safeguards and the measured 213-line AGENTS.md budget.
- Reused the existing Prettier 3.10.3 and Tailwind plugin setup. No startup file, package manifest, lockfile, dependency, script, hook, editor setting, workflow or application file changed.
- Merged as PR #2189 before Spec 310.

## 2026-12-16 — Prettier and Tailwind CSS Prettier plugin (Spec 308, merged as PR #2188)

- Installed `prettier@3.10.3` and `prettier-plugin-tailwindcss@0.8.1` as exact `devDependencies` with pnpm 10.30.3 after verifying current npm metadata and compatibility; `package.json` and `pnpm-lock.yaml` contain only those dependency additions.
- Added root `.prettierrc.json` (single quotes, plugin last, `tailwindStylesheet` at `./app/globals.css`) and minimal `.prettierignore` for the lockfile and generated build/coverage/test outputs. No application code, styles, scripts, workflows or runtime dependencies changed.
- Verified a temporary unsorted-class TSX fixture sorted into project Tailwind order (custom theme utilities resolved through `app/globals.css`) and was unchanged on a second pass; the fixture and control files were removed.
- Local checks passed: pre-submit verification (Spec Kit gate and 445 Python checker tests), TypeScript, 61 refresh-docs tests, 2,009 unit tests, Next.js build (416.78 MiB combined `.next` + `public`, below 495 MiB). CI classification requires the OpenNext build and all 24 visual specs including the cinematic suite; protected-file approval remains required.

## 2026-12-16 — Spec Kit updater managed-output scope (Spec 307)

- Investigated the failed `Spec Kit Task Artifacts` job in Actions run 49717084107. The failing path was `.specify/scripts/bash/common.sh`, which the current `.specify/integrations/speckit.manifest.json` already lists as managed Spec Kit integration content.
- Confirmed PR #2185 was created by `github-actions[bot]`, targets `main` from `update/spec-kit`, and contains only the five expected updater paths. The owner's `/approve 76470d58a294194d5c73a9a8d561ecfb40ab763d` comment and GitHub APPROVED review were both present; the failure was an incomplete path allowlist, not missing approval.
- Spec 307 uses a closed 17-path allowlist taken from the exact installed Spec Kit manifest plus the two updater state files and two integration manifests. Both verifiers reject unlisted direct `.sh`/`.py`/`.md` files, unknown manifests, nested content, arbitrary `.specify/` paths, mixed changes and untrusted actors.
- The shell gate, Python scheduled-updater helper and consolidated Governance report regression now cover the same managed-output contract. The updater workflow triggers, schedules, permissions and job conditions are unchanged.
- Local repository scripts/tests have not been run because the startup preflight reports a Node.js 26 requirement while the ChatGPT runtime is Node.js 22. Current-head GitHub Actions checks remain the required executable verification; PR #2185 remains dependent on the repair reaching `main`.

This file records durable project milestones and decisions, not a chronological transcript of every PR, CI retry, review comment or implementation task. Current work belongs in activeContext.md; verified architecture belongs in techContext.md.

## 2026-12-15 — Lucky Meter preparation, finale and audio refinement (Spec 306)

- **Entry critical path:** `lucky-meter-audio` is now the only non-entry-critical resource
  (`entryCritical: false`); the Lucky Meter hub snapshot (manifest version 8) exposes 7 critical
  resources ordered before 1 deferred audio resource. `classifyEntryReadiness` rings/counts only
  critical resources and can report ready once they settle and the route reveals even while audio
  is pending/failed/skipped and the hub is still `preparing`; legacy snapshots without deferred
  declarations keep the hub-ended rule. Event cue playback skips sound instances whose Howler
  state is not `'loaded'`.
- **Grounded leaves:** removed the ground pool/horizon; 34 leaves rest flat (`0.5–0.66`), with
  perspective size, varied rotation/overlap, tight per-leaf contact shadows and a stationary
  2.8 s hold, then lift with staggered delays, pre-lift outward slide, centre-out drift, tumbling
  and upward clearance without changing storyboard timing or meter layout.
- **Finale + foreground rain:** `firework-finale.js` defines the gold/white chrysanthemum, core,
  willow and far shells plus full-width delayed gold/white rain with gravity, drag, varied
  brightness/size/speed. Fireworks alone use the expanded engine budgets (high/balanced zero
  dropped points; constrained 11k/no-foreground safeguard); meteor and lightning keep the
  original budgets and live-particle caps. Finale shells are exempt from the opening live-burst
  cap so overlapping opening bursts cannot suppress them. Foreground canvas sits at `z-50`
  above content/dock and below the entry overlay, pointer-transparent.
- **Audio lifecycle:** corrected `finale-boom` mix to measured combined peak 0.9528 (no clipping,
  2.3 s RMS 0.1489 vs opening red 0.3684/0.0789) and tied willow crackle fade/stop lifecycle
  markers to the engine's actual last visible finale spark (including delayed golden rain and
  embers), refreshing pending fade/stop timing from rendered particle lifetime on slow frames
  with the stage end as hard stop; `DailyResonance` handles fade/stop and cleans up on
  completion, unmount, visibility hidden, day rollover and reduced motion.
- **PR #2183 follow-up repairs:** registered the audio-mix Playwright spec under the Lucky
  Meter rule and a dedicated `public/sounds/**` rule in the visual impact map, shard plan and
  smart-scheduling expectations; cleared trace intervals on `pagehide`, clicked at the earliest
  actionable Start without pre-click waiting, and checked eventual destination audio readiness
  separately from the Start request boundary; fixed
  airborne leaf flutter scaling; restored non-fireworks engine budgets; dispatched finale
  crackle lifecycle cues only after the painted particle step refreshes deadlines and froze
  spark diagnostics after the first empty paint while keeping dispatched timestamps separate;
  filtered deferred skip labels from critical diagnostics; and sourced the audio-mix spec from
  production cue/source/timing definitions.
- **Verified:** initial submission had focused Vitest 12 files / 179 tests, `tsc --noEmit`,
  clean production build 466.63 MiB including `.next/cache` and the Playwright production matrix
  passing. Second-round verification (2026-12-15): full unit suite 163 files / 2,009 tests pass;
  focused Vitest 3 files / 55 tests pass; `tsc --noEmit` passes; clean production build `.next`
  383.44 MiB + `public` 33.90 MiB = 417.34 MiB including `.next/cache` 327.38 MiB (89.96 MiB
  excluding cache, below 495 MiB); complete-entry desktop 3/3 and audio-mix desktop 1/1 pass on
  the production build with audio state recorded at earliest Start and settled by reading end;
  `freebuff-verify.sh --pre-submit` passes. Live captures under `/tmp`
  (not Git) inspected for first rest/breeze desktop+phone, finale peaks and phone late rain.
  Software-WebGL adaptive `nearDead` prevented a live near-surface capture; that layer and its UI
  coverage are verified by raw-buffer engine and DOM tests. No physical GPU, phone or speakers
  were available.

## 2026-12-15 — Grounded Lucky Meter arrival and welcome voice (Spec 304)

- All 34 arrival maple leaves now start in one foreground ground strip around the meter
  base (`GROUND_FLOOR = 0.835`, `GROUND_CEILING = 0.955`), with phone size scaled by 0.68.
  The 2.8 s hold is exactly stationary (resting breath/sway removed); the existing 2.8 s
  breeze, staggered lift, tumble/swirl/fade and Start timing are unchanged.
- Added `public/sounds/lucky-meter-welcome-voice.wav` (75,296 bytes, 1.568 s, produced
  offline with Kokoro-82M v1.0 `af_heart`, Apache-2.0; provenance in
  `public/sounds/lucky-meter-welcome-voice-sources.md`). It plays once through the existing
  Howler module on a committed homepage CTA click while the “Preparing your Lucky Meter…”
  overlay is visible; direct visits, hover/focus, cancelled presses and Start stay silent.
  Voice failure is non-fatal and the voice is outside the 14-cue readiness set.
- Verified: focused Vitest 12 files / 104 tests pass; `tsc --noEmit` passes; production
  build `.next` + `public` = 88.44 MiB (below 495 MiB); production arrival Playwright spec
  28 passed / 16 project-skipped / 1 retry-only pass (an isolated rerun of that direct
  visit audio test with no retries passed in 50.9 s).

## 2026-12-15 — Isolate checker workflow concurrency (Spec 302)

- `PR Scope Verification` and `Verification Integrity` now include the event name and comment ID (`github.event.comment.id || 'pr'`) in their workflow-level concurrency group. An unrelated issue comment still starts a skipped workflow run, but it can no longer cancel an active `pull_request_target` check or another comment run.
- `pull_request_target` runs still share one key per pull request with `cancel-in-progress: true`, and the owner-only `/approve-` comment gate, triggers, permissions and checkers are unchanged. Focused workflow tests pin the group expressions and the preserved gate.
- Review repair: Verification Integrity now records the classified head SHA, classification-input fingerprint (`head`, `base`, `body`) and canonical changed-file-list fingerprint before computing applicability, requests the auditor's JSON report, re-fetches the live PR and file list after the audit, and fails closed unless the audited head, final live head, live metadata fingerprint and live file-list fingerprint all match the classified snapshot, so a head change, A → B → A return, body metadata edit or mismatched file-list fetch cannot reuse an old classification. The trusted checker script is unchanged. Workflow tests pin the complete active concurrency blocks, the complete folded owner gate and the classified-snapshot guard with its ordering after the auditor returns.
- PR #2174 merged into `main` before this follow-up was merged; current `main` was merged into the Spec 302 branch to clear bookkeeping conflicts without changing the workflow changes. Focused Vitest 2 files / 27 tests and `./freebuff-verify.sh --pre-submit` (445 Python checker tests) pass after the merge. As a trusted-branch workflow, the grouping protects pull requests only after merge.

## 2026-12-15 — The Lucky Meter follows the display's live density (Spec 301)

- The shared graphics stage now refits its drawing buffer when the effective display density
  changes without a CSS-size change. The content-box-only trigger missed browser zoom, OS scale
  changes, monitor moves and fullscreen transitions that left the capped stage at the same size.
- `app/lib/graphics/surface-density.js` watches the device-pixel and content boxes, window resize,
  visibility, page show, fullscreen, orientation and a re-armed resolution media query; a hidden or
  zero-size canvas is ignored. Only density moves: the 2.2 MP budget, the ratio ladder and the 3×
  ceiling are unchanged, and geometry, materials, lighting, shadows, particles, reflections, audio
  and reveal timing are untouched.
- The A17 Playwright spec now covers a synthetic live DPR change (the full scene, 12 chambers, no
  fallback, no overflow). It passes on the production build; physical-device behaviour and real
  browser event emission remain unverified.
- Review repairs make T022's lifecycle test drive a live stage drawing-buffer refit (pixel ratio
  1 → 2 with the CSS box unchanged) mid-reveal, honor an explicit zero measured rectangle even when
  `clientWidth`/`clientHeight` are nonzero, and keep the skipped-measurement retry comment exact.
- Merged as PR #2174.

## 2026-12-14 — The Lucky Meter is live on every screen (Spec 300)

- Two elapsed-time paths had been forcing the complete CSS meter in production: a 5 s
  `stageFallbackLocked` timer in `DailyResonance` and a 3 s first-frame watchdog in `meter-scene.js`.
  With the production build's first ready time at 13,051 ms on the software host, either one
  replaced the live canvas before it could present.
- Readiness is now a produced and presented frame only (two animation frames after the first draw).
  The CSS composition remains the genuine-failure fallback (no WebGL, scene rejection, frame error,
  context loss), and a restored context hands back only through a new presented frame.
- `resolveRenderQuality({ renderSurface })` now grants the complete high-tier composition at every
  capability and uses the measured canvas for drawing-buffer density only. The phone (390 × 844
  DPR 3), tablet (820 × 1180 DPR 2) and desktop (1440 × 900 DPR 2) all render `three` with the same
  twelve chambers, plaques and effects at 3.0×, 2.0× and 2.0× respectively.
- One live reveal matched the stored reading end to end: wheel 255° for chamber 11, 19 %, Silver
  Frost `#AAB7C4`, chip `rgb(170, 183, 196)` and Lucky Number 50 in its own plaque. A hue sweep
  confirmed the vessel liquid, rim and spout glow take Evergreen, Ruby Red and Sapphire.
- Review repairs on PR #2171 fixed a failed stage test, drew a static frame after a reduced-motion
  context restore, refitted measured-surface density on resize, kept the sound response on its
  former device-based tier, and corrected the contract's monitor wording.
- The live pour is now captured at three viewports with a fake clock: 390 × 844 DPR 3, 820 × 1180
  DPR 2 and 1440 × 900 DPR 2 each reached `pouring` with fill 0.300, a visible stream, the landed
  wheel and the stored colour, then revealed the stored number in its own plaque. The phone canvas
  is 3.0×, the tablet and desktop 2.0×, with no overflow.

## 2026-12-14 — Arrival waits for the entry layer (Spec 297)

- PR #2167's honest reveal made the destination ready long before its opaque entry layer left. On the slow phone profile the introduction finished 3.9 s before the layer even started to fade: reveal 9.8 s, breeze 10.6 s, leaves gone 13.1 s, Start 13.8 s, exit 17.0 s (`exit=timeout`).
- `DailyResonance` now derives `arrivalVisible` from the entry phase. While the phase is `preparing`, the leaf clock, the warm bloom and the bounded Start fallback stay stopped; the first `revealing` phase starts the authored introduction from frame one. The layer, readiness, fade, appearance and every beat are unchanged, and a direct visit or the compact widget behaves as before.
- Four focused tests cover the hold, the start, the direct visit and the no-revive sequence.

## 2026-12-13 — Complete Lucky Meter entry (Spec 296 extension)

- The owner extended Spec 296 from the arrival to the whole reading. The entry now prepares the celebration's wrapper chunk and the Spark's italic face, and a committed press may prepare its scoped audio even when the plan defers speculative audio.
- The constrained scope now includes both finale layers. The six event-family cues keep their existing Start activation, which is the documented fallback for a constrained device.
- Measured from Start to the finished dock at 390 × 844: before, 14 audio files, one script chunk and one font file started after Start; after, a capable profile starts zero asset requests and a constrained profile starts only the six deferred event cues. The finale stays about 42–44 s on the software-rendered host.
- The celebration shader warm-up was measured and removed. With and without it the stage compiles the same three programs at Start (12 shader calls, 3 links), because a program belongs to the context that created it. Entry now creates no extra WebGL surface. No renderer, effect, timing, mix or quality changed.
- The entry transition reports the resource labels it skipped. The full-flow browser test requires the Spark face not to be skipped, because a skip also counts as settled and could otherwise hide a warm-up that never ran.

## 2026-12-13 — Prepared Lucky Meter entry (Spec 296)

- The homepage Lucky Meter press now starts a critical hub run inside the gesture and opens one full-screen transition, mounted once in the root layout so it survives the client navigation. It ends only when every registered Lucky Meter resource is settled (ready, skipped or failed) and `DailyResonance` has reported its own reveal.
- The gate adds the celebration engine and finale writer chunks to the `lucky-meter` descriptor and prepares the full fourteen-cue sound set on a capable connection, or the opening six plus both finale layers on a constrained tier, Save-Data or a slow connection. Cue sources, mix and the Start activation are unchanged; audio preparation still never plays.
- The measured baseline on the unchanged build put press→reveal at 954–1,305 ms and press→Start at 7,786–11,460 ms, with a 7–8 s software-render long task right after the reveal. The exit therefore waits for two animation frames after the reveal before it fades, so the fade cannot freeze half-way. A 12 s outer bound (20 s under Save-Data) keeps a failed entry from trapping the visitor.
- The layer is pointer-transparent on the page being left: it is inserted at pointerdown, and an input-capturing layer there would swallow the pointerup and cancel the link. It captures input only on `/lucky-meter`.
- `subscribeToExperienceReadiness` is a notification-only hub surface; there is no second loader, registry, renderer or cache. Build stays well below 495 MiB, and the existing meter, artwork, timing, lighting, particles and selection are untouched.

## 2026-12-12 — Lucky Meter gold CTA sheen (Spec 292)

- PageSpeed desktop reported one non-composited animation on `/lucky-meter`. The shared gold CTA sheen animated `background-position`; the Start, Home and both Share controls now use a button-sized clipping span with a 2.6× gradient layer moved by `transform`.
- The shared `.gold-3d-btn::after` sheen stays for every other gold CTA. The gradient, 6 s ease-in-out cycle, 58 %/88 % holds, hover, press, glow and reduced-motion behaviour are unchanged. The reduced-motion block now also stops and hides the clipped layer, and a focused guard covers it.
- A CSS-only transform on the shared pseudo was rejected: its wide layer's own pill clip could not follow the button ends (1,423 pixels differed at 4.2 s, max 42/255). The clipped span keeps all five phases at 0 pixels above 8/255 (max 2/255), with hover and pressed clean.

## 2026-12-12 — Lucky Meter desktop image delivery (Spec 291)

- PageSpeed desktop reported 157 KiB under “Improve image delivery” for `/lucky-meter`. The page's
  only content image is a 1400 × 2559 portrait night sky; in the 1350 × 940 desktop viewport the
  `object-fit: cover` element hides about 62 % of it. A 1400 × 975 crop of the exact visible band
  keeps the composition and cuts the desktop AVIF from 390,334 B to 91,430 B.
- The page now selects the crop with `(min-width: 1024px) and (min-aspect-ratio: 1400/975)`
  sources, the crop's own aspect ratio, so no viewport gets side-clipped framing; phones, portrait
  tablets, 4:3 tablets and tall windows keep the portrait set. The Resource-Readiness Hub learns the
  same `artDirection` and only reuses a ready record from the same crop family, so it prepares and
  reuses the displayed file instead of downloading the portrait one a second time.
- Verified with 33 focused tests, TypeScript, a combined `.next` + `public` build of 410.78 MiB and
  headless Chromium selection/network checks at six viewports and a rotation. The other desktop
  findings stay deferred.

## 2026-12-12 — Lucky Meter legacy polyfills (Spec 290)

- PageSpeed's first-party “Legacy JavaScript” finding on `/lucky-meter` came from Next.js's
  `polyfill-module`, imported unconditionally by the App Router client, not from Lucky Meter code.
  The project compiles for Next.js's modern browser target, where all but one of the methods it
  installs are native, so `next.config.mjs` replaces only Next.js's own module with a local file.
  The one method above the target, `URL.canParse`, stays polyfilled (127 bytes), so browser support
  is unchanged; the matching pattern accepts only Next.js's own path.
- The reported chunk (`2928`) shrank by 1,385 bytes raw and 403 bytes gzip and the legacy audit
  passed in all three after runs; the 12 KiB estimate was Lighthouse's generic core-js estimate,
  not the achieved saving. Scores stayed within variance (64/76/78 before, 66/73/64 after), so no
  score gain is claimed.
- The skin, seasonal palettes, renderer, audio, timing, headers, CSP, Turnstile and third-party
  scripts are unchanged. Desktop and mobile composition and the arrival flow pass in Playwright;
  the build is 426.07 MiB. An `IgnorePlugin` attempt broke hydration and was replaced.

## 2026-12-11 — Lucky Meter render path and arrival bundle (Spec 289)

- The Three.js scene is created after two animation frames, so the server-rendered composition and
  the resting leaves can paint before the scene's one long task. Mobile Lighthouse TBT fell from
  ~2.0 s to ~0.65 s and the median score rose from 54 to 66 in the local lab; the intermediate
  render-path build measured 63/63/63.
- The Aurora caches each wisp gradient as a 256 px sprite and renders its soft backing store at CSS
  resolution. The gradient endpoints, geometry, motion and reduced-motion frame are unchanged.
- The celebration engine and the finale writing are now `next/dynamic` chunks loaded after Start,
  removing 25 KB from the initial route scripts (521 KB to 496 KB).
- Renderer quality, MSAA, resolution, particles, lights, reflections, shaders, cadence and the whole
  audio set are unchanged. A clean build is 410.17 MiB. On the original base LCP remained ~5 s
  because the authored arrival reveals the complete composition after the scene and leaves are
  ready; current main's dependency updates later moved LCP to 1.2 s on their own.
- On the final base (current main plus this task) mobile measured 73, 74 and 83 against 72–73
  without the changes; TBT 710–1,720 ms against 1,690–2,020 ms; scripts 487 KB against 500 KB.
- The PageSpeed desktop 52 was not reproduced locally (97–100 before and after); no PageSpeed or
  CrUX run was possible here. Physical A17 and audible review remain unavailable.

## 2026-12-11 — One Lucky Meter preparation (Spec 288)

- The six opening cues moved out of the destination document's load window. The Resource-Readiness
  Hub's existing press-time preparation now loads the cues explicitly; every `Howl` is built with
  `preload: false`, and the audio resource resolves only after each cue reaches Howler's decoded
  `loaded` state. Start still activates on the visitor's gesture; there is no second screen.
- The night-sky preparation now names the derivative the phone actually renders: a 640/1024/1400 w
  candidate set with the authored `sizes`, route/intent priority instead of a homepage idle
  warm-up, and derivative-aware reuse, so a loaded narrower file no longer counts as ready for a
  wider request. A DPR-3 phone requests and receives `1400w` once.
- The artwork is fetched and decoded once. The hub decodes the blob to a flipped `ImageBitmap`; the
  scene uses it for the texture and the environment map and keeps `TextureLoader` as the fallback.
  The stage leases only the artwork, so releasing audio still invalidates its own hub record.
- `data-audio-state`/`data-audio-ready` now come from the hub snapshot, and
  `releaseLuckyMeterAudio` invalidates the prepared audio record instead of leaving stale readiness.
- Measured on a production build in a 360 × 780 DPR-3 Chromium context: press-path heavy requests
  moved from ~421 ms to ~321 ms, the second artwork decode disappeared, `data-arrival-ready-ms`
  fell from 1,084 to ~950 ms and the direct visit's audio moved from ~828 ms to ~1.4–1.7 s after
  `loadEventEnd`. Verified with 1,859 Vitest tests, TypeScript, a 457.70 MiB build and 8/8 arrival
  Playwright checks. A physical A17, Mali frame times and audible review remain unavailable; the
  historical PageSpeed 53 was not reproduced.

## 2026-12-10 — One press language, one real click and verified dialogs (Spec 287)

- Buttons now share a subtle 2 px press with a flattened shadow and a 60 ms transition. The gold
  CTA remains the visual reference, each family keeps its shape and anchor, and reduced motion
  keeps a static darker state instead of movement.
- The click sound is a 0.153 s derivative of Mixkit “Light switch sound” (asset 2579), used under
  the Mixkit Sound Effects Free License: commercial website use, no attribution, no standalone
  redistribution. The source, licence and processing are recorded beside the WAV.
- One preloaded Howl pool and a 45 ms repeat guard prevent stacking. A single delegated
  capture-phase click listener serves the whole site; hover is silent and the first pointer/key
  intent prepares playback under the browser's audio policy.
- The Crystal Ball now has compact Share (top left) and Return Home (top right) controls at the
  Lucky Meter scale; the repeated bottom Home row and the Luck Generator/Community Map shortcuts
  are gone. Map story links now generate `/map` only, while both legacy aliases keep permanent
  redirects and preserve query strings. The unverified X footer link is removed.
- Checkout, map story form and collection binder now share one focus-trap contract: named dialog,
  initial focus, contained Tab/focusin, background `inert`, Escape close and opener restoration.
  The binder gained real dialog semantics; the checkout close target is 44 × 44; map filters expose
  `aria-pressed`; the Lucky Meter lock makes the hidden footer and closing note inert.
- Verified with 1,840 Vitest tests, TypeScript, the full pre-submission script and a 419.68 MiB
  production build. The new Playwright suite passed 24 tests against the production build with six
  intentional desktop-only skips, and the three existing map share checks passed. No physical
  device, synthetic touch `:active`, or audible output was available; those limits are recorded in
  the active context and the task report.

## 2026-12-09 — Community Map starter stories read naturally (Spec 286)

- Reworked the twenty starter entries with ordinary invented Canadian full names and distinct first-person accounts. Individual cards and recent activity show names without provenance badges; one quiet map-introduction sentence explains that these are imagined starter examples as the community grows.
- The live Neon collection remains 21 rows. Record 5 (David) is unchanged; all original IDs, location strings, creation timestamps and approval values are preserved.
- The public mapper exposes full display names only for the fixed starter IDs. Future visitor submissions remain first-name-only. Starter share metadata identifies the content as starter material; creator-note and visitor sharing remain separate.
- The source, unit/browser guards and Spec Kit artifacts are included in Spec 286. Node 26/pnpm-dependent checks and applicable PR CI evidence remain for the exact current PR head.

## 2026-12-09 — The Lucky Meter arrives complete, with natural sound and a locked page (Spec 284)

- The full `/lucky-meter` introduction is now readiness-gated: the complete 3D meter (or the
  complete CSS fallback) and the 34-leaf resting pile are revealed together, and the authored
  2.8 s hold + 2.8 s breeze + 0.7 s quiet beat starts from that reveal. The old whole-scene
  opacity/translation/scale entrance is gone; only the warm light bloom remains. A stalled WebGL
  scene is bounded at 5 s and locks the complete CSS fallback; the leaf canvas has a 1.2 s bound.
- The arrival whoosh was replaced by two genuine Mixkit woodland recordings, `arrivalWind` and
  `arrivalRustle`, layered as a soft breeze with two dry-leaf accents. The cue ends before the
  Start gate, and Start fades any remaining arrival audio. The cinematic whoosh stays in
  `app/lucky-card-reveal.js`.
- The full route now owns its page while the introduction, reading and celebration are active: a
  fixed-body lock with scrollbar compensation, a reset to the top, a saved and restored
  `history.scrollRestoration`, and unlock at the finished dock. The compact widget never locks.
- Verified: 1,814 Vitest tests, TypeScript, a 454.28 MiB production build, the 435-test
  pre-submission gate, and the full Playwright arrival spec, including the early-Back/Forward
  scroll-restoration check, at 1440×900, 390×844, 412×915 and 360×780. No subjective audio
  listening or physical iOS device was available; the Mixkit provenance, licence and signal
  measurements are committed for owner review.

## 2026-12-08 — The celebration and reveal share the frame gate (Spec 283)

- The cosmic celebration now paints the adaptive plan's resolved cadence instead of every display
  callback. A pure `celebration-cadence` gate owns the due decision and the accumulated paint delta,
  so particle simulation, buffer preparation, surface clears and WebGL drawing are skipped on
  non-due callbacks while the raw callback still drives refresh measurement, elapsed time, spawning,
  cues and the local 42/18 fps governor. The celebration remains exactly 12,000 ms and keeps its
  final fade, tiers, particle counts, effects, cues, reduced motion, visibility handling and cleanup.
- Painted frames report their emitted cadence as the monitor target, so the `cosmic-engine` source is
  evaluated against what it actually drew. The engine publishes non-sensitive lifecycle, quality,
  surface and painted-frame facts to a small diagnostic store.
- An opt-in `?luckyMeterEvidence=1` panel on the real `/lucky-meter` route shows the plan, refresh,
  resolved cadence, monitor source, engine quality/surface state and painted cadence. Normal visits
  render nothing; the panel refreshes only while visible and names missing values instead of
  reporting zeros or health.
- `DailyResonance` keeps elapsed time, completion and lifecycle on every callback but computes colour
  spin, percentage, drain/pour/transfer and choreography only in its due branch, so React commits are
  not wasted on skipped callbacks.
- Verified on the merged `main`: 1,797 Vitest tests, TypeScript, the pre-submission gate, a 407.13 MiB
  clean production build, 12/12 evidence Playwright checks at desktop/390/412/360 px, 9/9 reveal
  selection checks and the two reveal-critical cinematic desktop checks. PR opened at handoff,
  unmerged. No physical phone GPU or thermal measurement was taken.

## 2026-12-08 — Lucky Meter arrival, breeze and entry (Spec 282)

- Reworked the Lucky Meter introduction into a settled pile, a calm hold, one soft breeze and a quiet
  beat before Start; retimed the storyboard and removed the assembly phase.
- Gated the arrival canvas to the shared Spec 281 frame loop, added the breeze soundscape through the
  existing audio set, and unlocked the shared audio context from the home-page press.
- Documented the no-change widget decision and removed two obsolete tracked patch artifacts.

## 2026-12-07 — The shared frame loop paints an even cadence (Spec 281)

- The 60 FPS path no longer uses a zero interval. `app/lib/frame-cadence.js` resolves the plan's
  nominal target to an integer-vsync cadence of the measured display: 60 FPS at 60/120 Hz, 45 at
  90 Hz, 48 at 144 Hz and 55 at 165 Hz for a 60 FPS target; a 30 FPS plan paints 30/30/30/28.8/27.5.
  The refresh rate is estimated from rAF timestamps with a low percentile and common-rate snapping;
  fewer than four samples uses the nominal target, so 90 Hz is measured, never assumed.
- `createAdaptiveFrameLoop` passes the elapsed delta and emitted cadence to every draw callback.
  Starfield, TwinklingStars, ShootingStars, Aurora and the homepage canvas scale their per-frame
  increments by `frameStepScale(delta)`, preserving the authored 60 FPS speed at 45/48/55 FPS.
- The monitor stores a per-source emitted target. 45 FPS against 45 is healthy; 45 against the
  nominal 60 remains strained. The high tier, 3× density, MSAA, materials, lights, geometry,
  particles, winter colours and artwork are unchanged; 2× remains the first fallback and 1.6× the
  lower fallback.
- `DailyResonance` now commits its elapsed-time storyboard state only when the resolved cadence is
  due. It still computes every value and checks completion on every raw callback; at 90 Hz the React
  commits halve.
- Advisory review repair: whole-millisecond timestamps are the normal browser case, and the first
  estimator snapped only within 4%, so a 60 Hz stream measured 62.5 Hz and painted 31.25 FPS while a
  120 Hz stream measured 125 Hz and painted 41.67 FPS. Snapping is now the nearest common rate within
  8%, and the divisor has a 6% stability margin capped at the target. The band stays below the
  9.09% gap from 165 to 180 Hz, so a steady 180 Hz stream keeps divisor 3 / 60 FPS instead of
  snapping to 165 Hz and painting 45. The same deterministic jitter runs drop from 39–756 cadence
  changes in 20 s to 0–4. The reveal commit gate now uses the rAF timestamp rather than a
  performance.now() sample.
- Deterministic counts: 90 Hz goes from 181 to 91 paints in 2 s, 144 Hz from 289 to 97 and 165 Hz
  from 331 to 111; 60/120 Hz remain 60 FPS. Focused 129 tests, the full 1,746-test suite, TypeScript,
  the pre-submission gate and a 406.30 MiB clean production build pass. PR #2137 is open and
  unmerged. No phone frame-time, GPU or thermal measurement was taken.

## 2026-12-07 — The receiving bowl waits for its liquid (Spec 280)

- The Lucky Meter's selected result is still chosen before the wheel spin, but the receiving bowl no
  longer shows that colour during anticipation or percentage generation. Its crystal tints, polished
  rim, glass edge, rim light and liquid light now blend from the authored empty-vessel finish to the
  selected hue with the existing `state.vesselFill`: zero fill is exactly authored, full fill is
  exactly selected, and no second timer or reveal prop was added.
- The liquid body and stream keep their selected-hue paths and remain hidden until fill/pour. The
  selected result remains available for the wheel, and the existing cleared-reading restore and
  post-clear snap are unchanged.
- A zero-fill regression selects a colour during generation and asserts the liquid is invisible and
  every ambient vessel value equals the authored finish. The all-colour crystal-hue contract now
  samples a full bowl; a 0.5 fill separately confirms the blend has begun.
- The Creative Workbench replica now consumes the same exported blend helpers and authored light
  pair, so its empty preview bowl is neutral too.
- A production-build Playwright check measured the bowl before and after the pour: three different
  selected colours all produced the same neutral zero-fill bowl, and the filled bowl reached the
  selected hue.
- Focused 45 tests, the full 1,682-test suite, TypeScript, the 435-test pre-submission gate and a
  451.25 MiB production build pass. PR #2136 is open and unmerged for owner review.

## 2026-12-07 — Permanent winter palette and selected-hue liquid (Spec 279)

- The Lucky Meter's twelve winter colours are now the owner's permanent palette, in order:
  Evergreen `#145A32`, Ruby Red `#B5122B`, Sapphire `#174A8B`, Amethyst `#633A7D`, Champagne Gold
  `#C6A15B`, Cranberry `#7A1732`, Pine Green `#176B45`, Burgundy `#681C35`, Midnight Blue
  `#172B55`, Teal `#087E83`, Copper `#A6532A`, Silver Frost `#AAB7C4`. Spring, summer, autumn and
  all seasonal date logic are unchanged; the old winters are preserved as retired records so saved
  readings keep their stored names and HEX values. An exact old id + HEX match renders its original
  retired twelve-colour wheel read-only for that reading, so an old Aurora Green stays in its
  original chamber; new readings use the new palette and retired colours never become selectable.
- The pale-aqua receiving bowl was a runtime tint problem: the crystal kept `#DFFCFF`/`#9FC6FF`,
  the rim light kept `#BFE8FF`, and the surface layers added large lightness lifts while only the
  inner liquid followed the reading. The selected hue now owns the liquid body, surface, meniscus,
  sheen, stream, droplets, spout channel, crystal tints, rim edge and rim light. Deep tints darken
  multiplicatively to survive Three.js's linear colour space.
- Review repairs give the production scene and Creative Workbench one frozen vessel tuning table,
  restore the authored empty-bowl crystal/rim/liquid-light finish when midnight clears the reading,
  snap the next reading to its own hue, and keep a retained winter id with no stored HEX on its
  retired record and chamber.
- Focused 125 tests, the full 1,678-test suite, TypeScript, the 435-test pre-submission gate, a
  451.09 MiB production build and the desktop/mobile winter browser checks pass. The full desktop
  cinematic spec passed 6/6 and the full resume/palette spec passed 14/14 against that build.
- The A17 performance workstream remains blocked: no physical SM-A176W frame-time, p95, long-frame,
  thermal, first-composite or Samsung Internet evidence exists. No governor or MSAA change was made,
  and SwiftShader results were not treated as Mali-G68 performance.

## 2026-12-07 — The Lucky Meter is judged by its own canvas (Spec 278)

- A bounded 3D scene may now resolve its tier from its own measured canvas instead of the page
  viewport. `resolveRenderQuality({ renderSurface })` keeps the constrained floor first, requires
  six threads and a 2.2 MP native-density budget for the high tier, and picks the highest fitting
  step of `1, 1.25, 1.6, 2, 2.5, 3`. The `deviceMemory >= 6` rule is not used on that path because
  the API reports a power of two; every caller without a surface keeps the existing viewport gates
  and results byte-for-byte. A scene that fails the high-tier gate keeps the balanced profile's
  1.6× cap, so the change does not hand a four-thread phone native density.
- On the reviewed Galaxy A17 5G the meter canvas is 330 × 434 CSS px. It now renders at 990 × 1305
  (1.292 MP, native 3×) with the high tier's four-light rig, clear-coated well and full geometry,
  instead of a 1.6× buffer upscaled 1.875× with the balanced tier's reduced detail. The runtime
  governor and the MSAA change remain deferred pending on-device measurements.
- `lucky-meter-a17-render-quality.spec.ts` owns a 360 × 780 / DPR 3 / coarse-pointer / 4 GB /
  8-core context and fails below a 2.4× backing store, so the previous 1.6× cap cannot return
  unnoticed. The existing mobile projects run at DPR 1 and resolve the high tier at 1×, which is
  why they never saw it.
- Full suite 138/138 files and 1,665 tests, TypeScript, the pre-submission gate, a 405.22 MiB
  production build and the A17 spec against that build all pass.
- **Superseded by Spec 300 (2026-12-14):** the six-thread, 2.2 MP high-tier gate and the constrained
  floor on the `renderSurface` path are gone. Every measured surface now receives the complete
  `high` composition; only its drawing-buffer density follows the ladder and the 2.2 MP budget.

## 2026-12-06 — The Lucky Meter arrives as one instrument (Spec 277)

- The introduction now has one timing source: `ARRIVAL_TIMELINE` in `storyboard.js` drives the CSS
  entrance and bloom durations and the Start slot's lift, so the leaves assemble, the instrument
  arrives and the breeze hands over on one schedule. Post-Start timings and reduced motion are
  unchanged.
- The central medallion and the CSS fallback now use the National Flag leaf's own 37-vertex
  polygon from the government construction vector, including the small corner arcs' endpoints.
  It supplies the narrow stem, broad lower lobes, eleven points at five radii and the uneven
  deep/shallow V notches that make the silhouette a maple leaf; the previous 21-vertex notch ring
  read as a star. `maple-clip.js` projects the same polygon for the fallback and pointer, the leaf
  draws above the wheel's dark well (`z-index: 8`), and the gold reverse, medallion flip and
  audio are preserved.
- Only the gold-framed colour plaque was enlarged (`1.44 × 0.42`), with the name on one line and
  the chip + season on the next; all 48 names, including `Prairie Sunflower`, fit at 320 px with no
  truncation or collision. The bowl, stand and spout are untouched.
- The Lucky Number now travels along an illuminated additive ribbon from the cup to the receiving
  plaque. The token and beam draw over the wheel (`depthTest: false`, explicit render orders), a
  soft dark field keeps the cream numeral legible on the gold plate, and the seated 3D numeral
  recedes to the DOM plaque's size for the handoff. Transfer timing and responsiveness are
  unchanged.
- Full suite 138/138 files, TypeScript, the pre-submission gate and a clean 404.95 MiB production
  build pass; six Playwright viewports at 320–1440 and the WebGL-disabled fallback were checked.

## 2026-12-06 — The Spark's dust writes with the pen (Spec 276)

- The authored 38/18 gold dust motes are now visibly part of the Spark's writing. The same
  `createParticleField` object keeps its seed and counts; a runtime `THREE.DataTexture` soft sprite
  gives each mote a 5.5 CSS px body with a 2.75 px core, projected from the canvas height so the size
  holds at 1440 × 900, 390 × 844 and any device pixel ratio.
- `app/lib/lucky-meter/spark-writing-dust.js` owns the pure size projection, the writing pose (lift,
  widen, pen lean, brightness) and the authored thresholds. The scene wakes for the writing window,
  keeps the field fully lifted for a 2.8 s hold, then settles and sleeps again.
- The glyphs are written with a 300 ms golden clip wipe and a clipped wet edge from the scoped
  `components/LuckyMeterSkyWriting.module.css`; `app/globals.css` is untouched, the timing and easing
  are unchanged and the clip is gone once the wipe ends.
- The live pen travels through `writingProbe` (writer → stage → scene) and is read once per frame
  instead of re-rendering React per glyph.

## 2026-12-06 — The wheel, medallion and number move as one mechanism (Spec 275)

- The wheel's dial curve is now kinematic: a short spin-up, a sustained sweep and a decelerating
  settle that lands exactly on the selected chamber. The scene no longer smooths `wheelAngle` a
  second time; the reveal's elapsed-time sampler is the only clock for the wheel and the leaf exit.
  The remaining scene channels damp against real clamped frame time instead of a fixed fraction per
  frame, so 30, 60 and 120 Hz devices converge identically.
- The centre medallion is a Canadian 11-point maple leaf built from the shared relief machinery
  (dome, cup, bevel, per-band normals), from the National Flag leaf's own eleven-point geometry,
  with a notch between every pair, a scaled relief enamel and outline-derived gold veins. Its
  flip is a pure profile with anticipation, weight and a damped settle.
- The Lucky Number's numeral plane now sits in front of the plate's real `depth + bevel` face and
  fills it, drawn on a transparent texture with no backing disc. During the flight the numeral is
  fully opaque while the plate's glow and halo are held below it.
- Focused 97 tests and TypeScript pass; the full suite, gate and build are reported with the PR.

## 2026-12-05 — Every 3D meter tier answers the sound (Spec 273)

- The balanced and constrained 3D tiers now request the same `reactiveAudio` plan and reuse the
  same six bindings Spec 272 established. One frozen `REACTIVE_TIER_SCALE` scales every
  multiplicative deviation: high stays exactly `1`, balanced is `0.82` and constrained `0.62`, so
  balanced keeps a fuller response and constrained a smaller, cheaper one.
- The constrained tier's existing material and shader reductions are untouched and no node, loop,
  material, analyser or shader work is added on any tier. The identity default, the clamped shared
  normaliser, the Workbench tuning and disposal are unchanged.

## 2026-12-05 — The meter answers the sound on the high tier (Spec 272)

- On the high performance tier the production three-dimensional meter follows the sound the site
  already plays. `createLuckyMeterScene` resolves one quality with `getRenderQuality`, requests the
  existing `reactiveAudio` capability only on `high`, and binds the shared `surface.reactive` to the
  twelve cells (level), the selected chamber's liquid (bass), the crystal vessel (level), the bounded
  particle field (highs) and the tier light rig (level and transient).
- The scene publishes those values inside its existing per-frame `update` and releases every binding
  in `dispose`. Balanced and constrained still ask for nothing, create no analyser and publish their
  authored values.
- The workbench's existing four-band sliders are the one tuning seam: the optional `audioTuning` patch
  and `setAudioTuning` reuse the finale's bands, default and clamp, identity `1` is exactly the
  production response, and `LuckyMeterStage` forwards the optional prop without restarting the scene.
- The existing Creative Workbench mounts the production `LuckyMeterStage` itself through a
  `preview: 'lucky-meter-stage'` descriptor, with the forced tier, reduced motion and a date-resolved
  palette, so the high-tier response is judged on the real scene instead of the Spec 218 prototype.
  The prototype descriptor is unchanged and no second renderer or route exists.
- The particle field's shared binding follows level and the field's authored intensity is published
  after the binders run, so the approved highs band is bound with `bindValue`; the rig's two bands
  are bound separately and published through its own `pulse`.

## 2026-12-05 — One finale, shared systems and a workbench preview (Spec 271)

- The `lucky-meter` registry descriptor now advertises `reactiveAudio: true` through the existing
  requirements logic. The field is diagnostics-only: the derived plan and tests read it, while the Daily
  Resonance caller discards the hook result, so no visitor frame, cue or layout changed.
- The Visual QA impact map now has one precise rule for `components/LuckyMeterSkyWriting*` and
  `components/DailyResonance*` that selects the four finale specs, requires the cinematic suite and
  leaves the Turnstile, map and stories suites alone. Unmapped paths, empty change sets, unreachable
  specs and full sweeps still select every spec.
- The four sky properties are tunable live: one optional `tuning` patch on the existing scene module
  scales and clamps each band, `setTuning` merges a patch between frames, and the finale's optional
  `audioTuning` prop pushes it without restarting the loop or the reactive object. The identity tuning
  is exactly the previous production response.
- The development-only `/workbench/creative` route now has one `sky-answers` scene descriptor with
  `preview: 'sky-writing'` and mounts the real `LuckyMeterSkyWriting` in the existing stage frame with
  four live sliders. The preview has no canvas, surface, builder or capture, hides the clock and
  Play/Pause, keeps the cue control and returns `preview-scene` from `capture()`; the dev gate and the
  reduced-motion/resting behaviour are unchanged.
- Focused 119 tests, the full 1,588-test suite, TypeScript and the pre-submission gate pass. The
  production build measures 445.67 MiB, strictly below 495 MiB. Playwright/Visual QA and the
  PR-triggered checks remain CI work; no screenshot was inspected.
- The first push's automated reviews (Amazon Q Developer: no blocking defects; Pullfrog: approved with
  two P2 findings) were verified. Both valid findings were repaired: the preview now promotes the
  finale to `written` so the flourish renders and the loop stops, and the workbench imports the scene
  module's own tuning bands, default and normaliser instead of keeping a copy.

## 2026-12-05 — The sky answers (Spec 270)

- The written Spark now has a scene lit by the existing Howler mix: one lucky-meter module writes
  four clamped CSS custom properties (`level`, `bass`, `highs`, `transient`) from the shared
  `createAudioReactive` envelope, at most one frame loop while `writing`, then cancels, disposes and
  clears on `written` or unmount. No sound, player, analyser, renderer or asset was added.
- Two decorative layers — a star field and a low horizon glow — follow the hooks with opacity and
  transform only. They are absolute, pointer-transparent and behind the line, and reduced motion keeps
  the complete authored scene with no loop or analyser read.
- The approved CSS-variable hooks and layer rules are in the protected `app/globals.css`, with the
  exact human-authorization declaration and owner approval command required before merge.
- Focused 24 tests, the full 1,580-test suite, TypeScript and the pre-submission gate pass. The
  production build measures 445.42 MiB, strictly below 495 MiB. Playwright/Visual QA and the
  PR-triggered checks remain CI work; no screenshot was inspected.
- PR #2125 was squash-merged into `main` as `5e900452`; Spec 270 now follows that merged PR and
  targets `main` after a local rebase of its unmerged branch.

## 2026-12-05 — The Spark resumes (Spec 269)

- The Spark's one wall-clock start is now persisted as `sparkStartedAt` at the existing storage
  version. A refresh resumes the exact revealed glyph from that start, with every resumed glyph marked
  `data-resumed="true"` and no replay animation; an elapsed window completes once and docks Home,
  a legacy payload restarts once and records its start, and another day's start is ignored.
- The genuine italic Playfair face is now settled before the first glyph by a bounded gate inside the
  existing 1,300 ms start delay. An already-loaded or unsupported face starts synchronously; only a
  loading face waits, at most 1,200 ms, and every path is non-throwing.
- Completion, a new reading and local midnight clear the saved start and the resumed elapsed time.
  The message, selection, weighting, history, 3,800–5,200 ms window, audio and CSS are unchanged;
  audio and the DOM/CSS scene expansion belong to the stacked Spec 270.
- Spec 269 is based on the merged #2124 at `2727525a`; the earlier `origin/main` was a stale ref.
  The four focused suites (54 tests), type check, full suite (129 files),
  pre-submission checks and build pass; the build measures 445.02 MiB, strictly below 495 MiB.

## 2026-12-04 — The Little Spark finale (Spec 268)

- The sky-writing line became the finale it was meant to be: one declaration in the loaded Playfair
  Display family through `var(--font-playfair)` at the measured `clamp(1.05rem, 1.9vw, 1.42rem)`
  size and 1.55 line-height, replacing the stale Cormorant duplicate. The larger display-scale trial was
  reverted after composition measurements showed viewport overflow.
- The line is now written into still sky: every started word reserves its full width from its first glyph
  (pending glyphs present and hidden), so no completed glyph moves and the tip stays on the writing edge;
  each glyph arrives with a 300 ms opacity/transform ink-in and no blur filter.
- A drawn gold flourish now closes the written line inside the existing 2 800 ms hold; it is absolutely
  positioned, so the finale's box and the meter never move, and the deck keeps its 320 px composition.
- Reduced motion actually applies: the sky-writing overrides now come after every sky-writing base rule,
  and reduced motion presents the complete line and flourish.
- The dead `__header`, `__rule`, `__label`, `__quote` rules and the duplicate `__text` were removed;
  the thirty Sparks, their selection, history, weighting and timings were not changed.
- A browser gate preceded the font work: the production finale renders in the loaded Playfair Display
  with no serif fallback, but had no italic face; only the genuine italic cut was added, and the built CSS
  now registers 24 italic faces. The new build's browser re-measurement was blocked by the preview host's
  sign-in and is left to CI Visual QA.

## 2026-12-04 — Lucky Meter spout and vessel materials (Spec 267)

- The fixed spout and the receiving vessel moved into a shared `RECEPTACLE_FINISHES` family
  (spout, trim, bore, rim edge, vessel glass, vessel rim); every spout and vessel surface is now
  built from it and named for inspection, while the four presets and every wheel surface keep
  their current values.
- The vessel's crystal stays a shader material at every tier: the constrained tier compiles a
  reduced fragment source with no refraction, diamond-lattice hash, twinkle or reflected strip,
  and the high and balanced tiers keep the full source unchanged.
- The existing development-only `lucky-meter-instrument` Workbench scene evaluates the same
  family and crystal factory; its duplicate crystal factory was removed and this phase added no
  second replica, route or catalogue entry.
- The branch was merged with `main` (`84ed26fe`), which brought Spec 265's wheel family and the
  TypeScript 7 bump; both finish families now share one material library, one scene and one
  `capabilities` record, and the whole suite passes on TypeScript 7.0.2.
- Four Workbench captures record the spout and vessel at both tiers, finished and mid-pour, on a
  397.14 MiB production build at `1fee1f37`; they were not re-taken on the merged head.

## 2026-12-04 — Lucky Meter wheel and material language (Spec 265, merged as #2118)

- The wheel's finish family moved into the shared material library (`WHEEL_FINISHES`,
  `metal`, `coated`, `capabilities`); the production wheel builds every metal, gasket,
  cavity and enamel from it, and the four existing presets are unchanged.
- The tier contract became real: off the high tier the cavity and enamel are standard
  materials with no clear-coat keys, and the constrained tier compiles a reduced cell
  fragment source with no refraction, bubble, sheen or twinkle paths. Tests check material
  class, absent keys and shader source rather than property values alone.
- All four palettes were pinned by value and all 48 colours exercised through the fill and
  glass uniforms at both extreme tiers; eight palette captures and two landing captures
  record the wheel at each tier.
- A development-only Workbench replica of the twelve-chamber wheel evaluates finish
  studies, palettes and landings; the production scene never imports it and the sandbox
  still answers 404 without its opt-in.

## 2026-12-04 — Lucky Meter page composition (Spec 264, merged as #2115)

- Unified the corner controls, written band and closing note as one container family and
  reserved the effects band above the instrument from the viewport height.
- Scaled the instrument on short phones so both destinations stay above the fold; two
  cascade conflicts found in review were repaired before merge.

## 2026-12-04 — Selective Playwright execution and evidence audit

- Visual QA now plans and runs only the specs a change can affect, from one selection computed in the `changes` job: a Crystal Ball-only change runs 8 of 18 specs without the cinematic suite, a Lucky Meter change runs 8 of 18 plus it, and every fail-closed input still runs all 18 plus it. Both shards keep running, each with its share, and a shard with no assigned spec reports `spec_count=0` instead of installing, building and launching an empty run.
- The impact map was corrected against the real import graph: the adaptive-performance, adaptive-plan, readiness, audio and graphics modules select the full suite, and the map rule matches the committed `app/lucky-map-of-canada/**` directory. The cinematic Lucky Meter job is now conditional, and the verification audit accepts its absence only with a trusted inapplicability proof, reported as `SKIPPED — NOT APPLICABLE`, never as a pass.
- Playwright diagnostics are uploaded only for a failure, with three-day retention; the weekly accessibility report moved from 30 to 14 days. A green run now stores no bulky artifact.
- Evidence audit: the 46 committed Spec Kit images (70.34 MiB) were hashed as files and as decoded pixels. All fifteen Spec 217 fade captures are unique, so no candidate was redundant enough to delete; the six were retained, Spec 147's captures gained their citation and Spec 170's index was corrected to the committed filenames.
- Root-level shell scripts no longer trigger browser QA while `scripts/**` still does, and the changed-code review mirrors that decision.

## 2026-12-02 — Unreferenced public image cleanup, phase one

- Removed nine tracked files that no code or test references: the four `homepage-hero-lucky-pick-canada` derivatives outside the declared responsive ladder, the three `FB_IMG_1785107325979-1100w` derivatives, the 480 w Lucky Meter WebP and the stray repository-root capture. 2,123,881 bytes left the tree; tracked rasters went from 163 to 154 and `public/` images from 113 to 105, both re-measured rather than decremented.
- Left both records that still name a removed path for separate changes, because `scripts/verify-speckit-task.sh` allows one feature directory per pull request: `specs/064-sitewide-gold-cta/spec.md` still calls the stray capture an unrelated root-level image, and `specs/230-lucky-meter-dimensional-artwork/spec.md` and `plan.md` still list the removed 480 w WebP among the delivered derivatives. Neither is claimed as corrected.
- Left the eleven card WebP fallbacks and the thirteen source PNG masters untouched: the first is an image-delivery decision and the second is the only full-quality original behind each served AVIF. Both stay measured in `specs/258-unreferenced-public-image-cleanup` so a later decision starts from numbers rather than a fresh audit.
- The repository-root capture class is already covered by the ignore rules from `specs/255`; this change removed the last tracked instance of it.

## 2026-12-02 — Repository history clearance and accumulation prevention

- Cleared repository history to a single root commit after the generated-screenshot cleanup. The remote `main` is that root commit, byte-identical to the intended tree, and no longer carries any `artifacts/` capture in its ancestry.
- Made the durable decision that temporary captures are produced by a harness into ignored storage or CI artifacts, never into the repository: the fade benchmark defaults to `test-results/`, and a Git-tracked capture directory must now be requested explicitly with `--allow-tracked-target`.
- Repaired the artifact-retention regression test, which the evidence cleanup had left asserting deleted `artifacts/` paths, and covered the Playwright report directories and repository-root browser captures with ignore rules.
- Prepared accumulation awareness as a shared ChatGPT/Freebuff requirement — any task that touches the Memory Bank or a Spec Kit evidence collection measures what has accumulated and cleans up only what is demonstrably redundant, obsolete or unreferenced — for delivery in a dedicated governance pull request, because `AGENTS.md` may change only in one. Pending owner authorization.

## 2026-12-02 — Lucky Meter premium construction and seasonal presentation

- Completed the dimensional twelve-chamber wheel, thick-walled crystal bowl, raised gold detailing and layered arrival-leaf presentation while retaining the established reveal flow.
- Seeded the first rendered chamber materials from the visitor's local-season palette; selection, persistence, timing, audio and quality tiers remain unchanged.
- Review repairs added the crystal floor normal guard, explicit pre-drop leaf visibility and first-frame seasonal palette coverage.

## 2026-12-01 — Visual QA reliability and repository runtime

- Split the oversized Lucky Meter browser spec, measured shard weights, removed retry-only races and moved CI Visual QA to the production build served by next start.
- Extended bounded retries for transient Cloudflare API failures without changing deployment safeguards.
- Added the Node.js 26 bootstrap and consolidated Chromium runtime setup into one startup step; the repository remains pinned to Node.js 26.x and pnpm 10.30.3.
- Removed the unwanted DevSkim scanner and its dedicated workflow while retaining CodeQL alert evidence in the QA Checker.

## 2026-11-30 — Accessibility, animation and CI maintenance

- Integrated axe-based WCAG 2.2 A/AA route coverage into the existing Playwright accessibility suite without adding a second browser framework.
- Consolidated Motion orchestration while retaining the separate roles of GSAP, Three.js and the existing Canvas/WebGL systems.
- Upgraded GitHub Actions runtimes and replaced redundant pull-request cache entries with trusted default-branch cache seeding.

## 2026-11-29 — Countdown and verification reliability

- Hardened the shared daily-reset countdown against stale callbacks and duplicate timer chains.
- Corrected report concurrency so the current-head verification run is not cancelled by a refresh.
- Corrected the production platform documentation to identify Cloudflare Workers/OpenNext.

## 2026-11-28 — QA ownership and Spec Kit governance

- Added an always-on Spec Kit gate for pull requests and clarified trusted automation evidence.
- Separated checker responsibilities and corrected per-scanner security-alert attribution.
- Completed the dimensional Lucky Meter artwork reconstruction and associated shader/geometry review repairs.

## 2026-11-27 — Cloudflare toolchain and documentation upkeep

- Revalidated the supported OpenNext Cloudflare/Wrangler combination and reduced the override set to the required compatibility/security boundaries.
- Stabilized documentation refresh behavior, link normalization and reuse of an existing refresh pull request as its baseline.
- Kept the production build cap and progressive delivery constraints explicit.

## 2026-11-24 to 2026-11-26 — Lucky Meter implementation and release hardening

- Completed the reveal hand-off, tier-owned number delivery and responsive Lucky Meter experience.
- Repaired daily-resonance lifecycle, resume, performance and presentation behavior while preserving the Milky Way background, audio and existing assets.
- Completed production readiness and review repairs for the main Lucky Meter experience.

## 2026-11-23 — Security monitoring and device observability

- Completed the repository security audit and monitoring foundation.
- Added device capability and observational frame monitoring so rendering quality can adapt to actual browser capabilities.

## 2026-11-20 to 2026-11-21 — Dimensional vessel and approved build

- Rebuilt the Lucky Meter vessel and pour presentation as a dimensional experience.
- Established the approved production build and responsive evidence set below the 495 MiB build cap.

## 2026-11-18 — Daily Resonance premium experience

- Added the premium medallion, independent percentage/number/colour reveals and the Little Spark finale.
- Preserved persistence, refresh/resume behavior, reduced-motion handling, WebGL fallback and the existing audio and sharing contracts.

## 2026-11-17 — Adaptive performance and homepage delivery

- Added shared adaptive rendering/performance behavior and measured homepage mobile image-delivery improvements.
- Preserved the approved hero composition and existing site artwork.

## 2026-11-15 to 2026-11-16 — Graphics, audio and visual QA foundations

- Built the graphics development toolkit and documented the shared renderer/resource-readiness architecture.
- Added HTML5 audio-reactivity tooling and improved Visual QA timing, classification and checker evidence.
- Kept manual captures separate from the three committed Playwright screenshot baselines.

## 2026-11-10 — Memory Bank consolidation (Spec 126)

- Consolidated the four Memory Bank files into distinct project brief, active context, technical context and milestone history roles.
- Established that task transcripts and routine PR/CI logs belong in GitHub history and Spec Kit records, not in the working Memory Bank.

## 2026-11-09 — Core product and trust boundaries

- Established Lucky Pick Canada as a Canada-wide digital entertainment experience for random lucky picks, daily fortunes, stories and optional digital gifts.
- Preserved the non-lottery, non-wagering boundary and the distinction between entertainment payments and gambling.
