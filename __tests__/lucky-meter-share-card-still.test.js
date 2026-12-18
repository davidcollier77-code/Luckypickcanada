import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  getChoreography,
  REVEAL_COMPLETE_MS,
} from '../app/lib/lucky-meter/choreography';
import { getPaletteForSeasonKey } from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { createLuckyMeterScene } from '../app/lib/lucky-meter/meter-scene';
import { getShareCardFraming } from '../app/lib/lucky-meter/share-card-layout';

const surfaceFactory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../app/lib/graphics/runtime.js', () => ({
  createCreativeSurface: surfaceFactory.create,
}));

function makeStage(tier = 'high') {
  return {
    three: THREE,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(32, 1, 0.1, 60),
    renderer: {
      capabilities: { getMaxAnisotropy: () => 8, isWebGL2: true },
      setPixelRatio() {},
      setSize() {},
      getPixelRatio: () => 1,
      getSize: () => ({ width: 1, height: 1 }),
      render() {},
    },
    quality: { tier, sparkBudget: 560, particleScale: 1, maxPixelRatio: 1 },
    budget: {
      maxLights: tier === 'high' ? 4 : tier === 'constrained' ? 1 : 2,
      maxPixelRatio: 1,
    },
    size: { width: 1200, height: 1500, pixelRatio: 1 },
  };
}

