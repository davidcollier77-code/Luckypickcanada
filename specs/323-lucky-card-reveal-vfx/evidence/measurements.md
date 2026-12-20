# Spec 323 evidence and measurements — Lucky Card Reveal VFX and lifecycle

Date: 2026-12-19
Base commit: `3b1f9b75caa688a362ab75a54c86b25832b14810` (`feat: refine Lucky Meter percentage and meteor audio (Spec 322) (#2211)`)
Branch: `freebuff/922a6a8739ab3b2d14baeef8`
Environment: Node v26.15.1 (repository requires 26.x), pnpm 10.30.3, headless Playwright Chromium (software Canvas 2D). Earlier sections below preserve results recorded before the Node 26 runtime correction on the workspace image's Node v24.22.1.

Temporary frame captures, contact sheets and debug scripts were kept in the local, untracked `artifacts/` directory and are not committed. This Markdown file is the durable evidence record.

## Investigation findings confirmed in the working tree and live production build

- `rimFlows`, `pools` and `drips` were seeded in `particlesRef.current` but never read by the old `drawMoltenBurnout`; the visible result was thin blue edge lines plus scattered tier-colored specks.
- Non-final strikes alternated blue and pink, the final beam used tier colors, and electrical shapes were smooth ribbons rather than flickering jagged plasma.
- The normal Canvas frame loop was the only completion path: reduced motion left `isGenerating` true with canvases mounted and the active-experience hold held; a missing 2D context returned without fallback; context loss cancelled RAF without a fallback; draw exceptions had no recovery; fallback timers were only created after the loop had already reached its end; React Strict Mode's simulated unmount left `isMountedRef.current = false` and disposed the motion sequence without a usable re-creation path.
- `tests/visual/impact-map.json` had no Lucky Card reveal rule and no Playwright spec drove the real reveal, its canvas colors or its fallback paths.

## Implementation measurements

### Electrical energy (blue-white only)

- `ELECTRIC` palette: deep `[22,108,242]`, blue `[14,165,233]`, cyan `[78,196,255]`, hot `[226,249,255]`, white `[255,255,255]`. Pink (`217, 70, 239`) and tier-colored beam/ring code removed.
- Pre-flip strikes use jagged `makeBoltPoints` paths redrawn with flicker, branching tendrils, perimeter wrap currents, contact flares and impact sparks/secondary ring currents. Hit/flip timing constants are unchanged (`HIT_DURATION 1.6`, `HIT_CONTACT_OFFSET 0.4`, `FINAL_FLIP_TIME 0.6`, `FINAL_FLIP_DURATION 1.2`, `FINAL_FLIP_END 1.8`, `POST_FLIP_DISSIPATION 4.2`, `FINAL_HIT_DISSIPATE 6.0`).
- Post-flip aftermath uses 20 arc templates; selected per tier: Standard 15, Premium 18, Flagship 20 (condensed profile detail fallback selects 11 and keeps late rear/front arcs). Rear arcs/sparks/back-pool glow draw on the `z-index: -10`, `mix-blend-mode: screen` background canvas; near arcs and all molten material draw on the `z-index: 30` foreground canvas above the `z-index: 20` card.
- Late arcs run through roughly 2.96 s of the post-flip window; electrical energy fades between 2.8 s and 3.35 s so the blue-white aftermath remains visible while the metal cools.

### Tier-specific molten metal

| Tier | Palette (base / mid / hot / deep / shadow) | Volume | Side/top/bottom ribbons | Pool lobes | Attached drips |
| --- | --- | --- | --- | --- | --- |
| Standard | bronze `[198,120,62]` / `[226,158,90]` / `[255,221,176]` / `[88,42,18]` / `[28,12,5]` | 0.96 | 4 (`right`, `left`, `top`, `bottom`) | 5 merged into one band | 1 (`u -0.3`, 58 px length) |
| Premium | silver/pewter `[190,196,202]` / `[222,228,234]` / `[248,251,255]` / `[62,68,76]` / `[14,16,20]` | 1.08 | 4 | 5 merged | 2 (`-0.3`, `0.44`) |
| Flagship | gold `[238,166,50]` / `[252,198,82]` / `[255,242,188]` / `[104,54,8]` / `[30,14,2]` | 1.24 | 4 | 5 merged | 2 (`-0.3`, `0.44`) |

