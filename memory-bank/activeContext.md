# Active Context — The Lucky Meter arrives as one instrument (Spec 277)

**Updated:** 2026-12-07
**Base:** `main` at `e49479ad7a0c29bf3d575365566557e1451f6e6f`, the squash merge of PR #2132
(Spec 276).
**Task branch:** `freebuff/ed32cd41a1036d4c2ff98f46`
**Spec Kit feature:** `specs/277-lucky-meter-visual-refinement`
**PR:** opened after this record as one regular, non-draft PR against `main`; see GitHub for the
number and current head.

## Current task

The owner's phone screenshot showed the Lucky Meter's arrival and number transfer reading as
separate layers. Spec 277 makes the maple leaf consistent (both the 3D medallion and the CSS
fallback use the shared Canadian outline, and the fallback leaf now sits above the wheel's well
instead of disappearing into it), gives the entrance/instrument/breeze/Start presentation one
timeline, enlarges only the gold-framed colour plaque so all 48 names and seasons read at 320 px,
and turns the number's journey into a visible illuminated transfer from the cup to the receiving
plaque. The 48 colours, algorithms, Three.js/GPU architecture, twelve-chamber wheel, medallion flip
and audio, storyboard timings, reduced motion and breakpoints are preserved; no dependency or asset
was added.

## Implemented and verified

- `app/lib/lucky-meter/maple-clip.js` projects the shared `CANADIAN_MAPLE_OUTLINE` into a CSS
  `clip-path` polygon, so the fallback leaf and pointer use exactly the 3D silhouette. The
  outline is now the National Flag leaf's published 37-vertex polygon (the government vector,
  arc endpoints included), not a constructed ring: it has eleven points at five radii, four deep
  V cuts, shallow side shoulders, broad lower lobes and a narrow stem. The earlier 21-vertex
  notch ring read as a star however deep its notches were pulled. The fallback leaf's `z-index: 8`
  is what lifted it out of the wheel's inset dark well, which had hidden all but its spike tips.
- Rendered at 390×844 and 1440×900 in both the 3D medallion and the WebGL-disabled fallback, the
  leaf is recognizable as the flag leaf at normal viewing size; the deep notches, lower lobes and
  stem survive the extrusion, the gold rim and the enamel inlay.
- `app/lib/lucky-meter/storyboard.js` now owns `ARRIVAL_TIMELINE`; the CSS entrance/bloom durations
  and the Start slot's lift consume its custom properties, so one source times the introduction.
  Post-Start storyboard timings and reduced motion are unchanged.
- `app/lib/lucky-meter/meter-layout.js` enlarges the colour plaque to `1.44 × 0.42` at `y: -1.60`,
  with a two-line DOM name/chip + season layout in `LuckyMeterColourBar.module.css`. The bowl,
  stand and spout are untouched. The longest name (`Prairie Sunflower`) is whole at 320 px and no
  name collides with the chip or season at any tested width.
- `app/lib/lucky-meter/transfer-beam.js` owns the additive ribbon path, presence curve, head and
  fallback pose. The token plate, numeral field, halo and glow use `depthTest: false` with explicit
  render orders, so the flying numeral and its beam draw over the wheel; the seated numeral blends
  down to the DOM plaque's size and depth over the final 10 % of the flight.
- The second review pass over the review commit found that the first cap fix auto-ear-clipped
  the default 22-vertex ornament whenever the origin-fan test failed, changing the
  pointer/falling-leaf relief. `clipCap` is now strictly opt-in: the default ornament keeps its
  22-triangle fan (352 triangles total, one centre vertex per face), the medallion still uses the
  concave ear-clipped cap, and a regression test asserts the two default centre vertices.
- Focused review suites passed **82/82**; the full suite passed **138/138 files and 1,655 tests**;
  TypeScript was clean; `./freebuff-verify.sh --pre-submit` passed. A clean production build
  measured **405.00 MiB** (424,669,679 bytes for `.next` + `public`), strictly below 495 MiB.
- Playwright at 320×568, 390×844, 412×915, 820×1180, 844×390 landscape and 1440×900 passed with
  `renderer=three`: no horizontal overflow, no clipped name, no name/meta collision and the number
  panel present. A WebGL-disabled pass confirmed the fallback renderer and the shared polygon. The
  post-review production build was captured again at 390×844 and 1440×900: both pages used the
  Three.js medallion and restored at `data-number-landing="false"`; the captures are committed
  under `specs/277-lucky-meter-visual-refinement/evidence/`.
