import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const control = vi.hoisted(() => ({
  plan: { frameRate: 60, visible: true },
  recordFrameSample: vi.fn(),
  visibilityListener: null,
  contextLostHandler: null,
  rafCallback: null,
  nextRafId: 1,
  cancelled: 0,
  batchArgs: [],
}));

function createGlStub() {
  const target = {};
  return new Proxy(target, {
    get(object, property) {
      if (property === 'isContextLost') return () => false;
      if (property === 'getAttribLocation' || property === 'getUniformLocation') return () => 0;
      if (!(property in object)) object[property] = vi.fn();
      return object[property];
    },
  });
}

vi.mock('../app/lib/graphics-capabilities', () => ({
  getRenderQuality: () => ({
    tier: 'high',
    haze: false,
    foreground: false,
    maxPixelRatio: 2,
    particleScale: 1,
    sparkBudget: 1,
  }),
  getWebGLContext: () => createGlStub(),
  onVisibilityChange: (listener) => {
    control.visibilityListener = listener;
    return () => {
      control.visibilityListener = null;
    };
  },
  prefersReducedMotion: () => false,
  watchContextLoss: (_canvas, options) => {
    control.contextLostHandler = options?.onLost ?? null;
    return () => {
      control.contextLostHandler = null;
    };
  },
}));

vi.mock('../app/lib/gpu-particles', () => ({
  POINT_FRAGMENT_SHADER: '',
  POINT_VERTEX_SHADER: '',
  clamp: (value, min, max) => Math.min(max, Math.max(min, value)),
  hexToRgb: () => [1, 1, 1],
  randomBetween: (_random, min) => min,
  createProgram: () => ({}),
  readMaxPointSize: () => 128,
  PointBatch: class MockPointBatch {
    constructor(...args) {
      control.batchArgs.push(args);
      this.count = 0;
      this.positions = new Float32Array(64);
      this.colors = new Float32Array(128);
      this.sizes = new Float32Array(32);
      this.dropped = 0;
    }

    reset() {
      this.count = 0;
    }

    push() {
      if (this.count >= 32) return false;
      this.count += 1;
      return true;
    }
  },
}));

vi.mock('../app/lib/gpu-lighting', () => ({
  createSkyLightProgram: () => ({
    program: {},
    attributes: { uv: 0 },
    uniforms: {
      resolution: 0,
      time: 0,
      global: 0,
      lightCount: 0,
      lights: 0,
      lightColors: 0,
    },
  }),
}));

vi.mock('../app/lib/gpu-scene-light', () => ({
  publishSceneLights: vi.fn(),
  clearSceneLights: vi.fn(),
}));

vi.mock('../app/lib/lucky-meter/event-audio', () => ({
  getThunderCue: () => 'thunder',
  getThunderDelayMs: () => 250,
}));

vi.mock('../app/lib/adaptive-performance', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getAdaptivePlan: () => control.plan,
    recordFrameSample: (...args) => control.recordFrameSample(...args),
  };
});

import { createCosmicEventEngine } from '../components/cosmic-event-engine.js';
import {
  beginEngineDiagnostics,
  completeEngineDiagnostics,
  endEngineDiagnostics,
  getEngineDiagnostics,
  publishEngineDiagnostics,
  publishEnginePaintedFrame,
  resetEngineDiagnostics,
} from '../app/lib/lucky-meter/engine-diagnostics.js';
import { CELEBRATION_MS } from '../app/lib/lucky-meter/storyboard.js';

const COSMIC = 'cosmic-engine';

let originalRaf;
let originalCancelRaf;
let activeEngine = null;

function createEngine(options = {}) {
  const canvas = document.createElement('canvas');
  activeEngine = createCosmicEventEngine({
    canvas,
    eventId: 'meteor',
    durationMs: CELEBRATION_MS,
    ...options,
  });
  return activeEngine;
}

/** Runs the single scheduled callback and returns whether another was queued. */
function flushFrame(timestamp) {
  const callback = control.rafCallback;
  if (!callback) throw new Error('the engine did not schedule a frame');
  control.rafCallback = null;
  callback(timestamp);
  return Boolean(control.rafCallback);
}

function drive(hz, frames, start = 100) {
  const interval = 1000 / hz;
  for (let index = 0; index < frames; index += 1) {
    flushFrame(start + index * interval);
  }
}

function targets() {
  return control.recordFrameSample.mock.calls.map((call) => call[2]);
}

