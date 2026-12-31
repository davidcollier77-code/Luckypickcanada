import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import React from 'react';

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

const sceneControl = vi.hoisted(() => ({
  liveSceneFactory: null,
  stage: null,
}));

// Most lifecycle cases model the scene's genuine unavailability hand-off (not
// an elapsed-time limit): the stage receives `onUnavailable` and reports the
// complete CSS meter as its final renderer. The mid-reveal density case swaps
// in a live stage over a mocked WebGL renderer so the drawing buffer changes.
vi.mock('../app/lib/lucky-meter/meter-scene', () => ({
  createLuckyMeterScene: vi.fn(async (options) => {
    if (sceneControl.liveSceneFactory)
      return sceneControl.liveSceneFactory(options);
    options.onUnavailable?.();
    return null;
  }),
}));

vi.mock('../app/lib/graphics-capabilities.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    supportsWebGL: () =>
      Boolean(sceneControl.liveSceneFactory) || actual.supportsWebGL(),
    prefersReducedMotion: () =>
      sceneControl.liveSceneFactory ? false : actual.prefersReducedMotion(),
  };
});

vi.mock('three', () => {
  class Scene {
    traverse() {}
  }
  class PerspectiveCamera {
    constructor() {
      this.position = {
        x: 0,
        y: 0,
        z: 0,
        set(x, y, z) {
          this.x = x;
          this.y = y;
          this.z = z;
          return this;
        },
      };
      this.aspect = 1;
    }
    lookAt() {}
    updateProjectionMatrix() {}
  }
  class WebGLRenderer {
    constructor() {
      this.shadowMap = { enabled: false, type: 0 };
      this.pixelRatios = [];
      this.sizes = [];
    }
    setClearColor() {}
    setPixelRatio(ratio) {
      this.pixelRatio = ratio;
      this.pixelRatios.push(ratio);
    }
    setSize(width, height) {
      this.sizes.push([width, height]);
    }
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  class Timer {
    connect() {}
    update() {}
    getDelta() {
      return 1 / 60;
    }
    getElapsed() {
      return 0;
    }
    reset() {}
    disconnect() {}
    dispose() {}
  }
  return {
    Scene,
    PerspectiveCamera,
    WebGLRenderer,
    Timer,
    SRGBColorSpace: 'srgb',
    ACESFilmicToneMapping: 1,
    NoToneMapping: 0,
    PCFSoftShadowMap: 2,
  };
});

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
      <div
        data-testid="cosmic-event-stage"
        data-event={eventId}
        data-duration={durationMs}
      />
    );
  },
}));

// The route loads these two components with `next/dynamic`, whose loader
// resolves on a later tick. This suite drives the storyboard with fake timers
// and asserts on the same tick, so resolve the two known loaders synchronously.
// The CosmicEventStage mock above still wins because it is hoisted.
vi.mock('next/dynamic', async () => {
  const CosmicEventStage = (await import('../components/CosmicEventStage'))
    .default;
  const LuckyMeterSkyWriting = (
    await import('../components/LuckyMeterSkyWriting')
  ).default;
  return {
    default: (loader) => {
      const source = String(loader);
      if (source.includes('CosmicEventStage')) return CosmicEventStage;
      if (source.includes('LuckyMeterSkyWriting')) return LuckyMeterSkyWriting;
      return () => null;
    },
  };
});

import DailyResonance from '../components/DailyResonance';
import { createThreeStage } from '../app/lib/graphics/stage.js';
import { METER_STORAGE_KEY } from '../app/lib/lucky-meter/config';
import { createDailyResult } from '../app/lib/lucky-meter/selection';
import {
  appendResultToHistory,
  emptyMeterHistory,
  saveMeterState,
} from '../app/lib/lucky-meter/storage';
import {
  CELEBRATION_MS,
  PERCENTAGE_START_MS,
  REVEAL_COMPLETE_MS,
  getMessageTypingMs,
  getSparkWritingMs,
  STORYBOARD_TIMING,
} from '../app/lib/lucky-meter/storyboard';

