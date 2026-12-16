# Implementation Plan: Lucky Meter fixed maple-leaf pointer, dimensional polish and tier-accurate audio

**Branch**: `freebuff/e02fb01c09bb4fce1a5b9d89` | **Date**: 2026-12-16 | **Spec**: `specs/310-lucky-meter-pointer-render-audio-sync/spec.md`

**Input**: Feature specification from `specs/310-lucky-meter-pointer-render-audio-sync/spec.md`

## Summary

Restore the production gold maple-leaf pointer and curved arm from the existing leaf geometry and layout data, tune the existing Three.js materials/lights/shaders for dimensional contrast across tiers, and replace the generic event sound reuse with a trimmed, tier-specific 16-key mix whose timing follows the painted effect timeline. Extend existing Vitest and Playwright suites instead of adding a new system, keep the production build under 495 MiB, supply audio-only previews and open a non-draft PR with Spec Kit and Memory Bank updates.

## Technical Context

- **Language/Version**: JavaScript/TypeScript on Node.js 26.15.0 (repository requires 26.x), pnpm 10.30.3.
- **Primary Dependencies**: Next.js 16.5.1, React 19.3.1, Three.js 0.187.0, Howler 2.2.4, GSAP 3.15.1 (untouched); no new dependencies.
- **Storage**: None added; existing Local Storage contract and resources untouched.
- **Testing**: Vitest 5.1.2 (`__tests__/`), TypeScript `pnpm exec tsc --noEmit`, Playwright 1.65.2 with Chromium software WebGL and browser `OfflineAudioContext`.
- **Target Platform**: Next.js web app on Cloudflare Workers through OpenNext; browsers with WebGL/Web Audio and CSS fallback when WebGL is unavailable.
- **Project Type**: Single Next.js App Router web application (frontend plus existing API routes), existing `components/`, `app/lib/`, `tests/visual/`, `specs/`.
- **Performance Goals**: Preserve 2.2 MP pixel budget, 3× DPR cap, surface-aware density ladder, full-detail scene and constrained tier; no new render pass or audio system; production build strictly < 495 MiB.
- **Constraints**: 12 s celebration, 34-leaf arrival with rest/hold/breeze, palettes, thresholds, layout, animation, 16-key/17-file sound architecture, no new preloader/renderer/audio/dependencies; no physical GPU/phone/speakers in this environment.
- **Scale/Scope**: One Lucky Meter scene, 16 sound keys, 8 touched source modules, existing Vitest/Playwright suites extended, 5 new trimmed WAV derivatives (about 1.28 MB total).

## Constitution Check

- Single source of truth: pointer pose lives in `METER_LAYOUT.pointer`; cue layers/timing in `event-audio.js` and `firework-finale.js`; shard weights in `shard-plan.json`; audio sources in the existing docs file.
- Verify before acting: existing tests were run before and after changes; measurements came from the production map and shipped assets.
- Implementation sequence: specify → plan → tasks → implement completed for this feature; tasks checklist records each step.
- Protect core systems: existing Three renderer, cosmic engine, Howler graph, resource-readiness hub and density architecture are extended, not replaced. No protected governance or config files changed.
- Resource conservation: five trimmed derivatives are smaller than their long source tails' full use; no new dependency; build measured against the 495 MiB cap.

## Project Structure

### Documentation (this feature)

```text
specs/310-lucky-meter-pointer-render-audio-sync/
├── spec.md
├── plan.md
├── tasks.md
└── evidence/
    ├── preview-meteor.wav
    ├── preview-lightning.wav
    └── preview-fireworks.wav
```

### Source Code (repository root)

```text
app/lib/graphics/materials.js                     # finish tuning
app/lib/lucky-meter/meter-layout.js               # pointer layout fields
app/lib/lucky-meter/meter-scene.js                # pointer assembly, lighting, shaders, selection
app/lib/lucky-meter/instrument-prototype.js       # uses layout pointer pose
app/lib/lucky-meter/audio.js                      # 16-key sound set with new/trimmed sources
app/lib/lucky-meter/event-audio.js                # cue layers, fades, thunder envelopes
app/lib/lucky-meter/firework-finale.js            # cue-lead comment only
components/DailyResonance.tsx                     # thunder duplicate guard (160 ms)
components/cosmic-event-engine.js                 # painted-frame cue dispatch + finale rocket launch
public/sounds/lucky-meter-*.wav                   # 5 trimmed derivatives (new)
public/sounds/lucky-meter-cinematic-audio-sources.md
__tests__/lucky-meter-*.test.js / .tsx            # unit/playback/delivery/renderer/stage coverage
__tests__/playwright-smart-scheduling.test.js     # new sound asset routing assertion
tests/visual/helpers/lucky-meter-state.ts         # celebration audio file list
tests/visual/lucky-meter-*.spec.ts                # audio-mix, A17 constrained, fallback, entry expectations
tests/visual/shard-plan.json                      # measured local upper bounds for changed specs
```

