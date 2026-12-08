/**
 * The cosmic engine's compact, non-sensitive diagnostic state.
 *
 * The performance monitor already owns frame-delivery evidence; this store adds
 * only the engine facts that monitor cannot know: the local 42/18 FPS quality
 * step, which surfaces are alive, and the current canvas geometry. The gated
 * Lucky Meter evidence panel reads it. Nothing here identifies a device, GPU or
 * thermal condition, and nothing is transmitted or persisted.
 *
 * The engine updates the store only when something changes (start, quality
 * step, resize, context loss, finish, destroy) plus three counters per painted
 * frame, so normal visits pay no per-frame allocation.
 */

const EMPTY_STATE = Object.freeze({
  running: false,
  eventId: null,
  qualitySteps: 0,
  qualityScale: 1,
  resolutionScale: 1,
  nearSurface: false,
  nearDead: false,
  contextLost: false,
  stageWidth: 0,
  stageHeight: 0,
  canvasWidth: 0,
  canvasHeight: 0,
  pixelRatio: 0,
  paintedFrames: 0,
  paintCadence: 0,
  lastPaintDeltaMs: 0,
  lastResetReason: 'idle',
});

let state = { ...EMPTY_STATE };

/**
 * Merges a changed subset into the engine diagnostic state.
 *
 * @param {Partial<typeof EMPTY_STATE>} [patch]
 * @returns {void}
 */
export function publishEngineDiagnostics(patch) {
  if (patch && typeof patch === 'object') Object.assign(state, patch);
}

/**
 * Records one painted frame without allocating a patch object.
 *
 * @param {number} cadenceFps The cadence this paint was due at.
 * @param {number} deltaMs The elapsed time this paint simulated.
 * @returns {void}
 */
export function publishEnginePaintedFrame(cadenceFps, deltaMs) {
  state.paintedFrames += 1;
  state.paintCadence = Number.isFinite(cadenceFps) ? cadenceFps : 0;
  state.lastPaintDeltaMs = Number.isFinite(deltaMs) ? deltaMs : 0;
}

/**
 * Clears the state at a lifecycle boundary.
 *
 * @param {'idle'|'started'|'finished'|'destroyed'} [reason]
 * @returns {void}
 */
export function resetEngineDiagnostics(reason = 'idle') {
  state = { ...EMPTY_STATE, lastResetReason: reason };
}

/**
 * Marks the engine finished while keeping its final quality, surface and paint
 * facts available for inspection. A finished celebration is the moment the
 * on-device evidence panel is most useful, so the run's numbers are not erased.
 *
 * @returns {void}
 */
export function completeEngineDiagnostics() {
  state.running = false;
  state.lastResetReason = 'finished';
}

/**
 * Returns a detached copy so a consumer cannot mutate engine state.
 *
 * @returns {typeof EMPTY_STATE}
 */
export function getEngineDiagnostics() {
  return { ...state };
}
