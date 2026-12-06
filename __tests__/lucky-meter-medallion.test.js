import { describe, expect, it } from 'vitest';
import {
  CANADIAN_MAPLE_OUTLINE,
  CANADIAN_MAPLE_POINTS,
  MEDALLION_BLADE,
  MEDALLION_ENAMEL,
  MEDALLION_FLIP_END,
  MEDALLION_VEIN,
  medallionFlip,
  medallionVeinTargets,
} from '../app/lib/lucky-meter/medallion.js';
import { buildMapleLeafGeometry, polygonArea } from '../app/lib/gpu-geometry.js';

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

function cross2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function triangleContains(point, a, b, c) {
  const d1 = cross2(a, b, point);
  const d2 = cross2(b, c, point);
  const d3 = cross2(c, a, point);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

function distanceToSegment([x, y], [ax, ay], [bx, by]) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)),
  );
  return Math.hypot(x - ax - t * vx, y - ay - t * vy);
}

function distanceToPolygon(point, polygon) {
  let shortest = Infinity;
  for (let index = 0; index < polygon.length; index += 1) {
    shortest = Math.min(
      shortest,
      distanceToSegment(point, polygon[index], polygon[(index + 1) % polygon.length]),
    );
  }
  return shortest;
}

describe('Canadian 11-point medallion blade', () => {
  it('uses the National Flag leaf polygon, including its narrow stem', () => {
    expect(CANADIAN_MAPLE_POINTS).toHaveLength(11);
    // The government vector's corners and arc ends, not a constructed ring.
    expect(CANADIAN_MAPLE_OUTLINE).toHaveLength(37);
    for (const tip of CANADIAN_MAPLE_POINTS) {
      expect(
        CANADIAN_MAPLE_OUTLINE.some(([x, y]) => Math.hypot(x - tip[0], y - tip[1]) < 1e-9),
      ).toBe(true);
    }

    const lowest = [...CANADIAN_MAPLE_OUTLINE].sort((a, b) => a[1] - b[1]).slice(0, 2);
    expect(lowest[0][1]).toBeCloseTo(-0.87, 6);
    expect(lowest[1][1]).toBeCloseTo(-0.87, 6);
    // The stem's cut base is narrow. A star's lowest points spread wide.
    expect(Math.max(...lowest.map(([x]) => Math.abs(x)))).toBeLessThan(0.05);

    // The throat where the stem meets the lower lobes sits above the base and
    // is slightly wider, exactly like the flag's short stalk.
    const throat = CANADIAN_MAPLE_OUTLINE.filter(([, y]) => Math.abs(y + 0.455) < 0.005);
    expect(throat).toHaveLength(2);
    expect(Math.abs(throat[0][0])).toBeCloseTo(0.0674, 3);
  });

  it('keeps the flag’s varied, deep V notches rather than a ring of teeth', () => {
    const radii = CANADIAN_MAPLE_POINTS.map(([x, y]) => Math.hypot(x, y));
    let deep = 0;
    for (let index = 0; index < CANADIAN_MAPLE_POINTS.length - 1; index += 1) {
      // Points and notches alternate in the outline from the lower-left lobe.
      const start = 3 + index * 3;
      const notch = CANADIAN_MAPLE_OUTLINE.slice(start + 1, start + 3);
      const deepest = Math.min(...notch.map(([x, y]) => Math.hypot(x, y)));
      const shallowerTip = Math.min(radii[index], radii[index + 1]);
      expect(deepest).toBeLessThan(shallowerTip);
      if (deepest < shallowerTip * 0.8) deep += 1;
    }
    // Four of the flag's ten valleys are deep cuts — the lower and near-apex
    // pairs — while the side valleys are shallow shoulders. A star is even.
    expect(deep).toBe(4);
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.2);
  });

  it('caps the concave flag outline without bridging its notches', () => {
    const mesh = buildMapleLeafGeometry({
      outline: CANADIAN_MAPLE_OUTLINE,
      ...MEDALLION_BLADE,
      clipCap: true,
    });
    const halfThickness = MEDALLION_BLADE.thickness / 2;
    const caps = [];
    for (let index = 0; index < mesh.indices.length; index += 3) {
      const triangle = [
        mesh.indices[index],
        mesh.indices[index + 1],
        mesh.indices[index + 2],
      ];
      // The cap is the only surface whose three vertices sit at the plateau's
      // height; every bevel-band triangle includes a lower shoulder vertex.
      // Positions arrive as Float32, so allow for the quantisation of 0.06.
      if (
        triangle.every(
          (vertex) => mesh.positions[vertex * 3 + 2] >= halfThickness - 1e-6,
        )
      ) {
        caps.push(
          triangle.map((vertex) => [
            mesh.positions[vertex * 3],
            mesh.positions[vertex * 3 + 1],
          ]),
        );
      }
    }

    // A fan has one triangle per outline edge and overfills the concave cap;
    // ear clipping has exactly n - 2 triangles and covers the plateau exactly.
    expect(caps).toHaveLength(CANADIAN_MAPLE_OUTLINE.length - 2);
    let capArea = 0;
    for (const [a, b, c] of caps) capArea += Math.abs(cross2(a, b, c)) / 2;
    const centreX =
      CANADIAN_MAPLE_OUTLINE.reduce((sum, point) => sum + point[0], 0) /
      CANADIAN_MAPLE_OUTLINE.length;
    const centreY =
      CANADIAN_MAPLE_OUTLINE.reduce((sum, point) => sum + point[1], 0) /
      CANADIAN_MAPLE_OUTLINE.length;
    const plateau = CANADIAN_MAPLE_OUTLINE.map(([x, y]) => [
      centreX + (x - centreX) * 0.855,
      centreY + (y - centreY) * 0.855,
    ]);
    expect(capArea).toBeCloseTo(Math.abs(polygonArea(plateau)), 6);

    // This point is outside the blade but inside the old fan triangle from the
    // origin to vertices 11 and 12; the notch must stay open.
    const notch = [-0.30369, 0.24277];
    expect(caps.some(([a, b, c]) => triangleContains(notch, a, b, c))).toBe(false);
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
    // short stem and broad lower lobes.
    expect(height).toBeCloseTo(1.74, 6);
    expect(width / height).toBeCloseTo(74.4 / 80.6, 3);
    expect(Math.max(...ys)).toBeCloseTo(0.87, 3);
    expect(Math.min(...ys)).toBeCloseTo(-0.87, 3);
    // One apex only: the outline is a closed polygon without a repeated point.
    expect(CANADIAN_MAPLE_OUTLINE.filter(([x, y]) => x === 0 && y > 0.8)).toHaveLength(1);
    // The two lower lobes flank the stem, above its cut base.
    const lower = CANADIAN_MAPLE_POINTS.filter(([, y]) => y < -0.4);
    expect(lower).toHaveLength(2);
    for (const [x, y] of lower) {
      expect(Math.abs(x)).toBeCloseTo(0.438, 3);
      expect(y).toBeCloseTo(-0.520, 3);
    }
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
  it('keeps every raised vein inside the enamel with its full width', () => {
    const targets = medallionVeinTargets();
    expect(targets.length).toBeGreaterThanOrEqual(6);
    const enamel = CANADIAN_MAPLE_OUTLINE.map(([x, y]) => [
      x * MEDALLION_ENAMEL.scale,
      y * MEDALLION_ENAMEL.scale,
    ]);
    for (const point of targets) {
      expect(pointInPolygon(point, CANADIAN_MAPLE_OUTLINE)).toBe(true);
      // The cylinder has a 0.007 radius, so the endpoint must clear the
      // enamel edge by more than that, not merely sit inside the outline.
      expect(pointInPolygon(point, enamel)).toBe(true);
      expect(distanceToPolygon(point, enamel)).toBeGreaterThan(MEDALLION_VEIN.radius);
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
