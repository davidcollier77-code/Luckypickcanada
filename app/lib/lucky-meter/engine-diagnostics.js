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
 *
 * One engine owns a run at a time. A run token makes a superseded engine
 * read-only: if a second stage mounts before the first is torn down, the newest
 * run keeps the store instead of both engines silently overwriting each other's
 * painted-frame counters.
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
let runToken = 0;
let activeEngines = 0;

/**
 * Starts one engine's diagnostic run and returns the token that owns the store.
 *
 * The newest run always wins: starting a second engine resets the visible
 * record, invalidates the older run's token and takes sole ownership of the
 * active count. Current-engine lifecycles are sequential, so this only matters
 * for a future overlapping or multi-stage mount, but the guard keeps that case
 * observable instead of corrupting both runs' counters.
 *
 * @returns {number} This run's ownership token.
 */
export function beginEngineDiagnostics() {
  activeEngines = 1;
  runToken += 1;
  state = { ...EMPTY_STATE, lastResetReason: 'started' };
  return runToken;
}

/**
 * Whether a token still owns the shared store.
 *
 * @param {number} token
 * @returns {boolean}
 */
function ownsState(token) {
  return token === runToken;
}

/**
 * Merges a changed subset into the engine diagnostic state.
 *
 * @param {Partial<typeof EMPTY_STATE>} patch
 * @param {number} token The owner token returned by `beginEngineDiagnostics`.
 * @returns {void}
 */
export function publishEngineDiagnostics(patch, token) {
  if (!ownsState(token)) return;
  if (patch && typeof patch === 'object') Object.assign(state, patch);
}

/**
 * Records one painted frame without allocating a patch object.
 *
 * @param {number} cadenceFps The cadence this paint was due at.
 * @param {number} deltaMs The elapsed time this paint simulated.
 * @param {number} token The owner token returned by `beginEngineDiagnostics`.
 * @returns {void}
 */
export function publishEnginePaintedFrame(cadenceFps, deltaMs, token) {
  if (!ownsState(token)) return;
  state.paintedFrames += 1;
  state.paintCadence = Number.isFinite(cadenceFps) ? cadenceFps : 0;
  state.lastPaintDeltaMs = Number.isFinite(deltaMs) ? deltaMs : 0;
}

/**
 * Clears the state and invalidates every in-flight engine token.
 *
 * @param {'idle'|'started'|'finished'|'destroyed'} [reason]
 * @returns {void}
 */
export function resetEngineDiagnostics(reason = 'idle') {
  runToken += 1;
  activeEngines = 0;
  state = { ...EMPTY_STATE, lastResetReason: reason };
}

/**
 * Marks the engine finished while keeping its final quality, surface and paint
 * facts available for inspection. A finished celebration is the moment the
 * on-device evidence panel is most useful, so the run's numbers are not erased.
 *
 * @param {number} token The owner token returned by `beginEngineDiagnostics`.
 * @returns {void}
 */
export function completeEngineDiagnostics(token) {
  if (!ownsState(token)) return;
  state.running = false;
  state.lastResetReason = 'finished';
}

/**
 * Releases one engine's run.
 *
 * A normal teardown (unmount, cancellation, route change) clears the record for
 * the next run. A completed or context-lost run is preserved so the evidence
 * panel can still show the quality, surface and painted-frame facts of the
 * event the visitor just saw. Only the owning token may decrement or clear, so
 * a superseded engine ending later can never strand a newer run's record.
 *
 * @param {number} token The owner token returned by `beginEngineDiagnostics`.
 * @param {{ preserve?: boolean }} [options]
 * @returns {void}
 */
export function endEngineDiagnostics(token, { preserve = false } = {}) {
  if (!ownsState(token)) return;
  activeEngines = Math.max(0, activeEngines - 1);
  if (preserve || activeEngines > 0) return;
  resetEngineDiagnostics('destroyed');
}

/**
 * Returns a detached copy so a consumer cannot mutate engine state.
 *
 * @returns {typeof EMPTY_STATE}
 */
export function getEngineDiagnostics() {
  return { ...state };
}
