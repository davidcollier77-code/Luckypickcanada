import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The stage loads Three.js dynamically. This fake keeps the real module out of
// the test and exposes the renderer context the stage wraps.
const state = vi.hoisted(() => ({ renderer: null, context: null }));

vi.mock('three', () => {
  class Scene {
    traverse(callback) {
      callback(this);
    }
  }

  class PerspectiveCamera {
    constructor() {
      this.position = { set: vi.fn() };
      this.aspect = 1;
    }

    updateProjectionMatrix() {}
  }

  class WebGLRenderer {
    constructor() {
      return state.renderer;
    }
  }

  class Clock {
    constructor() {
      this.elapsedTime = 0;
    }

    getDelta() {
      return 0;
    }

    start() {
      this.elapsedTime = 0;
    }
  }

  return {
    Scene,
    PerspectiveCamera,
    WebGLRenderer,
    Clock,
    // Explicitly absent, so the stage takes its Clock fallback instead of
    // throwing on an undefined mock export.
    Timer: undefined,
    SRGBColorSpace: 'srgb',
    ACESFilmicToneMapping: 4,
    NoToneMapping: 0,
    PCFSoftShadowMap: 1,
  };
});

vi.mock('../app/lib/graphics-capabilities.js', () => ({
  supportsWebGL: () => true,
  getRenderQuality: () => ({ tier: 'balanced', maxPixelRatio: 1.6 }),
  watchContextLoss: () => () => {},
  onReducedMotionChange: () => () => {},
  prefersReducedMotion: () => false,
}));

vi.mock('../app/lib/adaptive-performance.js', () => ({
  createAdaptiveFrameLoop: () => ({
    request: vi.fn(),
    cancel: vi.fn(),
    dispose: vi.fn(),
    scheduled: false,
  }),
}));

import { createThreeStage } from '../app/lib/graphics/stage.js';

const COMPILE_STATUS = 0x8b81;
const LINK_STATUS = 0x8b82;

function createContext() {
  const context = {
    COMPILE_STATUS,
    LINK_STATUS,
    shaderCompiles: true,
    programLinks: true,
    shaderLogCalls: 0,
    programLogCalls: 0,
    getShaderInfoLog() {
      context.shaderLogCalls += 1;
      return 'shader-log-from-driver';
    },
    getProgramInfoLog() {
      context.programLogCalls += 1;
      return 'program-log-from-driver';
    },
    getShaderParameter(shader, parameter) {
      return parameter === COMPILE_STATUS ? context.shaderCompiles : 0;
    },
    getProgramParameter(program, parameter) {
      return parameter === LINK_STATUS ? context.programLinks : 0;
    },
  };
  return context;
}

function createRenderer(context) {
  return {
    outputColorSpace: null,
    toneMapping: null,
    toneMappingExposure: 1,
    shadowMap: { enabled: false, type: 0 },
    setClearColor: vi.fn(),
    setPixelRatio: vi.fn(),
    setSize: vi.fn(),
    getContext: () => context,
    render: vi.fn(),
    dispose: vi.fn(),
    forceContextLoss: vi.fn(),
  };
}

let canvas;
const createdStages = [];

beforeEach(() => {
  state.context = createContext();
  state.renderer = createRenderer(state.context);
  canvas = document.createElement('canvas');
  canvas.getBoundingClientRect = () => ({ width: 320, height: 320 });
});

afterEach(() => {
  for (const stage of createdStages.splice(0)) {
    try {
      stage.dispose();
    } catch {
      // The fake context may already be gone; teardown never masks a failure.
    }
  }
  // The Three.js module mock is scoped to this test file by Vitest; restore
  // the per-test spies as well so no state carries into the next case.
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('stage shader diagnostics by environment', () => {
  it('does not install the gate in development and still reads successful logs', async () => {
    vi.stubEnv('NODE_ENV', 'development');

    const stage = await createThreeStage({ canvas, quality: { tier: 'balanced' } });
    if (stage) createdStages.push(stage);
    expect(stage).not.toBeNull();

    const gl = stage.renderer.getContext();
    expect(gl.getShaderInfoLog({})).toBe('shader-log-from-driver');
    expect(gl.getProgramInfoLog({})).toBe('program-log-from-driver');
    expect(gl.shaderLogCalls).toBe(1);
    expect(gl.programLogCalls).toBe(1);
  });

  it('installs the gate in production and skips successful log reads', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    const stage = await createThreeStage({ canvas, quality: { tier: 'balanced' } });
    if (stage) createdStages.push(stage);
    expect(stage).not.toBeNull();

    const gl = stage.renderer.getContext();
    expect(gl.getShaderInfoLog({})).toBe('');
    expect(gl.getProgramInfoLog({})).toBe('');
    expect(gl.shaderLogCalls).toBe(0);
    expect(gl.programLogCalls).toBe(0);
  });

  it('still reads the real log in production when compilation fails', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    state.context.shaderCompiles = false;

    const stage = await createThreeStage({ canvas, quality: { tier: 'balanced' } });
    if (stage) createdStages.push(stage);
    const gl = stage.renderer.getContext();

    expect(gl.getShaderInfoLog({})).toBe('shader-log-from-driver');
    expect(gl.shaderLogCalls).toBe(1);
  });
});
