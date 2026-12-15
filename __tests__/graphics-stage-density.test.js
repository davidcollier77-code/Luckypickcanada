import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The shared stage must refit the drawing buffer when the effective display
 * density changes, even when the canvas CSS box is identical. The complete
 * scene is fixed at creation, so only `size.pixelRatio` may move.
 *
 * Three.js is replaced with a minimal renderer so the rules run without a GPU.
 */

const controls = vi.hoisted(() => ({
  contextHandlers: null,
  reducedMotion: true,
  elapsed: 0,
  timerResets: 0,
}));

const effectsControl = vi.hoisted(() => ({
  requests: [],
}));

vi.mock('three', () => {
  class Vector3 {
    constructor() {
      this.x = 0;
      this.y = 0;
      this.z = 0;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    copy(other) {
      this.x = other.x;
      this.y = other.y;
      this.z = other.z;
      return this;
    }
  }
  class Scene {
    traverse() {}
  }
  class PerspectiveCamera {
    constructor() {
      this.position = new Vector3();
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
      return controls.elapsed;
    }
    reset() {
      controls.timerResets += 1;
    }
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

vi.mock('../app/lib/graphics-capabilities.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    supportsWebGL: () => true,
    prefersReducedMotion: () => controls.reducedMotion,
    onReducedMotionChange: () => () => {},
    watchContextLoss: (_canvas, handlers) => {
      controls.contextHandlers = handlers;
      return () => {};
    },
  };
});

vi.mock('../app/lib/graphics/effects.js', () => ({
  createCinematicEffects: vi.fn(
    (options) =>
      new Promise((resolve) => {
        effectsControl.requests.push({ options, resolve });
      }),
  ),
}));

import { createCreativeSurface } from '../app/lib/graphics/runtime.js';
import { createThreeStage } from '../app/lib/graphics/stage.js';

const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

let stages = [];

function setDpr(value) {
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value });
}

function measuredCanvas(box) {
  const canvas = document.createElement('canvas');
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
  return canvas;
}

async function createStage({ box, dpr, quality, onFrame = vi.fn() }) {
  setDpr(dpr);
  const canvas = measuredCanvas(box);
  const stage = await createThreeStage({ canvas, quality, onFrame });
  stages.push(stage);
  return { stage, onFrame, canvas };
}

const SURFACE_QUALITY = Object.freeze({
  tier: 'high',
  maxPixelRatio: 3,
  surfaceBudgetPixels: 2_200_000,
});

beforeEach(() => {
  controls.reducedMotion = true;
  controls.contextHandlers = null;
  controls.elapsed = 0;
  controls.timerResets = 0;
  effectsControl.requests = [];
  stages = [];
});

afterEach(() => {
  for (const stage of stages) stage?.dispose();
  stages = [];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  if (originalDpr) Object.defineProperty(window, 'devicePixelRatio', originalDpr);
  else delete window.devicePixelRatio;
});

