'use client';

import { useReducedMotion } from 'motion/react';

/**
 * Shared Motion foundations for React/DOM experiences.
 *
 * Motion (the package previously published as `framer-motion`) is the
 * repository's React/DOM animation runtime. Three.js, GSAP, Canvas and WebGL
 * keep their own established systems; this module only owns the reduced-motion
 * contract those React reveals share.
 */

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
 * Builds the `initial` and `transition` props for a one-shot entrance.
 *
 * Under reduced motion the element paints its final state on the first frame
 * (`initial: false`) and the transition collapses to zero duration and delay.
 * Otherwise the authored duration, delay and easing are returned untouched.
 *
 * @param {boolean} shouldReduceMotion - Normalised reduced-motion preference.
 * @param {object} from - The entrance's starting values.
 * @param {{ duration: number, delay?: number, ease?: string }} options
 * @returns {{ initial: object | false, transition: object }}
 */
export function entranceMotion(shouldReduceMotion, from, { duration, delay = 0, ease = 'easeOut' } = {}) {
  return {
    initial: shouldReduceMotion ? false : from,
    transition: {
      duration: shouldReduceMotion ? 0 : duration,
      delay: shouldReduceMotion ? 0 : delay,
      ease,
    },
  };
}
