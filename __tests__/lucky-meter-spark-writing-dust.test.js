import { describe, expect, it } from 'vitest';
import {
  SPARK_DUST_CORE_CSS_PX,
  SPARK_DUST_REST_SIZE,
  SPARK_DUST_SETTLE_HOLD_SECONDS,
  SPARK_DUST_WRITING_CSS_PX,
  sparkDustCoreCssPixels,
  sparkDustCssPixels,
  sparkDustHorizontalSpan,
  sparkDustPose,
  sparkDustProjection,
  sparkDustSizeForCssPixels,
} from '../app/lib/lucky-meter/spark-writing-dust';

// The two measured stages: desktop 480 × 631.58 and phone 358.8 × 472.09.
const DESKTOP = { width: 480, height: 631.578125 };
const PHONE = { width: 358.796875, height: 472.09375 };

describe('Spark writing dust', () => {
  it('projects the writing sprite to a real CSS size at either stage height', () => {
    for (const stage of [DESKTOP, PHONE]) {
      const size = sparkDustSizeForCssPixels(SPARK_DUST_WRITING_CSS_PX, stage.height);
      expect(size).toBeGreaterThan(SPARK_DUST_REST_SIZE);
      expect(sparkDustCssPixels(size, stage.height)).toBeCloseTo(SPARK_DUST_WRITING_CSS_PX, 6);
      expect(sparkDustCoreCssPixels(stage.height)).toBeGreaterThanOrEqual(
        SPARK_DUST_CORE_CSS_PX,
      );
    }
    // The authored resting point is about half a CSS pixel, as it is today.
    expect(sparkDustCssPixels(SPARK_DUST_REST_SIZE, DESKTOP.height)).toBeCloseTo(0.53, 2);
    expect(sparkDustCssPixels(SPARK_DUST_REST_SIZE, PHONE.height)).toBeCloseTo(0.4, 2);
  });

  it('never divides by a missing canvas and never returns a non-finite size', () => {
    expect(sparkDustSizeForCssPixels(5.5, 0)).toBe(SPARK_DUST_REST_SIZE);
    expect(sparkDustSizeForCssPixels(5.5, Number.NaN)).toBe(SPARK_DUST_REST_SIZE);
    expect(sparkDustCssPixels(0.1, 0)).toBe(0);
    expect(sparkDustCoreCssPixels(0)).toBe(0);
  });

  it('leaves the authored resting field exactly where it is when idle', () => {
    const pose = sparkDustPose(0, 0.5);
    expect(pose).toMatchObject({ y: 0.2, z: 0, scaleX: 1, scaleY: 1, lean: 0, intensity: 0 });
  });

  it('lifts, widens, brightens and leans the field while writing', () => {
    const pose = sparkDustPose(1, 0.9);
    expect(pose.y).toBeCloseTo(1.0, 6);
    expect(pose.z).toBeCloseTo(0.45, 6);
    expect(pose.scaleX).toBeCloseTo(1.74, 6);
    expect(pose.scaleY).toBeCloseTo(0.85, 6);
    expect(pose.intensity).toBeGreaterThan(0.5);
    // The pen lean is bounded inside the stage, never a full-field shift.
    expect(pose.lean).toBeCloseTo(0.2, 6);
    expect(sparkDustPose(1, 0).lean).toBeCloseTo(-0.25, 6);
    expect(sparkDustPose(1, 1).lean).toBeCloseTo(0.25, 6);
    expect(sparkDustPose(1, Number.NaN).lean).toBeCloseTo(0, 6);
  });

  it('starts in the authored column and ends lifted above the lower half', () => {
    const rest = sparkDustProjection({ blend: 0 });
    expect(rest.topFraction * 100).toBeCloseTo(21.7, 1);
    expect(rest.bottomFraction * 100).toBeCloseTo(75.4, 1);

    const writing = sparkDustProjection({ blend: 1 });
    // The whole field is in the upper half: nothing below 55 %.
    expect(writing.bottomFraction).toBeLessThan(0.55);
    // At least a quarter of the field reaches the top 20 % of the stage.
    expect(writing.topBand).toBeGreaterThan(6 / 38);
    expect(writing.topBand * 38).toBeGreaterThanOrEqual(6);
    expect(writing.topFraction).toBeGreaterThanOrEqual(0);
    expect(writing.bottomFraction).toBeLessThanOrEqual(1);
  });

  it('widens the span past 80 % of the stage at both measured sizes', () => {
    for (const stage of [DESKTOP, PHONE]) {
      const span = sparkDustHorizontalSpan({ blend: 1, ...stage });
      expect(span).toBeGreaterThanOrEqual(0.8);
      expect(span).toBeLessThanOrEqual(1);
    }
    expect(sparkDustHorizontalSpan({ blend: 0, ...DESKTOP })).toBeCloseTo(0.48, 2);
    expect(sparkDustHorizontalSpan({ blend: 1, width: 0, height: 0 })).toBe(0);
  });

  it('keeps the field awake for a short hold after the last glyph', () => {
    expect(SPARK_DUST_SETTLE_HOLD_SECONDS).toBe(2.8);
  });
});
