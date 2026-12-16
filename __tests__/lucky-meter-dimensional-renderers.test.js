import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  MEDALLION_PROFILE,
  buildMapleLeafGeometry,
  buildMedallionGeometry,
  mapleLeafOutline,
  polygonArea,
  triangulatePolygon,
} from '../app/lib/gpu-geometry';
import {
  EFFECT_CAMERA,
  composeTrs,
  depthDistance,
  depthScale,
  normalMatrixFromMat4,
  orthographicMat4,
} from '../app/lib/gpu-math';
import {
  MAX_SCENE_LIGHTS,
  clearSceneLights,
  getSceneLights,
  publishSceneLights,
  sampleSceneLightLift,
} from '../app/lib/gpu-scene-light';
import { resolveRenderQuality } from '../app/lib/graphics-capabilities';
import {
  VESSEL_COLOUR_TUNING,
  blendVesselColour,
  blendVesselIntensity,
  createLuckyMeterScene,
  revolvedRingGeometry,
} from '../app/lib/lucky-meter/meter-scene';
import {
  CHAMBER_DEGREES,
  METER_LAYOUT,
  numberTransferPath,
  sampleNumberPath,
} from '../app/lib/lucky-meter/meter-layout';
import {
  getPaletteForDate,
  getPaletteForSeasonKey,
} from '../app/lib/lucky-meter/sparks-and-seasonal-colours';

/**
 * The reveal gate runs inside the real meter scene. The shared surface is the
 * only stubbed boundary: it gives the test control over when a frame arrives,
 * while the scene and its readiness ordering run as they do in production.
 */
const surfaceFactory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../app/lib/graphics/runtime.js', () => ({
  createCreativeSurface: surfaceFactory.create,
}));

/**
 * Focused guards for the dimensional renderers added in this pass.
 *
 * These check the geometry and lighting maths rather than the pixels: the
 * silhouette is a real maple leaf, the meshes are well-formed for WebGL, the
 * shared camera behaves monotonically, and the scene-light bus is bounded. The
 * behaviour of the meter itself is covered by the existing lifecycle suites.
 */

function unitLengths(normals) {
  const lengths = [];
  for (let index = 0; index < normals.length; index += 3) {
    lengths.push(
      Math.hypot(normals[index], normals[index + 1], normals[index + 2]),
    );
  }
  return lengths;
}

function assertWellFormedMesh(mesh) {
  expect(mesh.positions.length % 3).toBe(0);
  expect(mesh.normals.length).toBe(mesh.positions.length);
  expect(mesh.albedos.length).toBe(mesh.positions.length);
  expect(mesh.indices.length % 3).toBe(0);
  expect(mesh.indices.length).toBeGreaterThan(0);

  const vertexCount = mesh.positions.length / 3;
  for (const index of mesh.indices) {
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(vertexCount);
  }
  for (const length of unitLengths(mesh.normals)) {
    expect(length).toBeGreaterThan(0.9);
    expect(length).toBeLessThan(1.1);
  }
}

describe('golden maple leaf silhouette', () => {
  it('is a symmetric Canadian maple leaf with defined lobes and a stem', () => {
    const outline = mapleLeafOutline();
    // Twelve authored points on the right half, mirrored below the apex.
    expect(outline.length).toBe(22);

    // Symmetric about x = 0: every point has a mirrored partner.
    for (const [x, y] of outline) {
      const hasMirror = outline.some(
        ([otherX, otherY]) =>
          Math.abs(otherX + x) < 1e-9 && Math.abs(otherY - y) < 1e-9,
      );
      expect(hasMirror).toBe(true);
    }

    const ys = outline.map(([, y]) => y);
    const xs = outline.map(([x]) => x);
    // Apex above, stem below, widest lobes around +/-0.70.
    expect(Math.max(...ys)).toBeCloseTo(0.905, 3);
    expect(Math.min(...ys)).toBeCloseTo(-0.782, 3);
    expect(Math.max(...xs)).toBeCloseTo(0.695, 3);
    expect(Math.min(...xs)).toBeCloseTo(-0.695, 3);

    // Counter-clockwise winding, so the shared shader's two-sided lighting sees
    // a consistent front face.
    expect(polygonArea(outline)).toBeGreaterThan(0);
  });

  it('triangulates the silhouette without losing area', () => {
    const outline = mapleLeafOutline();
    const triangles = triangulatePolygon(outline);
    expect(triangles.length % 3).toBe(0);
    expect(triangles.length).toBe((outline.length - 2) * 3);

    let triangulated = 0;
    for (let index = 0; index < triangles.length; index += 3) {
      const a = outline[triangles[index]];
      const b = outline[triangles[index + 1]];
      const c = outline[triangles[index + 2]];
      triangulated +=
        Math.abs(
          (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]),
        ) / 2;
    }
    expect(triangulated).toBeCloseTo(polygonArea(outline), 6);
  });

  it('builds an extruded, bevelled ornament rather than a flat card', () => {
    const mesh = buildMapleLeafGeometry({
      thickness: 0.155,
      bevel: 0.07,
      dome: 0.042,
    });
    assertWellFormedMesh(mesh);

    const zs = [];
    for (let index = 2; index < mesh.positions.length; index += 3)
      zs.push(mesh.positions[index]);
    // Real thickness: the ornament has a front face, an edge and a back face.
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.05);
    expect(Math.max(...zs)).toBeGreaterThan(0);
    expect(Math.min(...zs)).toBeLessThan(0);
  });

  it('keeps the default pointer and falling-leaf cap fanned', () => {
    const mesh = buildMapleLeafGeometry({
      thickness: 0.155,
      bevel: 0.07,
      dome: 0.042,
    });
    const centres = [];
    for (let index = 0; index < mesh.positions.length; index += 3) {
      if (
        Math.abs(mesh.positions[index]) < 1e-9 &&
        Math.abs(mesh.positions[index + 1]) < 1e-9
      ) {
        centres.push(mesh.positions[index + 2]);
      }
    }

    // One centre vertex per face. Ear clipping has none, and the default
    // pointer/falling-leaf ornament must keep its original fanned relief; the
    // flag medallion opts into `clipCap` separately.
    expect(centres).toHaveLength(2);
    expect(Math.max(...centres)).toBeGreaterThan(0.04);
    expect(Math.min(...centres)).toBeLessThan(-0.04);
  });
});

describe('medallion construction', () => {
  it('describes a layered profile from the coin wall to the enamel well', () => {
    expect(MEDALLION_PROFILE.length).toBeGreaterThanOrEqual(10);
    const radii = MEDALLION_PROFILE.map((ring) => ring.r);
    expect(radii[0]).toBeCloseTo(1, 5);
    // The profile runs monotonically inwards, so the lathe never folds over.
    for (let index = 1; index < radii.length; index += 1) {
      expect(radii[index]).toBeLessThanOrEqual(radii[index - 1] + 1e-9);
    }
    // Both metal and enamel albedos exist: the centre is not one flat colour.
    const distinct = new Set(
      MEDALLION_PROFILE.map((ring) => ring.albedo.join(',')),
    );
    expect(distinct.size).toBeGreaterThan(1);
    // At least one milled ring, which is what catches the sweep highlight.
    expect(MEDALLION_PROFILE.some((ring) => ring.modulate)).toBe(true);
  });

  it('builds a well-formed lit mesh at every quality level', () => {
    for (const segments of [128, 160, 192]) {
      const mesh = buildMedallionGeometry({ segments });
      assertWellFormedMesh(mesh);
      // The coin has visible relief, not a flat disc.
      const zs = [];
      for (let index = 2; index < mesh.positions.length; index += 3)
        zs.push(mesh.positions[index]);
      expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.05);
    }
  });
});