- `rimFlows` are now consumed: side ribbons use entry and front tapers, gravity-weighted width, travelling width pulses, visible wobble/bow, layered bloom, contact shadow, deep silhouette, tier body gradient, broad sheen, hot seam, crisp specular and a rounded flow-front bead. Top/bottom edge ribbons taper at both ends.
- `pools` are consumed by `drawPoolBand(material.pools)`: one continuous bottom-edge liquid band spanning `u = -1.04 .. 1.04`, built from Gaussian/elliptical lobe thickness, edge rounding, soft spill + contact shadow + deep rim, a single vertical body gradient, clipped merged lobe light, per-lobe undercut shadows and curved sheen/specular reflections, plus a continuous hot seam where the band clings to the card edge.
- `drips` are consumed: heavy teardrop neck taper (broad pool attachment, narrow neck, bulbous end) with travelling width pulse, sag/sway, bloom, contact shadow, deep silhouette, body gradient, bulb glow, specular highlight and neck highlight. Standard has one; Premium/Flagship have two.
- Linear post-flip time drives the 4.2 s material window: electrical aftermath and metal emerge early, cooling blends toward tier base/deep from 2.05 s to 3.65 s, the band/drips fade from 3.5 s to 4.18 s and the pass is absent by 4.2 s. Sparse splashes and rear tier glow remain secondary to the metal bodies.
- `getGraphicsProfile()` `particleScale` reduces arc/spark/splash counts and ribbon sample detail on constrained profiles while preserving both electrical and molten narratives.

### Lifecycle guarantees

- `executeRevealState(transactionId)` and `finishReveal(transactionId)` are idempotent and transaction-guarded (`completedTransactionRef`, `isRevealedRef`, mounted/current-transaction checks). Daily record and collection writes plus the `unlockedCardsUpdated` event occur once; duplicate completion calls return `false` without writing or restarting.
- Reveal and completion deadline timers are created at click time before any audio await (tier flip-end + 150 ms and sequence-end + 350 ms; 0 under reduced motion) as a bounded stall fallback. Once audio preparation finishes, the normal path re-anchors these timers and deadline refs to the actual animation start; if the click-time fallback already revealed the card, the late continuation calls `finishReveal` and returns. `reconcileRevealDeadlines` checks them on visibility return.
- Missing background/foreground contexts, draw exceptions, context loss on either canvas and other render failures fail open through `handleRevealFailure`: before reveal it cancels RAF and reveals + finishes at the flip-end deadline; after reveal it finishes immediately. Late `contextrestored` events cannot restart a completed draw. `watchContextLoss` listeners are attached to both canvases only while generating and removed on cleanup.
- Reduced motion reveals and finishes synchronously with zero-delay deadlines, no RAF loop, no canvases and no active-experience hold.
- Strict Mode: mount setup restores `isMountedRef.current = true` and keeps a usable motion sequence; superseded sequence disposal is deferred with `queueMicrotask` guarded by a pending ref so the real unmount still disposes. `stopAll` cancels RAF and all reveal/failure/fallback/audio timers and stops Howl/Web Audio nodes. Audio files, cue mappings, scheduling, volumes and timing expressions are unchanged.

## Visual review

Frames from the production build were captured and inspected for all six viewport/tier combinations (desktop 1440×900 and mobile 390×844; Standard, Premium, Flagship) at 0.3 s, 0.9 s, 1.5 s, 2.1 s, 2.7 s, 3.3 s, 3.9 s and 4.4 s after the flip boundary, with canvas-only layers inspected separately and as flattened composites.

