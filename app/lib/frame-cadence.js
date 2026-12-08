/**
 * Display-refresh estimation and integer-vsync frame cadence.
 *
 * The adaptive plan answers "how fast should the product animate?" (a nominal
 * 60 or 30 fps). This module answers the separate question "how often does this
 * display actually deliver `requestAnimationFrame`, and which even cadence
 * should the shared loop paint?"
 *
 * Design rules:
 *   - A 60 fps plan on a 90 Hz display must paint every second callback, not
 *     every callback. A zero interval is never a valid cap.
 *   - The cadence is an integer divisor of the refresh rate, so the loop never
 *     asks a 90 Hz panel for a 3:2 judder pattern. The highest cadence at or
 *     below the target wins: 60 Hz -> 60, 90 Hz -> 45, 120 Hz -> 60,
 *     144 Hz -> 48, 165 Hz -> 55.
 *   - The refresh rate is estimated from timestamps, never assumed to be 90 Hz.
 *     A 60 Hz browser that happens to run on a high-refresh phone is measured
 *     as 60 and keeps painting 60.
 *   - Dropped callbacks produce longer intervals. A low percentile, not the
 *     mean, identifies the panel rate so one stall does not look like a faster
 *     display.
 *   - Timestamp quantization and jitter are normal, so a measured rate snaps to
 *     the nearest common panel rate within 8%. Whole-millisecond timestamps
 *     turn 60 Hz into a repeating 16/17/17 ms pattern (62.5 Hz) and 120 Hz into
 *     8/9 ms (125 Hz); both are the same panel, not a faster one. The band stays
 *     below the 9.09% distance from 165 to 180 Hz, so a 180 Hz panel keeps its
 *     third-refresh 60 FPS cadence instead of being capped to 45.
 *   - The divisor carries a small stability margin, so an estimate a few percent
 *     above a divisor boundary cannot step up and halve the cadence. The margin
 *     can only lower a divisor, never raise one, and the emitted rate is capped
 *     at the nominal target.
 *   - Importing this module allocates only an empty estimator; it starts no
 *     frame, listener or timer.
 */

/** Common display refresh rates the estimator may snap to. */
export const COMMON_REFRESH_RATES = Object.freeze([60, 90, 120, 144, 165]);

/** Number of recent rAF intervals the shared estimator keeps. */
export const REFRESH_SAMPLE_WINDOW = 24;

/** Minimum valid intervals before an estimate is trusted. */
export const REFRESH_MIN_SAMPLES = 4;

/**
 * A measured rate within this fraction of a common rate snaps to it. The band
 * is wide enough to absorb whole-millisecond timestamp quantization (~4%) and
 * normal rAF jitter, but narrower than the 9.09% gap from 165 to 180 Hz, so an
 * uncommon 180 Hz panel keeps divisor 3 and 60 FPS. 75, 100 and 240 Hz also
 * stay unsnapped.
 */
export const REFRESH_SNAP_RATIO = 0.08;

/**
 * Divisor boundary guard. A measured rate within this fraction above an integer
 * multiple of the target stays on the lower divisor, so estimator noise cannot
 * step the divisor and halve the paint rate. It can only lower a divisor, never
 * raise one.
 */
export const CADENCE_DIVISOR_MARGIN = 0.06;

/** Intervals outside this range are dropped as malformed or backgrounded. */
export const REFRESH_MIN_INTERVAL_MS = 2;
export const REFRESH_MAX_INTERVAL_MS = 50;

/** A longer timestamp gap is a suspension, not a display interval. */
export const REFRESH_GAP_RESET_MS = 250;

/** Same-turn callbacks from several loops collapse into one interval. */
export const REFRESH_DUPLICATE_MS = 1;

/** One authored 60 fps step: the reference for per-frame increments. */
export const FRAME_STEP_REFERENCE_MS = 1000 / 60;

/** Guard rails for a consumer that applies an elapsed-time step. */
export const FRAME_STEP_SCALE_MIN = 0.25;
export const FRAME_STEP_SCALE_MAX = 3;

/** The one-millisecond tolerance the shared loop has always used. */
export const FRAME_CADENCE_TOLERANCE_MS = 1;

let refreshDeltas = [];
let lastRefreshTimestamp = null;
let detectedRefreshRate = null;

/**
 * Rounds a cadence to three decimals so diagnostics and comparisons do not
 * expose floating-point noise (28.8 stays 28.8, 45 stays 45).
 *
 * @param {number} value
 * @returns {number}
 */
function roundCadence(value) {
  return Math.round(value * 1000) / 1000;
}

/**
 * Resolves the highest integer-divisor cadence of a refresh rate that does not
 * exceed the nominal target.
 *
 * `divisor = max(1, ceil((refresh / target) * (1 - margin)))` and
 * `fps = min(target, refresh / divisor)`. The margin absorbs an estimate just
 * above a boundary without ever adding a divisor, and the cap keeps a noisy
 * rate from reporting a cadence above the plan. When the refresh rate is
 * unknown the nominal target is used unchanged, so a device with no reliable
 * estimate is never capped below its plan.
 *
 * @param {number} targetFps Nominal product cadence, normally 60 or 30.
 * @param {number|null|undefined} refreshHz Measured display refresh, if known.
 * @returns {Readonly<{ targetFps: number, refreshRate: number|null, divisor: number, fps: number }>}
 */
