import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MAX_FRAME_DELTA_SECONDS,
  damp,
  dampPerFrame,
  frameDelta,
  rateForPerFrame,
} from '../app/lib/lucky-meter/motion-time.js';

const sceneSource = readFileSync(
  join(process.cwd(), 'app/lib/lucky-meter/meter-scene.js'),
  'utf8',
);

describe('frame delta', () => {
  it('falls back to one 60 Hz frame when there is no previous clock', () => {
    expect(frameDelta(0, 0.016)).toBeCloseTo(1 / 60, 9);
    expect(frameDelta(undefined, 1)).toBeCloseTo(1 / 60, 9);
    expect(frameDelta(Number.NaN, 1)).toBeCloseTo(1 / 60, 9);
  });

  it('clamps a paused or backwards clock instead of jumping', () => {
    expect(frameDelta(1, 1)).toBe(0);
    expect(frameDelta(2, 1)).toBe(0);
    expect(frameDelta(1, 9)).toBe(MAX_FRAME_DELTA_SECONDS);
  });
});

describe('frame-rate-independent damping', () => {
  it('keeps the authored per-frame fraction at its own refresh rate', () => {
    const rate = rateForPerFrame(0.4, 60);
    expect(damp(0, 1, rate, 1 / 60)).toBeCloseTo(0.4, 9);
    const gentle = rateForPerFrame(0.18, 60);
    expect(damp(0, 1, gentle, 1 / 60)).toBeCloseTo(0.18, 9);
  });

  it('converges identically at 30, 60 and 120 fps', () => {
    const run = (fps) => {
      let value = 0;
      const frames = Math.round(fps * 0.5);
      for (let frame = 0; frame < frames; frame += 1) {
        value = dampPerFrame(value, 1, 0.2, 1 / fps);
      }
      return value;
    };
    const thirty = run(30);
    const sixty = run(60);
    const oneTwenty = run(120);
    expect(sixty).toBeCloseTo(thirty, 9);
    expect(oneTwenty).toBeCloseTo(thirty, 9);
    // Half a second of a 0.2-per-frame pass is substantial, not instantaneous.
    expect(thirty).toBeGreaterThan(0.95);
    expect(thirty).toBeLessThan(1);
  });

  it('never overshoots the target and ignores a zero rate', () => {
    expect(damp(0.25, 1, 0, 1 / 60)).toBe(0.25);
    for (const rate of [1, 12, 40]) {
      const value = damp(0.25, 1, rate, 0.1);
      expect(value).toBeGreaterThanOrEqual(0.25);
      expect(value).toBeLessThanOrEqual(1);
    }
    expect(damp(1, 0, 20, 0.1)).toBeLessThan(1);
    expect(damp(1, 0, 20, 0.1)).toBeGreaterThan(0);
  });
});

describe('the scene has one smoothing layer', () => {
  it('assigns the reveal\'s wheel angle directly instead of damping it again', () => {
    expect(sceneSource).toContain('state.wheelAngle = state.targetWheelAngle;');
    expect(sceneSource).not.toMatch(/state\.wheelAngle\s*\+=/);
    expect(sceneSource).not.toMatch(/state\.wheelAngle\s*\+=\s*\(/);
  });

  it('drives the medallion flip from the storyboard progress alone', () => {
    expect(sceneSource).toContain('const flip = medallionFlip(leaf);');
    expect(sceneSource).not.toMatch(/medallion\.rotation\.y = leaf \* Math\.PI/);
  });
});