- 2.1 s desktop/mobile frames: blue-white branching arcs and edge sparks cross the card on the foreground pass with rear arcs/glow behind it; Standard shows warm bronze side ribbons and a bronze connected bottom band with one heavy teardrop drip; Premium shows bright silver/pewter ribbons, band and two drips; Flagship shows richer gold volume with two larger drips and stronger glow. Side ribbons now hand off into the full-width connected bottom band instead of leaving beads or a corner gap.
- 2.7–3.3 s frames: arcs have dissipated, the band and drips remain attached and visibly cool toward the tier base/deep colors with highlights and undercuts still legible.
- 3.9–4.4 s frames: the material fades out and both canvases unmount; the revealed card, heading, share control and storage state remain stable.
- Review telemetry during iteration recorded sampled peaks (2 px stride) of about 920–1,900 background electric-blue samples, 360–1,130 foreground electric-blue samples and 3,800–7,150 foreground tier-metal samples across the desktop and mobile captures. The committed Playwright spec uses conservative floors (background electric > 50, foreground electric > 60, foreground metal > 180, painted > 350) with two sample moments near 1.9 s and 2.25 s to avoid a single low-flicker frame.

## Verification results

| Check | Result | Evidence |
| --- | --- | --- |
| Focused Vitest (presentation, tier presentation, reveal audio delivery, mobile accessibility, smart scheduling, feature image social sharing) | PASS | 6 files / 85 tests |
| Full Vitest | PASS | 169 files / 2,219 tests (94.34 s). After the final Prettier run on `__tests__/lucky-card-reveal-presentation.test.js`, that file was re-run alone: 9/9 PASS. |
| TypeScript | PASS | `pnpm exec tsc --noEmit` exit 0 |
| Prettier write + check on changed supported files | PASS | `app/lucky-card-reveal.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts`, `tests/visual/impact-map.json`, `tests/visual/shard-plan.json`, `__tests__/lucky-card-reveal-presentation.test.js`, `__tests__/playwright-smart-scheduling.test.js`, `__tests__/reveal-audio-delivery.test.js`, `__tests__/feature-image-social-sharing.test.js`, `.specify/feature.json` |
| Clean production build | PASS | `rm -rf .next && pnpm run build`; `.next` 420,060,688 B + `public` 38,768,173 B = 458,828,861 B (**437.57 MiB**, strictly below 495 MiB; `du -sk` 458,188 KiB) |
| New Playwright real-flow spec, all projects | PASS | `CI=1 pnpm exec playwright test tests/visual/lucky-card-reveal-vfx.spec.ts --reporter=line --retries=0` on the final production build: 24/24 passed (desktop 1440×900, mobile-390 390×844, mobile-412 412×915; 2.3 m). Covers all 3 tiers + canvas layering/colors/completion/storage-once and axe AA on the revealed state, reduced motion, unavailable Canvas 2D, canvas rendering exception, context loss before reveal with late restore, context loss after reveal. |
| Shard weight measurement run | PASS | JSON reporter run of the same 24 tests: duration 132,547 ms, 24 expected / 0 unexpected / 0 flaky; recorded as the spec weight and shard balance stays at 1.0012 (< 1.1). |
| Adjacent reveal Playwright specs | PASS | `lucky-reveal-selection.spec.ts` + `crystal-ball-daily-limit.spec.ts`: 13/13 passed (27.9 s) |
| Dev Strict Mode smoke | PASS | `pnpm dev --webpack --hostname 127.0.0.1 --port 3000`; real click revealed the Standard stage at 5,499 ms, removed both canvases at 9,458 ms, phase `presented`, exactly one daily write and one collection write, no generating text and no page errors. |
| Pre-submit verification gate | PASS | `SPEC_KIT_BASE_REF=3b1f9b75caa688a362ab75a54c86b25832b14810 ./freebuff-verify.sh --pre-submit` exit 0: whitespace checks, Spec Kit task gate and all Python QA-checker regression tests passed; the only advisory is the pre-existing unrelated `__tests__/hero.test.js` focused-test warning. |

## PR #2212 review follow-up (2026-12-19)

External review comments and inline findings were re-verified against the code at head `60638b724ead049fd255df17e9742e54a1d43981` before editing:

