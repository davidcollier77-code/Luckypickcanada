import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  MATERIAL_PRESETS,
  WHEEL_FINISHES,
  WHEEL_FINISH_ROLES,
  createMaterialLibrary,
} from '../app/lib/graphics/materials.js';
import { createLuckyMeterScene } from '../app/lib/lucky-meter/meter-scene.js';
import { CHAMBER_COUNT, METER_LAYOUT } from '../app/lib/lucky-meter/meter-layout.js';
import {
  SEASONS,
  getPaletteForSeasonKey,
} from '../app/lib/lucky-meter/sparks-and-seasonal-colours.js';
import {
  HOUSING_PROFILE,
  WHEEL_STUDY_IDS,
  resolveWheelPalette,
  studyFinish,
} from '../app/lib/lucky-meter/wheel-workbench.js';

const surfaceFactory = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../app/lib/graphics/runtime.js', () => ({
  createCreativeSurface: surfaceFactory.create,
}));

/* ── The four palettes, pinned by value ───────────────────────────────────
   The visitor's colour is the product. These lists are the exact HEX values
   the wheel, the pour and the result card all read, so any accidental edit to a
   palette fails here rather than on the site. */

const EXPECTED_PALETTES = Object.freeze({
  winter: [
    '#145A32',
    '#B5122B',
    '#174A8B',
    '#633A7D',
    '#C6A15B',
    '#7A1732',
    '#176B45',
    '#681C35',
    '#172B55',
    '#087E83',
    '#A6532A',
    '#AAB7C4',
  ],
  spring: [
    '#E9A6B8',
    '#D4809A',
    '#C25C79',
    '#B7A4D6',
    '#8266A8',
    '#86AE63',
    '#5C8C4A',
    '#D8C9A6',
    '#C39352',
    '#93BCE0',
    '#7B8FA4',
    '#6BA3B2',
  ],
  summer: [
    '#2E6F8E',
    '#2F8A8C',
    '#E0B23C',
    '#D6A11F',
    '#6C58A4',
    '#C2547E',
    '#2D583C',
    '#4A6A3A',
    '#E29A6B',
    '#D96B4E',
    '#C9B18A',
    '#6B7078',
  ],
  autumn: [
    '#A83232',
    '#C45A24',
    '#D87925',
    '#C99A24',
    '#B58A32',
    '#A65E3B',
    '#702D3D',
    '#A34B32',
    '#405B42',
    '#32666A',
    '#426789',
    '#B58A65',
  ],
});

describe('the four seasonal palettes', () => {
  it('keeps exactly twelve colours per season, in order, with their exact HEX', () => {
    expect(SEASONS).toHaveLength(4);
    let total = 0;
    for (const season of SEASONS) {
      expect(season.colours).toHaveLength(CHAMBER_COUNT);
      expect(season.colours.map((colour) => colour.hex)).toEqual(EXPECTED_PALETTES[season.key]);
      total += season.colours.length;
    }
    // The owner's "all 48 colours" is a count, not a claim: measure it.
    expect(total).toBe(48);
  });

  it('gives every colour a unique id and a usable finish', () => {
    const ids = new Set();
    for (const season of SEASONS) {
      for (const colour of season.colours) {
        expect(ids.has(colour.id)).toBe(false);
        ids.add(colour.id);
        expect(/^#[0-9a-f]{6}$/i.test(colour.hex)).toBe(true);
        expect(colour.texture.finish.length).toBeGreaterThan(0);
        // The HEX must survive a round trip through the linear colour space the
        // shaders read, or the wheel would not show the palette it was given.
        expect(new THREE.Color(colour.hex).getHex()).toBe(parseInt(colour.hex.slice(1), 16));
      }
    }
    expect(ids.size).toBe(48);
  });
});

describe('shared material library', () => {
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
    expect(high.gold().envMapIntensity).toBe(1.15);
    // `enamel` is a standard material: its clear-coat entry is inert and is kept
    // exactly as it was, because other experiences own that preset.
    expect(high.enamel().isMeshStandardMaterial).toBe(true);
    expect(high.enamel().color.getHex()).toBe(0x14233f);
    expect(high.glass().transmission).toBe(0.85);
    expect(high.glow().toneMapped).toBe(false);

    const constrained = createMaterialLibrary(THREE, { quality: { tier: 'constrained' } });
    expect(constrained.gold().color.getHex()).toBe(0xf5c451);
    expect(constrained.glass().transmission).toBe(0);
    expect(constrained.glass().thickness).toBe(0);
    expect(constrained.glass().opacity).toBe(0.4);
    expect(constrained.glow().emissiveIntensity).toBe(2.2);
  });

  it('describes the wheel finish family once, for every role', () => {
    expect(WHEEL_FINISH_ROLES).toEqual([
      'housing',
      'polished',
      'bronze',
      'ornament',
      'medallion',
      'gasket',
      'well',
      'enamel',
    ]);

    const materials = createMaterialLibrary(THREE, { quality: { tier: 'high' } });
    for (const role of WHEEL_FINISH_ROLES) {
      const material = materials.metal(role);
      expect(material.isMeshStandardMaterial).toBe(true);
      expect(material.color.getHex()).toBe(WHEEL_FINISHES[role].color);
      // A metal role never carries the coating record onto a standard material.
      expect(Object.prototype.hasOwnProperty.call(material, 'clearcoat')).toBe(false);
    }
  });

  it('configures clear-coat only on the high tier, and never as a disabled value', () => {
    const high = createMaterialLibrary(THREE, { quality: { tier: 'high' } }).coated('well');
    expect(high.isMeshPhysicalMaterial).toBe(true);
    expect(high.clearcoat).toBe(WHEEL_FINISHES.well.coated.clearcoat);
    expect(high.clearcoatRoughness).toBe(WHEEL_FINISHES.well.coated.clearcoatRoughness);

    for (const tier of ['balanced', 'constrained']) {
      const coated = createMaterialLibrary(THREE, { quality: { tier } }).coated('enamel');
      expect(coated.isMeshStandardMaterial).toBe(true);
      expect(coated.isMeshPhysicalMaterial).toBeUndefined();
      // The key is absent, not present-and-zero: the physical shader path is
      // never configured for this material.
      expect(Object.prototype.hasOwnProperty.call(coated, 'clearcoat')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(coated, 'clearcoatRoughness')).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(coated, 'transmission')).toBe(false);
    }
  });

  it('publishes one shader-detail decision per tier', () => {
    expect(
      createMaterialLibrary(THREE, { quality: { tier: 'high' } }).capabilities,
    ).toMatchObject({ transmission: true, clearcoat: true, shaderDetail: 'full' });
    expect(
      createMaterialLibrary(THREE, { quality: { tier: 'balanced' } }).capabilities,
    ).toMatchObject({ transmission: false, clearcoat: false, shaderDetail: 'full' });
    expect(
      createMaterialLibrary(THREE, { quality: { tier: 'constrained' } }).capabilities,
    ).toMatchObject({ transmission: false, clearcoat: false, shaderDetail: 'reduced' });
  });
});