describe('revolved gold rings', () => {
  // The well ring's cross-section as the scene authors it: an open polyline.
  // Left open, it revolved into a band with a slit through it, which showed as
  // a hairline crack inside the medallion; the lathe's duplicated seam column
  // then added a second break for the same reason.
  const OPEN_PROFILE = [
    [0.396, 0.128],
    [0.424, 0.142],
    [0.452, 0.126],
    [0.448, 0.098],
    [0.41, 0.1],
  ];
  const SEGMENTS = 24;
  // The helper closes the loop, so the lathe revolves one more point than the
  // profile it was given.
  const columnLength = OPEN_PROFILE.length + 1;

  it('closes the cross-section so the band has no slit', () => {
    const geometry = revolvedRingGeometry(THREE, OPEN_PROFILE, SEGMENTS);
    const positions = geometry.attributes.position;
    expect(positions.count).toBe((SEGMENTS + 1) * columnLength);

    for (let segment = 0; segment <= SEGMENTS; segment += 1) {
      const first = segment * columnLength;
      const closing = first + columnLength - 1;
      // The last profile point is the first one again: a solid revolution.
      expect(positions.getX(closing)).toBeCloseTo(positions.getX(first), 6);
      expect(positions.getY(closing)).toBeCloseTo(positions.getY(first), 6);
      expect(positions.getZ(closing)).toBeCloseTo(positions.getZ(first), 6);
    }
  });

  it('welds the revolution seam so the ring has one unbroken normal', () => {
    const geometry = revolvedRingGeometry(THREE, OPEN_PROFILE, SEGMENTS);
    const normals = geometry.attributes.normal;
    const seam = SEGMENTS * columnLength;

    for (let index = 0; index < columnLength; index += 1) {
      expect(normals.getX(index)).toBeCloseTo(normals.getX(seam + index), 6);
      expect(normals.getY(index)).toBeCloseTo(normals.getY(seam + index), 6);
      expect(normals.getZ(index)).toBeCloseTo(normals.getZ(seam + index), 6);
      const length = Math.hypot(
        normals.getX(index),
        normals.getY(index),
        normals.getZ(index),
      );
      expect(length).toBeCloseTo(1, 5);
    }
  });

  it('leaves an already closed profile alone instead of folding a face', () => {
    const closedProfile = [...OPEN_PROFILE, OPEN_PROFILE[0]];
    const geometry = revolvedRingGeometry(THREE, closedProfile, SEGMENTS);
    expect(geometry.attributes.position.count).toBe(
      (SEGMENTS + 1) * closedProfile.length,
    );
  });
});

describe('shared effect camera', () => {
  it('turns a depth multiplier into a monotonic screen scale', () => {
    expect(depthScale(0.3)).toBeLessThan(depthScale(1));
    expect(depthScale(1)).toBeLessThan(depthScale(1.7));
    expect(depthDistance(1)).toBe(EFFECT_CAMERA.baseDepth);
    expect(depthScale(1)).toBeCloseTo(
      EFFECT_CAMERA.focal / EFFECT_CAMERA.baseDepth,
      6,
    );
    // Depth is clamped so an out-of-range author cannot divide by zero.
    expect(Number.isFinite(depthScale(0))).toBe(true);
    expect(Number.isFinite(depthScale(99))).toBe(true);
    expect(depthScale(99)).toBe(depthScale(EFFECT_CAMERA.maxDepth));
  });

  it('composes translation, rotation and scale without aliasing the output', () => {
    const matrix = composeTrs({
      x: 3,
      y: -2,
      z: -1200,
      rotationX: 0.25,
      rotationY: 0.4,
      scale: 2,
    });
    expect(matrix[12]).toBeCloseTo(3, 6);
    expect(matrix[13]).toBeCloseTo(-2, 6);
    expect(matrix[14]).toBeCloseTo(-1200, 6);
    // Every basis column keeps the full scale length: the composition is rigid.
    for (let column = 0; column < 3; column += 1) {
      expect(
        Math.hypot(
          matrix[column * 4],
          matrix[column * 4 + 1],
          matrix[column * 4 + 2],
        ),
      ).toBeCloseTo(2, 5);
    }
  });

  it('projects the frame centre to the origin under the ornament camera', () => {
    const projection = orthographicMat4(-400, 400, -300, 300, -1000, 1000);
    expect(projection[0]).toBeCloseTo(2 / 800, 6);
    expect(projection[5]).toBeCloseTo(2 / 600, 6);
    expect(projection[12]).toBeCloseTo(0, 6);
    expect(projection[13]).toBeCloseTo(0, 6);
  });

  it('builds an orthonormal normal matrix for a rotated, scaled mesh', () => {
    const matrix = composeTrs({ rotationX: 0.3, rotationY: 0.8, scale: 1.5 });
    const normalMatrix = normalMatrixFromMat4(matrix);
    expect(normalMatrix.length).toBe(9);
    // Uniform scale must not change the normals' length.
    for (let column = 0; column < 3; column += 1) {
      const length = Math.hypot(
        normalMatrix[column * 3],
        normalMatrix[column * 3 + 1],
        normalMatrix[column * 3 + 2],
      );
      expect(length).toBeCloseTo(1, 5);
    }

    // A face normal must be transformed by the rotation and not by the scale.
    const reference = composeTrs({ rotationX: 0.3, rotationY: 0.8, scale: 1 });
    const normal = [0, 0, 1];
    const transformed = [
      normalMatrix[0] * normal[0] +
        normalMatrix[3] * normal[1] +
        normalMatrix[6] * normal[2],
      normalMatrix[1] * normal[0] +
        normalMatrix[4] * normal[1] +
        normalMatrix[7] * normal[2],
      normalMatrix[2] * normal[0] +
        normalMatrix[5] * normal[1] +
        normalMatrix[8] * normal[2],
    ];
    const expected = [reference[8], reference[9], reference[10]];
    for (let axis = 0; axis < 3; axis += 1) {
      expect(transformed[axis]).toBeCloseTo(expected[axis], 5);
    }
  });
});

describe('shared scene-light bus', () => {
  it('keeps a bounded set of lights and clears cleanly', () => {
    clearSceneLights();
    expect(getSceneLights().count).toBe(0);
    expect(MAX_SCENE_LIGHTS).toBe(4);

    // The stage sorts by strength before publishing; the bus itself keeps the
    // first four so the shader's fixed light array is never exceeded.
    publishSceneLights([
      { x: 10, y: 20, radius: 200, intensity: 0.9, color: [1, 0, 0] },
      { x: 30, y: 40, radius: 200, intensity: 0.7, color: [0, 1, 0] },
      { x: 50, y: 60, radius: 200, intensity: 0.4, color: [0, 0, 1] },
      { x: 70, y: 80, radius: 200, intensity: 0.2, color: [1, 1, 0] },
      { x: 90, y: 100, radius: 200, intensity: 0.1, color: [1, 0, 1] },
      { x: 110, y: 120, radius: 200, intensity: 0.05, color: [0, 1, 1] },
    ]);

    const lights = getSceneLights();
    expect(lights.count).toBe(MAX_SCENE_LIGHTS);
    expect(Array.from(lights.intensity)).toEqual([
      expect.closeTo(0.9, 5),
      expect.closeTo(0.7, 5),
      expect.closeTo(0.4, 5),
      expect.closeTo(0.2, 5),
    ]);
    expect(lights.x[0]).toBe(10);
    expect(lights.red[0]).toBe(1);
    expect(lights.green[0]).toBe(0);
    expect(lights.version).toBeGreaterThan(0);

    clearSceneLights();
    expect(getSceneLights().count).toBe(0);
  });

  it('reports a lift that falls off with distance', () => {
    clearSceneLights();
    publishSceneLights([
      { x: 100, y: 100, radius: 300, intensity: 1, color: [1, 1, 1] },
    ]);
    const near = sampleSceneLightLift(100, 100);
    const mid = sampleSceneLightLift(100, 260);
    const far = sampleSceneLightLift(100, 900);
    expect(near).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThanOrEqual(far);
    expect(near).toBeLessThanOrEqual(1);
    clearSceneLights();
  });
});

