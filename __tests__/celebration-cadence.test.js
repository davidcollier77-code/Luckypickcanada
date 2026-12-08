import { describe, expect, it } from 'vitest';
import {
  CELEBRATION_PAINT_DELTA_MAX_MS,
  createCelebrationCadence,
} from '../app/lib/lucky-meter/celebration-cadence.js';
import { CELEBRATION_MS } from '../app/lib/lucky-meter/storyboard.js';

/**
 * Drives the gate with a raw callback stream at a fixed refresh rate.
 *
 * The gate receives the measured refresh rate explicitly (as the engine does
 * after `observeRefreshTimestamp`), so this isolates the cadence and paint-delta
 * contract from estimator warm-up.
 */
function drive(hz, { planFps = 60, seconds = 2, durationMs = null } = {}) {
  const gate = createCelebrationCadence();
  const interval = 1000 / hz;
  const callbacks = Math.round(seconds * hz);
  const paints = [];
  let elapsed = 0;
  let previous = null;

  for (let index = 0; index < callbacks; index += 1) {
    const timestamp = 100 + index * interval;
    const deltaMs = previous === null ? 0 : timestamp - previous;
    previous = timestamp;
    elapsed += deltaMs;

    const completed = durationMs !== null && elapsed >= durationMs;
    const result = gate.step({
      timestamp,
      deltaMs,
      planFps,
      refreshRate: hz,
      force: completed,
    });

    if (result.due) {
      paints.push({ timestamp, elapsed, completed, ...result });
      if (completed) break;
    }
  }

  return { gate, callbacks, paints };
}

describe('celebration paint cadence', () => {
  it.each([
    [60, 60, 1],
    [90, 45, 2],
    [120, 60, 2],
    [144, 48, 3],
    [165, 55, 3],
  ])(
    'paints %i Hz callbacks at %i fps (divisor %i) for a 60 fps plan',
    (hz, fps, divisor) => {
      const { callbacks, paints } = drive(hz, { seconds: 2 });
      const cadence = paints[0].cadence;

      expect(callbacks).toBe(Math.round(hz * 2));
      expect(cadence).toEqual({ targetFps: 60, refreshRate: hz, divisor, fps });
      expect(paints.every((paint) => paint.cadence.fps === fps)).toBe(true);
      // Callbacks are the timebase; paints are the rendered stream.
      expect(paints.length).toBeGreaterThanOrEqual(fps * 2 - 1);
      expect(paints.length).toBeLessThanOrEqual(fps * 2 + 2);
      if (fps < hz) expect(paints.length).toBeLessThan(callbacks);
      else expect(paints.length).toBe(callbacks);
    },
  );

  it.each([
    [60, 30, 2],
    [90, 30, 3],
    [120, 30, 4],
    [144, 28.8, 5],
    [165, 27.5, 6],
  ])(
    'paints %i Hz callbacks at %i fps (divisor %i) for the constrained 30 fps plan',
    (hz, fps, divisor) => {
      const { callbacks, paints } = drive(hz, { planFps: 30, seconds: 2 });
      const cadence = paints[0].cadence;

      expect(cadence).toEqual({ targetFps: 30, refreshRate: hz, divisor, fps });
      expect(paints.every((paint) => paint.cadence.fps === fps)).toBe(true);
      expect(paints.length).toBeGreaterThanOrEqual(fps * 2 - 1);
      expect(paints.length).toBeLessThanOrEqual(fps * 2 + 2);
      expect(paints.length).toBeLessThan(callbacks);
    },
  );

  it('keeps painting when a stale cached plan reports a paused 0 fps', () => {
    const gate = createCelebrationCadence();

    const first = gate.step({ timestamp: 100, deltaMs: 0, planFps: 0, refreshRate: 90 });

    expect(first.due).toBe(true);
    // The constrained nominal rate is a finite-sequence fallback, not a claim
    // that the adaptive plan asked for frames.
    expect(first.cadence).toEqual({ targetFps: 30, refreshRate: 90, divisor: 3, fps: 30 });
  });

  it('accumulates the elapsed time since the previous painted frame', () => {
    const gate = createCelebrationCadence();

    const first = gate.step({ timestamp: 100, deltaMs: 0, planFps: 60, refreshRate: 90 });
    expect(first.due).toBe(true);
    expect(first.paintDeltaMs).toBe(0);

    const skipped = gate.step({ timestamp: 111.1, deltaMs: 11.1, planFps: 60, refreshRate: 90 });
    expect(skipped.due).toBe(false);
    expect(skipped.paintDeltaMs).toBe(0);
    expect(gate.pendingMs).toBeCloseTo(11.1, 6);

    const second = gate.step({ timestamp: 122.2, deltaMs: 11.1, planFps: 60, refreshRate: 90 });
    expect(second.due).toBe(true);
    // One paint covers both callbacks: the simulation keeps authored speed.
    expect(second.paintDeltaMs).toBeCloseTo(22.2, 6);
    expect(gate.pendingMs).toBe(0);
  });

  it('clamps a long interruption instead of teleporting the simulation', () => {
    const gate = createCelebrationCadence();
    gate.step({ timestamp: 100, deltaMs: 0, planFps: 60, refreshRate: 90 });

    const stalled = gate.step({ timestamp: 700, deltaMs: 120, planFps: 60, refreshRate: 90 });

    expect(stalled.due).toBe(true);
    expect(stalled.paintDeltaMs).toBe(CELEBRATION_PAINT_DELTA_MAX_MS);
    expect(CELEBRATION_PAINT_DELTA_MAX_MS).toBe(64);
  });

  it('paints the first callback after a visibility reset instead of waiting', () => {
    const gate = createCelebrationCadence();
    gate.step({ timestamp: 100, deltaMs: 0, planFps: 60, refreshRate: 90 });
    gate.step({ timestamp: 111.1, deltaMs: 11.1, planFps: 60, refreshRate: 90 });

    gate.reset();
    expect(gate.pendingMs).toBe(0);

    const resumed = gate.step({ timestamp: 5000, deltaMs: 5, planFps: 60, refreshRate: 90 });
    expect(resumed.due).toBe(true);
    expect(resumed.paintDeltaMs).toBe(5);
  });

  it('keeps the celebration at exactly 12,000 ms and forces its final paint once', () => {
    expect(CELEBRATION_MS).toBe(12_000);

    for (const hz of [60, 90, 120, 144, 165]) {
      const { paints } = drive(hz, { seconds: 12.5, durationMs: CELEBRATION_MS });
      const forced = paints.filter((paint) => paint.completed);

      expect(forced).toHaveLength(1);
      // Completion lands on the first callback at or after 12,000 ms of elapsed
      // time: never early, and never later than one callback period.
      expect(forced[0].elapsed).toBeGreaterThanOrEqual(CELEBRATION_MS);
      expect(forced[0].elapsed).toBeLessThan(CELEBRATION_MS + 1000 / hz);
      expect(paints.at(-1)).toBe(forced[0]);
    }
  });
});
