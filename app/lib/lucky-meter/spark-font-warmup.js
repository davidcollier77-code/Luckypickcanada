/**
 * Entry warm-up for the finale's display face.
 *
 * The Little Spark is written in the Playfair Display italic cut. The face has
 * `display: swap` and is not preloaded, so without this warm-up the browser
 * fetches it when the Spark mounts, at the end of the reading. That request and
 * the glyph swap are avoidable: the entry transition has already prepared the
 * whole experience by then.
 *
 * The face is resolved from the real Next.js font variable, so this warms the
 * exact generated family the CSS uses. A missing loader, a failed fetch or the
 * bounded timeout reports skipped, never ready, and never blocks the finale.
 */

import { warmSparkFont } from './font-readiness.js';

/**
 * The hub's `prepareForExperience` hook.
 *
 * @returns {Promise<{ ready?: boolean, skipped?: boolean, reason: string }>}
 */
export function prepareForExperience() {
  return warmSparkFont();
}

export default prepareForExperience;
