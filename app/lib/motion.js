'use client';

/**
 * The shared Motion contract for React/DOM presentation.
 *
 * Motion (the package previously published as `framer-motion`) owns React and
 * DOM animation at Lucky Pick Canada. This module is the one place that defines
 * how that animation is described, so every experience inherits the same
 * easing vocabulary, duration scale, stagger rhythm and reduced-motion rule.
 *
 * Ownership boundaries (documented in `docs/graphics-rendering-architecture.md`):
 *   - Motion: React/DOM presentation, transitions between interface states,
 *     reveals, overlays and micro-interactions.
 *   - GSAP (`app/lib/graphics/timeline.js`): complex cinematic timelines.
 *   - Three.js / Canvas 2D / existing WebGL engines: their own rendering.
 *   - Audio (`audio-sync.js`, Howler/Web Audio): sound-cue coordination.
 *
 * This module never schedules frames, timers or a loop. A sequence that needs
 * phase progression uses its existing authoritative clock (the Lucky Meter
 * storyboard, a GSAP timeline, or a component's own storyboard timers) and
 * reports milestones through `app/lib/motion-sequence.js`.
 */

import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

/** The shared duration scale, in seconds. */
export const MOTION_DURATION = Object.freeze({
  /** No transition; the final state paints immediately. */
  instant: 0,
  /** A control acknowledging a press. */
  fast: 0.18,
  /** A small state change inside one panel. */
  quick: 0.3,
  /** The default for a reveal or a panel arriving. */
  base: 0.45,
  /** A considered transition, such as a result settling in. */
  slow: 0.7,
  /** A long, deliberate presentation change. */
  deliberate: 1.2,
});

/** The shared easing vocabulary. Values are Motion-compatible easing names. */
export const MOTION_EASE = Object.freeze({
  out: 'easeOut',
  inOut: 'easeInOut',
  in: 'easeIn',
  linear: 'linear',
});

/** The shared stagger rhythm, in seconds. */
export const MOTION_STAGGER = Object.freeze({
  tight: 0.04,
  base: 0.08,
  loose: 0.16,
});

/** The fallback an omitted duration resolves to. Never `undefined`. */
export const MOTION_DEFAULT_DURATION = MOTION_DURATION.base;

/** Named transitions that callers may spread into `resolveMotionTransition`. */
export const MOTION_TRANSITION = Object.freeze({
  instant: Object.freeze({ duration: MOTION_DURATION.instant }),
  quick: Object.freeze({ duration: MOTION_DURATION.quick, ease: MOTION_EASE.out }),
  base: Object.freeze({ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }),
  gentle: Object.freeze({ duration: MOTION_DURATION.slow, ease: MOTION_EASE.inOut }),
});

