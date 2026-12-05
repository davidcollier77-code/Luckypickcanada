import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SPARK_FONT_LOAD_MS,
  canStartSparkNow,
  waitForSparkFont,
} from '../app/lib/lucky-meter/font-readiness';
import {
  getSparkCharacterScheduleMs,
  getSparkRevealedCountAt,
} from '../app/lib/lucky-meter/storyboard';

const MESSAGE = 'A small light is enough.';

describe('Lucky Meter Spark resume', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('maps the saved elapsed time onto the exact written glyph', () => {
    const schedule = getSparkCharacterScheduleMs(MESSAGE);

    expect(getSparkRevealedCountAt(schedule, 0)).toBe(0);
    expect(getSparkRevealedCountAt(schedule, schedule[0] - 0.5)).toBe(0);
    expect(getSparkRevealedCountAt(schedule, schedule[0])).toBe(1);
    expect(getSparkRevealedCountAt(schedule, schedule[2])).toBe(3);
    expect(getSparkRevealedCountAt(schedule, 1_000_000)).toBe(schedule.length);
    expect(getSparkRevealedCountAt([], 1_000)).toBe(0);
    expect(getSparkRevealedCountAt(null, 1_000)).toBe(0);
    expect(getSparkRevealedCountAt(schedule, Number.NaN)).toBe(0);
    expect(getSparkRevealedCountAt(schedule, -100)).toBe(0);
  });

  it('starts synchronously when the face is loaded or unsupported', () => {
    const loaded = { check: vi.fn(() => true), load: vi.fn() };
    expect(canStartSparkNow({ fonts: loaded })).toBe(true);
    expect(loaded.load).not.toHaveBeenCalled();

    expect(canStartSparkNow({ fonts: null })).toBe(true);
    expect(canStartSparkNow({ fonts: loaded, reducedMotion: true })).toBe(true);

    const loading = { check: vi.fn(() => false), load: vi.fn() };
    expect(canStartSparkNow({ fonts: loading })).toBe(false);
    expect(loading.load).not.toHaveBeenCalled();
  });

  it('treats an already-loaded face as ready without loading again', async () => {
    const fonts = { check: vi.fn(() => true), load: vi.fn() };

    await expect(waitForSparkFont({ fonts })).resolves.toEqual({
      ready: true,
      reason: 'loaded',
    });
    expect(fonts.load).not.toHaveBeenCalled();
  });

  it('loads the italic face and resolves once it settles', async () => {
    const fonts = {
      check: vi.fn(() => false),
      load: vi.fn(() => Promise.resolve([])),
    };

    await expect(waitForSparkFont({ fonts })).resolves.toEqual({
      ready: true,
      reason: 'loaded',
    });
    expect(fonts.load).toHaveBeenCalledWith('italic 600 16px "Playfair Display"');
  });

  it('never waits beyond the bounded 1,200 ms gate', async () => {
    vi.useFakeTimers();
    const fonts = {
      check: () => false,
      load: () => new Promise(() => {}),
    };

    const pending = waitForSparkFont({ fonts });
    await vi.advanceTimersByTimeAsync(SPARK_FONT_LOAD_MS);

    await expect(pending).resolves.toEqual({
      ready: false,
      reason: 'timeout',
    });
  });

  it('never throws when the face is unsupported or fails to load', async () => {
    await expect(waitForSparkFont({ fonts: null })).resolves.toEqual({
      ready: false,
      reason: 'unsupported',
    });

    const throwing = {
      check: () => {
        throw new Error('broken');
      },
      load: () => {
        throw new Error('blocked');
      },
    };
    await expect(waitForSparkFont({ fonts: throwing })).resolves.toEqual({
      ready: false,
      reason: 'load-failed',
    });

    const rejecting = {
      check: () => false,
      load: () => Promise.reject(new Error('blocked')),
    };
    await expect(waitForSparkFont({ fonts: rejecting })).resolves.toEqual({
      ready: false,
      reason: 'load-failed',
    });
  });

  it('skips the gate under reduced motion', async () => {
    const fonts = { check: vi.fn(), load: vi.fn() };

    await expect(waitForSparkFont({ fonts, reducedMotion: true })).resolves.toEqual(
      { ready: false, reason: 'reduced-motion' },
    );
    expect(fonts.load).not.toHaveBeenCalled();
  });
});
