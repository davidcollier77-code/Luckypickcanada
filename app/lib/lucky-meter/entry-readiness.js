/**
 * Readiness classification for the Lucky Meter entry transition.
 *
 * This module is pure. It does not fetch, prepare, schedule or render
 * anything: it reads the existing Resource-Readiness Hub snapshot and the
 * destination's own reveal signal, and reports what is really settled.
 *
 * A hub resource is entry-critical unless its definition marks it
 * `entryCritical: false`. Critical resources gate the entry ring and the ready
 * decision; deferred resources (the Lucky Meter sound set) are reported
 * separately so a slow or failed audio load can never hold the experience
 * behind the transition. The hub still runs and reports the whole set, so the
 * snapshot's experience state stays honest while deferred work continues.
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
  deferredTotal: 0,
  deferredSettled: 0,
  deferredPending: 0,
  deferredFailed: 0,
  deferredSkipped: 0,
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
 * True when a resource participates in the entry gate. Snapshots created
 * before `entryCritical` existed default to gating, so every existing caller
 * keeps its original complete-preparation contract.
 *
 * @param {{ entryCritical?: boolean }|null} resource
 * @returns {boolean}
 */
export function isEntryCriticalResource(resource) {
  return resource?.entryCritical !== false;
}

/**
 * Classifies one entry.
 *
 * `ready` requires the entry-critical resources to be settled (ready, skipped
 * or failed) and the destination to have revealed its complete composition.
 * When the snapshot declares deferred resources, a pending or failed deferred
 * resource does not gate entry; the hub's own run state may still be
 * `preparing` while it finishes that work. For legacy snapshots without any
 * deferred declaration, the original rule stays in force: the hub run must
 * also have ended (`ready` or `failed`).
 *
 * @param {{
 *   snapshot?: object|null,
 *   revealed?: boolean,
 * }} [input]
 */
export function classifyEntryReadiness({ snapshot = null, revealed = false } = {}) {
  const resources = Array.isArray(snapshot?.resources) ? snapshot.resources : [];
  if (resources.length === 0) {
    return { ...EMPTY, experienceState: snapshot?.state ?? null };
  }

  let total = 0;
  let settled = 0;
  let failed = 0;
  let skipped = 0;
  let deferredTotal = 0;
  let deferredSettled = 0;
  let deferredFailed = 0;
  let deferredSkipped = 0;
  let hasDeferredDeclaration = false;
  const failedLabels = [];

  for (const resource of resources) {
    const critical = isEntryCriticalResource(resource);
    if (resource?.entryCritical === false) hasDeferredDeclaration = true;
    if (!critical) {
      deferredTotal += 1;
      if (!isSettledResourceState(resource)) continue;
      deferredSettled += 1;
      if (resource.state === 'failed') deferredFailed += 1;
      else if (resource.state === 'skipped') deferredSkipped += 1;
      continue;
    }
    total += 1;
    if (!isSettledResourceState(resource)) continue;
    settled += 1;
    if (resource.state === 'failed') {
      failed += 1;
      failedLabels.push(resource.label ?? resource.key ?? 'resource');
    } else if (resource.state === 'skipped') {
      skipped += 1;
    }
  }

  const experienceState = snapshot?.state ?? null;
  // A failed run is finished work, not waiting work. The route still reveals
  // through its own bounded fallbacks, so the transition may end on it.
  const experienceEnded = experienceState === 'ready' || experienceState === 'failed';
  const pending = total - settled;
  const deferredPending = deferredTotal - deferredSettled;
  const gateOpen =
    total > 0 &&
    pending === 0 &&
    revealed === true &&
    (hasDeferredDeclaration || experienceEnded);

  return {
    ready: gateOpen,
    total,
    settled,
    pending,
    failed,
    skipped,
    deferredTotal,
    deferredSettled,
    deferredPending,
    deferredFailed,
    deferredSkipped,
    determinate: total > 0,
    progress: total > 0 ? settled / total : 0,
    experienceState,
    failedLabels,
  };
}

export default classifyEntryReadiness;
