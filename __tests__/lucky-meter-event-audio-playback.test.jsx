import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

const countdown = vi.hoisted(() => ({
  state: {
    ready: true,
    dateKey: '2026-11-14',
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

const howls = vi.hoisted(() => []);

vi.mock('howler', () => ({
  Howl: vi.fn().mockImplementation(function MockHowl(options) {
    this.src = options?.src?.[0] ?? '';
    this.play = vi.fn(() => 1);
    this.volume = vi.fn();
    this.rate = vi.fn();
    this.fade = vi.fn();
    this.stop = vi.fn();
    this.unload = vi.fn();
    this.playing = vi.fn(() => false);
    howls.push(this);
  }),
}));

const stageControl = vi.hoisted(() => ({ onCue: null, onComplete: null }));

vi.mock('../components/CosmicEventStage', () => ({
  default: ({ eventId, durationMs, onCue, onComplete }) => {
    stageControl.onCue = onCue;
    stageControl.onComplete = onComplete;
    return (
      <div data-testid="cosmic-event-stage" data-event={eventId} data-duration={durationMs} />
    );
  },
}));

import DailyResonance from '../components/DailyResonance';
import { getEventStartMs } from '../app/lib/lucky-meter/storyboard';

// 200 ms of slack covers the completion latch's frame-granularity margin.
const EVENT_START_MS =
  getEventStartMs('Your luck is in the mid-range today.') + 200;

const soundFor = (file) => howls.find((sound) => sound.src.endsWith(file));
// These recordings belong to the arrival, wheel, pour, message and dock stages;
// they are not part of the celebration's cue vocabulary.
const REVEAL_SOUNDS = [
  'lucky-meter-arrival-wind.wav',
  'lucky-meter-arrival-rustle.wav',
  'starship-rail-gun-charge-35904.mp3',
  'crystal-ball-leaf.mp3',
  'mixkit-magic-sparkles.mp3',
  'chime-sound.mp3',
];
const eventSounds = () =>
  howls.filter((sound) => !REVEAL_SOUNDS.some((file) => sound.src.endsWith(file)));

describe('Lucky Meter event cue playback', () => {
  let originalRaf;
  let originalCancelRaf;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-14T12:00:00'));
    window.localStorage.clear();
    howls.length = 0;
    stageControl.onCue = null;
    stageControl.onComplete = null;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    global.fetch = vi.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ visits: 3 }) }),
    );
    originalRaf = window.requestAnimationFrame;
    originalCancelRaf = window.cancelAnimationFrame;
    window.requestAnimationFrame = vi.fn(() => 1);
    window.cancelAnimationFrame = vi.fn();
  });

  afterEach(() => {
    cleanup();
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function startEvent() {
    render(<DailyResonance />);
    fireEvent.click(screen.getByRole('button', { name: /Start My Lucky Meter/i }));
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(EVENT_START_MS);
    });
    expect(stageControl.onCue).toBeTypeOf('function');
  }

  it('plays no event cue before the cinematic starts', async () => {
    await startEvent();
    // The stage is mounted, but the engine has not emitted anything yet. Only
    // the buildup cue has run, and that belongs to the reveal, not the event.
    for (const sound of eventSounds()) {
      expect(sound.play).not.toHaveBeenCalled();
    }
  });

  it('plays one crisp pop per regular burst and a deeper layered finale', async () => {
    await startEvent();
    const burst = soundFor('freesound_community-fireworks-1-94483.mp3');
    const finale = soundFor('lucky-meter-finale-boom.wav');

    act(() => stageControl.onCue('firework-burst'));
    expect(burst.play).toHaveBeenCalledTimes(1);
    expect(burst.volume).toHaveBeenCalledWith(0.55, 1);
    expect(burst.rate).toHaveBeenCalledWith(1.08, 1);

    act(() => stageControl.onCue('finale-boom'));
    // The finale adds the recorded boom and a second, slower body layer.
    expect(finale.play).toHaveBeenCalledTimes(1);
    expect(burst.play).toHaveBeenCalledTimes(2);
    expect(burst.rate).toHaveBeenLastCalledWith(0.72, 1);

    // The slow firework body is transient, not part of the sustained stop list.
    act(() => stageControl.onComplete());
    expect(burst.fade).not.toHaveBeenCalled();
    expect(burst.stop).not.toHaveBeenCalled();
    expect(finale.fade).toHaveBeenCalledWith(0.96, 0, 320, 1);
  });

  it('never plays thunder on top of the strike and throttles the rumble', async () => {
    await startEvent();
    const strike = soundFor('mixkit-cinematic-impact.mp3');
    const thunder = soundFor('lucky-meter-thunder-rumble.wav');

    act(() => stageControl.onCue('lightning'));
    expect(strike.play).toHaveBeenCalledTimes(1);
    expect(thunder.play).not.toHaveBeenCalled();

    // The engine queues thunder for a later frame; the first one is allowed.
    act(() => stageControl.onCue('thunder-far'));
    expect(thunder.play).toHaveBeenCalledTimes(1);
    expect(thunder.volume).toHaveBeenCalledWith(0.2, 1);

    // An immediate second rumble is dropped instead of stacking.
    act(() => stageControl.onCue('thunder-near'));
    expect(thunder.play).toHaveBeenCalledTimes(1);

    // ...and a later one is allowed again once the spacing has passed.
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });
    act(() => stageControl.onCue('thunder-near'));
    expect(thunder.play).toHaveBeenCalledTimes(2);

    // The finale owns a reserved third slot, but must still respect spacing.
    await act(async () => {
      vi.advanceTimersByTime(2400);
    });
    act(() => stageControl.onCue('thunder-finale'));
    expect(thunder.play).toHaveBeenCalledTimes(3);
    expect(thunder.volume).toHaveBeenLastCalledWith(0.34, 1);
  });

  it('ignores cues that are not part of the event vocabulary', async () => {
    await startEvent();
    act(() => stageControl.onCue('not-a-cue'));
    for (const sound of eventSounds()) {
      expect(sound.play).not.toHaveBeenCalled();
    }
  });

  it('fades and stops sustained cues when the animation finishes', async () => {
    await startEvent();
    const thunder = soundFor('lucky-meter-thunder-rumble.wav');
    act(() => stageControl.onCue('thunder-near'));
    expect(thunder.play).toHaveBeenCalledTimes(1);

    act(() => stageControl.onComplete());
    expect(thunder.fade).toHaveBeenCalledWith(0.3, 0, 320, 1);
    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    expect(thunder.stop).toHaveBeenCalledWith(1);
    expect(stageControl.onCue).toBeTruthy();
  });


  it('cancels a queued arrival rustle when the arrival ends', async () => {
    await startEvent();
    const rustle = soundFor('lucky-meter-arrival-rustle.wav');

    // The first accent is queued for 120 ms; the second waits 1,200 ms. End the
    // arrival after the first accent starts, then advance past the second.
    act(() => stageControl.onCue('arrival-breeze'));
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(rustle.play).toHaveBeenCalledTimes(1);

    act(() => stageControl.onComplete());
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });

    // The queued second accent must not play during the reading.
    expect(rustle.play).toHaveBeenCalledTimes(1);
  });

  it('releases every sound on unmount', async () => {
    await startEvent();
    expect(howls.length).toBeGreaterThan(0);
    cleanup();
    for (const sound of howls) {
      expect(sound.unload).toHaveBeenCalled();
    }
  });
});
