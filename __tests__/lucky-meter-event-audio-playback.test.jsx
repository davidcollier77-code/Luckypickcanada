import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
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
// null keeps the legacy test-double contract (no state gate); tests that need
// the real Howler load-state guard set 'loading', 'unloaded' or 'loaded'.
const loadState = vi.hoisted(() => ({ current: null }));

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
    this.state = vi.fn(() => loadState.current);
    howls.push(this);
  }),
}));

const stageControl = vi.hoisted(() => ({ onCue: null, onComplete: null }));

vi.mock('../components/CosmicEventStage', () => ({
  default: ({ eventId, durationMs, onCue, onComplete }) => {
    stageControl.onCue = onCue;
    stageControl.onComplete = onComplete;
    return (
      <div
        data-testid="cosmic-event-stage"
        data-event={eventId}
        data-duration={durationMs}
      />
    );
  },
}));

import DailyResonance from '../components/DailyResonance';
import {
  STORYBOARD_TIMING,
  getEventStartMs,
} from '../app/lib/lucky-meter/storyboard';
import {
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  WILLOW_CRACKLE_FADE_MS,
} from '../app/lib/lucky-meter/event-audio';

// 200 ms of slack covers the completion latch's frame-granularity margin.
const EVENT_START_MS =
  getEventStartMs('Your luck is in the mid-range today.') + 200;

const soundFor = (file) => howls.find((sound) => sound.src.endsWith(file));
// These recordings belong to the arrival, reading and writing stages; they are
// not part of the celebration's cue vocabulary.
const REVEAL_SOUNDS = [
  'lucky-meter-arrival-wind.wav',
  'lucky-meter-arrival-rustle.wav',
  'lucky-meter-wheel-turn.wav',
  'lucky-meter-wheel-stop.wav',
  'lucky-meter-percentage-counter.wav',
  'lucky-meter-message-write.wav',
  'lucky-meter-spark-write.wav',
  'lucky-meter-colour-pour.wav',
  'lucky-meter-vessel-full.wav',
  'lucky-meter-number-arrival.wav',
];
const RETIRED_SOUNDS = [
  'lucky-meter-percentage-tick.wav',
  'crystal-ball-leaf.mp3',
  'crystal-ball-leaf.wav',
  'chime-sound.mp3',
  'electrical_arc.mp3',
];
const eventSounds = () =>
  howls.filter(
    (sound) => !REVEAL_SOUNDS.some((file) => sound.src.endsWith(file)),
  );

