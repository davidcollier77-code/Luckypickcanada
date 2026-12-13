/**
 * Entry warm-up for the tier celebration.
 *
 * The event engine compiles its shader programs when its surface is created,
 * which is the first frame after Start. That compile is genuine first-use work.
 * This module pays it during the entry transition instead, on a temporary 1x1
 * surface, with the exact same programs, then releases the surface.
 *
 * The celebration keeps its own engine, canvases and quality. This adds no
 * renderer, no frame loop, no cue and no visual output.
 *
 * The warm-up is deliberately bounded by policy:
 *   - Reduced motion never creates the engine, so there is nothing to compile.
 *   - A constrained tier, Save-Data or a no-prefetch plan skips it: a short-lived
 *     extra WebGL context is not worth the memory and driver cost there, and the
 *     existing static glow fallback is unchanged.
 * Every outcome path (meteor shower, lightning, fireworks) shares the same
 * programs, so one warm-up covers all three.
 */

import { getAdaptivePlan } from '../adaptive-performance.js';
import { prefersReducedMotion } from '../graphics-capabilities.js';
import { warmCosmicEventPrograms } from '../../../components/cosmic-event-engine.js';

/**
 * The hub's `prepareForExperience` hook.
 *
 * @returns {{ skipped: true, reason: string } | { surfaces: number }}
 */
export function prepareForExperience() {
  if (prefersReducedMotion()) {
    return { skipped: true, reason: 'reduced-motion' };
  }
  const plan = getAdaptivePlan();
  if (
    !plan ||
    plan.tier === 'constrained' ||
    plan.saveData === true ||
    plan.prefetch === 'none'
  ) {
    return { skipped: true, reason: 'constrained-device' };
  }
  return warmCosmicEventPrograms();
}

export default prepareForExperience;
