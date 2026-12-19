# Spec 323 evidence and measurements — Lucky Card Reveal VFX and lifecycle

Date: 2026-12-19
Base commit: `3b1f9b75caa688a362ab75a54c86b25832b14810` (`feat: refine Lucky Meter percentage and meteor audio (Spec 322) (#2211)`)
Branch: `freebuff/922a6a8739ab3b2d14baeef8`
Environment: Node v24.22.1 (repository declares 26.x), pnpm 10.30.3, headless Playwright Chromium (software Canvas 2D).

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
- Reveal and completion deadline timers are created at click time before any audio await (tier flip-end + 150 ms and sequence-end + 350 ms; 0 under reduced motion). `reconcileRevealDeadlines` checks them on visibility return.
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

## Limitations

- Headless Chromium software Canvas 2D only: no physical handsets, GPU thermals, real display gamma/HDR or audio devices were exercised. Visual review is frame-based and does not replace owner acceptance on a physical device.
- Focused Playwright timing and pixel sampling are calibrated on this environment (Node v24.22.1; repository declares Node 26.x). CI remains authoritative for the full Visual QA matrix and the production size gate.
- The new spec's tier selection uses the existing supported browser-side `crypto.getRandomValues` override before clicking (rolls 0.10 / 0.50 / 0.90), not a product-code change; product weighting and anti-repeat logic are unchanged.
