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
  it('projects the flag’s eleven-point outline, not a twenty-point star', () => {
    expect(CANADIAN_MAPLE_OUTLINE).toHaveLength(21);
    expect(MAPLE_CLIP_VERTICES).toBe(21);

    const points = vertices(MAPLE_CLIP);
    expect(points).toHaveLength(21);
    // Eleven points and ten notches: 21 vertices means 42 percentages.
    expect((MAPLE_CLIP.match(/%/g) ?? [])).toHaveLength(42);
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

    // The stem is the lowest vertex and stays centred under the leaf.
    const stem = vertices(MAPLE_CLIP).find(([, top]) => top === 100);
    expect(stem).toBeDefined();
    expect(Math.abs(stem[0] - 50)).toBeLessThan(5);
  });

  it('preserves the leaf’s true proportions and an optional inset', () => {
    expect(MAPLE_CLIP_ASPECT).toBeGreaterThan(0.7);
    expect(MAPLE_CLIP_ASPECT).toBeLessThan(1);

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
