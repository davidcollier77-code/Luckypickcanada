# Implementation Plan: Grounded Lucky Meter arrival and welcome voice

**Branch**: `freebuff/47412b5da96c912ab5031fe3` | **Date**: 2026-12-15 | **Spec**:
`specs/304-lucky-meter-grounded-arrival-voice/spec.md`

**Input**: Feature specification from `specs/304-lucky-meter-grounded-arrival-voice/spec.md`

## Summary

Replace the elevated side bands in the arrival composition with grounded foreground side
bands and remove the resting breath from the leaf sampler so every one of the 34 leaves is
still during the 2.8 s hold, while keeping the storyboard, depth variety and breeze motion
unchanged. Add a locally bundled prerecorded welcome voice (`Welcome to your Lucky Meter.`)
recorded offline with a permissively licensed neural voice, loaded lazily through the
existing Lucky Meter Howler module only on a committed homepage entry click and guarded by a
per-entry one-shot latch. `LuckyMeterEntryTransition` stays presentation-only; voice failures
are caught, never awaited by the hub, and cleaned up with the existing audio lifecycle.

## Technical Context

**Language/Version**: JavaScript/React 19/Next.js 16.5; TypeScript 7 for tests; Node.js 26.x;
pnpm 10.30.3 (repository toolchain).

**Primary Dependencies**: Existing `howler` 2.2.4 only. No new runtime dependency. Kokoro-82M
v1.0 / `kokoro-onnx` were used offline at authoring time to create the WAV asset; they are not
shipped or required at runtime.

**Storage**: None. Static voice asset in `public/sounds/`.

**Testing**: Vitest (`__tests__/lucky-meter-arrival-leaves.test.js`,
`__tests__/lucky-meter-arrival-canvas.test.jsx`, `__tests__/lucky-meter-entry-transition.test.jsx`,
new welcome-voice unit tests), Playwright (`tests/visual/lucky-meter-arrival-entry.spec.ts`),
TypeScript check, production build and build-size measurement.

**Target Platform**: Desktop and mobile browsers (Next.js app with Canvas 2D arrival layer and
Howler/Web Audio audio).

**Project Type**: Single Next.js application.

**Performance Goals**: Unchanged arrival frame budget; no timer/loop added. Voice asset 75 KB
loaded only on committed entry, decoded once, released with existing audio cleanup. No extra
payload or work on direct visits.

**Constraints**: Preserve 2.8 s hold/2.8 s breeze/Start timing; no new preloader, renderer,
animation clock, scheduler or audio player; do not alter checkers or approved baselines;
production build strictly below 495 MiB.

**Scale/Scope**: `arrival-leaves.js` composition/rest fix; `audio.js` + `entry-transition.js` +
HomePage/ResourceReadiness committed-voice trigger; new WAV asset and source/licence doc;
focused Vitest/Playwright extensions; Spec Kit and Memory Bank documentation.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Single source of truth**: PASS — Spec 304 artifacts and `.specify/feature.json` added; no
  protected governance files changed.
- **Verify before acting**: PASS — inspected arrival composition/renderer, entry press paths,
  audio set/lifecycle, existing tests and QA scope checker requirements before editing.
- **Protect core systems**: PASS — no payments, database, auth, hosting, deployment or secrets.
- **Resource conservation**: PASS — one 75,296-byte local WAV; no runtime dependency, remote
  service or paid usage.
- **Development workflow**: PASS — specify/plan/tasks/implement in order; target files in scope.
- **QA requirements**: PASS — existing tests/checkers/baselines preserved; new focused tests
  required by the request are added; final PR body declares the exact scope.
- **Preservation**: PASS — unchanged meter, Sky, wheel, palette, results, celebrations,
  navigation, existing audio cues/volumes and storyboard.
- **Build size**: PASS — +75 KB public asset and small JS changes; production build will be
  measured against 495 MiB.

## Inspection findings (baseline)

- `app/lib/lucky-meter/arrival-leaves.js` has `PILE_LAYERS` at `y = 0.682–0.93` (desktop) and
  `FLANK_BANDS` at `x = 0.035–0.12` / `0.88–0.965`, `y = 0.555–0.78`. With 34 leaves the last
  two indices select the flank bands (weights 7/9/9/7/2/2 over total 36), so outer leaves can
  start at `y` down to `0.555`, beside the meter body. On phones the existing `yRange` clamps
  to `0.72–0.975`.
- `sampleArrivalLeaf()` returns `x: baseX + breath * swayAmp` and
  `rotation: baseRotation + breath * 0.026` for `age <= 0`; `createArrivalLeaves` authors
  `swayAmp`, `swayPhase` and `breathSpeed`. The `swayPhase` also feeds the flight wobble and
  must be kept for the airborne phase.
