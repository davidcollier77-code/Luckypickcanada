import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CANADIAN_MAPLE_OUTLINE } from '../app/lib/lucky-meter/medallion';
import {
  MAPLE_CLIP,
  MAPLE_CLIP_ASPECT,
  MAPLE_CLIP_VERTICES,
  mapleClipPath,
} from '../app/lib/lucky-meter/maple-clip';

const stageSource = readFileSync(
  join(process.cwd(), 'components/LuckyMeterStage.jsx'),
  'utf8',
);

function vertices(clip) {
  return clip
    .replace(/^polygon\(/, '')
    .replace(/\)$/, '')
    .split(', ')
    .map((pair) => pair.trim().split(/\s+/).map((value) => Number.parseFloat(value)));
}

describe('the one CSS maple silhouette', () => {
  it('projects the flag’s published outline, not a twenty-point star', () => {
    expect(CANADIAN_MAPLE_OUTLINE).toHaveLength(37);
    expect(MAPLE_CLIP_VERTICES).toBe(37);

    const points = vertices(MAPLE_CLIP);
    expect(points).toHaveLength(37);
    // The government vector's 37 corners: 74 percentages.
    expect((MAPLE_CLIP.match(/%/g) ?? [])).toHaveLength(74);
    // The generic fallback star had a 20-point ring and these two vertices.
    expect(MAPLE_CLIP).not.toContain('57% 24%');
    expect(MAPLE_CLIP).not.toContain('43% 24%');
  });

  it('keeps every vertex inside its box and the leaf upright', () => {
    for (const [left, top] of vertices(MAPLE_CLIP)) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left).toBeLessThanOrEqual(100);
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(100);
    }

    // CSS Y grows downward: the flag leaf's tip is the top-centre vertex.
    const tip = vertices(MAPLE_CLIP).find(([, top]) => top === 0);
    expect(tip).toBeDefined();
    expect(tip[0]).toBeGreaterThan(40);
    expect(tip[0]).toBeLessThan(60);

    // The stem's two cut corners are the lowest vertices, centred under the leaf.
    const stem = vertices(MAPLE_CLIP).filter(([, top]) => top === 100);
    expect(stem).toHaveLength(2);
    for (const [left] of stem) expect(Math.abs(left - 50)).toBeLessThan(5);
  });

  it('preserves the leaf’s true proportions and an optional inset', () => {
    expect(MAPLE_CLIP_ASPECT).toBeCloseTo(74.4 / 80.6, 3);

    const inset = vertices(mapleClipPath({ padding: 0.06 }));
    for (const [left, top] of inset) {
      expect(left).toBeGreaterThanOrEqual(6);
      expect(left).toBeLessThanOrEqual(94);
      expect(top).toBeGreaterThanOrEqual(6);
      expect(top).toBeLessThanOrEqual(94);
    }
  });

  it('is the silhouette the CSS fallback actually uses', () => {
    // One derivation, no second copy and no SVG in the no-WebGL composition.
    expect(stageSource).toContain('const CSS_LEAF_CLIP = mapleClipPath();');
    expect(stageSource).toContain('clipPath: CSS_LEAF_CLIP');
    expect(stageSource).toContain('WebkitClipPath: CSS_LEAF_CLIP');
    expect(stageSource).toContain('aspectRatio: MAPLE_CLIP_ASPECT');
    expect(stageSource).not.toContain('polygon(50% 0%, 57% 24%');
  });
});
