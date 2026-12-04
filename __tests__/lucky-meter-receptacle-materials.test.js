import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  MATERIAL_PRESETS,
  RECEPTACLE_FINISHES,
  RECEPTACLE_FINISH_ROLES,
  createMaterialLibrary,
} from '../app/lib/graphics/materials.js';
import {
  createCrystalMaterial,
  createLuckyMeterScene,
} from '../app/lib/lucky-meter/meter-scene.js';
import { WORKBENCH_SCENES } from '../app/lib/graphics/workbench.js';

const surfaceFactory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../app/lib/graphics/runtime.js', () => ({
  createCreativeSurface: surfaceFactory.create,
}));

describe('shared material library — the receptacle family', () => {
  it('keeps its four existing presets unchanged', () => {
    expect(MATERIAL_PRESETS).toEqual({
      GOLD: 'gold',
      ENAMEL: 'enamel',
      GLASS: 'glass',
      GLOW: 'glow',
    });

    const high = createMaterialLibrary(THREE, { quality: { tier: 'high' } });
    expect(high.gold().color.getHex()).toBe(0xf5c451);
    expect(high.gold().metalness).toBe(1);
    expect(high.gold().roughness).toBe(0.28);
    expect(high.enamel().color.getHex()).toBe(0x14233f);
    expect(high.glass().transmission).toBe(0.85);
    expect(high.glow().emissiveIntensity).toBe(2.2);

    const constrained = createMaterialLibrary(THREE, { quality: { tier: 'constrained' } });
    expect(constrained.gold().color.getHex()).toBe(0xf5c451);
    expect(constrained.glass().transmission).toBe(0);
    expect(constrained.glass().thickness).toBe(0);
  });

  it('describes the receptacle once, for every role', () => {
    expect(RECEPTACLE_FINISH_ROLES).toEqual([
      'spout',
      'trim',
      'bore',
      'rimEdge',
      'glass',
      'rim',
    ]);

    const materials = createMaterialLibrary(THREE, { quality: { tier: 'high' } });
    for (const role of ['spout', 'trim']) {
      const material = materials.finish(role);
      expect(material.isMeshStandardMaterial).toBe(true);
      expect(material.color.getHex()).toBe(RECEPTACLE_FINISHES[role].color);
      // A metal layer never carries a physical path, so no clear-coat or
      // transmission key exists on it at all.
      expect(Object.prototype.hasOwnProperty.call(material, 'clearcoat')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(material, 'transmission')).toBe(false);
    }

    const bore = materials.bore('bore');
    expect(bore.isMeshBasicMaterial).toBe(true);
    expect(bore.color.getHex()).toBe(RECEPTACLE_FINISHES.bore.color);

    const edge = materials.edge('rimEdge');
    expect(edge.isMeshBasicMaterial).toBe(true);
    expect(edge.color.getHex()).toBe(RECEPTACLE_FINISHES.rimEdge.color);
    expect(edge.opacity).toBe(RECEPTACLE_FINISHES.rimEdge.opacity);
    expect(edge.transparent).toBe(true);
    expect(edge.blending).toBe(THREE.AdditiveBlending);
    expect(edge.depthWrite).toBe(false);

    // An unknown role falls back to the spout's gold instead of throwing.
    expect(materials.finish('not-a-role').color.getHex()).toBe(RECEPTACLE_FINISHES.spout.color);
  });

  it('publishes one shader-detail decision per tier', () => {
    expect(createMaterialLibrary(THREE, { quality: { tier: 'high' } }).capabilities).toMatchObject({
      shaderDetail: 'full',
    });
    expect(
      createMaterialLibrary(THREE, { quality: { tier: 'balanced' } }).capabilities,
    ).toMatchObject({ shaderDetail: 'full' });
    expect(
      createMaterialLibrary(THREE, { quality: { tier: 'constrained' } }).capabilities,
    ).toMatchObject({ shaderDetail: 'reduced' });
  });

  it('keeps the crystal a shader material, reduced only on the constrained tier', () => {
    const reduced = createCrystalMaterial(THREE, {}, 'reduced');
    expect(reduced.isShaderMaterial).toBe(true);
    expect(reduced.isMeshPhysicalMaterial).toBeUndefined();
    expect(reduced.fragmentShader).toContain('LUCKY_METER_REDUCED_DETAIL');
    for (const fullOnly of ['refract(', 'hash21(', 'twinkle', 'strip']) {
      expect(reduced.fragmentShader).not.toContain(fullOnly);
    }
    // The palette stays the vessel's hero at the constrained tier too.
    expect(reduced.uniforms.uTint.value).toBeInstanceOf(THREE.Color);

    const full = createCrystalMaterial(THREE, { ...RECEPTACLE_FINISHES.glass }, 'full');
    expect(full.isShaderMaterial).toBe(true);
    expect(full.fragmentShader).not.toContain('LUCKY_METER_REDUCED_DETAIL');
    expect(full.fragmentShader).toContain('refract(');
    expect(full.fragmentShader).toContain('twinkle');
    expect(full.uniforms.uTint.value.getHex()).toBe(RECEPTACLE_FINISHES.glass.tint);
  });
});