- `LuckyMeterArrivalLeaves.jsx` paints the resting frame synchronously in `resize()` while the
  readiness gate hides it; the first visible frame is that canvas. It draws a soft ground pool
  at `y = 0.885`, contact shadows, depth-sorted leaves and gets `onBreeze` at `elapsed >=
  restMs`. No timing change is needed.
- Entry press: `HomePage` starts `beginLuckyMeterEntry({ trigger: 'homepage-cta' })` on
  pointerdown and click (with a `arrivalPressRef` guard that currently returns early on the
  click after pointerdown) and unlocks the shared audio context; `ResourceReadiness`'s
  delegated capture listeners start `beginLuckyMeterEntry({ trigger: 'homepage-link' })` on
  pointerdown and click for any same-origin `/lucky-meter` link on the homepage and cancel on
  pointer-up outside/pointercancel/contextmenu. `LuckyMeterEntryTransition.jsx` only renders
  the overlay; `entry-transition.js` owns state/generation.
- `app/lib/lucky-meter/audio.js` builds a 14-cue shared Howler set with `preload: false`,
  explicit `load`, readiness tracking and `releaseLuckyMeterAudio()` cleanup. Tests pin the 14
  keys/files; the welcome voice should not join `SOUND_SOURCES` or the hub-readiness wait so a
  voice failure cannot affect audio readiness or block the entry. `app/lib/audio.js` already
  provides `unlockAudioContext()` for gesture-time context resume.
- Existing Playwright configs run desktop `1440×900`, `mobile-390` `390×844` and `mobile-412`
  `412×915`; `360×780` checks create a custom viewport/context in the desktop project.
  Screenshots baseline files are not changed by this task.

## Phase 0 — Research

- Voice generation feasibility: local offline Kokoro-82M v1.0 (Apache-2.0) via `kokoro-onnx`
  was installed in `/tmp`, model/voices fetched from the `thewh1teagle/kokoro-onnx`
  `model-files-v1.0` release, and `af_heart` (top-graded American English female voice, grade A)
  was rendered at speed 0.90 for the exact text “Welcome to your Lucky Meter.” (1.568 s,
  24 kHz mono, 75,296 bytes, peak 0.72, RMS 0.1131). Vosk small English ASR transcribed it as
  “welcome to you're lucky meter” (homophone for “your”; brand words correct). Licensing:
  Kokoro-82M weights are Apache-2.0; full provenance and hashes are recorded in the public
  source doc. No approved voice recording existed in the repository.
- Leaf grounding: the bug is in authored starting coordinates, not animation timing, so the
  fix belongs in `arrival-leaves.js` data/comments and tests; no change to rest/lift timing.

## Phase 1 — Design

### 1. Grounded, stationary leaves

- Replace the elevated mound/flank placement with one foreground ground strip:
  `GROUND_FLOOR = 0.835`, `GROUND_CEILING = 0.955`. The mound layers use `y 0.835–0.865`,
  `0.855–0.89`, `0.88–0.92` and `0.9–0.94`; both flank bands use `y 0.845–0.93` with the
  existing `x` ranges, sizes `[24, 40]`, depths `[0.55, 0.9]` and weights `2`. Mobile keeps
  the same strip and scales leaf size by `0.68`. Every one of the 34 leaves now sits below
  the colour display and plaque around the meter base.
- In `createArrivalLeaves`, remove `swayAmp` and `breathSpeed`; keep `swayPhase` for the
  airborne wobble. Update header/layer/leaf comments so they state the pile is still until
  the breeze.
- In `sampleArrivalLeaf`, for `age <= 0` return exactly `{ x: baseX, y: baseY,
  rotation: baseRotation, scaleX: tilt, scaleY: 1, alpha: 1, visible: true, lifted: false,
  settled: true, progress: 0 }`. The airborne branch is unchanged (still uses `swayPhase` as
  a subtle wobble). No timing constants change.

### 2. Locally bundled welcome voice

- Asset: `public/sounds/lucky-meter-welcome-voice.wav`; source/licence doc:
  `public/sounds/lucky-meter-welcome-voice-sources.md`.