function assertObject(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be a plain object.`);
  }
  return value;
}

function assertNonNegativeNumber(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  if (value < 0) {
    throw new RangeError(`${label} must be zero or greater.`);
  }
  return value;
}

function assertEase(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.every((entry) => typeof entry === 'number')) {
    return Object.freeze([...value]);
  }
  throw new TypeError('transition.ease must be an easing name or a numeric cubic-bezier array.');
}

/**
 * Normalises one transition description.
 *
 * A missing duration is replaced by the shared default. A duration that was
 * supplied but is not a finite, non-negative number is rejected instead of
 * becoming an undefined animation duration. Under reduced motion the result is
 * always an immediate final state: duration and delay become `0`, and a spring
 * is replaced by a plain zero-duration transition.
 *
 * @param {object} [options] Motion transition description.
 * @param {{ reducedMotion?: boolean }} [preferences]
 * @returns {Readonly<object>} A Motion-compatible transition.
 */
export function resolveMotionTransition(options = {}, { reducedMotion = false } = {}) {
  const source = options === undefined || options === null ? {} : assertObject(options, 'transition options');
  const reduce = reducedMotion === true;
  const delay = reduce ? 0 : assertNonNegativeNumber(source.delay ?? 0, 'transition.delay');

  if (reduce) {
    return Object.freeze({ duration: 0, delay: 0, ease: MOTION_EASE.out });
  }

  if (source.type === 'spring') {
    const spring = { type: 'spring', delay };
    if (source.stiffness !== undefined) {
      spring.stiffness = assertNonNegativeNumber(source.stiffness, 'transition.stiffness');
    }
    if (source.damping !== undefined) {
      spring.damping = assertNonNegativeNumber(source.damping, 'transition.damping');
    }
    if (source.mass !== undefined) {
      spring.mass = assertNonNegativeNumber(source.mass, 'transition.mass');
    }
    return Object.freeze(spring);
  }

  if (source.type !== undefined && source.type !== 'tween') {
    throw new TypeError('transition.type must be "tween" or "spring".');
  }

  const duration =
    source.duration === undefined
      ? MOTION_DEFAULT_DURATION
      : assertNonNegativeNumber(source.duration, 'transition.duration');
  const ease = source.ease === undefined ? MOTION_EASE.out : assertEase(source.ease);

  return Object.freeze({ duration, delay, ease });
}

/**
 * Builds the `initial` and `transition` props for a one-shot entrance.
 *
 * Under reduced motion the element paints its final state on the first frame
 * (`initial: false`) and the transition collapses to zero duration and delay.
 * Otherwise the authored duration, delay and easing are returned unchanged.
 *
 * @param {boolean} shouldReduceMotion Normalised reduced-motion preference.
 * @param {object} from The entrance's starting values.
 * @param {object} [options] Motion transition description.
 * @returns {{ initial: object | false, transition: object }}
 */
export function entranceMotion(shouldReduceMotion, from, options = {}) {
  const startingValues = assertObject(from, 'entranceMotion() "from"');
  return {
    initial: shouldReduceMotion === true ? false : { ...startingValues },
    transition: resolveMotionTransition(options, { reducedMotion: shouldReduceMotion === true }),
  };
}

/**
 * Builds the `exit` and `transition` props for an `AnimatePresence` exit.
 *
 * Reduced motion keeps the element until it is removed, but removes it on the
 * next frame instead of animating it away.
 *
 * @param {boolean} shouldReduceMotion
 * @param {object} to The exit values.
 * @param {object} [options]
 * @returns {{ exit: object, transition: object }}
 */
export function exitMotion(shouldReduceMotion, to, options = {}) {
  const exitValues = assertObject(to, 'exitMotion() "to"');
  const reduce = shouldReduceMotion === true;
  return {
    exit: reduce ? { opacity: 0 } : { ...exitValues },
    transition: resolveMotionTransition(options, { reducedMotion: reduce }),
  };
}

/**
 * Parent/child variants with one shared stagger rhythm.
 *
 * The item variant hides with the author's starting values and reveals with the
 * final values and the resolved transition. Under reduced motion the item
 * starts at its final state, so no animation layer is added.
 *
 * @param {boolean} shouldReduceMotion
 * @param {{
 *   from?: object,
 *   to?: object,
 *   duration?: number,
 *   ease?: string,
 *   stagger?: number,
 *   delayChildren?: number,
 * }} [options]
 * @returns {{ container: object, item: object }}
 */
export function staggerVariants(
  shouldReduceMotion,
  { from = { opacity: 0, y: 12 }, to = { opacity: 1, y: 0 }, duration, ease, stagger, delayChildren = 0 } = {},
) {
  const reduce = shouldReduceMotion === true;
  const fromValues = assertObject(from, 'staggerVariants() "from"');
  const toValues = assertObject(to, 'staggerVariants() "to"');
  const spacing = reduce ? 0 : assertNonNegativeNumber(stagger ?? MOTION_STAGGER.base, 'staggerVariants() stagger');
  const lead = reduce ? 0 : assertNonNegativeNumber(delayChildren, 'staggerVariants() delayChildren');
  const itemTransition = resolveMotionTransition(
    { duration, ease },
    { reducedMotion: reduce },
  );

  return {
    container: {
      hidden: {},
      visible: { transition: { staggerChildren: spacing, delayChildren: lead } },
    },
    item: {
      hidden: reduce ? { ...toValues } : { ...fromValues },
      visible: { ...toValues, transition: itemTransition },
    },
  };
}

/**
 * Reads the visitor's reduced-motion preference as a boolean.
 *
 * Motion returns `null` until the preference can be measured — during the server
 * render and the first client render. `null` is falsy and callers already treat
 * it as "no preference", so normalising it here keeps the first paint and
 * hydration consistent without changing any authored timing.
 *
 * @returns {boolean} Whether the visitor prefers reduced motion.
 */
export function useReducedMotionPreference() {
  return useReducedMotion() === true;
}

/**
 * The reduced-motion contract in one object for a component that needs both
 * the preference and the motion-allowed flag.
 *
 * @returns {{ prefersReducedMotion: boolean, motionAllowed: boolean }}
 */
export function useMotionPreference() {
  const prefersReducedMotion = useReducedMotionPreference();
  return { prefersReducedMotion, motionAllowed: !prefersReducedMotion };
}

/**
 * Subscribes a component to a shared sequence's current phase.
 *
 * The sequence stays the single source of truth. This hook only mirrors its
 * phase into React state so a component can key presentation off a milestone;
 * it never starts, advances or times the sequence.
 *
 * @param {{ phase: string, subscribe: (listener: (milestone: object) => void) => () => void } | null} sequence
 * @returns {string | null}
 */
export function useSequencePhase(sequence) {
  const [phase, setPhase] = useState(() =>
    sequence && typeof sequence.phase === 'string' ? sequence.phase : null,
  );

  useEffect(() => {
    if (!sequence || typeof sequence.subscribe !== 'function') return undefined;
    setPhase(typeof sequence.phase === 'string' ? sequence.phase : null);
    return sequence.subscribe((milestone) => setPhase(milestone?.phase ?? null));
  }, [sequence]);

  return phase;
}
