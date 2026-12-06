/**
 * Time-based smoothing for the Lucky Meter's per-frame scene state.
 *
 * The reveal values arrive from one animation frame loop that samples a pure
 * function of elapsed time. The scene still smooths a few non-contract channels
 * (the pour, the vessel fill and their neighbours) so a React commit that lands
 * a frame late does not stair-step. Those passes used a fixed fraction per
 * frame, which meant a 30 Hz device damped twice as slowly as a 120 Hz device.
 *
 * These helpers make the same pass a function of real elapsed seconds instead:
 *
 *   damp(current, target, rate, delta) = current + (target − current) · (1 − e^(−rate·delta))
 *
 * `rate` is a time constant in inverse seconds. `rateForPerFrame(fraction, fps)`
 * converts an existing authored per-frame fraction into that rate, so a value
 * authored for 60 Hz keeps the same feel at 60 Hz and gains the correct feel at
 * every other refresh rate. Nothing here selects, reads or changes a result.
 */

/** No single frame may advance the damping by more than this many seconds. */
export const MAX_FRAME_DELTA_SECONDS = 0.1;

function finiteOr(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/**
 * The elapsed seconds since the previous frame.
 *
 * A missing or non-positive previous clock falls back to one 60 Hz frame, and
 * a paused tab that resumes with a large gap advances by at most
 * `MAX_FRAME_DELTA_SECONDS` instead of jumping. A repeated or backwards
 * positive clock means no time passed, so it reports 0 rather than inventing
 * motion; the next advancing frame resumes the damping.
 *
 * @param {number} previousSeconds The elapsed value reported on the last frame.
 * @param {number} currentSeconds The elapsed value reported on this frame.
 * @returns {number} Seconds, inside `0…MAX_FRAME_DELTA_SECONDS`.
 */
export function frameDelta(previousSeconds, currentSeconds) {
  const previous = Number(previousSeconds);
  const current = Number(currentSeconds);
  if (!Number.isFinite(previous) || !Number.isFinite(current) || previous <= 0) {
    return 1 / 60;
  }
  return Math.min(MAX_FRAME_DELTA_SECONDS, Math.max(0, current - previous));
}

/**
 * Converts an authored per-frame fraction into a damping rate in 1/s.
 *
 * At `fps` the pass keeps exactly the authored fraction. Below or above that
 * refresh rate the same rate produces the frame-rate-independent response.
 *
 * @param {number} perFrame The old fraction per frame, inside `0…0.999`.
 * @param {number} [frameRate] The rate the fraction was authored for.
 * @returns {number} A non-negative rate in inverse seconds.
 */
export function rateForPerFrame(perFrame, frameRate = 60) {
  const fraction = Math.max(0, Math.min(0.999, finiteOr(perFrame, 0)));
  const fps = Math.max(1, finiteOr(frameRate, 60));
  if (fraction === 0) return 0;
  return -Math.log(1 - fraction) * fps;
}

/**
 * Exponential approach toward a target, independent of the frame rate.
 *
 * @param {number} current
 * @param {number} target
 * @param {number} rate Inverse seconds; `0` leaves the value untouched.
 * @param {number} delta Seconds since the previous frame.
 * @returns {number}
 */
export function damp(current, target, rate, delta) {
  const from = finiteOr(current, 0);
  const to = finiteOr(target, from);
  const strength = Math.max(0, finiteOr(rate, 0));
  const seconds = clamp01(finiteOr(delta, 0) / MAX_FRAME_DELTA_SECONDS) * MAX_FRAME_DELTA_SECONDS;
  if (strength === 0 || seconds <= 0) return from;
  return from + (to - from) * (1 - Math.exp(-strength * seconds));
}

/**
 * `damp` with an authored per-frame fraction, for the channels whose response
 * was tuned frame by frame. Purely a convenience over the two helpers above.
 *
 * @param {number} current
 * @param {number} target
 * @param {number} perFrame
 * @param {number} delta
 * @param {number} [frameRate]
 * @returns {number}
 */
export function dampPerFrame(current, target, perFrame, delta, frameRate = 60) {
  return damp(current, target, rateForPerFrame(perFrame, frameRate), delta);
}

/**
 * Clamps a value to `0…1`, shared so the scene does not grow another copy.
 *
 * @param {number} value
 * @returns {number}
 */
export function clampUnit(value) {
  return clamp01(finiteOr(value, 0));
}