- `app/lib/lucky-meter/audio.js`:
  - Add constants `WELCOME_VOICE_URL = '/sounds/lucky-meter-welcome-voice.wav'` and
    `WELCOME_VOICE_VOLUME = 0.9`.
  - Keep the 14-cue `SOUND_SOURCES`/`LUCKY_METER_SOUND_KEYS`/`LUCKY_METER_AUDIO_FILES` and
    readiness scope unchanged. Add a lazily created welcome Howl owned by the same module and
    released by `releaseLuckyMeterAudio()`.
  - `playLuckyMeterWelcomeVoice()`: no-op on server; call `unlockAudioContext()` immediately
    from the click gesture (shared Howler context), ensure/load the Howl with `preload: false`
    and explicit `load()`, then on `load` call `stop(); play()` once. Catch import/load/play
    failures as `console.warn` and resolve `false`; never reject, never block or await in the
    entry transition. Use the existing module `generation` guard so a release during load
    cannot play an unloaded set. A single Howl is reused across entries; on load failure the
    cached promise resets so a later deliberate entry can retry.
  - `releaseLuckyMeterAudio()` stops/unloads the welcome Howl and clears its load/play state
    alongside the shared set.
  - Existing `prepareLuckyMeterAudio` / readiness behavior and 14-cue tests remain unchanged;
    the voice is intentionally not part of the hub's awaited audio resource so voice failure
    cannot fail or delay entry readiness.
- `app/lib/lucky-meter/entry-transition.js`:
  - Import `playLuckyMeterWelcomeVoice` and add `welcomeVoice` option to
    `beginLuckyMeterEntry({ trigger = 'press', welcomeVoice = false } = {})`.
  - Track `welcomeVoiceGeneration` (last entry generation that requested voice). When a new
    entry starts, generation increments; when `welcomeVoice` is true and the active entry has
    not yet played, set the latch to the current generation and fire
    `void playLuckyMeterWelcomeVoice()` without awaiting it. This makes repeated press
    reports for the same entry and component remounts silent, while a later deliberate entry
    (new generation) can play once again. No voice is requested when `welcomeVoice` is false
    (pointerdown, direct visits, existing callers/tests). Cancel/no-op leaves never play.
- Press wiring:
  - `app/homepage/HomePage.js`: `beginLuckMeterArrival(event)` passes
    `welcomeVoice: event?.type === 'click'` when starting the entry. Because the existing
    `arrivalPressRef` guard returns early on the click after pointerdown, allow that click to
    call `beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true })` once before
    returning (the entry-transition latch deduplicates against the delegated listener). The
    existing audio unlock remains.
  - `components/ResourceReadiness.jsx`: delegated `handleEntryPress` passes
    `welcomeVoice: event.type === 'click'`. Pointerdown still starts preparation only; click
    (including keyboard/programmatic activation) commits. `handleEntryPointerUp`,
    `pointercancel`, `contextmenu` cancellation paths are unchanged and never pass
    `welcomeVoice`.
- `LuckyMeterEntryTransition.jsx` is untouched (presentation-only); no new player, hook, timer
  or component effect is added.

### 3. Tests and QA coverage

- `__tests__/lucky-meter-arrival-leaves.test.js`: update composition bounds to grounded floor;
  assert all 34 leaves across `1440×900`, `390×844`, `412×915`, `360×780` and multiple random
  sequences satisfy grounded bounds; assert exact stationary hold pose at `0, 400, 1200,
  restMs - 1`; keep storyboard/breeze/clear coverage and check all leaves are gone by total.
- `__tests__/lucky-meter-arrival-canvas.test.jsx`: verify the first synchronous draw is
  resting, and optionally record canvas draw inputs to prove the first frame's leaf transforms
  equal the stationary pose (if practical without changing renderer interfaces). Keep
  existing cadence/breeze/visibility tests.
- `__tests__/lucky-meter-entry-transition.test.jsx`: mock the audio module, add tests for
  preload-free begin, committed `welcomeVoice` once per generation, duplicate click no-repeat,
  remount/rerender no-repeat, cancel/no-flag silence, and a new generation after end plays
  once again.
- New `__tests__/lucky-meter-welcome-voice.test.js`: mock `howler` and the site audio unlock;
  verify the same-module Howl source/volume/load-only preload, play once after load, failure
  (`loaderror`, import rejection, sync throw) resolves false without throwing, release unloads
  and invalidates pending load, and no call before play. Also verify the source/licence doc
  and WAV exist with required phrase metadata.
