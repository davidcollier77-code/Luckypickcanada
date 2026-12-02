/**
 * The shared bridge between React/DOM Motion and the cinematic timeline layer.
 *
 * One sequence has exactly one authoritative source of timing. This module
 * never starts a timer, a frame loop or a scheduler. It records phase
 * progression and notifies subscribers:
 *
 *   - The Lucky Meter reports milestones from its existing storyboard clock
 *     (`app/lib/lucky-meter/motion-presentation.js`).
 *   - A GSAP timeline (`app/lib/graphics/timeline.js`) reports milestones through
 *     `bindTimeline()`, so the DOM can react to cinematic positions without
 *     owning a second clock.
 *   - Any other experience maps its own existing phase state to `enter()`.
 *
 * Ownership is explicit. `claim()` records which system owns a target property
 * and refuses a second owner, so Motion and GSAP cannot silently compete over
 * the same animated property.
 *
 * Nothing here imports Motion, GSAP, Three.js, Canvas or audio: the bridge is a
 * small, dependency-free contract that both systems can call.
 */

/** The systems that may own an animated target or property. */
export const ANIMATION_OWNER = Object.freeze({
  /** React/DOM presentation and interface transitions. */
  MOTION: 'motion',
  /** Complex cinematic timelines and choreography. */
  GSAP: 'gsap',
  /** 3D rendering, the scene graph and GPU resources. */
  THREE: 'three',
  /** Canvas 2D and existing WebGL engines that keep their own frames. */
  CANVAS: 'canvas',
  /** Sound-cue coordination; it never animates a visual property. */
  AUDIO: 'audio',
});

const OWNERS = new Set(Object.values(ANIMATION_OWNER));

function normalizePhases(phases) {
  if (!Array.isArray(phases) || phases.length === 0) {
    throw new TypeError('createMotionSequence() requires a non-empty "phases" array.');
  }

  const normalized = [];
  const seen = new Set();
  for (const phase of phases) {
    if (typeof phase !== 'string' || phase.trim() === '') {
      throw new TypeError('Every Motion sequence phase must be a non-empty string.');
    }
    if (seen.has(phase)) {
      throw new TypeError(`Duplicate Motion sequence phase: "${phase}".`);
    }
    seen.add(phase);
    normalized.push(phase);
  }
  return Object.freeze(normalized);
}

function normalizeMilestones(milestones) {
  const entries = Array.isArray(milestones)
    ? milestones
    : milestones && typeof milestones === 'object'
      ? Object.entries(milestones).map(([phase, at]) => ({ phase, at }))
      : null;

  if (!entries) {
    throw new TypeError('bindTimeline() requires milestones as an array or an object map.');
  }

  return entries.map((entry) => {
    if (!entry || typeof entry.phase !== 'string' || entry.phase.trim() === '') {
      throw new TypeError('Every timeline milestone needs a phase name.');
    }
    if (typeof entry.at !== 'number' || !Number.isFinite(entry.at) || entry.at < 0) {
      throw new TypeError(`Timeline milestone "${entry.phase}" needs a finite, non-negative position.`);
    }
    return Object.freeze({ phase: entry.phase, at: entry.at });
  });
}

/**
 * Resolves which milestone is current for a timeline position.
 *
 * Positions must be monotonic; a milestone list is ordered by `at` regardless
 * of the order it was declared in. When several milestones share a position,
 * the last declared one wins so a zero-length beat can hand over cleanly.
 *
 * @param {ReadonlyArray<{ phase: string, at: number }>} milestones
 * @param {number} position Seconds (or any unit the caller uses consistently).
 * @param {string} [initialPhase] Phase before the first milestone.
 * @returns {string | null}
 */
export function resolveMilestonePhase(milestones, position, initialPhase = null) {
  if (!Array.isArray(milestones) || milestones.length === 0) return initialPhase;
  if (typeof position !== 'number' || !Number.isFinite(position)) {
    throw new TypeError('resolveMilestonePhase() requires a finite timeline position.');
  }

  let resolved = initialPhase;
  for (const milestone of milestones) {
    if (milestone && milestone.at <= position) resolved = milestone.phase;
    else break;
  }
  return resolved;
}

/**
 * Creates one sequence coordinator.
 *
 * @param {{
 *   phases: readonly string[],
 *   initialPhase?: string,
 *   reducedMotion?: boolean,
 *   onMilestone?: (milestone: object) => void,
 *   ownership?: ReadonlyArray<{ owner: string, target: string, properties: readonly string[] }>,
 * }} options
 * @returns {{
 *   readonly phase: string,
 *   readonly phases: ReadonlyArray<string>,
 *   readonly reducedMotion: boolean,
 *   readonly disposed: boolean,
 *   has: (phase: string) => boolean,
 *   index: () => number,
 *   enter: (phase: string, detail?: unknown) => boolean,
 *   subscribe: (listener: (milestone: object) => void) => () => void,
 *   claim: (declaration: { owner: string, target: string, properties: readonly string[] }) => void,
 *   ownerOf: (target: string, property: string) => string | null,
 *   bindTimeline: (timeline: object, milestones: ReadonlyArray<object> | object) => () => void,
 *   dispose: () => void,
 * }}
 */