/* ── The production wheel, built through the real scene ────────────────── */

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
    },
    quality: { tier, sparkBudget: 560, particleScale: 1, maxPixelRatio: 1.6 },
    budget: { maxLights: tier === 'high' ? 4 : tier === 'constrained' ? 1 : 2, maxPixelRatio: 1.6 },
    size: { width: 1, height: 1, pixelRatio: 1 },
  };
}

describe('the production wheel and its tier contract', () => {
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

  async function buildScene(tier) {
    surface = {
      kind: 'three',
      stage: makeStage(tier),
      start: vi.fn(),
      stop: vi.fn(),
      render: vi.fn(),
      dispose: vi.fn(),
    };
    const scene = await createLuckyMeterScene({ canvas: document.createElement('canvas') });
    expect(scene).not.toBeNull();
    return scene;
  }

  it('builds every wheel surface from the finish family at the high tier', async () => {
    await buildScene('high');

    const well = surface.stage.scene.getObjectByName('wheel-well');
    expect(well).toBeDefined();
    expect(well.material.isMeshPhysicalMaterial).toBe(true);
    expect(well.material.clearcoat).toBe(WHEEL_FINISHES.well.coated.clearcoat);

    const inlay = surface.stage.scene.getObjectByName('wheel-medallion-inlay');
    expect(inlay).toBeDefined();
    expect(inlay.material.isMeshPhysicalMaterial).toBe(true);
    expect(inlay.material.color.getHex()).toBe(WHEEL_FINISHES.enamel.color);
  });

  it('never compiles the physical material path on the constrained tier', async () => {
    await buildScene('constrained');

    const well = surface.stage.scene.getObjectByName('wheel-well');
    expect(well.material.isMeshStandardMaterial).toBe(true);
    expect(well.material.isMeshPhysicalMaterial).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(well.material, 'clearcoat')).toBe(false);

    const inlay = surface.stage.scene.getObjectByName('wheel-medallion-inlay');
    expect(inlay.material.isMeshStandardMaterial).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(inlay.material, 'clearcoat')).toBe(false);

    // No surface of the wheel may be a physical material at this tier. The
    // vessel and the other instruments are a later phase and are not examined.
    const wheel = surface.stage.scene.getObjectByName('lucky-meter-wheel');
    expect(wheel).toBeDefined();
    const physical = [];
    wheel.traverse((object) => {
      if (object.isMesh && object.material?.isMeshPhysicalMaterial) physical.push(object.name);
    });
    expect(physical).toEqual([]);
  });

  it('compiles a reduced cell shader on the constrained tier only', async () => {
    await buildScene('constrained');
    const constrainedGlass = surface.stage.scene.getObjectByName('chamber-glass-0');
    const constrainedFill = surface.stage.scene.getObjectByName('chamber-liquid-0');

    // The reduced program is a different source, not the full one with effects
    // multiplied by zero.
    expect(constrainedGlass.material.fragmentShader).toContain('LUCKY_METER_REDUCED_DETAIL');
    expect(constrainedFill.material.fragmentShader).toContain('LUCKY_METER_REDUCED_DETAIL');
    for (const path of ['refract(', 'hash21(', 'twinkle']) {
      expect(constrainedGlass.material.fragmentShader).not.toContain(path);
    }
    for (const path of ['hash21(', 'sheenArc', 'cellUv']) {
      expect(constrainedFill.material.fragmentShader).not.toContain(path);
    }

    // A uniform the reduced program does not declare is not created either, so
    // no frame writes an entry Three.js cannot bind.
    expect(constrainedFill.material.uniforms).not.toHaveProperty('uBubbles');
    expect(constrainedGlass.material.uniforms).not.toHaveProperty('uBubbles');

    // The palette is still the wheel's hero at this tier.
    expect(constrainedFill.material.uniforms.uColor.value).toBeInstanceOf(THREE.Color);
  });

  it('builds the replica housing lip from the shared layout', () => {
    const lip = HOUSING_PROFILE.reduce((widest, [radius]) => Math.max(widest, radius), 0);
    expect(lip).toBe(METER_LAYOUT.wheel.lipRadius);
  });

  it('keeps the full cell shader on the balanced and high tiers', async () => {
    for (const tier of ['balanced', 'high']) {
      await buildScene(tier);
      const glass = surface.stage.scene.getObjectByName('chamber-glass-0');
      const fill = surface.stage.scene.getObjectByName('chamber-liquid-0');
      expect(glass.material.fragmentShader).not.toContain('LUCKY_METER_REDUCED_DETAIL');
      expect(glass.material.fragmentShader).toContain('refract(');
      expect(fill.material.fragmentShader).toContain('hash21(');
      // The full program declares the bubbles, so the entry exists and is live.
      expect(fill.material.uniforms.uBubbles.value).toBe(0.45);
    }
  });

  it('carries all 48 palette colours into the fill and the glass at both extreme tiers', async () => {
    for (const tier of ['high', 'constrained']) {
      const scene = await buildScene(tier);
      for (const season of SEASONS) {
        const palette = getPaletteForSeasonKey(season.key);
        scene.setState({ palette });

        for (let index = 0; index < CHAMBER_COUNT; index += 1) {
          const expected = new THREE.Color(EXPECTED_PALETTES[season.key][index]).getHex();
          const liquid = surface.stage.scene.getObjectByName(`chamber-liquid-${index}`);
          const glass = surface.stage.scene.getObjectByName(`chamber-glass-${index}`);
          expect(liquid.material.uniforms.uColor.value.getHex()).toBe(expected);
          expect(glass.material.uniforms.uColor.value.getHex()).toBe(expected);
        }
      }
    }
  });
});