describe('Lucky Meter event cue playback', () => {
  let originalRaf;
  let originalCancelRaf;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-14T12:00:00'));
    window.localStorage.clear();
    howls.length = 0;
    loadState.current = null;
    stageControl.onCue = null;
    stageControl.onComplete = null;
    countdown.state = {
      ready: true,
      dateKey: '2026-11-14',
      formatted: '07:30:00',
      now: 0,
      deadlineMs: 0,
      remainingMs: 0,
    };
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
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(EVENT_START_MS);
    });
    expect(stageControl.onCue).toBeTypeOf('function');
    return view;
  }

  it('plays no event cue before the cinematic starts', async () => {
    await startEvent();
    // The stage is mounted, but the engine has not emitted anything yet. Only
    // the reading sequence has run, and that belongs to the reveal, not the
    // event.
    for (const sound of eventSounds()) {
      expect(sound.play).not.toHaveBeenCalled();
    }
  });

  it('plays one crisp pop per regular burst and a deeper layered finale', async () => {
    await startEvent();
    const burst = soundFor('lucky-meter-firework-burst.wav');
    const finale = soundFor('lucky-meter-finale-boom.wav');

    act(() => stageControl.onCue('firework-burst'));
    expect(burst.play).toHaveBeenCalledTimes(1);
    expect(burst.volume).toHaveBeenCalledWith(0.55, 1);
    expect(burst.rate).toHaveBeenCalledWith(1.08, 1);

    act(() => stageControl.onCue('finale-boom'));
    // The finale adds the recorded boom and a second, slower body layer at the
    // measured safe gains (0.82 + 0.26, below clipping with the crackle).
    expect(finale.play).toHaveBeenCalledTimes(1);
    expect(finale.volume).toHaveBeenCalledWith(0.82, 1);
    expect(burst.play).toHaveBeenCalledTimes(2);
    expect(burst.rate).toHaveBeenLastCalledWith(0.72, 1);
    expect(burst.volume).toHaveBeenLastCalledWith(0.26, 1);

    // The slow firework body is transient, not part of the sustained stop list.
    act(() => stageControl.onComplete());
    expect(burst.fade).not.toHaveBeenCalled();
    expect(burst.stop).not.toHaveBeenCalled();
    expect(finale.fade).toHaveBeenCalledWith(0.82, 0, 320, 1);
  });

  it('skips a cue layer that is still loading or failed instead of playing stale audio', async () => {
    await startEvent();
    const burst = soundFor('lucky-meter-firework-burst.wav');

    loadState.current = 'loading';
    act(() => stageControl.onCue('firework-burst'));
    expect(burst.state).toHaveBeenCalled();
    expect(burst.play).not.toHaveBeenCalled();

    loadState.current = 'unloaded';
    act(() => stageControl.onCue('finale-boom'));
    expect(burst.play).not.toHaveBeenCalled();
    const finale = soundFor('lucky-meter-finale-boom.wav');
    expect(finale.play).not.toHaveBeenCalled();

    loadState.current = 'loaded';
    act(() => stageControl.onCue('firework-burst'));
    expect(burst.play).toHaveBeenCalledTimes(1);
  });

  it('fades the willow crackle on the engine marker and stops it with the last spark', async () => {
    await startEvent();
    const willow = soundFor('lucky-meter-willow-crackle.wav');
    const boom = soundFor('lucky-meter-finale-boom.wav');

    act(() => stageControl.onCue('finale-boom'));
    act(() => stageControl.onCue('firework-willow'));
    expect(willow.play).toHaveBeenCalledTimes(1);
    expect(willow.volume).toHaveBeenCalledWith(0.48, 1);
    expect(boom.play).toHaveBeenCalledTimes(1);

    // No wall-clock timer stops the crackle while sparks are still visible.
    await act(async () => {
      vi.advanceTimersByTime(9000);
    });
    expect(willow.fade).not.toHaveBeenCalled();
    expect(willow.stop).not.toHaveBeenCalled();

    // The engine fades from the live volume, then stops at the spark's end.
    willow.volume.mockReturnValue(0.31);
    act(() => stageControl.onCue(FIREWORK_CRACKLE_FADE_CUE));
    expect(willow.fade).toHaveBeenCalledWith(
      0.31,
      0,
      WILLOW_CRACKLE_FADE_MS,
      1,
    );
    expect(willow.stop).not.toHaveBeenCalled();

    act(() => stageControl.onCue(FIREWORK_CRACKLE_STOP_CUE));
    expect(willow.stop).toHaveBeenCalledWith(1);

    // Completion after the stop marker neither fades nor stops it twice.
    act(() => stageControl.onComplete());
    expect(willow.fade).toHaveBeenCalledTimes(1);
    expect(willow.stop).toHaveBeenCalledTimes(1);
  });

  it('stops sustained event audio when the tab becomes hidden', async () => {
    await startEvent();
    const willow = soundFor('lucky-meter-willow-crackle.wav');
    const boom = soundFor('lucky-meter-finale-boom.wav');
    act(() => stageControl.onCue('finale-boom'));
    act(() => stageControl.onCue('firework-willow'));

    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(boom.fade).toHaveBeenCalledWith(0.82, 0, 120, 1);
    expect(willow.fade).toHaveBeenCalledWith(0.48, 0, 120, 1);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(boom.stop).toHaveBeenCalledWith(1);
    expect(willow.stop).toHaveBeenCalledWith(1);
    visibility.mockRestore();
  });

  it('cleans up the crackle when the day rolls over and the event changes', async () => {
    const view = await startEvent();
    const willow = soundFor('lucky-meter-willow-crackle.wav');
    act(() => stageControl.onCue('firework-willow'));
    expect(willow.play).toHaveBeenCalledTimes(1);

    countdown.state = {
      ...countdown.state,
      dateKey: '2026-11-15',
      formatted: '23:59:59',
    };
    act(() => {
      view.rerender(<DailyResonance />);
    });

    expect(willow.fade).toHaveBeenCalledWith(0.48, 0, 320, 1);
    await act(async () => {
      vi.advanceTimersByTime(400);
    });
    expect(willow.stop).toHaveBeenCalledWith(1);
  });

  it('never starts the cinematic or its audio under reduced motion', async () => {
    window.matchMedia = vi.fn((query) => ({
      matches: query.includes('prefers-reduced-motion'),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(EVENT_START_MS + 1000);
    });

    expect(stageControl.onCue).toBeNull();
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    for (const sound of eventSounds()) {
      expect(sound.play).not.toHaveBeenCalled();
    }
    // The reading and writing layers, including the natural percentage
    // counter cue, also never start under reduced motion.
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    expect(motion).toBeTruthy();
    expect(motion.play).not.toHaveBeenCalled();
    expect(wheelTurn.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();
    expect(sparkWrite.play).not.toHaveBeenCalled();
    for (const retired of RETIRED_SOUNDS) {
      expect(soundFor(retired), retired).toBeUndefined();
    }
    delete window.matchMedia;
  });

  it('plays the recorded thunder strike immediately and lets every delayed thunder land with a bounded fade', async () => {
    await startEvent();
    const strike = soundFor('lucky-meter-lightning-strike.wav');
    const thunder = soundFor('lucky-meter-thunder-rumble.wav');
    expect(strike).toBeTruthy();
    expect(soundFor('electrical_arc.mp3')).toBeUndefined();

    act(() => stageControl.onCue('lightning'));
    expect(strike.play).toHaveBeenCalledTimes(1);
    expect(strike.volume).toHaveBeenCalledWith(0.78, 1);
    expect(strike.rate).toHaveBeenCalledWith(1, 1);
    expect(thunder.play).not.toHaveBeenCalled();

    // The engine queues thunder for a later frame; the first one fades in.
    act(() => stageControl.onCue('thunder-far'));
    expect(thunder.play).toHaveBeenCalledTimes(1);
    expect(thunder.rate).toHaveBeenCalledWith(0.9, 1);
    expect(thunder.volume).toHaveBeenCalledWith(0, 1);
    expect(thunder.fade).toHaveBeenCalledWith(0, 0.18, 120, 1);

    // An immediate duplicate on the same frame is dropped instead of stacking.
    act(() => stageControl.onCue('thunder-near'));
    expect(thunder.play).toHaveBeenCalledTimes(1);

    // A strike a moment later keeps its own rumble: there is no two-rumble cap.
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    act(() => stageControl.onCue('thunder-near'));
    expect(thunder.play).toHaveBeenCalledTimes(2);
    expect(thunder.rate).toHaveBeenLastCalledWith(1.06, 1);
    expect(thunder.fade).toHaveBeenCalledWith(0, 0.26, 80, 1);

    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    act(() => stageControl.onCue('thunder-far'));
    expect(thunder.play).toHaveBeenCalledTimes(3);

    // The finale owns one reserved rumble and fades out inside the 12 s stage.
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    act(() => stageControl.onCue('thunder-finale'));
    expect(thunder.play).toHaveBeenCalledTimes(4);
    expect(thunder.rate).toHaveBeenLastCalledWith(0.84, 1);
    expect(thunder.fade).toHaveBeenCalledWith(0, 0.32, 60, 1);
    act(() => stageControl.onCue('thunder-finale'));
    expect(thunder.play).toHaveBeenCalledTimes(4);

    await act(async () => {
      vi.advanceTimersByTime(1300);
    });
    expect(thunder.fade).toHaveBeenCalledWith(0.32, 0, 700, 1);
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    expect(thunder.stop).toHaveBeenCalledWith(1);
  });

  it('ignores cues that are not part of the event vocabulary', async () => {
    await startEvent();
    act(() => stageControl.onCue('not-a-cue'));
    act(() => stageControl.onCue('percentage-peak'));
    act(() => stageControl.onCue('segment-open'));
    act(() => stageControl.onCue('dock-arrive'));
    act(() => stageControl.onCue('number-depart'));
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
    expect(thunder.fade).toHaveBeenCalledWith(0.26, 0, 320, 1);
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

  it('releases every sound on unmount while the crackle is still playing', async () => {
    await startEvent();
    const willow = soundFor('lucky-meter-willow-crackle.wav');
    act(() => stageControl.onCue('firework-willow'));
    expect(willow.play).toHaveBeenCalledTimes(1);
    expect(howls.length).toBeGreaterThan(0);
    cleanup();
    for (const sound of howls) {
      expect(sound.unload).toHaveBeenCalled();
    }
  });

  it('schedules each reading identity on its storyboard beat and keeps the natural percentage counter running after the wheel stops', async () => {
    const advance = async (ms) => {
      await act(async () => {
        vi.advanceTimersByTime(ms);
      });
    };
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const wheelStop = soundFor('lucky-meter-wheel-stop.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    const full = soundFor('lucky-meter-vessel-full.wav');
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const arrival = soundFor('lucky-meter-number-arrival.wav');
    expect(wheelTurn).toBeTruthy();
    expect(wheelStop).toBeTruthy();
    expect(motion).toBeTruthy();
    expect(pour).toBeTruthy();
    expect(full).toBeTruthy();
    expect(messageWrite).toBeTruthy();
    expect(arrival).toBeTruthy();
    // The retired charge, sparkle, tick and chime recordings are no longer in
    // the sound set.
    expect(soundFor('starship-rail-gun-charge-35904.mp3')).toBeUndefined();
    expect(soundFor('mixkit-magic-sparkles.mp3')).toBeUndefined();
    for (const retired of RETIRED_SOUNDS) {
      expect(soundFor(retired), retired).toBeUndefined();
    }

    await advance(1899);
    expect(wheelTurn.play).not.toHaveBeenCalled();
    expect(motion.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();

    await advance(1);
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(wheelTurn.rate).toHaveBeenCalledWith(1, 1);
    expect(wheelTurn.volume).toHaveBeenCalledWith(0.44, 1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(motion.rate).toHaveBeenCalledWith(1, 1);
    expect(motion.volume).toHaveBeenCalledWith(0, 1);
    expect(motion.fade).toHaveBeenCalledWith(0, 0.22, 260, 1);
    expect(wheelStop.play).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();
    expect(full.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();

    // The wheel stops at 6,300 ms; the natural percentage counter keeps playing.
    await advance(4400);
    expect(wheelStop.play).toHaveBeenCalledTimes(1);
    expect(wheelStop.rate).toHaveBeenCalledWith(1, 1);
    expect(wheelStop.volume).toHaveBeenCalledWith(0.46, 1);
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(motion.fade).not.toHaveBeenCalledWith(0.22, 0, 300, 1);
    expect(motion.stop).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();

    // The motion envelope begins its 300 ms fade at 10,940 ms.
    await advance(4640);
    expect(motion.fade).toHaveBeenCalledWith(0.22, 0, 300, 1);
    expect(motion.stop).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();

    // The percentage counter fades out and stops exactly on the 11,300 ms pour frame.
    await advance(360);
    expect(motion.stop).toHaveBeenCalledWith(1);
    expect(pour.play).toHaveBeenCalledTimes(1);
    expect(pour.rate).toHaveBeenCalledWith(1, 1);
    expect(pour.volume).toHaveBeenCalledWith(0.5, 1);
    expect(full.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();

    // Message writing starts 800 ms after the lock frame on its own recording.
    await advance(800);
    expect(messageWrite.play).toHaveBeenCalledTimes(1);
    expect(messageWrite.rate).toHaveBeenCalledWith(1, 1);
    expect(messageWrite.volume).toHaveBeenCalledWith(0.12, 1);
    expect(full.play).not.toHaveBeenCalled();

    await advance(1200);
    expect(full.play).toHaveBeenCalledTimes(1);
    expect(full.rate).toHaveBeenCalledWith(1, 1);
    expect(full.volume).toHaveBeenCalledWith(0.26, 1);
    expect(arrival.play).not.toHaveBeenCalled();

    await advance(4420);
    expect(arrival.play).toHaveBeenCalledTimes(1);
    expect(arrival.rate).toHaveBeenCalledWith(1, 1);
    expect(arrival.volume).toHaveBeenCalledWith(0.48, 1);

    // Nothing else plays after the arrival: no departure ping, no ticks, and
    // the wheel and motion bed never restart.
    await advance(3000);
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(wheelStop.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(motion.stop).toHaveBeenCalledTimes(1);
    expect(pour.play).toHaveBeenCalledTimes(1);
    expect(full.play).toHaveBeenCalledTimes(1);
    expect(messageWrite.play).toHaveBeenCalledTimes(1);
    expect(arrival.play).toHaveBeenCalledTimes(1);
  });

  it('plays the message writing cue from its own recording and cleans up writing audio when the tab hides', async () => {
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    expect(messageWrite).toBeTruthy();
    expect(sparkWrite).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(12_100);
    });
    expect(messageWrite.play).toHaveBeenCalledTimes(1);
    expect(messageWrite.volume).toHaveBeenCalledWith(0.12, 1);
    expect(sparkWrite.play).not.toHaveBeenCalled();

    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(messageWrite.fade).toHaveBeenCalledWith(0.12, 0, 120, 1);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(messageWrite.stop).toHaveBeenCalledWith(1);
    visibility.mockRestore();
  });

  it('plays the Spark writing cue from its own recording and cleans it up while Spark writing is active', async () => {
    await startEvent();
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    expect(messageWrite).toBeTruthy();
    expect(sparkWrite).toBeTruthy();
    expect(messageWrite.play).toHaveBeenCalledTimes(1);
    expect(sparkWrite.play).not.toHaveBeenCalled();

    // Finishing the celebration starts Spark writing after the approved start
    // delay and the preloaded finale chunk, not during the message phase.
    act(() => stageControl.onComplete());
    expect(sparkWrite.play).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(STORYBOARD_TIMING.sparkStartDelayMs + 40);
    });
    expect(sparkWrite.play).toHaveBeenCalledTimes(1);
    expect(sparkWrite.rate).toHaveBeenCalledWith(1, 1);
    expect(sparkWrite.volume).toHaveBeenCalledWith(0.2, 1);

    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(sparkWrite.fade).toHaveBeenCalledWith(0.2, 0, 120, 1);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(sparkWrite.stop).toHaveBeenCalledWith(1);
    visibility.mockRestore();
  });

  it('skips unloaded reading cues without playing them late and continues when a later cue is ready', async () => {
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const wheelStop = soundFor('lucky-meter-wheel-stop.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    expect(wheelTurn).toBeTruthy();
    expect(motion).toBeTruthy();

    loadState.current = 'unloaded';
    await act(async () => {
      vi.advanceTimersByTime(4720);
    });
    expect(wheelTurn.play).not.toHaveBeenCalled();
    expect(motion.play).not.toHaveBeenCalled();

    // Cues that become ready later still play on their own scheduled beats; the
    // missed wheel start and motion layer are never retried late.
    loadState.current = 'loaded';
    await act(async () => {
      vi.advanceTimersByTime(1580);
    });
    expect(wheelTurn.play).not.toHaveBeenCalled();
    expect(motion.play).not.toHaveBeenCalled();
    expect(wheelStop.play).toHaveBeenCalledTimes(1);
    expect(wheelStop.rate).toHaveBeenLastCalledWith(1, 1);

    // No milestone tick exists at 7,728 ms; the next scheduled layer is the
    // pour at 11,300 ms.
    await act(async () => {
      vi.advanceTimersByTime(1428);
    });
    expect(wheelTurn.play).not.toHaveBeenCalled();
    expect(motion.play).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(3572);
    });
    expect(pour.play).toHaveBeenCalledTimes(1);
    expect(motion.play).not.toHaveBeenCalled();
  });

  it('keeps the reading playing when the percentage motion layer fails to start', async () => {
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    const arrival = soundFor('lucky-meter-number-arrival.wav');
    motion.play.mockImplementation(() => {
      throw new Error('motion unavailable');
    });

    await act(async () => {
      vi.advanceTimersByTime(1900);
    });
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(4220);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(5180);
    });
    expect(pour.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(arrival.play).not.toHaveBeenCalled();
  });

  it('cancels a reading at midnight rollover, stops its live sound and starts a clean new reading', async () => {
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const wheelStop = soundFor('lucky-meter-wheel-stop.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    const arrival = soundFor('lucky-meter-number-arrival.wav');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);

    countdown.state = {
      ...countdown.state,
      dateKey: '2026-11-15',
      formatted: '23:59:59',
    };
    act(() => {
      view.rerender(<DailyResonance />);
    });
    // Live reading audio is faded and stopped, and no old timer survives.
    expect(wheelTurn.fade).toHaveBeenCalledWith(0.44, 0, 120, 1);
    expect(motion.fade).toHaveBeenCalledWith(0.22, 0, 120, 1);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(wheelTurn.stop).toHaveBeenCalledWith(1);
    expect(motion.stop).toHaveBeenCalledWith(1);

    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(motion.stop).toHaveBeenCalledTimes(1);
    expect(wheelStop.play).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();
    expect(sparkWrite.play).not.toHaveBeenCalled();
    expect(arrival.play).not.toHaveBeenCalled();

    // A new reading after rollover starts its own clean schedule.
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(1900);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(2);
    expect(motion.play).toHaveBeenCalledTimes(2);
    await act(async () => {
      vi.advanceTimersByTime(4400);
    });
    expect(wheelStop.play).toHaveBeenCalledTimes(1);
    expect(wheelStop.rate).toHaveBeenLastCalledWith(1, 1);
  });

  it('cancels pending reading fade-stop timers when a replacement reading starts', async () => {
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);

    countdown.state = {
      ...countdown.state,
      dateKey: '2026-11-15',
      formatted: '23:59:59',
    };
    act(() => {
      view.rerender(<DailyResonance />);
    });
    expect(wheelTurn.fade).toHaveBeenCalledWith(0.44, 0, 120, 1);
    expect(motion.fade).toHaveBeenCalledWith(0.22, 0, 120, 1);
    expect(wheelTurn.stop).not.toHaveBeenCalled();
    expect(motion.stop).not.toHaveBeenCalled();

    // Replace the stopped reading before its 180 ms fade-stop timer fires.
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(wheelTurn.stop).not.toHaveBeenCalled();
    expect(motion.stop).not.toHaveBeenCalled();
    expect(wheelTurn.play).toHaveBeenCalledTimes(2);
    expect(motion.play).toHaveBeenCalledTimes(2);
  });

  it('stops active reading audio and suppresses overdue cues when the tab hides mid-reading', async () => {
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const wheelStop = soundFor('lucky-meter-wheel-stop.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    const full = soundFor('lucky-meter-vessel-full.wav');
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    const arrival = soundFor('lucky-meter-number-arrival.wav');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);

    const visibility = vi
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(wheelTurn.fade).toHaveBeenCalledWith(0.44, 0, 120, 1);
    expect(motion.fade).toHaveBeenCalledWith(0.22, 0, 120, 1);
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(wheelTurn.stop).toHaveBeenCalledWith(1);
    expect(motion.stop).toHaveBeenCalledWith(1);

    visibility.mockRestore();
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await act(async () => {
      vi.advanceTimersByTime(18_000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    // Hidden cleanup cancels the motion envelope timer, so the stopped instance
    // never receives a late fade/stop after the 11.3 s window has passed.
    expect(motion.stop).toHaveBeenCalledTimes(1);
    expect(motion.fade).not.toHaveBeenCalledWith(0.22, 0, 300, 1);
    expect(wheelStop.play).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();
    expect(full.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();
    expect(sparkWrite.play).not.toHaveBeenCalled();
    expect(arrival.play).not.toHaveBeenCalled();

    // A later reading resets suppression and starts with fresh audio.
    countdown.state = {
      ...countdown.state,
      dateKey: '2026-11-16',
      formatted: '23:59:59',
    };
    act(() => {
      view.rerender(<DailyResonance />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      vi.advanceTimersByTime(1900);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(2);
    expect(motion.play).toHaveBeenCalledTimes(2);
  });

  it('fades reading audio and cancels all stale callbacks on unmount', async () => {
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const wheelTurn = soundFor('lucky-meter-wheel-turn.wav');
    const wheelStop = soundFor('lucky-meter-wheel-stop.wav');
    const motion = soundFor('lucky-meter-percentage-counter.wav');
    const pour = soundFor('lucky-meter-colour-pour.wav');
    const messageWrite = soundFor('lucky-meter-message-write.wav');
    const sparkWrite = soundFor('lucky-meter-spark-write.wav');
    const arrival = soundFor('lucky-meter-number-arrival.wav');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);

    act(() => view.unmount());
    expect(wheelTurn.fade).toHaveBeenCalledWith(0.44, 0, 120, 1);
    expect(motion.fade).toHaveBeenCalledWith(0.22, 0, 120, 1);
    expect(wheelTurn.unload).toHaveBeenCalled();
    expect(motion.unload).toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });
    expect(wheelTurn.play).toHaveBeenCalledTimes(1);
    expect(motion.play).toHaveBeenCalledTimes(1);
    expect(motion.stop).not.toHaveBeenCalled();
    expect(wheelStop.play).not.toHaveBeenCalled();
    expect(pour.play).not.toHaveBeenCalled();
    expect(messageWrite.play).not.toHaveBeenCalled();
    expect(sparkWrite.play).not.toHaveBeenCalled();
    expect(arrival.play).not.toHaveBeenCalled();
  });
});