export function createMotionSequence({
  phases,
  initialPhase,
  reducedMotion = false,
  onMilestone,
  ownership,
} = {}) {
  const order = normalizePhases(phases);
  let current = initialPhase ?? order[0];

  if (!order.includes(current)) {
    throw new RangeError(`Initial Motion phase "${current}" is not part of the sequence.`);
  }
  if (onMilestone !== undefined && typeof onMilestone !== 'function') {
    throw new TypeError('createMotionSequence() "onMilestone" must be a function.');
  }

  let disposed = false;
  const listeners = new Set();
  const claims = new Map();

  function claim({ owner, target, properties } = {}) {
    if (!OWNERS.has(owner)) {
      throw new TypeError(`Unknown animation owner: "${String(owner)}".`);
    }
    if (typeof target !== 'string' || target.trim() === '') {
      throw new TypeError('An animation ownership claim needs a target name.');
    }
    if (!Array.isArray(properties) || properties.length === 0) {
      throw new TypeError('An animation ownership claim needs at least one property.');
    }

    const owned = claims.get(target) ?? new Map();
    for (const property of properties) {
      if (typeof property !== 'string' || property.trim() === '') {
        throw new TypeError('Animation property names must be non-empty strings.');
      }
      const existing = owned.get(property);
      if (existing && existing !== owner) {
        throw new Error(
          `Animation ownership conflict: "${target}.${property}" is already owned by "${existing}".`,
        );
      }
      owned.set(property, owner);
    }
    claims.set(target, owned);
  }

  for (const declaration of ownership ?? []) claim(declaration);

  const sequence = {
    get phase() {
      return current;
    },
    get phases() {
      return order;
    },
    get reducedMotion() {
      return reducedMotion === true;
    },
    get disposed() {
      return disposed;
    },
    has(phase) {
      return order.includes(phase);
    },
    index() {
      return order.indexOf(current);
    },
    /**
     * Records a milestone. An unknown phase is ignored (a later timeline could
     * add one); it is never thrown into an animation callback. Re-entering the
     * current phase is idempotent and emits nothing.
     */
    enter(phase, detail = null) {
      if (disposed) return false;
      if (!order.includes(phase) || phase === current) return false;

      const previous = current;
      current = phase;
      const milestone = Object.freeze({
        phase,
        previous,
        index: order.indexOf(phase),
        detail,
        reducedMotion: reducedMotion === true,
      });

      for (const listener of listeners) {
        try {
          listener(milestone);
        } catch {
          // One observer must never break the sequence for the others.
        }
      }
      if (typeof onMilestone === 'function') {
        try {
          onMilestone(milestone);
        } catch {
          // The owner's callback is advisory, exactly like a subscriber.
        }
      }
      return true;
    },
    subscribe(listener) {
      if (typeof listener !== 'function') {
        throw new TypeError('subscribe() requires a listener function.');
      }
      if (disposed) return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    claim,
    ownerOf(target, property) {
      return claims.get(target)?.get(property) ?? null;
    },
    /**
     * Binds milestones to an existing timeline. Works with the
     * `createMotionTimeline()` wrapper and a raw GSAP timeline, because both
     * expose `call(callback, position)`; the wrapper forwards the position.
     *
     * The timeline stays authoritative. This only subscribes to its positions.
     *
     * @param {object} timeline
     * @param {ReadonlyArray<{ phase: string, at: number }> | Record<string, number>} milestones
     * @returns {() => void} Unbinds every callback this call attached.
     */
    bindTimeline(timeline, milestones) {
      if (!timeline || typeof timeline.call !== 'function') {
        throw new TypeError('bindTimeline() requires a timeline with a call() method.');
      }
      const entries = normalizeMilestones(milestones);
      for (const entry of entries) {
        if (!order.includes(entry.phase)) {
          throw new RangeError(`Timeline milestone "${entry.phase}" is not part of this sequence.`);
        }
      }

      const attached = [];
      for (const entry of entries) {
        const handle = timeline.call(() => sequence.enter(entry.phase), entry.at);
        if (handle && typeof handle.kill === 'function') attached.push(handle);
      }

      return () => {
        for (const handle of attached) {
          try {
            handle.kill();
          } catch {
            // A timeline already killed by its owner needs no further teardown.
          }
        }
        attached.length = 0;
      };
    },
    dispose() {
      disposed = true;
      listeners.clear();
    },
  };

  return sequence;
}