/* ── The Workbench replica stays a development artefact ────────────────── */

describe('the wheel replica', () => {
  const root = path.resolve(__dirname, '..');

  it('offers the three finish studies and resolves a palette for any season', () => {
    expect(WHEEL_STUDY_IDS).toEqual(['classic', 'polished', 'deep']);
    for (const key of Object.keys(EXPECTED_PALETTES)) {
      expect(resolveWheelPalette(key).map((colour) => colour.hex)).toEqual(EXPECTED_PALETTES[key]);
    }
    // An unknown or absent season falls back to the visitor's own palette.
    expect(resolveWheelPalette('not-a-season')).toHaveLength(CHAMBER_COUNT);
    expect(resolveWheelPalette(null)).toHaveLength(CHAMBER_COUNT);

    const classic = studyFinish('classic', 'housing');
    const polished = studyFinish('polished', 'housing');
    expect(classic.roughness).toBeGreaterThan(polished.roughness);
    expect(studyFinish('nope', 'bronze')).toEqual(studyFinish('polished', 'bronze'));
  });

  it('is never imported by the production scene or a visitor route', () => {
    const source = fs.readFileSync(
      path.join(root, 'app/lib/lucky-meter/meter-scene.js'),
      'utf8',
    );
    expect(source).not.toContain('wheel-workbench');

    const workbenchRuntime = fs.readFileSync(
      path.join(root, 'app/lib/graphics/workbench-runtime.js'),
      'utf8',
    );
    expect(workbenchRuntime).toContain('wheel-workbench');

    // The visitor page shell must not reach the sandbox either.
    const meterPage = fs.readFileSync(
      path.join(root, 'app/lucky-meter-client/LuckyMeterClient.js'),
      'utf8',
    );
    expect(meterPage).not.toContain('wheel-workbench');
    expect(meterPage).not.toContain('CreativeWorkbench');
  });
});
