# Implementation Plan: Lucky Meter percentage-motion audio polish

**Branch**: `freebuff/lucky-meter-reading-motion-audio-313` | **Date**: 2026-12-17 | **Spec**: `specs/313-lucky-meter-percentage-motion-audio/spec.md`

**Input**: Feature specification from `specs/313-lucky-meter-percentage-motion-audio/spec.md`

## Summary

Keep the Spec 312 wheel, five milestone ticks, pour, vessel-full, departure and arrival identities, and fix the quiet valleys of the independent percentage display with one continuous glass/crystal motion layer. A 9.400 s mono 44.1 kHz 16-bit derivative is produced offline with Chromium `OfflineAudioContext` from the existing wine-glass tick recording (`lucky-meter-percentage-tick.wav`, Mixkit 2936). Dense, deterministic, band-limited overlapping grains create a warm resonance bed plus a delicate shimmer that follows the movement energy of the production percentage sampler; fades bring it in at 1,900 ms and settle it to zero by 11,300 ms. The production cue map adds `percentage-motion` at 1,900 ms, volume 0.13, with fade-in 260 ms and fade-out from +9,040 ms over 300 ms; the existing 60 ms stop slack stops the layer at exactly 11,300 ms. The five accent ticks and `number-depart` stay unchanged.

The sound set grows to 21 keys / 22 files (11 core keys / 12 files; constrained entry 13 keys; capable entry 21 keys; route opening 11 keys). `DailyResonance` starts the new cue in the existing 1,900 ms reading timer through `playEventCue`, with no new clock, scheduler, preloader or engine. Unit, component-lifecycle and production-map OfflineAudioContext tests are extended, conflicting inter-tick silence assertions are replaced by motion-continuity and accent assertions, and two owner-reviewable previews plus measurements document the result against Spec 312.

## Technical Context

- **Language/Version**: JavaScript/TypeScript, Next.js App Router, existing Node/pnpm workspace (current VM Node 24.22.1; package metadata unchanged).
- **Primary Dependencies**: Existing Howler.js / Web Audio, React, Playwright/Chromium, Vitest; no new dependency, engine, preloader, scheduler or service.
- **Storage**: Existing Local Storage meter state only; no new persistence. Previews and measurements in feature `evidence/`; intermediate renders in `/tmp`.
- **Testing**: Existing Vitest + Testing Library fake-timer suites; existing Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` OfflineAudioContext (48 kHz stereo) plus entry/visual audio-readiness tests.
- **Target Platform**: Existing constrained/entry-level mobile, capable mobile and desktop adaptive plans through the shared core audio scope and resource-readiness hub.
- **Project Type**: Single Next.js repository; audio derivatives in `public/sounds/`, pure audio data in `app/lib/lucky-meter/`, scheduling in `components/DailyResonance.tsx`.
- **Performance Goals**: One additional 0.83 MB (829,124 B) core WAV, gzip estimate grows by its real compressed size; no per-frame runtime DSP (asset rendered offline), one extra Howl playback at 1,900 ms and one fade/stop timer pair. Build stays far below 495 MiB.
- **Constraints**: Preserve all storyboard anchors and visuals; keep tick asset byte-identical; keep all celebration/arrival/message/dock cues and Meteor/Lightning/Fireworks behaviour unchanged; no global volume raise; no screenshot baseline changes; Prettier only on changed supported files.
- **Scale/Scope**: 1 new asset, updated source/runtime modules (`audio.js`, `event-audio.js`, `choreography.js`, `DailyResonance.tsx`, `experiences.js`), docs, 2 new evidence previews + measurements, existing test suites, Spec Kit artifacts, Memory Bank and one PR.

## Constitution Check

- **Single source of truth**: Storyboard owns stage timings; `choreography.js` owns derived cue schedule including the new `percentage-motion` entry at `PERCENTAGE_START_MS`; `event-audio.js` owns layer data; `audio.js` owns sources/scopes; `DailyResonance.tsx` remains the only scheduler/player owner.
- **Verify before acting**: Live merged code at `450e897` was inspected; the exact baseline silence windows and conflicting assertions were confirmed; asset candidate was rendered and measured before Spec Kit artifacts were written.
- **Sequence**: specify → plan → tasks → implement; artifacts and `.specify/feature.json` updated before repository code changes.
- **Protect core systems**: No changes to payment, auth, database, deployment, secrets, workflows, lockfile, dependencies, protected governance files or unrelated visual/audio code.
- **Resource conservation**: Reuse the shipped tick recording; commit only the new derivative and two owner-reviewable preview WAVs; keep temporary render scripts/stems outside committed evidence and remove temporary files.

## Project Structure

### Documentation (this feature)

```text
specs/313-lucky-meter-percentage-motion-audio/
├── spec.md
├── plan.md
├── tasks.md
├── checklists/
│   └── requirements.md
└── evidence/
    ├── preview-percentage-motion.wav
    ├── preview-reading-sequence.wav
    └── measurements.md
