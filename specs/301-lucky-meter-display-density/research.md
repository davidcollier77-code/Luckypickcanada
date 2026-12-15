# Research: Detecting a live display-density change

**Feature**: `specs/301-lucky-meter-display-density/spec.md`

**Date**: 2026-12-15

This note records the browser facts that shape the plan. Sources are listed at the end. The
repository behaviour was inspected in `app/lib/graphics/stage.js` and
`app/lib/lucky-meter/meter-scene.js`.

## Question

Which browser events and APIs reliably report a change in effective display density when the
canvas CSS size stays the same, and which cases does a content-box `ResizeObserver` miss?

## Findings

### 1. ResizeObserver alone is not a density signal

- `ResizeObserver` with the default (or `content-box`) option reports the element's CSS content box.
  A DPR change does not change that box, so no callback is delivered.
- `ResizeObserver` with `box: 'device-pixel-content-box'` reports the content box in device pixels
  and **does** change when the zoom level changes, provided the element's device-pixel size
  actually changes. It is supported in Chromium 84+ and Firefox 108+, but **not in Safari**; the
  option throws where unsupported and must be feature-detected.
- For the meter, the CSS stage is capped (432, 480 or 544 px), so a zoom or monitor change often
  leaves the CSS box exactly the same. That is the failure the feature must close.

### 2. `window.resize` is a broad but not universal density signal

- Browser zoom changes the layout viewport and fires `window.resize` in Chromium and Firefox.
- A window move between monitors, and an operating-system scale change, usually fire `resize` in
  Chromium; Safari and Firefox behaviour must be confirmed on physical machines.
- This repository does not listen to `window.resize` when `ResizeObserver` exists, so today even a
  fired resize does not reach `handleResize`.
- A window resize also fires when nothing relevant changed, so the handler must keep its current
  equality check.

### 3. The resolution media query is the documented DPR-change signal

- MDN documents `matchMedia('(resolution: <devicePixelRatio>dppx)')` plus a `change` listener as
  the way to observe a DPR change, for example after dragging a window to another display.
- The query matches one exact ratio, so it must be **re-armed after every change**; a single
  listener catches only the first transition.
- Safari 26.4 fixed `devicePixelRatio` changing on page zoom, but WebKit still has an open bug
  (317839) where `(resolution: dppx)` media queries do not update on zoom. Safari therefore needs
  the window-resize path as its primary zoom signal.
- Older Safari versions did not change `devicePixelRatio` on page zoom at all; in that case there
  is no density change to detect, and the page simply magnifies.

### 4. Pinch zoom is not a density change

MDN states that pinch-zooming does not change `devicePixelRatio`: it magnifies the page without
changing the size of a CSS pixel. `visualViewport.scale` changes, but the CSS-to-device-pixel
ratio does not, so the drawing buffer must not change. Listening to `visualViewport` would add
noise without a correct action.

### 5. Lifecycle re-checks are cheap safety nets

- `visibilitychange` and `pageshow` (`event.persisted`) cover a density change while the tab was
  hidden and a back/forward-cache restore, where resize signals can be missed.
- `fullscreenchange` and `orientationchange` cover transitions that do not always change the
  stage's CSS box.
- `focus` and `pointerdown` are a final, low-cost check: read the ratio once and re-measure only if
  it differs from the last measured value. This catches a missed monitor move on the visitor's
  next interaction without polling.
- None of these may measure a canvas whose rectangle is zero. Hidden or detached layout must be a
  no-op, not a 1 × 1 buffer.

### 6. Automation cannot prove the real signal

- A Chromium DevTools Protocol `Emulation.setDeviceMetricsOverride` DPR change has been reported to
  fire no JavaScript event at all (no `resize`, no `matchMedia` change, no `ResizeObserver`
  callback) in Chromium 158.
- Playwright can create a context at a fixed DPR, but it cannot change a live page's real DPR
  through a supported API.
- Therefore an automated test can prove that the code reacts to the event contract (by defining
  the ratio and dispatching the event), but it cannot prove that a given browser emits the event.
  Physical verification on real monitors, zoom levels and OS scales is required and must be
  reported honestly.

## Decision

Use a layered watcher in the shared stage, in this order:

1. `ResizeObserver` on the canvas with `device-pixel-content-box` where supported, and a
   content-box observer alongside it. The first gives an exact device-pixel change signal; the
   second preserves the current CSS-size behaviour and Safari support.
2. `window.resize`, always registered (not only when `ResizeObserver` is absent).
3. `matchMedia('(resolution: <dpr>dppx)')` with a re-armed `change` listener.
4. `visibilitychange`, `pageshow`, `fullscreenchange`, `orientationchange` re-checks.
5. A ratio comparison on `focus` and `pointerdown` as the last-resort check.

Every path calls the same idempotent measurement. Only the drawing-buffer density changes; the
quality tier is resolved once at creation and is never re-resolved.

## Alternatives considered

- **Polling `window.devicePixelRatio` every frame or on a timer.** Rejected: adds per-frame work,
  conflicts with the no-polling and frame-budget rules, and would measure during hidden or
  throttled periods.
- **Watching only `visualViewport`.** Rejected: pinch zoom does not change density, and it does not
  cover monitor moves.
- **Recreating the scene or reloading on a density change.** Rejected: it would reset the clock,
  retime the reveal, re-download assets and lose the complete experience.
- **Watching `screen.width`/`screen.height` or the user agent.** Rejected: advertised resolution
  and device identity do not describe the effective CSS-to-device-pixel ratio.
- **Adding a new renderer or a second stage.** Rejected: the repository has one shared stage and
  one meter scene; the fix belongs in the existing surface.

## Sources

- MDN, `Window.devicePixelRatio`: page zoom changes the value; pinch zoom does not; use
  `matchMedia('(resolution: …dppx)')` to observe display changes.
  https://developer.mozilla.org/en-US/docs/Web/API/Window/devicePixelRatio
- MDN, WebGL best practices, "ResizeObserver and 'device-pixel-content-box'".
  https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- MDN browser-compat-data, `ResizeObserverEntry.devicePixelContentBoxSize`: Chrome 84, Firefox 108,
  no Safari entry.
  https://github.com/mdn/browser-compat-data/blob/main/api/ResizeObserverEntry.json
- MDN browser-compat-data, `Window.devicePixelRatio`: Safari 26.4 is the first version that changes
  the value on page zoom.
  https://github.com/mdn/browser-compat-data/blob/main/api/Window.json
- MDN browser-compat-data issue 31039: Safari 26.4 zoom fix; WebKit bug 317839 for resolution media
  queries not updating on zoom.
  https://github.com/mdn/browser-compat-data/issues/31039
- WebKit bug 317839.
  https://bugs.webkit.org/show_bug.cgi?id=317839
- Reported live-DPR canvas staleness and CDP emulation behaviour (Chromium 158, Firefox 161,
  WebKit 27.2).
  https://github.com/anomalyco/rune/issues/4722
- Stack Overflow, `window.devicePixelRatio` change listener: the re-armed resolution query.
  https://stackoverflow.com/questions/28905420/window-devicepixelratio-change-listener