const TODAY = '2026-11-18';
const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

function readStoredResult() {
  return JSON.parse(window.localStorage.getItem(METER_STORAGE_KEY) || '{}');
}

function seedToday({ completed = true, sparkCompleted = true } = {}) {
  const result = createDailyResult({ dateKey: TODAY, random: () => 0.5 });
  const history = appendResultToHistory(emptyMeterHistory(), result);
  saveMeterState({
    result,
    history,
    revealCompleted: completed,
    messageCompleted: completed,
    eventCompleted: completed,
    sparkCompleted,
    stageDurationMs: 10_000,
  });
  return result;
}

function advance(ms) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

// The finale chunk is preloaded after Start. When that preload has not settled
// yet, the writer waits for it before recording its start, so this test step
// must flush the preload microtask as well as the timer.
async function advanceSparkStart() {
  await act(async () => {
    vi.advanceTimersByTime(STORYBOARD_TIMING.sparkStartDelayMs + 40);
  });
}

function advanceToRevealed() {
  // The wheel, the independent percentage, the pour, the number pause and the
  // golden transfer have all completed; the sentence has been written and the
  // celebration has started.
  advance(REVEAL_COMPLETE_MS + 4000);
}

function advanceToCelebration(message) {
  advance(
    REVEAL_COMPLETE_MS +
      STORYBOARD_TIMING.messageDelayMs +
      getMessageTypingMs(message) +
      STORYBOARD_TIMING.messageHoldMs +
      STORYBOARD_TIMING.messageSettleMs +
      STORYBOARD_TIMING.eventDelayMs +
      120,
  );
}

async function finishSpark(sparkMessage) {
  // The writing mounts after the sky's pause and its preloaded chunk, so let
  // that render settle before advancing its character clock.
  await advanceSparkStart();
  advance(getSparkWritingMs(sparkMessage) + 100);
  advance(STORYBOARD_TIMING.dockDelayMs + 60);
}