describe('ornament and mesh quality budgets', () => {
  it('scales detail with the resolved capability tier', () => {
    const high = resolveRenderQuality({
      deviceMemory: 8,
      hardwareConcurrency: 8,
      viewportWidth: 1280,
      viewportHeight: 800,
      pixelRatio: 1,
    });
    const constrained = resolveRenderQuality({ saveData: true });

    expect(high.tier).toBe('high');
    expect(high.meshSegments).toBeGreaterThan(constrained.meshSegments);
    expect(high.ornament.far).toBeGreaterThan(constrained.ornament.far);
    expect(high.ornament.near).toBeGreaterThan(0);
    // A constrained device never pays for the foreground leaf layer.
    expect(constrained.ornament.near).toBe(0);
    expect(constrained.foreground).toBe(false);
    expect(constrained.haze).toBe(false);
  });
});

function makeStage() {
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 8, isWebGL2: true },
    setPixelRatio() {},
    setSize() {},
    getPixelRatio: () => 1,
    getSize: () => ({ width: 1, height: 1 }),
  };
  return {
    three: THREE,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(32, 1, 0.1, 60),
    renderer,
    quality: {
      tier: 'balanced',
      sparkBudget: 560,
      particleScale: 1,
      maxPixelRatio: 1.6,
    },
    budget: { maxLights: 2, maxPixelRatio: 1.6 },
    size: { width: 1, height: 1, pixelRatio: 1 },
  };
}

