/**
 * Paint gate for the 12-second cosmic celebration.
 *
 * The engine's raw `requestAnimationFrame` callback is the timebase: it measures
 * display refresh, advances the authored timeline, spawns events, dispatches
 * cues and feeds the local quality governor. Only the expensive work — particle
 * simulation, buffer preparation, surface clears and WebGL drawing — must be
 * limited to frames that are actually due.
 *
 * This module owns that decision and the elapsed paint delta. It uses the same
 * Spec 281 cadence contract as the shared loop, so a 60 FPS plan on a 90 Hz
 * display paints every second callback (45 FPS) instead of every callback, and
 * the particle simulation receives the time since the previous paint rather
 * than the raw callback delta. Authored animation speed is therefore unchanged
 * when a callback is skipped.
 *
 * Design rules:
 *   - No paint is ever forced except at completion, where the celebration must
 *     end on a committed frame.
 *   - A fresh start or a resumed visibility boundary paints on the next
 *     callback instead of waiting for a cadence interval that began before the
 *     interruption.
 *   - The accumulated delta is clamped to the engine's existing 64 ms
 *     simulation step, so a long stall cannot teleport particles.
 *   - Importing this module allocates only its own state; it starts no frame,
 *     timer or listener.
 */

import { isFrameDue, resolveFrameCadence } from '../frame-cadence.js';

/**
 * The largest simulation step the celebration engine has always accepted.
 * Kept here so the gate and its tests share one value.
 */
export const CELEBRATION_PAINT_DELTA_MAX_MS = 64;

/**
 * Creates one celebration paint gate.
 *
 * `step` is called once per raw callback. It resolves the active cadence from
 * the plan's nominal rate and the measured display refresh, decides whether
 * this callback is due, and returns the elapsed time since the previous paint.
 *
 * @returns {{
 *   step: (input: {
 *     timestamp: number,
 *     deltaMs: number,
 *     planFps: number,
 *     refreshRate: number|null|undefined,
 *     force?: boolean,
 *   }) => { due: boolean, cadence: { targetFps: number, refreshRate: number|null, divisor: number, fps: number }, paintDeltaMs: number },
 *   reset: () => void,
 *   get pendingMs(): number,
 * }}
 */
export function createCelebrationCadence() {
  let lastPaintAt = -Infinity;
  let pendingPaintMs = 0;

  return {
    /**
     * Records one raw callback and reports whether it may paint.
     *
     * @param {{ timestamp: number, deltaMs: number, planFps: number, refreshRate?: number|null, force?: boolean }} input
     */
    step({ timestamp, deltaMs, planFps, refreshRate = null, force = false }) {
      const safeDelta = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
      pendingPaintMs += safeDelta;

      // A paused plan (frameRate 0) tells decorative shared loops to idle, but
      // this celebration is a finite authored sequence whose timeline must keep
      // moving. A cached paused plan just after a visibility resume must not
      // freeze all painting until the plan refreshes, so resolve the
      // constrained nominal rate rather than painting nothing.
      const targetFps = Number.isFinite(planFps) && planFps > 0 ? planFps : 30;
      const cadence = resolveFrameCadence(targetFps, refreshRate);
      const due =
        force === true ||
        (cadence.fps > 0 && isFrameDue(lastPaintAt, timestamp, cadence.fps));

      if (!due) {
        return { due: false, cadence, paintDeltaMs: 0 };
      }

      if (Number.isFinite(timestamp)) lastPaintAt = timestamp;
      const paintDeltaMs = Math.min(CELEBRATION_PAINT_DELTA_MAX_MS, pendingPaintMs);
      pendingPaintMs = 0;

      return { due: true, cadence, paintDeltaMs };
    },

    /**
     * Clears the cadence and the accumulated time after a deliberate boundary
     * such as a hidden tab. The next callback paints immediately.
     */
    reset() {
      lastPaintAt = -Infinity;
      pendingPaintMs = 0;
    },

    /** Elapsed time waiting for the next paint, for diagnostics and tests. */
    get pendingMs() {
      return pendingPaintMs;
    },
  };
}
