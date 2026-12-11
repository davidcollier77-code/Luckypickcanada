# Evidence — One Lucky Meter preparation (Spec 288)

**Date:** 2026-12-11

**Base:** `main` at `46e6807`

**Environment:** Next.js production build served with `pnpm start`, Chromium from the repository's
Playwright pin with the provisioned runtime libraries, software WebGL (SwiftShader). Browser
context for measurements: 360 × 780, DPR 3, mobile, touch, no CPU or network throttling.
No physical Galaxy A17 was attached.

## What was measured

A temporary probe (`probe.mjs`, deleted before hand-off) navigated the production build as a
first-time visitor, recorded every network request with a `performance.now()` timestamp, pressed
the homepage Lucky Meter call to action, and read the route's own readiness attributes after the
experience settled. The same probe visited `/lucky-meter` directly in a fresh context.

| Path | Baseline (before) | After |
| --- | --- | --- |
| Press → heavy requests start | ~421 ms (640 w sky, six cues, artwork) | ~321 ms (1400 w sky, six cues) |
| Press → artwork | ~421 ms, then a second request at ~846 ms | ~411 ms, one request |
| Press → route navigation | ~625 ms | ~504 ms |
| Press → `data-arrival-ready-ms` | 1,084 ms | 946–967 ms |
| Press → audio attribute | none existed | `data-audio-state="ready"` |
| Direct → audio request | ~828 ms (inside the load window) | ~1,423–1,749 ms (after `loadEventEnd`) |
| Direct → artwork | image ~990 ms + hub fetch ~1,675 ms | one hub fetch ~807 ms |
| Direct → `data-arrival-ready-ms` | 1,031 ms | 921–1,010 ms |

Observed after the change on the press path: the requested night-sky URL resolved to the 1400 w
candidate for the DPR-3 context (`naturalWidth` 360 CSS px is the rendered box; the URL and its
declared width carried the derivative), all six opening cues were requested once, the artwork was
requested once, and the route reported `renderer: three` with the complete scene.

The probe's first direct run reported `data-audio-state="idle"` after 15 s while all six cues had
been requested. A follow-up poll of the same build showed the attribute moving to `ready` by 2 s
and staying there; a second full probe run also reported `ready` on both paths. To remove any
dependence on a missed Howler event, `loadCue` now also settles from a 100 ms `state()` poll; it
never reports ready before Howler reports `loaded`.

## Automated checks

- `pnpm exec tsc --noEmit` — pass.
- `pnpm run test` — 150 files, 1,862 tests passed.
- `pnpm run build` — success. `.next` + `public` = 479,938,416 bytes (457.70 MiB), below the
  495 MiB cap. (Re-measured after the review repairs: 480,754,216 bytes, 458.48 MiB.)
- `CI=1 pnpm exec playwright test tests/visual/lucky-meter-arrival-entry.spec.ts` against that
  production build — 16 passed, 8 skipped (the two new checks own a desktop-only context), 0 flaky.
  The focused `--project=desktop` run passed 8/8. The two new checks are:
  - `prepares the phone derivative, one artwork and the real audio from the press`: press from the
    homepage at 360 × 780 DPR 3; asserts the base sky asset (the candidate set's 1400 w entry) is
    the requested and painted file, the 640 w derivative is never requested, every opening cue is
    requested from the press (not the route's load window), the artwork is requested exactly once,
    `data-audio-ready="true"` appears and the scene reports a final renderer. It waits for audio
    readiness and the renderer, not for the arrival gate: on a starved runner the gate sits behind
    the whole arrival choreography while the resources are already prepared, which made the first
    version flaky.
  - `does not start the opening audio inside the direct visit load window`: a direct visit records
    `PerformanceResourceTiming` for the cues, taps Start so the request set is deterministic on a
    constrained plan, waits for all six distinct opening-cue records (not just the first one), and
    asserts each `startTime` is after `navigation.loadEventEnd`.

## Review repairs

- An in-flight resource released during preparation is now retired, so the run cannot publish a
  READY snapshot for a payload that no longer exists; a late load is disposed at settle time.
- The READY shortcuts (single resource and cached experience snapshot) revalidate the responsive
  derivative, so a viewport or density increase prepares the wider file instead of returning the
  old record; the superseded Image is disposed before the new record replaces its key.
- Derivative widths use the declared source width (candidate or URL token); `naturalWidth` is only
  a fallback because the HTML Standard defines it in density-corrected CSS pixels.
- The `releaseLuckyMeterAudio` comment, `memory-bank/techContext.md` and the spec no longer claim a
  midnight release; the direct-visit check waits for all six opening cues.

## Specification and QA conflicts reported before merge

- Spec 217's audio preload policy ("opening six eager, celebration eight deferred") is replaced
  for the opening set by awaited hub preparation at the press. Celebration cues keep their
  Start-time loading. This is the intended change in the approved scope; no sound, volume, cue id,
  envelope or timing changed.
- Spec 187/189's image-reuse rule allowed any loaded derivative of an identity to satisfy a
  request. It is narrowed to exact URL or at-least-as-wide. This is the stale-readiness fix and is
  now FR-008 in this spec.
- The baseline's second artwork request came from the scene's `TextureLoader`. It is intentionally
  removed; the adapter's flipped bitmap keeps the texture and environment orientation identical.

## Not verified here

- No physical Galaxy A17, Mali-G68 frame time, first composite, thermal behaviour or Samsung
  Internet result. The 360 × 780 DPR-3 Chromium context verifies selection, single decode,
  readiness and renderer identity only.
- No audio output device. Readiness comes from real load/decode promises and observed requests;
  the mix was not audibly reviewed. The diff changes no source, volume, rate, cue id, delay, fade
  or sequence.
- PageSpeed 53 (2026-12-10) is the historical reference and was not reproduced here; no Lighthouse
  or PageSpeed score is claimed for this build.