- The pre-Start front-enamel state was captured at 390×844 and 1440×900 with the Start control
  visible: `data-phase="idle"`, `data-leaf-exit="0.00"`, both renderers `three`, and no
  horizontal overflow. The red enamel and shortened upper veins read at full resolution. The
  literal `data-arrival="true"` window could not contain the Three.js face on this software host
  because renderer initialization completed after the 5.3 s arrival clock, including on a warm
  reload; the pre-Start welcome is the reachable production front state and is recorded as such.
- The ear-clipped blade and enamel caps were checked in isolation from oblique and side views and
  measured: the blade's front cap spans 0.060–0.103 in Z, with central cap triangles at
  0.070–0.098. The side profile curves and the cap reads domed rather than flat; the ear-clipped
  triangulation is visibly faceted compared with the smoother fanned default.
- Limitation: the original six-viewport Playwright pass and the slowed-clock transfer captures were
  taken before the review fixes. The post-review full-app captures cover 390×844 and 1440×900 only;
  the other four viewports were not re-run. Verification used software WebGL in headless Chromium,
  not a physical phone or iOS Safari.

## Open handoff

- The PR is regular, non-draft, open and unmerged for the owner. The six-category report and the
  PR-triggered workflows are for the owner to observe; no automated result is claimed locally.
- The four post-review captures (two restored-state and two pre-Start front-enamel) are committed
  under `specs/277-lucky-meter-visual-refinement/evidence/`; other screenshots from this run remain
  temporary `/tmp` review files, not repository assets. The evidence record is
  `specs/277-lucky-meter-visual-refinement/evidence.md`.

---

# Active Context — The Spark's dust writes with the pen (Spec 276)

**Updated:** 2026-12-06
**Base:** `main` at `1dccd88294053c27f50be8e52b137f6a9737f1e4`, the squash merge of PR #2131
(Spec 275).
**Task branch:** `freebuff/851578259f129238c4ad4e3d-spec-276`
**Spec Kit feature:** `specs/276-lucky-meter-spark-writing`
**PR:** #2132 (open, non-draft, unmerged)

## Current task

Spec 276 makes the existing dust visibly accompany the Spark and replaces the revealed glyph's
fade with a 300 ms golden clip wipe. The dust keeps its one `createParticleField` Points object,
seed 23 and authored 38/18 request; a runtime `DataTexture` soft sprite gives each mote a 5.5 CSS
px body, a lifted writing pose follows the pen, and the settled scene wakes for the writing window
and holds for 2.8 s. No message, typography, schedule, storage, selection or accessibility change.

## Implemented and verified

- The writer tick reveals every glyph whose absolute deadline has passed (one catch-up tick never
  completes the line), which fixed Visual QA shard 1/2: the 3.8 s line had been stretched past the
  assertion by a slow WebGL frame between glyph callbacks. The production build passes the
  previously failing resume test in 16.3 s and the whole resume spec 30/30 on all three projects.
- Focused 41 tests, the full 1,632-test Vitest suite, TypeScript, the pre-submission gate and the
  production build pass. The clean build measured 403.44 MiB; the 2026-12-06 rebuild measured
  448.84 MiB including the workspace build cache, both below 495 MiB.
- A clock-paused true-midpoint capture (glyph 32 of 63, field fully lifted) at 1440 × 900 and
  390 × 844 counted 30 of 32 distinct visible motes on desktop and 23 of 32 on phone, each 5–6 px
  with a peak warm delta of 136–209. The live field resolves to 32 motes on the balanced tier
  because the shared particle plan scales the authored 38/18 request to 46/32/10; this is recorded
  in `evidence.md`.
- A completed-line capture at the same sizes (glyph 63 of 63, `written`, cursor removed, flourish
  present, 2,768 ms of the 2.8 s dust hold remaining) counted 27 of 32 and 23 of 32 visible motes
  and confirmed the finished sentence reads at both sizes. No effect change was needed; the counts
  and capture paths are recorded in `evidence.md`.

## Open handoff

- PR #2132 remains regular, non-draft, open and unmerged for the owner. The follow-up commit and
  this description edit invalidate any approval digest computed for an earlier head; the owner
  must post the refreshed digests from the consolidated report.
- Application Verification, Spec Kit Gate, Validate OpenNext Repair, both Visual QA shards and the
  six-category report are pending on the current head; no automated result is claimed locally.

---

# Active Context — The Sky Answers (Spec 270)

**Updated:** 2026-12-05
**Base:** `main` at `5e90045205807cba04c007304ddada6c7a81e4a4`, the squash merge of PR #2125
(Spec 269). PR #2125 was handed over and then merged by the owner; Spec 270 follows it and is
rebased onto that `main` head.
**Task branch:** `freebuff/de975cee3a5a1fa1a3a9d487-spec-270`
**Spec Kit feature:** `specs/270-lucky-meter-sky-audio-scene`

