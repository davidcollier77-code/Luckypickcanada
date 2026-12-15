import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const countdown = vi.hoisted(() => ({
  state: {
    ready: true,
    dateKey: '2026-11-18',
    formatted: '07:30:00',
    now: 0,
    deadlineMs: 0,
    remainingMs: 0,
  },
}));

vi.mock('../components/daily-reset-countdown', () => ({
  useDailyResetCountdown: () => countdown.state,
}));

vi.mock('../app/lib/audio', () => ({
  playButtonClick: vi.fn(() => Promise.resolve()),
  unlockAudioContext: vi.fn(() => Promise.resolve(true)),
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

const stageControl = vi.hoisted(() => ({ onComplete: null }));

vi.mock('../components/CosmicEventStage', () => ({
  default: ({ eventId, durationMs, onComplete }) => {
    stageControl.onComplete = onComplete;
    return (
      <div data-testid="cosmic-event-stage" data-event={eventId} data-duration={durationMs} />
    );
  },
}));

const revealSpies = vi.hoisted(() => ({
  sampleColourSpin: vi.fn(),
  sampleGenerationPercentage: vi.fn(),
}));

vi.mock('../app/lib/lucky-meter/reveal', async (importOriginal) => {
  const actual = await importOriginal();
  revealSpies.sampleColourSpin.mockImplementation(actual.sampleColourSpin);
  revealSpies.sampleGenerationPercentage.mockImplementation(actual.sampleGenerationPercentage);
  return {
    ...actual,
    sampleColourSpin: revealSpies.sampleColourSpin,
    sampleGenerationPercentage: revealSpies.sampleGenerationPercentage,
  };
});

const choreographySpy = vi.hoisted(() => ({ getChoreography: vi.fn() }));

vi.mock('../app/lib/lucky-meter/choreography', async (importOriginal) => {
  const actual = await importOriginal();
  choreographySpy.getChoreography.mockImplementation(actual.getChoreography);
  return { ...actual, getChoreography: choreographySpy.getChoreography };
});

import DailyResonance from '../components/DailyResonance';
import { METER_STORAGE_KEY } from '../app/lib/lucky-meter/config';
import { REVEAL_COMPLETE_MS } from '../app/lib/lucky-meter/storyboard';

const TODAY = '2026-11-18';

let originalRaf;
let originalCancelRaf;
let now = 0;
let rafQueue = [];

function readStoredResult() {
  return JSON.parse(window.localStorage.getItem(METER_STORAGE_KEY) || '{}').result;
}

/** Runs one raw display callback for every loop that requested a frame. */
function flushFrame(stamp) {
  const batch = rafQueue;
  rafQueue = [];
  act(() => {
    for (const callback of batch) callback(stamp);
  });
}

function startReveal() {
  render(<DailyResonance />);
  fireEvent.click(screen.getByRole('button', { name: /Start My Lucky Meter/i }));
  revealSpies.sampleColourSpin.mockClear();
  revealSpies.sampleGenerationPercentage.mockClear();
  choreographySpy.getChoreography.mockClear();
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  vi.setSystemTime(new Date('2026-11-18T12:00:00'));
  window.localStorage.clear();
  countdown.state = {
    ready: true,
    dateKey: TODAY,
    formatted: '07:30:00',
    now: 0,
    deadlineMs: 0,
    remainingMs: 0,
  };
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  global.fetch = vi.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({ visits: 7 }) }),
  );

  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  rafQueue = [];
  originalRaf = window.requestAnimationFrame;
  originalCancelRaf = window.cancelAnimationFrame;
  window.requestAnimationFrame = (callback) => {
    rafQueue.push(callback);
    return rafQueue.length;
  };
  window.cancelAnimationFrame = vi.fn();
  stageControl.onComplete = null;
});

afterEach(() => {
  cleanup();
  window.requestAnimationFrame = originalRaf;
  window.cancelAnimationFrame = originalCancelRaf;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Daily Resonance reveal frame gate', () => {
  it('skips the storyboard calculations on a non-due callback and runs them on a due one', () => {
    startReveal();

    // The first callback is due immediately: `lastMotionPaintRef` starts at
    // -Infinity, so the first visual state is committed without waiting.
    flushFrame(100);
    expect(revealSpies.sampleColourSpin).toHaveBeenCalledTimes(1);
    expect(choreographySpy.getChoreography).toHaveBeenCalledTimes(1);

    // 4 ms after the previous paint is not due at 60 fps: no spin sampling and
    // no choreography derivation.
    flushFrame(104);
    expect(revealSpies.sampleColourSpin).toHaveBeenCalledTimes(1);
    expect(choreographySpy.getChoreography).toHaveBeenCalledTimes(1);

    // 30 ms later a paint is due and the calculations run exactly once more.
    flushFrame(130);
    expect(revealSpies.sampleColourSpin).toHaveBeenCalledTimes(2);
    expect(choreographySpy.getChoreography).toHaveBeenCalledTimes(2);
  });

  it('commits the final state when completion falls between paint opportunities', () => {
    startReveal();
    const result = readStoredResult();

    flushFrame(100);
    expect(revealSpies.sampleColourSpin).toHaveBeenCalledTimes(1);

    // Elapsed time crosses the reveal boundary without a paint: the next
    // callback is not due, so only the completion check may act.
    now = REVEAL_COMPLETE_MS + 5;
    flushFrame(104);

    expect(revealSpies.sampleColourSpin).toHaveBeenCalledTimes(1);
    expect(choreographySpy.getChoreography).toHaveBeenLastCalledWith(REVEAL_COMPLETE_MS);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-phase', 'revealed');
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );
    expect(screen.getByTestId('lucky-number-panel')).toBeInTheDocument();
  });
});