describe('Lucky Meter cinematic lifecycle', () => {
  let originalRaf;
  let originalCancelRaf;
  let originalMatchMedia;

  beforeEach(() => {
    vi.useFakeTimers();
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
    originalRaf = window.requestAnimationFrame;
    originalCancelRaf = window.cancelAnimationFrame;
    originalMatchMedia = window.matchMedia;
    window.requestAnimationFrame = vi.fn(() => 1);
    window.cancelAnimationFrame = vi.fn();
    stageControl.onComplete = null;
  });

  afterEach(() => {
    cleanup();
    sceneControl.liveSceneFactory = null;
    sceneControl.stage = null;
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
    window.matchMedia = originalMatchMedia;
    if (originalDpr)
      Object.defineProperty(window, 'devicePixelRatio', originalDpr);
    else delete window.devicePixelRatio;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('resumes the Spark from its saved start and finishes it exactly once', () => {
    const result = createDailyResult({ dateKey: TODAY, random: () => 0.5 });
    const history = appendResultToHistory(emptyMeterHistory(), result);
    const sparkTotal = getSparkWritingMs(result.spark.message);
    const startedAt = Date.now() - Math.floor(sparkTotal * 0.45);
    saveMeterState({
      result,
      history,
      revealCompleted: true,
      messageCompleted: true,
      eventCompleted: true,
      sparkCompleted: false,
      sparkStartedAt: startedAt,
      stageDurationMs: CELEBRATION_MS,
    });

    render(<DailyResonance />);

    const finale = screen.getByTestId('lucky-spark-finale');
    const revealed = Number(finale.getAttribute('data-revealed'));
    expect(revealed).toBeGreaterThan(0);
    expect(revealed).toBeLessThan(result.spark.message.length);
    const resumedGlyphs = Array.from(
      result.spark.message.slice(0, revealed),
    ).filter((character) => !/\s/.test(character)).length;
    expect(
      document.querySelectorAll(
        '.lucky-sky-writing__char[data-resumed="true"]',
      ),
    ).toHaveLength(resumedGlyphs);
    expect(readStoredResult().sparkStartedAt).toBe(startedAt);

    // The remaining half of the line finishes, and completion is written once.
    advance(sparkTotal + 100);
    expect(readStoredResult().sparkCompleted).toBe(true);
    expect(readStoredResult().sparkStartedAt).toBeNull();
    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
    );

    // Completion keeps the already-written prefix inert: the whole line must not
    // replay its entrance when the Spark is promoted to its finished state.
    const resumedAfterCompletion = document.querySelectorAll(
      '.lucky-sky-writing__char[data-resumed="true"]',
    );
    expect(resumedAfterCompletion).toHaveLength(resumedGlyphs);
    expect(resumedAfterCompletion[0].style.animation).toBe('none');
  });

  it('shows the meter, Home and Start in the welcome state without a reading', () => {
    render(<DailyResonance />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Lucky Meter' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('lucky-meter-start')).getByText('Lucky Meter'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'idle',
    );
    expect(screen.getByTestId('lucky-meter-start')).toHaveAttribute(
      'data-ready',
      'false',
    );

    // Home is present from the first frame; the countdown belongs to the end
    // of the reading and must not be shown yet.
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(
      screen.queryByTestId('lucky-meter-countdown'),
    ).not.toBeInTheDocument();

    // Nothing that could reveal or suggest today's reading.
    expect(screen.queryByTestId('lucky-meter-value')).not.toBeInTheDocument();
    expect(screen.queryByText(/Lucky Number/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-spark-finale')).not.toBeInTheDocument();
  });

  it('shows Start only after the arrival breeze has cleared the leaves', async () => {
    // This suite replaces rAF with a no-op for its other cases. The stage needs
    // its two committed paints before it creates the scene, so run them here.
    const frames = [];
    window.requestAnimationFrame = vi.fn((callback) => {
      frames.push(callback);
      return frames.length;
    });
    render(<DailyResonance />);
    const start = screen.getByTestId('lucky-meter-start');
    expect(start).toHaveAttribute('data-ready', 'false');
    expect(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    ).toHaveAttribute('tabindex', '-1');

    // The complete scene must be ready before the introduction clock starts.
    // jsdom has no WebGL, so the stage reports the complete CSS meter as its
    // genuine-failure fallback; there is no elapsed-time lock to wait for. The
    // async advance flushes the scene-creation microtasks, then the authored
    // 2.8 s hold + 2.8 s breeze + 0.7 s quiet beat runs from that reveal.
    await act(async () => {
      frames.splice(0).forEach((callback) => callback(0));
    });
    await act(async () => {
      frames.splice(0).forEach((callback) => callback(0));
      await vi.advanceTimersByTimeAsync(120);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6600);
    });
    expect(start).toHaveAttribute('data-ready', 'true');
    expect(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    ).toHaveAttribute('tabindex', '0');
  });

  it('keeps Home and the countdown away until the Spark has finished, then docks both', async () => {
    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    const result = readStoredResult().result;

    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'spin',
    );
    expect(readStoredResult().revealCompleted).toBe(false);

    advanceToRevealed();
    expect(screen.getByTestId('lucky-number-panel')).toBeInTheDocument();
    expect(screen.getByText(result.colour.name)).toBeInTheDocument();
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    // The sentence finished and was removed before the cinematic.
    expect(readStoredResult().messageCompleted).toBe(true);

    advanceToCelebration(result.tier.message);
    expect(screen.getByTestId('cosmic-event-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('lucky-meter-countdown'),
    ).not.toBeInTheDocument();
    // The temporary tier line is gone before the celebration's first frame.
    expect(screen.queryByTestId('lucky-tier-message')).not.toBeInTheDocument();

    act(() => {
      stageControl.onComplete?.();
    });
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    // The sky holds before the Spark; Home still waits.
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-spark-finale')).not.toBeInTheDocument();
    expect(readStoredResult().eventCompleted).toBe(true);
    expect(readStoredResult().sparkCompleted).toBe(false);

    await advanceSparkStart();
    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'writing',
    );

    advance(getSparkWritingMs(result.spark.message) + 100);
    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
    );
    // The dock still waits for its own settle beat.
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();

    advance(STORYBOARD_TIMING.dockDelayMs + 60);
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-countdown')).toBeInTheDocument();
    expect(readStoredResult().sparkCompleted).toBe(true);
    // FINISHED does not bring the temporary sentence back; the Spark and the
    // results own the sky.
    expect(screen.queryByTestId('lucky-tier-message')).not.toBeInTheDocument();
  });

  it('resumes the stored cinematic after a refresh mid-cinematic', async () => {
    const first = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    const result = readStoredResult().result;
    advanceToCelebration(result.tier.message);
    const originalDuration = screen
      .getByTestId('cosmic-event-stage')
      .getAttribute('data-duration');
    expect(originalDuration).toBeTruthy();
    first.unmount();

    render(<DailyResonance />);

    expect(
      screen.queryByRole('button', { name: /Start My Lucky Meter/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );
    expect(screen.getByTestId('lucky-number-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    expect(screen.getByTestId('cosmic-event-stage')).toHaveAttribute(
      'data-duration',
      originalDuration,
    );

    act(() => {
      stageControl.onComplete?.();
    });
    await finishSpark(result.spark.message);
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(readStoredResult().eventCompleted).toBe(true);
    expect(readStoredResult().sparkCompleted).toBe(true);
  });

  it('replays the reveal motions after a refresh mid-reveal instead of skipping them', () => {
    const first = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    advance(PERCENTAGE_START_MS + 500);
    const before = readStoredResult();
    expect(before.revealCompleted).toBe(false);
    first.unmount();

    render(<DailyResonance />);

    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'spin',
    );
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Start My Lucky Meter/i }),
    ).not.toBeInTheDocument();

    advanceToCelebration(before.result.tier.message);
    expect(screen.getByTestId('cosmic-event-stage')).toBeInTheDocument();
    expect(readStoredResult().result).toEqual(before.result);
    expect(readStoredResult().history).toEqual(before.history);
  });

  it('keeps the reveal clock and state across a mid-reveal live density change', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'Date',
      ],
    });
    vi.setSystemTime(new Date('2026-11-18T12:00:00'));
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      value: 1,
    });

    let frameId = 0;
    let frames = [];
    const cancelledFrames = new Set();
    window.requestAnimationFrame = vi.fn((callback) => {
      const id = ++frameId;
      frames.push({ id, callback });
      return id;
    });
    window.cancelAnimationFrame = vi.fn((id) => {
      cancelledFrames.add(id);
    });

    const pumpFrames = (ms) => {
      let remaining = ms;
      while (remaining > 0) {
        const slice = Math.min(50, remaining);
        now += slice;
        remaining -= slice;
        act(() => {
          vi.advanceTimersByTime(slice);
        });
        const batch = frames;
        frames = [];
        act(() => {
          for (const { id, callback } of batch) {
            if (!cancelledFrames.has(id)) callback(now);
          }
        });
      }
    };

    sceneControl.liveSceneFactory = async ({
      canvas,
      onReady,
      onUnavailable,
    }) => {
      const box = { width: 480, height: 632 };
      Object.defineProperty(canvas, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({
          width: box.width,
          height: box.height,
          left: 0,
          top: 0,
          right: box.width,
          bottom: box.height,
          x: 0,
          y: 0,
          toJSON() {},
        }),
      });
      Object.defineProperty(canvas, 'clientWidth', {
        configurable: true,
        get: () => box.width,
      });
      Object.defineProperty(canvas, 'clientHeight', {
        configurable: true,
        get: () => box.height,
      });
      const stage = await createThreeStage({
        canvas,
        quality: {
          tier: 'high',
          maxPixelRatio: 3,
          surfaceBudgetPixels: 2_200_000,
        },
        onFrame: () => {},
      });
      if (!stage) {
        onUnavailable?.();
        return null;
      }
      sceneControl.stage = stage;
      onReady?.();
      return {
        setState() {},
        setAudioTuning() {
          return {};
        },
        setAuditioning() {},
        setSparkWriting() {},
        start() {},
        stop() {},
        dispose() {
          stage.dispose();
        },
      };
    };

    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    const result = readStoredResult().result;
    pumpFrames(6000);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await act(async () => {
        await Promise.resolve();
      });
      if (
        screen
          .getByTestId('lucky-meter-ring')
          .getAttribute('data-meter-renderer') === 'three'
      ) {
        break;
      }
    }

    const ring = screen.getByTestId('lucky-meter-ring');
    const value = screen.getByTestId('lucky-meter-value');
    const canvas = screen.getByTestId('lucky-meter-canvas');
    expect(ring).toHaveAttribute('data-meter-renderer', 'three');
    expect(sceneControl.stage?.size).toEqual({
      width: 480,
      height: 632,
      pixelRatio: 1,
    });
    expect(sceneControl.stage?.renderer.pixelRatios).toEqual([1]);
    const before = {
      phase: ring.getAttribute('data-phase'),
      angle: ring.getAttribute('data-wheel-angle'),
      percentage: value.getAttribute('data-value'),
      vesselFill: ring.getAttribute('data-vessel-fill'),
    };
    expect(before.phase).toBe('spin');
    expect(before.percentage).not.toBe(String(result.percentage));
    expect(readStoredResult().revealCompleted).toBe(false);

    act(() => {
      Object.defineProperty(window, 'devicePixelRatio', {
        configurable: true,
        value: 2,
      });
      window.dispatchEvent(new Event('resize'));
    });

    expect(sceneControl.stage?.size).toEqual({
      width: 480,
      height: 632,
      pixelRatio: 2,
    });
    expect(sceneControl.stage?.renderer.pixelRatios).toEqual([1, 2]);
    expect(canvas.clientWidth).toBe(480);
    expect(canvas.clientHeight).toBe(632);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      before.phase,
    );
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-wheel-angle',
      before.angle,
    );
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-vessel-fill',
      before.vesselFill,
    );
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      before.percentage,
    );
    expect(readStoredResult().result).toEqual(result);
    expect(readStoredResult().revealCompleted).toBe(false);

    pumpFrames(5376);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'landed',
    );
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );

    pumpFrames(REVEAL_COMPLETE_MS - now);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'revealed',
    );
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );
    expect(screen.getByTestId('lucky-number-panel')).toBeInTheDocument();
    expect(readStoredResult().result).toEqual(result);
    expect(readStoredResult().revealCompleted).toBe(true);
  }, 15_000);

  it('keeps Home in the upper-right corner controls, not in the results row', () => {
    render(<DailyResonance />);

    const dock = screen.getByTestId('lucky-meter-dock');
    expect(dock).toHaveClass('lucky-finish-controls');
    expect(dock).toContainElement(screen.getByTestId('lucky-meter-home'));
    expect(
      screen.queryByTestId('lucky-meter-countdown'),
    ).not.toBeInTheDocument();
    // The corner overlay is independent of the results column.
    expect(dock).not.toContainElement(screen.getByTestId('lucky-meter-ring'));
  });

  it('shows Home and the countdown immediately for a fully completed restored result', () => {
    const result = seedToday();
    render(<DailyResonance />);

    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );
    expect(screen.getByTestId('lucky-number-value')).toHaveAttribute(
      'data-value',
      String(result.luckyNumber),
    );
    // A restored reading mounts at rest: the plaque's landing pulse is reserved
    // for a number that actually arrived through the live transfer.
    expect(screen.getByTestId('lucky-number-panel')).toHaveAttribute(
      'data-number-landing',
      'false',
    );
    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-state',
      'written',
    );
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-countdown')).toBeInTheDocument();
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-tier-message')).not.toBeInTheDocument();
  });

  it('restarts a refresh celebration for the full 12,000 ms regardless of a stored duration (D12)', () => {
    const result = createDailyResult({ dateKey: TODAY, random: () => 0.5 });
    const history = appendResultToHistory(emptyMeterHistory(), result);
    saveMeterState({
      result,
      history,
      revealCompleted: true,
      messageCompleted: true,
      eventCompleted: false,
      sparkCompleted: false,
      // A legacy in-window duration from the superseded per-tier clock.
      stageDurationMs: 9500,
    });

    render(<DailyResonance />);

    const stage = screen.getByTestId('cosmic-event-stage');
    expect(Number(stage.getAttribute('data-duration'))).toBe(12_000);
    expect(CELEBRATION_MS).toBe(12_000);
    // The celebration is mounted from its first frame, not resumed mid-run.
    expect(stage).toHaveAttribute('data-event', result.event.id);
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
  });

  it('treats an old payload without lifecycle fields as unfinished and resumes safely', () => {
    const result = seedToday();
    const payload = JSON.parse(window.localStorage.getItem(METER_STORAGE_KEY));
    delete payload.eventCompleted;
    delete payload.sparkCompleted;
    delete payload.stageDurationMs;
    delete payload.revealCompleted;
    delete payload.messageCompleted;
    window.localStorage.setItem(METER_STORAGE_KEY, JSON.stringify(payload));

    render(<DailyResonance />);

    // Without the newer fields the reveal is treated as unfinished, so the
    // motions play on the stored values before the stored cinematic resumes.
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'spin',
    );
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();

    advanceToCelebration(result.tier.message);
    expect(screen.getByTestId('cosmic-event-stage')).toBeInTheDocument();
    expect(readStoredResult().revealCompleted).toBe(true);
  });

  it('completes calmly under reduced motion without mounting the stage', () => {
    window.matchMedia = vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));

    render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );

    const result = readStoredResult().result;
    expect(screen.getByTestId('lucky-meter-value')).toHaveAttribute(
      'data-value',
      String(result.percentage),
    );
    expect(screen.getByTestId('lucky-number-value')).toHaveAttribute(
      'data-value',
      String(result.luckyNumber),
    );
    expect(screen.getByTestId('lucky-spark-message')).toHaveTextContent(
      result.spark.message.slice(0, 24),
    );
    expect(screen.queryByTestId('cosmic-event-stage')).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-countdown')).toBeInTheDocument();
    expect(readStoredResult().eventCompleted).toBe(true);
    expect(readStoredResult().sparkCompleted).toBe(true);
  });

  it('replays a refresh during the tier message from its first character', () => {
    const result = createDailyResult({ dateKey: TODAY, random: () => 0.5 });
    const history = appendResultToHistory(emptyMeterHistory(), result);
    saveMeterState({
      result,
      history,
      revealCompleted: true,
      messageCompleted: false,
      eventCompleted: false,
      sparkCompleted: false,
      stageDurationMs: 10_000,
    });

    render(<DailyResonance />);

    // The interrupted sentence must not appear complete before it is retyped.
    expect(screen.queryByTestId('lucky-tier-message')).not.toBeInTheDocument();

    advance(STORYBOARD_TIMING.messageDelayMs + 100);
    // The message mounts at the end of that timer batch; its first character
    // tick is scheduled by the mount effect, so advance one more character.
    advance(STORYBOARD_TIMING.messageCharMs + 10);

    const message = screen.getByTestId('lucky-tier-message');
    expect(message).toHaveAttribute('data-state', 'writing');
    expect(message).toHaveAttribute('data-settled', 'false');
    const visible =
      screen.getByTestId('lucky-tier-message-visible').textContent ?? '';
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(Array.from(result.tier.message).length);
    expect(result.tier.message.startsWith(visible)).toBe(true);
  });

  it('shows the tier line for a legacy reading restored under reduced motion', () => {
    const result = seedToday();
    const payload = JSON.parse(window.localStorage.getItem(METER_STORAGE_KEY));
    delete payload.eventCompleted;
    delete payload.revealCompleted;
    delete payload.messageCompleted;
    delete payload.sparkCompleted;
    delete payload.stageDurationMs;
    window.localStorage.setItem(METER_STORAGE_KEY, JSON.stringify(payload));

    window.matchMedia = vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));

    render(<DailyResonance />);

    const message = screen.getByTestId('lucky-tier-message');
    expect(message).toHaveAttribute('data-state', 'holding');
    expect(message).toHaveAttribute('data-settled', 'true');
    expect(screen.getByTestId('lucky-tier-message-visible')).toHaveTextContent(
      result.tier.message,
    );
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
  });

  it('returns to the welcome state after local midnight', async () => {
    const view = render(<DailyResonance />);
    fireEvent.click(
      screen.getByRole('button', { name: /Start My Lucky Meter/i }),
    );
    const result = readStoredResult().result;
    advanceToCelebration(result.tier.message);
    act(() => {
      stageControl.onComplete?.();
    });
    await finishSpark(result.spark.message);
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();

    countdown.state = {
      ...countdown.state,
      dateKey: '2026-11-19',
      formatted: '23:59:59',
    };
    act(() => {
      view.rerender(<DailyResonance />);
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Lucky Meter' }),
    ).toBeInTheDocument();
    const welcomeStart = screen.getByTestId('lucky-meter-start');
    expect(within(welcomeStart).getByText('Lucky Meter')).toBeInTheDocument();
    expect(
      within(welcomeStart).getByRole('button', {
        name: 'Start My Lucky Meter',
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-phase',
      'idle',
    );
    // Clearing yesterday's result must not restart the introduction behind the
    // already-visible Start control.
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-arrival',
      'false',
    );
    // A new day returns to the welcome state: Home is still available, but the
    // previous reading's countdown is gone with the reading itself.
    expect(screen.getByTestId('lucky-meter-home')).toBeInTheDocument();
    expect(
      screen.queryByTestId('lucky-meter-countdown'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Lucky Number/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-spark-finale')).not.toBeInTheDocument();
  });

  it('never renders Home in the compact widget', () => {
    render(<DailyResonance isCompact />);
    const ring = screen.getByTestId('lucky-meter-ring');
    expect(ring).toBeInTheDocument();
    expect(screen.queryByTestId('lucky-meter-home')).not.toBeInTheDocument();
    // The full-route readiness gate must not hide the compact instrument.
    const experience = ring.closest('.lucky-meter-experience');
    expect(experience).toHaveAttribute('data-arrival-pending', 'false');
    expect(experience).toHaveAttribute('data-arrival-ready', 'true');
  });

  it('leaves the Milky Way picture, position and overlay unchanged', () => {
    const source = readFileSync(
      join(process.cwd(), 'components/DailyResonance.tsx'),
      'utf8',
    );

    expect(source).toContain('/images/lucky-meter-night-sky-640w.avif 640w');
    expect(source).toContain('/images/lucky-meter-night-sky-1024w.avif 1024w');
    expect(source).toContain('/images/lucky-meter-night-sky.avif 1400w');
    expect(source).toContain('/images/lucky-meter-night-sky-640w.webp 640w');
    expect(source).toContain('/images/lucky-meter-night-sky-1024w.webp 1024w');
    expect(source).toContain('/images/lucky-meter-night-sky.webp 1400w');
    expect(source).toContain('sizes="100vw"');
    expect(source).toContain("style={{ objectPosition: 'center 40%' }}");
    expect(source).toContain(
      'pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover',
    );
    expect(source).toContain('bg-slate-950/40');
    const pictureBlock = source.slice(
      source.indexOf('<picture'),
      source.indexOf('</picture>'),
    );
    expect(pictureBlock).not.toMatch(
      /filter:|mix-blend|opacity-|brightness|saturate|contrast/,
    );
    expect(source).not.toMatch(/webgpu|WebGPU/);
  });
});
