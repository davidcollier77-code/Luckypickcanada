/**
 * The Lucky Meter as one continuous three-dimensional scene.
 *
 * This is the whole physical meter: the struck gold medallion, twelve seasonal
 * chambers, the central decorative maple leaf, the fixed external golden
 * maple-leaf pointer with its curved arm and pouring spout, the receiving glass
 * vessel, the colour stream and the golden transfer beam. There is no SVG
 * artwork in the meter: every physical object is geometry built here.
 *
 * The scene is built through the shared creative toolkit:
 *   - `createCreativeSurface` owns the renderer, adaptive frame loop, reduced
 *     motion, context loss and teardown.
 *   - `createMaterialLibrary` supplies the gold preset.
 *   - `createLightRig` supplies the tiered lights.
 *   - `createParticleField` supplies the bounded gold dust.
 *
 * Three.js is never imported here; the runtime loads it on demand. The central
 * and pointer leaves reuse the existing procedural maple-leaf silhouette from
 * `gpu-geometry.js`, so the shape is authored once.
 *
 * Only the wheel moves. The pointer is fixed at 7:30 and never rotates. The
 * selected chamber drains into the vessel and the vessel remains full; the
 * beam then carries the number to its display.
 */

import { buildMapleLeafGeometry } from '../gpu-geometry.js';
import { getRenderQuality } from '../graphics-capabilities.js';
import { createCreativeSurface } from '../graphics/runtime.js';
import {
  RECEPTACLE_FINISHES,
  createMaterialLibrary,
} from '../graphics/materials.js';
import { createLightRig } from '../graphics/lighting.js';
import { createParticleField } from '../graphics/particles.js';
import {
  CAMERA_FOV,
  CHAMBER_COUNT,
  CHAMBER_CUP,
  CHAMBER_DEGREES,
  METER_LAYOUT,
  POINTER_ANGLE_DEGREES,
  WELL_RADIUS,
  numberTransferPath,
  sampleNumberPath,
  stageFraming,
} from './meter-layout.js';
import { getPaletteForDate } from './sparks-and-seasonal-colours.js';
import {
  CANADIAN_MAPLE_OUTLINE,
  MEDALLION_BLADE,
  MEDALLION_ENAMEL,
  MEDALLION_FLIP_END,
  MEDALLION_VEIN,
  medallionFlip,
  medallionVeinTargets,
} from './medallion.js';
import {
  NUMBER_GLYPH_LAYOUT,
  NUMBER_TOKEN,
  NUMBER_TOKEN_NUMERAL_Z,
  numberTokenPresence,
} from './number-token.js';
import { TRANSFER_BEAM, transferBeamPresence } from './transfer-beam.js';
import { dampPerFrame, frameDelta } from './motion-time.js';

// Read the host window through globalThis: bundlers may fold a free
// `typeof window` in browser-targeted worker chunks, but this worker has no
// window and must take the worker-safe path.
const hostWindow = globalThis.window || null;

/**
 * The selected-hue vessel tuning, shared with the Creative Workbench replica.
 * The values are HSL offsets from the reading's colour; the deep crystal tints
 * also carry a multiplicative darkening so linear-light dark colours survive.
 */
export const VESSEL_COLOUR_TUNING = Object.freeze({
  liquid: Object.freeze({ saturation: 0.12, lightness: 0.04 }),
  surface: Object.freeze({ saturation: -0.02, lightness: 0.06, opacity: 0.46 }),
  meniscus: Object.freeze({
    saturation: -0.03,
    lightness: 0.08,
    opacity: 0.72,
  }),
  sheen: Object.freeze({ saturation: 0.05, lightness: 0.1, opacity: 0.28 }),
  glass: Object.freeze({
    saturation: 0.02,
    lightness: 0.14,
    deepSaturation: 0.08,
    deepScale: 0.62,
  }),
  rim: Object.freeze({
    saturation: 0.02,
    lightness: 0.2,
    deepSaturation: 0.08,
    deepScale: 0.78,
  }),
  edge: Object.freeze({ saturation: -0.1, lightness: 0.28 }),
  rimLight: Object.freeze({
    saturation: -0.1,
    lightness: 0.16,
    baseIntensity: 0.34,
    fillLift: 0.22,
  }),
  liquidLight: Object.freeze({ baseIntensity: 0.12, fillLift: 1 }),
});
import {
  SPARK_DUST_BLEND_PER_FRAME,
  SPARK_DUST_REST_SIZE,
  SPARK_DUST_SETTLE_HOLD_SECONDS,
  SPARK_DUST_WRITING_CSS_PX,
  sparkDustPose,
  sparkDustSizeForCssPixels,
} from './spark-writing-dust.js';
// The workbench's four-band tuning is one seam for the whole creative layer,
// so the meter reuses the finale's bands, default and clamp instead of
// keeping a second copy that could drift.
import { normalizeTuning } from './sky-audio-scene.js';

/**
 * The authored empty-vessel light definitions and placement tuning. The
 * Creative Workbench replica starts from the same values, so an empty preview
 * bowl is as neutral as the visitor's bowl before its liquid arrives and both
 * scenes move their lights with the same fill.
 */
export const VESSEL_AUTHORED_LIGHTS = Object.freeze({
  liquid: Object.freeze({
    color: 0xa65e3b,
    intensity: 0.2,
    distance: 2.4,
    decay: 2,
    offset: Object.freeze({ x: 0, y: 0.12, z: 0.16 }),
    fillFollow: 0.65,
  }),
  rim: Object.freeze({
    color: 0xbfe8ff,
    intensity: 0.6,
    distance: 2.2,
    decay: 2,
    offset: Object.freeze({ x: -0.2, y: -0.02, z: 0.35 }),
  }),
});

/**
 * Blends a vessel colour from its authored empty finish toward the selected
 * hue with the liquid's fill. Shared with the Creative Workbench replica so the
 * preview reveals its colour at the same moment as the visitor's bowl.
 * `scratch` is a preallocated color: the helper allocates nothing per frame.
 */
export function blendVesselColour(
  target,
  scratch,
  authored,
  selected,
  reveal,
  saturation = 0,
  lightness = 0,
  scale = 1,
) {
  scratch.copy(selected).offsetHSL(0, saturation, lightness);
  if (scale !== 1) scratch.multiplyScalar(scale);
  const amount = clamp01(reveal);
  target.copy(authored);
  return amount > 0 ? target.lerp(scratch, amount) : target;
}

/**
 * Blends a vessel light intensity from its authored value to the fill-lit
 * value. A zero fill keeps the authored light exactly.
 */
export function blendVesselIntensity(
  authored,
  baseIntensity,
  fillLift,
  reveal,
) {
  const amount = clamp01(reveal);
  return authored + (baseIntensity + amount * fillLift - authored) * amount;
}

const DEG2RAD = Math.PI / 180;
// How far each sound response travels on its 3D tier: the high tier stays exact,
// the balanced response is a little fuller and the constrained one smaller and
// cheaper, with no extra node, binding or shader work on any tier.
const REACTIVE_TIER_SCALE = Object.freeze({
  high: 1,
  balanced: 0.82,
  constrained: 0.62,
});
// The compartment's liquid surface, measured from the cell centre. It scales
// with the cell during a drain so the cut edge stays with the shrinking block.
const CHAMBER_LIQUID_LEVEL = 0.078;

/**
 * The crystal bowl's outer wall: a deep, flared cup rather than a shallow dish,
 * so a full bowl reads as a filled vessel with a real liquid column.
 */
const BOWL_PROFILE = Object.freeze([
  [0.0, 0.0],
  [0.13, 0.0],
  [0.16, 0.025],
  [0.19, 0.05],
  [0.33, 0.13],
  [0.45, 0.24],
  [0.53, 0.35],
  [0.57, 0.41],
  [METER_LAYOUT.vessel.radius, METER_LAYOUT.vessel.height],
]);

/** Real crystal thickness, in world units, and the solid floor it stands on. */
const BOWL_WALL = 0.036;
const BOWL_FLOOR = 0.058;

/**
 * The bowl's closed cross-section, revolved once into a solid vessel: outer
 * wall, a rounded rim, the inner wall and the floor. One closed profile gives
 * real wall thickness, a visible rim and depth behind the glass, without a
 * second transparent shell or an extra render pass.
 */
const BOWL_SHELL_PROFILE = Object.freeze([
  ...BOWL_PROFILE,
  [0.598, 0.449],
  [0.578, 0.454],
  [0.566, 0.447],
  // The inner wall descends at the outer radius minus the wall thickness, so
  // the two surfaces never touch and the liquid column stays inside the glass.
  [0.549, 0.425],
  [0.494, 0.35],
  [0.414, 0.24],
  [0.3176, 0.152],
  [0.224, 0.09],
  [0.1785, 0.064],
  [0.06, BOWL_FLOOR],
  [0.0, BOWL_FLOOR],
]);

/** The outer wall radius at a local height, by interpolating the profile. */
function bowlOuterRadiusAt(y) {
  const height = METER_LAYOUT.vessel.height;
  const level = Math.max(0, Math.min(height, Number(y) || 0));
  for (let index = 1; index < BOWL_PROFILE.length; index += 1) {
    const [x1, y1] = BOWL_PROFILE[index];
    const [x0, y0] = BOWL_PROFILE[index - 1];
    if (level <= y1) {
      const span = y1 - y0 || 1;
      const t = Math.max(0, Math.min(1, (level - y0) / span));
      return x0 + (x1 - x0) * t;
    }
  }
  return METER_LAYOUT.vessel.radius;
}

/**
 * The bowl's inner wall radius at a local height. The liquid is revolved from
 * this radius, so it stays exactly inside the glass at every level instead of
 * ballooning past the flare near the foot or poking through the wall.
 */
function bowlInnerRadiusAt(y) {
  return Math.max(0.02, bowlOuterRadiusAt(y) - BOWL_WALL);
}

/** The liquid's own band inside the bowl, shared by the body and its surface. */
const BOWL_LIQUID_BASE = METER_LAYOUT.vessel.liquidFloor;
const BOWL_LIQUID_TOP = METER_LAYOUT.vessel.liquidTop;
const BOWL_LIQUID_INSET = METER_LAYOUT.vessel.liquidInset;

/** The moment the idle scene stops rendering; a state change wakes it. */
const IDLE_STOP_SECONDS = 4;
const FINISHED_STOP_SECONDS = 1.25;

/**
 * The resting size of the central maple relief. It leaves room for the laurel
 * wreath and the turned rings that frame it inside the well.
 */
const MEDALLION_SCALE = 0.455;

/** A no-op when the Performance API is unavailable; never throws. */
function mark(name) {
  try {
    performance.mark(name);
  } catch {
    // Diagnostics are optional.
  }
}

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

/** Screen angle (0° = 12 o'clock, clockwise) to a Three.js math angle. */
function toMathAngle(screenDegrees) {
  return (90 - screenDegrees) * DEG2RAD;
}

/** A rounded rectangle as a THREE.Shape, used by the plaque and the token. */
function roundedRectShape(THREE, width, height, radius) {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const corner = Math.min(radius, halfWidth, halfHeight);
  const shape = new THREE.Shape();
  shape.moveTo(-halfWidth + corner, -halfHeight);
  shape.lineTo(halfWidth - corner, -halfHeight);
  shape.quadraticCurveTo(
    halfWidth,
    -halfHeight,
    halfWidth,
    -halfHeight + corner,
  );
  shape.lineTo(halfWidth, halfHeight - corner);
  shape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - corner, halfHeight);
  shape.lineTo(-halfWidth + corner, halfHeight);
  shape.quadraticCurveTo(
    -halfWidth,
    halfHeight,
    -halfWidth,
    halfHeight - corner,
  );
  shape.lineTo(-halfWidth, -halfHeight + corner);
  shape.quadraticCurveTo(
    -halfWidth,
    -halfHeight,
    -halfWidth + corner,
    -halfHeight,
  );
  return shape;
}

/**
 * One compartment's wedge: two radial edges and two arcs with rounded corners,
 * which is the cell shape the reference uses around its wheel. Angles follow
 * screen convention (0° is 12 o'clock, clockwise positive).
 */
function chamberWedgePath(
  path,
  { angle, inner, outer, halfAngle, corner = 0.028 },
) {
  const polar = (radius, offset) => [
    Math.sin(angle + offset) * radius,
    Math.cos(angle + offset) * radius,
  ];
  const corners = [
    polar(inner, -halfAngle),
    polar(outer, -halfAngle),
    polar(outer, halfAngle),
    polar(inner, halfAngle),
  ];
  const eased = corners.map((point, index) => {
    const previous = corners[(index + corners.length - 1) % corners.length];
    const next = corners[(index + 1) % corners.length];
    const towards = (from, to) => {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const length = Math.hypot(dx, dy) || 1;
      return [
        from[0] + (dx / length) * corner,
        from[1] + (dy / length) * corner,
      ];
    };
    return {
      point,
      entry: towards(point, previous),
      exit: towards(point, next),
    };
  });

  path.moveTo(eased[0].exit[0], eased[0].exit[1]);
  for (let index = 1; index <= eased.length; index += 1) {
    const current = eased[index % eased.length];
    path.lineTo(current.entry[0], current.entry[1]);
    path.quadraticCurveTo(
      current.point[0],
      current.point[1],
      current.exit[0],
      current.exit[1],
    );
  }
  path.closePath();
  return path;
}

/**
 * The small procedural textures need a 2D canvas. On the page they use a DOM
 * canvas, exactly as before; in the card's OffscreenCanvas worker there is no
 * DOM, so the same drawing runs on an OffscreenCanvas instead.
 */
function createTextureCanvas(width, height) {
  if (
    typeof document !== 'undefined' &&
    typeof document.createElement === 'function'
  ) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas === 'function') {
    return new OffscreenCanvas(width, height);
  }
  return null;
}

const BANNER_TEXT_OPTIONS = Object.freeze({
  width: 1024,
  height: 200,
  fontSize: 138,
  spacing: 2,
});

