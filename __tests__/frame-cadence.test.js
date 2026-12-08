import { beforeEach, describe, expect, it } from 'vitest';
import {
  COMMON_REFRESH_RATES,
  REFRESH_GAP_RESET_MS,
  REFRESH_SAMPLE_WINDOW,
  estimateRefreshRate,
  frameStepScale,
  getDisplayRefreshRate,
  isFrameDue,
  observeRefreshTimestamp,
  resetDisplayRefreshRate,
  resolveFrameCadence,
} from '../app/lib/frame-cadence.js';

function timestampsFor(hz, seconds = 2) {
  const step = 1000 / hz;
  const count = Math.floor((seconds * 1000) / step + 0.001);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

function quantizedIntervals(hz, count = 24) {
  const step = 1000 / hz;
  let previous = 0;
  const intervals = [];
  for (let index = 1; index <= count; index += 1) {
    const at = Math.round(index * step);
    intervals.push(at - previous);
    previous = at;
  }
  return intervals;
}

function jitteredCadence(hz, jitterMs, targetFps = 60, seconds = 20, seed = 1) {
  const step = 1000 / hz;
  let state = seed >>> 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };

  let time = 0;
  let previous = null;
  let lastPaint = -Infinity;
  let paints = 0;
  let changes = 0;
  let previousFps = null;
  const intervals = [];

  while (time < seconds * 1000) {
    if (previous !== null) {
      intervals.push(time - previous);
      if (intervals.length > REFRESH_SAMPLE_WINDOW) intervals.shift();
    }
    previous = time;

    const cadence = resolveFrameCadence(targetFps, estimateRefreshRate(intervals));
    if (previousFps !== null && cadence.fps !== previousFps) changes += 1;
    previousFps = cadence.fps;

    if (isFrameDue(lastPaint, time, cadence.fps)) {
      paints += 1;
      lastPaint = time;
    }

    time += step + (random() * 2 - 1) * jitterMs;
  }

  return {
    cadence: resolveFrameCadence(targetFps, estimateRefreshRate(intervals)),
    changes,
    fps: paints / seconds,
  };
}

function simulate(hz, targetFps, seconds = 2) {
  const cadence = resolveFrameCadence(targetFps, hz);
  const timestamps = timestampsFor(hz, seconds);
  let lastPaint = -Infinity;
  let paints = 0;
  for (const timestamp of timestamps) {
    if (isFrameDue(lastPaint, timestamp, cadence.fps)) {
      paints += 1;
      lastPaint = timestamp;
    }
  }
  return { cadence, callbacks: timestamps.length, paints };
}

describe('frame cadence resolution', () => {
  it.each([
    [60, 60, 1],
    [90, 45, 2],
    [120, 60, 2],
    [144, 48, 3],
    [165, 55, 3],
  ])('resolves %i Hz at a 60 FPS target to %i FPS (divisor %i)', (hz, fps, divisor) => {
    expect(resolveFrameCadence(60, hz)).toEqual({
      targetFps: 60,
      refreshRate: hz,
      divisor,
      fps,
    });
  });

  it.each([
    [60, 30, 2],
    [90, 30, 3],
    [120, 30, 4],
    [144, 28.8, 5],
    [165, 27.5, 6],
  ])('resolves %i Hz at a 30 FPS target to %i FPS (divisor %i)', (hz, fps, divisor) => {
    expect(resolveFrameCadence(30, hz)).toEqual({
      targetFps: 30,
      refreshRate: hz,
      divisor,
      fps,
    });
  });

  it('uses the nominal target when the refresh rate is not known', () => {
    expect(resolveFrameCadence(60, null)).toEqual({
      targetFps: 60,
      refreshRate: null,
      divisor: 1,
      fps: 60,
    });
    expect(resolveFrameCadence(60, undefined).fps).toBe(60);
  });

  it('does not invent a cadence for a paused plan', () => {
    expect(resolveFrameCadence(0, 90)).toEqual({
      targetFps: 0,
      refreshRate: 90,
      divisor: 0,
      fps: 0,
    });
  });

  it('keeps an uncommon integer refresh rate on the divisor rule', () => {
    expect(resolveFrameCadence(60, 75)).toMatchObject({ divisor: 2, fps: 37.5 });
    expect(resolveFrameCadence(60, 100)).toMatchObject({ divisor: 2, fps: 50 });
    expect(resolveFrameCadence(60, 180)).toMatchObject({ divisor: 3, fps: 60 });
    expect(resolveFrameCadence(60, 240)).toMatchObject({ divisor: 4, fps: 60 });
  });

  it('does not step the divisor for a noisy estimate just above a boundary', () => {
    expect(resolveFrameCadence(60, 60.5)).toMatchObject({ divisor: 1, fps: 60 });
    expect(resolveFrameCadence(60, 62.5)).toMatchObject({ divisor: 1, fps: 60 });
    expect(resolveFrameCadence(60, 125)).toMatchObject({ divisor: 2, fps: 60 });
    expect(resolveFrameCadence(30, 62.5)).toMatchObject({ divisor: 2, fps: 30 });
    expect(resolveFrameCadence(30, 125)).toMatchObject({ divisor: 4, fps: 30 });
  });
});

