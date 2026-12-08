# Spec 282 evidence

## What was verified, and how

### Base precondition

- `git log --oneline --ancestry-path 3e4cc79..origin/main` contains `3e4cc79` "Enforce the shared
  frame cadence on high-refresh displays (Spec 281) (#2137)"; the PR's base was `main`.
- The branch starts at `origin/main` = `eb0deeb6d0eacc04a669a4a9378e278cc652d64d`. No implementation
  began before this check.

### Why the CTA felt unresponsive (measured, before the change)

- `navigator.connection` reported `downlink 1.55`, `rtt 100`, so the plan classified the link as
  moderate and the prefetch policy as `strong-intent`: hover correctly does not prefetch, and the
  delegated `pointerdown` handler fires the route prefetch immediately.
- Press → arrival canvas: **565 ms** desktop without hover, **1147 ms** desktop after a 400 ms hover,
  **707 ms** at 390 px, **1466 ms** at 412 px. The prefetch is not the defect; the route chunk set
  plus RSC and hydration are the wait, and nothing acknowledged the press.
- A route-level `loading.js` shell was written and measured. It never appeared: the route payload was
  already warm and the destination committed **256 ms** after the press, or **432 ms** with a 700 ms
  delay applied to the route's chunks and RSC. It was removed instead of shipped unverified.

### Press acknowledgment (after the change)

- Instrumented browser run with a hydrated homepage: `data-opening="true"` recorded on the pressed
  control, then the destination committed **256 ms** later.
- New Playwright spec passes on `desktop`, `mobile-390` and `mobile-412`: the press is recorded on the
  origin page, the arrival layer is `aria-hidden` and in `resting`/`lifting`, and Start is reached.
- The spec waits for React's `__reactProps` before pressing, because a press before hydration is a
  plain anchor navigation the client cannot acknowledge; that path still navigates normally.

### Arrival choreography

- Storyboard: hold **2800 ms**, breeze **2800 ms** (lift spread **900 ms**, per-leaf flight **1900 ms**),
  quiet beat **700 ms** → `ARRIVAL_TOTAL_MS` = **6300 ms**.
- Pure composition sampled at `t = 0`: every leaf is settled, `alpha = 1`, `y` equals its authored
  position, and no assembly/drop field exists. Late leaves stay settled while earlier ones are lifted.
- Fade: alpha is 1 until 52% of a leaf's flight and reaches 0 only at the end, monotonically.
- `getArrivalDurationMs` reports the longest leaf and is capped by the storyboard's gust window.

### Audio: does the breeze actually play?

Instrumented Chromium: wrapped `AudioContext`, counted `AudioBufferSourceNode.start` with buffer
durations and context state, and recorded audio requests. The default headless profile is treated as
constrained, so the plan deferred audio as designed (no requests, no context). With a capable, fast
profile and a press on the CTA:

- Audio requests included `/sounds/mixkit-cinematic-whoosh.mp3` alongside the existing opening cues.
- One `AudioContext` existed and was **running** (the press unlocked it).
- At the gust, two buffer sources started together: a **4.81 s** buffer (the slowed whoosh) and a
  **2.04 s** buffer (the leaf rustle), both on the running context.
- The zero-length `start` at press time is Howler's own silent unlock buffer, which its documentation
  describes as playing an empty buffer on the first interaction.

Reduced motion at 390 px, direct `/lucky-meter` load: `prefers-reduced-motion: reduce` matched, **no**
buffer started, **no** audio was requested, and Start became ready in **1254 ms** with the canvas
still resting.

### Shared cadence

- New jsdom suite drives the shared frame loop with a recording 2D context:
  - 90 callbacks at 11.11 ms → **30 paints**, equal to the plan's resolved `frameRate` and far below
    the 90 callbacks (previously the layer painted on every callback).
  - 60 callbacks at 16.67 ms → **30 paints**, again equal to the resolved plan rather than a hard-coded
    60.
  - Hidden tab: no paints while hidden, no completion, painting resumes after `visibilitychange`.
  - Unmount: no further paints and no listener errors; a late visibility event cannot restart work.
  - Reduced motion: exactly one static draw and **no frame requested at all**.
- The existing visibility/paused-elapsed and cleanup paths are preserved; the loop is the only
  scheduler.

### Tests and build

- Focused Vitest: arrival leaves **14**, arrival canvas **8**, breeze/unlock **7**, artifact guard
  **3**, audio delivery **6**, event audio **12**, event-cue playback **6**, transfer beam **5** — all
  passed. `tsc --noEmit` exit 0.
- Production build completed; `.next` + `public` = **473,716,700 bytes (451.77 MiB)**, below 495 MiB.

### Widget investigation (no change)

Checked: repository-wide references to `/widget/daily-meter` (only the dev route-graph test, the
accessibility monitor list and older spec documents), `sitemap.xml` (no widget entry), any `<iframe>`
in the repository (none), the embed snippet or integration documentation (none), and the response
framing policy. `next.config.mjs` sends `X-Frame-Options: SAMEORIGIN` and
`Content-Security-Policy: frame-ancestors 'self'` for the site, so a third-party site **cannot** frame
`/widget/daily-meter`; there is no same-origin embed of it either. No analytics or referrer data was
available to this environment. The route renders (HTTP 200) and is protected by the route-graph test,
but no credible evidence of external use exists, so no redesign was made and the main experience is
unaffected.

### Obsolete artifacts

- Both files were still tracked, referenced by nothing (`rg` over the whole repository returned no
  references outside Git metadata), and superseded by the applied `components/DailyResonance.tsx`.
- They were removed with `git rm`; a guard test asserts they are absent and that the unrelated
  `app/lucky-card-reveal.js.orig` is untouched.

## Commands actually run

- `corepack pnpm install --frozen-lockfile` (Node 24.22.1, repository pins 26.x).
- `corepack pnpm exec vitest run <focused files>` (results above).
- `corepack pnpm exec tsc --noEmit` → exit 0.
- `corepack pnpm build` → success; `du -sb .next public` → 473,716,700 bytes.
- `corepack pnpm exec playwright test tests/visual/lucky-meter-arrival-entry.spec.ts` → 3 passed.
- Instrumented Chromium probes for the press, the breeze, the route delay and reduced motion.

## Not verified, limitations and separate follow-up

- No physical 90/120 Hz phone was used. The cadence behaviour is verified against the shared loop and
  the resolved plan in jsdom; the device-level paint counts in Spec 281's evidence remain the
  high-refresh reference.
- The breeze is gated by `allowSpeculativeAudio`, so a constrained or Save-Data visitor gets the
  visual arrival with no sound. That is the intended graceful fallback, not a failure.
- The autoplay policy cannot be observed as a real user gesture in a headless run; the unlock path is
  covered by unit tests with a mocked suspended context, and the browser run confirms the context is
  running after the press.
- No third-party widget usage can be established from the repository; if the owner later provides
  embed/referrer evidence, the compact redesign should be its own task.
- PR-triggered checks (full Vitest, Visual QA, CodeQL, OpenNext) run in GitHub Actions after creation
  and are not claimed here.

## Post-submission review follow-up

Five inline findings were reported by the PR reviewers. Each was reproduced against the code before
it was changed; none was accepted on the reviewer's word alone.

| Finding | Verdict | Change |
| --- | --- | --- |
| `unlockAudioContext` cached a resolved `true` forever, so a context the browser suspended again was never resumed | Confirmed | No attempt is cached; simultaneous presses still share one in-flight attempt, and each later press re-reads `Howler.ctx.state` and resumes when needed. |
| The helper resolved `false` when Howler had not created its context yet, losing a press that wins the race against the first `Howl` | Confirmed — Howler 2.2.4 creates `Howler.ctx` in `setupAudioContext()`, reached from `Howl`, `Howler.volume()` and `Howler.mute()` | A missing context is set up inside the same gesture through Howler's public `Howler.volume()` getter, then resumed. |
| `beginLuckMeterArrival` ran for both `pointerdown` and `click`, flushing twice per mouse press | Confirmed | A press ref acknowledges once; the handler stays on both events so keyboard activation still acknowledges. |
| A modified or secondary press (Ctrl/Cmd-click, middle button) left the CTA pressed and `aria-busy` on a page that never navigated | Confirmed | Modified and secondary activations return before any state change, and `pointercancel` releases the pressed state. |
| After completion, hiding and showing the tab restarted the frame loop against the detached canvas | Confirmed | The frame and visibility guards also check `cleared`; pause and resume during the introduction are unchanged. |

The changed-code advisory about the `howler` module mock in `__tests__/arrival-breeze-audio.test.js`
was also addressed: the file now calls `vi.doUnmock('howler')` in `afterAll`.

Post-fix verification: full Vitest **142 files / 1,768 tests passed**, `tsc --noEmit` exit 0,
production build succeeded, `.next` + `public` = **474,486,821 bytes (452.51 MiB)**, and the entry
spec passed 3/3 on desktop, 390 px and 412 px.
