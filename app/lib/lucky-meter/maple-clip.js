/**
 * The one CSS maple silhouette.
 *
 * The production medallion, its gold reverse and the pointer leaf are built
 * from the National Flag of Canada's 11-point outline in `medallion.js`. The
 * CSS fallback, used before the first WebGL frame and permanently when WebGL
 * is unavailable or its context is lost, used to approximate that leaf with a
 * generic 20-point star. This module projects the *same* shared outline into a
 * CSS `polygon()` so both renderers present one recognizable Canadian leaf.
 *
 * The projection preserves the outline's true aspect ratio: the leaf is bottom
 * heavy and slightly narrower than it is tall, exactly like the flag leaf. The
 * polygon is ordered top-down because CSS Y grows downward.
 */
import { CANADIAN_MAPLE_OUTLINE } from './medallion.js';

function outlineBounds(points) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

const BOUNDS = outlineBounds(CANADIAN_MAPLE_OUTLINE);
const WIDTH = BOUNDS.maxX - BOUNDS.minX || 1;
const HEIGHT = BOUNDS.maxY - BOUNDS.minY || 1;

/** The leaf's width-to-height ratio, so the fallback boxes never stretch it. */
export const MAPLE_CLIP_ASPECT = WIDTH / HEIGHT;

/** The number of silhouette vertices: the flag's 37 published corners. */
export const MAPLE_CLIP_VERTICES = CANADIAN_MAPLE_OUTLINE.length;

/**
 * Projects the shared Canadian outline onto a CSS `polygon()`.
 *
 * @param {{ padding?: number, precision?: number }} [options]
 * @param {number} [options.padding] Inset as a fraction of the box (0–0.2), so
 *   a caller can leave room for a rim without changing the silhouette.
 * @param {number} [options.precision] Decimal places; accepted for callers that
 *   pin their own output, and clamped to a sensible range.
 * @returns {string} A CSS `polygon(...)` with one vertex per outline point.
 */
export function mapleClipPath(options = {}) {
  const padding = Math.max(0, Math.min(0.2, Number(options?.padding) || 0));
  const precision = Math.max(0, Math.min(6, Math.floor(Number(options?.precision) || 4)));
  const span = 100 - padding * 200;
  const inset = padding * 100;
  const points = CANADIAN_MAPLE_OUTLINE.map(([x, y]) => {
    const left = inset + ((x - BOUNDS.minX) / WIDTH) * span;
    const top = inset + ((BOUNDS.maxY - y) / HEIGHT) * span;
    const leftText = `${Number(left.toFixed(precision))}%`;
    const topText = `${Number(top.toFixed(precision))}%`;
    return `${leftText} ${topText}`;
  });
  return `polygon(${points.join(', ')})`;
}

/** The default clip for every fallback leaf at its natural size. */
export const MAPLE_CLIP = mapleClipPath();
