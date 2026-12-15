/**
 * Watches the effective display density of a measured render surface.
 *
 * A content-box `ResizeObserver` reports the canvas CSS box. Browser zoom, an
 * OS display-scale change, a window move between monitors and some fullscreen
 * transitions change the effective device pixel ratio without changing that
 * box, so the observer alone cannot see them. This module forwards every
 * browser signal that can carry a density change to one caller measurement.
 *
 * It never fits, allocates or draws. The caller decides the density from the
 * live ratio and the measured surface, and an unchanged measurement stays a
 * no-op there. Nothing is polled: every source is an event or an observer.
 *
 * Supported signals:
 *   - `ResizeObserver` with `device-pixel-content-box` where the browser
 *     supports it, plus a content-box observer for CSS size and Safari;
 *   - `window.resize`;
 *   - the re-armed `(resolution: <dpr>dppx)` media query;
 *   - visibility, bfcache, fullscreen and orientation changes;
 *   - a ratio comparison on focus and pointerdown as the last-resort check.
 *
 * Every listener is removed by `stop()`, and no callback runs afterwards.
 */

const RESOLUTION_QUERY = (ratio) => `(resolution: ${ratio}dppx)`;

/**
 * Reads a usable device pixel ratio. A missing, zero or non-finite value keeps
 * the 1x floor the capability layer already applies.
 *
 * @param {Window|null|undefined} windowObject
 * @returns {number}
 */
function readDevicePixelRatio(windowObject) {
  const value = Number(windowObject?.devicePixelRatio);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * @param {EventTarget|null|undefined} target
 * @param {string} type
 * @param {EventListener} handler
 * @param {AddEventListenerOptions|boolean} [options]
 * @returns {boolean} Whether the listener was installed.
 */
function addListener(target, type, handler, options) {
  if (!target || typeof target.addEventListener !== 'function') return false;
  try {
    target.addEventListener(type, handler, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {EventTarget|null|undefined} target
 * @param {string} type
 * @param {EventListener} handler
 * @param {AddEventListenerOptions|boolean} [options]
 */
function removeListener(target, type, handler, options) {
  if (!target || typeof target.removeEventListener !== 'function') return;
  try {
    target.removeEventListener(type, handler, options);
  } catch {
    // A removed or closed target is already clean.
  }
}

/**
 * Starts a live-density watcher for one canvas.
 *
 * @param {{
 *   windowObject?: Window|null,
 *   documentObject?: Document|null,
 *   target?: HTMLElement|null,
 *   onMeasure?: (() => boolean|void)|null,
 * }} [options]
 * @returns {() => void} Idempotent stop function.
 */
export function watchSurfaceDensity({
  windowObject = typeof window !== 'undefined' ? window : null,
  documentObject = typeof document !== 'undefined' ? document : null,
  target = null,
  onMeasure = null,
} = {}) {
  if (!target || typeof onMeasure !== 'function') return () => {};
  if (!windowObject && !documentObject) return () => {};

  let stopped = false;
  let mediaQuery = null;
  let mediaHandler = null;
  let armedRatio = null;
  let deviceObserver = null;
  let contentObserver = null;
  let lastMeasuredRatio = readDevicePixelRatio(windowObject);
  let skippedMeasurement = false;
  /** @type {Array<() => void>} */
  const cleanups = [];

  function notify() {
    if (stopped) return;
    lastMeasuredRatio = readDevicePixelRatio(windowObject);
    // A caller returns false when it could not measure (for example a hidden
    // canvas). Keep the gesture retry armed until a measurement succeeds.
    skippedMeasurement = onMeasure() === false;
  }

  /**
   * The query matches one exact ratio, so it must be replaced after every
   * change. Arming also happens on any other signal, which covers engines that
   * update the ratio without firing the query (Safari on page zoom).
   */
  function armResolutionQuery() {
    if (stopped || typeof windowObject?.matchMedia !== 'function') return;
    const ratio = readDevicePixelRatio(windowObject);
    if (mediaQuery && armedRatio === ratio) return;

    if (mediaQuery && mediaHandler) {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', mediaHandler);
      } else if (typeof mediaQuery.removeListener === 'function') {
        mediaQuery.removeListener(mediaHandler);
      }
    }
    mediaQuery = null;
    mediaHandler = null;
    armedRatio = null;

    let query = null;
    try {
      query = windowObject.matchMedia(RESOLUTION_QUERY(ratio));
    } catch {
      return;
    }
    if (!query) return;

    const handler = () => {
      // The ratio already changed. Re-arm for the new value before the caller
      // measures, so one listener covers every later change too.
      armResolutionQuery();
      notify();
    };

    try {
      if (typeof query.addEventListener === 'function') {
        query.addEventListener('change', handler);
      } else if (typeof query.addListener === 'function') {
        query.addListener(handler);
      } else {
        return;
      }
    } catch {
      return;
    }

    mediaQuery = query;
    mediaHandler = handler;
    armedRatio = ratio;
  }

  function handleSignal() {
    armResolutionQuery();
    notify();
  }

  /**
   * A layout read on every pointer or focus event would be wasteful. The last
   * resort reads one number and measures only when it changed, or when an
   * earlier hidden-canvas measurement was skipped and still needs a retry.
   */
  function handleGesture() {
    if (stopped) return;
    if (
      !skippedMeasurement &&
      readDevicePixelRatio(windowObject) === lastMeasuredRatio
    ) {
      return;
    }
    handleSignal();
  }

  function bind(scope, type, handler, options) {
    if (!addListener(scope, type, handler, options)) return;
    cleanups.push(() => removeListener(scope, type, handler, options));
  }

  const ResizeObserverCtor =
    windowObject?.ResizeObserver ??
    (typeof ResizeObserver === 'function' ? ResizeObserver : null);

  if (typeof ResizeObserverCtor === 'function') {
    // The device-pixel box is the exact signal for a density change. Safari
    // does not support the option and throws, so the content box below remains
    // the safe fallback.
    try {
      deviceObserver = new ResizeObserverCtor(handleSignal);
      try {
        deviceObserver.observe(target, { box: 'device-pixel-content-box' });
      } catch {
        deviceObserver.disconnect();
        deviceObserver = null;
      }
    } catch {
      deviceObserver = null;
    }

    try {
      contentObserver = new ResizeObserverCtor(handleSignal);
      contentObserver.observe(target);
    } catch {
      contentObserver = null;
    }
  }

  bind(windowObject, 'resize', handleSignal);
  bind(windowObject, 'pageshow', handleSignal);
  bind(windowObject, 'orientationchange', handleSignal);
  bind(windowObject, 'focus', handleGesture);
  bind(windowObject, 'pointerdown', handleGesture, { passive: true });
  bind(documentObject, 'visibilitychange', handleSignal);
  bind(documentObject, 'fullscreenchange', handleSignal);

  armResolutionQuery();

  return function stop() {
    if (stopped) return;
    stopped = true;

    for (const dispose of cleanups.splice(0)) dispose();

    try {
      deviceObserver?.disconnect();
    } catch {
      // Nothing further to release.
    }
    try {
      contentObserver?.disconnect();
    } catch {
      // Nothing further to release.
    }
    deviceObserver = null;
    contentObserver = null;

    if (mediaQuery && mediaHandler) {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', mediaHandler);
      } else if (typeof mediaQuery.removeListener === 'function') {
        mediaQuery.removeListener(mediaHandler);
      }
    }
    mediaQuery = null;
    mediaHandler = null;
    armedRatio = null;
  };
}
