// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

/**
 * The arrival presentation must wait for the entry transition to start leaving.
 *
 * PR #2167 covers the destination with one opaque layer until the
 * Resource-Readiness Hub settles. The destination reveals its stage and leaves
 * much earlier. Without a gate, a slow phone plays the whole introduction —
 * the resting pile, the breeze and the Start gate — behind that layer, and the
 * visitor only sees their aftermath.
 *
 * These tests control the entry phase and stub the two renderers, so they prove
 * the wiring and the Start fallback without a browser.
 */

const entryControl = vi.hoisted(() => ({
  phase: 'idle',
  endOnSubscribe: false,
  listeners: new Set(),
  setPhase(phase) {
    this.phase = phase;
    for (const listener of [...this.listeners]) listener({ phase });
  },
}));

const stageControl = vi.hoisted(() => ({
  arrival: null,
  readyCalls: 0,
  autoReady: true,
  forceFallback: null,
  fallbackReason: null,
  reportReady: null,
  reportSurface: null,
}));
const leavesControl = vi.hoisted(() => ({ active: null, readyCalls: 0 }));

const countdown = vi.hoisted(() => ({
  state: {
    ready: true,
    dateKey: '2026-12-14',
    formatted: '23:59:59',
    now: 0,
    deadlineMs: 0,
    remainingMs: 0,
  },
}));

vi.mock('../app/lib/lucky-meter/entry-transition', () => ({
  beginLuckyMeterEntry: vi.fn(),
  endLuckyMeterEntry: vi.fn(),
  getLuckyMeterEntryCapMs: () => 12_000,
  markLuckyMeterEntryRevealing: vi.fn(),
  reportLuckyMeterEntryRoute: vi.fn(),
  getLuckyMeterEntryState: () => ({
    phase: entryControl.phase,
    trigger: null,
    startedAt: null,
    routeRevealed: false,
    exitReason: null,
    generation: 0,
  }),
  subscribeLuckyMeterEntry: (listener) => {
    // Model an entry that ends after the state seed but before the listener is
    // registered. The switch is not emitted, so only a read after subscribing
    // can see it. Reading before subscribing leaves the arrival covered.
    if (entryControl.endOnSubscribe) {
      entryControl.endOnSubscribe = false;
      entryControl.phase = 'idle';
    }
    entryControl.listeners.add(listener);
    return () => entryControl.listeners.delete(listener);
  },
}));

vi.mock('../components/LuckyMeterStage', async () => {
  const ReactModule = await import('react');
  return {
    default: ({
      arrival,
      onReady,
      onSurfaceReady,
      forceFallback,
      fallbackReason,
      children,
    }) => {
      stageControl.arrival = arrival;
      stageControl.forceFallback = forceFallback;
      stageControl.fallbackReason = fallbackReason;
      stageControl.reportReady = onReady;
      stageControl.reportSurface = onSurfaceReady;
      ReactModule.useEffect(() => {
        stageControl.readyCalls += 1;
        if (stageControl.autoReady) onReady?.();
      }, []);
      return ReactModule.createElement(
        'div',
        {
          'data-testid': 'lucky-meter-ring',
          'data-arrival': String(arrival),
          'data-force-fallback': String(forceFallback),
          'data-fallback-reason': fallbackReason ?? undefined,
          'data-meter-renderer-reason': forceFallback ? fallbackReason ?? undefined : undefined,
        },
        children,
      );
    },
  };
});

vi.mock('../components/LuckyMeterArrivalLeaves', async () => {
  const ReactModule = await import('react');
  return {
    default: ({ active, onReady }) => {
      leavesControl.active = active;
      ReactModule.useEffect(() => {
        leavesControl.readyCalls += 1;
        onReady?.();
      }, []);
      return ReactModule.createElement('div', {
        'data-testid': 'lucky-meter-arrival-leaves',
        'data-active': String(active),
      });
    },
  };
});

vi.mock('../components/daily-reset-countdown', () => ({
  useDailyResetCountdown: () => countdown.state,
}));

vi.mock('../app/lib/audio', () => ({
  playButtonClick: vi.fn(() => Promise.resolve()),
}));