**Structure Decision**: Existing single Next.js app; all edits stay in the established Lucky Meter modules, tests and docs paths.

## Design decisions

### 1. Pointer and fallback

- `METER_LAYOUT.pointer` gains `leafScale: 0.2`, `leafPosition: [-0.92, -0.3, 0.24]`, `leafRotationDegrees: -45`, `leafTiltRadians: -0.1`. The leaf centre is on the 225° ray from the wheel centre `(0, 0.62)` at radius 1.30, outside the 1.06 rim; rotation −45° puts the leaf tip toward the selected chamber.
- `meter-scene.js` creates a `lucky-meter-pointer` group in `root` (sibling of the wheel group, so it never rotates): shared `buildPointerLeafGeometry` for `pointer-leaf` and `pointer-shadow`, six `pointer-vein-*` curves, curved `pointer-arm`, finial and collar using existing spout metals. The central decorative leaf is untouched.
- `instrument-prototype.js` consumes the same layout pose so prototype and production agree.
- `components/LuckyMeterStage.jsx` already renders the CSS fallback pointer, arm, wheel and vessel from CSS with `data-pointer="7.5"`; it is kept and verified in the fallback browser test.

### 2. Materials, lighting, glass and selected clarity

- `materials.js`: tune the existing finish map so polished gold is brighter with slight emissive, bronze/gasket deeper, red enamel/medallion/pointer/spout richer, without touching pinned `gold()`/`enamel()` values.
- `meter-scene.js`: contrast-focused environment panels with `environmentIntensity 1.0`; lower sheen and whiter alpha in full and reduced fill/glass shaders; stronger selected rim (`0.6 + rimGlow * 0.4`, idle pulse `0.58 ± 0.06`) and clearer non-selected rim (`0.14 + (1 - focus) * 0.06`); non-selected glass `uOpacity 0.84`; face light `1.85/1.55`. Tier geometry, density ladder, 2.2 MP budget and 3× cap are unchanged.

### 3. Sound set and derivatives

- Five mono 44.1 kHz 16-bit PCM WAV derivatives were rendered with Chromium `OfflineAudioContext` from shipped recordings (no synthesis, no new download): meteor whoosh, meteor sizzle, silver burst, red firework burst, willow crackle; trim ranges and fades are documented in `public/sounds/lucky-meter-cinematic-audio-sources.md`.
- `audio.js`: 16 keys, 17 files. Adds `meteorSizzle` and `meteorBurn`; maps `impactMeteor` → trimmed whoosh, `impactLightning` → `/sounds/electrical_arc.mp3`, `meteorBurn` → `mixkit-meteor.mp3`, `fireworkBurst`/`fireworkBurstAlt`/`willowCrackle` → trimmed WAVs; `mixkit-cinematic-impact.mp3` leaves the Lucky Meter set. Core 6 keys and celebration 10 files keep the existing fetch-after-commit split.
- Audio source doc records the 16-key/17-file set, edits, gains, fades and measured offline mix.

### 4. Cue map, thunder and painted-frame sync

- `event-audio.js`: meteor enter/impact/finale layers use whoosh + sizzle + burn with fades; meteor launches never reference `impactLightning`/thunder. Lightning uses immediate `electrical_arc.mp3` at 0.78 (finale 0.96). Thunders carry bounded fade envelopes at 0.26/0.18/0.32; silver burst is rate 1.22 volume 0.58; finale boom is `finaleBoom` 0.82 + slowed burst 0.72/0.26; willow 0.48; all 26 playable cue names are preserved.
- `DailyResonance.tsx`: remove the two-rumble cap and 2200 ms spacing; keep only a 160 ms duplicate guard and single finale guard so every strike gets its delayed thunder.
- `cosmic-event-engine.js`: import `FIREWORK_FINALE_CUE_LEAD_MS`, launch a visible bottom-centre finale rocket at the 520 ms lead emitting `firework-finale`, hold it until `finaleAt` then emit `finale-boom`; move plan beat spawning, queued cue dispatch (including thunders/crackle markers), finale launch and finale spawn into the painted-frame branch after `if (!paint.due) return` so sound follows the rendered frame. `firework-finale.js` timing helpers and schedule are unchanged.

### 5. Tests, visual QA and scheduling