- **Copilot — `crypto.getRandomValues` stub, `Storage.prototype.setItem` patch and listener not restored (valid test hygiene):** Playwright creates a fresh context per test, so cross-test reuse was not occurring, but in-page cleanup and double-patch protection were missing. `tests/visual/lucky-card-reveal-vfx.spec.ts` now restores both globals, removes the named `unlockedCardsUpdated` listener, restores the canvas prototype patches, and runs registered cleanups in `test.afterEach`; repeated probe installation first tears down its previous patch. The unused `__revealConsoleErrors` declaration was removed.
- **HeyDeer — reveal deadlines not synchronized with the actual flip when audio preparation is slow (valid):** Click-time timers stay as a bounded stall fallback, but after audio preparation the normal path now re-anchors reveal and completion timers/deadline refs to the actual animation start. If the click-time fallback already revealed the card, the late continuation calls `finishReveal` and returns instead of starting an animation that could reset the card. The Standard tier Playwright test holds the standard audio preload for 2 s, asserts the stage is still hidden 5.7 s after charging, then passes the full color/completion assertions after release.
- **HeyDeer — molten runoff not anchored to the card's current position (valid):** `renderCanvas` now refreshes `cardMetricsRef` from `readCardMetrics(cardRef.current)` each post-flip frame and passes the same metrics to both canvas passes, so the effect follows the card when the revealed countdown inserts and when the page scrolls, without changing pre-flip aim or the seeded material progression. A temporary probe measured 2,983 foreground bronze pixels at the current card bottom band before a 90 px scroll and 2,950 after the card moved up 90 px (card bottom shifted from 594 to 618 px at reveal, +24 px countdown insertion; probe removed before commit).
- **HeyDeer — foreground-only 2D context failure bypassed the fallback (valid):** `renderCanvas` now treats `!bgCtx || !fgCtx` as a rendering failure and calls `handleRevealFailure`. The unavailable-Canvas-2D Playwright test now makes only the foreground (`z-[30]`) context return null while the background context still works, verifying the flip-boundary fallback, canvas removal and single storage write.
- **CI advisory — listener without cleanup (valid):** fixed with the named listener and `removeEventListener` cleanup above.
- **Pullfrog — no confirmed issues; note about reduced-motion post-audio setup:** verified not a defect. The existing early-return guard excludes reduced motion on purpose so reduced-motion draws still schedule the preserved audio cues; completion remains idempotent and no canvas/RAF work runs. No change made.
- **Structural guard:** `__tests__/lucky-card-reveal-presentation.test.js` now pins the foreground-context check, deadline re-anchor call, metric helper and per-frame metric read.

Follow-up verification (2026-12-19, Node v24.22.1 / pnpm 10.30.3):

| Check | Result | Evidence |
| --- | --- | --- |
| Prettier write + check on changed supported files | PASS | `app/lucky-card-reveal.js`, `tests/visual/lucky-card-reveal-vfx.spec.ts`, `__tests__/lucky-card-reveal-presentation.test.js` |
| Focused Vitest (presentation, reveal audio delivery, feature image social sharing, smart scheduling) | PASS | 4 files / 65 tests |
| TypeScript | PASS | `pnpm exec tsc --noEmit` exit 0 |
| Clean production build | PASS | `.next` 420,111,043 B + `public` 38,768,173 B = 458,879,216 B (**437.62 MiB**, strictly below 495 MiB) |
| Updated production Playwright real-flow spec, all projects | PASS | 24/24 (2.3 m, no retries); Standard tier ran with 2 s held preload; Canvas fallback ran foreground-only |
| Playwright JSON timing run | PASS | stats.duration 139,499 ms, 24 expected / 0 unexpected / 0 flaky; shard-plan weight updated to 139,499 ms; shard estimates 2,794,800 / 2,795,599 ms (ratio 1.0003 < 1.1) |
| Temporary review probes (removed before commit) | PASS | Geometry probe: foreground metal pixels at the current card-bottom band 2,983 before scroll / 2,950 after a 90 px scroll. Held-audio late-continuation probe: card revealed with 2 canvases while preload stayed held, then 0 canvases after release with stage/heading intact, single storage keys and no page errors. |