- `tests/visual/lucky-meter-arrival-entry.spec.ts`:
  - Add first-frame canvas pixel test across configured projects (desktop 1440×900,
    mobile-390 390×844, mobile-412 412×915) plus a custom 360×780 mobile context: every
    strong leaf pixel is below the `0.80` ground threshold, canvas has leaf pixels, no leaf
    pixels above the ground line; canvas pixels are identical during the hold; after the hold
    the topmost leaf pixels move upward as leaves lift, then the canvas clears and Start is
    reachable.
  - Update audio request regex in the press-preparation test to include the welcome voice so
    the test records it as part of entry audio.
  - Add voice Playwright tests (desktop project for runtime focus): instrument
    `AudioContext.decodeAudioData` + `AudioBufferSourceNode.start` to tag buffer byte lengths
    and record playback with overlay presence; assert committed CTA click produces exactly one
    voice-buffer start (75,296-byte WAV) while the overlay is visible and one voice
    request; hover/focus/cancelled press produce zero voice requests/starts and end the entry;
    direct `/lucky-meter` visit produces zero voice requests/starts; pressing Start produces no
    additional voice start; aborting/404ing the voice route does not block the overlay exit to
    ready and Start and leaves `data-audio-ready="true"`. Preserve the existing transition
    wording/exit assertions.
- Existing audio tests (entry scope, delivery, breeze, event playback) should remain green
  without changing expected 14-cue sets/readiness. Any required type/lint fixes stay in scope.

## Project Structure

```text
app/lib/lucky-meter/arrival-leaves.js       # grounded flank bands; stationary hold
app/lib/lucky-meter/audio.js                # lazy welcome Howl, play, failure-safe release
app/lib/lucky-meter/entry-transition.js     # committed welcomeVoice per-entry one-shot
app/homepage/HomePage.js                    # click commits welcomeVoice
components/ResourceReadiness.jsx            # click commits welcomeVoice
public/sounds/lucky-meter-welcome-voice.wav # locally bundled prerecorded voice
public/sounds/lucky-meter-welcome-voice-sources.md
__tests__/lucky-meter-arrival-leaves.test.js
__tests__/lucky-meter-arrival-canvas.test.jsx
__tests__/lucky-meter-entry-transition.test.jsx
__tests__/lucky-meter-welcome-voice.test.js
tests/visual/lucky-meter-arrival-entry.spec.ts
specs/304-lucky-meter-grounded-arrival-voice/{spec,plan,tasks}.md
specs/304-lucky-meter-grounded-arrival-voice/checklists/requirements.md
.specify/feature.json
memory-bank/{activeContext,techContext,progress}.md
```

## Re-check Constitution after design

All gates remain PASS: no added runtime dependency/player/preloader, presentation component
untouched, existing 14-cue audio scope and hub readiness preserved, baselines/checkers
unchanged, and the change is limited to the opening scene and welcome voice.

## Risk and mitigations

- **Voice autoplay policy**: the click calls `unlockAudioContext()` synchronously before the
  dynamic import/load awaits, using the shared Howler context. Preload/pointerdown calls never
  play. If the asset is still loading on a slow connection, playback starts once decoded; if
  the context refuses resume, the play is caught and silent without blocking the transition.
- **Double press reports**: HomePage's handler and `ResourceReadiness`'s capture listener both
  call `beginLuckyMeterEntry` on click. The generation-keyed latch in `entry-transition.js`
  ensures one call to the audio module per entry, and the audio module never plays before
  explicit `playLuckyMeterWelcomeVoice()`.
- **Visual balance**: all mound and flank leaves use the foreground ground strip
  (`0.835–0.955`). Visual checks at desktop, 390×844, 412×915 and 360×780 confirmed the strip
  sits below the instrument base; any future adjustment must stay inside the strip.
- **Asset licensing/quality**: documented source, licence, hashes, exact phrase, speed and
  processing; automated transcription check plus acoustic stats. If the owner requires a
  human-recorded voice or different voice, the asset is a single replaceable WAV with its
  source doc.
- **Node/pnpm environment**: Node v26.15.0 and pnpm 10.30.3 bootstrapped into `$HOME/.local`;
  `node_modules` installed from Lockfile. Generated `AGENTS.md`/`next-env.d.ts` changes from
  `next dev` must be reverted before commit.

## Verification plan

1. Focused Vitest: `lucky-meter-arrival-leaves`, `lucky-meter-arrival-canvas`,
   `lucky-meter-entry-transition`, new welcome voice, existing entry audio/delivery/breeze and
   arrival-entry-cover suites.
2. `pnpm exec tsc --noEmit`.
3. Focused Playwright spec:
   `pnpm exec playwright test tests/visual/lucky-meter-arrival-entry.spec.ts` (desktop +
   mobile projects; ensure custom 360×780 runs).
4. Production build `pnpm build`; measure `.next` + `public` size against 495 MiB.
5. `./freebuff-verify.sh --pre-submit` (after updating tasks/checklist and Memory Bank).
6. Final diff review, commit, push branch, open regular non-draft PR with required QA scope,
   Spec Kit, Library, Memory Bank and verification declarations; report actual results only.