describe('shared stage live density', () => {
  it('refits the buffer when the ratio changes without a CSS-size change', async () => {
    const box = { width: 480, height: 632 };
    const { stage, onFrame } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });

    expect(stage.size).toMatchObject({ width: 480, height: 632, pixelRatio: 1 });
    expect(stage.renderer.pixelRatios).toEqual([1]);

    setDpr(2);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size).toMatchObject({ width: 480, height: 632, pixelRatio: 2 });
    expect(stage.renderer.pixelRatios).toEqual([1, 2]);
    // The settled stage draws its new buffer once; the scene is not restarted.
    expect(onFrame).toHaveBeenCalledTimes(1);
    expect(stage.budget.tier).toBe('high');
    expect(stage.quality.tier).toBe('high');
  });

  it('keeps the 2.2 MP budget when the new ratio would exceed it', async () => {
    const box = { width: 480, height: 632 };
    const { stage } = await createStage({ box, dpr: 2, quality: SURFACE_QUALITY });
    expect(stage.size.pixelRatio).toBe(2);

    setDpr(3);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size.pixelRatio).toBe(2.5);
    expect(stage.size.width * stage.size.height * stage.size.pixelRatio ** 2).toBeLessThanOrEqual(
      2_200_000,
    );
  });

  it('uses the unchanged ladder for a fractional ratio and the CSS cap', async () => {
    const box = { width: 544, height: 716 };
    const { stage } = await createStage({ box, dpr: 1.5, quality: SURFACE_QUALITY });
    expect(stage.size.pixelRatio).toBe(1.25);

    setDpr(3);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size.pixelRatio).toBe(2);
    expect(stage.size.width * stage.size.height * stage.size.pixelRatio ** 2).toBeLessThanOrEqual(
      2_200_000,
    );
  });

  it('floors a ratio below 1 and leaves an unchanged measurement alone', async () => {
    const box = { width: 480, height: 632 };
    const { stage, onFrame } = await createStage({ box, dpr: 0.5, quality: SURFACE_QUALITY });
    expect(stage.size.pixelRatio).toBe(1);

    // No ratio change: a resize and a fullscreen signal must not reallocate or redraw.
    window.dispatchEvent(new Event('resize'));
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(stage.renderer.pixelRatios).toEqual([1]);
    expect(onFrame).not.toHaveBeenCalled();
  });

  it('refits a CSS-size change and the camera aspect through the content observer', async () => {
    const observers = [];
    class FakeResizeObserver {
      constructor(callback) {
        this.callback = callback;
        observers.push(this);
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);

    const box = { width: 480, height: 632 };
    const { stage } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });
    expect(stage.camera.aspect).toBeCloseTo(480 / 632, 5);

    // observers[0] is the device-pixel box; observers[1] is the CSS content box.
    box.width = 600;
    box.height = 600;
    observers[1].callback([]);

    expect(stage.size).toMatchObject({ width: 600, height: 600, pixelRatio: 1 });
    expect(stage.camera.aspect).toBeCloseTo(1, 5);
  });

  it('refits after a hidden ratio change when the page becomes visible', async () => {
    const box = { width: 480, height: 632 };
    const { stage } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });

    box.width = 0;
    box.height = 0;
    setDpr(2);
    window.dispatchEvent(new Event('resize'));
    expect(stage.size.pixelRatio).toBe(1);

    // The ratio changed while hidden; the next visible signal refits once.
    box.width = 480;
    box.height = 632;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(stage.size.pixelRatio).toBe(2);

    setDpr(3);
    const pageShow = new Event('pageshow');
    Object.defineProperty(pageShow, 'persisted', { value: true });
    window.dispatchEvent(pageShow);
    expect(stage.size.pixelRatio).toBe(2.5);
  });

  it('does not collapse the buffer when the canvas has no layout box', async () => {
    const box = { width: 480, height: 632 };
    const { stage } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });
    expect(stage.size.pixelRatio).toBe(1);

    box.width = 0;
    box.height = 0;
    setDpr(2);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size).toMatchObject({ width: 480, height: 632, pixelRatio: 1 });
    expect(stage.renderer.pixelRatios).toEqual([1]);
  });

  it('honors an explicit zero measured rectangle even when clientWidth is nonzero', async () => {
    const box = { width: 480, height: 632 };
    const canvas = measuredCanvas(box);
    Object.defineProperty(canvas, 'clientWidth', {
      configurable: true,
      get: () => box.width,
    });
    Object.defineProperty(canvas, 'clientHeight', {
      configurable: true,
      get: () => box.height,
    });
    setDpr(1);
    const stage = await createThreeStage({
      canvas,
      quality: SURFACE_QUALITY,
      onFrame: vi.fn(),
    });
    stages.push(stage);
    expect(stage.size).toMatchObject({ width: 480, height: 632, pixelRatio: 1 });

    // getBoundingClientRect is authoritative: an explicit zero width or
    // height means there is no layout box even if legacy clientWidth or
    // clientHeight still reports the previous CSS size.
    box.width = 0;
    box.height = 0;
    setDpr(2);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size).toMatchObject({ width: 480, height: 632, pixelRatio: 1 });
    expect(stage.renderer.pixelRatios).toEqual([1]);
  });

  it('retries a skipped hidden-canvas measurement on pointerdown without a ratio change', async () => {
    const box = { width: 480, height: 632 };
    const { stage } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });

    box.width = 0;
    box.height = 0;
    setDpr(2);
    window.dispatchEvent(new Event('resize'));
    expect(stage.size.pixelRatio).toBe(1);

    box.width = 480;
    box.height = 632;
    window.dispatchEvent(new Event('pointerdown'));
    expect(stage.size.pixelRatio).toBe(2);
  });

  it('does not reset the frame clock when density changes', async () => {
    const box = { width: 480, height: 632 };
    const { stage, onFrame } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });

    controls.elapsed = 12.5;
    setDpr(2);
    window.dispatchEvent(new Event('resize'));

    expect(stage.size.pixelRatio).toBe(2);
    expect(controls.timerResets).toBe(0);
    expect(onFrame).toHaveBeenCalledTimes(1);
    expect(onFrame.mock.calls[0][0].elapsed).toBe(12.5);
  });

  it('syncs a composer initialized after a density change with the latest stage size', async () => {
    setDpr(1);
    const box = { width: 480, height: 632 };
    const canvas = measuredCanvas(box);
    const surfacePromise = createCreativeSurface({
      canvas,
      requirements: { dimension: '3d', postProcessing: true },
      quality: SURFACE_QUALITY,
      reducedMotion: true,
    });

    await vi.waitFor(() => expect(effectsControl.requests).toHaveLength(1));
    const request = effectsControl.requests[0];
    expect(request.options.size).toMatchObject({ width: 480, height: 632, pixelRatio: 1 });

    setDpr(2);
    window.dispatchEvent(new Event('resize'));

    const setSize = vi.fn();
    request.resolve({ setSize, render: vi.fn(), dispose: vi.fn() });
    const surface = await surfacePromise;
    if (surface?.stage) stages.push(surface.stage);

    expect(surface?.kind).toBe('three');
    expect(setSize).toHaveBeenCalledTimes(1);
    expect(setSize).toHaveBeenCalledWith({ width: 480, height: 632, pixelRatio: 2 });
    surface?.dispose();
  });

  it('stops measuring after dispose', async () => {
    const box = { width: 480, height: 632 };
    const { stage, onFrame } = await createStage({ box, dpr: 1, quality: SURFACE_QUALITY });
    stage.dispose();

    setDpr(2);
    expect(() => window.dispatchEvent(new Event('resize'))).not.toThrow();
    expect(stage.renderer.pixelRatios).toEqual([1]);
    expect(onFrame).not.toHaveBeenCalled();
  });

  it("keeps a viewport caller's tier cap while following the live ratio", async () => {
    const box = { width: 480, height: 632 };
    const { stage } = await createStage({
      box,
      dpr: 3,
      quality: { tier: 'high', maxPixelRatio: 2 },
    });
    expect(stage.size.pixelRatio).toBe(2);

    setDpr(1.5);
    window.dispatchEvent(new Event('resize'));
    expect(stage.size.pixelRatio).toBe(1.5);

    setDpr(3);
    window.dispatchEvent(new Event('resize'));
    expect(stage.size.pixelRatio).toBe(2);
  });
});