## Current task

Spec 270 gives the written Spark a sky that answers the sound the visitor already hears. One new
lucky-meter module reuses the existing shared `createAudioReactive` envelope, writes four clamped CSS
custom properties on the finale and runs at most one animation frame while the Spark is `writing`. Two
new decorative layers — a star field and a low horizon glow — follow those properties with opacity and
transform only. No sound, player, analyser, renderer, asset or dependency is added, and the message,
timings, typography, flourish, storyboard, storage, selection and history remain unchanged.

The approved scope also includes the owner-authorized CSS-variable hooks in the protected
`app/globals.css`; the exact human-authorization declaration and the owner's
`/approve-protected-files <digest>` command are required before merge.

## Previous phase

Spec 269 makes the Little Spark survive a refresh: the writing's one wall-clock start is saved, the
Spark resumes at the exact revealed glyph from that start, an elapsed window completes once, a legacy
payload restarts once, and the genuine italic face is settled before the first glyph inside the
existing 1,300 ms start delay. Its PR #2125 is handed over and remains the base of Spec 270.

## Prior finale foundation

Spec 268 is the grand finale of the Lucky Meter refinement: warm illuminated italic gold writing in the
loaded display face, a still sky while the sentence is written, a drawn gold flourish and the
reduced-motion presentation. The thirty Little Sparks, their selection, daily history, punctuation
weighting and 3,800–5,200 ms window are frozen and only consumed by later phases.

## Browser verification of the current font (gate, done)

Measured in real Chromium against the production `https://luckypickcanada.ca/lucky-meter` before any
change:

- The finale renders in the loaded **Playfair Display** (`PlayfairDisplay-Regular`, `isCustomFont: true`);
  **no fallback to Iowan Old Style or Georgia**, so the family declaration was left alone.
- Of 25 Playfair faces, **0 are italic**; italic text rendered from `PlayfairDisplay-Regular` — a
  synthesised oblique.

The font fix was therefore limited to requesting the genuine italic cut in `app/fonts.js`; the built CSS
now registers 24 italic Playfair faces with real woff2 files. The new build's browser measurement could
not run (workspace loopback unreachable from the automation browser, preview host requires sign-in), and
`evidence.md` records that limitation.

## Implemented (Spec 270)

- `app/lib/lucky-meter/sky-audio-scene.js` exports the four hook names, a clamped writer/clearer
  and `createSkyAudioScene`: one idempotent frame loop over the existing shared envelope, with
  idempotent cancellation, reactive disposal, CSS cleanup and no-throw fallbacks. Reduced motion
  creates no reactive object and starts no loop; a missing or throwing analyser, a malformed value or
  an unavailable scheduler leaves the authored resting sky.
- `LuckyMeterSkyWriting` attaches the scene only while `state === 'writing'` and cleans it up on
  `written` or unmount. The decorative `__horizon` and `__stars` layers sit behind the sentence and
  are `aria-hidden`.
- The protected `app/globals.css` now has the four `0` defaults on `.lucky-sky-writing`, the two
  absolute and pointer-transparent layer rules, and both layers in the existing reduced-motion block.
- `__tests__/lucky-meter-sky-audio-scene.test.js` covers clamping/clearing, one-loop and frame
  cancellation, reduced motion, unavailable/throwing audio and a throwing envelope update. The
  existing sky-writing suite covers the decorative layers, mount/cleanup while writing, CSS defaults,
  absolute positioning and reduced-motion coverage.

## Verification (Spec 270)

- Focused scene + finale: 2 files, 24 tests passed.
- `pnpm exec tsc --noEmit`: clean.
- `pnpm run test`: 130 files, 1,580 tests passed.
- `SPEC_KIT_BASE_REF=8fa1a63a ./freebuff-verify.sh --pre-submit`: passed; it reported one
  `test-quality` advisory finding within its output.
- `pnpm build`: succeeded; combined `.next` + `public` measured 467,055,504 bytes = 445.42 MiB,
  strictly below 495 MiB. The build emitted one CSS optimisation warning about a generated
  `w-[var(<custom-property>)]` utility.
- Not run locally: Playwright/Visual QA and the PR-triggered checks; they remain CI/PR work, and no
  screenshot or baselines were inspected.

## Implemented (Spec 269)

- **Saved start.** The stored payload now carries `sparkStartedAt` at the existing version 1; a
  missing, corrupt, non-positive or another-day start loads as `null` and never drives the finale.