describe('Lucky Meter produced-frame reveal gate', () => {
  let callbacks;
  let surface;
  let onReady;
  let onUnavailable;
  let onContextLost;
  let onContextRestored;
  let frames;
  let nextFrameId;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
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
    onReady = vi.fn();
    onUnavailable = vi.fn();
    onContextLost = vi.fn();
    onContextRestored = vi.fn();
    surface = {
      kind: 'three',
      stage: makeStage(),
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
    };
    surfaceFactory.create.mockReset();
    surfaceFactory.create.mockImplementation(async (options) => {
      callbacks = options;
      return surface;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function flushFrames(time = 16) {
    const pending = [...frames.values()];
    frames.clear();
    for (const callback of pending) callback(time);
  }

  async function createScene(options = {}) {
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      onReady,
      onUnavailable,
      onContextLost,
      onContextRestored,
      ...options,
    });
    expect(scene).not.toBeNull();
    expect(callbacks).not.toBeNull();
    return scene;
  }

  it('keeps the face light inside the resolved light budget', async () => {
    await createScene();
    const lights = surface.stage.scene.children.filter(
      (child) => child.isLight,
    );
    // The balanced rig gets one slot and the face key gets the reserved one.
    expect(lights).toHaveLength(2);
    expect(lights.some((light) => light.isPointLight)).toBe(true);
  });

  it('does not request the reflection artwork when reduced motion is requested', async () => {
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'load');
    await createScene({ reducedMotion: true });
    expect(load).not.toHaveBeenCalled();
  });

  it('shrinks the liquid surface with the draining cell', async () => {
    const scene = await createScene();
    scene.setState({ colourIndex: 0, phase: 'pouring', drain: 1 });
    callbacks.onFrame({ elapsed: 0.016 });

    const liquid = surface.stage.scene.getObjectByName('chamber-liquid-0');
    expect(liquid.scale.y).toBeCloseTo(0.8, 6);
    // The level follows the mesh scale: the cut edge stays inside the cell.
    expect(liquid.material.uniforms.uLevel.value).toBeCloseTo(0.078 * 0.8, 6);
  });

  it('seeds the twelve chambers from the local date\u2019s seasonal palette', async () => {
    await createScene();
    const palette = getPaletteForDate();
    expect(palette).toHaveLength(12);

    for (let index = 0; index < palette.length; index += 1) {
      const expected = new THREE.Color(palette[index].hex).getHex();
      const liquid = surface.stage.scene.getObjectByName(
        `chamber-liquid-${index}`,
      );
      const glass = surface.stage.scene.getObjectByName(
        `chamber-glass-${index}`,
      );
      expect(liquid).toBeDefined();
      expect(glass).toBeDefined();
      // Both the opaque fill and its glass face start seasonal, before any
      // parent palette arrives through setState.
      expect(liquid.material.uniforms.uColor.value.getHex()).toBe(expected);
      expect(glass.material.uniforms.uColor.value.getHex()).toBe(expected);
    }
  });

  it('does not announce before a frame and announces only after two animation frames', async () => {
    const scene = await createScene();

    // The old fixed 90 ms timer must no longer hand over an unpainted canvas.
    vi.advanceTimersByTime(90);
    expect(onReady).not.toHaveBeenCalled();

    callbacks.onFrame({ elapsed: 0.016 });
    flushFrames();
    expect(onReady).not.toHaveBeenCalled();

    flushFrames();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(scene.ready).toBe(true);
  });

  it('never replaces a still-initializing scene because elapsed time passed', async () => {
    const scene = await createScene();

    // A long WebGL programme compile or a slow first render is progress, not a
    // failure. The old fixed watchdog stopped the surface here and made the CSS
    // fallback permanent; no elapsed time may do that now.
    vi.advanceTimersByTime(60_000);
    expect(surface.stop).not.toHaveBeenCalled();
    expect(onUnavailable).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    expect(scene.ready).toBe(false);

    // The frame that arrives later is still the one that reveals the scene.
    callbacks.onFrame({ elapsed: 0.1 });
    flushFrames();
    flushFrames();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(scene.ready).toBe(true);
  });

  it('re-announces only after the restored context produces a frame', async () => {
    const scene = await createScene();
    callbacks.onFrame({ elapsed: 0.016 });
    flushFrames();
    flushFrames();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(scene.ready).toBe(true);

    // A lost context is a genuine failure: the complete CSS meter returns.
    callbacks.onContextLost();
    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(scene.ready).toBe(false);

    // Restoring the context alone must not retire that fallback: a restored
    // surface has not drawn anything yet.
    callbacks.onContextRestored();
    expect(onContextRestored).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledTimes(1);

    // Only the first presented frame after the restore hands back.
    callbacks.onFrame({ elapsed: 0.02 });
    flushFrames();
    flushFrames();
    expect(onReady).toHaveBeenCalledTimes(2);
    expect(scene.ready).toBe(true);
  });

  it('does not restart a surface that was explicitly stopped before restore', async () => {
    const scene = await createScene();
    scene.stop();
    surface.start.mockClear();

    callbacks.onContextRestored();

    expect(surface.start).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
  });

  it('cancels a pending announcement when the context is lost first', async () => {
    await createScene();

    callbacks.onFrame({ elapsed: 0.016 });
    flushFrames();
    callbacks.onContextLost();
    flushFrames();
    flushFrames();

    expect(onContextLost).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    expect(onUnavailable).not.toHaveBeenCalled();
  });

  it('cancels a pending announcement when the scene is disposed', async () => {
    const scene = await createScene();

    callbacks.onFrame({ elapsed: 0.016 });
    flushFrames();
    scene.dispose();
    flushFrames();
    flushFrames();

    expect(onReady).not.toHaveBeenCalled();
    expect(surface.stop).not.toHaveBeenCalled();
  });

  it('leaves the cup the wheel lands on, not the angle the spin passed through', async () => {
    const scene = await createScene();
    const palette = getPaletteForSeasonKey('autumn');
    const index = 5;
    const spinAngle = 300;
    const landed = (((225 - index * 30) % 360) + 360) % 360;

    // The colour index is published while the wheel is still turning.
    scene.setState({
      palette,
      colourIndex: index,
      wheelAngle: spinAngle,
      phase: 'spin',
      numberReveal: 0,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.016 });

    // The wheel lands, then the number detaches from its cup.
    scene.setState({
      wheelAngle: landed,
      phase: 'landed',
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.016 });
    scene.setState({ numberReveal: 0.2, reducedMotion: true });
    callbacks.onFrame({ elapsed: 0.016 });

    const token = surface.stage.scene.getObjectByName('number-token');
    expect(token).toBeDefined();
    expect(token.visible).toBe(true);

    const expected = sampleNumberPath(
      numberTransferPath({ index, wheelAngle: landed }),
      0.2,
    );
    expect(token.position.x).toBeCloseTo(expected.x, 4);
    expect(token.position.y).toBeCloseTo(expected.y, 4);

    // The two paths are far apart, so this is not a vacuous comparison.
    const fromSpinAngle = sampleNumberPath(
      numberTransferPath({ index, wheelAngle: spinAngle }),
      0.2,
    );
    expect(
      Math.hypot(expected.x - fromSpinAngle.x, expected.y - fromSpinAngle.y),
    ).toBeGreaterThan(0.05);
  });

  it('lets the rim envelope own the selected cup once the wheel has landed', async () => {
    const scene = await createScene();
    const palette = getPaletteForSeasonKey('autumn');
    const index = 2;
    const landed = (((225 - index * 30) % 360) + 360) % 360;

    scene.setState({
      palette,
      colourIndex: index,
      wheelAngle: landed,
      phase: 'landed',
      choreography: { focus: 1, rim: 1 },
    });
    callbacks.onFrame({ elapsed: 0.016 });

    const rim = surface.stage.scene.getObjectByName(`chamber-rim-${index}`);
    expect(rim).toBeDefined();
    // 0.5 + rim × 0.5 from the choreography, not the idle sine pulse.
    expect(rim.material.opacity).toBeCloseTo(1, 5);

    // The untouched meter keeps its slow breathing around the brighter selected
    // rim, so the landed cup still reads above the eleven quiet chambers.
    scene.setState({ phase: 'idle', choreography: { focus: 0, rim: 0 } });
    callbacks.onFrame({ elapsed: 1.5 });
    expect(rim.material.opacity).toBeGreaterThan(0.51);
    expect(rim.material.opacity).toBeLessThan(0.65);
    const otherRim = surface.stage.scene.getObjectByName('chamber-rim-0');
    expect(rim.material.opacity).toBeGreaterThan(
      otherRim.material.opacity + 0.35,
    );
  });

  it('lands the new colour with the rest of the scene under reduced motion', async () => {
    const scene = await createScene();
    const target = getPaletteForSeasonKey('autumn')[9];

    // Reduced motion draws one frame, so the colour must jump to its target
    // instead of easing 16% of the way there on that single pass. The bowl is
    // full here, which is the state where its tint must equal the reading.
    scene.setState({ colour: target.hex, vesselFill: 1, reducedMotion: true });
    callbacks.onFrame({ elapsed: 0.016 });

    const liquidLight =
      surface.stage.scene.getObjectByName('bowl-liquid-light');
    expect(liquidLight).toBeDefined();
    expect(liquidLight.color.getHex()).toBe(
      new THREE.Color(target.hex).getHex(),
    );
  });

  it('carries every winter hue through the pour and crystal at both extreme tiers', async () => {
    const winter = getPaletteForSeasonKey('winter');
    const hueDistance = (a, b) => {
      const distance = Math.abs(a - b) % 1;
      return Math.min(distance, 1 - distance);
    };

    for (const tier of ['high', 'constrained']) {
      // Rebuild the stage at the requested tier. The scene reads the stage's
      // quality for crystal detail and light budget, exactly as production does.
      surface.stage = makeStage();
      surface.stage.quality = { ...surface.stage.quality, tier };
      surface.stage.budget = {
        ...surface.stage.budget,
        maxLights: tier === 'high' ? 4 : 1,
      };
      const scene = await createScene();

      for (let index = 0; index < winter.length; index += 1) {
        const target = winter[index];
        scene.setState({
          palette: winter,
          colour: target.hex,
          colourIndex: index,
          phase: 'pouring',
          pour: 0.8,
          vesselFill: 0.5,
          drain: 0.5,
          choreography: { pourGlow: 1, bowl: 1 },
          reducedMotion: true,
        });
        callbacks.onFrame({ elapsed: 0.016 });

        const expected = new THREE.Color(target.hex).getHSL({
          h: 0,
          s: 0,
          l: 0,
        });
        const sceneObjects = surface.stage.scene;
        const liquidActual = [
          [
            'liquid body',
            sceneObjects.getObjectByName('vessel-liquid').material.uniforms
              .uColor.value,
          ],
          [
            'liquid surface',
            sceneObjects.getObjectByName('vessel-liquid-surface').material
              .color,
          ],
          [
            'liquid meniscus',
            sceneObjects.getObjectByName('vessel-liquid-meniscus').material
              .color,
          ],
          [
            'liquid sheen',
            sceneObjects.getObjectByName('vessel-liquid-sheen').material.color,
          ],
          [
            'stream',
            sceneObjects.getObjectByName('vessel-stream').material.color,
          ],
          [
            'stream glow',
            sceneObjects.getObjectByName('vessel-stream-glow').material.color,
          ],
          [
            'droplet',
            sceneObjects.getObjectByName('vessel-droplet').material.color,
          ],
          [
            'splash',
            sceneObjects.getObjectByName('vessel-splash').material.color,
          ],
          [
            'spout channel',
            sceneObjects.getObjectByName('spout-channel').material.color,
          ],
        ];

        for (const [label, colour] of liquidActual) {
          const actualHsl = colour.getHSL({ h: 0, s: 0, l: 0 });
          expect(
            hueDistance(actualHsl.h, expected.h),
            `${tier} ${target.name} ${label}`,
          ).toBeLessThan(0.021);
        }

        // The bowl's ambient tint is intentionally blended from its authored
        // finish by the fill. At a full bowl it must carry the selected hue.
        scene.setState({ vesselFill: 1, reducedMotion: true });
        callbacks.onFrame({ elapsed: 0.032 });
        const crystalActual = [
          [
            'crystal tint',
            sceneObjects.getObjectByName('vessel-glass').material.uniforms.uTint
              .value,
          ],
          [
            'crystal deep tint',
            sceneObjects.getObjectByName('vessel-glass').material.uniforms
              .uTintDeep.value,
          ],
          [
            'crystal rim tint',
            sceneObjects.getObjectByName('vessel-rim').material.uniforms.uTint
              .value,
          ],
          [
            'crystal rim edge',
            sceneObjects.getObjectByName('vessel-glass-rim').material.color,
          ],
          [
            'liquid light',
            sceneObjects.getObjectByName('bowl-liquid-light').color,
          ],
        ];
        if (tier === 'high') {
          crystalActual.push([
            'crystal rim light',
            sceneObjects.getObjectByName('vessel-rim-light').color,
          ]);
        }

        for (const [label, colour] of crystalActual) {
          const actualHsl = colour.getHSL({ h: 0, s: 0, l: 0 });
          expect(
            hueDistance(actualHsl.h, expected.h),
            `${tier} ${target.name} ${label}`,
          ).toBeLessThan(0.021);
        }

        // The old fixed ice tints and rim light must no longer survive a reading.
        const glass = sceneObjects.getObjectByName('vessel-glass').material;
        expect(glass.uniforms.uTint.value.getHex()).not.toBe(0xdffcff);
        expect(glass.uniforms.uTintDeep.value.getHex()).not.toBe(0x9fc6ff);
        if (tier === 'high') {
          expect(
            sceneObjects.getObjectByName('vessel-rim-light').color.getHex(),
          ).not.toBe(0xbfe8ff);
        }
      }
    }
  });

  it('keeps the empty vessel authored-neutral until its liquid begins to fill', async () => {
    const scene = await createScene({ quality: HIGH_QUALITY });
    const glass = surface.stage.scene.getObjectByName('vessel-glass').material;
    const rim = surface.stage.scene.getObjectByName('vessel-rim').material;
    const edge =
      surface.stage.scene.getObjectByName('vessel-glass-rim').material;
    const rimLight = surface.stage.scene.getObjectByName('vessel-rim-light');
    const liquidLight =
      surface.stage.scene.getObjectByName('bowl-liquid-light');
    const authored = {
      glassTint: glass.uniforms.uTint.value.getHex(),
      glassDeepTint: glass.uniforms.uTintDeep.value.getHex(),
      rimTint: rim.uniforms.uTint.value.getHex(),
      rimDeepTint: rim.uniforms.uTintDeep.value.getHex(),
      edge: edge.color.getHex(),
      rimLight: rimLight.color.getHex(),
      rimLightIntensity: rimLight.intensity,
      liquidLight: liquidLight.color.getHex(),
      liquidLightIntensity: liquidLight.intensity,
    };
    const selected = getPaletteForSeasonKey('winter')[5];

    // The result is already selected for the wheel, but no liquid has arrived.
    scene.setState({
      colour: selected.hex,
      phase: 'generating',
      vesselFill: 0,
      pour: 0,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.016 });

    expect(surface.stage.scene.getObjectByName('vessel-liquid').visible).toBe(
      false,
    );
    expect(glass.uniforms.uTint.value.getHex()).toBe(authored.glassTint);
    expect(glass.uniforms.uTintDeep.value.getHex()).toBe(
      authored.glassDeepTint,
    );
    expect(rim.uniforms.uTint.value.getHex()).toBe(authored.rimTint);
    expect(rim.uniforms.uTintDeep.value.getHex()).toBe(authored.rimDeepTint);
    expect(edge.color.getHex()).toBe(authored.edge);
    expect(rimLight.color.getHex()).toBe(authored.rimLight);
    expect(rimLight.intensity).toBe(authored.rimLightIntensity);
    expect(liquidLight.color.getHex()).toBe(authored.liquidLight);
    expect(liquidLight.intensity).toBe(authored.liquidLightIntensity);

    // The first fill begins the blend; the bowl is no longer authored-neutral.
    scene.setState({ vesselFill: 0.5, reducedMotion: true });
    callbacks.onFrame({ elapsed: 0.032 });
    expect(glass.uniforms.uTint.value.getHex()).not.toBe(authored.glassTint);
  });

  it('restores the authored crystal finish when the reading is cleared', async () => {
    const scene = await createScene({ quality: HIGH_QUALITY });
    const glass = surface.stage.scene.getObjectByName('vessel-glass').material;
    const rim = surface.stage.scene.getObjectByName('vessel-rim').material;
    const edge =
      surface.stage.scene.getObjectByName('vessel-glass-rim').material;
    const rimLight = surface.stage.scene.getObjectByName('vessel-rim-light');
    const liquidLight =
      surface.stage.scene.getObjectByName('bowl-liquid-light');
    const authored = {
      glassTint: glass.uniforms.uTint.value.getHex(),
      glassDeepTint: glass.uniforms.uTintDeep.value.getHex(),
      rimTint: rim.uniforms.uTint.value.getHex(),
      rimDeepTint: rim.uniforms.uTintDeep.value.getHex(),
      edge: edge.color.getHex(),
      rimLight: rimLight.color.getHex(),
      rimLightIntensity: rimLight.intensity,
      liquidLight: liquidLight.color.getHex(),
      liquidLightIntensity: liquidLight.intensity,
    };

    const selected = getPaletteForSeasonKey('winter')[2];
    scene.setState({
      colour: selected.hex,
      phase: 'pouring',
      vesselFill: 0.6,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.016 });
    expect(glass.uniforms.uTint.value.getHex()).not.toBe(authored.glassTint);
    expect(rimLight.color.getHex()).not.toBe(authored.rimLight);
    expect(liquidLight.color.getHex()).not.toBe(authored.liquidLight);

    // Midnight clears the result. The empty READY vessel must not keep the
    // previous reading's tint on its crystal, edge or rim light.
    scene.setState({
      colour: null,
      phase: 'idle',
      vesselFill: 0,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.032 });
    expect(glass.uniforms.uTint.value.getHex()).toBe(authored.glassTint);
    expect(glass.uniforms.uTintDeep.value.getHex()).toBe(
      authored.glassDeepTint,
    );
    expect(rim.uniforms.uTint.value.getHex()).toBe(authored.rimTint);
    expect(rim.uniforms.uTintDeep.value.getHex()).toBe(authored.rimDeepTint);
    expect(edge.color.getHex()).toBe(authored.edge);
    expect(rimLight.color.getHex()).toBe(authored.rimLight);
    expect(rimLight.intensity).toBe(authored.rimLightIntensity);
    expect(liquidLight.color.getHex()).toBe(authored.liquidLight);
    expect(liquidLight.intensity).toBe(authored.liquidLightIntensity);
  });

  it('snaps the first colour after a clear instead of blending from yesterday', async () => {
    const scene = await createScene({ quality: HIGH_QUALITY });
    const glass = surface.stage.scene.getObjectByName('vessel-glass').material;
    const [yesterday, , , today] = getPaletteForSeasonKey('winter');

    scene.setState({
      colour: yesterday.hex,
      phase: 'pouring',
      vesselFill: 0.6,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.016 });
    scene.setState({
      colour: null,
      phase: 'idle',
      vesselFill: 0,
      reducedMotion: true,
    });
    callbacks.onFrame({ elapsed: 0.032 });

    // Fill the bowl while it is still authored, so the next assertion observes
    // the colour snap rather than the separate fill blend.
    scene.setState({ vesselFill: 1, phase: 'pouring', instant: true });
    callbacks.onFrame({ elapsed: 0.048 });

    // Ordinary motion, not the instant/reduced-motion branch. The first frame
    // of the new reading must be the new hue, not a mix with yesterday's.
    scene.setState({ colour: today.hex, phase: 'pouring', vesselFill: 1 });
    callbacks.onFrame({ elapsed: 0.064 });
    const expectedGlass = new THREE.Color(today.hex).offsetHSL(
      0,
      VESSEL_COLOUR_TUNING.glass.saturation,
      VESSEL_COLOUR_TUNING.glass.lightness,
    );
    expect(glass.uniforms.uTint.value.getHex()).toBe(expectedGlass.getHex());
  });
});