```

Spec 312 evidence under `specs/312-lucky-meter-instrument-audio-identities/` is preserved for baseline comparison and not edited.

### Source Code (repository root)

```text
public/sounds/lucky-meter-percentage-motion.wav          # new 9.400 s processed motion derivative
public/sounds/lucky-meter-instrument-audio-sources.md    # provenance, licence, processing, cue map, measurements link
public/sounds/lucky-meter-cinematic-audio-sources.md     # set summary 21 keys / 22 files, 11 opening keys
app/lib/lucky-meter/audio.js                             # percentageMotion source, 11 core keys / 12 files, 21 keys / 22 files
app/lib/lucky-meter/event-audio.js                       # percentage-motion layer, REVEAL_CUE_SOUNDS, 32 cues, envelope comments
app/lib/lucky-meter/choreography.js                      # schedule adds percentage-motion at PERCENTAGE_START_MS; five accents unchanged
components/DailyResonance.tsx                            # start percentage-motion in existing 1900 ms reading timer
app/lib/graphics/experiences.js                          # widest-scope real gzip byte estimate for 22 files
__tests__/lucky-meter-instrument-audio.test.js           # asset integrity/continuity/docs
__tests__/lucky-meter-event-audio.test.js                # cue map, envelope-to-window alignment, accents, departure, 32 cues
__tests__/lucky-meter-number-transfer.test.js            # 12-entry schedule and timing truth
__tests__/lucky-meter-event-audio-playback.test.jsx      # start/fade/stop timing, post-wheel continuation, lifecycle/failure
__tests__/lucky-meter-audio-delivery.test.js             # 21 keys / 22 files, core/celebration loads, failure
__tests__/lucky-meter-entry-audio.test.js                # capable 21 / constrained 13 / route 11 keys and file list
__tests__/lucky-meter-welcome-voice.test.js              # 21-key set outside voice
__tests__/arrival-breeze-audio.test.js                   # 21-key set note
__tests__/graphics-creative-workbench.test.js            # 21-key workbench allowlist
tests/visual/lucky-meter-audio-mix.spec.ts               # production map percentage-only/full mix motion & balance measurements
tests/visual/helpers/lucky-meter-state.ts                # OPENING_AUDIO adds motion path
tests/visual/lucky-meter-arrival-entry.spec.ts           # opening audio patterns and requested count 11
tests/visual/shard-plan.json                             # update only if audio-mix runtime changes materially
memory-bank/{activeContext,progress,techContext}.md      # durable verified facts
```

**Structure Decision**: Existing single Next.js app, existing Howler/Web Audio stack, existing cue map and OfflineAudioContext test file. No new runtime modules or parallel audio infrastructure.

## Design decisions

### 1. Processed motion derivative (asset from existing recording)

- **Source**: `/public/sounds/lucky-meter-percentage-tick.wav` (Mixkit 2936, Wine glass clink, existing derivative under Mixkit Sound Effects Free License). No new download or external recording.
- **Offline renderer**: Chromium `OfflineAudioContext` at 44.1 kHz mono, deterministic PRNG seed `0x5eed2936`, local PCM WAV encoder; no DSP library or runtime dependency. Temporary renderer stays outside committed artifacts.
- **Movement contour**: At 25 ms steps across the 9,400 ms storyboard window, compute mean absolute displayed percentage change from the production `sampleGenerationPercentage` over representative stored results 5, 31, 50, 75 and 100, normalize and lightly smooth. This makes the shimmer follow real production movement energy without tuning to one result.
- **Bed bus**: Tick grains of 0.24–0.34 s at playback rates 0.48–0.72, started every 74–104 ms, 190 Hz high-pass and 2.5 kHz low-pass, smooth sin² grain envelopes, slow 0.17 Hz gain evolution (0.82–0.98). Dense overlap prevents gaps throughout.
- **Shimmer bus**: Tick grains of 0.13–0.23 s at rates 0.88–1.28 every 72–118 ms, 850 Hz high-pass and 4.3 kHz low-pass; gain gently tracks movement energy but keeps a 42% floor so valleys never vanish. High-frequency filtering and low gains avoid piercing/harsh tones.
- **Master**: 220 ms fade-in, 540 ms fade-out to zero over the final 0.54 s, peak-normalized to 0.56. Candidate measurements: raw peak 0.0481/RMS 0.00866, normalized RMS 0.1008, crest factor 5.56; 50 ms body RMS 0.0598–0.1769 (p10 0.0748, p90 0.1319); no 50 ms bin below 0.02 from 0.3–8.8 s; internal longest below-threshold run ≤100 ms even at 0.03 asset threshold (0.0039 effective at gain 0.13). Final file: 829,124 B, 9.400 s, peak 0.560, RMS 0.10079, zero clipped samples; runtime measurements are in `evidence/measurements.md`.
- **Documentation**: Update `lucky-meter-instrument-audio-sources.md` with source/licence/processing/duration/peak/RMS/bytes, unchanged tick note, new cue map row and Spec 313 evidence reference. Update `lucky-meter-cinematic-audio-sources.md` to 21-key/22-file summary and 11 opening keys.

### 2. Cue map and timing

- `audio.js`: add `percentageMotion: { src: ['/sounds/lucky-meter-percentage-motion.wav'], volume: 0.8 }` after `percentageTick`; add `percentageMotion` to `CORE_SOUND_KEYS` after `percentageTick`; update comments/counts and `CUE_LOAD_TIMEOUT_MS` wording if needed.
- `event-audio.js`:
  - `'percentage-motion': [{ sound: 'percentageMotion', rate: 1, volume: 0.13, fadeInMs: 260, fadeOutAtMs: 9040, fadeOutMs: 300 }]`.
  - Rationale: start 1,900 ms; 60 ms stop slack in `playEventCue` gives fade from 10.940 s to 11.240 s and stop at 11.300 s exactly. Asset inner fade begins at +8.86 s (10.76 s overall), so combined decay is smooth and silent at the landing frame. Landing tick and pour then start cleanly.
  - Add `'percentageMotion'` to `REVEAL_CUE_SOUNDS`.
  - Update header comments to distinguish continuous percentage motion from the five punctuation ticks; leave all other cue layers, including `number-depart`, literally unchanged.
- `choreography.js`: add `{ cue: 'percentage-motion', atMs: PERCENTAGE_START_MS }` after `wheel-start` in `getRevealCueSchedule()`. Keep `getPercentageCueSchedule()` as the five accents (`percentage-peak/trough/rise/settle/land`). Update comments only.
- `DailyResonance.tsx`: in the existing `scheduleReading(..., PERCENTAGE_START_MS)` callback, call `playEventCue('wheel-start')` then `playEventCue('percentage-motion')`. No other scheduling/lifecycle code change: existing reading instance tracking, clearSequence, stopReadingAudio, hidden suppression and fade/stop timer handling cover the new layer through `REVEAL_CUE_SOUNDS` and layer envelopes.
- `experiences.js`: recompute `bytes` as sum of `zlib.gzipSync` sizes for `LUCKY_METER_AUDIO_FILES` (final estimate 4,313,415 B = 3,544,104 + 769,311 motion gzip).

### 3. Balance and measurement thresholds

- Motion layer volume 0.13 gives runtime peak ≈0.073 and body RMS ≈0.0131 (50 ms bins ≈0.0078–0.0230), clearly present above a 0.003 RMS presence threshold over 50 ms windows while staying far below wheel body 0.0687, pour body 0.0443 and arrival body 0.0900.
- Milestone accent standalone peaks remain 0.135–0.198 and body RMS 0.014–0.020; combined motion+accent preserves at least ~1.5× accent peak over motion peak and clear RMS separation. No tick layer volume or rate changes are planned; if final full-mix measurement reveals competition, adjust only the motion layer volume and document the measured reason rather than raising global or every cue level.
- Validate with OfflineAudioContext:
  - `measure()` extended with optional `gap` analysis: 50 ms RMS bins across a requested [start, end] interval, threshold and step; return longest contiguous below-threshold duration and gap location plus threshold. Reuse envelope machinery. Also add slices/windows as needed for motion-only and accent distinction.
  - `percentageMotionOnly` job: production cue layer at 1 s for easy measurement or at production 1.9 s. Prefer production timing [0..11.5 s] so ends align with storyboard. Windows: before start, early body, post-wheel body, settle fade, after settle; tail silent after 11.35; longest gap ≤0.4 s.
  - `percentageOnly` job: all `percentage-*` including motion at production times [1.9, 11.3]. Remove valley silence assertions; assert valleys (e.g. 4.95–6.20? careful peak tick active until ~5.02; use 5.4–6.2, 6.72–7.70, 8.2–9.9, 10.5–11.25) have RMS above 0.003 and peaks; assert each accent window RMS/peak exceeds valley motion; assert longest gap over [1.9, 11.3] ≤0.4 s using threshold 0.003; assert all 5 accent schedule times unchanged; total active end ~11.7, tail after 11.85 silent; peak <0.25, clipped 0.
  - `readingFull`: motion continues in `afterWheelGap` and `betweenTicks` above threshold; `longestGap` over [1.9, 11.3] ≤0.4 s; motion settled window e.g. [11.32, 11.35]? To prove no leak, `afterVesselGap` and `beforeArrival` stay <0.001; add `motionSettledGap`? At 11.3 pour starts so can't isolate motion from pour in full mix; motion-only/percentage-only settles; in full mix verify post-vessel/before-arrival silent and add motion-free comparison? Could assert `afterLandingSettle` not available. Better add `postSettleTail` job? `percentageMotionOnly` proves motion ends at 11.3. Full reading window `[11.32, 11.36]` has pour start so nonzero due pour; no isolated motion leak detectable separately, but percentageMotionOnly after 11.35 is zero. Document that.
  - `longestGap` threshold justification: 0.003 RMS ≈ -50.5 dBFS; capture windows under fade in/out unlikely >0.4; verify actual measured max gap.
  - Preserve all celebration tests and existing individual cue bounds; adjust percentage-only and full reading expectations only where motion makes old silence impossible. Keep wheelOnly unchanged (motion not included).
  - Record baseline vs new: before/after comparison uses Spec 312 evidence values (6.72–7.70 RMS 0 → new; 8.20–9.90 RMS 0 → new; existing full peak 0.4124 unchangedish, new peak etc).

### 4. Preview and evidence

- Render two 48 kHz stereo 16-bit WAV files with the production cue map loaded through the same Vite/production modules and Chromium OfflineAudioContext:
  - `preview-percentage-motion.wav`: 11.8 s (0–11.8 s), motion layer + five accents at production schedule (includes pre-start silence and tail; comparable to old `preview-percentage-ticks.wav` montage).
  - `preview-reading-sequence.wav`: 20.2 s, same production schedule as Spec 312 complete sequence.
- Temporary renderer and stems (`/tmp`) are not committed. Only these two new WAVs added to 313 evidence; Spec 312 evidence preserved untouched.
- `evidence/measurements.md` records formats/bytes/peak/RMS/clipping, production window table, motion-only stats/gap analysis, accent distinction, full balance hierarchy, baseline comparison (quote Spec 312 zero gaps and peaks), adaptive tiers, preview comparison notes and limitations (no physical speakers/listening, no handset thermal test; automated only).

### 5. Tests and lifecycle additions

- Asset test: add 7th entry for motion with duration 9.4 s, exact bytes, Mixkit 2936 metadata; validate peak/RMS/no clipping; add continuity assertions (50 ms bin min >0.02 through 0.3–8.8 s, first/last 20 ms near zero, fade-out) and doc contains processing/provenance; update cinematic doc count assertion.
- Event audio test: cue count 32; `percentage-motion` layer exact; envelope endpoint check against `PERCENTAGE_END_MS` including 60 ms slack; `percentageMotion` source; `REVEAL_CUE_SOUNDS` has 7; milestone rates/volumes unchanged; number-depart unchanged; source docs counts.
- Schedule test: `READING_SCHEDULE` length 12 includes motion at 1,900; percentage accents unchanged; chronological order.
- Playback test: add `lucky-meter-percentage-motion.wav` to REVEAL_SOUNDS list; in storyboard test verify motion plays at 1,900 with rate 1, volume .13, fade-in 260, continues after wheel stop (no stop before 10.94), `fade(0.13,0,300,id)` at 10.94, stop at 11.30, no replay later; unloaded test asserts skipped and not retried; rollover/replacement/hidden/unmount tests assert motion fades/stops and no stale playback; add explicit test for delayed callbacks/gap? Existing tests cover overdue; ensure motion included in assertions. Add test where motion `play()` throws and tick/pour still play. Add reduced-motion test/assert motion not played (existing event test reduced motion loops eventSounds excluding reveal sounds; existing reading reduced motion maybe test elsewhere—check; add assertion in relevant component test if not present).
- Delivery/entry/workbench/welcome/arrival tests: update counts/lists to 21 keys / 22 files, 11 core, constrained 13, capable 21, route 11, core load files, sources; add balanced/high tier explicit entry check if not covered (currently capable/constrained). Verify all three adaptive tiers (`constrained`, `balanced`, `high` or actual tier names) include motion in core and prepare it; existing adaptive plan tiers likely low/high? Need inspect adaptive-performance tier names; test constrained variants + high. If repository uses tiers `entry`, `capable`, `high`? Existing test says `tier: 'high'` and constrained; user says three adaptive tiers; check `getAdaptivePlan` structure maybe tiers named constrained/balanced/capable? We'll inspect before final tests and add whatever actual tier plan names are (the visual test project names are desktop/mobile-390/mobile-412, but adaptive plans may tier high/balanced/constrained). We will verify actual `app/lib/adaptive-performance.js` tier vocabulary and cover all three.
- Visual helpers/arrival entry: add path, regex, count 11; verify selector test (existing `select-visual-specs` or unit test) selects audio-mix for changed lucky-meter files and public sounds; do not modify impact map unless needed (existing mapping covers both).
- Memory Bank records final verified facts.

## Verification and QA plan

- Prettier write/check on changed supported files only.
- Focused Vitest suites for lucky-meter instrument/event/playback/number-transfer/delivery/entry/welcome/arrival/workbench (and any other touched counts), then full Vitest if feasible.
- `pnpm exec tsc --noEmit` (or repo script) and repository verify.
- Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` on desktop project against running dev/prod server; focused `lucky-meter-daily-resonance` audio activation if practical; confirm audio-mix selection through impact map.
- Production build and measure `.next` + `public` strictly below 495 MiB; record exact size.
- `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73 ./freebuff-verify.sh --pre-submit` per PR requirements.
- Update Memory Bank, spec/plan/tasks/evidence; final diff review and PR submission per `PR_SUBMISSION.md` with exact required declarations, QA scope JSON, local vs PR-triggered PENDING results, limitations; one regular non-draft open unmerged PR against `main`.

