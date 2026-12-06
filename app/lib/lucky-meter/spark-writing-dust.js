/**
 * The Lucky Meter dust's Spark-writing pose.
 *
 * The dust is one existing `createParticleField` Points object. This module
 * owns only the numbers that make it visible during the Spark: the projected
 * sprite size, the writing envelope, and the field's projected place in the
 * stage. It is pure, so the scene and the tests share one description.
 */

/** 2 × the camera distance at the stage's 4.1-unit vertical extent. */
export const SPARK_DUST_VIEW_SCALE = 14.298;

/** The authored resting size parameter (about half a CSS pixel). */
export const SPARK_DUST_REST_SIZE = 0.012;

/** A writing mote is a real sprite, not a single device pixel. */
export const SPARK_DUST_WRITING_CSS_PX = 5.5;
export const SPARK_DUST_CORE_CSS_PX = 2.5;

/** The soft sprite's opaque core covers this much of its diameter. */
export const SPARK_DUST_CORE_FRACTION = 0.5;

/** The dust field's authored spread and the stage's framing. */
export const SPARK_DUST_SPREAD_X = 1.5;
export const SPARK_DUST_SPREAD_Y = 2.2;
export const SPARK_DUST_STAGE_EXTENT = 4.1;
export const SPARK_DUST_STAGE_LOOK_Y = 0.14;

/** The writing pose: rise into the upper field, forward, wider, brighter. */
export const SPARK_DUST_REST_Y = 0.2;
export const SPARK_DUST_WRITING_Y = 1.0;
export const SPARK_DUST_WRITING_Z = 0.45;
export const SPARK_DUST_WRITING_SCALE_X = 1.74;
export const SPARK_DUST_WRITING_SCALE_Y = 0.85;
export const SPARK_DUST_PEN_SWING = 0.5;
export const SPARK_DUST_INTENSITY = 0.55;

/** How long the field stays lifted after the last glyph. */
export const SPARK_DUST_SETTLE_HOLD_SECONDS = 2.8;

/** Per-frame approach toward the writing pose (converted to a time rate). */
export const SPARK_DUST_BLEND_PER_FRAME = 0.14;

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

/**
 * The world size that projects a point sprite to a requested CSS diameter.
 *
 * Three.js sizes an attenuated point by `size × (drawingBufferHeight / 2) /
 * distance`. Passing the CSS height keeps the requested size correct at every
 * device pixel ratio, because the drawing buffer is the CSS height times the
 * ratio.
 */
export function sparkDustSizeForCssPixels(cssPixels, canvasCssHeight) {
  const size = Number(cssPixels);
  const height = Number(canvasCssHeight);
  if (!Number.isFinite(size) || size <= 0) return SPARK_DUST_REST_SIZE;
  if (!Number.isFinite(height) || height <= 0) return SPARK_DUST_REST_SIZE;
  return (size * SPARK_DUST_VIEW_SCALE) / height;
}

/** The inverse: the CSS diameter a world size projects at a canvas height. */
export function sparkDustCssPixels(worldSize, canvasCssHeight) {
  const size = Number(worldSize);
  const height = Number(canvasCssHeight);
  if (!Number.isFinite(size) || size <= 0) return 0;
  if (!Number.isFinite(height) || height <= 0) return 0;
  return (size * height) / SPARK_DUST_VIEW_SCALE;
}

/** The projected diameter of the opaque core at a canvas height. */
export function sparkDustCoreCssPixels(canvasCssHeight) {
  return (
    sparkDustCssPixels(
      sparkDustSizeForCssPixels(SPARK_DUST_WRITING_CSS_PX, canvasCssHeight),
      canvasCssHeight,
    ) * SPARK_DUST_CORE_FRACTION
  );
}

/**
 * The writing pose at a blend of 0 (authored rest) to 1 (fully written).
 * `penX` is the measured writing tip across the text line, 0–1.
 */
export function sparkDustPose(blend = 0, penX = 0.5) {
  const b = clamp01(blend);
  // A missing or broken pen measurement keeps the field centred rather than
  // leaning it to the left edge.
  const pen = Number.isFinite(Number(penX)) ? clamp01(penX) : 0.5;
  return {
    blend: b,
    y: SPARK_DUST_REST_Y + (SPARK_DUST_WRITING_Y - SPARK_DUST_REST_Y) * b,
    z: SPARK_DUST_WRITING_Z * b,
    scaleX: 1 + (SPARK_DUST_WRITING_SCALE_X - 1) * b,
    scaleY: 1 + (SPARK_DUST_WRITING_SCALE_Y - 1) * b,
    lean: (pen - 0.5) * SPARK_DUST_PEN_SWING * b,
    intensity: SPARK_DUST_INTENSITY * b,
  };
}

/** The stage's visible world band: the camera's look-at height and extent. */
export function sparkDustVisibleBand() {
  const top = SPARK_DUST_STAGE_LOOK_Y + SPARK_DUST_STAGE_EXTENT / 2;
  return { top, bottom: SPARK_DUST_STAGE_LOOK_Y - SPARK_DUST_STAGE_EXTENT / 2 };
}

/**
 * Where the field lands in the stage, as 0–1 fractions from the stage's top.
 *
 * At blend 0 this is the authored 21.7 %–75.4 % column; at blend 1 it is a
 * lifted, wider band whose bottom stays above 55 % and whose top third reaches
 * the top 20 %. The returned `topBand` counts motes inside that top fifth for a
 * uniform field.
 */
export function sparkDustProjection({ blend = 0 } = {}) {
  const pose = sparkDustPose(blend, 0.5);
  const { top: visibleTop, bottom: visibleBottom } = sparkDustVisibleBand();
  const half = (SPARK_DUST_SPREAD_Y / 2) * pose.scaleY;
  const top = pose.y + half;
  const bottom = pose.y - half;
  const extent = SPARK_DUST_STAGE_EXTENT;
  const topFraction = (visibleTop - top) / extent;
  const bottomFraction = (visibleTop - bottom) / extent;
  const topThreshold = visibleTop - extent * 0.2;
  const topBand =
    top <= bottom
      ? 0
      : Math.max(0, Math.min(1, (top - topThreshold) / (top - bottom)));
  return {
    topFraction,
    bottomFraction,
    topBand,
    visibleTop,
    visibleBottom,
  };
}

/**
 * The field's horizontal span as a fraction of the stage width. The field is
 * centred, so its span is twice its half-width over the stage's half-width.
 */
export function sparkDustHorizontalSpan({ blend = 0, width = 0, height = 0 } = {}) {
  const stageWidth = Number(width);
  const stageHeight = Number(height);
  if (
    !Number.isFinite(stageWidth) ||
    stageWidth <= 0 ||
    !Number.isFinite(stageHeight) ||
    stageHeight <= 0
  ) {
    return 0;
  }
  const pose = sparkDustPose(blend, 0.5);
  const halfStageWidth = (SPARK_DUST_STAGE_EXTENT * (stageWidth / stageHeight)) / 2;
  const halfSpan = (SPARK_DUST_SPREAD_X / 2) * pose.scaleX;
  return Math.min(1, halfSpan / halfStageWidth);
}