describe('refresh-rate estimation', () => {
  it('recognises every common display rate from clean intervals', () => {
    for (const hz of COMMON_REFRESH_RATES) {
      const intervals = Array.from({ length: 8 }, () => 1000 / hz);
      expect(estimateRefreshRate(intervals)).toBe(hz);
    }
  });

  it('ignores dropped callbacks instead of treating them as a faster display', () => {
    const base = 1000 / 90;
    const withDrops = [base, base, base * 2, base, base * 3, base, base, base * 2, base];
    expect(estimateRefreshRate(withDrops)).toBe(90);
  });

  it('returns no estimate before enough valid intervals', () => {
    expect(estimateRefreshRate([])).toBeNull();
    expect(estimateRefreshRate([1000 / 90, 1000 / 90, 1000 / 90])).toBeNull();
    expect(estimateRefreshRate([0, 1000 / 90, 1000 / 90, 1000 / 90])).toBeNull();
  });

  it('reports an uncommon panel rate without snapping it to a common one', () => {
    expect(estimateRefreshRate(Array.from({ length: 8 }, () => 1000 / 75))).toBe(75);
  });

  it('does not snap a steady 180 Hz stream to 165 Hz', () => {
    // 180 is 9.09% above 165; the 8% band leaves it unsnapped and divisor 3
    // still paints every third refresh at 60 FPS.
    expect(estimateRefreshRate(Array.from({ length: 8 }, () => 1000 / 180))).toBe(180);
    expect(resolveFrameCadence(60, 180)).toMatchObject({ divisor: 3, fps: 60 });
  });

  it('recognises whole-millisecond timestamp streams', () => {
    for (const hz of COMMON_REFRESH_RATES) {
      expect(estimateRefreshRate(quantizedIntervals(hz))).toBe(hz);
    }
  });
});

describe('noisy refresh estimation', () => {
  it.each([
    [60, 0.9, 60, 1],
    [90, 0.6, 45, 2],
    [120, 0.45, 60, 2],
    [144, 0.5, 48, 3],
    [165, 0.5, 55, 3],
  ])('holds %i Hz with +/-%s ms jitter at %i FPS (divisor %i)', (hz, jitter, fps, divisor) => {
    const result = jitteredCadence(hz, jitter, 60, 20, hz * 7);

    expect(result.cadence.divisor).toBe(divisor);
    expect(result.cadence.fps).toBe(fps);
    // A borderline estimate must not flip the divisor or churn the monitor target.
    expect(result.changes).toBeLessThanOrEqual(5);
    expect(result.fps).toBeGreaterThanOrEqual(fps - 2.5);
    expect(result.fps).toBeLessThanOrEqual(fps + 1);
  });
});

describe('frame due rule', () => {
  it('paints one callback in two at 45 FPS on a 90 Hz callback stream', () => {
    let lastPaint = -Infinity;
    const paints = [];
    for (let index = 0; index <= 6; index += 1) {
      const timestamp = (index * 1000) / 90;
      if (isFrameDue(lastPaint, timestamp, 45)) {
        paints.push(index);
        lastPaint = timestamp;
      }
    }
    expect(paints).toEqual([0, 2, 4, 6]);
  });

  it('paints every callback at 60 FPS and every third at 48 FPS', () => {
    let lastPaint = -Infinity;
    let sixty = 0;
    for (let index = 0; index <= 12; index += 1) {
      const timestamp = (index * 1000) / 60;
      if (isFrameDue(lastPaint, timestamp, 60)) {
        sixty += 1;
        lastPaint = timestamp;
      }
    }
    expect(sixty).toBe(13);

    lastPaint = -Infinity;
    const fortyEight = [];
    for (let index = 0; index <= 12; index += 1) {
      const timestamp = (index * 1000) / 144;
      if (isFrameDue(lastPaint, timestamp, 48)) {
        fortyEight.push(index);
        lastPaint = timestamp;
      }
    }
    expect(fortyEight).toEqual([0, 3, 6, 9, 12]);
  });

  it('always paints the first frame', () => {
    expect(isFrameDue(-Infinity, 0, 45)).toBe(true);
    expect(isFrameDue(Number.NaN, 0, 45)).toBe(true);
  });
});