describe('Lucky Meter still mode', () => {
  let callbacks;
  let surface;
  let resizeObserver;
  let frames;
  let nextFrameId;
  let addListener;
  let removeListener;

  beforeEach(() => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    callbacks = null;
    frames = new Map();
    nextFrameId = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      nextFrameId += 1;
      frames.set(nextFrameId, callback);
      return nextFrameId;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
      frames.delete(handle);
    });
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(
      (url, onLoad, onProgress, onError) => {
        onError?.(new Error('artwork unavailable'));
        return {};
      },
    );
    resizeObserver = {
      observe: vi.fn(),
      disconnect: vi.fn(),
    };
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function ResizeObserver() {
        return resizeObserver;
      }),
    );
    addListener = vi.spyOn(window, 'addEventListener');
    removeListener = vi.spyOn(window, 'removeEventListener');
    surfaceFactory.create.mockReset();
    surface = {
      kind: 'three',
      stage: makeStage('high'),
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(() => {
        // The shared runtime calls the scene's onFrame before rendering.
        callbacks?.onFrame?.({ elapsed: 0 });
      }),
      dispose: vi.fn(),
    };
    surfaceFactory.create.mockImplementation(async (options) => {
      callbacks = options;
      return surface;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function buildStill(extra = {}, stillExtra = {}) {
    const framing = getShareCardFraming();
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      quality: { tier: 'high', maxPixelRatio: 1 },
      still: {
        width: 1200,
        height: 1500,
        framing,
        hideResultPanels: true,
        ...stillExtra,
      },
      ...extra,
    });
    expect(scene).not.toBeNull();
    return { scene, framing };
  }

  it('creates an explicit high-quality still surface with the card camera and no live loop', async () => {
    const onReady = vi.fn();
    const { scene, framing } = await buildStill({ onReady });

    expect(surfaceFactory.create).toHaveBeenCalledTimes(1);
    const options = surfaceFactory.create.mock.calls[0][0];
    expect(options.quality).toEqual({ tier: 'high', maxPixelRatio: 1 });
    expect(options.reducedMotion).toBe(false);
    expect(options.requirements).toMatchObject({
      renderer: 'three',
      dimension: '3d',
      postProcessing: false,
      timeline: true,
      reactiveAudio: false,
    });

    const camera = surface.stage.camera;
    expect(camera.aspect).toBeCloseTo(0.8, 6);
    expect(camera.fov).toBe(32);
    expect(camera.position.x).toBeCloseTo(framing.lookX, 6);
    expect(camera.position.y).toBeCloseTo(framing.lookY, 6);
    expect(camera.position.z).toBeCloseTo(framing.distance, 6);

    expect(scene.isStill).toBe(true);
    expect(scene.ready).toBe(false);
    expect(onReady).not.toHaveBeenCalled();
    expect(surface.start).not.toHaveBeenCalled();
    expect(surface.render).not.toHaveBeenCalled();
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();
    expect(globalThis.ResizeObserver).not.toHaveBeenCalled();
    expect(addListener).not.toHaveBeenCalledWith(
      'pointermove',
      expect.any(Function),
      expect.anything(),
    );
    await expect(scene.whenArtworkReady()).resolves.toBeUndefined();
  });

  it('hides the scene result panels and transient dust while keeping the complete instrument', async () => {
    const { scene } = await buildStill();
    const stageScene = surface.stage.scene;

    const plaque = stageScene.getObjectByName('lucky-meter-plaque');
    const colourBar = stageScene.getObjectByName('lucky-meter-colour-bar');
    expect(plaque.visible).toBe(false);
    expect(colourBar.visible).toBe(false);
    // Hidden result panels keep their named scene-graph contract without
    // paying for geometry, materials or engraving textures in still mode.
    expect(plaque.children).toHaveLength(0);
    expect(colourBar.children).toHaveLength(0);
    expect(stageScene.getObjectByName('lucky-meter-dust').visible).toBe(false);

    for (const name of [
      'lucky-meter-banner',
      'lucky-meter-wheel',
      'lucky-meter-pointer',
      'lucky-meter-spout',
      'lucky-meter-vessel',
    ]) {
      const object = stageScene.getObjectByName(name);
      expect(object, `${name} must exist`).toBeDefined();
      expect(object.visible, `${name} must stay visible`).toBe(true);
    }
    expect(stageScene.getObjectByName('wheel-medallion-inlay')).toBeDefined();
    expect(stageScene.getObjectByName('vessel-glass')).toBeDefined();
    expect(stageScene.getObjectByName('vessel-foot')).toBeDefined();
    expect(stageScene.getObjectByName('spout-mouth')).toBeDefined();
    expect(stageScene.getObjectByName('pointer-leaf')).toBeDefined();
  });

  it('applies the settled palette, colour, drain and vessel fill immediately on one explicit frame', async () => {
    const { scene } = await buildStill();
    const palette = getPaletteForSeasonKey('summer');
    const choreography = getChoreography(REVEAL_COMPLETE_MS);

    scene.setState({
      phase: 'revealed',
      wheelAngle: 135,
      palette,
      colour: palette[3].hex,
      colourIndex: 3,
      chamberDrain: 1,
      vesselFill: 1,
      pour: 0,
      beam: 0,
      leafExit: 1,
      numberReveal: 1,
      numberSettled: true,
      choreography: { ...choreography, bowl: 0.25 },
      instant: true,
      reducedMotion: false,
    });

    // setState alone never starts a loop or draws; the caller owns the frame.
    expect(surface.start).not.toHaveBeenCalled();
    expect(surface.render).not.toHaveBeenCalled();

    expect(scene.renderSettledFrame()).toBe(true);
    expect(surface.render).toHaveBeenCalledTimes(1);
    expect(surface.start).not.toHaveBeenCalled();

    const stageScene = surface.stage.scene;
    const wheel = stageScene.getObjectByName('lucky-meter-wheel');
    expect(wheel.rotation.z).toBeCloseTo((-135 * Math.PI) / 180, 6);

    const selected = stageScene.getObjectByName('chamber-liquid-3');
    const other = stageScene.getObjectByName('chamber-liquid-0');
    expect(selected.scale.y).toBeCloseTo(0.001, 3);
    expect(other.scale.y).toBeCloseTo(1, 6);
    expect(selected.material.uniforms.uColor.value.getHex()).toBe(
      new THREE.Color(palette[3].hex).getHex(),
    );

    expect(stageScene.getObjectByName('vessel-liquid').visible).toBe(true);
    expect(stageScene.getObjectByName('vessel-stream').visible).toBe(false);
    expect(stageScene.getObjectByName('number-token').visible).toBe(false);
    expect(stageScene.getObjectByName('number-transfer-beam').visible).toBe(
      false,
    );

    // A second explicit frame is allowed; the live loop is still never started.
    expect(scene.renderSettledFrame()).toBe(true);
    expect(surface.render).toHaveBeenCalledTimes(2);
    expect(surface.start).not.toHaveBeenCalled();
  });

  it('uses the transferred production banner bitmap in still mode without flipping it twice', async () => {
    const bannerBitmap = { width: 1024, height: 200 };
    const { scene } = await buildStill({}, { bannerText: bannerBitmap });
    const stageScene = surface.stage.scene;
    const maps = [];
    stageScene.traverse((object) => {
      const materials = Array.isArray(object.material)
        ? object.material
        : object.material
          ? [object.material]
          : [];
      for (const material of materials) {
        if (material?.map) maps.push(material.map);
      }
    });
    const bannerMap = maps.find((map) => map.image === bannerBitmap);
    expect(bannerMap).toBeDefined();
    expect(bannerMap.flipY).toBe(false);
    expect(bannerMap.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(scene.renderSettledFrame()).toBe(true);
  });

  it('uses the prepared flip-y artwork bitmap for the single still reflection environment', async () => {
    const artworkBitmap = { width: 1024, height: 1024 };
    const envTexture = new THREE.Texture();
    let environmentScene = null;
    const fromScene = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'fromScene')
      .mockImplementation((scene) => {
        environmentScene = scene;
        return { texture: envTexture, dispose: vi.fn() };
      });
    const generatorDispose = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'dispose')
      .mockImplementation(() => {});
    try {
      const { scene } = await buildStill({
        artwork: Promise.resolve({
          bitmap: artworkBitmap,
          orientation: 'flip-y',
        }),
      });
      await scene.whenArtworkReady();

      expect(fromScene).toHaveBeenCalledTimes(1);
      expect(surface.stage.scene.environment).toBe(envTexture);
      const maps = [];
      environmentScene.traverse((object) => {
        const materials = Array.isArray(object.material)
          ? object.material
          : object.material
            ? [object.material]
            : [];
        for (const material of materials) {
          if (material?.map) maps.push(material.map);
        }
      });
      const artworkMap = maps.find((map) => map.image === artworkBitmap);
      expect(artworkMap).toBeDefined();
      expect(artworkMap.flipY).toBe(false);
      expect(scene.renderSettledFrame()).toBe(true);
      expect(fromScene).toHaveBeenCalledTimes(1);
      scene.dispose();
    } finally {
      fromScene.mockRestore();
      generatorDispose.mockRestore();
    }
  });

  it('builds the procedural reflection room before a settled frame while artwork is still pending', async () => {
    let resolveArtwork;
    const pendingArtwork = new Promise((resolve) => {
      resolveArtwork = resolve;
    });
    const envTexture = new THREE.Texture();
    const fromScene = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'fromScene')
      .mockImplementation(() => ({ texture: envTexture, dispose: vi.fn() }));
    const generatorDispose = vi
      .spyOn(THREE.PMREMGenerator.prototype, 'dispose')
      .mockImplementation(() => {});
    try {
      const { scene } = await buildStill({ artwork: pendingArtwork });
      expect(surface.stage.scene.environment).toBeNull();
      expect(fromScene).not.toHaveBeenCalled();

      expect(scene.renderSettledFrame()).toBe(true);
      expect(fromScene).toHaveBeenCalledTimes(1);
      expect(surface.stage.scene.environment).toBe(envTexture);

      resolveArtwork(null);
      await scene.whenArtworkReady();
      expect(fromScene).toHaveBeenCalledTimes(1);
      expect(surface.stage.scene.environment).toBe(envTexture);
      scene.dispose();
    } finally {
      fromScene.mockRestore();
      generatorDispose.mockRestore();
    }
  });

  it('forwards the frame error and reports a failed still frame when the shared stage fails during render', async () => {
    const onError = vi.fn();
    const { scene } = await buildStill({ onError });
    const failure = new Error('frame failed');
    surface.render.mockImplementationOnce(() => {
      callbacks.onError?.(failure);
    });
    expect(scene.renderSettledFrame()).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it('disposes the surface and owned resources, and refuses frames after disposal', async () => {
    const { scene } = await buildStill();
    expect(scene.renderSettledFrame()).toBe(true);
    scene.dispose();
    expect(surface.dispose).toHaveBeenCalledTimes(1);
    expect(scene.renderSettledFrame()).toBe(false);
    expect(surface.render).toHaveBeenCalledTimes(1);
    expect(removeListener).toHaveBeenCalledWith(
      'pointermove',
      expect.any(Function),
    );
    expect(resizeObserver.disconnect).not.toHaveBeenCalled();
  });

  it('reports unavailable when the shared surface cannot be created', async () => {
    const onUnavailable = vi.fn();
    surfaceFactory.create.mockResolvedValueOnce(null);
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      still: { width: 1200, height: 1500, framing: getShareCardFraming() },
      onUnavailable,
    });
    expect(scene).toBeNull();
    expect(onUnavailable).toHaveBeenCalledTimes(1);

    const dispose = vi.fn();
    surfaceFactory.create.mockResolvedValueOnce({ kind: 'css', dispose });
    const second = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      still: { width: 1200, height: 1500, framing: getShareCardFraming() },
      onUnavailable,
    });
    expect(second).toBeNull();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(onUnavailable).toHaveBeenCalledTimes(2);
  });

  it('forwards still-mode context loss through the shared surface', async () => {
    const onContextLost = vi.fn();
    await buildStill({ onContextLost });
    expect(surfaceFactory.create.mock.calls[0][0].onContextLost).toEqual(
      expect.any(Function),
    );
    surfaceFactory.create.mock.calls[0][0].onContextLost();
    expect(onContextLost).toHaveBeenCalledTimes(1);
  });

  it('returns null and reports unavailable when WebGL is missing', async () => {
    vi.stubGlobal('WebGLRenderingContext', undefined);
    const onUnavailable = vi.fn();
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      still: { width: 1200, height: 1500, framing: getShareCardFraming() },
      onUnavailable,
    });
    expect(scene).toBeNull();
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    expect(surfaceFactory.create).not.toHaveBeenCalled();
  });

  it('leaves the live path unchanged when still is omitted', async () => {
    const onReady = vi.fn();
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      quality: { tier: 'high', maxPixelRatio: 1 },
      onReady,
    });
    expect(scene).not.toBeNull();
    expect(scene.isStill).toBe(false);
    expect(scene.renderSettledFrame()).toBe(false);
    const liveOptions = surfaceFactory.create.mock.calls.at(-1)[0];
    expect(liveOptions.requirements.reactiveAudio).toBe(true);
    expect(surface.start).toHaveBeenCalledTimes(1);
    expect(globalThis.ResizeObserver).toHaveBeenCalledTimes(1);
    expect(resizeObserver.observe).toHaveBeenCalledTimes(1);
    expect(addListener).toHaveBeenCalledWith(
      'pointermove',
      expect.any(Function),
      { passive: true },
    );

    const stageScene = surface.stage.scene;
    expect(stageScene.getObjectByName('lucky-meter-plaque').visible).toBe(true);
    expect(stageScene.getObjectByName('lucky-meter-colour-bar').visible).toBe(
      true,
    );
    expect(stageScene.getObjectByName('lucky-meter-dust').visible).toBe(true);

    // The live path still waits for two animation frames after a produced frame.
    callbacks.onFrame({ elapsed: 0.016 });
    expect(window.requestAnimationFrame).toHaveBeenCalled();
    for (const callback of [...frames.values()]) callback(16);
    for (const callback of [...frames.values()]) callback(32);
    expect(onReady).toHaveBeenCalledTimes(1);

    scene.dispose();
    expect(resizeObserver.disconnect).toHaveBeenCalledTimes(1);
    expect(removeListener).toHaveBeenCalledWith(
      'pointermove',
      expect.any(Function),
    );
  });
});