## Post-merge permanent regression coverage (2026-12-19)

PR #2212 was squash-merged on `main` as `6a87b923def75128e739b18c9507e5a3c2451348` at `2026-12-19T15:28:25Z`. The follow-up branch merged that main state and added permanent browser regression coverage for the review repairs without changing runtime source, audio, graphics, storage, timings or visual baselines.

### Added browser tests

`tests/visual/lucky-card-reveal-vfx.spec.ts` now has 11 tests (33 across desktop 1440×900, mobile-390 390×844 and mobile-412 412×915). Existing tests are unchanged. The three additions are:

- **Slow audio past the click-time fallback:** `**/sounds/standard_*.mp3` requests are held behind a Node-side gate from mount. The Standard card is clicked, the click-time reveal fallback shows `[data-reveal-stage="standard"]` while audio is still held, and both canvases remain mounted. Releasing the audio finishes the existing transaction: canvases unmount within 2 s, phase is `presented`, stage and card heading stay visible, daily/collection storage and the collection event are written once, no second animation starts and no page errors occur.
- **Attached molten metal after the countdown and scroll:** after the Standard reveal and the `Resets in:` countdown appear, foreground `z-index: 30` Standard metal pixels are sampled after the post-flip material develops (2 px stride, normalised from canvas backing pixels to viewport CSS pixels). Pixel bounds and centroid are compared with the current `.card-container` rect, then the real window scrolls 120 px and sampling repeats after two animation frames. Asserts >300 metal pixels, top within card top −60/+48 px, sides within −80/+48 px (minX) and −48/+80 px (maxX) of card bounds, bottom at/below card bottom −20 px, real card shift >80 px, metal minY shift matches card shift within 30 px, and centroid shift within 40 px.
- **Hidden-tab deadline reconciliation:** the test temporarily overrides `document.visibilityState` and adds an offset to `performance.now` in page context (restored through the existing `test.afterEach` cleanup registry) and dispatches `visibilitychange`. While hidden with virtual time +8,000 ms, no stage appears and both canvases remain. Returning visible at +8,000 ms reveals once at the reveal deadline while both canvases and the charge element remain, with one storage write. Hiding and returning at +14,000 ms finishes once at the completion deadline: canvases and charge element removed, phase `presented`, heading and stage visible, one daily/collection write and one collection event, no page errors.

### Verification results

| Check | Result | Evidence |
| --- | --- | --- |
| Prettier write + check on changed supported files | PASS | `tests/visual/lucky-card-reveal-vfx.spec.ts`, `tests/visual/shard-plan.json` |
| Focused Vitest (presentation guard, smart scheduling) | PASS | 2 files / 50 tests (`lucky-card-reveal-presentation.test.js` 9, `playwright-smart-scheduling.test.js` 41) |
| TypeScript | PASS | `pnpm exec tsc --noEmit` exit 0 |
| Clean production build | PASS | `rm -rf .next && pnpm run build`; `.next` 420,115,906 B + `public` 38,768,173 B = 458,884,079 B (**437.63 MiB**, strictly below 495 MiB) |
| Production Playwright full reveal spec, all projects, JSON timing | PASS | `CI=1 PLAYWRIGHT_JSON_OUTPUT_NAME=... pnpm exec playwright test tests/visual/lucky-card-reveal-vfx.spec.ts --retries=0 --reporter=line --reporter=json`: 33/33 passed (3.0 m, 2 default CI workers, no retries); stats.duration 178,539.771 ms (rounded 178,540 ms), 33 expected / 0 unexpected / 0 flaky. A separate one-worker confirmation run also passed 33/33 (4.3 m). |
| Shard plan | PASS | Weight updated from 139,499 to 178,540 ms; planner estimates 2,814,500 / 2,814,940 ms (ratio 1.0002 < 1.1); 27 specs and every weight key remain unchanged. |
| Pre-submit verification gate | PASS | `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348 ./freebuff-verify.sh --pre-submit` exit 0: whitespace checks, Spec Kit task gate and Python QA-checker regression tests passed; the only advisory is the pre-existing unrelated `__tests__/hero.test.js` focused-test warning. |