describe('per-frame step scaling', () => {
  it('keeps one authored 60 FPS step unchanged', () => {
    expect(frameStepScale(1000 / 60)).toBeCloseTo(1, 6);
  });

  it.each([
    [90, 45, 4 / 3],
    [120, 60, 1],
    [144, 48, 1.25],
    [165, 55, 12 / 11],
  ])('preserves authored speed at %i Hz / %i FPS', (hz, fps, expected) => {
    const frameDelta = 1000 / fps;
    expect(frameDelta).toBeCloseTo(1000 / hz * resolveFrameCadence(60, hz).divisor, 6);
    expect(frameStepScale(frameDelta)).toBeCloseTo(expected, 3);
  });

  it('advances one step on a fresh start and clamps an interruption', () => {
    expect(frameStepScale(0)).toBe(1);
    expect(frameStepScale(undefined)).toBe(1);
    expect(frameStepScale(-20)).toBe(1);
    expect(frameStepScale(10_000)).toBe(3);
    expect(frameStepScale(0.1)).toBe(0.25);
  });
});

describe('shared refresh estimator', () => {
  beforeEach(() => {
    resetDisplayRefreshRate();
  });

  it('learns the display rate from a callback series', () => {
    const timestamps = timestampsFor(90, 0.2);
    let estimate = null;
    for (const timestamp of timestamps) {
      estimate = observeRefreshTimestamp(timestamp);
    }
    expect(estimate).toBe(90);
    expect(getDisplayRefreshRate()).toBe(90);
  });

  it('collapses duplicate same-turn timestamps from sibling loops', () => {
    for (const timestamp of [0, 1000 / 90, 1000 / 90, 2000 / 90, 3000 / 90, 4000 / 90]) {
      observeRefreshTimestamp(timestamp);
    }
    expect(getDisplayRefreshRate()).toBe(90);
  });

  it('clears the window after a suspension instead of recording a slow frame', () => {
    for (const timestamp of timestampsFor(60, 0.2)) observeRefreshTimestamp(timestamp);
    expect(getDisplayRefreshRate()).toBe(60);

    observeRefreshTimestamp(1000);
    expect(getDisplayRefreshRate()).toBeNull();

    for (const timestamp of timestampsFor(90, 0.2)) {
      observeRefreshTimestamp(1000 + timestamp);
    }
    expect(getDisplayRefreshRate()).toBe(90);
  });

  it('resets a non-monotonic timestamp series', () => {
    for (const timestamp of timestampsFor(90, 0.2)) observeRefreshTimestamp(timestamp);
    observeRefreshTimestamp(10);
    expect(getDisplayRefreshRate()).toBeNull();
  });

  it('exposes the same reset boundary the delta uses', () => {
    expect(REFRESH_GAP_RESET_MS).toBe(250);
  });
});

describe('deterministic cadence simulation', () => {
  it.each([
    [60, 60],
    [90, 45],
    [120, 60],
    [144, 48],
    [165, 55],
  ])('on a %i Hz display paints about %i FPS for a 60 FPS plan', (hz, fps) => {
    const { cadence, callbacks, paints } = simulate(hz, 60);

    expect(cadence.fps).toBe(fps);
    expect(paints).toBeGreaterThanOrEqual(fps * 2 - 2);
    expect(paints).toBeLessThanOrEqual(fps * 2 + 2);
    if (hz > 60) expect(paints).toBeLessThan(callbacks);
  });

  it.each([
    [60, 30],
    [90, 30],
    [120, 30],
    [144, 28.8],
    [165, 27.5],
  ])('on a %i Hz display paints about %i FPS for a 30 FPS plan', (hz, fps) => {
    const { cadence, callbacks, paints } = simulate(hz, 30);

    expect(cadence.fps).toBe(fps);
    expect(paints).toBeGreaterThanOrEqual(fps * 2 - 2);
    expect(paints).toBeLessThanOrEqual(fps * 2 + 2);
    if (hz > 30) expect(paints).toBeLessThan(callbacks);
  });
});