export function resolveFrameCadence(targetFps, refreshHz) {
  const target = Number.isFinite(targetFps) && targetFps > 0 ? targetFps : 0;
  const refresh =
    Number.isFinite(refreshHz) && refreshHz > 0 ? refreshHz : null;

  if (!(target > 0)) {
    return Object.freeze({
      targetFps: 0,
      refreshRate: refresh,
      divisor: 0,
      fps: 0,
    });
  }

  if (!refresh) {
    return Object.freeze({
      targetFps: target,
      refreshRate: null,
      divisor: 1,
      fps: roundCadence(target),
    });
  }

  const divisor = Math.max(
    1,
    Math.ceil((refresh / target) * (1 - CADENCE_DIVISOR_MARGIN)),
  );
  return Object.freeze({
    targetFps: target,
    refreshRate: roundCadence(refresh),
    divisor,
    fps: roundCadence(Math.min(target, refresh / divisor)),
  });
}

/**
 * Estimates a display refresh rate from recent rAF intervals.
 *
 * A low percentile is used deliberately: a dropped callback doubles or triples
 * one interval, but the shortest common interval still describes the panel. A
 * measured rate snaps to the nearest common panel rate within 8%, which
 * includes whole-millisecond timestamp quantization and ordinary jitter; an
 * uncommon rate is returned rounded to one decimal so the divisor rule still
 * applies.
 *
 * @param {number[]} deltas Recent positive intervals in milliseconds.
 * @returns {number|null} Refresh rate in Hz, or null with too few valid samples.
 */
export function estimateRefreshRate(deltas) {
  if (!Array.isArray(deltas)) return null;

  const valid = deltas
    .filter(
      (delta) =>
        Number.isFinite(delta) &&
        delta >= REFRESH_MIN_INTERVAL_MS &&
        delta <= REFRESH_MAX_INTERVAL_MS,
    )
    .sort((a, b) => a - b);

  if (valid.length < REFRESH_MIN_SAMPLES) return null;

  // The lower quartile ignores the occasional doubled/tripled interval without
  // becoming as sensitive as the single fastest sample.
  const index = Math.floor((valid.length - 1) * 0.25);
  const measuredHz = 1000 / valid[index];

  let best = null;
  let bestError = Infinity;
  for (const rate of COMMON_REFRESH_RATES) {
    const error = Math.abs(measuredHz - rate) / rate;
    if (error <= REFRESH_SNAP_RATIO && error < bestError) {
      best = rate;
      bestError = error;
    }
  }

  return best ?? Math.round(measuredHz * 10) / 10;
}

/**
 * Feeds one painted-loop timestamp into the shared refresh estimator.
 *
 * Every shared loop calls this before deciding whether to paint, so the
 * estimator sees the display callbacks rather than the capped paint stream.
 * Same-turn timestamps from sibling loops are ignored, and a long gap clears
 * the window instead of being recorded as a slow display.
 *
 * @param {number} timestamp `requestAnimationFrame` or `performance.now()` time.
 * @returns {number|null} The current refresh estimate after this sample.
 */
export function observeRefreshTimestamp(timestamp) {
  if (!Number.isFinite(timestamp)) return detectedRefreshRate;

  if (lastRefreshTimestamp !== null) {
    const delta = timestamp - lastRefreshTimestamp;

    if (delta < 0 || delta > REFRESH_GAP_RESET_MS) {
      refreshDeltas = [];
      detectedRefreshRate = null;
    } else if (delta >= REFRESH_DUPLICATE_MS) {
      refreshDeltas.push(delta);
      if (refreshDeltas.length > REFRESH_SAMPLE_WINDOW) refreshDeltas.shift();
      if (refreshDeltas.length >= REFRESH_MIN_SAMPLES) {
        detectedRefreshRate = estimateRefreshRate(refreshDeltas);
      }
    }
  }

  lastRefreshTimestamp = timestamp;
  return detectedRefreshRate;
}

/** @returns {number|null} The last shared refresh estimate. */
export function getDisplayRefreshRate() {
  return detectedRefreshRate;
}

/**
 * Clears the shared estimator. Used by tests and after a deliberate visibility
 * boundary where the old timing no longer describes the display.
 *
 * @returns {void}
 */
export function resetDisplayRefreshRate() {
  refreshDeltas = [];
  lastRefreshTimestamp = null;
  detectedRefreshRate = null;
}

/**
 * Whether a callback at `now` is due for a paint at the given cadence.
 *
 * The same rule is used by the shared loop and the reveal storyboard so a
 * 90 Hz display produces one paint every two callbacks in both places.
 *
 * @param {number} lastPaintAt Previous paint timestamp, or -Infinity/NaN for a fresh start.
 * @param {number} now Current timestamp.
 * @param {number} fps Resolved emitted cadence.
 * @returns {boolean}
 */
export function isFrameDue(lastPaintAt, now, fps) {
  if (!(Number.isFinite(fps) && fps > 0)) return true;
  if (!Number.isFinite(lastPaintAt) || !Number.isFinite(now)) return true;

  const interval = 1000 / fps;
  return now - lastPaintAt >= interval - FRAME_CADENCE_TOLERANCE_MS;
}

/**
 * Converts one elapsed frame delta into a step for a per-frame animation.
 *
 * Consumers authored their increments for a 60 fps step. At 45 fps one paint
 * covers 22.2 ms, so the increment must be 1.333× to preserve the authored
 * speed. A non-positive or missing delta means a fresh start and advances one
 * reference step rather than freezing. A long interruption is clamped so it
 * cannot jump the animation by several seconds.
 *
 * @param {number|undefined|null} deltaMs Elapsed time since the previous paint.
 * @returns {number} Multiplier for one authored 60 fps increment.
 */
export function frameStepScale(deltaMs) {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return 1;
  const scale = deltaMs / FRAME_STEP_REFERENCE_MS;
  return Math.min(FRAME_STEP_SCALE_MAX, Math.max(FRAME_STEP_SCALE_MIN, scale));
}
