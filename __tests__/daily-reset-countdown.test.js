import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  formatDailyResetRemaining,
  getDailyResetState,
  getLocalDateKey,
  getNextLocalMidnight,
} from '../app/lib/daily-reset.js';

const read = (path) => readFileSync(join(process.cwd(), path), 'utf8');

describe('shared daily-reset clock', () => {
  it('uses the visitor local date and the next local midnight', () => {
    const date = new Date(2026, 10, 9, 23, 30, 0, 0);

    expect(getLocalDateKey(date)).toBe('2026-11-09');
    expect(getNextLocalMidnight(date).getTime()).toBe(
      new Date(2026, 10, 10, 0, 0, 0, 0).getTime(),
    );
    expect(getDailyResetState(date)).toMatchObject({
      dateKey: '2026-11-09',
      remainingMs: 30 * 60 * 1000,
    });
  });

  it('formats a stable HH:MM:SS value, including long DST days', () => {
    expect(formatDailyResetRemaining(0)).toBe('00:00:00');
    expect(formatDailyResetRemaining(30 * 60 * 1000)).toBe('00:30:00');
    expect(formatDailyResetRemaining(25 * 60 * 60 * 1000)).toBe('25:00:00');
  });

  it('handles 23-hour and 25-hour local days at daylight-saving boundaries', () => {
    const originalTimeZone = process.env.TZ;
    try {
      process.env.TZ = 'America/Toronto';

      // DST begins on 2026-03-08 and ends on 2026-11-01 in Toronto.
      const springForward = new Date(2026, 2, 8, 0, 0, 0, 0);
      expect(getDailyResetState(springForward).remainingMs).toBe(23 * 60 * 60 * 1000);

      const fallBack = new Date(2026, 10, 1, 0, 0, 0, 0);
      expect(getDailyResetState(fallBack).remainingMs).toBe(25 * 60 * 60 * 1000);

      const ordinaryDay = new Date(2026, 6, 15, 0, 0, 0, 0);
      expect(getDailyResetState(ordinaryDay).remainingMs).toBe(24 * 60 * 60 * 1000);
    } finally {
      if (originalTimeZone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = originalTimeZone;
      }
    }
  });

  it('is the single countdown engine used by Card Reveal, Crystal Ball and Lucky Meter', () => {
    const cardReveal = read('components/midnight-countdown.js');
    const crystalBall = read('app/components/CrystalBall/CrystalBall.tsx');
    const luckyMeter = read('components/DailyResonance.tsx');

    for (const source of [cardReveal, crystalBall, luckyMeter]) {
      expect(source).toContain('useDailyResetCountdown');
    }

    // No display owns a second midnight calculation or its own interval.
    expect(cardReveal).not.toContain('setHours(24');
    expect(crystalBall).not.toContain('setHours(24');
    expect(luckyMeter).not.toContain('setHours(24');
    expect(crystalBall).not.toContain('setInterval');
    expect(luckyMeter).not.toContain('setInterval');

    // The shared store keeps one timer and re-arms it for the next whole second,
    // so a tick the browser delivered late cannot leave the display an extra
    // interval behind the clock.
    const store = read('components/daily-reset-countdown.js');
    expect(store).toContain('1000 - (Date.now() % 1000)');
    expect(store).not.toContain('setInterval');
    expect(store.match(/setTimeout/g)).toHaveLength(1);
  });
});

describe('shared countdown timer re-arm', () => {
  /**
   * Drives the store's own timer functions through a queue, so a task the
   * browser already queued can be run even after `clearTimeout`, which cannot
   * cancel it in a real browser either.
   */
  const createTimerHarness = () => {
    const queue = new Map();
    let nextId = 1;

    vi.stubGlobal('window', {
      setTimeout: (fn) => {
        const id = nextId++;
        queue.set(id, fn);
        return id;
      },
      clearTimeout: (id) => {
        queue.delete(id);
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    return {
      queue,
      fireQueued(id) {
        const task = queue.get(id);
        if (!task) throw new Error(`no queued timer task ${id}`);
        queue.delete(id);
        return task();
      },
    };
  };

  let timers;

  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
    timers = createTimerHarness();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('keeps exactly one timer when a listener subscribes a new consumer during a tick', async () => {
    const store = await import('../components/daily-reset-countdown.js');
    let subscribedSecond = false;

    store.subscribe(() => {
      if (subscribedSecond) return;
      subscribedSecond = true;
      store.subscribe(() => {});
    });

    timers.fireQueued([...timers.queue.keys()][0]);

    expect(timers.queue.size).toBe(1);
  });

  it('ignores a callback whose timer was superseded after the browser queued it', async () => {
    const store = await import('../components/daily-reset-countdown.js');
    const listener = () => {};
    const unsubscribe = store.subscribe(listener);

    const supersededId = [...timers.queue.keys()][0];
    const supersededTask = timers.queue.get(supersededId);

    // `clearTimeout` cannot cancel a task that is already queued, so the last
    // subscriber leaving and a new one arriving can both happen before it runs.
    unsubscribe();
    store.subscribe(listener);
    expect(timers.queue.size).toBe(1);

    supersededTask();

    expect(timers.queue.size).toBe(1);
    expect([...timers.queue.keys()]).not.toContain(supersededId);
  });

  it('stays armed when a listener throws', async () => {
    const store = await import('../components/daily-reset-countdown.js');

    store.subscribe(() => {
      throw new Error('listener failed');
    });

    const id = [...timers.queue.keys()][0];

    expect(() => timers.fireQueued(id)).toThrow('listener failed');
    expect(timers.queue.size).toBe(1);
  });
});