## Verification record (2026-12-17)

- **Unit/component:** focused Vitest 9 files / 114 tests PASS (4.66 s); full Vitest 164 files / 2,042 tests PASS (82.21 s). `pnpm exec tsc --noEmit` PASS.
- **Formatting:** Prettier `--write` and `--check` PASS on every changed supported file.
- **Offline audio mix:** Playwright `tests/visual/lucky-meter-audio-mix.spec.ts` desktop on the production build PASS 4/4 (9.3 s; dev-server run also PASS 4/4 in 13.3 s). Motion-only body 0.0117–0.0148 RMS, percentage accents 0.0207–0.0254 RMS, longest below-0.003 RMS interval 0.25 s at the 11.05–11.30 s final fade (Spec 312 baseline 1.95 s at 8.00–9.95 s), zero clipped samples, full peak 0.4124, arrival 0.09001 > wheel 0.07007 > pour 0.04434 > vessel 0.02049 sustained RMS, landing+pour peak 0.2566, later-stage intentional gaps 0 RMS. Full table in `evidence/measurements.md`.
- **Visual selection:** `app/lib/lucky-meter/**` and `public/sounds/lucky-meter-percentage-motion.wav` select `lucky-meter-audio-mix.spec.ts`; the changed test path fails closed to all 24 specs; complete changed set selects all 24 including the cinematic suite. Existing impact map preserved; `tests/visual/shard-plan.json` unchanged because the 15,000 ms weight remains above both local runs.
- **Build:** `pnpm build` PASS. `.next` 453,601,979 B + `public` 38,557,795 B = 492,159,774 B (469.36 MiB including cache), strictly below the 495 MiB limit (519,045,120 B); `.next/dev` removed before measuring.
- **Evidence:** `preview-percentage-motion.wav` (11.8 s, 2,265,644 B, peak 0.1982, RMS 0.0140, 0 clipped) and `preview-reading-sequence.wav` (20.2 s, 3,878,444 B, peak 0.4124, RMS 0.0466, 0 clipped), 48 kHz stereo 16-bit; Spec 312 evidence preserved unchanged.
- **Repository pre-submit gate:** `SPEC_KIT_BASE_REF=450e89710c9744fe9f77aa922a903e9da620ec73 ./freebuff-verify.sh --pre-submit` PASS (exit 0): whitespace check, Spec Kit task-artifact gate and 445 Python QA-checker tests.
- **Limitations:** No physical speakers, headphones, microphones, real-handset thermal/audio-device check or subjective listening were available; automated renders and previews only. The owner video was unavailable, so written observations were used. PR-triggered checks remain pending after PR creation.
