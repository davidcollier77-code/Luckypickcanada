# Active Context

**Updated:** 2026-12-21

**Base:** `e64c4caad0b54089abc6a979ee487488b0ebbb97` (`main`, Spec 328 PR #2221 merged). Current task branch: `freebuff/d648d98b3d0d44af234b5860`.

## Current task — Lucky Card Reveal magical plasma capture choreography (Spec 329; 2026-12-21)

**Owner request:** refine `/reveal` so the magical plasma feels like a living force trying to capture, claim and manifest the card: purposeful gathering core/filaments/tendrils, every strike visibly contacts and physically moves the card, persistent attachments progressively wrap corners/edges/perimeter and track the card through the 3D flip, a decisive final latch/grip/tighten, a connected post-flip handoff into the existing molten aftermath, refined synchronized audio with one licensed local real-recording cue if needed, and all existing tier identities/artwork/timings/lifecycle/reduced-motion/fallbacks preserved without new renderer/dependency/clock/timeline/preloader/registry/audio system. Reference `11253.mp4` was absent from the workspace.

**Implemented:** in `app/lucky-card-reveal.js` only: per-frame live card frame (`readCardMetrics(cardRef.current)` + `readProjectedCardWidth(liveMetrics.w, cardFlipRef.current)`); new module helpers `plasmaPerimeterPoint`, `cardPerimeterPointAtAngle`, `buildCardPerimeterPolyline`, `plasmaCorePoint`, `clipSegmentEntry` (Liang-Barsky), `drawPlasmaGather` (bright core outside the card silhouette, expanded rounded-rect orbital filaments, clipped probing tendrils), `drawPlasmaCapture` (12 clockwise `PLASMA_CAPTURE_SITES`, progressive hooks/curl fingers/glints/taut clipped tethers, perimeter thread + outline tracer, final constriction and pulled-in core, bounded `screen` wash peak `(isFinal ? 0.17 : 0.12) * envelope`, 0.8 s final / 0.34 s normal, skipped near edge-on), and `drawCaptureRelease` (0.55 s post-flip outline/detaching tethers/edge sparks before unchanged `drawMoltenBurnout`). `drawElectricalStrike` now accepts live target overrides and ring squash/min radius. Pre-flip Canvas milestones align to existing 0.4 s contact / 0.6–1.8 s flip; Motion keyframes, hit counts, timings, tier identities, artwork, `CardFinish`, overlays and lifecycle/storage/reduced-motion/context-loss guards are unchanged. Audio: `scheduleWebAudio` gained optional `ramp`; existing impact/shake/lock/discharge/snap cues retimed to decoded envelopes; added locally bundled `public/sounds/lucky-card-plasma-charge.mp3` (Mixkit 904 "Electricity reactor buzz", 375,465 B) through the existing preload map, `createStandardHowls`, `requiredKeys` and Web Audio/Howler fallback (tier peaks 0.46/0.52/0.58, ramp to final contact, 1.6 s fade ending flip end + 0.4 s); documented in `public/sounds/lucky-card-audio-sources.md`.

**Verification (local, 2026-12-21, Node v26.15.1 / pnpm 10.30.3):** Prettier check PASS on 4 changed supported files; `tsc --noEmit` PASS; focused Vitest 2 files / 31 tests PASS; clean production build `.next` 422,739,553 B + `public` 43,543,123 B = **466,282,676 B = 444.682 MiB** (< 495 MiB, 50.318 MiB headroom); production Playwright `lucky-card-reveal-vfx.spec.ts` **57/57 PASS** (8.7 min, one worker, no retries), including new capture 3/3 (all tiers × 3 viewports) and audio schedule 3/3; adjacent `lucky-reveal-selection.spec.ts` + `crystal-ball-daily-limit.spec.ts` **13/13 PASS** (43.6 s); six tier/viewport contact sheets reviewed and retained; temporary captures deleted. Evidence: `specs/329-lucky-card-plasma-capture/evidence/measurements.md` and 6 JPEG contact sheets (1,047,007 B). Limitations: `11253.mp4` unavailable; headless Chromium software rendering only; no hardware GPU/physical device/audible audio check. PR #2224 opened regular, non-draft, open and unmerged for owner review; initial automated checks ran after creation and its Visual QA shard-1 failure and reviewer findings were repaired in the follow-up below.

**Post-submission review repairs (PR #2224; 2026-12-21):** Owner directed review and repair of all reviewer findings. Fixed the CI Visual QA shard-1 failure (`flagship no strong overlay covers artwork`, caused by the pre-flip wash test window drifting past the detected flip start on sparse frames; anchored to the detected flip, thresholds unchanged), hardened sparse-frame contact/persistence/grip/flip/release windows, derived wrap-current start angles from the live contact endpoint, replaced corner index stride with `PLASMA_CAPTURE_CORNER_SITES`, corrected the misleading legacy audio comment to unrecognized tiers, added Web Audio probe cleanup, and added same-frame projected-edge flip tracking assertions. Dispositions: Pullfrog no actionable issues; gather+capture overlap during flip validated intentional per FR-001/FR-004/FR-006; audio tier routing was already correct. Re-verified locally: Prettier PASS; focused Vitest 31/31 PASS; `tsc --noEmit` PASS; clean production build **466,312,967 B = 444.711 MiB** (< 495 MiB); production reveal Playwright **57/57 PASS** (5.8 min, 2 workers, no retries); adjacent reveal specs **13/13 PASS** (25.6 s); pre-submit gate PASS (exit 0, 454 Python tests OK, only pre-existing unrelated `hero.test.js` focus advisory). Shard timing weights remain stale from the heavier reveal spec; the subset-selection imbalance warning is advisory and weights refresh from the next all-green full-suite timing artifact is a follow-up.

## Previously completed — Lucky Pick Canada engraved metal collectible card family (Spec 328; 2026-12-21)

**Owner request:** rebuild all 11 Lucky Pick Canada front artworks into one luxury manufactured engraved-metal collection (Standard bronze/copper, Premium silver/pewter, Flagship gold), make Lucky Golden Pick an engraved/enamel gold-metal flagship matching Golden Maple Clover without losing its moonlit mining scene, pickaxe, rocks, gold or exact wording, keep card backs untouched, eliminate the oversized cream/yellow backing in `app/lucky-card-reveal.js` without masking, and substantially improve the physical reveal (anticipation, weighted lift, 3D rotation, reactive lighting, traveling metallic reflections, rim/engraving highlights, contact shadow/reflection, controlled settle) within the existing Motion/Canvas/CSS 3D architecture, then deliver regression coverage, production browser QA, build-size proof and a regular PR.

**Implemented:** all 11 fronts rebuilt in place as 33 `560x810` PNG/WebP/AVIF files sharing a transparent rounded chassis (`r=32`), recessed art aperture `(18,26,524,746,r=15)`, tier metal palette, machined rims, precision corner ticks and bottom hallmark `LUCKY PICK CANADA · SERIES 1`; Golden Pick now shows engraved gold metal/enamel mining art with exact composited `THE LUCKY / GOLDEN PICK`, brand, quote and flagship edition wording. In `app/lucky-card-reveal.js`: dark tier-metal `CARD_SIDE_METAL` edge slices (8 px / 7 slices kept), `CARD_METAL_SURFACES` on both face frames, untouched back asset fitted via `CARD_BACK_ART_STYLE` inside `data-card-back-art="fitted"`, static `rotateY(180deg)` on stored/revealed flip wrapper, Coast-to-Coast styling exception removed, new `CardFinish` layers (`brushed`, `engrave`, `rim-light`, `metal-sweep`, `metal-rim`) with `data-card-finish-layer` / `data-card-metal-face` markers, shared `data-card-frame="polish"` / surface markers, anticipation coil, same-sign weighted throw and off-axis flip tumble, core contact shadow, and traveled back/front metal sweeps + rim highlights that all end at zero. Timings, audio assets/scheduling, five `[data-card-lighting]` overlays, two-canvas plasma/molten renderer, reduced-motion gating, failure paths, storage keys, daily limit, collection, sharing, navigation and controls are unchanged. Tests extended in `__tests__/lucky-card-reveal-presentation.test.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts` and `__tests__/playwright-smart-scheduling.test.js`; front-asset impact-map rule added; Spec 328 artifacts and 5 curated JPEG evidence captures recorded.

**Verification (local, 2026-12-21, Node v26.15.1 / pnpm 10.30.3):** Prettier check PASS on changed code/config; focused Vitest 4 files / 72 tests PASS; `tsc --noEmit` PASS; `git diff --check` PASS; clean production build `.next` 422,225,302 B + `public` 43,166,396 B = **465,391,698 B = 443.832 MiB** (< 495 MiB, 51.168 MiB headroom); production `lucky-card-reveal-vfx.spec.ts` **51/51 PASS** (17 tests × desktop/mobile-390/mobile-412, 4.2 m, 2 workers, no retries), including tier stress 18/18 after fixing kick-axis zero crossings; adjacent `lucky-reveal-selection.spec.ts` + `crystal-ball-daily-limit.spec.ts` 13/13 PASS; production 360 px probe card 280×405 at x=40 with scrollWidth 360, all 11 stored fronts 280×405 from 560×810 AVIF; `SPEC_KIT_BASE_REF=1bf40fd10e9ed02c428d5534ba83842c0ae4e3c5 ./freebuff-verify.sh --pre-submit` PASS (exit 0; Spec Kit artifacts verified, 454 Python QA-checker tests OK, only pre-existing unrelated `__tests__/hero.test.js` focus advisory). Limitations: headless Chromium software rendering only (no WebKit/Safari, physical handset, GPU or audio), shard weights unchanged pending next CI timing artifact, owner visual judgment remains. Evidence: `specs/328-lucky-card-metal-collectibles/evidence/measurements.md` and 5 referenced JPEGs (650,960 B total). PR is regular, non-draft, open and unmerged for owner review; automated PR checks run after creation.

## Previously completed — Lucky Card Reveal focused regression coverage (Spec 327, PR #2219 follow-up; PR #2220; 2026-12-20/21)

**Base / branch:** merged PR #2219 `c2bce4b08f21c4b26b9676b8c3fdd09623428983` (`main`) · `fix/lucky-card-reveal-followup`. PR #2220 is open, regular, non-draft and unmerged; owner-directed reviewer follow-up applied 2026-12-21.

**Owner request:** strengthen Lucky Card Reveal regression coverage and maintainability without changing the visual experience — reduced-motion and replay browser tests, three-tier rendered geometry/plasma/kick browser checks, shared lighting definitions, WebKit availability investigation, and an honest report. Stop before scope expansion or visual change; the owner explicitly approved the final-impact timing alignment below.

**Implemented:** consolidated genuinely shared lighting definitions in `app/lucky-card-reveal.js` (module-level `ELECTRIC`, `CARD_PLASMA_GRADIENT_STOPS`, `CARD_LIGHT_OVERLAY_BASE_STYLE`, `CARD_LIGHT_OVERLAY_STYLE`, `LIGHT_FLOOR_ELLIPSE_SQUASH`, `CARD_LIGHTING_KEYFRAMES`, `CARD_LIGHTING_FADE_AFTER_FLIP`, shared Canvas blue RGB) with byte-identical computed values. After the owner approved the visual-boundary repair, aligned the final-impact end and throw start with `finalContactAbs`/`FINAL_IMPACT_DURATION` so Premium/Flagship no longer lose their authored kick to Motion's floating-point `eraseKeyframes` (Standard unchanged; timings/constants unchanged). Extended the presentation guard; extended the reduced-motion Playwright test with five-overlay opacity sampling, zero 2D-context/canvas-loop proof and static shadow/reflection checks; added a next-day replay test (reset baseline plus complete Premium reveal); extended all three tier tests with computed geometry, plasma angles/stops, rAF kick direction, final overlay return and reflection placement. Reviewer follow-up: both reveal canvases now render only while `isGenerating && !shouldReduceMotion`, so reduced motion mounts zero canvases; the guard pins both `preserve-3d` declarations and canvas gating; the three-tier and Premium depth checks now measure computed flip `transformStyle`, ordered slice matrix `m43` depths and `-4/+4 px` face separation/orientation; removed the unused `LightingOverlaySnapshot` type; after a fourth HeyDeer finding, both geometry checks identify the back and front faces through their `back-plasma`/`front-plasma` markers before asserting depth/orientation.

**Verification (local, 2026-12-21):** Prettier PASS on 3 supported files; focused Vitest 7 files / 101 tests PASS; `tsc --noEmit` PASS; clean production build `.next` + `public` = 459,953,997 B (438.65 MiB < 495 MiB); production Playwright `lucky-card-reveal-vfx.spec.ts` 39/39 PASS before the final marker-only test fix (desktop 13/13 2.1 m, mobile-390 13/13 2.0 m, mobile-412 13/13 2.0 m; `CI=1 --workers=1 --retries=0`); after that fix, Prettier and `tsc --noEmit` PASS, focused production Playwright geometry tests 12/12 PASS (4 tests × 3 projects, 2.7 m; full matrix reruns in PR CI). WebKit 27.2 downloads but cannot launch here (missing host GTK/GStreamer/Pango/Cairo libraries); repo config and QA checks are Chromium-only and reject WebKit/Firefox entries, so no WebKit/Safari verification was performed or claimed. Limitations: headless Chromium software rendering only; replay uses the supported next-day flow (no in-place redraw); shard weights stay CI-measured and should refresh from the next green timing artifact. Evidence: `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`. Pre-submit gate PASS after the marker fix (exit 0; Spec Kit verified, 454 Python QA-checker tests OK, pre-existing unrelated `__tests__/hero.test.js` advisory); final fix pushed for current-head report refresh.

## Previously completed — Lucky Card Reveal physical depth and realism (Spec 327; 2026-12-20)

**Owner request:** make `/reveal` feel more three-dimensional and realistic using only the existing Canvas 2D and CSS/Motion architecture: convincing card thickness and flip perspective, directional lighting/shadows/reflections, natural physical reactions to electrical impacts, environmental lighting linking effects to the card, realistic discharges and molten-metal interaction, and clearer foreground/card/background layering — without changing card fronts/backs artwork, adding a renderer, or confusing realism with more glow/particles/intensity.

**Implemented in `app/lucky-card-reveal.js`:** 8 px card body built from 7 rounded-2xl slices (`z -3.4 .. +3.4 px`, tier-foil outer rims, lit paper core) sandwiched between back `translateZ(4px)` and front `rotateY(180deg) translateZ(4px)` faces inside the preserve-3d flip wrapper with `perspective: 1100px`. `getBeamLightDirection(tier)` maps Standard left-middle, Premium right-top, Flagship left-bottom; `getBeamKnockDirection(hitIndex)` gives each non-final impact a directional knock, grip pull and relax; the final kick also follows the beam corner. Overlay entries ride the existing single `animate(sequence)` without a new clock: `back-shade`/`front-shade` sweep across the flip, `back-plasma`/`front-plasma` light the card from the beam side, `front-molten` adds a warm tier pool after flip, `cardShadowRef` lifts/shrinks/fades with the throw, and `data-card-reflection` adds a tier-metal floor reflection when revealed. Canvas: `strokeElectricalPoints` is now tapered variable-width ribbon fills (5 passes, tapered branches); `drawCardStrikeLighting` adds a beam-facing rounded rim gradient on the foreground canvas plus beam-side halo and floor pool on the background canvas; post-flip rear arcs/sparks sit on a deeper plane with reduced alpha/no hot core, near arcs gain hot cores and origin glints, rear pass adds a tier floor reflection pool, front pass adds bounded card under-spill/lower rim, six seeded `metalArcTemplates` draw blue-white bridging arcs with contact glints and local tier re-ignition, and rim flows/pools gain plasma specular glints. Card art, `CardFinish`, tier ring, frame border, wording, audio, selection, storage, sharing, navigation, dependencies and global CSS are unchanged.

**Verification (local, 2026-12-20, Node v26.15.1 / pnpm 10.30.3):** Prettier check PASS on the 3 changed supported files; focused Vitest 9 files / 162 tests PASS; `tsc --noEmit` PASS; `git diff --check` PASS; clean production build `.next` 421,670,946 B + `public` 38,768,173 B = 460,439,119 B (439.11 MiB < 495 MiB); production Playwright `lucky-card-reveal-vfx.spec.ts` 36/36 PASS (desktop 12/12 in 1.7 m; mobile-390 + mobile-412 24/24 in 1.7 m, `CI=1`), including all existing pixel thresholds and the new depth test. Capture review of Premium/Flagship desktop and Standard mobile-390 frames confirmed the thick edge at mid-flip; slices were pulled 0.6 px clear of the face planes after review. Evidence: `specs/327-lucky-card-reveal-depth-realism/evidence/measurements.md`; Spec Kit feature `specs/327-lucky-card-reveal-depth-realism/`.

**PR #2219 reviewer follow-up (2026-12-20):** verified all external findings as valid and fixed them in `app/lucky-card-reveal.js`: `frontAngle` now uses the shared screen-space beam angle (the revealed front is not mirrored); `readProjectedCardWidth` supplies the foreground strike rim width from `cardFlipRef`'s computed `m11` clamped to `CARD_THICKNESS_PX`, keeping the background halo/floor pool on the card box; Flagship's final kick now moves upward (`finalKickY` sign flips when `knockY < 0`); `back-plasma` ends at 0 instead of 0.2; initial prep resets `x/rotateY/rotateX`, all lighting overlay opacities and contact-shadow transform/opacity for repeated or interrupted draws; removed the unused `let currentTime = 0;` local. Extended the presentation guard block and the Playwright depth test (final `back-plasma` opacity; both plasma faces 225deg for Premium). Re-verification (local): Prettier PASS; focused Vitest 9 files / 162 tests PASS; `tsc --noEmit` PASS; clean production build `459,923,761 B = 438.62 MiB` (< 495 MiB); production Playwright reveal spec 36/36 PASS (desktop 12/12 1.7 m; mobile-390 + mobile-412 24/24 1.8 m); temporary production probe confirmed Standard 90deg / Flagship 45deg on both plasma faces, flip `m11` reaching 0.0047/0.0719 and final overlay opacities 0; mid-flip and revealed captures reviewed and temporary files removed. PR #2219 remains open, regular, non-draft and unmerged; refreshed current-head report follows the follow-up push.

## Latest follow-up — Spec 325 PR #2217 six-shard Visual QA fix (2026-12-20)

- All-green run `50613043906` evidence: shard 2/4 tests 1,109 s; Resonance Card per-project desktop 869.8 s, mobile-390 388.9 s (1 retry after 60 s preview timeout on native share reopen), mobile-412 212.3 s.
- Six regular shards (`Visual QA (shard n/6)`) with two workers each; version 2 per-project green weights; planner minimizes simulated two-worker makespan; compact timing artifacts upload always, bulky reports failure-only; summarizer excludes failed attempts and names retried tests.
- Resonance Card spec split into helper + renders/sharing/recovery specs (12 tests preserved); share-preview helper recovers once from explicit `timeout` error via Retry without weakening assertions; impact map updated.
- PR #2217 stays open, regular, non-draft, unmerged; fresh current-head report + governance digest must be reported after the follow-up push.

## Current task — Lucky Card Reveal electrical-plasma strike and molten-metal runoff (Spec 323)

**Owner request:** refine `/reveal` post-flip effects so electrical energy/impact stays blue-white plasma and a separate tier-colored molten metal flows down the card edges into connected pools and one or two attached bulb drips before cooling/fading; preserve selection, weighting, anti-repeat, daily/collection state, card data/artwork, wording/quotes, sharing, navigation, flip timing and all audio files/cues/scheduling; make every completion/fallback path reveal and finish exactly once; add real-flow desktop/mobile Playwright coverage across all tiers and fallback paths plus impact-map/shard coverage; implement after Spec Kit investigation/planning and open one regular PR.

**Confirmed findings:** `rimFlows`/`pools`/`drips` were seeded but unused; non-final hits alternated pink and the final beam used tier color; reduced motion left generating/canvases/active hold; missing 2D context returned without fallback; context loss cancelled RAF without fallback; draw exceptions had no recovery; fallback timers were only created after the loop; Strict Mode left `isMountedRef.current` false and disposed the motion sequence; no reveal impact-map rule or real playthrough VFX spec existed.

**Implemented:** in `app/lucky-card-reveal.js`, all electrical visuals use the blue-white `ELECTRIC` palette with jagged flickering pre-flip bolts/branches/wrap currents/contact flare/sparks/secondary ring bursts and 20 post-flip arc templates (Standard 15, Premium 18, Flagship 20; condensed fallback 11) on both existing canvases (bg `z-index -10` screen blend for rear arcs/glow/spill; fg `z-index 30` for near arcs and metal). Metal uses `TIER_METAL` palettes (Standard bronze, Premium silver/pewter, Flagship gold), volume 0.96/1.08/1.24 and consumes `rimFlows` (gravity-weighted tapered side ribbons + top/bottom edge flows with sheen/shadows/bead), `drawPoolBand(material.pools)` (single connected full-width bottom liquid band built from 5 lobe profiles with clipped lobe light, undercuts, sheen highlights and hot seam) and `drips` (1 Standard / 2 Premium+Flagship heavy neck-and-bulb attached drips) across the linear 4.2 s post-flip window with cooling 2.05–3.65 s and fade 3.5–4.18 s; detail scales from `getGraphicsProfile().particleScale`. Lifecycle now uses idempotent transaction-guarded `executeRevealState(transactionId)`/`finishReveal(transactionId)`, click-time reveal/completion deadlines, `handleRevealFailure` fail-open handling (flip-end deadline before reveal, immediate finish after), `reconcileRevealDeadlines` on visibility return, context-loss watchers on both canvases, synchronous reduced-motion reveal+finish, `isMountedRef.current = true` on setup and microtask-deferred motion-sequence disposal for Strict Mode, with `stopAll` clearing RAF/timers/audio. Audio mappings/scheduling/timing, selection, storage keys/shape, artwork, wording, sharing and navigation are unchanged.

**QA/verification (local, 2026-12-19, Node v24.22.1 / pnpm 10.30.3):** added `tests/visual/lucky-card-reveal-vfx.spec.ts` (8 tests × desktop 1440×900, mobile-390 390×844, mobile-412 412×915 = 24) covering real deterministic tier draws, two-canvas layering, two-moment post-flip electric-blue/tier-metal pixel assertions, reveal stage/storage-once/completion/canvas removal, revealed-state axe AA, reduced motion, unavailable Canvas 2D, canvas rendering exception, context loss before/after reveal; added reveal impact-map rule selecting the new spec plus `lucky-reveal-selection.spec.ts`/`crystal-ball-daily-limit.spec.ts`; shard weight 132,547 ms keeps shard balance 1.0012; smart-scheduling test count 26→27 plus rule; structural guards updated for Prettier-formatted source and blue-white/molten/lifecycle contracts. Final results: focused Vitest 6 files/85 tests PASS; full Vitest 169 files/2,219 tests PASS (94.34 s; presentation file re-run 9/9 after final Prettier); `tsc --noEmit` PASS; Prettier write/check PASS on 9 changed supported files; clean production build 458,828,861 B (437.57 MiB < 495 MiB); final production Playwright new spec 24/24 PASS (2.3 m, no retries); adjacent reveal specs 13/13 PASS; dev Strict Mode smoke PASS (revealed 5,499 ms, canvases removed 9,458 ms, one daily/one collection write, phase presented, no page errors); `freebuff-verify.sh --pre-submit` PASS. Frame review of all six viewport/tier combinations showed blue-white arcs over the card with rear glow, continuous bronze/silver/gold side-to-bottom liquid bands, one/two attached bulb drips, cooling and clean fade; temporary captures in local `artifacts/` were removed before commit. Evidence: `specs/323-lucky-card-reveal-vfx/evidence/measurements.md`; Spec Kit feature `specs/323-lucky-card-reveal-vfx/`. Limitations: headless software Canvas 2D only (no physical handsets/GPU/gamma/audio); that initial PR #2212 verification used Node v24.22.1 (later re-verified under Node v26.15.1). PR #2212 was squash-merged on `main` as `6a87b92` on 2026-12-19.

**PR #2212 review follow-up (2026-12-19):** verified the external review findings against head `60638b724ead049fd255df17e9742e54a1d43981` and fixed the valid in-scope issues: restored test-patched browser globals/listeners and removed unused `__revealConsoleErrors`; routed foreground-only 2D-context failure through `handleRevealFailure`; kept click-time deadlines as bounded fallback and re-anchored normal reveal/completion timers to the actual animation start after audio preparation, completing late continuations instead of restarting; refreshed post-flip card metrics each frame for both fixed canvases after countdown insertion and scroll; pinned these contracts in the presentation guard. Pullfrog's reduced-motion note was verified benign (guard intentionally preserves reduced-motion audio scheduling). Re-verified: focused Vitest 4 files/65 tests PASS; `tsc --noEmit` PASS; Prettier PASS; clean production build 458,879,216 B (437.62 MiB < 495 MiB); production Playwright new spec 24/24 PASS (2.3 m; Standard held preload 2 s; fallback foreground-only); JSON duration 139,499 ms, shard weight updated (balance 1.0003); temporary geometry/late-audio probes PASS; pre-submit gate PASS. PR #2212 was squash-merged on `main` as `6a87b92` on 2026-12-19 after all six report categories passed at head `79a3135`.

**Post-merge permanent regression coverage (2026-12-19):** merged `origin/main` (`6a87b92`) into the follow-up branch and kept all runtime source, audio, graphics, storage, timings and visual baselines unchanged. Added three permanent tests to `tests/visual/lucky-card-reveal-vfx.spec.ts` (now 11 tests × desktop 1440×900, mobile-390 390×844, mobile-412 412×915 = 33): Standard audio held past the click-time reveal fallback finishes once on release without restarting or double-writing; foreground Standard molten metal follows the card after the countdown replaces the pre-reveal controls and after a 120 px real page scroll (bounds/centroid track the current card box and viewport shift); hidden-tab virtual-time simulation keeps the card unrevealed while hidden, then reconciles the reveal deadline once when visible with both canvases and the charge element retained, and reconciles the completion deadline once with canvas/charge removal, phase `presented`, one storage/collection write and no page errors. Helper samples foreground `z-index: 30` metal pixels normalized to viewport CSS px; visibility/`performance.now` overrides restore through the shared cleanup registry. Verification (local, 2026-12-19, Node v24.22.1 / pnpm 10.30.3): new tests 9/9 PASS across all three projects (54.1 s); clean production build `.next` 420,115,906 B + `public` 38,768,173 B = 458,884,079 B (437.63 MiB < 495 MiB); full production reveal spec 33/33 PASS (3.0 m, no retries; JSON stats.duration 178,539.771 ms, 33 expected / 0 unexpected / 0 flaky; separate one-worker confirmation 33/33 PASS); shard weight updated from 139,499 to 178,540 ms, planner estimates 2,814,500 / 2,814,940 ms (ratio 1.0002 < 1.1), 27-spec count unchanged; focused Vitest 2 files / 50 tests PASS (presentation 9, smart scheduling 41); `tsc --noEmit` PASS; Prettier PASS on changed supported files; `freebuff-verify.sh --pre-submit` PASS (exit 0; pre-existing unrelated `__tests__/hero.test.js` advisory). Follow-up PR #2213 opened (open and unmerged). **PR #2213 CI timeout repair (2026-12-19):** Visual QA run `50518726796` selected all 27 specs (`SELECTION_MODE: all`) because changed `tests/visual/shard-plan.json` matched no impact-map rule; both shards estimated about 41 minutes and hit the 25m timeout. Added an explicit `tests/visual/shard-plan.json` rule with `specs: []` in `tests/visual/impact-map.json`, a smart-scheduling regression test (now 42 tests), and animation-frame cancellation in the scroll wait (advisory resolved; local performance check 0 findings); shard weight 178,540 and existing tests unchanged; selection is 4/27 specs with shard estimates 317,000 / 275,540 ms; Prettier, TypeScript and clean build 458,884,190 B (437.63 MiB < 495 MiB) PASS; one-worker production reveal spec 33/33 PASS (4.5 m; two-worker run 30/33 with 3 unchanged pixel tests passing 6/6 serially). PR #2213 remains open and unmerged.

**Node 26 runtime correction and PR #2213 re-verification (2026-12-19):** the Freebuff tool shell is non-interactive `/bin/bash -c` with no `BASH_ENV` or profile files; PATH already places `$HOME/.local/bin` ahead of `/usr/local/bin`. The earlier workspace setup ran `source scripts/bootstrap-pnpm.sh` directly without `source scripts/bootstrap-node.sh`, so pnpm was installed under `/usr/local/bin/node` v24.22.1, Node 26 was absent, and later shells stayed on v24. The existing bootstrap was run (verified Node v26.15.1 installed in `$HOME/.local/node-v26`) and its validated `node`, `npm` and `npx` are now exposed through symlinks in existing `$HOME/.local/bin`; no switching hook or repository environment file was added. Fresh tool, login and interactive shells resolve Node v26.15.1, and the full documented startup chain passed and kept Node 26 (Chromium persist only writes Chromium library variables). Re-verified under Node v26.15.1: Prettier check PASS; focused Vitest 2 files / 51 tests PASS; full Vitest 169 files / 2,220 tests PASS (91.79 s); `tsc --noEmit` PASS; clean production build `.next` 420,106,866 B + `public` 38,768,173 B = 458,875,039 B (437.62 MiB < 495 MiB); one-worker production Playwright reveal spec 33/33 PASS (4.4 m; JSON duration 263,743.593 ms; 33 expected / 0 unexpected / 0 flaky); `freebuff-verify.sh --pre-submit` PASS (exit 0; only pre-existing unrelated `__tests__/hero.test.js` advisory). No test code, shard weight, runtime source or visual baseline changed. PR #2213 remains open and unmerged.

## Previously completed — Lucky Meter percentage identity and Meteor Shower burn refinement (Spec 322)

**Owner request:** refine the remaining Lucky Meter audio so the changing percentage display has a distinctive, natural recorded identity without running water, the unwanted artificial Meteor Shower ping is eliminated while preserving the whoosh, and all three celebration tiers are independently audited. Preserve visuals, timing, percentage values, working cues and the existing Howler/Web Audio system; use genuine licensed recordings; deliver owner-auditionable previews with measurements, updated tests/docs/Spec 320 evidence, build <495 MiB and one scoped follow-up PR for merged PR #2209.

**Audit and implementation:** The unavailable AZ Screen Recorder video was not requested or used. `percentageMotion` now uses Mixkit **1053 “Ticking counter”** (`https://assets.mixkit.co/active_storage/sfx/1053/1053.wav`, Mixkit Sound Effects Free License) rendered offline to the versioned `public/sounds/lucky-meter-percentage-counter.wav` (829,124 B, 9.400 s mono 44.1 kHz 16-bit, source offset 0.02 s, rate 0.62, 120 Hz HP, 5 kHz LP, 250 ms in, 280 ms asset fade from 9.12 s, peak 0.86; old immutable-cache path `lucky-meter-percentage-motion.wav` removed); `percentage-motion` keeps its 1,900–11,300 ms window/260 ms in/9040 ms fade-out/300 ms cue fade/60 ms slack at calibrated volume **0.22** (was 0.18). The artificial Meteor ping was isolated to legacy `mixkit-meteor.mp3` (`meteorBurn`) narrowband ringing (~1,222 Hz and ~877 Hz; ~721×/~160× local prominence) while whoosh and Mixkit 3023 sizzle had no sustained ringing; `meteorBurn` now maps to new `public/sounds/lucky-meter-meteor-burn.wav` derived from Mixkit **1326 “Fast ignition fire”** (60,020 B, 0.680 s mono 44.1 kHz 16-bit, 60 Hz HP, 4 ms in, 220 ms out from 0.46 s, peak 0.72), with Meteor rates/volumes unchanged and legacy MP3 retained on disk unreferenced. `impactMeteor`, `meteorSizzle`, `wheelTurn`, `wheelStop`, `colourPour`, `vesselFull`, writing/arrival cues and all Lightning/Fireworks assets/layers are unchanged. Independent complete-tier audits found no Lightning or Fireworks defect: Lightning sequence peak 0.8631 / RMS all 0.1671 / 0 clipped / active end 11.80 s / tail 0, finale strike 0.8252 vs opening 0.6705; Fireworks full tier peak 0.9245 / RMS all 0.0808 / 0 clipped / active end 11.95 s / tail 0, finale peak 2.66× red and 2.59× silver, RMS 2.3 s 2.05× red and 7.12× silver, crackle fade/stop 11.30–12.00 s aligned to final spark. Sound set remains 20 keys / 20 files, 10 core keys, 24 playable cues, 8 reveal cleanup keys and 6-entry reveal schedule; `experiences.js` widest-scope gzip estimate is **3,927,277 B**.

**Evidence:** 19 new production-map preview WAVs plus the linked unchanged Spec 320 pour preview (48 kHz stereo 16-bit; 21,186,120 B new + 460,844 B reused = 21,646,964 B across 20 audition files; no duplicate pour blob) and `specs/322-lucky-meter-audio-refinement/evidence/measurements.md` (35 rendered production jobs, zero clipped anywhere, relative levels/overlaps/durations/tails/preview table, audit findings and limitations). Key final measurements: `percentageMotionOnly` peak 0.1893 / RMS all 0.0056 / onset 1.95 s / active end 11.25 s / longest below-0.003 gap 0.25 s / tail 0; reading full peak 0.4159 / RMS all 0.0442 / active end 19.90 s / tail 0; pour unchanged 0.3908 peak / active end 2.00 s / tail 0; Meteor pass peak 0.4215 / finale 0.7955; complete 12.10 s production-rule Meteor tier (12 ordinary entries/impacts + finale at 10.1 s) peak 0.8994 / RMS all 0.0775 / active end 11.40 s / tail 0; legacy burn decoded ring levels documented before/after; Spec 320 evidence has a supersession note preserving its history.

**Verification (local, 2026-12-19, Node v24.22.1 / pnpm 10.30.3):** Prettier write/check PASS on 20 changed supported files (4 other changed Markdown files were already Prettier-unclean at base and kept targeted); focused Vitest **9 files / 119 tests PASS** (3.61 s); `tsc --noEmit` PASS; full Vitest **169 files / 2,216 tests PASS** (60.51 s); production Playwright `lucky-meter-audio-mix.spec.ts --project=desktop` **4/4 PASS** (7.2 s, including new full-tier Meteor assertion); clean production build `.next` 418,931,331 B + `public` 38,768,173 B = **457,699,504 B (436.50 MiB < 495 MiB, 58.50 MiB headroom)**; `SPEC_KIT_BASE_REF=814c7fc6d3f5ebc46325011f3dfae8940c4cd567 ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python QA-checker tests OK; pre-existing unrelated `hero.test.js` advisory). PR #2211 review repairs verified: versioned counter filename, old immutable-cache URL absent, duplicate pour preview removed with linked Spec 320 preview, and full 12 s representative Meteor tier preview/test added. Limitations: no physical speakers/headphones/microphones or handsets; offline/signal measurements do not prove subjective sound quality, so owner audition of the 20 audition files is required; local Node v24 vs declared 26.x. Spec Kit feature: `specs/322-lucky-meter-audio-refinement/`.

## Previously completed — Community Stories consistent time filter, compact activity and concise form (Spec 321)

**Owner request:** make All-Time and Last 24 Hours consistent across the province feed, map marker counts and Recent Canadian Activity; never show older stories in 24-hour views (including after summary refreshes or cached responses) or leave them visible on empty results; keep three recent stories per province/territory and 39 nationwide plus three-story feed pagination; make Recent Canadian Activity compact with first name, short preview, relative date and a clear full-story action using `openStory`; shorten only the form introduction while retaining the inclusive message; change the visible `Name` label to `First name`; preserve every story, starter provenance, creator note ID 5, schema, submission contract, Turnstile, map artwork/wording, CSS, baselines and build limit.

**Root causes found:** `loadStorySummary` cached a rolling `lucky-stories-summary:window=24h` snapshot (60 s fresh + 300 s stale-while-revalidate), so stories that aged out could remain in the cached summary while fresh SQL feed returned none; the KV guard checked `cfCtx.waitUntil` although OpenNext exposes `{ env, ctx, cf }`, so KV cache-aside never ran; the client `changeTimeframe` cleared only feed state, not summary counts/recent stories, and did not validate incoming/rendered stories against the window, so stale or late responses could restore older activity/counts.

**Implemented:** `app/lucky-stories.js` now caches only the All-Time summary under `lucky-stories-summary` (legacy `window=24h` key still invalidated on writes), resolves `waitUntil` from `ctx` or top-level, and defensively filters windowed `recentStories` and feed `stories` against the 24-hour cutoff while keeping SQL window predicates and all-time total semantics unchanged. `app/lucky-map-of-canada/lucky-map-of-canada.js` resets window-scoped summary state synchronously on filter change, guards refresh callbacks with a synchronously updated active-window ref, scopes incoming summaries/feed and re-filters rendered activity/feed with a fresh timestamp, adds timeframe-aware 24-hour empty messages for the province panel and Recent Canadian Activity, renders compact native `button.map-activity-card` entries (first name, 80-character preview helper, relative date, `Read full story →`, minimum 44 px touch target, existing `openStory`, three-per-region slice preserved), and shortens only the form intro to `Luck includes kindness, coincidences, meaningful connections, second chances, fresh starts, life-changing moments and small everyday experiences. Share a lucky moment that matters to you. Your story does not need to involve winning money or receiving a prize.` with visible label `First name`, keeping `name="name"`, `required`, `maxLength="40"` and all other form/Turnstile/province/story contracts unchanged.

**Tests:** extended `__tests__/lucky-stories-pagination.test.js` (24-hour SQL for counts/activity/feed, cutoff filtering, KV bypass for 24-hour and legacy keys, All-Time KV cache with OpenNext/top-level contexts, stored-field preservation), `lucky-stories-refresh.test.js` (summary window stays 24h), `lucky-map-refresh.test.jsx` (superseded response ignored), `homepage-content-refresh.test.js` (shorter copy, First name label, compact activity guards, map intro preserved) and both Community Map Playwright specs (timeframe agreement across markers/feed/counts/activity, empty 24-hour state, stale cached 24-hour summary + immediately released delayed All-Time response, 39-entry/3-per-region activity with compact accessible entries and keyboard opening, 24-hour pagination keeps `hours=24`, shorter form intro + First name label + unchanged contract, starter/creator/visitor share payloads).

**Verification (local, 2026-12-19, Node v24.22.1 / pnpm 10.30.3):** focused Vitest 6 files / 101 tests PASS; `tsc --noEmit` PASS; clean production build PASS, `.next` + `public` = 446.09 MiB via `du -sk` (457,403,904 B = 436.21 MiB via `du -sb`; < 495 MiB); production Playwright Community Map specs 42/42 PASS across desktop/mobile-390/mobile-412 (`CI=1 --workers=1 --retries=0`, 1.5m) and mapped `button-experience.spec.ts` 24 passed / 6 project skips (1.3m); `SPEC_KIT_BASE_REF=8531be26c94721f76e091175de9baa96b767c080 ./freebuff-verify.sh --pre-submit` PASS (exit 0; one pre-existing unrelated `__tests__/hero.test.js` advisory). Prettier check: all 8 changed supported files already fail Prettier at base; whole-file rewrite would add about 2,700 unrelated lines, so no whole-file formatting was applied. No story/database/schema/API contract/CSS/baseline changes. Limitations: synthetic Playwright fixtures (no live DB/Turnstile/submission), local Node v24 vs 26.x; working tree changes not yet committed/PR'd.

**PR #2210 review-follow-up (2026-12-19):** Verified and fixed all valid Pullfrog, HeyDeer and test-quality findings. Server `getLuckyStoryMap` now always reads the live SQL feed page instead of gating on a cached summary `provinceTotal`, returns `pageStoryCount` from the raw page rows plus `generatedAt`, and derives `hasMore` from the raw page size. Client `lucky-map-of-canada.js` uses a stable `displayStories` `useMemo` (with a minute bucket so window expiry is still enforced) and returns unchanged reaction state to remove the render loop; aligns window checks to the payload's `generatedAt` server clock; advances `feedLoaded` by `pageStoryCount`; shows explicit loading/error states instead of confirmed emptiness while a timeframe/feed is pending or failed; and resolves late shared-story lookups against the active timeframe without restoring All-Time counts or pinning out-of-window stories. Added unit/Playwright regressions and mock cleanup. Re-verified: focused Vitest 7 files / 104 tests PASS; `tsc --noEmit` PASS; clean production build PASS (456,984 KiB via `du -sk`, 457,597,440 B via `du -sb`, under 495 MiB); production Community Map Playwright specs 56 passed in the full three-project run plus the corrected desktop auto-load-race test rerun PASS; pre-submit gate PASS. PR description formatting and refreshed checks are next; PR remains open and unmerged.

**PR #2210 second review-follow-up (2026-12-19):** Addressed the new valid HeyDeer and Pullfrog notes: server pagination uses a bounded two-row lookahead so full final pages report `hasMore: false` while `pageStoryCount` keeps the next cursor correct; `getLuckyStoryMap` reconciles a stale cached All-Time summary from the database and invalidates the cache when live page rows prove the cached province count is low; loading/error overlays use absolute centring inside the map artwork; and explicit `isConfigured: false` payloads stay in the error state. Added unit regressions (full final page, stale-summary count reconciliation) and Playwright bounding-box assertions for overlay clipping. Re-verified: focused Vitest 7 files / 105 tests PASS; `tsc --noEmit` PASS; clean production build PASS (457,012 KiB via `du -sk`, 457,620,526 B via `du -sb`, under 495 MiB); production Community Map Playwright specs 57/57 PASS across desktop/mobile-390/mobile-412 in one run; pre-submit gate PASS.

**Spec Kit feature:** `specs/321-community-stories-browsing/`

**Status:** implementation and local verification complete on `freebuff/c467ceb04716ed437dacc723`; PR #2210 open and unmerged; no existing stories or data modified.

## Previously completed — Lucky Meter natural recorded audio refinement (Spec 320)

**Superseded in part by Spec 322 (2026-12-19):** `percentageMotion` is now Mixkit 1053 “Ticking counter” at volume 0.22 (not Mixkit 3126 water at 0.18), `meteorBurn` is now Mixkit 1326 “Fast ignition fire” (`lucky-meter-meteor-burn.wav`; legacy `mixkit-meteor.mp3` unreferenced), and the widest-scope gzip estimate is 3,927,277 B. The Spec 320 details below remain the merged historical baseline.

**Owner request:** refine the complete Lucky Meter audio experience (arrival, reading sequence and all three celebration tiers: Meteor Shower, Lightning, Fireworks) with genuine licensed recordings; remove artificial/electronic chimes and beeps without removing legitimate cues; preserve visuals, timing, Welcome voice and existing audio architecture; produce production-map previews, evidence, tests, build <495 MiB and a regular PR.

**Implemented:** Lucky Meter sound set is now **20 keys / 20 files** (10 core, 10 celebration), **24 playable cues**, **8 reveal cleanup keys**, **6-entry `getRevealCueSchedule()`**. Removed `percentageTick` (five milestone cues + tick WAV), `number-depart`, `segment-open`/`segmentOpen` (`crystal-ball-leaf`) and `dock-arrive`/`dockChime`; removed the milestone schedule loop from `DailyResonance.tsx` while leaving all visual timers/guards and storyboard timings unchanged; legacy shared files remain on disk for other owners. Replaced with real Mixkit recordings under Mixkit Sound Effects Free License: `percentageMotion` = 3126 flowing water loop (20.00–29.40 s excerpt, 9.400 s, 70 Hz HP, fades, peak 0.86; cue volume 0.18); `messageWrite` = 2367 pen on paper (0.80 s, 160 Hz HP, volume 0.12); `sparkWrite` = 2369 scribble on paper (0.68 s, 160 Hz HP, volume 0.20); `vesselFull` = 1317 water droplet alone (0.42 s + 40 ms tail); `numberArrival` = 930 warm bell alone (2.2 s from 0.55 s); `meteorSizzle` = 3023 burning asteroid flyby (1.2 s); new `lightningStrike` = 2405 thunder strike (1.6 s) replacing the electrical arc source for `impactLightning`; `silverBurst` = 2989 firework bang in sky (0.85 s). Wheel rotation/stop, colour pour, arrival wind/rustle, meteor whoosh/thump/finale, red firework pop, launch whistle, willow crackle, finale boom and delayed Mixkit 1296 thunder rumble are retained. Percentage motion stays continuous through the full 1,900–11,300 ms window including after wheel stop at 6,300 ms. Workbench defaults/allowlists and visual helpers updated; `experiences.js` gzip-compressed widest-scope estimate is **4,249,008 B**. Source docs `public/sounds/lucky-meter-instrument-audio-sources.md`, `lucky-meter-cinematic-audio-sources.md` and `lucky-meter-arrival-audio-sources.md` document provider/title/ID/URL/licence/edits.

**Evidence:** 13 production-map preview WAVs (48 kHz stereo 16-bit) and `specs/320-lucky-meter-natural-audio/evidence/measurements.md` (peaks, RMS, clipping, timing, durations, tails, before/after comparison, adaptive/lifecycle coverage, explicit subjective-listening limitation). Key measures: full reading peak 0.4159 / RMS 0.0445 / 0 clipped / active end 19.9 s / tail 0; motion-only peak 0.1407 / RMS 0.0089, longest below-threshold gap 0.25 s (final fade only); Meteor finale 0.7956 peak / 0.0853 RMS / 1.65 s; Lightning opening 0.6705 / 0.1318 and finale 0.8252 / 0.1749 (sequence peak 0.8632 / RMS 0.1836 / 11.8 s / tail 0); Fireworks opening 0.4442 / 0.0680 / 5.6 s and finale with crackle 0.9245 / 0.1160, full tier peak 0.9245 / RMS 0.0680 / 11.95 s / tail 0.

**Verification (local, 2026-12-18, Node v24.22.1 / pnpm 10.30.3):** focused Vitest 9 files / 116 tests PASS; full Vitest 169 files / 2,201 tests PASS (78.51 s); `tsc --noEmit` PASS; Prettier checked (all changed files clean at `main` pass; three files already unformatted at `main` kept targeted to avoid unrelated churn); clean production build `.next` 418,157,530 B + `public` 38,703,841 B = 456,861,371 B (435.70 MiB < 495 MiB); Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop against production build 4/4 PASS (8.3 s); `SPEC_KIT_BASE_REF=ee89a1606f9348c33ed63029f62499835ead9f2e ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python tests; pre-existing unrelated `__tests__/hero.test.js` advisory).

**PR #2209 follow-up (2026-12-18):** Addressed the valid post-PR review findings: removed the stale `playEventCue` dependency from `markSparkComplete`; derived Workbench scene cues from `EVENT_CUE_LAYERS` and derived `WORKBENCH_HTML5_CUES` from every catalogue scene cue so `reactive-crystal` resolves `wheelTurn` on the HTML5 preview path; split message and Spark playback tests so the Spark phase plays `spark-write` and cleans it up when the tab hides; corrected the contradictory fireworks peak/RMS wording in `evidence/measurements.md` (measured finale-to-silver 2.59× peak, 7.12× RMS). Re-verified: focused Vitest 2 files / 49 tests PASS; `tsc --noEmit` PASS; Prettier check PASS on the changed source/test files; pre-submit gate PASS (445 Python tests; same pre-existing unrelated `__tests__/hero.test.js` advisory).

**Spec Kit feature:** `specs/320-lucky-meter-natural-audio/`

**Status:** PR #2209 open and unmerged on `freebuff/6d78ace00b6644be8b78ae04` targeting `main` `ee89a16`; post-review repairs verified locally and pushed for current-head checks. Limitations: headless Chromium only, no physical speakers/headphones/real handsets; measurements and previews require the owner's listening approval; the owner's supplied video is unavailable; Node v24.22.1 vs 26.x.

## Recently completed — Resonance Card worker rendering (Spec 318; merged as PR #2206 at `6b0c581`)

**Confirmed root cause:** Spec 316's still path rendered Three.js and read back WebGL→2D synchronously on the main thread. Local production seeded Share task 6.76 s with `drawImage` readback 6.00 s; production 8.2 s standard, 19–23 s under SwiftShader/CPU throttle. The 60 s timeout/AbortController could not run until the synchronous task ended, so Cancel/Close/Home were blocked.

**Implemented:** the production still render and readback now run in a same-origin Web Worker (`app/lib/lucky-meter/resonance-still-worker.js`) using an `OffscreenCanvas` and the existing `createLuckyMeterScene` still mode; the worker transfers the frame as an `ImageBitmap` and maps typed stage errors. `share-card.js` prepares flipped banner and artwork bitmaps without mutating the shared live resource, posts state, yields main-thread composition sections, draws the returned bitmap, closes bitmaps, terminates the worker on every settlement path and closes late bitmaps; if a spawned worker fails to start its script before any message, the main-thread compatibility still path runs. Still mode builds the PMREM environment once and skips hidden plaque/colour-bar construction while keeping empty named groups; live mode is unchanged. Worker-reachable modules use `globalThis.window`/local `hostWindow` instead of free `typeof window` (webpack folds free `typeof window` in browser/worker chunks). The main-thread fallback remains for browsers without OffscreenCanvas WebGL/Worker/createImageBitmap. Card layout, personalization, preview/File/sharing semantics, error codes, dialog lifecycle, live Lucky Meter reveal/audio/seasonal/navigation behavior and dependencies are unchanged.

**Measured result:** seeded Summer 15% production timeline — Share click event 5224.4 ms, dialog visible 5278.5 ms (+54.1 ms), longest post-click main-thread long task 62 ms (pre-fix 6.76 s), no timer gaps during worker rendering; worker scene 281.2 ms, artwork 0.1 ms, render 404.5 ms, readback 2764.3 ms, total 3450.7 ms; worker terminated 9036.7 ms; preview decoded 9192.0 ms (~3.97 s after click); main `drawImage` 0 ms, `toBlob` call 0 ms with encode callback 71.4 ms, preview decode 53.7 ms. Expensive-readback regression passes desktop/mobile-390/mobile-412; latest desktop probe open 47 ms, close 71 ms, cancel 80 ms, maxLongtask 97 ms, maxRenderGap 130.5 ms; the earlier mobile-412 failure was a test-only race (second-attempt wait matched first worker) fixed by waiting for the second worker before its `render` stage, then passed on all 3 projects.

**Verification (local, 2026-12-18, production build on Node v24.22.1 / pnpm 10.30.3):** focused Vitest 4 files / 133 tests PASS; full Vitest 169 files / 2,195 tests PASS (75.91 s); `pnpm exec tsc --noEmit` PASS; Prettier check PASS on 11 changed supported source/config files; fresh production build `.next` + `public` = 454,779,641 B (433.71 MiB, strictly below 495 MiB; `.next/cache` cleared before the clean build because repeated local rebuilds accumulate stale webpack packs); Playwright Resonance Card desktop 12/12 PASS (7.2 m); mobile-390 + mobile-412 13 passed / 1 test-race failure fixed and rerun on all three projects, 10 desktop-only skipped; final-build expensive-readback regression 3/3 PASS (34.5 s); fit audit 3/3 PASS (43.1 s); explicit SwiftShader mobile-390 fresh visitor + boundary 2/2 PASS (1.2 m); `SPEC_KIT_BASE_REF=6e669e20887d27d619f2f83a20565277545bb0da ./freebuff-verify.sh --pre-submit` PASS (exit 0; 445 Python checker tests; one pre-existing unrelated advisory in `__tests__/hero.test.js`). Evidence: `specs/318-resonance-card-worker-rendering/evidence/{card-real-spring.png,card-real-autumn.png,preview-phone-390.png,measurements.md}` (Spec 316 evidence untouched).

**Spec Kit feature:** `specs/318-resonance-card-worker-rendering/`

**Status:** Spec 318 merged as PR #2206 at `6b0c581`; historical details retained below. Limitations: headless Chromium/software WebGL only, no physical device/hardware GPU/OS share sheet; native share branches use Playwright context mocks; local Node v24.22.1 vs required 26.x. Under explicit `playwright.swiftshader.config.ts`, fresh visitor and boundary rendering pass, but the expensive-readback test's 500 ms main-thread threshold fails due to pre-existing live-scene frames (~4.1–4.5 s) under that software configuration, unrelated to Share; default-config responsiveness passes all three projects.

## Recently completed — Resonance Card reliability, preview and sharing (Spec 316; merged as PR #2197 at `6e669e2`)

_Historical details below describe the Spec 316 PR before merge; follow-up work is tracked in Spec 318 above._

**Confirmed root cause:** the 15,000 ms `GENERATION_TIMEOUT_MS` in `app/lib/lucky-meter/share-card.js` expired during software-WebGL scene rendering and PNG encoding, not clipboard access. At 4× CPU throttle with SwiftShader, the scene rendered/disposed at 12.383 s, `toBlob` started at 12.403 s, and the 15 s timeout fired at ~15.236 s before `toBlob` returned; the dialog showed the generic preview error and the old auto text fallback could not share an image. Unthrottled SwiftShader baseline was 10.3–14.7 s (scene 7.5–11.7 s, encode 2.5–2.9 s), standard flags ~5.3 s, fonts/assets 0.1–0.4 s.

**Implemented:** `RESONANCE_CARD_TIMEOUT_MS = 60000` (exported) replaces the 15 s limit; the dialog keeps preparing past 15 s with `Still preparing your Resonance Card…` and no percentage, retains Cancel, and cleans up on cancellation/timeout/failure/close. `ResonanceCardError` now carries code/stage metadata plus cause and `describeResonanceCardError` maps environment, fonts, assets, Canvas, WebGL, scene creation, context loss, still render, composition, PNG encode, timeout, File creation, preview URL and preview decode failures to actionable reasons; production still-frame render errors forward through `createLuckyMeterScene`'s optional `onError` and stay as the `render-failed` cause; the error state shows Retry and explicit Share as text, never auto-switches or closes, and exposes code/stage/detail in data attributes. `decodePreviewImage` waits for `Image.decode()` when available (load/error fallback only when decode is unavailable), decodes the single generated object URL and verifies 1200 × 1500 before ready; object URLs/scenes/hosts/leases/listeners are released and late/superseded results ignored. Ready actions are capability-based: `Share image` only when `navigator.share` exists and `navigator.canShare({ files: [file] })` returns explicit `true`, called synchronously from the button activation; `Save PNG` always available and primary when image sharing is unsupported or the capability check throws; `Share as text` separate. Image share failures keep the preview usable and report the outcome with no clipboard write or implied image share; `AbortError` keeps preview open without clipboard writes. The card plaque meta now draws only the palette label (no raw HEX); alt text also omits HEX; stored HEX still drives swatch, vessel/materials and palette matching internally, while shared text is unchanged. `DailyResonance.tsx` fallback/status dead code and `onFallback` removed; scoped `.resonance-share-error*` CSS added. No card rebuild, renderer, preloader, dependency, audio, celebration, percentage/number generation or seasonal logic changed.

**Verification (local, 2026-12-18, production build on Node v24.22.1 / pnpm 10.30.3):** focused Vitest 6 files / 167 tests PASS; full Vitest 169 files / 2,179 tests PASS (60.65 s); `pnpm exec tsc --noEmit` PASS; Prettier check PASS on changed supported JS/JSX/TS/JSON files (`app/globals.css` excluded: unformatted committed baseline, only scoped error rules added in matching style). Production Playwright: Resonance Card desktop 10/10 PASS (6.0 m); mobile-390 + mobile-412 12 passed / 8 desktop-only skipped (4.4 m); real desktop visitor journey alone 49.4 s; production-font fit audit 3/3 PASS (43.6 s; 30 Sparks, 48 colour names, 96 percentages, 3 tiers, 50 numbers, 4 seasons/dates, URL/notice). Build `.next` + `public` = 495,658,677 B (472.7 MiB, below 495 MiB). Scheduler test passed; earlier shard-plan card weights of 650,000 ms and 1,500,000 ms each overloaded one shard and hit the 25-minute job limit. The current plan uses per-spec durations from the full green CI run 50252240934 (head 78a4e3e), summed across projects and rounded to whole milliseconds, with a 1,600,000 ms scheduling weight for the card spec (1,151,200 ms measured plus an allowance for its long desktop group and mobile tail). Visual QA run 50291855182 passed shard 2 in 14.9m while the card shard was cancelled at 25m0s with the earlier 1,210,000 ms weight; the new plan keeps recorded-weight estimates balanced at 2,598,900 ms / 2,602,100 ms (12 specs / 13 specs) and per-task simulations at about 18.3 min / 21.9 min. Impact map already registered both specs. Evidence: `specs/316-resonance-card-reliability/evidence/{card-real-spring.png,card-real-autumn.png,preview-phone-390.png,measurements.md}` (Spec 314 evidence untouched). Protected paths (package files, Spec 314, audio, sound files, choreography/event-audio, fit spec, impact map) have no diff against `37cf775`; `tests/visual/shard-plan.json` is the only timing/scheduling file changed. Limitations: headless Chromium/software WebGL only, no physical phone/OS share sheet/hardware GPU; native file share supported/failure/cancel paths use Playwright context mocks; local Node v24.22.1 vs required 26.x.

**Spec Kit feature:** `specs/316-resonance-card-reliability/`

**Status:** Spec 316 implemented, verified locally, and pushed to PR #2197 (open, unmerged). Follow-up for PR #2197 (2026-12-18): named and removed the `webglcontextlost` listener in the cleanup test, and rebalanced `tests/visual/shard-plan.json` after earlier weights overloaded shard 2 (650,000 ms) and later shard 2 again (1,500,000 ms); the current plan uses measured per-spec CI durations from run 50252240934 with a 1,600,000 ms card scheduling weight, keeping recorded-weight estimates balanced at 2,598,900 ms / 2,602,100 ms after run 50291855182 passed shard 2 in 14.9m while the card shard hit the 25-minute limit; runtime card behavior is unchanged. Later on 2026-12-18, merged `main` `80858ea` resolving `.specify/feature.json` to Spec 316 and fixed the valid HeyDeer findings plus nitpick: `decodePreviewImage` now waits for `decode()` when available, still-mode frame errors forward via `createLuckyMeterScene`'s optional `onError` as the `render-failed` cause, `canShareImageFile` requires `navigator.share`, and evidence/task wording attributes browser versus Vitest coverage accurately. Re-verified: focused Vitest 7 files / 218 tests, full Vitest 169 files / 2,186 tests, `tsc --noEmit`, Prettier and pre-submit gate with `SPEC_KIT_BASE_REF=80858ea50316bf3fb7571c1639f7515346959a6a` PASS; full Resonance Card Playwright spec locally 22 passed / 8 skipped (8.5 m, no retries). Current-head CI, fresh owner approvals and Visual QA remain pending.

## Recently completed — Community Stories first-name starters and wider luck copy (Spec 315; merged as PR #2196)

**Implemented:** `toLuckyStory` in `app/lucky-stories.js` now computes the existing first-name value once and uses it for both `firstName` and `displayName` on every row, so all twenty fixed starter IDs (1-4 and 6-21) and visitor submissions show first names only without exposing invented full display names. Starter provenance remains `STARTER_STORY_IDS.has(storyId)` only; `isStarterStory`, `isCreatorNote`, creator note ID 5, narratives, share metadata, UI cards and map behaviour are unchanged apart from one paragraph in `app/lucky-map-of-canada/lucky-map-of-canada.js`, which now welcomes kindness, an unexpected helping hand, funny coincidences, meaningful connections, second chances, fresh starts, close calls, life-changing moments and small everyday experiences and says a story does not need to involve winning money or receiving a prize. Form fields, thirteen province/territory options, validation, 40/20-600 limits, hidden honeypot, Turnstile and submission logic are untouched. Existing Spec 286 artifacts and all visual baselines are unchanged.

**Verification (local, 2026-12-17, Node v24.22.1 / pnpm 10.30.3):** focused Vitest 6 files / 109 tests PASS; full Vitest 169 files / 2,135 tests PASS; `pnpm exec tsc --noEmit` PASS; Playwright `map-marker-interaction.spec.ts` and `lucky-stories-pagination.spec.ts` against the production build (desktop/mobile-390/mobile-412, `--workers=1 --retries=0`) 27 passed (1.3m); production build PASS with `.next` + `public` = 445,031,950 B (424.42 MiB including `.next/cache` 348,162,915 B, below 495 MiB); `SPEC_KIT_BASE_REF=abf92d08676fe741f3fb4f1f713be87452171b51 ./freebuff-verify.sh --pre-submit` PASS (exit 0; Spec Kit gate and 445 Python tests). Prettier: `.specify/feature.json` check PASS; the six changed existing JS/TS files fail Prettier at HEAD (whole-file formatting would add unrelated churn), so no whole-file `--write` was applied. Limitations: local Node is v24.22.1 while `package.json` asks for 26.x; form QA and Community Map Playwright tests use local fixtures with no live database or Turnstile challenge and do not submit a story; changes remain uncommitted in the working tree.

**Follow-up — Visual QA shard 1 timeout and review warning (2026-12-17):** PR #2196 is open and unmerged. The first Visual QA run selected all 26 specs because the fail-closed selector treated non-rendering docs/tests/spec/memory changes, changed visual specs, `app/lucky-stories.js` and the impact-map path as unmapped. The selector now ignores classifier-proven non-rendering paths only when a rendering path remains, self-selects changed visual specs, ignores the impact-map path when visual paths remain, and the workflow forces the cinematic job when selection inputs change so it matches the trusted audit. `app/lucky-stories.js` maps to both Community Map specs. On this PR's 18 changed paths the selector returns `mode=subset` with 6 specs (shard 1: 2 specs, ~276,000 ms; shard 2: 4 specs, ~253,200 ms), and the workflow forces the cinematic suite required. Focused Vitest `playwright-smart-scheduling.test.js` + `visual-qa-chromium-cache.test.js` 80/80 PASS; Playwright Community Map specs 27/27 PASS (2.8m); `tsc --noEmit` PASS. The changed-code warning at `lucky-stories-pagination.spec.ts:274` was a false positive in `review_pr_changes.py`: its bare-assignment regex matched `=` inside the quoted `name="cf-turnstile-response"` selector; the condition is now an explicit `count() > 0` comparison and produces no finding.

**Review repairs (2026-12-18):** Addressed the valid PR #2196 review findings. `__tests__/homepage-content-refresh.test.js` now checks each required phrase against `mapSource` instead of the constant itself. `tests/visual/lucky-stories-pagination.spec.ts` requires the no-site-key Turnstile warning and independently asserts `#lucky-story-submit` is disabled. `.github/scripts/select-visual-specs.mjs` honors explicit impact-map rules for non-rendering paths (such as `app/api/oracle/**`) when a rendering path remains, while unmatched non-rendering paths stay ignored and an all-non-rendering change set still fails closed to all specs; regression tests cover the mixed Oracle case and the API-only fallback. The scope-manifest finding was already resolved by the updated PR description and owner approval. Re-verified under Node v26.15.1 / pnpm 10.30.3: focused Vitest 2 files / 60 tests PASS; full Vitest 169 files / 2,139 tests PASS; `tsc --noEmit` PASS; Playwright `lucky-stories-pagination.spec.ts` 9/9 PASS (50.8s); selector CLI mixed Oracle case selects 11 specs and API-only case selects all 26; pre-submit gate PASS (445 Python tests).

**Spec Kit feature:** `specs/315-community-stories-luck-copy/`

**Status:** Spec 315 implementation committed as `5d5440b`; PR #2196 open and unmerged. Follow-up and review repairs verified locally and included in the PR branch; current-head report refresh and owner scope approval are next.

## Recently completed — Resonance Card sharing (Spec 314; merged as PR #2195 at `abf92d0`)

**Implemented:** the production Lucky Meter Share buttons now open an accessible on-demand `ResonanceCardShareDialog` that prepares the real 1200 × 1500 PNG card and offers native image sharing when `navigator.canShare({ files })` accepts it, Save PNG and Copy text, with the existing text flow as the generation-failure fallback. The instrument is rendered only by the production Three.js scene in opt-in `still` mode (`meter-scene.js`) on a transparent 1200 × 1500 surface with the shared card camera, high tier capped at 1× pixel ratio, production materials/environment/artwork reflection, scene plaque/bar/transient effects hidden, settled selected chamber drain and vessel fill applied immediately, one render, no live loop and full disposal; the live reveal path is unchanged when `still` is absent. Canvas 2D (`share-card.js`) draws only the cosmic backdrop, gold frame, masthead, medallion percentage/tier overlay, Little Spark, result plaques, footer, palette strip, URL and notice around that still. Pure `share-card-model.js` resolves `dateKey` season via `getSeasonForDateKey`, exact palettes, retired winter via `getPaletteForStoredColour`, stored colour/finish/Spark/percentage/number independence, deterministic edition/date and typed rejection; `share-card-layout.js` holds fixed regions and fit helpers with floors. Generation runs on demand only, reuses the live stage's prepared artwork bitmap via `prepareResource`/`leasePreparedResource` (cuts artwork wait from ~4.1 s to ~0.2–0.4 s on SwiftShader), runs fonts and assets in parallel, enforces the 15 s timeout/abort, and disposes scene/host/object URLs. `share.js` adds optional `imageFile` native payload, safe `canShareImageFile`, `copyShareText`, `saveShareFile`, and unchanged text payload/cancellation semantics. `DailyResonance.tsx` wires both Share buttons to the dialog and preserves the existing text status labels/timer as fallback. `app/globals.css` adds only scoped `.resonance-share-*` styles.

**Verification (local, 2026-12-17, production build on Node v24.22.1 / pnpm 10.30.3):** focused Vitest 6 files / 95 tests PASS; full Vitest 169 files / 2,129 tests PASS (86.2 s); `pnpm exec tsc --noEmit` PASS; Prettier write/check PASS on changed supported JS/JSX/TS/JSON files (`app/globals.css` excluded because the committed baseline is not Prettier-clean and whole-file formatting breaks existing CSS contract tests; the appended `.resonance-share-*` block was Prettier-formatted before appending to the restored baseline). Playwright card spec against production: desktop 5/5 PASS (4.5 min final build), mobile-390 4 passed / 1 skipped (2.2 min), mobile-412 4 passed / 1 skipped (2.2 min); real-font fit audit PASS on desktop (10.7 s final), mobile-390 (20.5 s) and mobile-412 (20.4 s) covering 30 Sparks, 48 colour names, 96 percentages 5–100, 3 tiers, 50 Lucky Numbers, 4 season editions/dates, URL and notice. Production build `.next` 458,706,334 + `public` 38,557,795 = 497,264,129 B (474.23 MiB, below 495 MiB) after `rm -rf .next/dev`. `SPEC_KIT_BASE_REF=86ada63e652d9a4fe30a3fb29c56928ee0b7d192 ./freebuff-verify.sh --pre-submit` PASS (exit 0; whitespace, Spec Kit gate, 445 Python QA-checker tests). Playwright impact map and shard plan register both new specs; 26 specs discovered and two-shard balance asserted. Evidence: six production cards (four real Start-to-Share visitor cards `card-real-winter.png` 73/16, `card-real-spring.png` 71/45, `card-real-summer.png` 15/26, `card-real-autumn.png` 19/12, plus retired-winter fixture `card-winter.png` and High 100/50 fixture `card-high-100.png`), `preview-phone-390.png` from the real Spring visitor and `evidence/measurements.md`; all six cards 1200 × 1500, measured banner top 153, lip diameter 420, wheel centre target (600, 410), visible vessel foot base y=770 (projection target 782), palette strips within 13.8 RGB distance. Limitations: software WebGL only (card generation ~8–13 s against the 15 s timeout), no physical phone/OS share sheet, no subjective review, and the visible vessel foot base is 4 px above the nominal 774–790 px pixel band from the Z = 0 projection target. Memory Bank health check performed: 4 files / ~0.18 MiB; no stale duplication added; artifact counts measured (design-concepts 18 files / 41.95 MiB approved reference, specs/314 13.3 MiB including six cards + phone preview + measurements).

**Owner correction (2026-12-17):** Confirmed the real production path passes the completed saved `result` from `DailyResonance` to `ResonanceCardShareDialog`, `createResonanceCard(result)` and `buildResonanceCardModel(result)`; no runtime code needed changing and reading generation, percentages, colours and Lucky Numbers were untouched. The fixed 5% impression came only from test/evidence presentation: the primary Playwright preview and evidence card were seeded `SUMMER_FIVE` fixtures and the spec/PR wording described the Summer 5% concept as the requested product. Added `generates each card from that fresh visitor’s completed reading` to `tests/visual/lucky-meter-resonance-card.spec.ts`: four fresh browser contexts with empty Local Storage, real Start click, production `createDailyResult`, stored-result/visible-value/preview-alt/PNG assertions, distinct hashes and four seasons (desktop; Spring on mobile-390 captures `preview-phone-390.png`; Summer on mobile-412). Real-flow runs passed on the production build: desktop 1 passed (1.4 min), mobile-390 + mobile-412 2 passed (31.7 s). Evidence refreshed: removed `card-summer-5.png`, `card-spring.png`, `card-autumn.png`, `card-medium-31.png`; added four `card-real-*.png` cards from the real Start-to-Share journey; kept `card-winter.png` retired-winter and `card-high-100.png` boundary fixtures; 5% / 5 remains only an internal test fixture. Updated spec, plan, tasks, checklist, measurements, shard weight (`lucky-meter-resonance-card.spec.ts` 680,000 ms), Memory Bank and PR description to state that every card comes from the visitor’s own completed reading with no default, re-roll or cross-visitor carryover.

**Spec Kit feature:** `specs/314-resonance-card-sharing/`

**Status:** merged on `main` as PR #2195 (commit `abf92d0`); local verification record retained above.

## Recently completed — Lucky Meter percentage-motion audio polish (Spec 313; merged as PR #2194)

**Implemented:** added `public/sounds/lucky-meter-percentage-motion.wav` (829,124 B, 9.400 s mono 44.1 kHz 16-bit PCM, peak 0.560, RMS 0.10079, zero clipped), rendered offline with deterministic seed `0x5eed2936` from the shipped Mixkit 2936 `lucky-meter-percentage-tick.wav` as a band-limited granular glass/crystal bed that follows production percentage movement energy. Added `percentageMotion` (source volume 0.8) to `app/lib/lucky-meter/audio.js`, `percentage-motion` at production 1,900 ms to `choreography.js` and `event-audio.js` (rate 1, volume 0.13, fade-in 260 ms, fade-out at +9,040 ms over 300 ms, 60 ms stop slack ends exactly at 11,300 ms), and start it alongside `wheel-start` in the existing `DailyResonance` reading timer. Added `readingEnvelopeTimersRef` so reading-layer envelope timers are cancelled by `stopReadingAudio`/hidden/rollover/unmount without cancelling event/arrival timers. Sound set is now 21 keys / 22 files (11 core keys / 12 files; constrained entry 13 keys; capable 21 keys; route opening 11 keys / 12 files), widest-scope gzip estimate 4,313,415 B. Five accents, `number-depart`, wheel, pour, vessel, arrival, visuals, storyboard and Meteor/Lightning/Fireworks audio remain unchanged; no global volume rise and no new dependency/scheduler/preloader. Tests updated for asset continuity/docs, 32 cues, 12-entry schedule, envelope alignment, playback order, unloaded/failed/throwing audio, hidden tab, rollover, replacement, unmount, delayed callbacks, reduced motion, all adaptive tiers, delivery/entry scopes, visual opening audio, and Playwright production-map motion/percentage-only/full-reading measurements. Evidence: two 48 kHz stereo 16-bit previews (`preview-percentage-motion.wav`, `preview-reading-sequence.wav`) and `evidence/measurements.md`; Spec 312 evidence preserved.

**Verification (local, 2026-12-17, Node v24.22.1 / pnpm 10.30.3):** focused Vitest 9 files / 114 tests PASS (4.66 s); full Vitest 164 files / 2,042 tests PASS (82.21 s); `pnpm exec tsc --noEmit` PASS; Prettier write/check PASS on changed supported files; Playwright `lucky-meter-audio-mix.spec.ts` desktop production 4/4 PASS (9.3 s; dev run 4/4 in 13.3 s): motion body 0.0117–0.0148 RMS, accents 0.0207–0.0254 RMS, longest below-0.003 RMS gap 0.25 s at the 11.05–11.30 s final fade, percentage peak 0.1982, full sequence peak 0.4124 with 0 clipped, arrival 0.09001 > wheel 0.07007 > pour 0.04434 RMS, landing+pour peak 0.2566, post-vessel/pre-arrival gaps 0 RMS; visual selector selects `lucky-meter-audio-mix.spec.ts` for `app/lib/lucky-meter/**` and the new `public/sounds` asset and all 24 specs fail-closed for the changed test path/complete set; production build `.next` 453,601,979 + `public` 38,557,795 = 492,159,774 B (469.36 MiB incl cache, below 495 MiB) after removing `.next/dev`; `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73` PASS (exit 0; whitespace check, Spec Kit task gate, 445 Python QA-checker tests). Limitations: no physical speakers/subjective listening or real-handset thermal/audio-device test; automated offline renders and previews only; owner video unavailable (written observations used). PR creation/handoff next.

**Spec Kit feature:** `specs/313-lucky-meter-percentage-motion-audio/`

**Status:** merged on `main` as PR #2194 (commit `86ada63`); local verification record retained above.

## Recently completed — Lucky Meter instrument audio identities (Spec 312; merged as PR #2193)

**Implemented:** six mono 44.1 kHz 16-bit WAV reading derivatives rendered offline from real Mixkit recordings (`wheelTurn` 4.400 s, `wheelStop` 0.340 s, `percentageTick` 0.360 s, `colourPour` 2.000 s, `vesselFull` 0.700 s, `numberArrival` 2.200 s) documented in `public/sounds/lucky-meter-instrument-audio-sources.md`; `GENERATION_BEATS` exported from `reveal.js`; `choreography.js` derives `PERCENTAGE_CUE_TIMES` (4720/6224/7728/9984/11300) and the 11-entry `getRevealCueSchedule()`; `event-audio.js` maps wheel, five percentage ticks, pour, vessel-full, departure and layered arrival layers and exports `REVEAL_CUE_SOUNDS` (31 playable cues); `audio.js` had 20 keys / 21 files (10 core keys / 11 files at that point), constrained entry = 12 keys, `buildup` and magic-sparkle `colourPour` removed from the Lucky Meter set while old files remain for other owners; `DailyResonance` wraps scheduled reading callbacks with `sequenceGenerationRef` + mounted guard, tracks live reading instances and fades/stops them (`stopReadingAudio`, 120 ms) on rollover/cancel/unmount; workbench HTML5 `colourPour` source updated; `experiences.js` gzip-compressed widest-scope bytes was 3,544,104. Evidence: eight 48 kHz stereo 16-bit preview WAVs and `evidence/measurements.md` preserved for Spec 313 comparison.

**Verification (local, 2026-12-16):** focused Vitest 9 files / 107 tests PASS; clean full Vitest 164 files / 2,035 tests PASS (86.99 s); `pnpm exec tsc --noEmit` PASS; Prettier write/check PASS on changed supported files; Playwright `lucky-meter-audio-mix.spec.ts` desktop production 4/4 PASS (7.3 s); Playwright arrival-entry press-preparation test PASS, direct-visit audio-window test timed out at the 60 s `waitForStart` software-WebGL gate before its audio assertions (`data-ready=false`); production build PASS 440,399,054 B; `./freebuff-verify.sh --pre-submit` PASS with `SPEC_KIT_BASE_REF=80267d0b561be62f8d34b9ee87602a82183fee44`. Limitations: no physical speakers/subjective listening or real-handset thermal test; automated offline renders and previews only.

**Spec Kit feature:** `specs/312-lucky-meter-instrument-audio-identities/`

**Status:** merged on `main` as PR #2193 (commit `450e897`); Spec 313 extends the sound set and reading mix above.

## Recently completed — Accessibility monitor error-document and HTTP-error scan rejection (Spec 311; merged as PR #2192)

**Implemented:** `.github/scripts/accessibility-monitor/scan.mjs` now captures the final main-document `page.goto()` response on every attempt (including after the existing single retry) and fails the scan with status and URL in the reason when HTTP status is 400 or higher. After the existing font-readiness wait and 250 ms settle delay, it detects an actual `#__next_error__` element in the rendered DOM and fails the scan even on HTTP 200. Both checks run in `navigate()` before interactive-state steps and `new AxeBuilder(...)`, returning the existing failed-scan shape (identity, reason, duration, `violations: []`). Regression tests in `__tests__/accessibility-monitor.test.js` exercise the real `scanPageInventory()` path with only Playwright and axe mocked at the module boundary: normal page runs axe with the existing tags/exclusion, valid redirects scan, HTTP 400/404/500/503 fail without steps or axe, HTTP 200 Next.js error document fails without steps or axe, retry success/failure/non-retryable behaviour is preserved, and real failed scans keep previous findings not re-verified.

**Verification (local, 2026-12-16):** focused Vitest `__tests__/accessibility-monitor.test.js` 42 tests PASS (11 new); full Vitest 163 files / 2,024 tests PASS; `pnpm exec tsc --noEmit` PASS; Prettier write/check PASS on the two changed supported files; production build PASS with `.next` 401,803,247 + `public` 36,831,969 = 438,635,216 bytes (418.32 MiB including `.next/cache`), below 495 MiB; `./freebuff-verify.sh --pre-submit` PASS with `SPEC_KIT_BASE_REF=6f978e6420af33a7b736f9dfc620b9757b85f569`. Live production validation `node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync --output /tmp/a11y-monitor-311` with issue-sync env unset exited 0: 10 pages, 26 scans all `scanned`, 0 failed, 0 skipped, 0 findings; desktop `/lucky-meter` `scanned` with 0 genuine axe violations (6920 ms), mobile-390 `/lucky-meter` `scanned` (6368 ms); complete report reviewed in `/tmp` only (not committed), `issueUrl` null. Issue #2191 stayed open and unchanged (`updated_at` 2026-12-16T20:09:37Z). Limitation: the healthy production site exercised the normal-page path; HTTP/Next.js error rejection is proven by deterministic regression tests, not by altering production.

**Spec Kit feature:** `specs/311-accessibility-monitor-error-scan-rejection/`

**Status:** merged on `main` as PR #2192 (commit `80267d0`); local verification record retained above.

## Recently completed — Lucky Meter fixed pointer, dimensional polish and tier-accurate audio (Spec 310; merged as PR #2190)

**Implemented:** the production Three.js Lucky Meter now builds the fixed gold maple-leaf pointer from `buildPointerLeafGeometry` on a curved supporting arm at 7:30 (leaf centre on the 225° ray at radius 1.30, outside the 1.06 rim) with the selected chamber aligned beneath it; the CSS fallback keeps the complete pointer and arm. Material, environment, glass/reflection shader, lighting and selected-rim tuning improves contrast without changing layout, palettes, thresholds, arrival leaves or the 12 s celebration, and the density ladder/2.2 MP/3× budget remains intact. The 16-key/17-file sound set now uses five trimmed WAV derivatives; Meteor Shower uses whoosh/sizzle/burn layers with no lightning or thunder reference; lightning uses immediate `electrical_arc.mp3` with per-strike distance-delayed, faded thunder (160 ms duplicate guard only); firework pops are trimmed, the finale layers the recorded boom with slowed burst, and the willow crackle fades/stops on the engine's last-spark schedule. Plan beats, queued cues, finale launch and finale spawn dispatch on the painted frame, with a visible finale rocket launched 520 ms before detonation.

**Verification (local, 2026-12-16):** `pnpm exec tsc --noEmit` PASS; full Vitest 163 files / 2,013 tests PASS; targeted Playwright audio-mix 3 tiers PASS on dev and production (5.9 s production), A17 render-quality 3 tests PASS (dev, 2.2 min), constrained phone + CSS fallback PASS on production (51.1 s); Prettier write/check PASS on changed supported files; production build PASS with `.next` + `public` = 438,641,377 bytes (418.32 MiB including `.next/cache`; 90.64 MiB without cache), below 495 MiB; `./freebuff-verify.sh --pre-submit` PASS with `SPEC_KIT_BASE_REF=8fd10721de73204c816e13e98d3656de1ec59fca`. Audio-only previews are in `specs/310-lucky-meter-pointer-render-audio-sync/evidence/`. Physical GPU/phone/speakers are unavailable, so subjective listening and hardware performance remain unverified; software-WebGL captures were reviewed in `/tmp` only.

**Spec Kit feature:** `specs/310-lucky-meter-pointer-render-audio-sync/`

**Status:** merged on `main` as PR #2190 (commit `6f978e6`); local verification record retained above.

## Recently completed — Shared Prettier formatting workflow (Spec 309; merged in PR #2189)

The shared Code formatting subsection is in `AGENTS.md`; both agents format only changed/added supported source/configuration paths with explicit write/check commands. Spec 310 applies that rule to changed source/configuration files and updates source-guard tests that matched pre-format line breaks or class order.

## Recently completed — Prettier and Tailwind CSS setup (Spec 308; merged as PR #2188)

The formatter setup is merged. Its durable dependency, configuration and integration-verification details remain in `techContext.md`; the implementation record is `specs/308-prettier-tailwind-plugin/`.

## Earlier task (merged as PR #2186) — Spec Kit updater managed-output scope repair (Spec 307)

**Confirmed failure:** GitHub Actions run 49717084107, job 153192427639 (`Spec Kit Task Artifacts`), rejected PR #2185 because `.specify/scripts/bash/common.sh` was outside the trusted `update/spec-kit` automation allowlist. The current installed `.specify/integrations/speckit.manifest.json` explicitly records `common.sh` as a managed integration file. The owner approval comment for PR #2185 was posted and GitHub also recorded an APPROVED review; neither approval was the cause of the failure.

**Repair implemented on this branch:** both `scripts/verify-speckit-task.sh` and `.github/scripts/qa_skip.py` now use the same explicit 17-path allowlist: the two updater state files, two integration manifests, the exact scripts and templates listed by the installed Spec Kit manifest, and `.specify/.gitignore`. No `.specify/` directory or extension glob is trusted. Arbitrary/direct unlisted files, nested outputs, mixed application/doc paths and untrusted PRs remain rejected. Regression coverage exercises every accepted path in both the shell and Python verifiers, the rejected lookalikes, and the report-level Governance result.

**Verification status:** executable repository tests have not been run locally. Local repository commands were not run; GitHub Actions is the authorized execution environment for the regression suites. PR #2185 remains dependent on this correction reaching `main`; its current-head gate and report must be checked again after the owner merges this repair.

## Recent project context — Lucky Meter preparation, grounded arrival and finale refinement (Spec 306)

**Implemented:** four linked refinements on `/lucky-meter`:

1. **Entry critical path.** `lucky-meter-audio` is the only resource with `entryCritical: false`
   (`app/lib/graphics/experiences.js`); `creativeResourcesFor` stably orders 7 entry-critical
   resources (route, sky, four engine/font chunks, artwork) before the 1 deferred audio resource,
   and the manifest is version 8. `entry-readiness.js` counts/rings only critical resources and
   allows `ready` once critical resources settle + route reveals even while deferred audio stays
   pending/failed/skipped and the hub snapshot state is still `preparing`; legacy snapshots with
   no deferred declaration keep the hub-ended rule. `LuckyMeterEntryTransition` exposes
   `data-entry-deferred-total/settled/pending/failed`. `playEventCue` skips Howler sounds whose
   state is known and not `'loaded'`.
2. **Leaves.** Removed the ground pool/horizon completely. 34 leaves rest flat (`0.5–0.66`
   foreshortening) with perspective size `0.78 + depth*0.32`, rotation `±1.1`, tight per-leaf
   contact shadows, stationary 2.8 s hold; breeze gives stratified 0–900 ms lift delays,
   centre-out drift, pre-lift slide `0.012–0.03`, rise `0.6–0.8` (mobile ×1.04), tumbling and
   flatten→1 blending. Storyboard timing and meter layout are unchanged.
3. **Finale and foreground rain.** New `app/lib/lucky-meter/firework-finale.js` owns gold/white
   finale palettes, four shells (gold chrysanthemum 1700, core 600, willow 850, far gold 380) and
   full-width delayed golden rain (`multiplier 1.9`, delay 0–750 ms, life 3700–4650 ms, gravity
   108–158, drag 0.9945–0.9976, size 2.4–6.8, brightness 0.55–1.1). Engine point budgets were
   retuned (high/balanced simulation zero dropped points; constrained ≤ 11k far points/no
   foreground). `spawnBurst`'s opening live-burst cap `> 9` is bypassed for `spec.finale` so
   still-burning opening pops can never suppress or starve the finale; oldest-first iteration
   protects the flagship shell under the constrained cap. Foreground canvas is `z-[50]` (inline
   `zIndex: 50`) above content `z-20`/dock `z-40` and below entry overlay `z-70`, fixed and
   pointer-transparent.
4. **Audio lifecycle.** `finale-boom` mix is `finaleBoom` 0.95 + `fireworkBurst` rate 0.72 volume
   0.34, willow volume 0.72: measured offline combined peak 0.9528 (no clipping; 2.3 s RMS
   0.1489, 6 s RMS 0.1398) vs opening red peak 0.3684. Engine tracks actual last visible finale
   spark (including delayed rain and embers), queues `firework-willow` then non-playable
   `firework-crackle-fade`/`firework-crackle-stop` markers from `getFinaleCrackleSchedule`
   (stop at `min(duration, max(willowCue, lastSparkEnd))`, fade 700 ms earlier). `DailyResonance`
   handles lifecycle markers before playable cues, fades/stops live willow instances, stops
   sustained audio on visibility hidden, completion, day rollover, Start and unmount.

**Review repairs (2026-12-15, PR #2183):** fixed the Application Verification failure and all
valid HeyDeer findings from the PR review:

1. Registered `tests/visual/lucky-meter-audio-mix.spec.ts` in `tests/visual/impact-map.json`
   under the Lucky Meter rule plus a dedicated `public/sounds/**` rule (not the shared UI rule,
   so checkout/focus changes do not select it), added its 10,000 ms entry to
   `tests/visual/shard-plan.json`, and updated `__tests__/playwright-smart-scheduling.test.js`
   discovery/selection expectations (24 specs, audio-mix selected for Lucky Meter and sound
   changes).
2. `tests/visual/lucky-meter-complete-entry.spec.ts` clears both trace intervals on
   `pagehide`; capable/tablet tests click at the earliest actionable Start without waiting for
   audio first, record live destination `data-audio-ready` at that boundary, assert it settles
   to `"true"` by the end of the reading, and keep the overlay trace for entry-critical
   resources and the pending-audio case.
3. `arrival-leaves.js` uses `scaleY = 1 - 0.1 * sin(flutter) * airborne` so airborne maple
   flutter stays near full height (0.9–1.1) rather than collapsing near ±0.1 and flipping.
4. `cosmic-event-engine.js` gives expanded point buffers and live-particle caps only to
   fireworks; meteor and lightning keep the original 44k/24k/11k bases, 0.6/0.65 limits and
   7.2k/4.6k/2.2k live caps. Its crackle fade/stop schedule refreshes from the remaining
   rendered lifetime of live finale particles and embers after each painted step, and dispatch
   happens only after that refresh so a late raw callback cannot emit a cue the capped 64 ms
   paint step would push back; once the sparks end, their end time is recorded once and the
   estimates freeze, while dispatched timestamps stay separate from pending estimates; stage
   end remains the hard stop.
5. `LuckyMeterEntryTransition.jsx` filters skipped labels with `isEntryCriticalResource` so
   deferred skipped audio never appears beside the critical-only skip count.
6. `lucky-meter-audio-mix.spec.ts` builds rendered layers from production `EVENT_CUE_LAYERS`,
   `LUCKY_METER_SOUND_SOURCES` and `WILLOW_CRACKLE_DELAY_MS`; only peak/RMS thresholds stay
   local.

**Verified:** initial submission focused Vitest 12 files / 179 tests, `tsc --noEmit`, clean
production build and full Playwright matrix passed with the limitations below. Second-round
verification (2026-12-15): full unit suite 163 files / 2,009 tests pass, `pnpm exec tsc --noEmit`
passes, focused Vitest 3 files / 55 tests pass, clean production build `.next` 383.44 MiB +
`public` 33.90 MiB = 417.34 MiB including `.next/cache` 327.38 MiB (89.96 MiB excluding cache),
below 495 MiB; Playwright complete-entry desktop (whole reading, pending audio, tablet) 3/3 and
audio-mix desktop 1/1 pass on the production build without any pre-click audio wait, with audio
readiness recorded at earliest Start and asserted settled after the reading;
`./freebuff-verify.sh --pre-submit` passes with
`SPEC_KIT_BASE_REF=c498602906d1ab4a2d1bad07747c591971d3e01d`. Initial submission captures
were inspected under `/tmp` (not Git): 1440×900 and 390×844 first rest/breeze, desktop and phone
finale peaks, phone late golden rain at 10,090 ms.

**Limitations:** software WebGL (SwiftShader) crosses the existing adaptive fps governor before
the finale on this host (`qualitySteps=2`, `nearDead=true`), so live finale captures show the
far-layer finale/rain behind UI and existing storyboard timing has not yet shown the Spark
dock; near-surface rain and z-50 ownership are verified by engine raw-buffer and DOM/stage tests.
Audio values are offline envelope measurements; no physical GPU, phone or speakers.

**Spec Kit feature:** `specs/306-lucky-meter-finale-refinement/`

**Status:** PR #2183 is open, regular, non-draft and unmerged for owner review; second-round
review repairs and the non-blocking Pullfrog readiness-assertion hardening are being pushed for
a refreshed current-head verification report.

## Earlier task (merged as PR #2180) — Grounded Lucky Meter arrival and welcome voice (Spec 304)

**Implemented:** all 34 arrival leaves now author into one foreground ground strip around the
meter base (`GROUND_FLOOR = 0.835`, `GROUND_CEILING = 0.955`): the four `PILE_LAYERS` bands
use `y 0.835–0.865`, `0.855–0.89`, `0.88–0.92` and `0.9–0.94`, and both `FLANK_BANDS` use
`y 0.845–0.93`; mobile leaf size scales by `0.68`. `sampleArrivalLeaf()` returns the exact
resting pose for `age <= 0`, removing resting breath/sway while keeping `swayPhase` for
airborne wobble; hold/breeze/Start timing is unchanged. Added
`public/sounds/lucky-meter-welcome-voice.wav` (24 kHz mono 16-bit PCM, 1.568 s, 75,296
bytes, SHA-256 `ae2d8384…25cf8`) produced offline with Kokoro-82M v1.0 `af_heart`
(Apache-2.0), documented in `public/sounds/lucky-meter-welcome-voice-sources.md`. The voice
is one lazy Howler sound in `app/lib/lucky-meter/audio.js`, outside the 14-cue
`SOUND_SOURCES` set and hub readiness; failures warn and resolve false without rejecting,
and `releaseLuckyMeterAudio()` stops/unloads it. `app/lib/lucky-meter/entry-transition.js`
uses a generation-keyed `welcomeVoice` latch fired only by committed click paths in
`HomePage.js` and `ResourceReadiness.jsx`; pointerdown, hover, focus, cancelled presses,
direct visits and Start stay silent. Document `pointercancel` cleanup now ends a cancelled
entry when the cancel target is the overlay/body. `LuckyMeterEntryTransition` remains
presentation-only.

**Verified:** focused Vitest 12 files / 104 tests pass; `pnpm exec tsc --noEmit` passes;
production build succeeds; `.next` + `public` = 92,731,901 bytes (88.44 MiB) after removing
the build-time/dev caches (CI removes `.next/cache` before building), below 495 MiB.
Production arrival Playwright spec: 28 passed, 16 project-skipped, 1 retry-only pass
(`does not start the opening audio…` hit its 60 s Start gate under 2-worker load; isolated
production rerun with `--workers=1 --retries=0` passed in 50.9 s). The 404 welcome-voice
test passes against the production build with `data-audio-ready="true"` and Start working.
`./freebuff-verify.sh --pre-submit` passes (whitespace, Spec Kit task artifacts, 445 Python
checker tests).

**Spec Kit feature:** `specs/304-lucky-meter-grounded-arrival-voice/`

**Status:** completed and merged on `main` as PR #2180 (commit `c498602`); its leaf ground-strip
composition was superseded by Spec 306.

## Earlier task (implemented, PR #2175 under review) — Isolate checker workflow concurrency (Spec 302)

`PR Scope Verification` and `Verification Integrity` shared workflow-level
concurrency groups keyed only by PR/issue number with `cancel-in-progress: true`.
GitHub evaluates workflow concurrency before the job `if`, so every issue comment
— including skipped bot comments — could cancel an in-progress
`pull_request_target` check. PR #2174 hit this race when issue comment
`7719797970` cancelled the active Scope and Integrity runs.

**Implemented:** both workflow concurrency groups now include the event name and
`github.event.comment.id || 'pr'`. `issue_comment` runs get a unique group per
comment and cannot cancel PR runs or each other; `pull_request_target` runs keep
one stable group per pull request and still cancel superseded runs. Triggers,
permissions, timeouts, checker invocations, `cancel-in-progress: true` and the
owner-only `/approve-` comment gate are unchanged.

**Review repair:** PR #2175 review found that an owner approval comment run
could classify applicability for an old head and then follow a newer head during
the auditor's wait. Follow-up review also found that an A → B → A head change or
a PR body edit changing the visual-impact declaration could reuse stale
classification while the head matched. A third review also found the changed-file
list used by the classifier was not bound to the snapshot. Verification
Integrity now records the classified head SHA, a SHA-256 fingerprint of
`{head, base, body}` from `pr.json`, and a canonical SHA-256 fingerprint of the
sorted changed-file paths from `files.json` before running the trusted
classifier. It passes them to the audit step, requests the auditor's `--json`
report, re-fetches the live pull request and changed-file list after the audit,
and fails closed with a NOT VERIFIED summary unless the audited report head,
final live head, live metadata fingerprint and live file-list fingerprint all
match the classified snapshot. The trusted checker script is unchanged. The
workflow tests compare the complete active concurrency entries and complete
normalized folded owner-only job condition, and pin the classified-snapshot
guard after the auditor returns and before summary publication.

**Tests:** post-review focused Vitest 2 files / 27 tests pass
(`checker-suite-workflows` 19, `verification-applicability` 8), including the
second repair's audited-head, metadata-fingerprint and guard-ordering
assertions and the third repair's changed-file-list fingerprint assertions.
`./freebuff-verify.sh --pre-submit` passes (Spec Kit gate, whitespace and 435
Python checker tests). Clean production build from the unchanged application
tree: `.next` + `public` = 424.44 MiB, below 495 MiB.

**Merge resolution (2026-12-15):** merged current `main` (`48d73dc`, including
merged PR #2174 and PR #2178) into the branch and resolved conflicts in
`.specify/feature.json`, `memory-bank/activeContext.md` and
`memory-bank/progress.md`. Focused Vitest 2 files / 27 tests and
`./freebuff-verify.sh --pre-submit` (445 Python checker tests) pass after the
merge. PR #2174 is recorded as completed and merged; PR #2175 stays open and
unmerged.

**Spec Kit feature:** `specs/302-checker-concurrency-isolation/`

**Status:** implementation complete; PR #2175 is open for owner review and
unmerged. Current `main` was merged into this branch to clear merge conflicts.
Because trusted `pull_request_target` and `issue_comment` runs use the
default-branch workflow, this grouping protects PR runs only after merge.

## Completed task (PR #2174, merged) — Lucky Meter live display density (Spec 301)

**Merged:** PR #2174 into `main` at `28f7800`; original branch base `e61bcbe` (Spec 300, PR #2171, merged).

Automatic drawing-buffer density when the display's effective pixel density
changes but the canvas CSS size does not. Only pixel density adapts; the
complete high-detail composition, reveal and timing stay identical.

**Finding:** the merged path measured the canvas correctly and refitted density on
resize, but its only trigger was a content-box `ResizeObserver`. A `window.resize`
listener existed only when `ResizeObserver` was absent. A browser zoom, OS scale
change, monitor move or fullscreen transition that left the capped stage at the
same CSS size therefore kept the old buffer.

**Implemented:** one watcher module (`app/lib/graphics/surface-density.js`) owned
by `app/lib/graphics/stage.js`. It measures on a guarded
`device-pixel-content-box` observer plus the content-box observer, `window.resize`,
`visibilitychange`, `pageshow`, `fullscreenchange` and `orientationchange`, and a
re-armed `matchMedia('(resolution: <dpr>dppx)')` query; `focus`/`pointerdown` is a
last resort. A zero-size box is ignored, so a hidden canvas cannot collapse;
the skipped measurement stays retry-eligible on the next focus or pointerdown
even at an unchanged ratio. `dispose()` stops it before the renderer. Density is
the only thing a live change moves: the 2.2 MP budget, the ladder and the 3×
ceiling are unchanged, and no geometry, material, lighting, shadow, particle,
reflection, effect, audio or timing changed. A composer that finishes loading
after a density change is synced to the latest `stage.size` at the tier's
resolution scale.

**Tests:** 9 watcher unit tests and 13 stage integration tests, including DPR
changes without a CSS change, zoom/fractional ratios, the CSS content-box refit
and camera aspect, fullscreen no-op, hidden-ratio restoration, persisted
`pageshow`, zero size, explicit zero measured rectangle authority,
skipped-measurement gesture retry, composer initialization sync and clock
continuity. The lifecycle suite's T022 test runs a live `createThreeStage`
stage over a mocked WebGL renderer, drives the drawing-buffer pixel ratio from
1 to 2 mid-reveal with the CSS box unchanged, and confirms the reveal reaches
`landed` and `revealed` on its original clock. The A17 Playwright spec asserts
both horizontal and vertical ratio plus buffer-height growth for its synthetic
live DPR check (a CDP DPR override fires no JS event).

**Review repairs (2026-12-15):** fixed the valid HeyDeer findings across two
review passes:

1. `runtime.js` syncs a post-processing composer initialized after a live density
   change to the latest stage size without dropping the tier resolution scale.
2. `surface-density.js` and `stage.js` keep a measurement skipped on a hidden or
   zero-box canvas retry-eligible on focus/pointerdown at the same ratio.
3. The A17 live-DPR test asserts `ratioY` and height growth as well as `ratioX`.
4. This heading and task record match the submitted, under-review PR status.
5. T022's lifecycle test now exercises a live stage drawing-buffer refit during
   the reveal rather than only the CSS fallback.
6. `hasMeasurableCanvasBox` honors an explicit zero rectangle width or height
   even when legacy `clientWidth`/`clientHeight` remain nonzero; a stage test
   covers that case.
7. The gesture-retry comment now describes retrying a skipped hidden-canvas
   measurement at an unchanged ratio.

**Verified:** post-review focused Vitest 7 files / 151 tests and `tsc --noEmit`
pass, and `./freebuff-verify.sh --pre-submit` passes (435 Python checker tests,
Spec Kit gate). Before this final repair, full suite 161 files / 1,944 tests,
clean production build 414.93 MiB (below 495 MiB) and A17 Playwright 2/2
(`CI=1`, 55.4 s) passed; CI remains authoritative for the new head.

**Not verified:** physical devices (Windows mixed scale, 4K, macOS Retina,
Galaxy A17, iPad, iPhone), real zoom/monitor events in Safari/Firefox, and a
mid-reveal density change on a physical GPU. T022's synthetic live-stage test
and the stage clock-continuity test cover the code path; no physical hardware
is attached.

**Spec Kit feature:** `specs/301-lucky-meter-display-density/`

**Status:** implementation complete. Owner decision A1 approved (keep the 2.2 MP
budget, ladder and 3× ceiling); A2–A4 are not approved. Merged as PR #2174.

## Completed task — Complete live Lucky Meter (Spec 300)

**Base:** main at `1c12733`. Task branch `fix/lucky-meter-live-instrument`.

**Spec Kit feature:** `specs/300-lucky-meter-live-instrument/`

### Spec 300 task

Restore the complete, correctly functioning premium 3D Lucky Meter on mobile,
tablet and desktop. One instrument, one reveal; only responsive scale and
drawing-buffer density may change. The five-second `stageFallbackLocked` timer
in `components/DailyResonance.tsx` must not replace a slow but working scene, and
the fix must not be a longer timeout.

PRs #2169 (Spec 298) and #2170 (Spec 299) are closed and were not carried into
this branch; their reviewer findings informed the diagnosis only.

## Root causes

1. `DailyResonance` armed a 5 s timer at mount and passed `forceFallback` to
   `LuckyMeterStage`, which skipped scene creation or disposed a scene that was
   already initializing.
2. `meter-scene.js` armed a 3 s first-frame watchdog after the surface started;
   a slow first render (programme compile, software rendering) stopped the
   surface permanently.
3. `resolveRenderQuality({ renderSurface })` required six threads and a native
   canvas ≤ 2.2 MP for `high`, and kept the constrained floor. That removed
   lights, shadows, the coated well and geometry by device or memory hint.

## Implemented

- Both elapsed-time paths are removed. `onReady` requires a produced frame and
  its presentation (two animation frames). Context loss clears readiness and
  reports the failure; a restore re-announces only after a new presented frame.
- The complete CSS composition remains the fallback for no WebGL, a rejected
  scene, a frame error and context loss. The retirement poll follows the canvas's
  real opacity and has no elapsed bound.
- The surface path returns the full `high` profile at every capability; the
  measured canvas selects only `maxPixelRatio` from the 2.2 MP ladder.
- Focused tests and the graphics contract documents record the new contract.

## Review repairs (2026-12-14)

PR #2171's review found one failed test and four valid findings. All are fixed:

1. `lucky-meter-stage.test.jsx` called the deleted `onContextRestored` option.
   The test now asserts the stage supplies no restore callback and that the
   scene's second `onReady` returns the canvas.
2. A reduced-motion context restore scheduled through the paused loop and drew
   nothing. `stage.js` now draws its one static frame directly; a focused stage
   test covers it.
3. A mounted meter kept its creation-time density when its canvas grew.
   `resolveRenderQuality` reports the surface budget, and `stage.js` refits
   density to the new canvas within 2.2 MP. Viewport callers keep their fixed
   tier cap; both paths are tested.
4. The complete-visual promotion had amplified the sound response on formerly
   balanced or constrained devices. The capability layer now reports the former
   device-based `reactiveTier`, and the scene scales its audio response from it.
5. The contract's frame-monitor and resize wording now matches the code.

## Measured (production build, SwiftShader, 2026-12-14)

| Size             | Renderer | Canvas CSS | Buffer      | Ratio |
| ---------------- | -------- | ---------- | ----------- | ----- |
| 390 × 844 DPR 3  | three    | 359 × 472  | 1077 × 1416 | 3.0×  |
| 820 × 1180 DPR 2 | three    | 480 × 632  | 960 × 1264  | 2.0×  |
| 1440 × 900 DPR 2 | three    | 480 × 632  | 960 × 1264  | 2.0×  |

- First ready time: 13,051 ms at 390 × 844 DPR 3 and 9,663 ms at DPR 1 — both
  would have been forced to the CSS meter by the removed limits.
- Finished reading: the colour plaque names the stored colour (Pine Green) with
  its chip, the number plaque shows the stored number (44), both inside the
  instrument, no overflow at any size.
- Live reveal: the wheel stops at 225 − 11 × 30 = 255° and holds; percentage,
  colour id/name, chip and Lucky Number all match the stored reading (19,
  Silver Frost `#AAB7C4`, 50).
- Hue sweep: Evergreen, Ruby Red and Sapphire tint the vessel liquid, rim and
  spout glow to their own hue.
- Live pour captured on the production build with a fake clock at all three sizes.
  At fill 0.300 and pour 0.300 the stream was visible from the spout into the
  part-filled bowl; wheel, percentage, colour name and chip matched the stored
  reading and the number plaque was still empty. The final frame showed the
  stored number in its own plaque.

| Size             | Stored reading                   | Mid-pour angle / percentage / colour | Final number |
| ---------------- | -------------------------------- | ------------------------------------ | ------------ |
| 390 × 844 DPR 3  | 49 %, 7, Forest Green `#405B42`  | 345° / 49 / Forest Green             | 7            |
| 820 × 1180 DPR 2 | 68 %, 47, Burnt Orange `#C45A24` | 195° / 68 / Burnt Orange             | 47           |
| 1440 × 900 DPR 2 | 11 %, 26, Burnt Orange `#C45A24` | 195° / 11 / Burnt Orange             | 26           |

## Verification

- `pnpm exec tsc --noEmit` passes.
- Focused Vitest: 5 files, 128 tests pass. Full suite: 159 files, 1,922 tests pass.
- Production build completes; `.next` + `public` measure 462.30 MiB, below 495 MiB.
- Live capture: 3/3 profiles pass; canvas 3.0× on the phone and 2.0× on tablet and
  desktop; no overflow at any size.

## Limitations

- Software rendering only; no physical phone, GPU thermals or audible review.
- CI remains authoritative for the full visual suite, the OpenNext build and the
  495 MiB limit.