/**
 * A stand-in for the shared reactive surface. It records every binding the
 * scene registers and applies them exactly as the runtime does between frames,
 * so the tests drive the real `update` and the real uniforms.
 */
function makeReactive() {
  const fields = [];
  const unbind = [];
  const release = () => {
    const spy = vi.fn();
    unbind.push(spy);
    return spy;
  };
  const reactive = {
    bindValue(target, key, options = {}) {
      const low = options.min ?? 0;
      const high = options.max ?? 1;
      fields.push((envelope) => {
        const value = Math.min(
          1,
          Math.max(0, Number(envelope[options.band]) || 0),
        );
        target[key] = low + (high - low) * value;
      });
      return release();
    },
    bindParticleField(field, options = {}) {
      fields.push((envelope) => {
        field.setIntensity(
          (options.base ?? 0.45) +
            (envelope.level ?? 0) * (options.range ?? 0.85),
        );
      });
      return release();
    },
    bindLightRig(rig, options = {}) {
      fields.push((envelope) => {
        const level = envelope.level ?? 0;
        if (level > 0.02) rig.pulse(level * (options.levelGain ?? 0.35));
      });
      return release();
    },
  };
  return { reactive, fields, unbind };
}

const HIGH_QUALITY = Object.freeze({ tier: 'high', maxPixelRatio: 2 });
const BALANCED_QUALITY = Object.freeze({
  tier: 'balanced',
  maxPixelRatio: 1.6,
});
const CONSTRAINED_QUALITY = Object.freeze({
  tier: 'constrained',
  maxPixelRatio: 1.2,
});

