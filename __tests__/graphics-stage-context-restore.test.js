import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The shared stage owns two recovery rules that a visual-only quality change
 * can easily break:
 *
 *   - a restored context must present a frame even when reduced motion never
 *     schedules the adaptive loop;
 *   - a measured surface must refit its drawing-buffer density when the canvas
 *     grows, so the complete composition cannot exceed the surface budget.
 *
 * Three.js is replaced with a minimal renderer so these rules run without a GPU.
 */

const controls = vi.hoisted(() => ({
  contextHandlers: null,
  reducedMotion: false,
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
    }
    lookAt() {}
    updateProjectionMatrix() {}
  }
  class WebGLRenderer {
    constructor() {
      this.shadowMap = { enabled: false, type: 0 };
      this.pixelRatios = [];
    }
    setClearColor() {}
    setPixelRatio(ratio) {
      this.pixelRatio = ratio;
      this.pixelRatios.push(ratio);
    }
    setSize() {}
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

import { createThreeStage } from '../app/lib/graphics/stage.js';

function measuredCanvas(width, height) {
  const canvas = document.createElement('canvas');
  Object.defineProperty(canvas, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      width,
      height,
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      x: 0,
      y: 0,
      toJSON() {},
    }),
  });
  return canvas;
}

beforeEach(() => {
  controls.contextHandlers = null;
  controls.reducedMotion = false;
  vi.stubGlobal('devicePixelRatio', 3);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shared stage restore and surface density', () => {
  it('draws one static frame when a reduced-motion context is restored', async () => {
    controls.reducedMotion = true;
    const onFrame = vi.fn();
    const onContextRestored = vi.fn();
    const stage = await createThreeStage({
      canvas: measuredCanvas(331, 436),
      quality: { tier: 'high', maxPixelRatio: 2 },
      onFrame,
      onContextRestored,
    });
    expect(stage).not.toBeNull();

    stage.start();
    // Reduced motion paints the composed frame once and schedules no loop.
    expect(onFrame).toHaveBeenCalledTimes(1);

    controls.contextHandlers.onRestored();
    expect(onContextRestored).toHaveBeenCalledTimes(1);
    // Without this frame the restored canvas stays blank and the caller can
    // never announce the scene again.
    expect(onFrame).toHaveBeenCalledTimes(2);

    stage.dispose();
  });

  it('refits a measured surface density when the canvas grows', async () => {
    controls.reducedMotion = true;
    let width = 331;
    let height = 436;
    const canvas = document.createElement('canvas');
    Object.defineProperty(canvas, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        width,
        height,
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        x: 0,
        y: 0,
        toJSON() {},
      }),
    });

    const stage = await createThreeStage({
      canvas,
      quality: { tier: 'high', maxPixelRatio: 3, surfaceBudgetPixels: 2_200_000 },
      onFrame: vi.fn(),
    });
    expect(stage).not.toBeNull();
    // 331 x 436 at 3x is 1.30 MP: native density fits the budget.
    expect(stage.size.pixelRatio).toBe(3);

    // The desktop layout is 544 x 716 CSS px. At 3x it would be 3.51 MP, so the
    // density must step down to 2x (1.56 MP) instead of keeping the 3x chosen
    // when the phone layout was measured.
    width = 544;
    height = 716;
    stage.resize();
    expect(stage.size.pixelRatio).toBe(2);

    stage.dispose();
  });

  it('keeps a fixed tier cap for a stage without a measured-surface budget', async () => {
    controls.reducedMotion = true;
    let width = 331;
    let height = 436;
    const canvas = document.createElement('canvas');
    Object.defineProperty(canvas, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        width,
        height,
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        x: 0,
        y: 0,
        toJSON() {},
      }),
    });

    const stage = await createThreeStage({
      canvas,
      quality: { tier: 'high', maxPixelRatio: 2 },
      onFrame: vi.fn(),
    });
    expect(stage).not.toBeNull();

    width = 1600;
    height = 1200;
    stage.resize();
    // The viewport path keeps its existing 2x cap; only a measured surface
    // refits to the 2.2 MP budget.
    expect(stage.size.pixelRatio).toBe(2);

    stage.dispose();
  });
});