## PR #2213 CI timeout repair (2026-12-19)

Visual QA run `50518726796` on head `8e1dda636b1047de395615fc6e6905d45384a621` selected `mode=all` with all 27 specs (13 per shard) and shard estimates of 2,465,540 ms and 2,465,200 ms. Both shard jobs exceeded the 25m0s timeout (shard 1 annotated `mobile-accessibility` passed only on retry; shard 2 had no results file), so the PR verification report marked QA Checker WARNING and Verification Integrity FAILED. The job logs showed `SELECTION_MODE: all`: the changed `tests/visual/shard-plan.json` matched no impact-map rule, so the selector's fail-closed unmapped-path branch widened Visual QA to every spec.

- Added an explicit `tests/visual/shard-plan.json` rule with `specs: []` to `tests/visual/impact-map.json`. The shard plan only schedules spec files across CI jobs and adds no browser coverage requirement; other changed rendering paths still select their specs, and existing unknown-helper fail-closed tests are unchanged.
- Added a smart-scheduling regression test showing that `tests/visual/shard-plan.json` plus `tests/visual/lucky-card-reveal-vfx.spec.ts` selects only the reveal spec and always-run specs (4/27); a plan-only change selects the three always-run specs without the cinematic suite.
- Resolved the QA advisory `animation-frame-without-cancel` at `tests/visual/lucky-card-reveal-vfx.spec.ts:618` by holding both animation-frame handles and cancelling them as the two-frame wait completes.
- `tests/visual/shard-plan.json` is unchanged: weight 178,540 ms, full-suite planner estimates 2,814,500 / 2,814,940 ms (ratio 1.0002 < 1.1), 27 specs. The selected PR plan is shard 1 317,000 ms (`homepage-content-refresh`, `mobile-accessibility`) and shard 2 275,540 ms (`homepage`, `lucky-card-reveal-vfx`), both far below the 25-minute timeout. The impact-map change requires the existing dedicated cinematic job, which passed on the prior head.

### Verification results

| Check | Result | Evidence |
| --- | --- | --- |
| Prettier write + check on changed supported files | PASS | `__tests__/playwright-smart-scheduling.test.js`, `tests/visual/impact-map.json`, `tests/visual/lucky-card-reveal-vfx.spec.ts` |
| Focused Vitest (smart scheduling, presentation guard) | PASS | 2 files / 51 tests (smart scheduling 42, presentation 9) |
| TypeScript | PASS | `pnpm exec tsc --noEmit` exit 0 |
| Visual spec selection and shard plan | PASS | PR changed-path simulation selected 4 of 27 specs (`homepage-content-refresh`, `homepage`, `lucky-card-reveal-vfx`, `mobile-accessibility`); shard estimates 317,000 / 275,540 ms |
| Local performance/resource advisory check | PASS | `checker_suite.review_performance` returned 0 findings for the spec diff; the animation-frame loop advisory is resolved |
| Clean production build | PASS | `rm -rf .next && pnpm run build`; `.next` 420,116,017 B + `public` 38,768,173 B = 458,884,190 B (**437.63 MiB**, strictly below 495 MiB) |
| Production Playwright reveal spec, two workers | PARTIAL | 30/33 passed; 3 unchanged existing pixel-sampling tests failed with background electric pixels 0 or 20 under local CPU variance. Serial rerun of the affected tests passed 6/6 (1.4 m). |
| Production Playwright reveal spec, one worker (full confirmation) | PASS | 33/33 passed (4.5 m, one worker, no retries). |
| Pre-submit verification gate | PASS | `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348 ./freebuff-verify.sh --pre-submit` exit 0: whitespace checks, Spec Kit task gate and Python QA-checker regression tests passed; only the pre-existing unrelated `__tests__/hero.test.js` advisory. |

## Node 26 runtime correction and PR #2213 re-verification (2026-12-19)