- Extend `lucky-meter-audio-mix.spec.ts` into three desktop-only Playwright tests that render Meteor, Lightning and Fireworks mixes from the production `EVENT_CUE_LAYERS`, `LUCKY_METER_SOUND_SOURCES`, thunder helpers and crackle schedule with Chromium `OfflineAudioContext`, asserting peaks, RMS hierarchy, onsets, active ends, clipped sample count and post-stop tails.
- Extend pointer/renderer/layout/stage/playback/delivery/entry/welcome-voice/audio source tests across all three quality tiers. `lucky-meter-dimensional-renderers.test.js` adds the fixed-pointer suite (geometry, arm metal, 225° ray, stationary at all tiers, selected chamber alignment/emphasis, reduced shader); `lucky-meter-stage.test.jsx` checks fallback arm sharing the pointer anchor; `lucky-meter-daily-resonance-resume.spec.ts` checks the fallback arm is visible when WebGL is unavailable.
- `lucky-meter-a17-render-quality.spec.ts` adds a constrained 360×780 DPR 2 phone context (2 GB, 2 cores, Save-Data) proving live Three renderer, fixed pointer hook, 12 chambers, density ratio inside 0.95–2.1 per axis, and no overflow. The 3x test timeout is widened 30 s → 60 s for host software WebGL (47–50 s observed); assertions are unchanged.
- `tests/visual/impact-map.json` already routes `public/sounds/**`, `app/lib/lucky-meter/**`, `components/cosmic-event-engine.js` and `components/DailyResonance*` to the affected specs; no new spec file was added and the existing sound rule already reaches `lucky-meter-audio-mix.spec.ts`. `__tests__/playwright-smart-scheduling.test.js` now also asserts routing for `lucky-meter-firework-burst.wav` and `lucky-meter-meteor-whoosh.wav`.
- `shard-plan.json` records local upper bounds from the extended run: audio-mix 15,000 ms (3 tests: 3.3 + 4.0 + 2.9 s), A17 120,000 ms (3 tests: 50.5 + 35.2 + 32.1 s); scheduling test keeps the two-shard ratio below 1.1.

## Verification record

Recorded on 2026-12-16 in the local Freebuff workspace unless noted:

- TypeScript `pnpm exec tsc --noEmit`: PASS.
- Full Vitest (`pnpm exec vitest run --maxWorkers=8`): 163 files / 2,013 tests PASS, including updated Lucky Meter audio, playback/delivery, renderer, stage, layout, firework-finale, entry and scheduling coverage. Eight source-guard tests were updated to tolerate the Prettier/Tailwind class ordering now required for changed files, and two 14-key expectations were updated to 16 keys.
- Playwright `lucky-meter-audio-mix.spec.ts` (desktop): 3 passed (Meteor, Lightning, Fireworks) in 26.5 s on dev and 3 passed in 5.9 s against the production `next start` build.
- Playwright `lucky-meter-a17-render-quality.spec.ts` (desktop): 3 passed in 2.2 min on dev (50.5 s native density, 35.2 s live density change, 32.1 s constrained phone) after widening the 3x software-WebGL wait from 30 s to 60 s; assertions unchanged.
- Playwright fallback + production checks: CSS fallback test passed on dev (32.6 s); constrained-phone + CSS fallback passed on production (51.1 s total).
- Prettier: `--write` then `--check` PASS on all changed/added supported source and configuration files.
- Production build: `pnpm build` PASS; `.next` 401,809,408 bytes + `public` 36,831,969 bytes = 438,641,377 bytes (418.32 MiB including `.next/cache`; 90.64 MiB excluding the 343,597,396-byte cache), strictly below 495 MiB.
- `./freebuff-verify.sh --pre-submit` with `SPEC_KIT_BASE_REF=8fd10721de73204c816e13e98d3656de1ec59fca`: PASS (whitespace, Spec Kit gate, Python QA suites). The first attempt without the base ref failed only because local `origin/main` is stale and made historical specs 301–309 look changed; setting the actual base commit resolved it.
- OfflineAudioContext measurements: meteor pass 0.4386 / finale 0.7991; lightning strike 0.7057 / finale 0.7928 / full sequence 0.7928 with 0 clipped and tail RMS 0.00019; firework opening 0.4499 / finale 0.9245 / full 0.9245 with 0 clipped and tail RMS 0; finished active ends 1.85 s (lightning), 11.95 s (fireworks), no sound past 12 s.
- Audio previews: `evidence/preview-{meteor,lightning,fireworks}.wav`, 12.2 s stereo 48 kHz 16-bit, peaks 0.7991 / 0.7928 / 0.9245. Not auditioned by the agent (no audio output); subjective quality remains for owner review.
- Remaining final checks (full Vitest, `tsc --noEmit`, Prettier on changed supported files, production build size < 495 MiB, `./freebuff-verify.sh --pre-submit`, commit/push/PR) are recorded in the PR handoff after they run.
- Environment limits: no physical GPU, phone or speakers; screenshots used software WebGL and were reviewed in `/tmp` only; device hints and density are emulated. No claim is made about owner reference videos (not watched or heard).

## Complexity Tracking

No constitution violations. Existing renderer, preloader/readiness, audio graph and density architecture are preserved; the only added files are five trimmed WAV derivatives, the three audio previews and the Spec Kit feature artifacts.