vi.mock('howler', () => ({
  Howl: vi.fn().mockImplementation(function MockHowl() {
    this.play = vi.fn(() => 1);
    this.volume = vi.fn();
    this.rate = vi.fn();
    this.fade = vi.fn();
    this.stop = vi.fn();
    this.unload = vi.fn();
    this.playing = vi.fn(() => false);
  }),
}));

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}));

import DailyResonance from '../components/DailyResonance';
import { ARRIVAL_TOTAL_MS } from '../app/lib/lucky-meter/storyboard';

function renderRoute() {
  return render(<DailyResonance />);
}

function advance(ms) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  // A started reading is saved; the next mount would restore it.
  window.localStorage.clear();
  countdown.state = {
    ready: true,
    dateKey: '2026-12-14',
    formatted: '23:59:59',
    now: 0,
    deadlineMs: 0,
    remainingMs: 0,
  };
  entryControl.phase = 'idle';
  entryControl.endOnSubscribe = false;
  entryControl.listeners.clear();
  stageControl.arrival = null;
  stageControl.readyCalls = 0;
  stageControl.autoReady = true;
  stageControl.forceFallback = null;
  stageControl.fallbackReason = null;
  stageControl.reportReady = null;
  stageControl.reportSurface = null;
  leavesControl.active = null;
  leavesControl.readyCalls = 0;
  window.matchMedia = vi.fn((query) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('arrival presentation under the entry transition', () => {
  it('keeps the introduction stopped while the entry transition is preparing', () => {
    entryControl.phase = 'preparing';
    renderRoute();

    const experience = screen
      .getByTestId('lucky-meter-ring')
      .closest('.lucky-meter-experience');
    // The destination is ready and reports its reveal, so the transition can
    // use the same readiness facts as before.
    expect(experience).toHaveAttribute('data-arrival-ready', 'true');
    expect(stageControl.readyCalls).toBe(1);
    expect(leavesControl.readyCalls).toBe(1);

    // The layer still covers the page, so the authored introduction has not
    // started: no leaf clock, no warm bloom, and no Start gate.
    expect(leavesControl.active).toBe(false);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'false',
    );

    // The bounded Start fallback also waits. Advancing well past the authored
    // introduction must not expose Start behind the layer.
    advance(ARRIVAL_TOTAL_MS + 5000);
    expect(leavesControl.active).toBe(false);
    expect(screen.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'false',
    );
  });

  it('starts the introduction only when the entry layer is removed', () => {
    entryControl.phase = 'preparing';
    renderRoute();
    expect(leavesControl.active).toBe(false);

    // The fade has started, but the layer is still in the page. A long task can
    // hold it opaque, so the leaf clock must not run yet.
    act(() => entryControl.setPhase('revealing'));
    expect(entryControl.phase).toBe('revealing');
    expect(leavesControl.active).toBe(false);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'false',
    );

    act(() => entryControl.setPhase('idle'));
    expect(leavesControl.active).toBe(true);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'true',
    );

    // The existing bounded fallback still owns the Start gate.
    advance(ARRIVAL_TOTAL_MS + 500);
    expect(screen.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'true',
    );
  });

  it('does not lock the fallback at five seconds while the entry is preparing', () => {
    entryControl.phase = 'preparing';
    stageControl.autoReady = false;
    renderRoute();

    advance(5000);

    // The old fixed five-second lock produced the simplified CSS meter here.
    // Covered preparation now belongs to the entry's own bound.
    expect(stageControl.forceFallback).toBe(false);
    expect(leavesControl.active).toBe(false);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'false',
    );
  });

  it('locks the complete CSS meter as entry-exit when the cover leaves first', () => {
    entryControl.phase = 'preparing';
    stageControl.autoReady = false;
    renderRoute();
    advance(5000);
    expect(stageControl.forceFallback).toBe(false);

    act(() => entryControl.setPhase('revealing'));

    // The cover is leaving and the 3D stage never became ready. The complete
    // CSS composition is final; the layer removal still gates the arrival.
    expect(stageControl.forceFallback).toBe(true);
    expect(stageControl.fallbackReason).toBe('entry-exit');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer-reason',
      'entry-exit',
    );
    expect(leavesControl.active).toBe(false);

    act(() => entryControl.setPhase('idle'));
    expect(leavesControl.active).toBe(true);
  });

  it('clears the renderer lock at midnight without re-arming a start bound', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ visits: 7 }) })),
    );
    entryControl.phase = 'preparing';
    stageControl.autoReady = false;
    const view = renderRoute();
    advance(5000);

    act(() => entryControl.setPhase('revealing'));
    expect(stageControl.forceFallback).toBe(true);
    expect(stageControl.fallbackReason).toBe('entry-exit');

    // Open the arrival and start a reading, so midnight has a result to clear.
    act(() => entryControl.setPhase('idle'));
    advance(ARRIVAL_TOTAL_MS + 500);
    fireEvent.click(screen.getByRole('button', { name: /Start My Lucky Meter/i }));

    countdown.state = {
      ...countdown.state,
      dateKey: '2026-12-15',
      formatted: '23:59:59',
    };
    act(() => view.rerender(<DailyResonance />));

    // The old day's final fallback must not survive the rollover. The mounted
    // stage is still the current scene, so no new bounded wait is armed.
    expect(stageControl.forceFallback).toBe(false);
    expect(stageControl.fallbackReason).toBeNull();
    advance(25_000);
    expect(stageControl.forceFallback).toBe(false);
  });

  it('clears the renderer lock at midnight when no reading was started', () => {
    entryControl.phase = 'preparing';
    stageControl.autoReady = false;
    const view = renderRoute();
    advance(5000);

    act(() => entryControl.setPhase('revealing'));
    expect(stageControl.forceFallback).toBe(true);
    expect(stageControl.fallbackReason).toBe('entry-exit');

    // No Start press: the day still changes, and yesterday's forced CSS must
    // not carry into the new day's first reading.
    countdown.state = {
      ...countdown.state,
      dateKey: '2026-12-15',
      formatted: '23:59:59',
    };
    act(() => view.rerender(<DailyResonance />));

    expect(stageControl.forceFallback).toBe(false);
    expect(stageControl.fallbackReason).toBeNull();
    advance(25_000);
    expect(stageControl.forceFallback).toBe(false);
  });

  it('cancels the direct-visit start bound when the surface exists', () => {
    entryControl.phase = 'idle';
    stageControl.autoReady = false;
    renderRoute();
    expect(stageControl.forceFallback).toBe(false);

    act(() => stageControl.reportSurface());
    advance(25_000);

    // The drawing surface exists. The scene's own watchdog owns the remaining
    // wait, so the destination must not force the CSS meter.
    expect(stageControl.forceFallback).toBe(false);
  });

  it('locks a direct visit as start-bound when no surface appears', () => {
    entryControl.phase = 'idle';
    stageControl.autoReady = false;
    renderRoute();

    advance(25_000);

    expect(stageControl.forceFallback).toBe(true);
    expect(stageControl.fallbackReason).toBe('start-bound');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer-reason',
      'start-bound',
    );
  });

  it('leaves a direct visit unchanged', () => {
    entryControl.phase = 'idle';
    renderRoute();

    // No entry means no cover: the introduction starts as soon as the gate
    // opens, exactly as it did before this change.
    expect(leavesControl.active).toBe(true);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'true',
    );
  });

  it('starts the clock once and does not restart it on a later phase read', () => {
    entryControl.phase = 'preparing';
    renderRoute();
    act(() => entryControl.setPhase('revealing'));
    expect(leavesControl.active).toBe(false);

    act(() => entryControl.setPhase('idle'));
    const elapsed = Math.floor(ARRIVAL_TOTAL_MS / 2);
    advance(elapsed);
    act(() => entryControl.setPhase('idle'));

    // The entry is already gone. A repeated read must leave the running clock
    // in charge and must not rewind the authored timeline.
    expect(leavesControl.active).toBe(true);
    advance(ARRIVAL_TOTAL_MS - elapsed - 1);
    expect(screen.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'false',
    );
    advance(1);
    expect(screen.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'true',
    );
  });

  it('starts the introduction when the entry ends before the subscription attaches', () => {
    entryControl.phase = 'preparing';
    entryControl.endOnSubscribe = true;
    renderRoute();

    // The first render read `preparing`, then the entry ended inside the
    // subscribe call, before the listener was registered. The post-subscribe
    // re-read must see the end, or the arrival stays covered after the layer
    // has already gone.
    expect(leavesControl.active).toBe(true);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'true',
    );
  });
});