The Freebuff workspace image ships `/usr/local/bin/node` v24.22.1. The per-command tool shell is a non-interactive `/bin/bash -c` process with no `BASH_ENV` and no profile files, and its PATH puts `$HOME/.local/bin` ahead of `/usr/local/bin`. The earlier workspace setup ran `source scripts/bootstrap-pnpm.sh` without `source scripts/bootstrap-node.sh`; pnpm was therefore installed under Node 24, Node 26 was never installed, and later shells kept resolving `/usr/local/bin/node`. The existing Node bootstrap exports its PATH only in the process that sources it, and the later Chromium persist step writes only Chromium library variables to `~/.profile` and `~/.bashrc`.

Correction: ran the existing `scripts/bootstrap-node.sh`, which installed the verified official Node v26.15.1 build into `$HOME/.local/node-v26`; then exposed the validated `node`, `npm` and `npx` through symlinks in the existing `$HOME/.local/bin` PATH entry (`../node-v26/bin/...`). No Node switching hook, repository environment file, test-code change or shard-weight change was added. Fresh tool (`bash -c`), login (`bash -lc`) and interactive (`bash -ic`) shells all resolve Node v26.15.1, and the full documented startup chain completed without changing the runtime.

| Check | Result | Evidence |
| --- | --- | --- |
| Fresh shell resolution | PASS | Fresh tool, login and interactive shells: `node v26.15.1` at `$HOME/.local/bin/node`, npm 11.21.3, pnpm 10.30.3 |
| Full documented startup chain | PASS | Exit 0 under Node v26.15.1; context check, frozen install, Playwright CLI 1.66.0, Chromium 1259 readiness and headless probe passed; a later fresh tool shell still resolved Node v26.15.1 |
| Prettier check on supported changed code/config files | PASS | `pnpm exec prettier --check __tests__/playwright-smart-scheduling.test.js tests/visual/impact-map.json tests/visual/lucky-card-reveal-vfx.spec.ts tests/visual/shard-plan.json` |
| Focused Vitest (presentation guard, smart scheduling) | PASS | 2 files / 51 tests (presentation 9, smart scheduling 42) |
| Full Vitest | PASS | 169 files / 2,220 tests (91.79 s) |
| TypeScript | PASS | `pnpm exec tsc --noEmit` exit 0 |
| Clean production build | PASS | `rm -rf .next && pnpm run build`; `.next` 420,106,866 B + `public` 38,768,173 B = 458,875,039 B (**437.62 MiB**, strictly below 495 MiB) |
| Production Playwright reveal spec, one worker | PASS | `CI=1 pnpm exec playwright test tests/visual/lucky-card-reveal-vfx.spec.ts --workers=1 --retries=0`: 33/33 passed (4.4 m); JSON stats.duration 263,743.593 ms, 33 expected / 0 skipped / 0 unexpected / 0 flaky, 0 errors |
| Pre-submit verification gate | PASS | `SPEC_KIT_BASE_REF=6a87b923def75128e739b18c9507e5a3c2451348 ./freebuff-verify.sh --pre-submit` exit 0: whitespace checks, Spec Kit task gate and Python QA-checker regression tests passed; only advisory is the pre-existing unrelated `__tests__/hero.test.js` focused-test warning |

## Limitations

- Headless Chromium software Canvas 2D only: no physical handsets, GPU thermals, real display gamma/HDR or audio devices were exercised. Visual review is frame-based and does not replace owner acceptance on a physical device.
- The permanent tab hide/show regression test simulates `document.visibilityState` and virtual `performance.now` in-page; it does not exercise a physical OS tab switch, background timer throttling or device sleep.
- Focused Playwright timing and pixel sampling are calibrated on this environment (Node v26.15.1; repository requires Node 26.x); the earlier PR #2212 and CI-repair runs were recorded on Node v24.22.1. The Node 26 full reveal run used one local worker; CI remains authoritative for the two-shard Visual QA matrix and the production size gate.
- The new spec's tier selection uses the existing supported browser-side `crypto.getRandomValues` override before clicking (rolls 0.10 / 0.50 / 0.90), not a product-code change; product weighting and anti-repeat logic are unchanged.