- **Exact resume.** `getSparkRevealedCountAt(schedule, elapsedMs)` maps the saved start onto the
  revealed glyph; the writer starts at that glyph, anchors the absolute schedule at the original
  start, and marks every already-written glyph `data-resumed="true"` with no entrance animation.
- **Completion once.** A saved start older than the whole 3,800–5,200 ms window finishes the Spark
  once, clears the start and docks Home. A legacy payload restarts once and records a start, so the
  next refresh resumes. Completion, a new reading and local midnight clear the start and the resumed
  elapsed time; a new reading saves `sparkStartedAt: null`.
- **Italic gate.** `canStartSparkNow` starts synchronously at the existing delay when the face is
  loaded or unsupported; otherwise `waitForSparkFont` waits at most 1,200 ms inside the delay and
  never throws.

## Verification (Spec 269)

- `pnpm exec vitest run __tests__/lucky-meter-spark-resume.test.js
  __tests__/lucky-meter-sky-writing.test.jsx __tests__/lucky-meter-storage.test.js
  __tests__/lucky-meter-cinematic-lifecycle.test.jsx` — 54 tests passed.
- `pnpm run test` — 129 files passed.
- `SPEC_KIT_BASE_REF=2727525a ./freebuff-verify.sh --pre-submit` — passed.
- `pnpm build` — succeeded; combined `.next` + `public` measured 445.02 MiB (466,633,975 bytes),
  strictly below 495 MiB.

Pending: the PR and its reviewer loop; CI's PR-triggered checks are not claimed as passed.

## Implemented (Spec 268, merged as #2124)

- **One sky-writing line declaration.** `.lucky-sky-writing__text` now holds the values that render today
  in the loaded family through `var(--font-playfair)`, at `clamp(1.05rem, 1.9vw, 1.42rem)` with a 1.55
  line-height. The larger display-scale trial was reverted after composition measurements showed overflow.
  The stale Cormorant duplicate is gone.
- **Written into still sky.** Every started word renders all its glyphs, revealed ones as
  `data-state="revealed"` and the rest as `data-state="pending"` with `visibility: hidden`, so the word's
  full box is reserved from its first glyph and no completed glyph can move. The finale exposes
  `data-revealed`, and the maple-leaf tip waits at the start of the line and then sits on the writing edge.
- **A short directional ink-in.** Each glyph arrives with 300 ms of opacity and `translateX`/`scaleX` from
  the writing edge, with no blur filter, while the storyboard's schedule and completion are untouched.
- **The closing stroke.** In the written state a decorative, unannounced gold flourish is drawn under the
  line; it is absolutely positioned so it adds no height to the finale or the meter, and it completes
  inside the existing 2,800 ms hold (160 ms delay + 1,000 ms), before Home and the countdown.
- **One reduced-motion block.** The sky-writing overrides now sit after every sky-writing base rule, so
  reduced motion actually presents the complete line and the complete flourish.
- **Sky Writing CSS cleanup.** The dead `__header`, `__rule`, `__label` and `__quote` rules and the
  stale duplicate `__text` are removed; `.lucky-sky-writing__ribbon` and the aurora/shaft layers are kept.

## Verification

With Node 26.14.0 and TypeScript 7.0.2:

- `pnpm exec vitest run __tests__/lucky-meter-sky-writing.test.jsx` — 14 passed.
- `pnpm run test` — 128 files, 1,560 tests passed.
- `pnpm exec tsc --noEmit` — clean.
- `SPEC_KIT_BASE_REF=62d55c89 ./freebuff-verify.sh --pre-submit` — passed; one pre-existing advisory
  focused-test finding in `__tests__/hero.test.js`, outside this diff.
- `pnpm run build` — succeeded; combined `.next` + `public` measured at 455.77 MiB (477,904,896 bytes),
  strictly below 495 MiB. The number includes this workspace's persistent build cache.

Not run locally: Playwright (CI Visual QA owns the layout, composition and rendered checks) and the new
build's browser platform-font measurement, for the reason above.

## Open handoff

- PR #2125 was handed over and squash-merged into `main` at `5e900452`; its history is not
  rewritten. Spec 270 follows it, targets `main`, and is rebased onto that merge.
- Spec 270 is implemented and locally verified; its regular, non-draft PR is the next handoff step.
  The PR must carry the exact human-authorization declaration for the approved protected CSS changes,
  and the owner's `/approve-protected-files <digest>` command remains mandatory before merge.