function drawEngravingCanvas(canvas, text, options = {}) {
  const width = canvas.width;
  const height = canvas.height;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.clearRect(0, 0, width, height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `${options.weight ?? 700} ${options.fontSize ?? 64}px ${
    options.font ?? '"Cinzel", "Playfair Display", Georgia, serif'
  }`;
  const spacing = options.spacing ?? 0;
  const glow = context.createLinearGradient(0, height * 0.2, 0, height * 0.8);
  glow.addColorStop(0, options.light ?? '#fffdf0');
  glow.addColorStop(0.45, options.mid ?? '#ffe9b8');
  glow.addColorStop(1, options.deep ?? '#c07f24');
  context.strokeStyle = 'rgba(36, 12, 3, 0.9)';
  context.lineWidth = options.outline ?? 6;
  if (spacing === 0) {
    context.strokeText(text, width / 2, height / 2);
    context.fillStyle = glow;
    context.fillText(text, width / 2, height / 2);
  } else {
    const characters = Array.from(text);
    const widths = characters.map(
      (character) => context.measureText(character).width,
    );
    const total =
      widths.reduce((sum, value) => sum + value, 0) +
      spacing * (characters.length - 1);
    let cursor = width / 2 - total / 2;
    for (let index = 0; index < characters.length; index += 1) {
      const x = cursor + widths[index] / 2;
      context.strokeText(characters[index], x, height / 2);
      context.fillStyle = glow;
      context.fillText(characters[index], x, height / 2);
      cursor += widths[index] + spacing;
    }
  }
  return true;
}

function createEngravingCanvas(text, options = {}) {
  const width = options.width ?? 512;
  const height = options.height ?? 128;
  const canvas = createTextureCanvas(width, height);
  if (!canvas) return null;
  return drawEngravingCanvas(canvas, text, options) ? canvas : null;
}

/**
 * A gold-on-transparent lettering texture, used for the banner, the plaque
 * header and the colour bar. One canvas per string, cached by the caller.
 */
function makeEngravingTexture(THREE, text, options = {}) {
  const canvas = createEngravingCanvas(text, options);
  if (!canvas) return null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Renders the production "Lucky Meter" banner lettering on a DOM canvas with
 * the already-loaded production font. The card's worker path transfers this
 * drawing as a bitmap so the worker needs neither the DOM nor a second font
 * load, while the lettering stays identical to the live scene's banner.
 *
 * @returns {HTMLCanvasElement|null}
 */
export function createBannerEngravingCanvas() {
  if (
    typeof document === 'undefined' ||
    typeof document.createElement !== 'function'
  ) {
    return null;
  }
  return createEngravingCanvas('Lucky Meter', BANNER_TEXT_OPTIONS);
}

/**
 * Builds the banner's texture from the transferred production lettering
 * bitmap. The bitmap is baked upright for WebGL (imageOrientation flipY), so
 * Three.js must not flip it again.
 */
function makeBannerBitmapTexture(THREE, bitmap) {
  if (!bitmap) return null;
  const texture = new THREE.Texture(bitmap);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

/** A tiny 2D canvas gradient for contact shadows and glows. */
function radialTexture(THREE, stops) {
  const canvas = createTextureCanvas(256, 256);
  if (!canvas) return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createRadialGradient(128, 128, 2, 128, 128, 128);
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A soft horizontal band used by the transfer's ribbons: opaque in the middle,
 * transparent at both edges, so the light path has no hard cut-out.
 */
function beamRibbonTexture(THREE) {
  const canvas = createTextureCanvas(64, 8);
  if (!canvas) return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createLinearGradient(0, 0, 64, 0);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
  gradient.addColorStop(0.32, 'rgba(255, 255, 255, 0.55)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.68, 'rgba(255, 255, 255, 0.55)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 8);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a flat ribbon through the number's own transfer path.
 *
 * The ribbon samples `sampleNumberPath` directly, so its leading edge lands on
 * the token's exact position when it is drawn to the transfer's progress. Two
 * triangles per sample keep the path one cheap draw call; the width is the
 * only thing that changes between the glow and the core.
 */
function beamRibbonGeometry(THREE, points, width, samples) {
  const count = Math.max(2, Math.round(samples) || TRANSFER_BEAM.samples);
  const positions = [];
  const uvs = [];
  const indices = [];
  const half = Math.max(0.001, Number(width) || 0.01) / 2;
  for (let index = 0; index <= count; index += 1) {
    const t = index / count;
    const point = sampleNumberPath(points, t);
    const before = sampleNumberPath(points, Math.max(0, t - 1 / count));
    const after = sampleNumberPath(points, Math.min(1, t + 1 / count));
    let tx = after.x - before.x;
    let ty = after.y - before.y;
    const length = Math.hypot(tx, ty) || 1;
    tx /= length;
    ty /= length;
    const nx = -ty;
    const ny = tx;
    positions.push(
      point.x + nx * half,
      point.y + ny * half,
      point.z + 0.012,
      point.x - nx * half,
      point.y - ny * half,
      point.z + 0.012,
    );
    uvs.push(0, t, 1, t);
    if (index < count) {
      const first = index * 2;
      indices.push(
        first,
        first + 1,
        first + 2,
        first + 1,
        first + 3,
        first + 2,
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The small environment the gold and glass reflect.
 *
 * A dark room with warm strip lights and a cool sky band is enough for real
 * highlights; generating it once through PMREM costs one short frame and no
 * network request.
 */
function createEnvironment(THREE, renderer, artwork) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  let generator;
  try {
    generator = new THREE.PMREMGenerator(renderer);
    const scene = new THREE.Scene();

    const room = new THREE.Mesh(
      new THREE.SphereGeometry(24, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x081120, side: THREE.BackSide }),
    );
    scene.add(room);

    const addPanel = (colour, width, height, position) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ color: colour }),
      );
      panel.position.set(position[0], position[1], position[2]);
      panel.lookAt(0, 0.6, 0);
      scene.add(panel);
    };

    // Deep, saturated studio panels. A broad white card washes polished metal
    // toward one flat colour once the PMREM blur spreads it across the sphere,
    // so the soft fill sources are kept warm and mid-bright, the floor and sky
    // stay dark, and only narrow strips are very bright. The contrast between
    // those sources is what gives the gold crisp highlights and dark reflections
    // instead of a pale, even sheen.
    addPanel(0x8a6a3f, 5.2, 4.2, [-1.2, 2.0, 8.0]);
    addPanel(0x4a2c0c, 5.0, 3.2, [0.4, -2.8, 4.0]);
    addPanel(0x3e6fae, 8.0, 4.0, [0, 5.8, -5.0]);
    addPanel(0x35557a, 2.8, 3.6, [3.8, 0.4, 6.2]);
    addPanel(0xc9a05a, 2.4, 1.4, [-0.6, 0.8, 7.2]);
    addPanel(0x9fc6ff, 1.6, 1.2, [-3.2, -1.0, 5.8]);
    // Narrow, very bright strips. A wide panel only lifts the whole gold face;
    // a strip leaves a hard travelling highlight along the rolled edges and the
    // machined bands, which is what separates polished metal from flat colour.
    addPanel(0xfff8e8, 0.28, 9, [-3.6, 2.4, 6.2]);
    addPanel(0xffe6b4, 0.2, 7, [4.4, 1.0, 5.6]);
    addPanel(0xe6f4ff, 0.16, 6, [-0.4, -1.8, 6.6]);
    addPanel(0xfff4dc, 3.2, 0.28, [0.6, 5.6, 3.8]);

    // The supplied artwork as a soft-box: its gold, red enamel and seasonal
    // glass become the highlights travelling across the instrument's metal and
    // crystal, so the rendered object reflects its own design language. It is
    // kept dim so it adds colour to reflections without bleaching the gold.
    if (artwork) {
      const artworkPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 16),
        new THREE.MeshBasicMaterial({
          map: artwork,
          color: 0x3c3c3c,
          toneMapped: false,
        }),
      );
      artworkPanel.position.set(-1.0, 0.8, 9.6);
      artworkPanel.lookAt(0, 0.6, 0);
      scene.add(artworkPanel);
    }

    const target = generator.fromScene(scene, 0.03, 0.1, 60);
    room.geometry.dispose();
    room.material.dispose();
    scene.traverse((object) => {
      if (object.isMesh && object !== room) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    return { texture: target.texture, dispose: () => target.dispose() };
  } catch {
    return null;
  } finally {
    try {
      generator?.dispose();
    } catch {
      // A failed environment only costs some reflection quality.
    }
  }
}

/** Builds a Three.js BufferGeometry from the shared maple-leaf arrays. */
function mapleLeafGeometry(THREE, options) {
  const mesh = buildMapleLeafGeometry(options);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(mesh.positions, 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(mesh.normals, 3),
  );
  // BufferGeometry.setIndex only wraps plain arrays; a typed array must arrive
  // as a BufferAttribute or the index buffer uploads with no array.
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * A broad, five-lobed maple blade for the fixed pointer. The shared stamped
 * medallion silhouette has long horizontal spikes that read as a star at phone
 * size; this outline keeps the lobes as wedges and a short stem that meets the
 * socket without crossing the selected chamber.
 */
function buildPointerLeafGeometry(THREE) {
  const rightHalf = [
    [0.0, 0.95],
    [0.18, 0.56],
    [0.44, 0.66],
    [0.39, 0.34],
    [0.76, 0.22],
    [0.5, -0.02],
    [0.56, -0.3],
    [0.25, -0.26],
    [0.3, -0.5],
    [0.1, -0.38],
    [0.075, -0.64],
    [0.0, -0.66],
  ];
  const outline = [...rightHalf];
  for (let index = rightHalf.length - 2; index >= 1; index -= 1) {
    const point = rightHalf[index];
    outline.push([-point[0], point[1]]);
  }

  const shape = new THREE.Shape();
  shape.moveTo(outline[0][0], outline[0][1]);
  for (const [x, y] of outline.slice(1)) shape.lineTo(x, y);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geometry.translate(0, 0, -0.05);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The constrained tier's cell fill.
 *
 * This is the reduced program the wheel compiles below the high and balanced
 * tiers: the palette block, its depth gradient, its internal glow and its liquid
 * line, with none of the bubble, refraction or sheen paths present in the source
 * at all. Declaring a costlier effect here and disabling it with a uniform would
 * still compile and link it on the device that can least afford it.
 */
const FILL_FRAGMENT_REDUCED = `
  // LUCKY_METER_REDUCED_DETAIL
  uniform vec3 uColor;
  uniform float uLevel;
  uniform float uOpacity;
  uniform float uClip;
  uniform float uDeepen;
  uniform float uGlow;
  uniform float uSurface;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;
  varying float vLocalY;
  varying vec2 vCell;

  void main() {
    if (uClip > 0.5 && vLocalY > uLevel) discard;
    vec3 normal = normalize(vNormalView);
    vec3 view = normalize(vViewDirection);
    vec3 lightA = normalize(vec3(-0.34, 0.5, 0.95));
    float diffuse = max(dot(normal, lightA), 0.0);
    float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 2.0);
    float depth = clamp(vLocalY / max(uLevel, 0.0001), 0.0, 1.0);

    // The seasonal colour stays the hero: it deepens toward the shaded foot and
    // lifts toward the lit top, gaining a warm internal glow instead of washing
    // out toward white. The same rich base range as the full shader keeps the
    // constrained tier's jewel tones saturated.
    vec3 colour = mix(uColor * 0.62, uColor * 1.14, pow(depth, 1.15));
    colour *= 0.9 + 0.22 * diffuse;
    colour += uColor * (0.04 + 0.14 * uGlow) * (0.3 + 0.7 * depth);
    colour *= 1.0 - fresnel * 0.34;

    // The liquid level is the cell's readable surface, so it stays even here.
    float surfaceY = uLevel - clamp(uLevel * 0.16, 0.012, 0.05);
    float line = smoothstep(0.03, 0.0, abs(vLocalY - surfaceY)) * uSurface;
    colour += mix(uColor, vec3(1.0), 0.75) * line * 0.5;

    if (uDeepen > 0.5) {
      colour *= mix(0.72, 1.0, depth);
    }
    gl_FragColor = vec4(colour, uOpacity);
    #include <colorspace_fragment>
  }
`;

/**
 * The constrained tier's cell glass.
 *
 * A thin tinted skin with a Fresnel lift and one hard highlight. The refracted
 * sky pick-up, the screen-space dome sheen and the facet twinkle are absent from
 * this source rather than present and switched off.
 */
const GLASS_FRAGMENT_REDUCED = `
  // LUCKY_METER_REDUCED_DETAIL
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;
  varying vec2 vCell;

  void main() {
    vec3 normal = normalize(vNormalView);
    vec3 view = normalize(vViewDirection);
    float facing = abs(dot(normal, view));
    float fresnel = pow(1.0 - facing, 2.4);
    vec3 lightA = normalize(vec3(-0.42, 0.55, 0.95));
    float specularA = pow(max(dot(normal, normalize(lightA + view)), 0.0), 78.0);

    // The seasonal hue stays dominant face-on; only the rounded rim and the
    // strike are allowed to whiten it.
    vec3 colour = uColor * (0.72 + 0.12 * (1.0 - facing)) + uColor * fresnel * 0.2;
    colour += vec3(1.0, 0.98, 0.92) * specularA * 0.42;

    float alpha = (0.03 + fresnel * 0.2 + specularA * 0.32) * uOpacity;
    gl_FragColor = vec4(colour, clamp(alpha, 0.0, 0.36));
    #include <colorspace_fragment>
  }
`;

/**
 * The selected chamber's enamel. A horizontal wheel-space level cuts only that
 * chamber as it drains; the gold frame and floor are untouched. The two-lobe
 * specular and Fresnel edge keep the seasonal colours saturated instead of
 * washing them toward white.
 *
 * @param {'full'|'reduced'} [detail] The tier's shader detail; `reduced` compiles
 *   the lean program above.
 */
function createFillMaterial(THREE, colourHex, detail = 'full') {
  const reduced = detail === 'reduced';
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colourHex) },
      uLevel: { value: 10 },
      uOpacity: { value: 1 },
      // 1 cuts the mesh above the level (the bowl's liquid); 0 fills the whole
      // face and draws the level as a line (the glazed compartments).
      uClip: { value: 1 },
      // Optional depth gradient: the bowl's liquid is deeper than one visible
      // wall, so it darkens toward the floor and brightens near the surface.
      uDeepen: { value: 0 },
      // Internal illumination. Zero for the bowl's liquid (which is lit by its
      // own point light), one for the back-lit glass compartments.
      uGlow: { value: 0 },
      // Suspended micro-bubbles and a bright cut edge, both compartment-only.
      // The reduced program declares no bubbles, so the entry is not created
      // there at all rather than left unbound in the uniforms map.
      ...(reduced ? {} : { uBubbles: { value: 0 } }),
      uSurface: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying float vLocalY;
      varying vec2 vUv;
      varying vec2 vCell;

      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDirection = normalize(-viewPosition.xyz);
        // Screen-vertical, measured from the object's own centre. Liquid
        // settles level in the visitor's frame, so a cell on the wheel's side
        // draws its surface horizontally rather than radially.
        vLocalY = viewPosition.y - (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).y;
        // The cell's own face coordinates, in screen space, so a glass sheen can
        // be drawn exactly where a curved surface would catch the light.
        vCell = (viewPosition.xy - (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy) /
          vec2(0.19, 0.22);
        vUv = uv;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: reduced
      ? FILL_FRAGMENT_REDUCED
      : `
      uniform vec3 uColor;
      uniform float uLevel;
      uniform float uOpacity;
      uniform float uClip;
      uniform float uDeepen;
      uniform float uGlow;
      uniform float uBubbles;
      uniform float uSurface;
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying float vLocalY;
      varying vec2 vUv;
      varying vec2 vCell;

      float hash21(vec2 value) {
        vec2 seeded = fract(value * vec2(123.34, 456.21));
        seeded += dot(seeded, seeded + 45.32);
        return fract(seeded.x * seeded.y);
      }

      void main() {
        if (uClip > 0.5 && vLocalY > uLevel) discard;
        vec3 normal = normalize(vNormalView);
        vec3 view = normalize(vViewDirection);
        vec3 lightA = normalize(vec3(-0.34, 0.5, 0.95));
        vec3 lightB = normalize(vec3(0.62, 0.28, 0.9));
        float diffuse = max(dot(normal, lightA), 0.0);
        float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 2.0);
        float specularA = pow(max(dot(normal, normalize(lightA + view)), 0.0), 26.0);
        float specularB = pow(max(dot(normal, normalize(lightB + view)), 0.0), 92.0);

        // Enamel depth: the colour deepens in the block's shadowed lower half
        // and lifts toward the light at the top, without leaving the palette.
        float depth = clamp(vLocalY / max(uLevel, 0.0001), 0.0, 1.0);
        // The seasonal colour is the hero: the block keeps its own hue, deepens
        // toward the shaded foot and lifts toward the lit top, and gains a warm
        // internal glow instead of washing out toward white. The base range is
        // kept rich rather than lifted, so the face keeps the palette's saturation
        // once the glass layer sits over it.
        vec3 colour = mix(uColor * 0.62, uColor * 1.14, pow(depth, 1.15));
        colour *= 0.9 + 0.22 * diffuse;
        colour += uColor * (0.04 + 0.14 * uGlow) * (0.3 + 0.7 * depth);
        // A thick glass wall deepens toward its outline; the thin skin over the
        // top face picks up a bright sheen instead.
        colour *= 1.0 - fresnel * 0.34;
        colour += mix(uColor, vec3(1.0), 0.18) * fresnel * 0.1;
        colour += vec3(1.0, 0.97, 0.9) * specularA * 0.1;
        colour += vec3(1.0) * specularB * 0.26;

        // Suspended micro-bubbles below the surface: a filled glass bead with a
        // brighter rim, drawn as one hashed cell, drifting slowly upward.
        float surfaceY = uLevel - clamp(uLevel * 0.16, 0.012, 0.05);
        if (uBubbles > 0.001 && vLocalY < surfaceY) {
          vec2 cellUv = vec2(vUv.x * 7.0, vUv.y * 13.0 + uTime * 0.1);
          vec2 cell = floor(cellUv);
          vec2 local = (fract(cellUv) - vec2(0.5, 0.45)) * vec2(1.0, 1.12);
          float radius = 0.09 + hash21(cell) * 0.1;
          float distanceToCentre = length(local);
          // GLSL smoothstep is only defined for edge0 < edge1, so each edge is
          // written low-to-high: the bead fills from the centre outwards and the
          // ring is the annulus just inside the bead's rim.
          float bead = 1.0 - smoothstep(radius * 0.35, radius, distanceToCentre);
          float ring = smoothstep(radius * 0.52, radius * 0.84, distanceToCentre) -
            smoothstep(radius * 0.84, radius, distanceToCentre);
          colour += mix(uColor, vec3(1.0), 0.8) * (bead * 0.3 + ring * 0.28) * uBubbles;
        }

        // The liquid level itself: a bright meniscus line just under the cut,
        // with a soft sheen hanging beneath it.
        float line = smoothstep(0.03, 0.0, abs(vLocalY - surfaceY)) * uSurface;
        float sheen = smoothstep(surfaceY - 0.075, surfaceY, vLocalY) *
          step(vLocalY, surfaceY) * uSurface;
        colour += mix(uColor, vec3(1.0), 0.75) * line * 0.5;
        colour += mix(uColor, vec3(1.0), 0.4) * sheen * 0.12;

        // Glass: a broad curved reflection near the top of the cell and a foot
        // that darkens where the block thickens at its base. Both are shaded on
        // top of the seasonal colour and never shift its hue.
        if (uSurface > 0.5) {
          float sheenArc = smoothstep(
            0.62,
            0.0,
            length((vCell - vec2(-0.1, 0.52)) / vec2(0.86, 0.4))
          );
          colour += vec3(1.0, 0.985, 0.95) * sheenArc * 0.14;
          float glint = smoothstep(
            0.6,
            0.0,
            length((vCell - vec2(0.3, 0.46)) / vec2(0.32, 0.18))
          );
          colour += vec3(1.0) * glint * 0.18;
          float foot = smoothstep(-0.05, -0.98, vCell.y);
          colour *= 1.0 - foot * 0.42;
        }

        if (uDeepen > 0.5) {
          colour *= mix(0.72, 1.0, depth);
        }
        gl_FragColor = vec4(colour, uOpacity);
        #include <colorspace_fragment>
      }
    `,
    transparent: false,
    side: THREE.DoubleSide,
  });
}

/**
 * The constrained tier's vessel crystal.
 *
 * The palette tint, the depth body, the inner wall and the hard highlights
 * remain; the refracted sky, the diamond lattice and its twinkle are absent from
 * this source rather than present and switched off. Declaring a costlier effect
 * here and disabling it with a uniform would still compile and link it on the
 * device that can least afford it.
 */
const CRYSTAL_FRAGMENT_REDUCED = `
  // LUCKY_METER_REDUCED_DETAIL
  uniform vec3 uTint;
  uniform vec3 uTintDeep;
  uniform float uBrightness;
  uniform float uAlpha;
  uniform float uBodyGradient;
  varying vec3 vNormalView;
  varying vec3 vViewDirection;
  varying float vHeight;
  varying float vInner;

  void main() {
    vec3 normal = normalize(vNormalView);
    vec3 view = normalize(vViewDirection);
    float facing = abs(dot(normal, view));
    float fresnel = pow(1.0 - facing, 2.6);
    vec3 lightA = normalize(vec3(-0.45, 0.55, 0.9));
    vec3 lightB = normalize(vec3(0.55, 0.25, 0.95));
    float specularA = pow(max(dot(normal, normalize(lightA + view)), 0.0), 90.0);
    float specularB = pow(max(dot(normal, normalize(lightB + view)), 0.0), 26.0);

    // The thick wall keeps its cool cast, strongest where it is deepest, and
    // the inner wall stays darker where the glass doubles through the column.
    float body = 1.0 - clamp(vHeight, 0.0, 1.0);
    float innerWall = 1.0 - smoothstep(-0.08, 0.08, vInner);
    vec3 colour = uTint * (0.34 + 0.4 * specularB);
    colour += vec3(1.0, 0.97, 0.88) * specularA * 0.95;
    colour += uTintDeep * fresnel * 0.34;
    colour += uTintDeep * body * body * 0.3 * uBodyGradient;
    colour *= mix(1.0, 0.72, innerWall * 0.9 * uBodyGradient);
    colour += uTintDeep * innerWall * 0.05;

    // A solid block of glass, not a film: the body carries visible mass and
    // thickens toward the base where the wall is deepest.
    float alpha = 0.2 + fresnel * 0.4 + specularA * 0.3 + specularB * 0.05;
    alpha += body * 0.16 * uBodyGradient;
    alpha *= uAlpha;
    alpha *= mix(1.0, 1.18, innerWall * uBodyGradient);
    gl_FragColor = vec4(colour * uBrightness, clamp(alpha, 0.0, 0.82));
    #include <colorspace_fragment>
  }
`;

/**
 * Clear faceted crystal: nearly invisible face-on, bright where a cut facet
 * turns away from the camera. This fakes refraction with a Fresnel alpha and a
 * hard specular glint, so the bowl stays legible without a transmission pass.
 *
 * @param {'full'|'reduced'} [detail] The tier's shader detail; `reduced`
 *   compiles the lean source above.
 */
export function createCrystalMaterial(THREE, options = {}, detail = 'full') {
  const reduced = detail === 'reduced';
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(options.tint ?? 0xdffcff) },
      uTintDeep: { value: new THREE.Color(options.deepTint ?? 0x9fc6ff) },
      // 1 turns the smooth lathe into flat diamond-cut plates by quantising the
      // view-space normal; the geometry cost stays at one shell.
      uFacet: { value: options.facet === false ? 0 : 1 },
      uFacetCount: {
        value: Number.isFinite(options.facets) ? options.facets : 5.5,
      },
      uBrightness: {
        value: Number.isFinite(options.brightness) ? options.brightness : 1,
      },
      uAlpha: {
        value: Number.isFinite(options.alphaScale) ? options.alphaScale : 1,
      },
      // The base-thickness gradient reads `uv.y`, which only means "bottom to
      // top" on a lathe shell. A torus wraps `uv.y` around the tube, so the rim
      // opts out and keeps one continuous alpha around its section.
      uBodyGradient: { value: options.bodyGradient === true ? 1 : 0 },
      // The closed bowl shell measures depth from its own height, not from the
      // uv that runs through the rim.
      uHeight: {
        value: Number.isFinite(options.height)
          ? options.height
          : METER_LAYOUT.vessel.height,
      },
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uHeight;
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying vec2 vUv;
      varying float vHeight;
      varying float vInner;

      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDirection = normalize(-viewPosition.xyz);
        vUv = uv;
        vHeight = clamp(position.y / max(uHeight, 0.0001), 0.0, 1.0);
        float radial = length(position.xz);
        // +1 on the outer wall, -1 on the inner wall, ~0 across the rim. The
        // closed shell's floor triangles face straight up, so their normal.xz
        // is zero; normalising that would hand the fragment stage a NaN.
        vec2 radialNormal = normal.xz;
        float normalLength = length(radialNormal);
        vInner = radial > 0.0001 && normalLength > 0.0001
          ? dot(radialNormal / normalLength, position.xz / radial)
          : 1.0;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: reduced
      ? CRYSTAL_FRAGMENT_REDUCED
      : `
      uniform vec3 uTint;
      uniform vec3 uTintDeep;
      uniform float uFacet;
      uniform float uFacetCount;
      uniform float uBrightness;
      uniform float uAlpha;
      uniform float uBodyGradient;
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying vec2 vUv;
      varying float vHeight;
      varying float vInner;

      float hash21(vec2 value) {
        vec2 seeded = fract(value * vec2(123.34, 456.21));
        seeded += dot(seeded, seeded + 45.32);
        return fract(seeded.x * seeded.y);
      }

      void main() {
        vec3 normal = normalize(vNormalView);
        vec3 view = normalize(vViewDirection);

        // Diamond-cut facet plates, each catching the light on its own.
        vec3 facetNormal = normal;
        float facetId = 0.5;
        if (uFacet > 0.5) {
          vec3 grid = floor(normal * uFacetCount + 0.5);
          facetNormal = normalize(grid + sign(grid) * 0.16);
          facetId = hash21(grid.xy + grid.z);
        }

        float facing = abs(dot(facetNormal, view));
        float fresnel = pow(1.0 - facing, 2.6);
        vec3 lightA = normalize(vec3(-0.45, 0.55, 0.9));
        vec3 lightB = normalize(vec3(0.55, 0.25, 0.95));
        float specularA = pow(max(dot(facetNormal, normalize(lightA + view)), 0.0), 90.0);
        float specularB = pow(max(dot(facetNormal, normalize(lightB + view)), 0.0), 26.0);

        // Refraction: bend the view ray through the glass and read a two-pole
        // sky. Cheap, stable and it gives the bowl real depth behind the rim.
        vec3 refracted = refract(-view, facetNormal, 0.58);
        float sky = clamp(refracted.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 refractionTint = mix(vec3(0.3, 0.44, 0.72), vec3(1.0, 0.86, 0.62), sky);
        refractionTint += vec3(0.14, -0.02, -0.12) * (facetId - 0.5) * uFacet;

        // A thick glass wall absorbs light as it deepens. This is what keeps
        // an empty bowl reading as tinted crystal instead of a clear void: the
        // body carries its own cool cast, strongest where the wall is deepest.
        // The closed shell's uv runs through the rim, so depth comes from the
        // object's own height instead, and the inner wall is distinguished by
        // the sign of its radial normal.
        float body = 1.0 - clamp(vHeight, 0.0, 1.0);
        float innerWall = 1.0 - smoothstep(-0.08, 0.08, vInner);
        // The terms stay summed below 1.0 until uBrightness lifts them: any
        // brighter and every plate clipped to white, erasing the cut.
        vec3 colour = uTint * (0.34 + 0.4 * specularB) + refractionTint * 0.18;
        colour += vec3(1.0, 0.97, 0.88) * specularA * 0.95;
        colour += uTintDeep * fresnel * 0.34;
        colour += uTintDeep * body * body * 0.3 * uBodyGradient;
        // A hard reflected strip from the environment's bright panels, so the
        // curved outer wall carries a moving highlight instead of one flat tint.
        vec3 reflected = reflect(-view, facetNormal);
        float strip = pow(max(dot(reflected, normalize(vec3(-0.36, 0.62, 0.7))), 0.0), 34.0);
        colour += vec3(1.0, 0.97, 0.88) * strip * 0.5 * uBodyGradient;
        // The inner wall is darker and cooler where the glass doubles through the
        // liquid column; the outer wall keeps the bright cut highlights.
        colour *= mix(1.0, 0.72, innerWall * 0.9 * uBodyGradient);
        colour += uTintDeep * innerWall * 0.05;

        // A facet occasionally throws a hard sparkle as the light crosses it.
        float twinkle = pow(max(sin(uTime * 0.9 + facetId * 6.28318), 0.0), 22.0);
        colour += vec3(1.0, 0.98, 0.92) * twinkle * uFacet * 0.35;

        // A solid block of glass, not a film: the body carries visible mass,
        // and it thickens toward the base where the wall is deepest.
        float alpha = 0.2 + fresnel * 0.4 + specularA * 0.3 + specularB * 0.05;
        alpha += body * 0.16 * uBodyGradient;
        alpha += twinkle * 0.2 * uFacet;

        // The cut itself: a diamond lattice ground into the glass, each plate
        // chiselled along its edges and tilted on its own so the bowl reads as
        // thick cut crystal instead of a clear shell.
        if (uFacet > 0.5) {
          vec2 gridUv = vec2(vUv.x * 11.0, vUv.y * 3.6);
          vec2 diamond = vec2(
            abs(fract(gridUv.x + gridUv.y) - 0.5),
            abs(fract(gridUv.x - gridUv.y) - 0.5)
          );
          float edge = 1.0 - smoothstep(0.0, 0.17, min(diamond.x, diamond.y));
          float plate = hash21(
            floor(vec2(gridUv.x + gridUv.y, gridUv.x - gridUv.y))
          );
          // Each plate catches the light on its own. The range is deliberately
          // wide: a narrow one left the cut as an even milky wash, whereas the
          // reference sets bright plates beside deep, transparent ones. The
          // dense plates also absorb toward the crystal's own cool cast.
          colour *= mix(0.52, 1.2, plate);
          colour += vec3(1.0, 0.98, 0.92) * edge * 0.2;
          colour += uTintDeep * (1.0 - plate) * 0.16;
          alpha += clamp(plate, 0.0, 1.0) * 0.16;
          alpha += edge * 0.1;
        }

        alpha *= uAlpha;
        alpha *= mix(1.0, 1.18, innerWall * uBodyGradient);
        gl_FragColor = vec4(colour * uBrightness, clamp(alpha, 0.0, 0.82));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * The rounded glass face that caps each seasonal compartment.
 *
 * The colour block beneath it stays opaque and exact, so the visitor's stored
 * HEX is never shifted. This layer adds what a flat block cannot show: a domed
 * sheen that follows the rounded face in screen space, a refracted pick-up of
 * the cool sky and warm key light, a hard specular strike, and a bright edge
 * where the glass meets its gold frame. It is one transparent pass with no
 * texture and no render target.
 */
function createChamberGlassMaterial(THREE, colourHex, detail = 'full') {
  const reduced = detail === 'reduced';
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colourHex) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying vec2 vCell;

      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDirection = normalize(-viewPosition.xyz);
        // Screen-space face coordinates: the dome's sheen stays upright while
        // the wheel turns, exactly as the liquid level does.
        vCell = (viewPosition.xy - (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy) /
          vec2(0.2, 0.21);
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: reduced
      ? GLASS_FRAGMENT_REDUCED
      : `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewDirection;
      varying vec2 vCell;

      void main() {
        vec3 normal = normalize(vNormalView);
        vec3 view = normalize(vViewDirection);
        float facing = abs(dot(normal, view));
        float fresnel = pow(1.0 - facing, 2.4);
        vec3 lightA = normalize(vec3(-0.42, 0.55, 0.95));
        vec3 lightB = normalize(vec3(0.55, 0.3, 0.9));
        float specularA = pow(max(dot(normal, normalize(lightA + view)), 0.0), 78.0);
        float specularB = pow(max(dot(normal, normalize(lightB + view)), 0.0), 24.0);

        // The rounded face bulges toward the viewer: a broad, soft sheen sits
        // high on the block, and the sides fall away into the frame.
        float dome = 1.0 - smoothstep(
          0.0,
          1.0,
          length((vCell - vec2(-0.06, 0.4)) / vec2(0.98, 0.58))
        );
        float side = 1.0 - smoothstep(0.72, 1.04, abs(vCell.x));

        // Refraction: bend the view ray through the glass and read a cool sky
        // and a warm panel, so the block has depth behind its surface.
        vec3 refracted = refract(-view, normal, 0.62);
        float sky = clamp(refracted.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 refractedTint = mix(vec3(0.4, 0.58, 0.86), vec3(1.0, 0.88, 0.66), sky);

        // The glass is a thin skin over the colour, not a milky pane: the
        // seasonal hue stays the dominant colour and only the rounded sheen and
        // the highlights are allowed to whiten it. The dome contribution is
        // kept narrow so the face reads as saturated jewel over dark depth
        // rather than as a pastel sheet.
        vec3 colour = uColor * (0.74 + 0.18 * dome) + refractedTint * 0.05;
        colour += vec3(1.0, 0.98, 0.92) * (specularA * 0.42 + specularB * 0.07);
        colour += uColor * fresnel * 0.2;
        colour += mix(uColor, vec3(1.0), 0.25) * side * 0.05;

        // Thin skin, strong jewel: the veil whitens only where the glass is
        // nearly edge-on or catches the tight strike, so the seasonal hue stays
        // saturated face-on.
        float alpha = 0.025 + dome * 0.035 + fresnel * 0.2 + specularA * 0.34 +
          specularB * 0.03 + side * 0.05;
        alpha *= uOpacity;
        gl_FragColor = vec4(colour, clamp(alpha, 0.0, 0.36));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

/**
 * The enamel well's surface: near-black lacquer, fine engine-turned rings and a
 * faint sunburst, drawn once into one canvas. It gives the centre its turned,
 * crafted surface instead of a flat dark disc, at the cost of a single texture.
 */
function makeWellTexture(THREE) {
  const size = 512;
  const canvas = createTextureCanvas(size, size);
  if (!canvas) return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const centre = size / 2;

  const base = context.createRadialGradient(
    centre,
    centre * 0.82,
    8,
    centre,
    centre,
    centre,
  );
  base.addColorStop(0, '#111722');
  base.addColorStop(0.45, '#0a0e15');
  base.addColorStop(1, '#04060a');
  context.fillStyle = base;
  context.fillRect(0, 0, size, size);

  // Engine turning: concentric hairlines that catch the environment map.
  context.lineWidth = 1;
  for (let radius = 26; radius < centre - 6; radius += 5) {
    const strength = 0.05 - (radius / centre) * 0.03;
    context.strokeStyle = `rgba(255, 216, 150, ${Math.max(0.012, strength).toFixed(3)})`;
    context.beginPath();
    context.arc(centre, centre, radius, 0, Math.PI * 2);
    context.stroke();
  }

  // A subtle sunburst, fading out before the laurel so the relief stays legible.
  for (let ray = 0; ray < 96; ray += 1) {
    const angle = (ray / 96) * Math.PI * 2;
    const inner = centre * 0.34;
    const outer = centre * 0.86;
    context.strokeStyle = 'rgba(255, 226, 170, 0.028)';
    context.lineWidth = ray % 2 === 0 ? 1.6 : 0.8;
    context.beginPath();
    context.moveTo(
      centre + Math.cos(angle) * inner,
      centre + Math.sin(angle) * inner,
    );
    context.lineTo(
      centre + Math.cos(angle) * outer,
      centre + Math.sin(angle) * outer,
    );
    context.stroke();
  }

  // The bright turned ring that frames the maple relief.
  context.strokeStyle = 'rgba(255, 214, 144, 0.14)';
  context.lineWidth = 3;
  context.beginPath();
  context.arc(centre, centre, centre * 0.35, 0, Math.PI * 2);
  context.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Revolves a closed 2D cross-section around the ring axis and lays the result
 * flat against the instrument face, so a single lathe produces a solid gold
 * band with real front, back, chamfer and inner return faces.
 *
 * Exported for the regression suite, which pins the closure and the welded
 * seam so the medallion's hairline cannot return.
 *
 * @param {any} THREE
 * @param {ReadonlyArray<readonly [number, number]>} profile radius/x, depth/y
 * @param {number} segments
 */
export function revolvedRingGeometry(THREE, profile, segments) {
  const points = profile.map(([x, y]) => new THREE.Vector2(x, y));
  // An open cross-section revolves into a band with a slit where the profile
  // should meet itself. On the well ring that slit showed as a hairline crack
  // inside the medallion, so every ring is closed into a solid revolution.
  if (
    points.length > 2 &&
    points[0].distanceTo(points[points.length - 1]) > 1e-6
  ) {
    points.push(points[0].clone());
  }
  const geometry = new THREE.LatheGeometry(
    points,
    Math.max(3, Math.round(segments)),
  );
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  weldLatheSeam(geometry, points.length);
  return geometry;
}

/**
 * A lathe repeats its first column of vertices as its last, so vertex normals
 * computed per-face leave a hard break down the join — the second half of the
 * well ring's hairline. Averaging the two columns gives the ring one unbroken
 * surface.
 *
 * @param {any} geometry a lathe with `segments + 1` columns of `columnLength`
 * @param {number} columnLength
 */
function weldLatheSeam(geometry, columnLength) {
  const normals = geometry.attributes.normal;
  if (!normals || columnLength < 2) return;
  const last = normals.count - columnLength;
  if (last < columnLength) return;
  for (let index = 0; index < columnLength; index += 1) {
    let x = normals.getX(index) + normals.getX(last + index);
    let y = normals.getY(index) + normals.getY(last + index);
    let z = normals.getZ(index) + normals.getZ(last + index);
    const length = Math.hypot(x, y, z) || 1;
    x /= length;
    y /= length;
    z /= length;
    normals.setXYZ(index, x, y, z);
    normals.setXYZ(last + index, x, y, z);
  }
  normals.needsUpdate = true;
}

/**
 * A ring of identical gold beads — rivets on the housing, a beaded border on
 * the well — as one instanced draw call. The batch takes its material here
 * rather than leaving it null for the caller to fill in.
 *
 * @param {any} THREE
 * @param {{ count: number, radius: number, z?: number, size?: number, centre?: [number, number], bulge?: number }} options
 * @param {any} material
 */
function beadRingGeometry(THREE, options, material) {
  const count = Math.max(1, Math.round(options.count));
  const radius = Math.max(0.001, options.radius);
  const size = Math.max(0.001, options.size ?? 0.012);
  const [centreX, centreY] = options.centre ?? [0, 0];
  const z = Number.isFinite(options.z) ? options.z : 0;
  const bulge = Number.isFinite(options.bulge) ? options.bulge : 0;
  const geometry = new THREE.SphereGeometry(size, 8, 6);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  // Instances sit far from the geometry's origin, so its bounding sphere is
  // not a valid cull volume for the batch.
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2;
    matrix.makeTranslation(
      centreX + Math.cos(angle) * radius,
      centreY + Math.sin(angle) * radius,
      z + Math.abs(Math.sin(angle)) * bulge,
    );
    mesh.setMatrixAt(index, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/**
 * Places one shared geometry and material as many instanced copies, so the
 * twelve identical gold parts on the wheel cost one draw call each instead of
 * twelve. `place` receives the index and the scratch matrices it should fill,
 * which keeps the build allocation-free per instance.
 *
 * @param {any} THREE
 * @param {any} geometry
 * @param {any} material
 * @param {number} count
 * @param {(index: number, matrix: any, rotation: any, offset: any) => void} place
 */
function instancedCopies(THREE, geometry, material, count, place) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, count));
  // Instances sit far from the geometry's origin, so its bounding sphere is not
  // a valid cull volume for the batch.
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Matrix4();
  const offset = new THREE.Matrix4();
  for (let index = 0; index < count; index += 1) {
    place(index, matrix, rotation, offset);
    mesh.setMatrixAt(index, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

/**
 * Builds the reflection texture from the bitmap the readiness hub already
 * fetched and decoded. Three.js does not apply UNPACK_FLIP_Y to an ImageBitmap,
 * so the hub bakes the flip in and reports `orientation: 'flip-y'`; a decoded
 * HTML image keeps its normal orientation and needs the texture's own flip.
 *
 * @param {any} THREE
 * @param {{ bitmap?: ImageBitmap, image?: HTMLImageElement, orientation?: string }|null} prepared
 * @returns {any|null}
 */
function preparedArtworkTexture(THREE, prepared) {
  if (!prepared) return null;
  const source = prepared.bitmap ?? prepared.image ?? null;
  if (!source) return null;
  const texture = new THREE.Texture(source);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  texture.flipY = prepared.orientation !== 'flip-y';
  texture.needsUpdate = true;
  return texture;
}

/**
 * Resolves the reflection source: the hub's prepared bitmap first, the existing
 * TextureLoader path otherwise. A failed or unavailable preparation must never
 * cost the scene its highlights.
 *
 * @param {any} THREE
 * @param {Promise<any|null>|null} prepared
 * @returns {Promise<any|null>}
 */
function resolveArtworkTexture(THREE, prepared) {
  if (!prepared) return loadArtworkTexture(THREE);
  return Promise.resolve(prepared)
    .then(
      (result) =>
        preparedArtworkTexture(THREE, result) ?? loadArtworkTexture(THREE),
    )
    .catch(() => loadArtworkTexture(THREE));
}

/**
 * Loads the reference artwork once, AVIF first with the WebP derivative as the
 * fallback, matching the site's image delivery. It is only ever used as a
 * reflection source: nothing is drawn to the visitor as a flat image.
 *
 * This remains the fallback when the readiness hub has no prepared bitmap (for
 * example the development Workbench, a constrained tier or a failed prepare).
 *
 * @param {any} THREE
 * @returns {Promise<any|null>}
 */
function loadArtworkTexture(THREE) {
  if (
    typeof document === 'undefined' ||
    typeof THREE.TextureLoader !== 'function'
  ) {
    return Promise.resolve(null);
  }
  const loader = new THREE.TextureLoader();
  const candidates = [
    '/assets/lucky-meter-artwork.avif',
    '/assets/lucky-meter-artwork.webp',
  ];
  return new Promise((resolve) => {
    const attempt = (index) => {
      if (index >= candidates.length) {
        resolve(null);
        return;
      }
      loader.load(
        candidates[index],
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 2;
          resolve(texture);
        },
        undefined,
        () => attempt(index + 1),
      );
    };
    attempt(0);
  });
}

/**
 * A crisp cream-and-gold Lucky Number texture for the chamber and transfer.
 *
 * The numeral is drawn on a transparent canvas with no backing disc: the gold
 * plate behind it is the backing. A dark keyline and a contained warm bloom
 * keep the cream glyph legible against polished gold at phone size, and the
 * font is fitted to the canvas so one to three digits all fill the plane.
 */
function makeNumberTexture(THREE, value) {
  const size = NUMBER_GLYPH_LAYOUT.canvas;
  const canvas = createTextureCanvas(size, size);
  if (!canvas) return null;
  const context = canvas.getContext('2d');
  if (!context) return null;

  context.clearRect(0, 0, size, size);
  const text = String(value);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  // Fit the glyph to the usable face rather than assuming one digit count.
  let fontPx = Math.round(size * NUMBER_GLYPH_LAYOUT.maxHeightRatio);
  do {
    context.font = `700 ${fontPx}px Georgia, "Times New Roman", serif`;
    if (
      context.measureText(text).width <=
      size * NUMBER_GLYPH_LAYOUT.maxWidthRatio
    )
      break;
    fontPx -= 4;
  } while (fontPx > 40);

  const centre = size / 2;
  const baseline = centre + fontPx * 0.04;
  context.lineJoin = 'round';
  context.lineWidth = Math.max(4, fontPx * NUMBER_GLYPH_LAYOUT.keylineRatio);
  context.strokeStyle = 'rgba(52, 30, 6, 0.9)';
  context.strokeText(text, centre, baseline);
  context.shadowColor = 'rgba(255, 196, 96, 0.85)';
  context.shadowBlur = 22;
  context.fillStyle = '#fff6dc';
  context.fillText(text, centre, baseline);
  context.shadowBlur = 0;
  context.lineWidth = Math.max(1, fontPx * 0.006);
  context.strokeStyle = 'rgba(255, 238, 194, 0.8)';
  context.strokeText(text, centre, baseline);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Measures the drawing surface the scene is about to create. The tier resolver
 * uses this canvas's own backing store instead of the page viewport, so a
 * bounded instrument is not judged by the size of the phone's screen. A hidden
 * stage, a server render or a test environment reports no layout size, and the
 * resolver then keeps its existing viewport path.
 *
 * @param {HTMLCanvasElement} canvas
 * @returns {{ width: number, height: number }|null}
 */
function measureRenderSurface(canvas) {
  const width = Number(canvas?.clientWidth);
  const height = Number(canvas?.clientHeight);
  if (!(width > 0 && height > 0)) return null;
  return { width, height };
}

/**
 * Creates the meter scene on a caller-owned canvas.
 *
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   quality?: { tier?: string, maxPixelRatio?: number, particleScale?: number },
 *   reducedMotion?: boolean,
 *   audioTuning?: { level?: number, bass?: number, highs?: number, transient?: number } | null,
 *   artwork?: Promise<{ bitmap?: ImageBitmap, image?: HTMLImageElement, orientation?: string }|null> | null,
 *   onReady?: () => void,
 *   onUnavailable?: () => void,
 *   onError?: (error: unknown) => void,
 *   onContextLost?: () => void,
 *   onContextRestored?: () => void,
 * }} options
 * @returns {Promise<null | {
 *   setState: (state: object) => void,
 *   setAudioTuning: (patch?: object) => object,
 *   start: () => void,
 *   stop: () => void,
 *   dispose: () => void,
 *   readonly ready: boolean,
 * }>}
 */
export async function createLuckyMeterScene({
  canvas,
  quality,
  reducedMotion = false,
  audioTuning = null,
  // The writer's live probe: `{ current: { active, penX, progress } }`. The
  // scene reads the pen each frame instead of re-rendering React per glyph.
  writingProbe = null,
  // The readiness hub's prepared reflection bitmap. The scene never fetches or
  // decodes the artwork itself when this resolves; the TextureLoader path below
  // is the fallback.
  artwork = null,
  // Opt-in still mode for the Resonance Card. When absent the live reveal is
  // unchanged: its frame loop, pointer wake, resize observer and effects all
  // stay exactly as they were. A still renders one explicit settled frame on a
  // transparent fixed-size surface and never starts an animation loop.
  still = null,
  onReady,
  onUnavailable,
  onError,
  onContextLost,
  onContextRestored,
} = {}) {
  const stillMode = still !== null && still !== undefined;
  if (!canvas || (!stillMode && !hostWindow)) return null;
  const stillFraming = stillMode ? still.framing || null : null;
  // A test environment without a WebGL constructor never reaches the runtime;
  // the CSS fallback is the correct result there and no context is requested.
  // The still worker has no window but owns an OffscreenCanvas WebGL surface.
  const workerStillMode =
    stillMode && !hostWindow && typeof OffscreenCanvas !== 'undefined';
  if (typeof WebGLRenderingContext === 'undefined' && !workerStillMode) {
    onUnavailable?.();
    return null;
  }

  // Resolve the tier with the same helper the shared surface uses, then pass it
  // on: the requested reactive plan and the built stage must agree. Every 3D
  // tier follows the sound; the tier only scales how far each response travels.
  // The canvas's own size, not the phone's screen, is what the tier may spend;
  // a forced tier from the Workbench bypasses this path.
  const resolvedQuality =
    quality ??
    getRenderQuality({ renderSurface: measureRenderSurface(canvas) });
  // The complete composition is granted on every surface, so the visual tier
  // no longer describes the audio budget. The capability layer reports the
  // separate device-based tier that keeps the sound response at its previous
  // strength instead of amplifying it with the visual promotion.
  const reactiveScale =
    REACTIVE_TIER_SCALE[
      resolvedQuality?.reactiveTier ?? resolvedQuality?.tier
    ] ?? 0;
  // Reduced motion selects no sound response either: the resolved plan turns
  // reactivity off with the rest of the motion, so a still frame installs no
  // binding behind it. Still mode never creates audio bindings; the card
  // overrides reduced motion only to keep its reflection artwork.
  const soundReactive = !stillMode && reactiveScale > 0 && !reducedMotion;
  // The identity patch is exactly the production response; a visitor route
  // passes nothing, so only the development-only Workbench scales it.
  let tuning = normalizeTuning(audioTuning);

  // A frame failure or a lost context must win over the delayed ready
  // announcement; otherwise the stage can hand back to a canvas that has
  // already been stopped.
  let failed = false;
  let disposed = false;
  let ready = false;
  let announced = false;
  let readyFrame = 0;
  let readyHandoffFrame = 0;
  let resizeObserver = null;
  let settleArtworkReady = () => {};
  const artworkReady = new Promise((resolve) => {
    settleArtworkReady = resolve;
  });

  const surface = await createCreativeSurface({
    canvas,
    quality: resolvedQuality,
    // The same resolved preference the rest of the scene uses, so the plan the
    // surface builds and the scene that drives it cannot disagree.
    reducedMotion,
    requirements: {
      renderer: 'three',
      dimension: '3d',
      // The meter reads light from emissive colour, gold PBR and the procedural
      // environment; a full-screen bloom chain costs more shader compilation
      // than it adds on a mid-range phone.
      postProcessing: false,
      particles: true,
      timeline: true,
      // Every 3D tier follows the existing celebration sound through the same
      // shared envelope; the tier scales how far each response travels.
      reactiveAudio: soundReactive,
    },
    onFrame: ({ elapsed }) => {
      if (stillMode) {
        // A still is deterministic: the settled state is copied by setState and
        // the authored glints sit at elapsed zero. No live readiness handshake.
        update(0);
        return;
      }
      update(elapsed);
      noteProducedFrame();
    },
    onContextLost: () => {
      // A lost context is a genuine failure. The complete CSS meter returns
      // until the restored surface has produced and presented a new frame.
      clearReadyWatch();
      failed = true;
      announced = false;
      ready = false;
      onContextLost?.();
    },
    onContextRestored: () => {
      failed = false;
      // A restored context only counts once a new frame has been produced and
      // presented. A surface that was explicitly stopped stays stopped, and a
      // sleeping meter wakes on its existing rules (pointer, state, audition),
      // so the complete CSS meter simply stays until that frame exists.
      onContextRestored?.();
    },
    // A frame exception stops the shared loop. Never leave a blank canvas in
    // its place: hand the meter to its complete CSS fallback.
    onError: (error) => {
      clearReadyWatch();
      failed = true;
      console.warn(
        'Lucky Meter scene frame failed; using the CSS meter.',
        error,
      );
      onUnavailable?.();
      onError?.(error);
    },
  });

  if (!surface || surface.kind !== 'three' || !surface.stage) {
    surface?.dispose?.();
    onUnavailable?.();
    return null;
  }

  const { stage } = surface;
  const THREE = stage.three;
  const scene = stage.scene;
  const camera = stage.camera;
  const renderer = stage.renderer;
  const qualityTier = stage.quality?.tier ?? 'balanced';
  const high = qualityTier === 'high';
  const constrained = qualityTier === 'constrained';
  const materials = createMaterialLibrary(THREE, { quality: stage.quality });

  const ownedGeometries = new Set();
  const ownedMaterials = new Set();
  const trackGeometry = (geometry) => {
    ownedGeometries.add(geometry);
    return geometry;
  };
  const trackMaterial = (material) => {
    ownedMaterials.add(material);
    return material;
  };

  mark('meter-surface');

  camera.fov = CAMERA_FOV;
  camera.near = 0.1;
  camera.far = 60;

  // The stage is square in the visitor route, but its CSS size changes between
  // phone, tablet and desktop layouts. One perspective camera adapts its
  // distance and look-at height; geometry is never scaled non-uniformly.
  let canvasCssHeight = 0;
  const applyFraming = () => {
    const width = canvas.clientWidth || 390;
    const height = canvas.clientHeight || width;
    canvasCssHeight = height;
    if (stillMode) {
      const framing = stillFraming || stageFraming(width, height);
      const lookX = Number.isFinite(framing.lookX) ? framing.lookX : 0;
      camera.aspect = Number.isFinite(framing.aspect)
        ? framing.aspect
        : width / height;
      camera.fov = Number.isFinite(framing.fov) ? framing.fov : CAMERA_FOV;
      camera.position.set(lookX, framing.lookY, framing.distance);
      camera.lookAt(lookX, framing.lookY, 0);
      camera.updateProjectionMatrix();
      return;
    }
    const framing = stageFraming(width, height);
    camera.position.set(0, framing.lookY, framing.distance);
    camera.lookAt(0, framing.lookY, 0);
    camera.updateProjectionMatrix();
  };
  applyFraming();
  if (!stillMode && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(applyFraming);
    resizeObserver.observe(canvas);
  }

  let environment = null;
  const installEnvironment = (source = null) => {
    const next = createEnvironment(THREE, renderer, source);
    if (!next) return;
    scene.environment = next.texture;
    scene.environmentIntensity = 1.0;
    const previous = environment;
    environment = next;
    previous?.dispose();
  };
  // The live reveal keeps its procedural-first room while the artwork loads.
  // A still waits for its artwork before rendering, so it builds the final
  // environment once instead of generating and discarding a PMREM probe.
  if (!stillMode) installEnvironment();
  let artworkTexture = null;
  let artworkRequested = false;
  if (!constrained && !reducedMotion) {
    // The artwork arrives after first paint; the procedural room lights the
    // instrument until it does, then the probe is rebuilt with it in place.
    // Reduced motion skips the request entirely: the procedural room is the
    // whole reflection source, so nothing moves in after the first frame.
    artworkRequested = true;
    resolveArtworkTexture(THREE, artwork)
      .then((texture) => {
        if (disposed) {
          texture?.dispose();
          return;
        }
        if (!texture) {
          if (stillMode && !environment) installEnvironment();
          return;
        }
        artworkTexture = texture;
        installEnvironment(texture);
      })
      .catch(() => {
        // A missing reflection source only costs some highlight colour.
        if (stillMode && !environment && !disposed) installEnvironment();
      })
      .finally(() => {
        settleArtworkReady();
      });
  }
  if (!artworkRequested) {
    if (stillMode) installEnvironment();
    settleArtworkReady();
  }

  // The rig and the face light share one resolved budget. Reserve one slot for
  // the face light on the tiers that use it; the constrained tier keeps the
  // rig's single ambient light and adds no face light.
  const resolvedMaxLights = Math.max(
    1,
    Number.isFinite(stage.budget?.maxLights)
      ? stage.budget.maxLights
      : high
        ? 4
        : constrained
          ? 1
          : 2,
  );
  const lights = createLightRig(THREE, {
    quality: stage.quality,
    budget: {
      ...stage.budget,
      maxLights: Math.max(1, resolvedMaxLights - (constrained ? 0 : 1)),
    },
  });
  lights.addTo(scene);

  // A dedicated key light for the wheel face, so the chambers read as lit metal
  // even when the shared rig is reduced. Its slot is the one reserved above, so
  // the combined rig never exceeds the resolved light budget.
  const faceLight = constrained
    ? null
    : new THREE.PointLight(0xfff0d2, high ? 1.85 : 1.55, 11, 2);
  if (faceLight) {
    faceLight.position.set(1.1, 1.7, 3.4);
    scene.add(faceLight);
  }

  const root = new THREE.Group();
  root.position.set(0, 0, 0);
  scene.add(root);

  // ── Wheel medallion ────────────────────────────────────────────────────
  const wheelGroup = new THREE.Group();
  // Named so the wheel can be inspected as one subtree: its tier contract is
  // the part this scene owns, and the vessel's materials are a later phase.
  wheelGroup.name = 'lucky-meter-wheel';
  wheelGroup.position.set(
    METER_LAYOUT.wheel.x,
    METER_LAYOUT.wheel.y,
    METER_LAYOUT.wheel.z,
  );
  root.add(wheelGroup);

  // The wheel's material language lives in the shared library. One finish
  // family supplies its cast housing, polished lip and bezel, deep bronze case
  // and small warm ornaments, so the instrument is tuned in one place and every
  // wheel surface follows the same tier contract. `gold` stays the metal of the
  // parts this phase does not own: the plaque, the banner and the colour bar.
  const gold = materials.gold({
    color: 0xe3a029,
    roughness: 0.16,
    envMapIntensity: 2.4,
    emissive: 0x3a1e02,
    emissiveIntensity: 0.5,
  });
  // Two more metals give the housing its layered construction: a hot polished
  // band that takes a hard highlight, and a deep bronze case that reads as the
  // instrument's body behind the goldwork. They come from the wheel's finish
  // family, so the wheel and its development replica are tuned in one place.
  const housingMetal = trackMaterial(materials.metal('housing'));
  const polishedGold = trackMaterial(materials.metal('polished'));
  const bronze = trackMaterial(materials.metal('bronze'));
  const warmGold = trackMaterial(materials.metal('ornament'));
  // The receptacle's finishes live in the shared library too. `gold` above stays
  // the plaque, banner and colour-bar metal; these are the fixed pour's own gold,
  // its cold bore, the vessel's mirror foot ring and its glass edge, so every
  // spout and vessel surface can be tuned in one place.
  const spoutMetal = trackMaterial(materials.finish('spout'));
  const spoutTrim = trackMaterial(materials.finish('trim'));
  const spoutBore = trackMaterial(materials.bore('bore'));
  const vesselEdge = trackMaterial(materials.edge('rimEdge'));
  // One tier decision for the wheel's cells and the vessel's crystal: the
  // constrained tier compiles the reduced fragment sources instead of the full
  // ones with their effects switched off.
  const chamberShading = materials.capabilities.shaderDetail;
  const animatedMaterials = [];
  const housingSegments = high ? 96 : constrained ? 40 : 64;

  // ── Layer 1: the deep case the whole wheel is set into ─────────────────
  const caseGeometry = trackGeometry(
    new THREE.CylinderGeometry(
      METER_LAYOUT.wheel.outerRadius - 0.02,
      METER_LAYOUT.wheel.outerRadius - 0.035,
      0.3,
      housingSegments,
    ),
  );
  caseGeometry.rotateX(Math.PI / 2);
  const housingCase = new THREE.Mesh(caseGeometry, bronze);
  housingCase.position.z = -0.16;
  wheelGroup.add(housingCase);

  // ── Layer 2: the sculpted gold housing ────────────────────────────────
  // One closed cross-section revolved into a solid band: outer wall, rolled
  // front lip, chamfer, inner return and a recessed seat for the plate.
  const housing = new THREE.Mesh(
    trackGeometry(
      revolvedRingGeometry(
        THREE,
        [
          [0.966, 0.2],
          [1.012, 0.218],
          [1.058, 0.198],
          [1.088, 0.152],
          [1.106, 0.088],
          [METER_LAYOUT.wheel.lipRadius, 0.0],
          [1.104, -0.096],
          [1.076, -0.16],
          [1.03, -0.2],
          [0.99, -0.206],
          [0.972, -0.14],
          [0.962, 0.06],
        ],
        housingSegments,
      ),
    ),
    housingMetal,
  );
  housing.position.z = -0.03;
  wheelGroup.add(housing);

  // Machined highlight bands: two mirror rings that separate the layers.
  for (const [radius, tube, z] of [
    [1.11, 0.0085, 0.03],
    [1.1, 0.0065, -0.088],
  ]) {
    const band = new THREE.Mesh(
      trackGeometry(new THREE.TorusGeometry(radius, tube, 6, high ? 96 : 48)),
      polishedGold,
    );
    band.position.z = z;
    wheelGroup.add(band);
  }

  // Rivets around the front lip: one instanced draw for the whole set.
  const rivets = beadRingGeometry(
    THREE,
    { count: high ? 36 : 24, radius: 1.038, z: 0.186, size: 0.0105 },
    polishedGold,
  );
  wheelGroup.add(rivets);

  // ── Layer 3: the stepped bezel that frames the reading well ────────────
  const innerBezel = new THREE.Mesh(
    trackGeometry(
      revolvedRingGeometry(
        THREE,
        [
          [0.48, 0.15],
          [0.518, 0.16],
          [0.548, 0.134],
          [0.556, 0.096],
          [0.532, 0.07],
          [0.492, 0.078],
        ],
        housingSegments,
      ),
    ),
    housingMetal,
  );
  wheelGroup.add(innerBezel);
  const innerBeads = beadRingGeometry(
    THREE,
    { count: high ? 56 : 36, radius: 0.522, z: 0.158, size: 0.0085 },
    polishedGold,
  );
  wheelGroup.add(innerBeads);

  // The dark enamel well behind the central leaf.
  // The well's turned surface: one canvas of fine concentric rings and a faint
  // sunburst, so the centre has a crafted depth behind the relief instead of a
  // flat dark disc.
  const wellTexture = makeWellTexture(THREE);
  // The well is a coated cavity on the high tier only. Below it the library
  // returns a standard material, so the physical shader is never compiled for a
  // wheel that cannot afford it.
  const wellMaterial = trackMaterial(
    materials.coated('well', { map: wellTexture }),
  );
  // Only the face of the well is ever seen: the plate's hole wall forms the
  // recess, so a disc is enough and a capped cylinder is wasted geometry.
  const wellGeometry = trackGeometry(
    new THREE.CircleGeometry(WELL_RADIUS, high ? 80 : 48),
  );
  const well = new THREE.Mesh(wellGeometry, wellMaterial);
  well.name = 'wheel-well';
  well.position.z = 0.035;
  wheelGroup.add(well);

  // A warm halo behind the object, so the gold appears to light the sky.
  const haloTexture = radialTexture(THREE, [
    [0, 'rgba(255, 214, 138, 0.55)'],
    [0.42, 'rgba(255, 176, 72, 0.18)'],
    [1, 'rgba(255, 150, 50, 0)'],
  ]);
  if (haloTexture) {
    const halo = new THREE.Mesh(
      trackGeometry(new THREE.PlaneGeometry(3.4, 3.4)),
      trackMaterial(
        new THREE.MeshBasicMaterial({
          map: haloTexture,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.55,
        }),
      ),
    );
    halo.position.z = -0.36;
    wheelGroup.add(halo);
  }

  // ── The twelve seasonal chambers ───────────────────────────────────────
  // One punched gold plate holds twelve glass cups. The plate is real geometry
  // with twelve circular windows, so each colour sits *in* the instrument as a
  // lit compartment rather than being painted on its face.
  const chamberFills = [];

  // The plate is extruded in twelve pieces, one per window. A single disc with
  // thirteen holes makes the triangulator bridge the central opening across the
  // narrow web beside each window, and those bridges survived as stray gold
  // triangles lying across the reading well. One window per piece cannot do it.
  // tucks the pieces' inner ends under the stepped bezel (0.51–0.586), so the
  // gaps between them cannot show as a serrated ring around the well.
  const plateInnerRadius = 0.49;
  const plateOuterRadius = METER_LAYOUT.wheel.outerRadius - 0.03;
  // The pieces nearly meet: at 1.3° a side the gap reached 0.047 units at the
  // rim and showed as a dark crack between compartments. The spokes still sit
  // over the remaining hairline.
  const plateHalfAngle = (CHAMBER_DEGREES / 2 - 0.25) * DEG2RAD;
  const plateWindowRadius = CHAMBER_CUP.radius + 0.006;
  const plateWindowCentre =
    (METER_LAYOUT.wheel.chamberInnerRadius +
      METER_LAYOUT.wheel.chamberOuterRadius) /
    2;
  const plateGeometry = (() => {
    const shape = new THREE.Shape();
    chamberWedgePath(shape, {
      angle: 0,
      inner: plateInnerRadius,
      outer: plateOuterRadius,
      halfAngle: plateHalfAngle,
      corner: 0.03,
    });
    const window = new THREE.Path();
    window.absarc(
      0,
      plateWindowCentre,
      plateWindowRadius,
      0,
      Math.PI * 2,
      true,
    );
    shape.holes.push(window);
    return trackGeometry(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.012,
        bevelSegments: 2,
        curveSegments: constrained ? 16 : 28,
      }),
    );
  })();
  // The plate is the dark metal the windows are punched through; the polished
  // gold lives on the bezels and spokes, so the twelve compartments carry the
  // colour instead of a wide field of flat gold. All twelve pieces are one
  // instanced draw call because they share geometry and material.
  const plateSegments = instancedCopies(
    THREE,
    plateGeometry,
    housingMetal,
    CHAMBER_COUNT,
    (index, matrix, rotation, offset) => {
      rotation.makeRotationZ(-index * CHAMBER_DEGREES * DEG2RAD);
      offset.makeTranslation(0, 0, 0.02);
      matrix.multiplyMatrices(rotation, offset);
    },
  );
  wheelGroup.add(plateSegments);

  // A dark bronze well behind the plate: every window becomes a deep
  // compartment instead of a hole punched through a flat disc.
  const plateRecess = new THREE.Mesh(
    trackGeometry(new THREE.CircleGeometry(1.02, housingSegments)),
    bronze,
  );
  plateRecess.position.z = -0.075;
  wheelGroup.add(plateRecess);

  // Radial gold spokes between the windows keep the plate reading as a wheel
  // and separate the cups into individual compartments. Each is a cast bar with
  // a raised centre rib; both sets are one instanced draw call.
  const spokeGeometry = trackGeometry(new THREE.BoxGeometry(0.055, 0.42, 0.13));
  const spokeRibGeometry = trackGeometry(
    new THREE.BoxGeometry(0.018, 0.34, 0.024),
  );
  const spokeMesh = new THREE.InstancedMesh(
    spokeGeometry,
    polishedGold,
    CHAMBER_COUNT,
  );
  const spokeRibMesh = new THREE.InstancedMesh(
    spokeRibGeometry,
    warmGold,
    CHAMBER_COUNT,
  );
  spokeMesh.frustumCulled = false;
  spokeRibMesh.frustumCulled = false;
  {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3(1, 1, 1);
    const radius = METER_LAYOUT.wheel.chamberOuterRadius - 0.25;
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const angle = toMathAngle(index * CHAMBER_DEGREES + CHAMBER_DEGREES / 2);
      position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.055);
      euler.set(0, 0, angle - Math.PI / 2);
      quaternion.setFromEuler(euler);
      matrix.compose(position, quaternion, scale);
      spokeMesh.setMatrixAt(index, matrix);
      position.z = 0.142;
      matrix.compose(position, quaternion, scale);
      spokeRibMesh.setMatrixAt(index, matrix);
    }
    spokeMesh.instanceMatrix.needsUpdate = true;
    spokeRibMesh.instanceMatrix.needsUpdate = true;
  }
  wheelGroup.add(spokeMesh, spokeRibMesh);

  // Each chamber is a wedge-shaped glass compartment, the shape the reference
  // draws: a radial block that widens outward, seated on bronze, filled with the
  // seasonal colour, capped by a rounded glass face and held in a raised gold
  // frame with a dark gasket between metal and glass.
  const cellInnerRadius = METER_LAYOUT.wheel.chamberInnerRadius + 0.004;
  const cellOuterRadius = METER_LAYOUT.wheel.chamberOuterRadius - 0.006;
  const cellMidRadius = (cellInnerRadius + cellOuterRadius) / 2;
  // The cups nearly meet at their side walls; the gold spokes sit over the
  // remaining hairline so a compartment never bleeds into its neighbour.
  const cellHalfAngle = (CHAMBER_DEGREES / 2 - 1.05) * DEG2RAD;
  const cellShape = (inset) => {
    const shape = new THREE.Shape();
    chamberWedgePath(shape, {
      angle: 0,
      inner: cellInnerRadius + inset,
      outer: cellOuterRadius - inset,
      halfAngle: cellHalfAngle,
      corner: 0.034,
    });
    return shape;
  };
  const extrudeCell = (inset, depth, bevel, bevelSegments = 2) => {
    const geometry = trackGeometry(
      new THREE.ExtrudeGeometry(cellShape(inset), {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments,
        curveSegments: constrained ? 6 : 12,
      }),
    );
    // The cell's origin becomes its own centre, so the shader's vertical axis
    // and the mesh's placement share one frame.
    geometry.translate(0, -cellMidRadius, 0);
    return geometry;
  };

  // Three rounding passes on the colour block and the glass face turn their
  // front edges over, which is what makes a lit block read as glass with depth
  // instead of a flat extruded shape.
  const compartment = CHAMBER_CUP.compartment;
  const cupLiquidGeometry = extrudeCell(
    compartment.liquidInset,
    compartment.liquidDepth,
    compartment.liquidBevel,
    3,
  );
  const cupGlassGeometry = extrudeCell(
    compartment.glassInset,
    compartment.glassDepth,
    compartment.glassBevel,
    3,
  );
  const cupBackGeometry = extrudeCell(
    compartment.backInset,
    compartment.backDepth,
    0,
    1,
  );
  // The gasket: a thin shadow ring between the glass face and the gold frame.
  const cupGasketGeometry = (() => {
    const shape = cellShape(-compartment.gasketInset);
    const hole = new THREE.Path();
    chamberWedgePath(hole, {
      angle: 0,
      inner: cellInnerRadius + 0.0045,
      outer: cellOuterRadius - 0.0045,
      halfAngle: cellHalfAngle,
      corner: 0.03,
    });
    shape.holes.push(hole);
    const geometry = trackGeometry(
      new THREE.ExtrudeGeometry(shape, {
        depth: compartment.gasketDepth,
        bevelEnabled: false,
        curveSegments: constrained ? 6 : 12,
      }),
    );
    geometry.translate(0, -cellMidRadius, 0);
    return geometry;
  })();
  // The frame is a real ring: the cell's wedge with its own opening cut out, so
  // gold shows around every segment instead of a solid plate in front of it.
  const cupFrameGeometry = (() => {
    const shape = cellShape(-compartment.frameInset);
    const hole = new THREE.Path();
    chamberWedgePath(hole, {
      angle: 0,
      inner: cellInnerRadius + 0.001,
      outer: cellOuterRadius - 0.001,
      halfAngle: cellHalfAngle,
      corner: 0.03,
    });
    shape.holes.push(hole);
    const geometry = trackGeometry(
      new THREE.ExtrudeGeometry(shape, {
        depth: compartment.frameDepth,
        bevelEnabled: true,
        bevelThickness: compartment.frameBevel,
        bevelSize: 0.011,
        bevelSegments: 3,
        curveSegments: constrained ? 6 : 12,
      }),
    );
    geometry.translate(0, -cellMidRadius, 0);
    return geometry;
  })();

  const gasketMaterial = trackMaterial(materials.metal('gasket'));

  // The seat, gasket and frame are identical for all twelve chambers, so each
  // is one instanced draw call rather than twelve.
  wheelGroup.add(
    instancedCopies(
      THREE,
      cupBackGeometry,
      bronze,
      CHAMBER_COUNT,
      (index, matrix, rotation, offset) => {
        rotation.makeRotationZ(-index * CHAMBER_DEGREES * DEG2RAD);
        offset.makeTranslation(0, cellMidRadius, 0.105);
        matrix.multiplyMatrices(rotation, offset);
      },
    ),
  );
  wheelGroup.add(
    instancedCopies(
      THREE,
      cupGasketGeometry,
      gasketMaterial,
      CHAMBER_COUNT,
      (index, matrix, rotation, offset) => {
        rotation.makeRotationZ(-index * CHAMBER_DEGREES * DEG2RAD);
        offset.makeTranslation(0, cellMidRadius, 0.198);
        matrix.multiplyMatrices(rotation, offset);
      },
    ),
  );
  wheelGroup.add(
    instancedCopies(
      THREE,
      cupFrameGeometry,
      polishedGold,
      CHAMBER_COUNT,
      (index, matrix, rotation, offset) => {
        rotation.makeRotationZ(-index * CHAMBER_DEGREES * DEG2RAD);
        offset.makeTranslation(0, cellMidRadius, 0.186);
        matrix.multiplyMatrices(rotation, offset);
      },
    ),
  );

  // The twelve compartments wear the season's twelve Lucky Colours. Seeding
  // them here means the scene's first frame already shows the palette the
  // visitor's local date resolves, instead of one fixed highlight colour. The
  // parent's palette still arrives through setState and takes over unchanged,
  // so the wheel keeps changing with the seasons.
  const seasonPalette = getPaletteForDate();
  const chamberColour = (index) => seasonPalette[index]?.hex ?? '#f5c451';

  for (let index = 0; index < CHAMBER_COUNT; index += 1) {
    const group = new THREE.Group();
    group.rotation.z = -index * CHAMBER_DEGREES * DEG2RAD;
    wheelGroup.add(group);

    const rimMaterial = trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xfff2cc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    // The envelope the choreography pulses: a bright additive edge sitting on
    // the cell's gold frame, which reads as light catching the bezel.
    const rim = new THREE.Mesh(cupFrameGeometry, rimMaterial);
    rim.name = `chamber-rim-${index}`;
    rim.position.set(0, cellMidRadius, 0.248);
    rim.scale.set(1.016, 1.016, 1);
    rim.renderOrder = 4;
    group.add(rim);

    const fillMaterial = trackMaterial(
      createFillMaterial(THREE, chamberColour(index), chamberShading),
    );
    // Internal illumination, suspended bubbles and the liquid line. The face is
    // never clipped: the whole cell is filled and the level is drawn as a line.
    fillMaterial.uniforms.uGlow.value = 1;
    // Bubbles are hashed per fragment, so the reduced program has no entry to
    // write: it never declared one.
    if (chamberShading !== 'reduced')
      fillMaterial.uniforms.uBubbles.value = 0.45;
    fillMaterial.uniforms.uSurface.value = 1;
    fillMaterial.uniforms.uLevel.value = CHAMBER_LIQUID_LEVEL;
    fillMaterial.uniforms.uClip.value = 0;
    animatedMaterials.push(fillMaterial);
    const liquid = new THREE.Mesh(cupLiquidGeometry, fillMaterial);
    liquid.position.set(0, cellMidRadius, 0.128);
    liquid.name = `chamber-liquid-${index}`;
    liquid.renderOrder = 1;
    group.add(liquid);

    // The rounded glass face: the block beneath keeps the exact palette HEX,
    // while this layer adds the dome, refraction and rim gloss of real glass.
    const glassMaterial = trackMaterial(
      createChamberGlassMaterial(THREE, chamberColour(index), chamberShading),
    );
    animatedMaterials.push(glassMaterial);
    const glass = new THREE.Mesh(cupGlassGeometry, glassMaterial);
    glass.name = `chamber-glass-${index}`;
    glass.position.set(0, cellMidRadius, 0.196);
    glass.renderOrder = 2;
    group.add(glass);

    chamberFills.push({
      material: fillMaterial,
      mesh: liquid,
      rimMaterial,
      glassMaterial,
    });
  }

  // ── Central medallion and the reading well ─────────────────────────────
  // The wheel turns to put the selected chamber under the pointer. The well and
  // its reading belong to the visitor, not the mechanism: counter-rotate their
  // own group so the medallion and percentage stay upright while the chambers
  // turn. The medallion is real geometry that turns over, not a cross-fade.
  const centreGroup = new THREE.Group();
  wheelGroup.add(centreGroup);

  // Decorative rings and a laurel wreath frame the medallion, as in the
  // reference: a beaded border, two turned gold rings and twenty-six bronze
  // leaves laid tangentially around the well.
  const wellRing = new THREE.Mesh(
    trackGeometry(
      revolvedRingGeometry(
        THREE,
        [
          [0.396, 0.128],
          [0.424, 0.142],
          [0.452, 0.126],
          [0.448, 0.098],
          [0.41, 0.1],
        ],
        high ? 96 : 56,
      ),
    ),
    polishedGold,
  );
  centreGroup.add(wellRing);
  const wellBeads = beadRingGeometry(
    THREE,
    { count: high ? 44 : 30, radius: 0.462, z: 0.116, size: 0.0075 },
    polishedGold,
  );
  centreGroup.add(wellBeads);

  // A laurel leaf is a smooth pointed oval. The pointer's five-lobed maple read
  // as scattered starfish at this size, and twelve of them turned the wreath
  // into a ragged ring.
  const laurelShape = new THREE.Shape();
  laurelShape.moveTo(0, -0.5);
  laurelShape.quadraticCurveTo(0.3, -0.06, 0, 0.5);
  laurelShape.quadraticCurveTo(-0.3, -0.06, 0, -0.5);
  const wreathLeafGeometry = trackGeometry(
    new THREE.ExtrudeGeometry(laurelShape, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: constrained ? 4 : 10,
    }),
  );
  // A fuller wreath frames the reading: two branches of slim laurel leaves
  // climb the sides of the well and leave the crown clear for the maple, nine a
  // side on the high tier and six on the constrained one.
  const wreathCount = high ? 18 : 12;
  const wreathPerSide = wreathCount / 2;
  const wreath = new THREE.InstancedMesh(
    wreathLeafGeometry,
    warmGold,
    wreathCount,
  );
  wreath.frustumCulled = false;
  {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const euler = new THREE.Euler();
    for (let index = 0; index < wreathCount; index += 1) {
      const side = index < wreathPerSide ? 1 : -1;
      const climb = (index % wreathPerSide) / Math.max(1, wreathPerSide - 1);
      const angle = (side === 1 ? 34 + climb * 82 : 248 + climb * 82) * DEG2RAD;
      position.set(Math.sin(angle) * 0.438, Math.cos(angle) * 0.438, 0.128);
      euler.set(0, 0, angle + Math.PI / 2 + side * 0.3);
      quaternion.setFromEuler(euler);
      // The leaves are largest where the branches leave the base and taper as
      // they climb, so the wreath reads as a drawn sprig rather than a ring of
      // copies.
      const taper = 1 - climb * 0.34;
      scale.set(0.17 * taper, 0.235 * taper, 1);
      matrix.compose(position, quaternion, scale);
      wreath.setMatrixAt(index, matrix);
    }
    wreath.instanceMatrix.needsUpdate = true;
  }
  centreGroup.add(wreath);

  // The Canadian 11-point blade, built by the shared maple-relief machinery so
  // the medallion has a real dome, cupped lobes and a bevelled edge rather than
  // a flat cut-out. The pointer leaf and the falling leaves keep their own
  // outlines; this silhouette belongs to the centre medallion only.
  const leafGeometry = trackGeometry(
    mapleLeafGeometry(THREE, {
      outline: CANADIAN_MAPLE_OUTLINE,
      ...MEDALLION_BLADE,
      clipCap: true,
    }),
  );
  const medallionMaterial = trackMaterial(
    materials.metal('medallion', { side: THREE.DoubleSide }),
  );
  // The authored resting glow lives in `WHEEL_FINISHES.medallion`; the flip's
  // glint is added to it rather than replacing it with a literal.
  const medallionRestEmissive = medallionMaterial.emissiveIntensity;
  const medallion = new THREE.Mesh(leafGeometry, medallionMaterial);
  medallion.scale.setScalar(MEDALLION_SCALE);
  medallion.position.set(0, 0.01, 0.16);
  centreGroup.add(medallion);

  // The leaf itself is red enamel set into its gold rim, exactly as the
  // reference draws it: gold silhouette, deep red blade, raised gold veins.
  // The enamel is the same relief at 84 % of the outline, lifted so it clears
  // the blade's dome: a flat plate cannot follow that dome, and the first
  // attempt let the gold crown rise straight through the middle of the red.
  const medallionEnamelOutline = CANADIAN_MAPLE_OUTLINE.map(([x, y]) => [
    x * MEDALLION_ENAMEL.scale,
    y * MEDALLION_ENAMEL.scale,
  ]);
  const medallionInlay = new THREE.Mesh(
    trackGeometry(
      mapleLeafGeometry(THREE, {
        outline: medallionEnamelOutline,
        thickness: MEDALLION_ENAMEL.thickness,
        bevel: MEDALLION_ENAMEL.bevel,
        dome: MEDALLION_BLADE.dome,
        cup: MEDALLION_BLADE.cup,
        clipCap: true,
      }),
    ),
    trackMaterial(materials.coated('enamel', { side: THREE.DoubleSide })),
  );
  medallionInlay.name = 'wheel-medallion-inlay';
  medallionInlay.position.z = MEDALLION_ENAMEL.lift;
  medallion.add(medallionInlay);

  // Raised veins turn the stamped silhouette into a readable maple relief. A
  // single unit cylinder is shared; each vein is scaled to its lobe and the
  // whole set inherits the medallion's flip and settle.
  // Raised gold veins catch the same travelling highlight as the blade, so the
  // relief reads as struck metal rather than a painted line.
  const medallionVeinMaterial = trackMaterial(
    materials.metal('polished', {
      color: 0xffe9b4,
      roughness: 0.12,
      emissive: 0x8a5514,
      emissiveIntensity: 0.5,
    }),
  );
  const medallionVeinGeometry = trackGeometry(
    new THREE.CylinderGeometry(
      MEDALLION_VEIN.radius,
      MEDALLION_VEIN.radius,
      1,
      4,
    ),
  );
  // The vein targets are derived from the outline's own lobes, so refining the
  // silhouette can never leave a ray sticking past the enamel again.
  for (const [x, y] of medallionVeinTargets()) {
    const length = Math.hypot(x, y);
    for (const side of [MEDALLION_VEIN.frontZ, MEDALLION_VEIN.backZ]) {
      const vein = new THREE.Mesh(medallionVeinGeometry, medallionVeinMaterial);
      vein.position.set(x / 2, y / 2, side);
      vein.rotation.z = -Math.atan2(x, y);
      vein.scale.set(1, Math.max(0.001, length), 1);
      medallion.add(vein);
    }
  }

  // ── Fixed gold maple-leaf pointer at 7:30 ─────────────────────────────
  // The pointer is a distinct external object, not part of the rotating wheel:
  // a broad five-lobed gold blade outside the lower-left rim, its tip aimed at
  // the socket where the selected chamber lands. A curved gold arm carries the
  // blade from its foot into the spout, so the leaf reads as one instrument
  // with the pour instead of a floating decoration. It never rotates with the
  // wheel, so the selection maths is unchanged.
  const pointerAssembly = new THREE.Group();
  pointerAssembly.name = 'lucky-meter-pointer';
  root.add(pointerAssembly);

  // Struck gold with a tight highlight and a dark backing shadow: the leaf
  // must stay legible against the gold rim it touches at phone size.
  const pointerMaterial = trackMaterial(
    materials.metal('medallion', {
      color: 0xffe3a0,
      roughness: 0.13,
      metalness: 1,
      envMapIntensity: 2.35,
      emissive: 0x6a3c08,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const pointerLeafGeometry = trackGeometry(buildPointerLeafGeometry(THREE));
  const pointerLeafGroup = new THREE.Group();
  pointerLeafGroup.name = 'pointer-leaf-group';
  pointerLeafGroup.position.set(...METER_LAYOUT.pointer.leafPosition);
  pointerLeafGroup.scale.setScalar(METER_LAYOUT.pointer.leafScale);
  pointerLeafGroup.rotation.z =
    METER_LAYOUT.pointer.leafRotationDegrees * DEG2RAD;
  pointerLeafGroup.rotation.x = METER_LAYOUT.pointer.leafTiltRadians;
  pointerAssembly.add(pointerLeafGroup);

  const pointerShadow = new THREE.Mesh(
    pointerLeafGeometry,
    trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x160b03,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
  );
  pointerShadow.name = 'pointer-shadow';
  pointerShadow.scale.setScalar(1.07);
  pointerShadow.position.z = -0.022;
  pointerShadow.renderOrder = 1;
  pointerLeafGroup.add(pointerShadow);

  const pointerLeaf = new THREE.Mesh(pointerLeafGeometry, pointerMaterial);
  pointerLeaf.name = 'pointer-leaf';
  pointerLeaf.renderOrder = 5;
  pointerLeafGroup.add(pointerLeaf);

  // Engraved veins are the strongest maple signal at phone size: the outline
  // is small, but the midrib and four lobes read immediately. They sit just
  // proud of the blade's bevel so they never z-fight with the gold face.
  const pointerVeinGeometry = trackGeometry(
    new THREE.CylinderGeometry(0.024, 0.024, 1, 4),
  );
  const pointerVeinMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0x6a3c0e,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const pointerVeinTargets = [
    [0, 0.86],
    [0.44, 0.58],
    [0.7, 0.18],
    [-0.7, 0.18],
    [-0.44, 0.58],
    [0, -0.58],
  ];
  pointerVeinTargets.forEach(([x, y], index) => {
    const length = Math.hypot(x, y);
    const vein = new THREE.Mesh(pointerVeinGeometry, pointerVeinMaterial);
    vein.name = `pointer-vein-${index}`;
    vein.position.set(x / 2, y / 2, 0.095);
    vein.rotation.z = -Math.atan2(x, y);
    vein.scale.set(1, Math.max(0.001, length), 1);
    vein.renderOrder = 6;
    pointerLeafGroup.add(vein);
  });

  // The curved supporting arm: from its scroll foot outside the lower-left rim,
  // under the leaf's stem, then sweeping down to meet the spout. It uses the
  // shared layout anchors so the pointer and the spout stay one casting.
  const armLayout = METER_LAYOUT.arm;
  const pointerArmCurve = new THREE.CatmullRomCurve3(
    [
      armLayout.base,
      armLayout.shoulder,
      [-1.06, -0.305, 0.065],
      armLayout.socket,
      [-0.88, -0.41, 0.08],
      armLayout.spout,
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.4,
  );
  const pointerArm = new THREE.Mesh(
    trackGeometry(
      new THREE.TubeGeometry(
        pointerArmCurve,
        high ? 96 : 56,
        armLayout.tubeRadius,
        10,
        false,
      ),
    ),
    spoutMetal,
  );
  pointerArm.name = 'pointer-arm';
  pointerAssembly.add(pointerArm);

  const pointerFinial = new THREE.Mesh(
    trackGeometry(
      new THREE.SphereGeometry(0.056, high ? 16 : 10, high ? 12 : 8),
    ),
    spoutTrim,
  );
  pointerFinial.name = 'pointer-arm-finial';
  pointerFinial.position.set(
    armLayout.base[0],
    armLayout.base[1],
    armLayout.base[2] + 0.03,
  );
  pointerAssembly.add(pointerFinial);

  const pointerCollar = new THREE.Mesh(
    trackGeometry(
      new THREE.TorusGeometry(armLayout.tubeRadius * 1.42, 0.014, 8, 24),
    ),
    spoutTrim,
  );
  pointerCollar.name = 'pointer-arm-collar';
  pointerCollar.position.set(
    armLayout.socket[0],
    armLayout.socket[1],
    armLayout.socket[2] + 0.05,
  );
  pointerAssembly.add(pointerCollar);

  // ── Fixed 7:30 spout ───────────────────────────────────────────────────
  // The pour is an open, angle-cut gold pipe below the pointer. The cup that
  // lands under the pointer is read at the socket, and the same mouth pours
  // that cup's colour into the bowl below. It never rotates, so the selection
  // maths is unchanged.
  const spoutAssembly = new THREE.Group();
  spoutAssembly.name = 'lucky-meter-spout';
  root.add(spoutAssembly);

  const socketPosition = METER_LAYOUT.spout.socket;
  const socketOuterGeometry = trackGeometry(
    new THREE.CylinderGeometry(0.1, 0.118, 0.12, high ? 40 : 24),
  );
  socketOuterGeometry.rotateX(Math.PI / 2);
  const socket = new THREE.Mesh(socketOuterGeometry, spoutMetal);
  socket.name = 'spout-socket';
  socket.position.set(socketPosition[0], socketPosition[1], socketPosition[2]);
  spoutAssembly.add(socket);

  const socketRingGeometry = trackGeometry(
    new THREE.TorusGeometry(0.105, 0.017, 8, 36),
  );
  const socketRing = new THREE.Mesh(socketRingGeometry, spoutTrim);
  socketRing.name = 'spout-socket-ring';
  socketRing.position.set(
    socketPosition[0],
    socketPosition[1],
    socketPosition[2] + 0.06,
  );
  spoutAssembly.add(socketRing);

  const spoutCurve = new THREE.CatmullRomCurve3(
    [
      socketPosition,
      [-0.79, -0.2, 0.075],
      METER_LAYOUT.spout.elbow,
      [-0.795, -0.47, 0.082],
      METER_LAYOUT.spout.mouth,
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.4,
  );
  const spoutTubeGeometry = trackGeometry(
    new THREE.TubeGeometry(
      spoutCurve,
      high ? 72 : 48,
      METER_LAYOUT.pointer.tubeRadius,
      14,
      false,
    ),
  );
  const spoutTube = new THREE.Mesh(spoutTubeGeometry, spoutMetal);
  spoutTube.name = 'spout-tube';
  spoutAssembly.add(spoutTube);

  // The channel inside the pipe: dark at rest, lit by the colour while pouring.
  const spoutChannelMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xffd9a6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const spoutChannel = new THREE.Mesh(
    trackGeometry(
      new THREE.TubeGeometry(
        spoutCurve,
        high ? 72 : 48,
        METER_LAYOUT.pointer.tubeRadius * 0.42,
        8,
        false,
      ),
    ),
    spoutChannelMaterial,
  );
  spoutChannel.name = 'spout-channel';
  spoutChannel.renderOrder = 6;
  spoutAssembly.add(spoutChannel);

  // The mouth: an open cylinder whose end plane is cut at an angle, so the
  // opening reads as a real pipe lip rather than a painted ring.
  const mouthDirection = spoutCurve.getTangentAt(0.999).normalize();
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(
    METER_LAYOUT.spout.mouth[0],
    METER_LAYOUT.spout.mouth[1],
    METER_LAYOUT.spout.mouth[2],
  );
  mouthGroup.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    mouthDirection,
  );
  spoutAssembly.add(mouthGroup);

  const spoutMouth = new THREE.Mesh(
    trackGeometry(
      new THREE.CylinderGeometry(
        METER_LAYOUT.pointer.mouthRadius,
        METER_LAYOUT.pointer.tubeRadius,
        0.16,
        high ? 24 : 16,
        1,
        true,
      ),
    ),
    spoutMetal,
  );
  spoutMouth.name = 'spout-mouth';
  spoutMouth.rotation.x = METER_LAYOUT.spout.mouthAngleDegrees * DEG2RAD;
  mouthGroup.add(spoutMouth);

  const mouthInnerGeometry = trackGeometry(
    new THREE.CircleGeometry(
      METER_LAYOUT.pointer.mouthRadius * 0.9,
      high ? 24 : 16,
    ),
  );
  mouthInnerGeometry.rotateX(-Math.PI / 2);
  const spoutThroat = new THREE.Mesh(mouthInnerGeometry, spoutBore);
  spoutThroat.name = 'spout-throat';
  spoutThroat.position.y = 0.055;
  spoutThroat.rotation.x = METER_LAYOUT.spout.mouthAngleDegrees * DEG2RAD;
  mouthGroup.add(spoutThroat);

  const mouthRimGeometry = trackGeometry(
    new THREE.TorusGeometry(
      METER_LAYOUT.pointer.mouthRadius,
      0.016,
      8,
      high ? 32 : 20,
    ),
  );
  mouthRimGeometry.rotateX(Math.PI / 2);
  const spoutLip = new THREE.Mesh(mouthRimGeometry, spoutMetal);
  spoutLip.name = 'spout-lip';
  spoutLip.position.y = -0.075;
  spoutLip.rotation.x = METER_LAYOUT.spout.mouthAngleDegrees * DEG2RAD;
  mouthGroup.add(spoutLip);

  // ── Faceted crystal receiving bowl ─────────────────────────────────────
  const bowlGroup = new THREE.Group();
  bowlGroup.name = 'lucky-meter-vessel';
  bowlGroup.position.set(
    METER_LAYOUT.vessel.x,
    METER_LAYOUT.vessel.y,
    METER_LAYOUT.vessel.z,
  );
  // The reference's vessel is a generous serving bowl; its depth and cut are
  // tied to the wheel, so the whole vessel scales together rather than growing
  // a taller wall.
  bowlGroup.scale.setScalar(1.12);
  root.add(bowlGroup);

  // A solid, thick-walled vessel rather than an open shell: one closed profile
  // revolved once gives the outer wall, a rounded rim, the inner wall and the
  // floor. Higher tiers spend the extra segments on the silhouette, and the
  // low-segment profile is deliberately faceted so it reads as cut crystal.
  const bowlGlassMaterial = trackMaterial(
    createCrystalMaterial(
      THREE,
      {
        ...RECEPTACLE_FINISHES.glass,
        facet: true,
        facets: constrained ? 1.8 : 2.4,
        brightness: 1.08,
        bodyGradient: true,
        height: METER_LAYOUT.vessel.height,
      },
      chamberShading,
    ),
  );
  animatedMaterials.push(bowlGlassMaterial);
  // The authored crystal brightness, so a reactive frame scales the material
  // the scene built instead of compounding on its own previous frame.
  const vesselBrightness = bowlGlassMaterial.uniforms.uBrightness.value;
  const bowlSegments = high ? 28 : constrained ? 12 : 20;
  const bowlGlassSource = trackGeometry(
    new THREE.LatheGeometry(
      BOWL_SHELL_PROFILE.map(([x, y]) => new THREE.Vector2(x, y)),
      bowlSegments,
    ),
  );
  // Per-triangle normals turn the lathe into glass plates that each catch the
  // light on their own, which is what a cut crystal bowl actually does.
  const bowlFacetGeometry = trackGeometry(bowlGlassSource.toNonIndexed());
  bowlFacetGeometry.computeVertexNormals();
  const bowlGlass = new THREE.Mesh(bowlFacetGeometry, bowlGlassMaterial);
  bowlGlass.name = 'vessel-glass';
  bowlGlass.renderOrder = 2;
  bowlGroup.add(bowlGlass);

  // A crisp glass rim catches the light even when the body is almost
  // transparent. There is deliberately no wireframe overlay: the facet normals
  // and the cut lattice do that work without reading as an outline drawing.
  const bowlGlassRim = new THREE.Mesh(
    trackGeometry(
      new THREE.TorusGeometry(
        METER_LAYOUT.vessel.radius + 0.001,
        0.005,
        6,
        high ? 72 : 40,
      ),
    ),
    vesselEdge,
  );
  bowlGlassRim.name = 'vessel-glass-rim';
  bowlGlassRim.rotation.x = Math.PI / 2;
  bowlGlassRim.position.y = METER_LAYOUT.vessel.height - 0.004;
  bowlGlassRim.renderOrder = 4;
  bowlGroup.add(bowlGlassRim);

  // The crystal rim itself: a real polished edge around the glass mouth.
  const bowlRimMaterial = trackMaterial(
    createCrystalMaterial(
      THREE,
      { ...RECEPTACLE_FINISHES.rim },
      chamberShading,
    ),
  );
  animatedMaterials.push(bowlRimMaterial);
  const bowlRim = new THREE.Mesh(
    trackGeometry(
      new THREE.TorusGeometry(
        METER_LAYOUT.vessel.radius - BOWL_WALL / 2,
        BOWL_WALL * 0.72,
        12,
        high ? 72 : 40,
      ),
    ),
    bowlRimMaterial,
  );
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = METER_LAYOUT.vessel.height - 0.002;
  bowlRim.name = 'vessel-rim';
  bowlRim.renderOrder = 4;
  bowlGroup.add(bowlRim);

  // A turned gold foot: a lathe profile with a knop, a step and a plinth.
  const bowlFoot = new THREE.Mesh(
    trackGeometry(
      new THREE.LatheGeometry(
        [
          [0.16, -0.175],
          [0.245, -0.17],
          [0.29, -0.148],
          [0.302, -0.108],
          [0.276, -0.072],
          [0.232, -0.048],
          [0.206, -0.026],
          [0.19, -0.008],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        constrained ? 18 : 36,
      ),
    ),
    spoutMetal,
  );
  bowlFoot.name = 'vessel-foot';
  bowlGroup.add(bowlFoot);

  const bowlFootRing = new THREE.Mesh(
    trackGeometry(new THREE.TorusGeometry(0.288, 0.011, 6, high ? 48 : 28)),
    spoutTrim,
  );
  bowlFootRing.name = 'vessel-foot-ring';
  bowlFootRing.rotation.x = Math.PI / 2;
  bowlFootRing.position.y = -0.118;
  bowlGroup.add(bowlFootRing);

  // Cut-glass sparkles: a handful of billboarded glints that ride the rim and
  // body. Sprites keep the effect cheap and always face the visitor.
  const sparkleTexture = radialTexture(THREE, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.22, 'rgba(226, 246, 255, 0.55)'],
    [0.55, 'rgba(190, 224, 255, 0.14)'],
    [1, 'rgba(160, 200, 255, 0)'],
  ]);
  const sparkles = [];
  const sparkleCount = constrained ? 3 : 7;
  for (let index = 0; index < sparkleCount; index += 1) {
    // The divisor is the count actually built, so the constrained tier's three
    // sparkles spread around the whole bowl instead of clustering in 3/7 of it.
    const angle = (index / sparkleCount) * Math.PI * 2 + 0.4;
    const sprite = new THREE.Sprite(
      trackMaterial(
        new THREE.SpriteMaterial({
          map: sparkleTexture,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0.5,
        }),
      ),
    );
    const level = 0.12 + (index % 3) * 0.11;
    sprite.position.set(
      Math.cos(angle) * bowlInnerRadiusAt(level) * 0.94,
      level,
      Math.sin(angle) * bowlInnerRadiusAt(level) * 0.55 + 0.08,
    );
    sprite.scale.setScalar(index % 2 === 0 ? 0.13 : 0.085);
    sprite.renderOrder = 6;
    bowlGroup.add(sprite);
    sparkles.push({
      sprite,
      phase: index * 1.37,
      rate: 0.9 + (index % 3) * 0.4,
    });
  }

  // The liquid is the bowl's own inner shell, revolved from the same profile
  // as the glass and held just inside it. The fill shader cuts it flat at the
  // current level, so any amount of liquid keeps the crystal silhouette: a
  // straight cylinder used to punch through the flare near the foot.
  const liquidProfilePoints = [[0, BOWL_LIQUID_BASE]];
  const LIQUID_PROFILE_STEPS = 18;
  for (let step = 1; step <= LIQUID_PROFILE_STEPS; step += 1) {
    const y =
      BOWL_LIQUID_BASE +
      (BOWL_LIQUID_TOP - BOWL_LIQUID_BASE) * (step / LIQUID_PROFILE_STEPS);
    liquidProfilePoints.push([bowlInnerRadiusAt(y) * BOWL_LIQUID_INSET, y]);
  }

  const liquidMaterial = trackMaterial(createFillMaterial(THREE, '#a65e3b'));
  liquidMaterial.uniforms.uLevel.value = BOWL_LIQUID_BASE;
  liquidMaterial.uniforms.uOpacity.value = 0;
  liquidMaterial.uniforms.uDeepen.value = 1;
  const liquid = new THREE.Mesh(
    trackGeometry(
      new THREE.LatheGeometry(
        liquidProfilePoints.map(([x, y]) => new THREE.Vector2(x, y)),
        12,
      ),
    ),
    liquidMaterial,
  );
  liquid.name = 'vessel-liquid';
  liquid.renderOrder = 1;
  liquid.visible = false;
  bowlGroup.add(liquid);

  // The cut top is capped by a surface disc whose radius follows the same inner
  // wall, so the liquid always meets the glass instead of floating inside it.
  const liquidSurfaceMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xc07048,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const liquidSurface = new THREE.Mesh(
    trackGeometry(new THREE.CircleGeometry(1, 12)),
    liquidSurfaceMaterial,
  );
  liquidSurface.name = 'vessel-liquid-surface';
  liquidSurface.rotation.x = -Math.PI / 2;
  liquidSurface.position.y = BOWL_LIQUID_BASE + 0.004;
  liquidSurface.renderOrder = 3;
  bowlGroup.add(liquidSurface);

  const meniscusMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xc07048,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const meniscus = new THREE.Mesh(
    trackGeometry(new THREE.TorusGeometry(1, 0.018, 6, 24)),
    meniscusMaterial,
  );
  meniscus.name = 'vessel-liquid-meniscus';
  meniscus.rotation.x = Math.PI / 2;
  meniscus.position.y = BOWL_LIQUID_BASE + 0.006;
  meniscus.renderOrder = 4;
  bowlGroup.add(meniscus);

  // A soft sheen on the surface: the liquid reads as glossy rather than as a
  // painted disc, and its colour glows the way the reference bowl does.
  const liquidSheenTexture = radialTexture(THREE, [
    [0, 'rgba(255, 255, 255, 0.9)'],
    [0.42, 'rgba(255, 255, 255, 0.24)'],
    [1, 'rgba(255, 255, 255, 0)'],
  ]);
  const liquidSheenMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: liquidSheenTexture,
      color: 0xc07048,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const liquidSheen = new THREE.Mesh(
    trackGeometry(new THREE.PlaneGeometry(2, 2)),
    liquidSheenMaterial,
  );
  liquidSheen.name = 'vessel-liquid-sheen';
  liquidSheen.rotation.x = -Math.PI / 2;
  liquidSheen.renderOrder = 5;
  bowlGroup.add(liquidSheen);

  const liquidLight = new THREE.PointLight(
    VESSEL_AUTHORED_LIGHTS.liquid.color,
    VESSEL_AUTHORED_LIGHTS.liquid.intensity,
    VESSEL_AUTHORED_LIGHTS.liquid.distance,
    VESSEL_AUTHORED_LIGHTS.liquid.decay,
  );
  liquidLight.name = 'bowl-liquid-light';
  liquidLight.position.set(
    VESSEL_AUTHORED_LIGHTS.liquid.offset.x,
    BOWL_LIQUID_BASE + VESSEL_AUTHORED_LIGHTS.liquid.offset.y,
    VESSEL_AUTHORED_LIGHTS.liquid.offset.z,
  );
  bowlGroup.add(liquidLight);

  const bowlRimLight = constrained
    ? null
    : new THREE.PointLight(
        VESSEL_AUTHORED_LIGHTS.rim.color,
        VESSEL_AUTHORED_LIGHTS.rim.intensity,
        VESSEL_AUTHORED_LIGHTS.rim.distance,
        VESSEL_AUTHORED_LIGHTS.rim.decay,
      );
  if (bowlRimLight) {
    bowlRimLight.name = 'vessel-rim-light';
    bowlRimLight.position.set(
      VESSEL_AUTHORED_LIGHTS.rim.offset.x,
      METER_LAYOUT.vessel.height + VESSEL_AUTHORED_LIGHTS.rim.offset.y,
      VESSEL_AUTHORED_LIGHTS.rim.offset.z,
    );
    bowlGroup.add(bowlRimLight);
  }

  // The authored empty-vessel finish. A cleared reading restores these exact
  // values, so the READY bowl cannot keep the previous day's selected hue.
  const authoredVessel = {
    glassTint: bowlGlassMaterial.uniforms.uTint.value.clone(),
    glassDeepTint: bowlGlassMaterial.uniforms.uTintDeep.value.clone(),
    rimTint: bowlRimMaterial.uniforms.uTint.value.clone(),
    rimDeepTint: bowlRimMaterial.uniforms.uTintDeep.value.clone(),
    edge: vesselEdge.color.clone(),
    rimLight: bowlRimLight?.color.clone() || null,
    rimLightIntensity: bowlRimLight?.intensity || 0,
    liquidLight: liquidLight.color.clone(),
    liquidLightIntensity: liquidLight.intensity,
  };

  const bowlShadowTexture = radialTexture(THREE, [
    [0, 'rgba(0, 0, 0, 0.55)'],
    [0.5, 'rgba(0, 0, 0, 0.22)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  if (bowlShadowTexture) {
    const bowlShadow = new THREE.Mesh(
      trackGeometry(new THREE.PlaneGeometry(1.75, 1.75)),
      trackMaterial(
        new THREE.MeshBasicMaterial({
          map: bowlShadowTexture,
          transparent: true,
          depthWrite: false,
          opacity: 0.65,
        }),
      ),
    );
    bowlShadow.rotation.x = -Math.PI / 2;
    bowlShadow.position.set(
      METER_LAYOUT.vessel.x,
      METER_LAYOUT.vessel.y - 0.16,
      0.0,
    );
    root.add(bowlShadow);
  }

  // ── The arched "Lucky Meter" banner ───────────────────────────────────
  const engravingTextures = new Set();
  const engraving = (text, options) => {
    const texture =
      stillMode && text === 'Lucky Meter' && still.bannerText
        ? makeBannerBitmapTexture(THREE, still.bannerText)
        : makeEngravingTexture(THREE, text, options);
    if (texture) engravingTextures.add(texture);
    return texture;
  };

  const bannerGroup = new THREE.Group();
  bannerGroup.name = 'lucky-meter-banner';
  bannerGroup.position.set(
    METER_LAYOUT.banner.x,
    METER_LAYOUT.banner.y,
    METER_LAYOUT.banner.z,
  );
  root.add(bannerGroup);

  const bannerHalf = METER_LAYOUT.banner.width / 2;
  const bannerHalfHeight = METER_LAYOUT.banner.height / 2;
  // The reference's banner is a plate bent around the wheel: a wide arc band
  // with dropped ends, so the crown rises and the ribbon curves with the
  // instrument instead of sitting on it like a straight sign.
  const bannerArcRadius = 3;
  const bannerArcHalf = Math.asin(Math.min(0.97, bannerHalf / bannerArcRadius));
  // Each layer is its own band, inset from the one beneath it, so the gold frame
  // shows as a real rolled edge rather than a scaled copy of one shape.
  const bannerArchGeometry = (inset, depth, bevel) => {
    const shape = new THREE.Shape();
    const inner = bannerArcRadius - bannerHalfHeight + inset;
    const outer = bannerArcRadius + bannerHalfHeight - inset;
    shape.absarc(
      0,
      0,
      outer,
      Math.PI / 2 - bannerArcHalf,
      Math.PI / 2 + bannerArcHalf,
      false,
    );
    shape.absarc(
      0,
      0,
      inner,
      Math.PI / 2 + bannerArcHalf,
      Math.PI / 2 - bannerArcHalf,
      true,
    );
    shape.closePath();
    const geometry = trackGeometry(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
        curveSegments: constrained ? 12 : 26,
      }),
    );
    geometry.translate(0, -bannerArcRadius, 0);
    return geometry;
  };

  const bannerBorder = new THREE.Mesh(bannerArchGeometry(0, 0.095, 0), gold);
  bannerBorder.position.z = -0.02;
  bannerGroup.add(bannerBorder);

  // Rolled gold rims along both arcs: real tube sections that carry a highlight
  // around the whole edge, as the reference's banner does.
  const bannerRollGeometry = (radius) => {
    const geometry = trackGeometry(
      new THREE.TorusGeometry(
        radius,
        0.03,
        10,
        constrained ? 24 : 64,
        bannerArcHalf * 2,
      ),
    );
    geometry.rotateZ(Math.PI / 2 - bannerArcHalf);
    geometry.translate(0, -bannerArcRadius, 0);
    return geometry;
  };
  for (const radius of [
    bannerArcRadius - bannerHalfHeight,
    bannerArcRadius + bannerHalfHeight,
  ]) {
    const rolled = new THREE.Mesh(bannerRollGeometry(radius), polishedGold);
    rolled.position.z = 0.028;
    bannerGroup.add(rolled);
  }

  // Ornamental end scrolls: a real volute tube curled in on itself at each end
  // of the plate, as the reference finishes its banner rather than cutting the
  // band off square.
  const bannerScrollGeometry = (side) => {
    const points = [];
    const steps = constrained ? 30 : 54;
    // Two and a quarter turns, opening outward: the ear leaves the plate
    // horizontally, sweeps down and then curls into a tight spiral tip.
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps;
      const angle = t * Math.PI * 4.5;
      // The opening radius is wider than the tube, and the radial pitch keeps
      // successive coils more than one tube diameter apart: the first segment
      // cannot invert and the scroll does not intersect itself.
      const radius = 0.028 + 0.072 * t;
      points.push(
        new THREE.Vector3(
          side * (Math.cos(angle) * radius * 1.15 + 0.02),
          Math.sin(angle) * radius * 0.92,
          0,
        ),
      );
    }
    return trackGeometry(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        steps,
        0.012,
        10,
        false,
      ),
    );
  };
  const bannerEndX = Math.sin(bannerArcHalf) * bannerArcRadius;
  const bannerEndY =
    Math.cos(bannerArcHalf) * bannerArcRadius - bannerArcRadius;
  for (const side of [-1, 1]) {
    const scroll = new THREE.Mesh(bannerScrollGeometry(side), gold);
    scroll.position.set(side * (bannerEndX + 0.055), bannerEndY - 0.015, 0.035);
    scroll.scale.setScalar(1.35);
    bannerGroup.add(scroll);

    // A turned finial caps each scroll where it meets the plate.
    const boss = new THREE.Mesh(
      trackGeometry(new THREE.SphereGeometry(0.026, 14, 12)),
      polishedGold,
    );
    boss.position.set(side * (bannerEndX + 0.012), bannerEndY + 0.005, 0.05);
    bannerGroup.add(boss);
  }

  const bannerEnamelMaterial = trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x8d1113,
      metalness: 0.18,
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
      emissive: 0x3a0505,
      emissiveIntensity: 0.5,
      envMapIntensity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const bannerEnamel = new THREE.Mesh(
    bannerArchGeometry(0.03, 0.05, 0),
    bannerEnamelMaterial,
  );
  bannerEnamel.position.z = 0.045;
  bannerGroup.add(bannerEnamel);

  const bannerTextMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      // The plate is wide, so the lettering has to fill it: a small title in
      // a large arch is what made the banner read as a printed sticker.
      map: engraving('Lucky Meter', BANNER_TEXT_OPTIONS),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const bannerText = new THREE.Mesh(
    trackGeometry(new THREE.PlaneGeometry(1.32, 0.33)),
    bannerTextMaterial,
  );
  // In front of the raised enamel field (which reaches z ≈ 0.108 with its
  // bevel), so the arched lettering is never swallowed by the second layer.
  bannerText.position.set(0, -0.01, 0.132);
  bannerGroup.add(bannerText);

  const bannerLeafGeometry = trackGeometry(buildPointerLeafGeometry(THREE));
  for (const side of [-1, 1]) {
    const leaf = new THREE.Mesh(bannerLeafGeometry, gold);
    leaf.scale.setScalar(0.12);
    leaf.position.set(side * 0.82, -0.02, 0.12);
    leaf.rotation.z = side * 1.3;
    bannerGroup.add(leaf);
  }

  // A second, raised enamel field: the crimson panel steps down from the gilt
  // frame in two layers, so light breaks along the step instead of one plane.
  const bannerEnamelTop = new THREE.Mesh(
    bannerArchGeometry(0.058, 0.022, 0.012),
    trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xa4151a,
        metalness: 0.2,
        roughness: 0.26,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        emissive: 0x430606,
        emissiveIntensity: 0.55,
        envMapIntensity: 1.1,
        side: THREE.DoubleSide,
      }),
    ),
  );
  bannerEnamelTop.position.z = 0.074;
  bannerGroup.add(bannerEnamelTop);

  // Polished screw heads where the banner is bolted to its frame.
  const bannerScrewGeometry = trackGeometry(
    new THREE.SphereGeometry(0.024, 10, 8),
  );
  for (const side of [-1, 1]) {
    const screw = new THREE.Mesh(bannerScrewGeometry, polishedGold);
    screw.position.set(side * 0.66, -0.115, 0.115);
    bannerGroup.add(screw);
  }

  // ── The ornate Lucky Number plaque ─────────────────────────────────────
  // The number's own destination: a gold-framed enamel display with an engraved
  // header and a recessed slot. It is deliberately separate from the bowl.
  const plaqueGroup = new THREE.Group();
  plaqueGroup.name = 'lucky-meter-plaque';
  plaqueGroup.position.set(
    METER_LAYOUT.plaque.x,
    METER_LAYOUT.plaque.y,
    METER_LAYOUT.plaque.z,
  );
  // Sized to sit with the vessel as the reference's second container, not as a
  // label beneath the wheel.
  plaqueGroup.scale.setScalar(1.14);
  root.add(plaqueGroup);

  // The gold colour bar beneath the bowl.
  const barGroup = new THREE.Group();
  barGroup.name = 'lucky-meter-colour-bar';
  barGroup.position.set(
    METER_LAYOUT.colourBar.x,
    METER_LAYOUT.colourBar.y,
    METER_LAYOUT.colourBar.z,
  );
  root.add(barGroup);

  // The card composes its own result panels in 2D and hides both groups in
  // still mode. An empty named group keeps the scene graph contract while
  // skipping the hidden geometry, materials and engraving textures entirely.
  let plaqueGlowMaterial = null;
  let plaqueGlow = null;
  let plaqueFlareMaterial = null;
  let plaqueFlare = null;
  let plaqueSlotMaterial = null;
  if (!stillMode) {
    const plaqueWidth = METER_LAYOUT.plaque.width;
    const plaqueHeight = METER_LAYOUT.plaque.height;
    // The plate is a real gilded frame rather than a slab: one extruded ring
    // with a bevelled face around an actual opening, over a deep case, with a
    // black well set back inside it and its own internal light.
    const plaqueFrameShape = roundedRectShape(
      THREE,
      plaqueWidth,
      plaqueHeight,
      0.085,
    );
    const plaqueOpening = roundedRectShape(
      THREE,
      plaqueWidth - 0.128,
      plaqueHeight - 0.128,
      0.048,
    );
    plaqueFrameShape.holes.push(new THREE.Path(plaqueOpening.getPoints(28)));

    const plaqueFrame = new THREE.Mesh(
      trackGeometry(
        new THREE.ExtrudeGeometry(plaqueFrameShape, {
          depth: 0.062,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.02,
          bevelSegments: 2,
          curveSegments: 10,
        }),
      ),
      polishedGold,
    );
    plaqueFrame.position.z = 0.014;
    plaqueGroup.add(plaqueFrame);

    // The case behind the frame, seen as the plate's depth at every edge.
    const plaqueCase = new THREE.Mesh(
      trackGeometry(
        new THREE.BoxGeometry(plaqueWidth - 0.05, plaqueHeight - 0.05, 0.17),
      ),
      trackMaterial(
        new THREE.MeshPhysicalMaterial({
          color: 0x150f07,
          metalness: 0.62,
          roughness: 0.32,
          clearcoat: 0.7,
          clearcoatRoughness: 0.2,
          envMapIntensity: 0.8,
        }),
      ),
    );
    plaqueCase.position.z = -0.062;
    plaqueGroup.add(plaqueCase);

    // The interior light: a warm wash inside the recess that lifts with the
    // number's arrival. It is the plaque's own illumination, not a page glow.
    plaqueGlowMaterial = trackMaterial(
      new THREE.MeshBasicMaterial({
        map: haloTexture,
        color: 0xffd9a0,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    plaqueGlow = new THREE.Mesh(
      trackGeometry(
        new THREE.PlaneGeometry(plaqueWidth * 0.96, plaqueHeight * 0.8),
      ),
      plaqueGlowMaterial,
    );
    plaqueGlow.position.z = -0.018;
    plaqueGroup.add(plaqueGlow);

    // The arrival flare: one contained bloom inside the recess as the number
    // reaches it. It is the plaque receiving the light, not a second number.
    plaqueFlareMaterial = trackMaterial(
      new THREE.MeshBasicMaterial({
        map: haloTexture,
        color: 0xffe3b0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    plaqueFlare = new THREE.Mesh(
      trackGeometry(
        new THREE.PlaneGeometry(plaqueWidth * 1.05, plaqueHeight * 0.86),
      ),
      plaqueFlareMaterial,
    );
    plaqueFlare.position.z = 0.024;
    plaqueFlare.visible = false;
    plaqueGroup.add(plaqueFlare);

    // Screw heads at the corners and a small maple finial beneath the frame.
    const plaqueCornerGeometry = trackGeometry(
      new THREE.SphereGeometry(0.024, 10, 8),
    );
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        const corner = new THREE.Mesh(plaqueCornerGeometry, polishedGold);
        corner.position.set(
          x * (plaqueWidth / 2 - 0.034),
          y * (plaqueHeight / 2 - 0.034),
          0.088,
        );
        plaqueGroup.add(corner);
      }
    }
    const plaqueCrest = new THREE.Mesh(
      trackGeometry(buildPointerLeafGeometry(THREE)),
      gold,
    );
    plaqueCrest.scale.setScalar(0.075);
    plaqueCrest.position.set(0, -plaqueHeight / 2 + 0.012, 0.09);
    plaqueCrest.rotation.z = Math.PI;
    plaqueGroup.add(plaqueCrest);

    const plaqueHeaderMaterial = trackMaterial(
      new THREE.MeshBasicMaterial({
        map: engraving('YOUR LUCKY NUMBER', {
          width: 512,
          height: 96,
          fontSize: 40,
          spacing: 1.6,
          outline: 4,
        }),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const plaqueHeader = new THREE.Mesh(
      trackGeometry(new THREE.PlaneGeometry(0.78, 0.17)),
      plaqueHeaderMaterial,
    );
    plaqueHeader.position.set(0, plaqueHeight / 2 - 0.145, 0.085);
    plaqueGroup.add(plaqueHeader);

    // The black interior itself: a deep, glossy, near-black field set back
    // behind the frame's face so the number reads as recessed into the plate.
    const plaqueInsetMaterial = trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0x020408,
        metalness: 0.7,
        roughness: 0.14,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        emissive: 0x030508,
        emissiveIntensity: 0.6,
        envMapIntensity: 1.2,
      }),
    );
    const plaqueInset = new THREE.Mesh(
      trackGeometry(
        new THREE.PlaneGeometry(plaqueWidth - 0.13, plaqueHeight - 0.13),
      ),
      plaqueInsetMaterial,
    );
    plaqueInset.position.set(0, 0, -0.006);
    plaqueGroup.add(plaqueInset);

    // The empty slot is two real gold bars sitting proud of the black well, not
    // a painted dash: they catch the plaque's own light like the reference's.
    const dashGeometry = trackGeometry(
      new THREE.ExtrudeGeometry(roundedRectShape(THREE, 0.09, 0.03, 0.014), {
        depth: 0.016,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 2,
        curveSegments: 6,
      }),
    );
    plaqueSlotMaterial = trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xffd489,
        metalness: 0.86,
        roughness: 0.18,
        emissive: 0x5a3407,
        emissiveIntensity: 0.5,
        transparent: true,
        // The bars fade to zero opacity when the number lands. Without this they
        // would still write depth and punch an invisible hole in the plaque well.
        depthWrite: false,
        envMapIntensity: 1.8,
      }),
    );
    for (const side of [-1, 1]) {
      const dash = new THREE.Mesh(dashGeometry, plaqueSlotMaterial);
      dash.position.set(side * 0.072, -0.088, 0.078);
      plaqueGroup.add(dash);
    }

    // Laurel sprigs frame the slot: a slender stem with paired leaves, as in the
    // reference, instead of a pair of medallions.
    const laurelLeafGeometry = trackGeometry(new THREE.SphereGeometry(1, 8, 6));
    const laurelStemGeometry = trackGeometry(
      new THREE.CylinderGeometry(0.006, 0.0035, 0.4, 8),
    );
    for (const side of [-1, 1]) {
      const sprig = new THREE.Group();
      sprig.position.set(side * 0.226, -0.062, 0.068);
      sprig.rotation.z = side * -0.16;
      sprig.add(new THREE.Mesh(laurelStemGeometry, warmGold));

      const leafCount = high ? 14 : 9;
      const leaves = new THREE.InstancedMesh(
        laurelLeafGeometry,
        warmGold,
        leafCount,
      );
      leaves.frustumCulled = false;
      const matrix = new THREE.Matrix4();
      const position = new THREE.Vector3();
      const quaternion = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const scale = new THREE.Vector3();
      for (let index = 0; index < leafCount; index += 1) {
        const t = leafCount > 1 ? index / (leafCount - 1) : 0;
        const outward = index % 2 === 0 ? 1 : -1;
        position.set(
          side * outward * (0.024 + 0.014 * Math.sin(t * Math.PI)),
          -0.19 + t * 0.38,
          0.004,
        );
        euler.set(0, 0, side * outward * (0.95 - 0.55 * t));
        quaternion.setFromEuler(euler);
        const size = 0.037 - 0.011 * t;
        scale.set(size * 0.5, size, 0.006);
        matrix.compose(position, quaternion, scale);
        leaves.setMatrixAt(index, matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
      sprig.add(leaves);
      plaqueGroup.add(sprig);
    }

    // ── The gold colour bar beneath the bowl ───────────────────────────────
    const barBody = new THREE.Mesh(
      trackGeometry(
        new THREE.ExtrudeGeometry(
          roundedRectShape(
            THREE,
            METER_LAYOUT.colourBar.width,
            METER_LAYOUT.colourBar.height,
            0.08,
          ),
          {
            depth: 0.05,
            bevelEnabled: true,
            bevelThickness: 0.016,
            bevelSize: 0.014,
            bevelSegments: 2,
            curveSegments: 8,
          },
        ),
      ),
      gold,
    );
    barGroup.add(barBody);

    // A recessed bronze field inside the gilt frame, with turned end caps: the
    // bar reads as a cast nameplate rather than a printed strip.
    const barField = new THREE.Mesh(
      trackGeometry(
        new THREE.ExtrudeGeometry(
          roundedRectShape(
            THREE,
            METER_LAYOUT.colourBar.width * 0.9,
            METER_LAYOUT.colourBar.height * 0.7,
            0.05,
          ),
          {
            depth: 0.012,
            bevelEnabled: true,
            bevelThickness: 0.006,
            bevelSize: 0.008,
            bevelSegments: 1,
            curveSegments: 8,
          },
        ),
      ),
      bronze,
    );
    barField.position.set(0, -0.008, 0.052);
    barGroup.add(barField);

    const barCapGeometry = trackGeometry(
      new THREE.CylinderGeometry(0.034, 0.042, 0.06, 12),
    );
    barCapGeometry.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(barCapGeometry, polishedGold);
      cap.position.set(
        side * (METER_LAYOUT.colourBar.width / 2 - 0.02),
        0,
        0.03,
      );
      barGroup.add(cap);
    }

    const barLabelMaterial = trackMaterial(
      new THREE.MeshBasicMaterial({
        map: engraving('YOUR LUCKY COLOUR', {
          width: 512,
          height: 96,
          fontSize: 36,
          spacing: 1.4,
          outline: 4,
        }),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const barLabel = new THREE.Mesh(
      trackGeometry(new THREE.PlaneGeometry(0.9, 0.13)),
      barLabelMaterial,
    );
    // The caption owns the taller frame's upper band; the visitor's reading sits
    // in the body below it as DOM text.
    barLabel.position.set(0, METER_LAYOUT.colourBar.labelY, 0.078);
    barGroup.add(barLabel);
  }

  // ── Lucky Number inside the selected chamber ───────────────────────────
  const numberCentreRadius =
    (METER_LAYOUT.wheel.chamberInnerRadius +
      METER_LAYOUT.wheel.chamberOuterRadius) /
    2;
  const numberCentre = {
    x:
      METER_LAYOUT.wheel.x +
      numberCentreRadius * Math.sin((POINTER_ANGLE_DEGREES * Math.PI) / 180),
    y:
      METER_LAYOUT.wheel.y +
      numberCentreRadius * Math.cos((POINTER_ANGLE_DEGREES * Math.PI) / 180),
  };
  // A world-space horizontal clip reveals the number from the top down as the
  // chamber drains, exactly as the liquid falls.
  const numberClip = new THREE.Plane(
    new THREE.Vector3(0, 1, 0),
    -(numberCentre.y + 0.18),
  );
  const numberMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: null,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      clippingPlanes: [numberClip],
    }),
  );
  if (renderer) renderer.localClippingEnabled = true;
  const numberPlane = new THREE.Mesh(
    trackGeometry(new THREE.PlaneGeometry(0.36, 0.36)),
    numberMaterial,
  );
  numberPlane.position.set(numberCentre.x, numberCentre.y, 0.2);
  numberPlane.visible = false;
  root.add(numberPlane);
  let numberTexture = null;
  let shownNumber = null;

  // ── Pour stream ────────────────────────────────────────────────────────
  const streamCurve = new THREE.CatmullRomCurve3(
    [
      METER_LAYOUT.spout.mouth,
      [-0.782, -0.66, 0.055],
      [-0.78, -0.73, 0.06],
      [-0.78, -0.8, 0.06],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.4,
  );
  const streamGeometry = trackGeometry(
    new THREE.TubeGeometry(streamCurve, 48, 0.022, 8, false),
  );
  const streamMaterial = trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xa65e3b,
      emissive: 0x5c250f,
      emissiveIntensity: 0.5,
      metalness: 0.02,
      roughness: 0.16,
      transparent: true,
      opacity: 0.98,
      envMapIntensity: 1.3,
    }),
  );
  const stream = new THREE.Mesh(streamGeometry, streamMaterial);
  stream.name = 'vessel-stream';
  stream.renderOrder = 4;
  root.add(stream);

  const streamGlowMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xffc08a,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const streamGlowGeometry = trackGeometry(
    new THREE.TubeGeometry(streamCurve, 48, 0.05, 6, false),
  );
  const streamGlow = new THREE.Mesh(streamGlowGeometry, streamGlowMaterial);
  streamGlow.name = 'vessel-stream-glow';
  streamGlow.renderOrder = 5;
  root.add(streamGlow);

  const splashMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xffd2a4,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const splashGeometry = trackGeometry(new THREE.RingGeometry(0.03, 0.055, 36));
  const splash = new THREE.Mesh(splashGeometry, splashMaterial);
  splash.name = 'vessel-splash';
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(
    METER_LAYOUT.vessel.x,
    -0.66,
    METER_LAYOUT.vessel.z + 0.02,
  );
  splash.renderOrder = 6;
  root.add(splash);

  const dropletMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0xffd6ac,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const dropletGeometry = trackGeometry(new THREE.SphereGeometry(0.02, 8, 6));
  const droplet = new THREE.Mesh(dropletGeometry, dropletMaterial);
  droplet.name = 'vessel-droplet';
  droplet.renderOrder = 6;
  root.add(droplet);

  // ── The Lucky Number's independent flight ──────────────────────────────
  // The number is its own dimensional object: a gold token with the engraved
  // numeral, its own halo and a short trail. It leaves the selected cup after
  // the drain, never the spout, and seats itself in the plaque.
  const tokenGroup = new THREE.Group();
  tokenGroup.name = 'number-token';
  tokenGroup.visible = false;
  root.add(tokenGroup);

  const tokenPlate = new THREE.Mesh(
    trackGeometry(
      new THREE.ExtrudeGeometry(
        roundedRectShape(
          THREE,
          NUMBER_TOKEN.plate.width,
          NUMBER_TOKEN.plate.height,
          NUMBER_TOKEN.plate.radius,
        ),
        {
          depth: NUMBER_TOKEN.plate.depth,
          bevelEnabled: true,
          bevelThickness: NUMBER_TOKEN.plate.bevel,
          bevelSize: NUMBER_TOKEN.plate.bevel,
          bevelSegments: 2,
          curveSegments: 8,
        },
      ),
    ),
    trackMaterial(
      materials
        .gold({
          roughness: 0.2,
          metalness: 0.75,
          envMapIntensity: 1.6,
          emissive: 0x3a2306,
          emissiveIntensity: 0.16,
        })
        .clone(),
    ),
  );
  // The token is magic in the air, not a solid object in the scene: it draws
  // over the wheel and the plaque so the number is never hidden behind the
  // instrument while it travels. The numeral then yields to the DOM value.
  tokenPlate.material.depthTest = false;
  tokenPlate.material.depthWrite = false;
  tokenPlate.renderOrder = 4;
  tokenGroup.add(tokenPlate);

  const numeralMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: null,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  // The numeral plane must clear the plate's true front face. An extruded
  // bevel adds its thickness beyond `depth`, so placing the glyph at `depth`
  // (or just past it) buries it inside opaque gold — the blank-tile defect.
  const numeralPlane = new THREE.Mesh(
    trackGeometry(
      new THREE.PlaneGeometry(
        NUMBER_TOKEN.numeral.size,
        NUMBER_TOKEN.numeral.size,
      ),
    ),
    numeralMaterial,
  );
  numeralPlane.position.z = NUMBER_TOKEN_NUMERAL_Z;
  // The glyph draws after the path and its own soft light, so the light never
  // washes the numeral out.
  numeralPlane.renderOrder = 6;
  tokenGroup.add(numeralPlane);

  const tokenHaloTexture = radialTexture(THREE, [
    [0, 'rgba(255, 236, 180, 0.85)'],
    [0.4, 'rgba(255, 190, 90, 0.35)'],
    [1, 'rgba(255, 160, 40, 0)'],
  ]);
  // A soft dark field behind the cream glyph: the plate stays the gold carrier,
  // but the numeral is the brightest, most readable thing on it.
  const numeralFieldMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: tokenHaloTexture,
      color: 0x090502,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  const numeralField = new THREE.Mesh(
    trackGeometry(
      new THREE.PlaneGeometry(
        NUMBER_TOKEN.numeral.size * 1.22,
        NUMBER_TOKEN.numeral.size * 1.22,
      ),
    ),
    numeralFieldMaterial,
  );
  numeralField.position.z = NUMBER_TOKEN_NUMERAL_Z - 0.008;
  numeralField.renderOrder = 4;
  tokenGroup.add(numeralField);

  const tokenHaloMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: tokenHaloTexture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.7,
    }),
  );
  const tokenHalo = new THREE.Mesh(
    trackGeometry(
      new THREE.PlaneGeometry(NUMBER_TOKEN.halo.size, NUMBER_TOKEN.halo.size),
    ),
    tokenHaloMaterial,
  );
  tokenHalo.position.z = -0.05;
  tokenGroup.add(tokenHalo);

  // The numeral's own soft light sits just in front of the plate's face and
  // behind the glyph. It is what makes the numeral, not its gold carrier, the
  // brightest thing in the air.
  const numeralGlowMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: tokenHaloTexture,
      color: 0xffedc6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  const numeralGlow = new THREE.Mesh(
    trackGeometry(
      new THREE.PlaneGeometry(NUMBER_TOKEN.glow.size, NUMBER_TOKEN.glow.size),
    ),
    numeralGlowMaterial,
  );
  numeralGlow.position.z = NUMBER_TOKEN_NUMERAL_Z - 0.004;
  numeralGlow.renderOrder = 5;
  tokenGroup.add(numeralGlow);

  const trailMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: tokenHaloTexture,
      color: 0xffcf82,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
  );
  const trailGeometry = trackGeometry(new THREE.PlaneGeometry(0.2, 0.2));
  const trailSprites = [];
  for (let index = 0; index < NUMBER_TOKEN.trailCount; index += 1) {
    const sprite = new THREE.Mesh(trailGeometry, trailMaterial);
    sprite.visible = false;
    root.add(sprite);
    trailSprites.push(sprite);
  }

  // ── The illuminated transfer path ──────────────────────────────────────
  // Two additive ribbons follow the number's own curve: a soft outer glow and
  // a bright core. Their drawn length is the storyboard's transfer progress, so
  // the light's head and the numeral can never separate. A contained head glow
  // marks the leading edge, and the whole group is hidden outside the window.
  const beamTexture = beamRibbonTexture(THREE);
  const beamGlowMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: beamTexture,
      color: 0xffc46a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const beamCoreMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: beamTexture,
      color: 0xfff4d6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const beamGroup = new THREE.Group();
  beamGroup.name = 'number-transfer-beam';
  beamGroup.visible = false;
  root.add(beamGroup);
  const beamHeadMaterial = trackMaterial(
    new THREE.MeshBasicMaterial({
      map: tokenHaloTexture,
      color: 0xffe9c0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  const beamHead = new THREE.Mesh(
    trackGeometry(
      new THREE.PlaneGeometry(TRANSFER_BEAM.headSize, TRANSFER_BEAM.headSize),
    ),
    beamHeadMaterial,
  );
  beamHead.renderOrder = 2;
  beamHead.visible = false;
  beamGroup.add(beamHead);
  let beamKey = '';
  let beamGlow = null;
  let beamCore = null;

  let flightPoints = [];
  let flightPathKey = '';

  /**
   * The token leaves the cup the wheel lands on. The selected index is
   * published while the wheel is still spinning, so the path is built from the
   * landing angle the scene is easing toward — never from the angle the wheel
   * happens to be passing through on the frame the index becomes known — and
   * it is rebuilt if the selection or that landing angle changes.
   */
  function ensureFlightPath() {
    if (selectedIndex < 0) return;
    const key = `${selectedIndex}:${state.targetWheelAngle.toFixed(3)}`;
    if (flightPoints.length > 0 && key === flightPathKey) return;
    flightPoints = numberTransferPath({
      index: selectedIndex,
      wheelAngle: state.targetWheelAngle,
    });
    flightPathKey = key;
  }

  /**
   * Rebuilds the two ribbons whenever the number's path changes. The path is
   * published before the transfer starts, so this normally runs once per
   * reading and never inside the flight itself.
   */
  function ensureBeam() {
    if (flightPoints.length === 0) return;
    const key = flightPathKey || `${selectedIndex}`;
    if (beamCore && beamGlow && key === beamKey) return;
    beamKey = key;
    if (beamCore && beamGlow) {
      beamGroup.remove(beamCore);
      beamGroup.remove(beamGlow);
      beamCore.geometry.dispose();
      beamGlow.geometry.dispose();
    }
    beamGlow = new THREE.Mesh(
      trackGeometry(
        beamRibbonGeometry(
          THREE,
          flightPoints,
          TRANSFER_BEAM.glowWidth,
          TRANSFER_BEAM.samples,
        ),
      ),
      beamGlowMaterial,
    );
    beamGlow.renderOrder = 1;
    beamCore = new THREE.Mesh(
      trackGeometry(
        beamRibbonGeometry(
          THREE,
          flightPoints,
          TRANSFER_BEAM.coreWidth,
          TRANSFER_BEAM.samples,
        ),
      ),
      beamCoreMaterial,
    );
    beamCore.renderOrder = 2;
    beamGroup.add(beamGlow);
    beamGroup.add(beamCore);
  }

  // ── Ambient dust ───────────────────────────────────────────────────────
  const dust = createParticleField(THREE, {
    count: constrained ? 18 : 38,
    quality: stage.quality,
    color: 0xffd9a0,
    size: 0.012,
    spread: { x: 1.5, y: 2.2, z: 0.8 },
    drift: 0.14,
    seed: 23,
  });
  // A soft round sprite generated once, in memory: a solid core inside half the
  // radius and a warm falloff to the edge. A square point at five CSS pixels
  // would read as a hot pixel; this gives the mote a real body and glow without
  // a committed image asset, a canvas, or a second particle surface.
  let dustTexture = null;
  if (dust.points && typeof THREE.DataTexture === 'function') {
    const spriteSize = 64;
    const data = new Uint8Array(spriteSize * spriteSize * 4);
    for (let y = 0; y < spriteSize; y += 1) {
      for (let x = 0; x < spriteSize; x += 1) {
        const dx = ((x + 0.5) / spriteSize) * 2 - 1;
        const dy = ((y + 0.5) / spriteSize) * 2 - 1;
        const radius = Math.min(1, Math.hypot(dx, dy));
        const core = radius <= 0.5 ? 1 : Math.max(0, 1 - (radius - 0.5) / 0.5);
        const warm = Math.min(1, radius / 0.85);
        const index = (y * spriteSize + x) * 4;
        data[index] = 255;
        data[index + 1] = Math.round(248 - warm * 60);
        data[index + 2] = Math.round(226 - warm * 150);
        data[index + 3] = Math.round(255 * Math.pow(core, 1.6));
      }
    }
    dustTexture = new THREE.DataTexture(
      data,
      spriteSize,
      spriteSize,
      THREE.RGBAFormat,
    );
    dustTexture.needsUpdate = true;
    if (THREE.SRGBColorSpace) dustTexture.colorSpace = THREE.SRGBColorSpace;
    dust.points.material.map = dustTexture;
    dust.points.material.needsUpdate = true;
  }
  if (dust.points) {
    dust.points.name = 'lucky-meter-dust';
    dust.points.position.y = 0.2;
    root.add(dust.points);
  }

  // ── Sound reactivity ──────────────────────────────────────────────────
  // On the 3D tiers the meter follows the same shared envelope as the rest of
  // the creative layer. Four approved visual systems answer the existing mix:
  // the twelve cells' internal glow (level), the selected chamber's liquid
  // (bass), the crystal vessel (level) and the tier light rig with its bounded
  // motes (level, transient and highs). Each holder is a plain number the
  // shared bindings write between frames; `update` reads it where the matching
  // uniform is already published, so no material, node, analyser or frame loop
  // is added here.
  const audio =
    soundReactive && surface.reactive
      ? {
          cells: { glow: 1 },
          liquid: { glow: 1 },
          vessel: { glow: 1 },
          motes: { sparkle: 0 },
          rig: { level: 0, accent: 0 },
          unbind: [],
        }
      : null;

  if (audio) {
    const { reactive } = surface;
    audio.unbind.push(
      // Silence stays the authored 1, so attaching the analyser never dims
      // the resting meter; the sound only lifts it from there.
      reactive.bindValue(audio.cells, 'glow', {
        band: 'level',
        min: 1,
        max: 1.32,
        smoothing: 0.3,
      }),
      reactive.bindValue(audio.liquid, 'glow', {
        band: 'bass',
        min: 1,
        max: 1.18,
        smoothing: 0.26,
      }),
      // The crystal keeps its authored brightness while the mix is silent;
      // the level only lifts it while a cue is playing.
      reactive.bindValue(audio.vessel, 'glow', {
        band: 'level',
        min: 1,
        max: 1.24,
        smoothing: 0.34,
      }),
      // The shared particle binding follows level, while the approved band for
      // the motes is the highs: bind that band and apply it through the
      // field's own `setIntensity` next to its authored intensity.
      reactive.bindValue(audio.motes, 'sparkle', {
        band: 'highs',
        min: 0,
        max: 1,
        smoothing: 0.4,
      }),
      // The rig's breathing and its restrained accents come from two bands,
      // so they are bound separately and published through the rig's own
      // `pulse`, whose decay stays authored by the lighting module.
      reactive.bindValue(audio.rig, 'level', {
        band: 'level',
        min: 0,
        max: 1,
        smoothing: 0.4,
      }),
      reactive.bindValue(audio.rig, 'accent', {
        band: 'transient',
        min: 0,
        max: 1,
        smoothing: 0.6,
      }),
    );
  }

  /**
   * Scales a multiplicative response toward the authored value; `0` is authored.
   * The tier scale keeps the high tier exact and makes the balanced response a
   * little fuller than the constrained one, whose material and shader reductions
   * stay untouched.
   */
  function tuned(value, factor) {
    return 1 + (value - 1) * factor * reactiveScale;
  }

  // ── State ──────────────────────────────────────────────────────────────
  const state = {
    wheelAngle: 0,
    targetWheelAngle: 0,
    drain: 0,
    targetDrain: 0,
    vesselFill: 0,
    targetVesselFill: 0,
    pour: 0,
    targetPour: 0,
    leaf: 0,
    targetLeaf: 0,
    beam: 0,
    targetBeam: 0,
    numberReveal: 0,
    targetNumberReveal: 0,
    // True once the DOM value has mounted: the seated 3D numeral yields in the
    // same frame, so the plaque is never blank and never shows two numbers.
    numberSettled: false,
    phase: 'idle',
    colour: new THREE.Color(0xf5c451),
    targetColour: new THREE.Color(0xf5c451),
  };

  let selectedIndex = -1;
  const streamGeometries = [streamGeometry, streamGlowGeometry];
  let settleStart = null;
  // The previous frame's elapsed seconds, so every smoothing pass can use real
  // time instead of a fixed fraction per frame.
  let lastFrameSeconds = 0;
  let idleStopped = false;
  let pointerWakeAt = 0;
  // Only the development Workbench auditions a cue against a settled meter.
  let auditioning = false;
  // The Spark's writing window keeps the settled scene awake; the field then
  // stays lifted for a short hold before the existing settle stop resumes.
  let sparkWriting = false;
  let sparkHoldUntil = 0;
  let dustWriting = 0;

  function setChamberPalette(palette) {
    const colours = Array.isArray(palette) ? palette : [];
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const colour = colours[index];
      if (!colour) continue;
      // The cell wears the seasonal Lucky Colour exactly as the palette defines
      // it. Depth and gloss come from the material and its lighting, never from
      // shifting the hue, saturation or lightness of the visitor's colour.
      chamberFills[index].material.uniforms.uColor.value.set(colour.hex);
      chamberFills[index].glassMaterial.uniforms.uColor.value.set(colour.hex);
    }
  }

  function setSelectedIndex(index) {
    const next = Number.isInteger(index) ? index : -1;
    if (next !== selectedIndex) flightPoints = [];
    selectedIndex = next;
  }

  let hasSelectedHue = false;
  const selectedVesselColour = new THREE.Color();

  /**
   * Copies the reading's colour into an existing material/light colour. The
   * hue is never shifted: only saturation and lightness may move, so a crystal
   * highlight can brighten the selected colour without replacing it.
   */
  function tintSelected(target, saturation = 0, lightness = 0) {
    target.copy(state.colour).offsetHSL(0, saturation, lightness);
    return target;
  }

  /**
   * Blends the authored empty-vessel finish toward the selected hue with the
   * liquid's fill. The result is available from the start for the wheel, but
   * the receiving bowl itself stays neutral until its own liquid arrives.
   */
  function blendVesselTint(
    target,
    authored,
    reveal,
    saturation = 0,
    lightness = 0,
    scale = 1,
  ) {
    return blendVesselColour(
      target,
      selectedVesselColour,
      authored,
      state.colour,
      reveal,
      saturation,
      lightness,
      scale,
    );
  }

  function restoreAuthoredVessel() {
    bowlGlassMaterial.uniforms.uTint.value.copy(authoredVessel.glassTint);
    bowlGlassMaterial.uniforms.uTintDeep.value.copy(
      authoredVessel.glassDeepTint,
    );
    bowlRimMaterial.uniforms.uTint.value.copy(authoredVessel.rimTint);
    bowlRimMaterial.uniforms.uTintDeep.value.copy(authoredVessel.rimDeepTint);
    vesselEdge.color.copy(authoredVessel.edge);
    if (bowlRimLight) {
      bowlRimLight.color.copy(authoredVessel.rimLight);
      bowlRimLight.intensity = authoredVessel.rimLightIntensity;
    }
    liquidLight.color.copy(authoredVessel.liquidLight);
    liquidLight.intensity = authoredVessel.liquidLightIntensity;
  }

  let needsColourSnap = false;

  function applyColour(hex) {
    // Midnight clears the reading. The empty READY vessel must return to its
    // authored crystal finish rather than keep yesterday's selected hue.
    if (hex === null) {
      const hadSelectedHue = hasSelectedHue;
      hasSelectedHue = false;
      // The next reading must not interpolate from yesterday's hue. Snap its
      // first frame to the new target while the empty vessel stays authored.
      needsColourSnap = needsColourSnap || hadSelectedHue;
      restoreAuthoredVessel();
      return;
    }
    if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return;
    state.targetColour.set(hex);
    if (needsColourSnap) {
      state.colour.set(hex);
      needsColourSnap = false;
    }
    hasSelectedHue = true;
  }

  function update(frameElapsed = 0) {
    const secs = Number(frameElapsed) || 0;
    const delta = frameDelta(lastFrameSeconds, secs);
    lastFrameSeconds = secs;
    // One clock for every custom material: bubbles drift and facets sparkle
    // without each material owning a timer.
    for (const material of animatedMaterials) {
      const time = material.uniforms?.uTime;
      if (time) time.value = secs;
    }

    // The wheel angle is already a pure function of elapsed time in the reveal
    // (`sampleColourSpin`), sampled once per animation frame. It is assigned
    // directly: a second per-frame smoothing pass would lag the eased target and
    // make the landing depend on the display's refresh rate. The leaf-exit
    // progress follows the same rule, so the medallion's flip is exactly the
    // storyboard's progress and nothing else.
    state.wheelAngle = state.targetWheelAngle;
    state.leaf = state.targetLeaf;
    // The remaining channels keep their authored feel, now as a function of real
    // elapsed seconds instead of a fixed fraction per frame, so a 30 Hz device
    // and a 120 Hz device converge identically.
    state.drain = dampPerFrame(state.drain, state.targetDrain, 0.2, delta);
    state.vesselFill = dampPerFrame(
      state.vesselFill,
      state.targetVesselFill,
      0.18,
      delta,
    );
    state.pour = dampPerFrame(state.pour, state.targetPour, 0.3, delta);
    state.beam = dampPerFrame(state.beam, state.targetBeam, 0.22, delta);
    state.numberReveal = dampPerFrame(
      state.numberReveal,
      state.targetNumberReveal,
      0.22,
      delta,
    );
    state.colour.lerp(state.targetColour, dampPerFrame(0, 1, 0.16, delta));

    wheelGroup.rotation.z = -state.wheelAngle * DEG2RAD;

    // The medallion is a real gold object that turns over and settles as the
    // small ornament at the top of the well. It stays visible: the percentage
    // is revealed behind it, never cross-faded through it.
    centreGroup.rotation.z = -wheelGroup.rotation.z;
    const leaf = clamp01(state.leaf);
    const flip = medallionFlip(leaf);
    const float = state.phase === 'idle' ? Math.sin(secs * 1.15) * 0.012 : 0;
    medallion.rotation.y = flip.turn;
    medallion.rotation.z = flip.tilt + float;
    medallion.position.y = 0.01 + flip.lift + float;
    medallion.position.z = 0.16 + (flip.lift / MEDALLION_FLIP_END.lift) * 0.01;
    medallion.scale.setScalar(MEDALLION_SCALE * flip.scale);
    // One specular lift rides the turn, so the gold reads as struck metal at
    // every point of the flip instead of a flat cut-out.
    medallionMaterial.emissiveIntensity =
      medallionRestEmissive + clamp01(flip.glint) * 0.5;
    medallionMaterial.opacity = 1;
    medallion.visible = true;

    // Every cup is full except the selected one. Only the selected cup's liquid
    // column shortens; its glass, bezel and rim stay exactly where they are, and
    // the other eleven never move.
    const choreo = state.choreography || {};
    const focus = clamp01(choreo.focus ?? 0);
    const rimGlow = clamp01(choreo.rim ?? 0);
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const chamber = chamberFills[index];
      const isSelected = index === selectedIndex;
      const fill = isSelected ? 1 - clamp01(state.drain) : 1;
      chamber.mesh.scale.y = Math.max(0.001, fill);
      // The level scale matches the mesh scale, so the cut edge shrinks with
      // the block instead of staying at a fixed screen height as it drains.
      chamber.material.uniforms.uLevel.value =
        CHAMBER_LIQUID_LEVEL * Math.max(0.001, fill);
      // The shared envelope lifts every cell; the selected cup's
      // liquid answers a little further, as the approved active chamber, and
      // the Workbench's tuning only scales how far each band travels.
      if (audio) {
        chamber.material.uniforms.uGlow.value =
          tuned(audio.cells.glow, tuning.level) *
          (isSelected ? tuned(audio.liquid.glow, tuning.bass) : 1);
      }
      chamber.mesh.visible = fill > 0.004;
      // The selected cup wears a bright gold rim while the other eleven settle
      // to a quiet edge, so the colour under the pointer reads at a glance.
      chamber.rimMaterial.opacity = isSelected
        ? 0.6 + rimGlow * 0.4
        : 0.14 + (1 - focus) * 0.06;
      // The other glass faces thin slightly once a colour is chosen, leaving the
      // selected chamber's colour and rim the clearest, most saturated jewel.
      chamber.glassMaterial.uniforms.uOpacity.value =
        selectedIndex >= 0 && !isSelected ? 0.84 : 1;
    }

    bannerTextMaterial.opacity = 0.8 + clamp01(choreo.banner ?? 0) * 0.2;
    bannerEnamelMaterial.emissiveIntensity =
      0.36 + clamp01(choreo.banner ?? 0) * 0.42;
    spoutChannelMaterial.opacity = clamp01(choreo.pourGlow ?? 0) * 0.8;
    tintSelected(spoutChannelMaterial.color, -0.05, 0.08);
    // The empty slot stays readable through the flight and yields only as the
    // token actually reaches the recess.
    if (plaqueSlotMaterial) {
      const slotFade = clamp01((clamp01(state.numberReveal) - 0.7) / 0.2);
      plaqueSlotMaterial.opacity = 1 - slotFade * slotFade * (3 - 2 * slotFade);
    }

    // The plaque's interior warms as the number approaches, receives one
    // contained flare on arrival, and settles into the finished reading.
    if (
      plaqueGlowMaterial &&
      plaqueGlow &&
      plaqueFlareMaterial &&
      plaqueFlare
    ) {
      const arrivalFlare = Math.sin(
        clamp01((clamp01(state.numberReveal) - 0.78) / 0.22) * Math.PI,
      );
      plaqueGlowMaterial.opacity =
        (state.phase === 'idle' ? 0.08 : 0.22) +
        clamp01(state.numberReveal) * 0.34 +
        clamp01(choreo.plaque ?? 0) * 0.24 +
        arrivalFlare * 0.16;
      plaqueGlow.scale.setScalar(1 + arrivalFlare * 0.08);
      plaqueFlareMaterial.opacity = arrivalFlare * 0.46;
      plaqueFlare.visible = plaqueFlareMaterial.opacity > 0.004;
    }

    // Crystal glints ride the bowl continuously and quicken as it fills. The
    // glass itself is lit by the same choreography, so the highlights and the
    // light on the facets always agree.
    const bowlGlow = clamp01(choreo.bowl ?? 0);
    for (const sparkle of sparkles) {
      const pulse = Math.max(0, Math.sin(secs * sparkle.rate + sparkle.phase));
      sparkle.sprite.material.opacity =
        0.1 +
        Math.pow(pulse, 6) * (0.5 + state.vesselFill * 0.3 + bowlGlow * 0.2);
    }
    bowlRimMaterial.uniforms.uBrightness.value = 1.35 + bowlGlow * 0.5;
    if (audio) {
      bowlGlassMaterial.uniforms.uBrightness.value =
        vesselBrightness * tuned(audio.vessel.glow, tuning.level);
    }

    // Only the selected cup empties; the bowl is the colour's destination, not
    // a second drain.
    const vesselFill = clamp01(state.vesselFill);
    const liquidLevel =
      BOWL_LIQUID_BASE + vesselFill * (BOWL_LIQUID_TOP - BOWL_LIQUID_BASE);
    const surfaceRadius = bowlInnerRadiusAt(liquidLevel) * BOWL_LIQUID_INSET;
    liquid.visible = vesselFill > 0.002;
    liquidMaterial.uniforms.uLevel.value = liquidLevel;
    liquidMaterial.uniforms.uOpacity.value = liquid.visible ? 1 : 0;
    tintSelected(
      liquidMaterial.uniforms.uColor.value,
      VESSEL_COLOUR_TUNING.liquid.saturation,
      VESSEL_COLOUR_TUNING.liquid.lightness,
    );
    liquidSurface.position.y = liquidLevel + 0.004;
    liquidSurface.scale.setScalar(surfaceRadius);
    // The surface layers keep the selected hue. Their former +0.24/+0.30
    // lightness lifts, combined with additive blending over bright crystal,
    // were what turned a dark green or red into a pale wash.
    tintSelected(
      liquidSurfaceMaterial.color,
      VESSEL_COLOUR_TUNING.surface.saturation,
      VESSEL_COLOUR_TUNING.surface.lightness,
    );
    liquidSurfaceMaterial.opacity =
      vesselFill > 0.02 ? VESSEL_COLOUR_TUNING.surface.opacity : 0;
    meniscus.position.y = liquidLevel + 0.008;
    meniscus.scale.setScalar(surfaceRadius);
    tintSelected(
      meniscusMaterial.color,
      VESSEL_COLOUR_TUNING.meniscus.saturation,
      VESSEL_COLOUR_TUNING.meniscus.lightness,
    );
    meniscusMaterial.opacity =
      vesselFill > 0.02 ? VESSEL_COLOUR_TUNING.meniscus.opacity : 0;
    liquidSheen.position.y = liquidLevel + 0.01;
    liquidSheen.scale.setScalar(surfaceRadius * 1.02);
    tintSelected(
      liquidSheenMaterial.color,
      VESSEL_COLOUR_TUNING.sheen.saturation,
      VESSEL_COLOUR_TUNING.sheen.lightness,
    );
    liquidSheenMaterial.opacity =
      vesselFill > 0.02 ? VESSEL_COLOUR_TUNING.sheen.opacity : 0;
    if (hasSelectedHue) {
      blendVesselTint(
        liquidLight.color,
        authoredVessel.liquidLight,
        vesselFill,
      );
      liquidLight.intensity = blendVesselIntensity(
        authoredVessel.liquidLightIntensity,
        VESSEL_COLOUR_TUNING.liquidLight.baseIntensity,
        VESSEL_COLOUR_TUNING.liquidLight.fillLift,
        vesselFill,
      );
    } else {
      liquidLight.color.copy(authoredVessel.liquidLight);
      liquidLight.intensity = authoredVessel.liquidLightIntensity;
    }
    liquidLight.position.y =
      BOWL_LIQUID_BASE +
      (liquidLevel - BOWL_LIQUID_BASE) *
        VESSEL_AUTHORED_LIGHTS.liquid.fillFollow;
    // The crystal is a tinted lens in front of the liquid. As the bowl fills,
    // its ambient tint blends from the authored empty finish to the reading's
    // hue, so the glass cannot announce the result before the liquid arrives.
    if (hasSelectedHue) {
      blendVesselTint(
        bowlGlassMaterial.uniforms.uTint.value,
        authoredVessel.glassTint,
        vesselFill,
        VESSEL_COLOUR_TUNING.glass.saturation,
        VESSEL_COLOUR_TUNING.glass.lightness,
      );
      // Three.js stores these components linearly, so a negative HSL
      // lightness offset clamps a dark Evergreen to black. Darken the deep
      // tint multiplicatively instead; the hue is untouched.
      blendVesselTint(
        bowlGlassMaterial.uniforms.uTintDeep.value,
        authoredVessel.glassDeepTint,
        vesselFill,
        VESSEL_COLOUR_TUNING.glass.deepSaturation,
        0,
        VESSEL_COLOUR_TUNING.glass.deepScale,
      );
      blendVesselTint(
        bowlRimMaterial.uniforms.uTint.value,
        authoredVessel.rimTint,
        vesselFill,
        VESSEL_COLOUR_TUNING.rim.saturation,
        VESSEL_COLOUR_TUNING.rim.lightness,
      );
      blendVesselTint(
        bowlRimMaterial.uniforms.uTintDeep.value,
        authoredVessel.rimDeepTint,
        vesselFill,
        VESSEL_COLOUR_TUNING.rim.deepSaturation,
        0,
        VESSEL_COLOUR_TUNING.rim.deepScale,
      );
      blendVesselTint(
        vesselEdge.color,
        authoredVessel.edge,
        vesselFill,
        VESSEL_COLOUR_TUNING.edge.saturation,
        VESSEL_COLOUR_TUNING.edge.lightness,
      );
      if (bowlRimLight) {
        blendVesselTint(
          bowlRimLight.color,
          authoredVessel.rimLight,
          vesselFill,
          VESSEL_COLOUR_TUNING.rimLight.saturation,
          VESSEL_COLOUR_TUNING.rimLight.lightness,
        );
        bowlRimLight.intensity = blendVesselIntensity(
          authoredVessel.rimLightIntensity,
          VESSEL_COLOUR_TUNING.rimLight.baseIntensity,
          VESSEL_COLOUR_TUNING.rimLight.fillLift,
          vesselFill,
        );
      }
    }

    // The stream exists only while colour is arriving; the vessel never drains.
    const pour = clamp01(state.pour);
    const streamVisible = pour > 0.02 && vesselFill < 0.998;
    stream.visible = streamVisible;
    streamGlow.visible = streamVisible;
    droplet.visible = streamVisible;
    if (streamVisible) {
      for (const geometry of streamGeometries) {
        const indexCount = geometry.index ? geometry.index.count : 0;
        if (indexCount > 0)
          geometry.setDrawRange(
            0,
            Math.max(6, Math.floor(indexCount * Math.min(1, pour * 1.2))),
          );
      }
      tintSelected(streamMaterial.color, -0.02, 0.01);
      streamMaterial.emissive.copy(state.colour).multiplyScalar(0.32);
      tintSelected(streamGlowMaterial.color, -0.05, 0.08);
      const head = streamCurve.getPointAt(Math.min(0.999, Math.max(0, pour)));
      droplet.position.copy(head);
      droplet.scale.set(1, 1.5 + Math.sin(secs * 12) * 0.12, 1);
      tintSelected(dropletMaterial.color, -0.05, 0.08);
      const impactY = METER_LAYOUT.vessel.y + liquidLevel + 0.02;
      splash.position.y = impactY;
      const pulse = (secs * 1.9) % 1;
      splash.scale.setScalar(0.5 + pulse * 1.6);
      splashMaterial.opacity = (1 - pulse) * 0.55;
      tintSelected(splashMaterial.color, -0.08, 0.12);
    } else {
      splashMaterial.opacity = 0;
    }

    // The Lucky Number is its own object. It forms in the selected cup while
    // the liquid falls, then leaves the cup, flies a continuous arc in front of
    // the instrument and seats itself in the plaque's recess. It never touches
    // the spout, the stream or the bowl.
    const transfer = clamp01(state.numberReveal);
    ensureFlightPath();
    const presence = numberTokenPresence(transfer);
    // The seated numeral is the bridge between the flight and the DOM value: it
    // stays in the recess through the settle and is removed in the same frame
    // the DOM panel mounts.
    const flying =
      presence.visible && flightPoints.length > 0 && !state.numberSettled;
    tokenGroup.visible = flying;
    if (flying) {
      const head = sampleNumberPath(
        flightPoints,
        presence.seated ? 1 : transfer,
      );
      // The flight ends just in front of the plaque; the last tenth of the
      // window carries the numeral back onto the recess's face so it is seated
      // where the DOM value will appear.
      const seatedZ = METER_LAYOUT.plaque.z + 0.05;
      tokenGroup.position.set(
        head.x,
        head.y,
        head.z + (seatedZ - head.z) * presence.seat,
      );
      tokenGroup.quaternion.copy(camera.quaternion);
      tokenGroup.rotateZ(
        presence.seated ? 0 : Math.sin(transfer * Math.PI * 2) * 0.14,
      );
      tokenGroup.scale.setScalar(presence.scale);
      // The numeral is the subject: fully opaque, while the plate and its halo
      // are held well below it so the glyph is the brightest thing in the air.
      numeralMaterial.opacity = presence.numeralOpacity;
      numeralGlowMaterial.opacity = presence.glowOpacity;
      tokenHaloMaterial.opacity = presence.haloOpacity;
      // Once seated, the carrier and its halo step away and only the glyph and
      // its soft light remain in the plaque.
      tokenPlate.visible = !presence.seated;
      tokenHalo.visible = !presence.seated;
      tokenPlate.material.emissiveIntensity = presence.plateEmissive;
      const trailStrength = presence.trailOpacity;
      trailMaterial.opacity = trailStrength;
      for (let index = 0; index < trailSprites.length; index += 1) {
        const point = sampleNumberPath(
          flightPoints,
          Math.max(0, transfer - (index + 1) * 0.03),
        );
        const sprite = trailSprites[index];
        sprite.visible = trailStrength > 0.01;
        sprite.position.set(point.x, point.y, point.z - 0.02);
        sprite.quaternion.copy(camera.quaternion);
        sprite.scale.setScalar(1 - index * 0.12);
      }
    } else {
      trailMaterial.opacity = 0;
      for (const sprite of trailSprites) sprite.visible = false;
    }

    // The illuminated path follows the token exactly and dissolves before the
    // plaque, so no ghost light is left beside the reading.
    const beamPresence = transferBeamPresence(state.beam);
    if (beamPresence.visible) ensureBeam();
    beamGroup.visible =
      beamPresence.visible &&
      beamCore !== null &&
      beamGlow !== null &&
      !state.numberSettled;
    if (beamGroup.visible && beamCore && beamGlow) {
      beamGlowMaterial.opacity = beamPresence.glow;
      beamCoreMaterial.opacity = beamPresence.core;
      const drawnSegments = Math.max(
        1,
        Math.min(
          TRANSFER_BEAM.samples,
          Math.round(beamPresence.length * TRANSFER_BEAM.samples),
        ),
      );
      const indexCount = drawnSegments * 6;
      beamGlow.geometry.setDrawRange(0, indexCount);
      beamCore.geometry.setDrawRange(0, indexCount);
      beamHeadMaterial.opacity = beamPresence.head;
      beamHead.visible = beamPresence.head > 0.01;
      const headPoint = sampleNumberPath(flightPoints, beamPresence.length);
      beamHead.position.set(headPoint.x, headPoint.y, headPoint.z + 0.04);
      beamHead.quaternion.copy(camera.quaternion);
      beamHead.scale.setScalar(0.85 + beamPresence.head * 0.35);
    } else {
      beamHead.visible = false;
    }

    // In the cup the number is revealed by the falling liquid; once it detaches
    // the cup copy is gone and the token is the only number in the air.
    const numberReveal = clamp01(state.numberReveal);
    const inChamber = numberReveal < 0.004 && state.drain > 0.06;
    numberPlane.visible = shownNumber !== null && inChamber;
    if (inChamber) {
      numberPlane.quaternion.copy(camera.quaternion);
      numberPlane.position.set(numberCentre.x, numberCentre.y, 0.2);
      numberPlane.scale.setScalar(1);
      const top = numberCentre.y + 0.18;
      const bottom = numberCentre.y - 0.18;
      const revealed = clamp01((state.drain - 0.06) / 0.84);
      numberClip.constant = -(top - revealed * (top - bottom));
    }

    const selected = selectedIndex >= 0 ? selectedIndex : 0;
    const selectedFill = chamberFills[selected];
    // Only the idle meter breathes. Every other phase belongs to the `rim`
    // envelope assigned above, which this write used to overwrite on every
    // frame, so the selected cup never showed its landing light.
    if (selectedFill && state.phase === 'idle') {
      selectedFill.rimMaterial.opacity = 0.58 + Math.sin(secs * 2.1) * 0.06;
    }
    if (faceLight) {
      faceLight.intensity = (high ? 1.8 : 1.5) + Math.sin(secs * 0.85) * 0.05;
    }
    lights.update(0.016);
    // The field keeps its authored choreography and fill response; the high
    // tier's highs band adds a bounded sparkle, and the Workbench tuning only
    // scales that addition (`0` leaves exactly the authored intensity).
    const motes = clamp01(choreo.dust ?? 0.35) * 0.9 + vesselFill * 0.15;
    const probe = writingProbe?.current ?? writingProbe;
    // The field stays fully lifted through the short post-writing hold, then
    // settles into its authored resting column as the meter goes back to sleep.
    const holdingWriting = sparkWriting || secs < sparkHoldUntil;
    dustWriting = dampPerFrame(
      dustWriting,
      holdingWriting ? 1 : 0,
      SPARK_DUST_BLEND_PER_FRAME,
      delta,
    );
    const pose = sparkDustPose(dustWriting, probe?.penX ?? 0.5);
    if (dust.points) {
      dust.points.position.set(pose.lean, pose.y, pose.z);
      dust.points.scale.set(pose.scaleX, pose.scaleY, 1);
      // The resting sprite stays the authored half pixel; the writing sprite is
      // a real 5.5 CSS px mote whose size follows the canvas height, so it reads
      // the same on a phone and on a desktop at any device pixel ratio.
      dust.points.material.size =
        SPARK_DUST_REST_SIZE +
        (sparkDustSizeForCssPixels(SPARK_DUST_WRITING_CSS_PX, canvasCssHeight) -
          SPARK_DUST_REST_SIZE) *
          pose.blend;
    }
    dust.setIntensity(
      (audio
        ? motes + audio.motes.sparkle * 0.35 * tuning.highs * reactiveScale
        : motes) + pose.intensity,
    );
    dust.update(0.016, secs);

    // The rig breathes with the level and takes a restrained transient accent;
    // its own `pulse` decay stays authored by `lighting.js`.
    if (audio) {
      const strength =
        (audio.rig.level * 0.16 * tuning.level +
          audio.rig.accent * 0.34 * tuning.transient) *
        reactiveScale;
      if (strength > 0.002) lights.pulse(strength);
    }

    // A finished or untouched scene must not keep rendering forever. A state
    // change, a pointer movement or an auditioned cue wakes it again.
    const atRest =
      !auditioning &&
      !sparkWriting &&
      secs >= sparkHoldUntil &&
      (state.phase === 'idle' ||
        (state.phase === 'revealed' && state.numberReveal >= 0.99));
    if (atRest) {
      if (settleStart === null) settleStart = secs;
      const delay =
        state.phase === 'idle' ? IDLE_STOP_SECONDS : FINISHED_STOP_SECONDS;
      if (!idleStopped && secs - settleStart > delay) {
        idleStopped = true;
        surface.stop();
      }
    } else {
      settleStart = null;
      idleStopped = false;
    }
  }

  function clearReadyWatch() {
    if (!hostWindow) {
      readyFrame = 0;
      readyHandoffFrame = 0;
      return;
    }
    if (readyFrame) {
      hostWindow.cancelAnimationFrame?.(readyFrame);
      readyFrame = 0;
    }
    if (readyHandoffFrame) {
      hostWindow.cancelAnimationFrame?.(readyHandoffFrame);
      readyHandoffFrame = 0;
    }
  }

  /**
   * The surface calls `onFrame` before it renders, so the first callback only
   * means a render was submitted. Two animation frames after it the canvas has
   * been presented; only then may the stage hand over.
   */
  function noteProducedFrame() {
    if (
      stillMode ||
      announced ||
      failed ||
      readyFrame ||
      readyHandoffFrame ||
      !hostWindow ||
      typeof hostWindow.requestAnimationFrame !== 'function'
    ) {
      return;
    }
    readyFrame = hostWindow.requestAnimationFrame(() => {
      readyFrame = 0;
      if (announced || failed) return;
      readyHandoffFrame = hostWindow.requestAnimationFrame(() => {
        readyHandoffFrame = 0;
        announceReady();
      });
    });
  }

  function announceReady() {
    if (announced || failed) return;
    clearReadyWatch();
    announced = true;
    ready = true;
    mark('meter-ready');
    onReady?.();
  }

  const wake = () => {
    if (pointerWakeAt > 0 && performance.now() - pointerWakeAt < 120) return;
    pointerWakeAt = performance.now();
    settleStart = null;
    if (idleStopped) {
      idleStopped = false;
      surface.start();
    }
  };

  if (stillMode) {
    // The card composes its own plaques and colour bar in 2D. The scene's
    // result panels and ambient dust are transient/live-only decoration.
    plaqueGroup.visible = false;
    barGroup.visible = false;
    if (dust.points) dust.points.visible = false;
  } else if (hostWindow) {
    hostWindow.addEventListener('pointermove', wake, { passive: true });
  }

  update(0);
  if (!stillMode) {
    surface.start();
    mark('meter-started');
  }

  return {
    setState(next = {}) {
      const previous = {
        wheelAngle: state.targetWheelAngle,
        drain: state.targetDrain,
        vesselFill: state.targetVesselFill,
        pour: state.targetPour,
        leaf: state.targetLeaf,
        beam: state.targetBeam,
        numberReveal: state.targetNumberReveal,
        numberSettled: state.numberSettled,
        phase: state.phase,
        colour: state.targetColour.getHex(),
      };

      if (
        typeof next.wheelAngle === 'number' &&
        Number.isFinite(next.wheelAngle)
      ) {
        state.targetWheelAngle = next.wheelAngle;
      }
      const drain = next.chamberDrain ?? next.drain;
      if (typeof drain === 'number' && Number.isFinite(drain)) {
        state.targetDrain = clamp01(drain);
      }
      if (
        typeof next.vesselFill === 'number' &&
        Number.isFinite(next.vesselFill)
      ) {
        state.targetVesselFill = clamp01(next.vesselFill);
      }
      if (typeof next.pour === 'number' && Number.isFinite(next.pour)) {
        state.targetPour = clamp01(next.pour);
      }
      const leafExit = next.leafExit ?? next.leaf;
      if (typeof leafExit === 'number' && Number.isFinite(leafExit)) {
        state.targetLeaf = clamp01(leafExit);
      }
      if (typeof next.beam === 'number' && Number.isFinite(next.beam)) {
        state.targetBeam = clamp01(next.beam);
      }
      if (
        typeof next.numberReveal === 'number' &&
        Number.isFinite(next.numberReveal)
      ) {
        state.targetNumberReveal = clamp01(next.numberReveal);
      }
      if (typeof next.numberSettled === 'boolean') {
        state.numberSettled = next.numberSettled;
      }
      if (typeof next.phase === 'string') {
        state.phase = next.phase;
      }
      if (next.choreography && typeof next.choreography === 'object') {
        state.choreography = { ...state.choreography, ...next.choreography };
      }
      if (next.colour === null || typeof next.colour === 'string') {
        applyColour(next.colour);
      }
      if (Array.isArray(next.palette)) setChamberPalette(next.palette);
      if (typeof next.colourIndex === 'number')
        setSelectedIndex(next.colourIndex);
      const nextNumber = Number.isInteger(next.number)
        ? next.number
        : Number.isInteger(next.luckyNumber)
          ? next.luckyNumber
          : null;
      if (nextNumber !== null && nextNumber !== shownNumber) {
        shownNumber = nextNumber;
        if (numberTexture) numberTexture.dispose();
        numberTexture = makeNumberTexture(THREE, nextNumber);
        numberMaterial.map = numberTexture;
        numberMaterial.needsUpdate = true;
        numeralMaterial.map = numberTexture;
        numeralMaterial.needsUpdate = true;
      }

      const changed =
        state.targetWheelAngle !== previous.wheelAngle ||
        state.targetDrain !== previous.drain ||
        state.targetVesselFill !== previous.vesselFill ||
        state.targetPour !== previous.pour ||
        state.targetLeaf !== previous.leaf ||
        state.targetBeam !== previous.beam ||
        state.targetNumberReveal !== previous.numberReveal ||
        state.numberSettled !== previous.numberSettled ||
        state.phase !== previous.phase ||
        state.targetColour.getHex() !== previous.colour;

      if (changed) {
        settleStart = null;
        if (idleStopped && !stillMode) {
          idleStopped = false;
          surface.start();
        }
      }
      // A refreshed reading mounts already complete: jump instead of replaying
      // a pour the visitor already watched.
      if (next.instant === true) {
        state.wheelAngle = state.targetWheelAngle;
        state.drain = state.targetDrain;
        state.vesselFill = state.targetVesselFill;
        state.pour = state.targetPour;
        state.leaf = state.targetLeaf;
        state.beam = state.targetBeam;
        state.numberReveal = state.targetNumberReveal;
        state.colour.copy(state.targetColour);
      }
      if (next.reducedMotion === true) {
        state.wheelAngle = state.targetWheelAngle;
        state.drain = state.targetDrain;
        state.vesselFill = state.targetVesselFill;
        state.pour = state.targetPour;
        state.leaf = state.targetLeaf;
        state.beam = state.targetBeam;
        state.numberReveal = state.targetNumberReveal;
        // Only one frame is drawn under reduced motion, so the colour has to
        // land with every other scalar; the 0.16 lerp in `update` cannot close
        // the gap in a single pass and the bowl would render the old colour.
        state.colour.copy(state.targetColour);
        if (!stillMode) surface.render();
      }
    },
    /**
     * Renders one settled still frame. The caller reads the WebGL canvas in the
     * same task before the browser composites it, then disposes the scene.
     */
    renderSettledFrame() {
      if (!stillMode || failed || disposed) return false;
      // The caller's artwork deadline can win while the reflection request is
      // still pending. In that case keep the procedural reflection room rather
      // than rendering the settled frame with no environment map at all.
      if (!environment) installEnvironment();
      surface.render();
      return !failed && !disposed;
    },
    /** Resolves once the production reflection artwork has been applied (or skipped/failed). */
    whenArtworkReady() {
      return artworkReady;
    },
    /** True only for the opt-in card still instance. */
    get isStill() {
      return stillMode;
    },
    /**
     * Scales the four envelope bands live. It never restarts the scene: the
     * next frame publishes the merged patch, exactly as the finale's one seam
     * does for the workbench's existing sliders.
     */
    setAudioTuning(patch = {}) {
      tuning = normalizeTuning(patch, tuning);
      return { ...tuning };
    },
    /**
     * Holds a settled meter awake while a cue plays, and releases it when the
     * sound ends. A visitor route never calls it: a finished reading still
     * sleeps, and a failed surface is never restarted behind its fallback.
     */
    setAuditioning(next = false) {
      auditioning = next === true;
      if (!auditioning) return;
      settleStart = null;
      if (idleStopped && !failed) {
        idleStopped = false;
        surface.start();
      }
    },
    /**
     * Wakes the settled meter for the Spark's writing window and holds the
     * lifted field for a short beat afterwards. A failed surface is never
     * restarted behind its CSS fallback.
     */
    setSparkWriting(next = false) {
      const active = next === true;
      if (active === sparkWriting) return;
      sparkWriting = active;
      if (active) {
        settleStart = null;
        sparkHoldUntil = 0;
        if (idleStopped && !failed) {
          idleStopped = false;
          surface.start();
        }
        return;
      }
      // Hold against the live frame clock. A surface stopped by the idle path
      // has no frame to hold against, and `lastFrameSeconds` is stale by then,
      // so the only honest hold for a stopped surface is none: nothing is being
      // rendered to keep lifted.
      sparkHoldUntil = idleStopped
        ? 0
        : lastFrameSeconds + SPARK_DUST_SETTLE_HOLD_SECONDS;
    },
    start() {
      surface.start();
    },
    stop() {
      idleStopped = true;
      surface.stop();
    },
    dispose() {
      // Set first: the artwork promise checks this flag before touching the
      // scene, so teardown has to be visible to it the moment it begins.
      disposed = true;
      clearReadyWatch();
      failed = true;
      announced = true;
      hostWindow?.removeEventListener?.('pointermove', wake);
      resizeObserver?.disconnect();
      resizeObserver = null;
      numberTexture?.dispose();
      numberTexture = null;
      tokenHaloTexture?.dispose();
      beamTexture?.dispose();
      for (const texture of engravingTextures) texture?.dispose?.();
      bowlShadowTexture?.dispose();
      liquidSheenTexture?.dispose();
      wellTexture?.dispose();
      for (const unbind of audio?.unbind ?? []) {
        try {
          unbind();
        } catch {
          // A binding already released with its surface needs no work.
        }
      }
      surface.dispose();
      materials.dispose();
      lights.dispose();
      dust.dispose();
      dustTexture?.dispose();
      dustTexture = null;
      environment?.dispose();
      artworkTexture?.dispose();
      sparkleTexture?.dispose();
      haloTexture?.dispose();
      if (faceLight) scene.remove(faceLight);
      for (const material of ownedMaterials) {
        try {
          material.dispose?.();
        } catch {
          // A material already released must not block teardown.
        }
      }
      for (const geometry of ownedGeometries) {
        try {
          geometry.dispose?.();
        } catch {
          // A geometry already released must not block teardown.
        }
      }
      ownedMaterials.clear();
      ownedGeometries.clear();
    },
    get ready() {
      return ready;
    },
  };
}