describe('Lucky Meter high-tier sound response', () => {
  let callbacks;
  let surface;

  beforeEach(() => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    callbacks = null;
    surface = {
      kind: 'three',
      stage: makeStage(),
      reactive: null,
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
    };
    surfaceFactory.create.mockReset();
    surfaceFactory.create.mockImplementation(async (options) => {
      callbacks = options;
      return surface;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // The shared runtime builds the stage with the quality it was handed, so the
  // stub does the same: the requested plan and the stage tier agree.
  async function createScene(options = {}) {
    if (options.quality) {
      surface.stage.quality = {
        ...surface.stage.quality,
        tier: options.quality.tier,
      };
    }
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      ...options,
    });
    expect(scene).not.toBeNull();
    return scene;
  }

  function pump(rig, level, transient = 0) {
    const envelope = {
      level,
      bass: level,
      mids: level,
      highs: level,
      transient,
    };
    for (const apply of rig.fields) apply(envelope);
  }

  function glow(name) {
    return surface.stage.scene.getObjectByName(name).material.uniforms.uGlow
      .value;
  }

  function crystalBrightness() {
    return surface.stage.scene.getObjectByName('vessel-glass').material.uniforms
      .uBrightness.value;
  }

  it('binds the shared envelope on every 3D tier', async () => {
    for (const quality of [
      HIGH_QUALITY,
      BALANCED_QUALITY,
      CONSTRAINED_QUALITY,
    ]) {
      // Each tier gets its own stage, so its named objects belong to the scene
      // under test rather than to a previously built one.
      surface.stage = makeStage();
      const rig = makeReactive();
      surface.reactive = rig.reactive;
      await createScene({ quality });
      expect(callbacks.requirements.reactiveAudio).toBe(true);
      // Cells, the selected chamber, the crystal, the motes and both rig bands.
      expect(rig.fields).toHaveLength(6);
      surface.reactive = null;
    }
  });

  it('scales the same response for the balanced and constrained tiers', async () => {
    async function deviation(quality) {
      // Each tier gets its own stage, so the named chamber belongs to the
      // scene under test rather than to a previously built one.
      surface.stage = makeStage();
      const rig = makeReactive();
      surface.reactive = rig.reactive;
      const scene = await createScene({ quality });
      scene.setState({
        colourIndex: 0,
        phase: 'revealed',
        drain: 1,
        vesselFill: 1,
      });

      pump(rig, 1);
      callbacks.onFrame({ elapsed: 0.016 });
      const lit = glow('chamber-liquid-1');
      scene.dispose();
      surface.reactive = null;
      return lit - 1;
    }

    const high = await deviation(HIGH_QUALITY);
    const balanced = await deviation(BALANCED_QUALITY);
    const constrained = await deviation(CONSTRAINED_QUALITY);

    // Every 3D tier follows the same envelope and the same six bindings.
    expect(high).toBeGreaterThan(0);
    expect(balanced).toBeGreaterThan(0);
    expect(constrained).toBeGreaterThan(0);
    // Balanced keeps a fuller response; constrained a smaller, cheaper one.
    expect(balanced).toBeLessThan(high);
    expect(constrained).toBeLessThan(balanced);
  });

  it('never binds the envelope when motion is reduced', async () => {
    const rig = makeReactive();
    surface.reactive = rig.reactive;
    const scene = await createScene({
      quality: HIGH_QUALITY,
      reducedMotion: true,
    });

    // The resolved plan turns reactivity off with the motion, so a still frame
    // is built without a single binding behind it.
    expect(callbacks.reducedMotion).toBe(true);
    expect(callbacks.requirements.reactiveAudio).toBe(false);
    expect(rig.fields).toHaveLength(0);

    scene.dispose();
    surface.reactive = null;
  });

  it('keeps a finished meter awake only while a cue is auditioned', async () => {
    const scene = await createScene({ quality: HIGH_QUALITY });
    // The Workbench mounts the settled reading the visitor receives.
    scene.setState({ phase: 'revealed', numberReveal: 1, instant: true });

    callbacks.onFrame({ elapsed: 0.2 });
    callbacks.onFrame({ elapsed: 1.6 });
    expect(surface.stop).toHaveBeenCalledTimes(1);

    // Playing a cue wakes the stopped loop and keeps it awake while the sound
    // lasts, so the envelope can move the visible frame.
    const startsBeforeCue = surface.start.mock.calls.length;
    scene.setAuditioning(true);
    expect(surface.start).toHaveBeenCalledTimes(startsBeforeCue + 1);
    callbacks.onFrame({ elapsed: 1.7 });
    callbacks.onFrame({ elapsed: 3.0 });
    expect(surface.stop).toHaveBeenCalledTimes(1);

    // When the sound ends the settled scene sleeps again on its own delay.
    scene.setAuditioning(false);
    callbacks.onFrame({ elapsed: 3.1 });
    callbacks.onFrame({ elapsed: 4.4 });
    expect(surface.stop).toHaveBeenCalledTimes(2);

    scene.dispose();
  });

  it('keeps every authored value exactly when no reactive surface exists', async () => {
    await createScene({ quality: HIGH_QUALITY });
    callbacks.onFrame({ elapsed: 0.016 });

    expect(glow('chamber-liquid-0')).toBe(1);
    expect(crystalBrightness()).toBeCloseTo(1.08, 6);
  });

  it('keeps the authored brightness when an attached envelope is silent', async () => {
    for (const quality of [
      HIGH_QUALITY,
      BALANCED_QUALITY,
      CONSTRAINED_QUALITY,
    ]) {
      // Each tier gets its own stage, so its named objects belong to the scene
      // under test rather than to a previously built one.
      surface.stage = makeStage();
      const rig = makeReactive();
      surface.reactive = rig.reactive;
      const scene = await createScene({ quality });
      scene.setState({
        colourIndex: 0,
        phase: 'revealed',
        drain: 1,
        vesselFill: 1,
      });

      pump(rig, 0);
      callbacks.onFrame({ elapsed: 0.016 });

      // An analyser that attaches before the first cue must not dim the
      // resting artwork; the authored values still describe silence.
      expect(glow('chamber-liquid-1')).toBeCloseTo(1, 6);
      expect(crystalBrightness()).toBeCloseTo(1.08, 6);

      scene.dispose();
      surface.reactive = null;
    }
  });

  it('lifts the cells, the selected chamber and the crystal with the envelope', async () => {
    const rig = makeReactive();
    surface.reactive = rig.reactive;
    const scene = await createScene({ quality: HIGH_QUALITY });
    // The first cup is the selected one and has already been poured.
    scene.setState({
      colourIndex: 0,
      phase: 'revealed',
      drain: 1,
      vesselFill: 1,
    });

    pump(rig, 0);
    callbacks.onFrame({ elapsed: 0.016 });
    const cellsIdle = glow('chamber-liquid-1');
    const selectedIdle = glow('chamber-liquid-0');
    const crystalIdle = crystalBrightness();

    pump(rig, 1);
    callbacks.onFrame({ elapsed: 0.016 });
    const cellsLit = glow('chamber-liquid-1');
    const selectedLit = glow('chamber-liquid-0');
    const crystalLit = crystalBrightness();

    expect(cellsLit).toBeGreaterThan(cellsIdle);
    expect(selectedLit).toBeGreaterThan(selectedIdle);
    // The approved active chamber answers a little further than its neighbours.
    expect(selectedLit).toBeGreaterThan(cellsLit);
    expect(crystalLit).toBeGreaterThan(crystalIdle);

    // The medallion and the wheel keep their authored movement.
    const wheel = surface.stage.scene.getObjectByName('lucky-meter-wheel');
    const rotation = wheel.rotation.z;
    pump(rig, 1);
    callbacks.onFrame({ elapsed: 0.016 });
    expect(wheel.rotation.z).toBe(rotation);
  });

  it('scales the four bands with the workbench tuning without restarting the scene', async () => {
    const rig = makeReactive();
    surface.reactive = rig.reactive;
    const scene = await createScene({ quality: HIGH_QUALITY });
    scene.setState({
      colourIndex: 0,
      phase: 'revealed',
      drain: 1,
      vesselFill: 1,
    });

    pump(rig, 1);
    callbacks.onFrame({ elapsed: 0.016 });
    expect(glow('chamber-liquid-1')).toBeGreaterThan(1);
    expect(crystalBrightness()).toBeGreaterThan(1.08);

    // Tuning every band to zero returns exactly the authored response.
    expect(
      scene.setAudioTuning({ level: 0, bass: 0, highs: 0, transient: 0 }),
    ).toEqual({
      level: 0,
      bass: 0,
      highs: 0,
      transient: 0,
    });
    callbacks.onFrame({ elapsed: 0.016 });
    expect(glow('chamber-liquid-1')).toBe(1);
    expect(glow('chamber-liquid-0')).toBe(1);
    expect(crystalBrightness()).toBeCloseTo(1.08, 6);

    // An unknown band is ignored and the value is clamped to `0…1`.
    expect(scene.setAudioTuning({ level: 5, wobble: 2 })).toMatchObject({
      level: 1,
    });
    callbacks.onFrame({ elapsed: 0.016 });
    expect(glow('chamber-liquid-1')).toBeGreaterThan(1);

    // The scene was never restarted and no second surface was requested.
    expect(surfaceFactory.create).toHaveBeenCalledTimes(1);
  });

  it('releases every binding when the scene is disposed', async () => {
    const rig = makeReactive();
    surface.reactive = rig.reactive;
    const scene = await createScene({ quality: HIGH_QUALITY });

    scene.dispose();
    expect(rig.unbind).toHaveLength(6);
    for (const release of rig.unbind) expect(release).toHaveBeenCalledTimes(1);
    expect(surface.dispose).toHaveBeenCalledTimes(1);
  });
});

describe('Lucky Meter fixed maple-leaf pointer', () => {
  let callbacks;
  let surface;

  beforeEach(() => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    callbacks = null;
    surface = {
      kind: 'three',
      stage: makeStage(),
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
    };
    surfaceFactory.create.mockReset();
    surfaceFactory.create.mockImplementation(async (options) => {
      callbacks = options;
      return surface;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function createScene(tier) {
    surface.stage = makeStage();
    surface.stage.quality = { ...surface.stage.quality, tier };
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      quality: {
        tier,
        maxPixelRatio: tier === 'high' ? 2 : tier === 'balanced' ? 1.6 : 1.2,
      },
      onReady: vi.fn(),
      onUnavailable: vi.fn(),
      onContextLost: vi.fn(),
      onContextRestored: vi.fn(),
    });
    expect(scene).not.toBeNull();
    expect(callbacks).not.toBeNull();
    return scene;
  }

  it('builds the gold leaf, veins, shadow and curved arm outside the rotating wheel on every tier', async () => {
    for (const tier of ['high', 'balanced', 'constrained']) {
      const scene = await createScene(tier);
      const root = surface.stage.scene;
      const pointer = root.getObjectByName('lucky-meter-pointer');
      const wheel = root.getObjectByName('lucky-meter-wheel');
      const leafGroup = root.getObjectByName('pointer-leaf-group');
      const leaf = root.getObjectByName('pointer-leaf');
      const shadow = root.getObjectByName('pointer-shadow');
      const arm = root.getObjectByName('pointer-arm');

      expect(pointer, tier).toBeDefined();
      // The pointer is an external fixed object beside the wheel group, never
      // a child of the rotating wheel.
      expect(pointer.parent, tier).not.toBe(wheel);
      expect(pointer.parent, tier).toBe(wheel.parent);
      let node = pointer.parent;
      while (node && node !== root) node = node.parent;
      expect(node, tier).toBe(root);
      expect(wheel.getObjectByName('pointer-leaf'), tier).toBeUndefined();
      expect(leafGroup.parent, tier).toBe(pointer);
      expect(leaf, tier).toBeDefined();
      expect(shadow, tier).toBeDefined();
      expect(arm, tier).toBeDefined();
      // The leaf and its shadow share the real extruded silhouette geometry.
      expect(leaf.geometry, tier).toBe(shadow.geometry);
      expect(
        leaf.geometry.getAttribute('position').count,
        tier,
      ).toBeGreaterThan(30);
      for (let index = 0; index < 6; index += 1) {
        expect(
          root.getObjectByName(`pointer-vein-${index}`),
          tier,
        ).toBeDefined();
      }
      // The curved arm is cast in the same gold as the fixed spout.
      expect(arm.material, tier).toBe(
        root.getObjectByName('spout-tube').material,
      );
      expect(root.getObjectByName('pointer-arm-finial'), tier).toBeDefined();
      expect(root.getObjectByName('pointer-arm-collar'), tier).toBeDefined();

      // The pose comes from the shared layout so the live leaf and the
      // development replica cannot drift apart.
      expect(leafGroup.position.toArray(), tier).toEqual([
        ...METER_LAYOUT.pointer.leafPosition,
      ]);
      expect(leafGroup.scale.x, tier).toBeCloseTo(
        METER_LAYOUT.pointer.leafScale,
        6,
      );
      expect(leafGroup.rotation.z, tier).toBeCloseTo(
        (METER_LAYOUT.pointer.leafRotationDegrees * Math.PI) / 180,
        6,
      );
      expect(leafGroup.rotation.x, tier).toBeCloseTo(
        METER_LAYOUT.pointer.leafTiltRadians,
        6,
      );

      const dx = leafGroup.position.x - METER_LAYOUT.wheel.x;
      const dy = leafGroup.position.y - METER_LAYOUT.wheel.y;
      const ray = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
      expect(ray, tier).toBeCloseTo(METER_LAYOUT.pointer.angleDegrees, 5);
      expect(Math.hypot(dx, dy), tier).toBeGreaterThan(
        METER_LAYOUT.wheel.outerRadius,
      );
      scene.dispose();
    }
  });

  it('keeps the pointer stationary while the selected chamber lands under 7:30', async () => {
    for (const tier of ['high', 'balanced', 'constrained']) {
      const scene = await createScene(tier);
      const root = surface.stage.scene;
      const pointer = root.getObjectByName('lucky-meter-pointer');
      const wheel = root.getObjectByName('lucky-meter-wheel');
      const leafGroup = root.getObjectByName('pointer-leaf-group');
      const palette = getPaletteForDate();
      const beforePosition = leafGroup.position.clone();
      const beforeRotation = leafGroup.rotation.clone();

      for (const index of [0, 4, 9]) {
        const wheelAngle =
          (((METER_LAYOUT.pointer.angleDegrees - index * CHAMBER_DEGREES) %
            360) +
            360) %
          360;
        scene.setState({
          palette,
          colourIndex: index,
          wheelAngle,
          phase: 'landed',
          choreography: { focus: 1, rim: 1 },
          reducedMotion: true,
        });
        callbacks.onFrame({ elapsed: 0.016 });

        // The wheel turns; the pointer assembly and leaf pose never move.
        expect(wheel.rotation.z, tier).toBeCloseTo(
          (-wheelAngle * Math.PI) / 180,
          5,
        );
        expect(pointer.position.toArray(), tier).toEqual([0, 0, 0]);
        expect(pointer.rotation.toArray().slice(0, 3), tier).toEqual([0, 0, 0]);
        expect(leafGroup.position.distanceTo(beforePosition), tier).toBe(0);
        expect(leafGroup.rotation.z, tier).toBeCloseTo(beforeRotation.z, 6);
        expect(leafGroup.rotation.x, tier).toBeCloseTo(beforeRotation.x, 6);

        // The selected chamber's world centre sits on the 225° pointer ray.
        root.updateMatrixWorld(true);
        const liquid = root.getObjectByName(`chamber-liquid-${index}`);
        const world = new THREE.Vector3();
        liquid.getWorldPosition(world);
        const dx = world.x - METER_LAYOUT.wheel.x;
        const dy = world.y - METER_LAYOUT.wheel.y;
        const angle = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
        expect(angle, `${tier} chamber ${index}`).toBeCloseTo(
          METER_LAYOUT.pointer.angleDegrees,
          4,
        );

        // Selection emphasis survives every tier, including reduced shaders.
        const selectedRim = root.getObjectByName(`chamber-rim-${index}`);
        const otherRim = root.getObjectByName(
          `chamber-rim-${(index + 1) % 12}`,
        );
        expect(selectedRim.material.opacity, tier).toBeGreaterThan(
          otherRim.material.opacity + 0.35,
        );
        const selectedGlass = root.getObjectByName(`chamber-glass-${index}`);
        const otherGlass = root.getObjectByName(
          `chamber-glass-${(index + 1) % 12}`,
        );
        expect(selectedGlass.material.uniforms.uOpacity.value, tier).toBe(1);
        expect(otherGlass.material.uniforms.uOpacity.value, tier).toBeLessThan(
          1,
        );
        if (tier === 'constrained') {
          expect(selectedGlass.material.fragmentShader).toContain(
            'LUCKY_METER_REDUCED_DETAIL',
          );
        }
      }
      scene.dispose();
    }
  });
});

/**
 * The production scene and the Creative Workbench replica share these helpers,
 * so the empty preview bowl cannot reveal the selected hue before its liquid.
 */
describe('shared vessel colour reveal', () => {
  const authored = new THREE.Color(0xdffcff);
  const selected = new THREE.Color('#b87333');
  const tuned = new THREE.Color('#b87333').offsetHSL(0, 0.02, 0.14);

  it('keeps the authored finish at zero fill, blends mid-fill and reaches the selected hue at full fill', () => {
    const target = new THREE.Color();
    const scratch = new THREE.Color();

    blendVesselColour(target, scratch, authored, selected, 0, 0.02, 0.14);
    for (const channel of ['r', 'g', 'b']) {
      expect(target[channel]).toBeCloseTo(authored[channel], 10);
    }

    blendVesselColour(target, scratch, authored, selected, 0.5, 0.02, 0.14);
    for (const channel of ['r', 'g', 'b']) {
      expect(target[channel]).toBeCloseTo(
        (authored[channel] + tuned[channel]) / 2,
        6,
      );
    }

    blendVesselColour(target, scratch, authored, selected, 1, 0.02, 0.14);
    for (const channel of ['r', 'g', 'b']) {
      expect(target[channel]).toBeCloseTo(tuned[channel], 6);
    }
  });

  it('keeps the authored deep tint at zero fill and applies the darkening scale at full fill', () => {
    const target = new THREE.Color();
    const scratch = new THREE.Color();
    const deep = new THREE.Color('#b87333')
      .offsetHSL(0, 0.08, 0)
      .multiplyScalar(0.62);

    blendVesselColour(target, scratch, authored, selected, 0, 0.08, 0, 0.62);
    for (const channel of ['r', 'g', 'b']) {
      expect(target[channel]).toBeCloseTo(authored[channel], 10);
    }

    blendVesselColour(target, scratch, authored, selected, 1, 0.08, 0, 0.62);
    for (const channel of ['r', 'g', 'b']) {
      expect(target[channel]).toBeCloseTo(deep[channel], 6);
    }
  });

  it('blends a light intensity from the authored value to the fill-lit value', () => {
    expect(blendVesselIntensity(0.2, 0.12, 1, 0)).toBeCloseTo(0.2, 10);
    expect(blendVesselIntensity(0.2, 0.12, 1, 0.5)).toBeCloseTo(0.41, 10);
    expect(blendVesselIntensity(0.2, 0.12, 1, 1)).toBeCloseTo(1.12, 10);
    expect(blendVesselIntensity(0.6, 0.34, 0.22, 0)).toBeCloseTo(0.6, 10);
    expect(blendVesselIntensity(0.6, 0.34, 0.22, 1)).toBeCloseTo(0.56, 10);
  });
});