/* ── The production spout and vessel, built through the real scene ──────── */

function makeStage(tier) {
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
    quality: { tier, sparkBudget: 560, particleScale: 1, maxPixelRatio: 1.6 },
    budget: {
      maxLights: tier === 'high' ? 4 : tier === 'constrained' ? 1 : 2,
      maxPixelRatio: 1.6,
    },
    size: { width: 1, height: 1, pixelRatio: 1 },
  };
}

describe('the production spout and vessel', () => {
  let surface;

  beforeEach(() => {
    vi.stubGlobal('WebGLRenderingContext', function WebGLRenderingContext() {});
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    surfaceFactory.create.mockReset();
    surfaceFactory.create.mockImplementation(async () => surface);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function buildScene(tier, extra = {}) {
    surface = {
      kind: 'three',
      stage: makeStage(tier),
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
    };
    const scene = await createLuckyMeterScene({
      canvas: document.createElement('canvas'),
      ...extra,
    });
    expect(scene).not.toBeNull();
    return scene;
  }

  function meshesIn(group) {
    const names = [];
    group.traverse((object) => {
      if (object.isMesh) names.push(object.name);
    });
    return names;
  }

  it('builds every spout surface from the finish family and names it', async () => {
    await buildScene('high');

    const spout = surface.stage.scene.getObjectByName('lucky-meter-spout');
    expect(spout).toBeDefined();
    expect(meshesIn(spout).every((name) => name.startsWith('spout-'))).toBe(true);
    for (const name of [
      'spout-socket',
      'spout-socket-ring',
      'spout-tube',
      'spout-channel',
      'spout-mouth',
      'spout-throat',
      'spout-lip',
    ]) {
      expect(surface.stage.scene.getObjectByName(name)).toBeDefined();
    }

    const socket = surface.stage.scene.getObjectByName('spout-socket');
    expect(socket.material.isMeshStandardMaterial).toBe(true);
    expect(socket.material.color.getHex()).toBe(RECEPTACLE_FINISHES.spout.color);
    expect(
      surface.stage.scene.getObjectByName('spout-socket-ring').material.color.getHex(),
    ).toBe(RECEPTACLE_FINISHES.trim.color);
    // The mouth is the same finish instance as the socket, so a future family
    // retune cannot leave it on an old value while the colours still match.
    expect(surface.stage.scene.getObjectByName('spout-mouth').material).toBe(
      surface.stage.scene.getObjectByName('spout-socket').material,
    );
    expect(surface.stage.scene.getObjectByName('spout-lip').material.color.getHex()).toBe(
      RECEPTACLE_FINISHES.spout.color,
    );

    // The bore is cold and unlit; the channel is still the reveal's own glow.
    const throat = surface.stage.scene.getObjectByName('spout-throat');
    expect(throat.material.isMeshBasicMaterial).toBe(true);
    expect(throat.material.color.getHex()).toBe(RECEPTACLE_FINISHES.bore.color);
    expect(
      surface.stage.scene.getObjectByName('spout-channel').material.isMeshBasicMaterial,
    ).toBe(true);
  });

  it('builds every vessel surface from the finish family and names it', async () => {
    await buildScene('high');

    const vessel = surface.stage.scene.getObjectByName('lucky-meter-vessel');
    expect(vessel).toBeDefined();
    expect(meshesIn(vessel).every((name) => name.startsWith('vessel-'))).toBe(true);
    for (const name of [
      'vessel-glass',
      'vessel-glass-rim',
      'vessel-rim',
      'vessel-foot',
      'vessel-foot-ring',
    ]) {
      expect(surface.stage.scene.getObjectByName(name)).toBeDefined();
    }

    const glass = surface.stage.scene.getObjectByName('vessel-glass');
    expect(glass.material.isShaderMaterial).toBe(true);
    expect(glass.material.uniforms.uTint.value.getHex()).toBe(RECEPTACLE_FINISHES.glass.tint);

    const rim = surface.stage.scene.getObjectByName('vessel-rim');
    expect(rim.material.isShaderMaterial).toBe(true);
    expect(rim.material.uniforms.uTint.value.getHex()).toBe(RECEPTACLE_FINISHES.rim.tint);

    const glassRim = surface.stage.scene.getObjectByName('vessel-glass-rim');
    expect(glassRim.material.color.getHex()).toBe(RECEPTACLE_FINISHES.rimEdge.color);
    expect(glassRim.material.opacity).toBe(RECEPTACLE_FINISHES.rimEdge.opacity);

    expect(surface.stage.scene.getObjectByName('vessel-foot').material.color.getHex()).toBe(
      RECEPTACLE_FINISHES.spout.color,
    );
    expect(
      surface.stage.scene.getObjectByName('vessel-foot-ring').material.color.getHex(),
    ).toBe(RECEPTACLE_FINISHES.trim.color);
  });

  it('compiles the reduced crystal only on the constrained tier', async () => {
    const constrainedScene = await buildScene('constrained');
    // The selection maths and the fixed 7:30 spout are unchanged.
    expect(constrainedScene).not.toBeNull();
    expect(surface.stage.scene.getObjectByName('lucky-meter-spout')).toBeDefined();

    const glass = surface.stage.scene.getObjectByName('vessel-glass');
    expect(glass.material.fragmentShader).toContain('LUCKY_METER_REDUCED_DETAIL');
    for (const fullOnly of ['refract(', 'hash21(', 'twinkle', 'strip']) {
      expect(glass.material.fragmentShader).not.toContain(fullOnly);
    }

    // No surface of the receptacle may be a physical material at this tier.
    const physical = [];
    for (const name of ['lucky-meter-spout', 'lucky-meter-vessel']) {
      surface.stage.scene.getObjectByName(name).traverse((object) => {
        if (object.isMesh && object.material?.isMeshPhysicalMaterial) physical.push(object.name);
      });
    }
    expect(physical).toEqual([]);

    for (const tier of ['high', 'balanced']) {
      await buildScene(tier);
      const fullGlass = surface.stage.scene.getObjectByName('vessel-glass');
      expect(fullGlass.material.fragmentShader).not.toContain('LUCKY_METER_REDUCED_DETAIL');
      expect(fullGlass.material.fragmentShader).toContain('refract(');
    }
  });
});

/* ── The existing Workbench instrument evaluates the same language ──────── */

describe('the existing Workbench instrument', () => {
  const root = path.resolve(__dirname, '..');
  const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

  it('judges the same family and crystal, with no second replica', () => {
    const prototype = read('app/lib/lucky-meter/instrument-prototype.js');
    expect(prototype).toContain("from './meter-scene.js'");
    expect(prototype).toContain('materials.finish(');
    expect(prototype).toContain('RECEPTACLE_FINISHES.glass');
    // The duplicate factory is gone, so the sandbox and production wear the
    // same crystal program instead of two drifting copies.
    expect(prototype).not.toContain('function createCrystalMaterial');

    const scene = read('app/lib/lucky-meter/meter-scene.js');
    expect(scene).not.toContain('instrument-prototype');

    const runtime = read('app/lib/graphics/workbench-runtime.js');
    expect(runtime).toContain('lucky-meter-instrument');
    expect(runtime).not.toContain('receptacle-workbench');
    expect(scene).not.toContain('receptacle-workbench');
  });

  it('still offers exactly one Lucky Meter instrument scene', () => {
    const ids = WORKBENCH_SCENES.map((scene) => scene.id);
    // The wheel phase catalogues its own replica; each phase contributes one
    // scene, so the merge must not duplicate either of them.
    expect(ids.filter((id) => id === 'lucky-meter-instrument')).toHaveLength(1);
    expect(ids.filter((id) => id === 'lucky-meter-wheel')).toHaveLength(1);
  });
});