- Playwright/Visual QA and all PR-triggered GitHub Actions remain to be observed after PR creation.
  No screenshot, baseline, CI pass or owner approval is claimed locally.
- The merged #2124 branch and its history are not rewritten, and the 268/269 feature artifacts are
  not touched.

## Current work — Spec 271, PR 1 of the approved three

- Branch `freebuff/de975cee3a5a1fa1a3a9d487-spec-271` is based on `main` at `e3c6ada0`, the merged
  Spec 270 (PR #2126). PR 1 is implemented and locally verified; it targets `main` and does not
  rewrite the merged work.
- PR 1 changed only the `lucky-meter` registry flag, one precise impact-map rule, the live tuning seam
  in the existing scene module and finale, the development-only workbench preview and their tests. No
  protected file, route, asset, dependency or production visual changed.
- The first push's automated reviews were checked. Amazon Q Developer found no blocking defects;
  Pullfrog approved with two valid P2 findings, and both are repaired: the preview promotes the
  finale to `written`, and the workbench imports the scene module's own bands, default and
  normaliser. Every check was re-run afterwards.
- PR 1 was handed off and squash-merged into `main` at `7fc502a2` as PR #2127; its history is not
  rewritten. PR 2 now follows it on `main`, and PR 3 follows PR 2.
  Do not merge or approve any of them on the owner's behalf.

## Current work — Spec 272, PR 2 of the approved three

- Branch `freebuff/de975cee3a5a1fa1a3a9d487-spec-272` is based on `main` at `7fc502a2`, the squash
  merge of PR #2127 (Spec 271); it targets `main` and does not rewrite the merged Spec 270 or PR 1.
- The high-tier production meter resolves one quality with `getRenderQuality`, requests the existing
  `reactiveAudio` capability, binds the shared envelope to the twelve cells (level), the selected
  chamber's liquid (bass), the crystal vessel (level), the bounded motes (highs) and the tier rig
  (level and transient), publishes the values in `update` and releases the bindings in `dispose`. The
  balanced and constrained tiers are untouched; PR 3 adds them on the same bindings.
- The workbench's existing four sliders scale the meter's four bands through an optional
  `audioTuning` patch and `setAudioTuning`, and the existing Creative Workbench mounts the real
  `LuckyMeterStage` through a new `preview: 'lucky-meter-stage'` descriptor with the forced tier and
  reduced motion. The Spec 218 prototype descriptor is unchanged.
- Focused 68 tests, the full 1,596-test suite, TypeScript, the pre-submission gate and the build
  (445.89 MiB) pass. The development route was not opened in a browser; CI Visual QA owns rendered
  verification.
- Next: hand off the regular, non-draft PR 2 against `main` after reviewing the consolidated report.
  Do not merge or approve any PR on the owner's behalf.

## Current work — Spec 275, PR 1 of two

- Branch `freebuff/851578259f129238c4ad4e3d-spec-275` is based on `main` at `ef495a36`, the
  merged PR #2130 (Spec 274), and targets `main`.
- PR 1 of the owner's two-PR cinematic refinement. It gives the wheel one clock and a kinematic
  profile, replaces the flat centre cut-out with a Canadian 11-point medallion built from the
  shared relief machinery and a pure flip, and clears the numeral in front of the plate's real
  bevelled front face. New modules: `motion-time.js`, `medallion.js`, `number-token.js`.
- The external pointer leaf, the falling leaves, the tier contract, the storyboard, storage,
  selection and reduced motion are unchanged. PR 2 (Spark atmosphere, arrival breeze audio, audio
  refinements and the Workbench) follows only after PR 1's review cycle.

## Spec 273, PR 3 of the approved three

- Branch `freebuff/de975cee3a5a1fa1a3a9d487-spec-273` is based on the Spec 272 head `c28f550f`;
  it targets the Spec 272 branch and does not rewrite the merged work, PR 1 or PR 2.
- Every 3D tier now requests the same `reactiveAudio` plan and reuses PR 2's six bindings. One
  frozen `REACTIVE_TIER_SCALE` scales every multiplicative deviation: high stays exactly `1`,
  balanced is `0.82` and constrained `0.62`, so balanced keeps a fuller response and constrained a
  smaller, cheaper one. The constrained tier's material and shader reductions are untouched, and no
  node, loop, material, analyser or shader work is added.
- The identity default, the clamped shared normaliser, the Workbench tuning and disposal are
  unchanged from PR 2.
- Next: run the focused suites, TypeScript, the gate, the full suite and the build, then hand off
  the regular, non-draft PR 3 against the Spec 272 branch. Do not merge or approve any PR on the
  owner's behalf.
