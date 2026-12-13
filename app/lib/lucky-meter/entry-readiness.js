/**
 * Readiness classification for the Lucky Meter entry transition.
 *
 * This module is pure. It does not fetch, prepare, schedule or render
 * anything: it reads the existing Resource-Readiness Hub snapshot and the
 * destination's own reveal signal, and reports what is really settled.
 *
 * The hub snapshot describes every registered Lucky Meter resource by `key`
 * rather than by manifest id, so the gate is the experience's whole registered
 * resource set. That set is exactly the gated resource list: route bundle,
 * night sky, Three.js chunk, celebration chunk, finale chunk, reflection
 * artwork and the prepared sound set.
 */

/** States that mean a resource will do no further work for this entry. */
const SETTLED_STATES = new Set(['ready', 'skipped', 'failed']);

const EMPTY = Object.freeze({
  ready: false,
  total: 0,
  settled: 0,
  pending: 0,
  failed: 0,
  skipped: 0,
  determinate: false,
  progress: 0,
  experienceState: null,
  failedLabels: Object.freeze([]),
});

/**
 * @param {{ state?: string }|null} resource
 * @returns {boolean} True when the resource is settled.
 */
export function isSettledResourceState(resource) {
  return SETTLED_STATES.has(resource?.state);
}

/**
 * Classifies one entry.
 *
 * `ready` requires two independent facts: the hub has ended its run (every
 * resource settled, or the run reported a failure), and the destination has
 * revealed its complete composition. A resource that is still `queued`,
 * `preparing`, `fetched` or `initialized` is pending.
 *
 * @param {{
 *   snapshot?: object|null,
 *   revealed?: boolean,
 * }} [input]
 * @returns {{
 *   ready: boolean,
 *   total: number,
 *   settled: number,
 *   pending: number,
 *   failed: number,
 *   skipped: number,
 *   determinate: boolean,
 *   progress: number,
 *   experienceState: string|null,
 *   failedLabels: ReadonlyArray<string>,
 * }}
 */
export function classifyEntryReadiness({ snapshot = null, revealed = false } = {}) {
  const resources = Array.isArray(snapshot?.resources) ? snapshot.resources : [];
  if (resources.length === 0) {
    return { ...EMPTY, experienceState: snapshot?.state ?? null };
  }

  let settled = 0;
  let failed = 0;
  let skipped = 0;
  const failedLabels = [];
  for (const resource of resources) {
    if (!isSettledResourceState(resource)) continue;
    settled += 1;
    if (resource.state === 'failed') {
      failed += 1;
      failedLabels.push(resource.label ?? resource.key ?? 'resource');
    } else if (resource.state === 'skipped') {
      skipped += 1;
    }
  }

  const total = resources.length;
  const pending = total - settled;
  const experienceState = snapshot?.state ?? null;
  // A failed run is finished work, not waiting work. The route still reveals
  // through its own bounded fallbacks, so the transition may end on it.
  const experienceEnded = experienceState === 'ready' || experienceState === 'failed';

  return {
    ready: experienceEnded && pending === 0 && revealed === true,
    total,
    settled,
    pending,
    failed,
    skipped,
    determinate: true,
    progress: settled / total,
    experienceState,
    failedLabels,
  };
}

export default classifyEntryReadiness;