beforeEach(() => {
  control.plan = { frameRate: 60, visible: true };
  control.recordFrameSample.mockReset();
  control.visibilityListener = null;
  control.contextLostHandler = null;
  control.rafCallback = null;
  control.nextRafId = 1;
  control.cancelled = 0;
  control.batchArgs.length = 0;
  resetEngineDiagnostics();

  originalRaf = window.requestAnimationFrame;
  originalCancelRaf = window.cancelAnimationFrame;
  window.requestAnimationFrame = (callback) => {
    control.rafCallback = callback;
    control.nextRafId += 1;
    return control.nextRafId;
  };
  window.cancelAnimationFrame = () => {
    control.cancelled += 1;
    control.rafCallback = null;
  };
});

afterEach(() => {
  if (activeEngine) {
    activeEngine.destroy();
    activeEngine = null;
  }
  window.requestAnimationFrame = originalRaf;
  window.cancelAnimationFrame = originalCancelRaf;
  vi.restoreAllMocks();
});

describe('cosmic engine painted cadence', () => {
  it('reserves the expanded point budget only for fireworks events', () => {
    control.batchArgs.length = 0;
    createEngine({ eventId: 'meteor' });
    expect(control.batchArgs[0]).toEqual([26400, 44000]);
    activeEngine.destroy();
    activeEngine = null;

    control.batchArgs.length = 0;
    createEngine({ eventId: 'lightning' });
    expect(control.batchArgs[0]).toEqual([26400, 44000]);
    activeEngine.destroy();
    activeEngine = null;

    control.batchArgs.length = 0;
    createEngine({ eventId: 'fireworks' });
    expect(control.batchArgs[0]).toEqual([78000, 130000]);
  });

  it('paints every callback on a 60 Hz display and reports the 60 fps target', () => {
    createEngine();
    drive(60, 120);

    const samples = control.recordFrameSample.mock.calls;
    expect(samples.length).toBeGreaterThanOrEqual(118);
    expect(samples.every((call) => call[1] === COSMIC)).toBe(true);
    expect(targets().every((target) => target === 60)).toBe(true);
    expect(getEngineDiagnostics().paintCadence).toBe(60);
    expect(getEngineDiagnostics().paintedFrames).toBe(samples.length);
  });

  it('paints a 90 Hz stream at 45 fps without reporting raw callbacks as frames', () => {
    createEngine();
    drive(90, 180);

    const samples = control.recordFrameSample.mock.calls;
    expect(samples.length).toBeGreaterThanOrEqual(88);
    expect(samples.length).toBeLessThanOrEqual(92);
    expect(samples.length).toBeLessThan(180);
    // After the estimator's first samples every paint declares its emitted
    // cadence; raw callbacks were never reported as rendered frames.
    expect(targets().slice(10).every((target) => target === 45)).toBe(true);
    expect(targets().at(-1)).toBe(45);
    expect(getEngineDiagnostics().paintCadence).toBe(45);
    // One paint covers two callbacks, so the simulation advanced by both.
    expect(getEngineDiagnostics().lastPaintDeltaMs).toBeGreaterThan(20);
    expect(getEngineDiagnostics().lastPaintDeltaMs).toBeLessThan(25);
  });

  it('applies the constrained 30 fps plan on a 120 Hz display', () => {
    control.plan = { frameRate: 30, visible: true };
    createEngine();
    drive(120, 240);

    const samples = control.recordFrameSample.mock.calls;
    expect(samples.length).toBeGreaterThanOrEqual(58);
    expect(samples.length).toBeLessThanOrEqual(62);
    expect(targets().slice(10).every((target) => target === 30)).toBe(true);
  });

  it('applies the 144 Hz integer divisor at the constrained plan rate', () => {
    control.plan = { frameRate: 30, visible: true };
    createEngine();
    drive(144, 288);

    expect(targets().at(-1)).toBe(28.8);
    expect(getEngineDiagnostics().paintCadence).toBe(28.8);
  });

  it('keeps the governor on raw callback delivery while cadence skips are intentional', () => {
    createEngine();
    // 90 Hz callbacks are never slower than 42 fps, so the 42/18 governor must
    // not step the quality down merely because half the callbacks are skipped.
    drive(90, 180);

    expect(getEngineDiagnostics().qualitySteps).toBe(0);
    expect(getEngineDiagnostics().qualityScale).toBe(1);
    expect(getEngineDiagnostics().resolutionScale).toBe(1);
  });

  it('completes at exactly 12,000 ms with one forced final paint', () => {
    const onDone = vi.fn();
    createEngine({ onDone });

    const startedAt = 100;
    let timestamp = startedAt;
    let frames = 0;
    while (onDone.mock.calls.length === 0 && frames < 2_000) {
      timestamp += 1000 / 90;
      flushFrame(timestamp);
      frames += 1;
    }
    const elapsed = timestamp - startedAt;

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(elapsed).toBeGreaterThanOrEqual(CELEBRATION_MS);
    expect(elapsed).toBeLessThan(CELEBRATION_MS + 1000 / 90 + 0.001);
    const finalSample = control.recordFrameSample.mock.calls.at(-1);
    expect(finalSample[1]).toBe(COSMIC);
    expect(finalSample[2]).toBe(45);
  });

  it('stops on a hidden tab and paints immediately after the resume boundary', () => {
    createEngine();
    drive(90, 6);
    const beforeHide = control.recordFrameSample.mock.calls.length;
    expect(beforeHide).toBeGreaterThan(0);

    control.visibilityListener(false);
    expect(control.cancelled).toBeGreaterThan(0);
    expect(control.rafCallback).toBeNull();

    control.visibilityListener(true);
    expect(control.rafCallback).toBeTypeOf('function');

    control.recordFrameSample.mockClear();
    flushFrame(5_000);

    // The first callback after resume is a fresh start: it paints without
    // waiting for a cadence interval and simulates no suspended time.
    expect(control.recordFrameSample).toHaveBeenCalledTimes(1);
    expect(getEngineDiagnostics().lastPaintDeltaMs).toBe(0);
  });

  it('keeps a completed run inspectable after the stage is torn down', () => {
    const onDone = vi.fn();
    createEngine({ onDone });

    let timestamp = 100;
    let frames = 0;
    while (onDone.mock.calls.length === 0 && frames < 2_000) {
      timestamp += 1000 / 90;
      flushFrame(timestamp);
      frames += 1;
    }

    const finished = getEngineDiagnostics();
    expect(finished.lastResetReason).toBe('finished');
    expect(finished.paintedFrames).toBeGreaterThan(0);

    activeEngine.destroy();

    // The evidence panel is most useful after the celebration: teardown must
    // not erase the run's quality, surface and painted-frame facts.
    const retained = getEngineDiagnostics();
    expect(retained.lastResetReason).toBe('finished');
    expect(retained.running).toBe(false);
    expect(retained.paintedFrames).toBe(finished.paintedFrames);
    expect(retained.paintCadence).toBe(45);
  });

  it('keeps context-loss evidence after the stage is torn down', () => {
    createEngine();
    drive(90, 12);
    expect(getEngineDiagnostics().paintedFrames).toBeGreaterThan(0);
    expect(control.contextLostHandler).toBeTypeOf('function');

    control.contextLostHandler();
    expect(getEngineDiagnostics().contextLost).toBe(true);

    activeEngine.destroy();

    const retained = getEngineDiagnostics();
    expect(retained.contextLost).toBe(true);
    expect(retained.lastResetReason).not.toBe('destroyed');
  });

  it('ignores writes from an engine that a newer run has superseded', () => {
    const first = beginEngineDiagnostics();
    publishEnginePaintedFrame(60, 16.7, first);
    expect(getEngineDiagnostics().paintedFrames).toBe(1);

    const second = beginEngineDiagnostics();
    publishEngineDiagnostics({ running: true, qualitySteps: 1 }, second);
    publishEnginePaintedFrame(30, 33.3, second);

    // The older engine is read-only now: it cannot overwrite the active run.
    publishEnginePaintedFrame(60, 16.7, first);
    publishEngineDiagnostics({ qualitySteps: 2 }, first);
    completeEngineDiagnostics(first);

    const active = getEngineDiagnostics();
    expect(active.running).toBe(true);
    expect(active.qualitySteps).toBe(1);
    expect(active.paintedFrames).toBe(1);
    expect(active.paintCadence).toBe(30);

    completeEngineDiagnostics(second);
    expect(getEngineDiagnostics().running).toBe(false);

    endEngineDiagnostics(second, { preserve: true });
    endEngineDiagnostics(first, { preserve: true });
  });

  it('clears the record when the newest run ends before its superseded predecessor', () => {
    const first = beginEngineDiagnostics();
    publishEngineDiagnostics({ running: true }, first);
    const second = beginEngineDiagnostics();
    publishEngineDiagnostics({ running: true }, second);

    // Teardown order is not guaranteed. The newest owner must still clear its
    // record even though the superseded engine has not ended yet.
    endEngineDiagnostics(second);
    expect(getEngineDiagnostics().running).toBe(false);
    expect(getEngineDiagnostics().lastResetReason).toBe('destroyed');

    // The older engine's late teardown is ignored and cannot change that.
    endEngineDiagnostics(first);
    expect(getEngineDiagnostics().lastResetReason).toBe('destroyed');
  });
});
