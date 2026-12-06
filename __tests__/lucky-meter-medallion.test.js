import { describe, expect, it } from 'vitest';
import {
  CANADIAN_MAPLE_OUTLINE,
  CANADIAN_MAPLE_POINTS,
  MEDALLION_FLIP_END,
  medallionFlip,
  medallionVeinTargets,
} from '../app/lib/lucky-meter/medallion.js';

function signedArea(polygon) {
  let area = 0;
  for (let index = 0; index < polygon.length; index += 1) {
    const [x1, y1] = polygon[index];
    const [x2, y2] = polygon[(index + 1) % polygon.length];
    area += x1 * y2 - x2 * y1;
  }
  return area / 2;
}

/** Positive when the turn through `middle` is left-handed. */
function turn(points) {
  const [[ax, ay], [bx, by], [cx, cy]] = points;
  return (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
}

/** Every outline vertex that is a point of the leaf, not a notch. */
function convexPoints(polygon) {
  const orientation = Math.sign(signedArea(polygon));
  return polygon.filter((_, index) => {
    const before = polygon[(index - 1 + polygon.length) % polygon.length];
    const current = polygon[index];
    const after = polygon[(index + 1) % polygon.length];
    return Math.sign(turn([before, current, after])) === orientation;
  });
}

function pointInPolygon([x, y], polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

describe('Canadian 11-point medallion blade', () => {
  it('has exactly eleven points separated by ten notches', () => {
    // Point, notch, point … with the stem's flat bottom closing the shape.
    expect(CANADIAN_MAPLE_POINTS).toHaveLength(11);
    expect(CANADIAN_MAPLE_OUTLINE).toHaveLength(21);
    expect(convexPoints(CANADIAN_MAPLE_OUTLINE)).toHaveLength(11);
    for (let index = 0; index < CANADIAN_MAPLE_POINTS.length; index += 1) {
      const notch = CANADIAN_MAPLE_OUTLINE[index * 2 + 1];
      if (!notch) break;
      // Every notch really is inward: closer to the centre than both points
      // it separates, so the silhouette has teeth rather than a smooth shield.
      const before = CANADIAN_MAPLE_POINTS[index];
      const after = CANADIAN_MAPLE_POINTS[index + 1];
      expect(Math.hypot(...notch)).toBeLessThan(Math.hypot(...before));
      if (after) expect(Math.hypot(...notch)).toBeLessThan(Math.hypot(...after));
    }
  });

  it('keeps the National Flag leaf proportions and a symmetric blade', () => {
    for (const [x, y] of CANADIAN_MAPLE_OUTLINE) {
      const mirror = CANADIAN_MAPLE_OUTLINE.find(
        ([otherX, otherY]) => Math.abs(otherX + x) < 1e-9 && Math.abs(otherY - y) < 1e-9,
      );
      expect(mirror).toBeDefined();
    }

    const xs = CANADIAN_MAPLE_OUTLINE.map((point) => point[0]);
    const ys = CANADIAN_MAPLE_OUTLINE.map((point) => point[1]);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    // The flag leaf is 74.4 wide by 80.6 tall: taller than it is wide, with a
    // short flat-cut stem. A star silhouette spreads across the full circle.
    expect(height).toBeCloseTo(1.74, 6);
    expect(width / height).toBeCloseTo(74.4 / 80.6, 3);
    expect(Math.max(...ys)).toBeCloseTo(0.87, 3);
    expect(Math.min(...ys)).toBeCloseTo(-0.87, 3);
    // One apex only: the outline is a closed polygon without a repeated point.
    expect(CANADIAN_MAPLE_OUTLINE.filter(([x, y]) => x === 0 && y > 0.8)).toHaveLength(1);
    // No point reaches down beside the stem, which is what made the first
    // outline read as an eleven-pointed star.
    expect(Math.min(...CANADIAN_MAPLE_POINTS.map(([, y]) => y))).toBeGreaterThan(-0.9);
  });
});

describe('medallion flip', () => {
  it('starts and ends exactly, and lands on the settled side', () => {
    const start = medallionFlip(0);
    const end = medallionFlip(1);
    expect(start.turn).toBe(0);
    expect(start.lift).toBe(0);
    expect(start.scale).toBe(1);
    expect(end.turn).toBeCloseTo(Math.PI, 9);
    expect(end.lift).toBeCloseTo(0.37, 6);
    expect(end.scale).toBeCloseTo(0.55, 6);
    expect(end.tilt).toBeCloseTo(0, 6);
    expect(MEDALLION_FLIP_END).toMatchObject(end);
  });

  it('winds back before turning, then turns with weight and settles', () => {
    let earliest = 0;
    for (let step = 0; step <= 100; step += 1) {
      const frame = medallionFlip(step / 100);
      earliest = Math.min(earliest, frame.turn);
      expect(Number.isFinite(frame.turn)).toBe(true);
      expect(Math.abs(frame.tilt)).toBeLessThanOrEqual(0.07);
      expect(frame.glint).toBeGreaterThanOrEqual(0);
      expect(frame.glint).toBeLessThanOrEqual(1 + 1e-9);
      expect(frame.scale).toBeLessThanOrEqual(1);
      expect(frame.scale).toBeGreaterThanOrEqual(0.55 - 1e-9);
    }
    // The visible anticipation is what makes the medal feel heavy.
    expect(earliest).toBeLessThan(-0.02);

    let previous = medallionFlip(0.3).turn;
    for (let step = 31; step <= 100; step += 1) {
      const turnValue = medallionFlip(step / 100).turn;
      expect(turnValue).toBeGreaterThanOrEqual(previous - 1e-9);
      previous = turnValue;
    }
  });

  it('is a pure function of progress and clamps out-of-range input', () => {
    expect(medallionFlip(0.42)).toEqual(medallionFlip(0.42));
    expect(medallionFlip(-1)).toEqual(medallionFlip(0));
    expect(medallionFlip(2)).toEqual(medallionFlip(1));
    expect(medallionFlip(undefined).progress).toBe(0);
  });
});

describe('medallion veins', () => {
  it('keeps every raised vein inside the blade and symmetric', () => {
    const targets = medallionVeinTargets();
    expect(targets.length).toBeGreaterThanOrEqual(6);
    for (const point of targets) {
      expect(pointInPolygon(point, CANADIAN_MAPLE_OUTLINE)).toBe(true);
    }
    // Every off-axis vein has a mirrored partner.
    for (const [x, y] of targets) {
      if (Math.abs(x) < 1e-9) continue;
      expect(targets.some(([ox, oy]) => Math.abs(ox + x) < 1e-9 && Math.abs(oy - y) < 1e-9)).toBe(
        true,
      );
    }
  });
});
