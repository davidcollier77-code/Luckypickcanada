/**
 * The Lucky Meter's twelve-chamber wheel, rebuilt as a Creative Workbench
 * replica.
 *
 * This scene exists to judge the wheel's material language before the production
 * wheel adopts it: the housing profile, the polished lip and bezel, the bronze
 * case, the compartment band (seat, gasket, frame, glass) and the reflections
 * that run across them. It is a development artefact only. The production scene
 * never imports it, it is dispatched solely by `workbench-runtime.js`, and the
 * Workbench route answers 404 in production unless the deployment opts in.
 *
 * It is deliberately not a second renderer: it builds on the shared
 * `createMaterialLibrary`, `createLightRig` and the same wheel finish family the
 * production wheel uses, so a study evaluated here is the finish the instrument
 * actually wears.
 */

import { CHAMBER_COUNT, CHAMBER_CUP, CHAMBER_DEGREES, METER_LAYOUT } from './meter-layout.js';
import {
  getPaletteForDate,
  getPaletteForSeasonKey,
} from './sparks-and-seasonal-colours.js';
import { createLightRig } from '../graphics/lighting.js';
import { createMaterialLibrary, WHEEL_FINISHES } from '../graphics/materials.js';

const DEG2RAD = Math.PI / 180;

/** The housing's revolved cross-section: the production wheel's own profile. */
const HOUSING_PROFILE = Object.freeze([
  [0.966, 0.2],
  [1.012, 0.218],
  [1.058, 0.198],
  [1.088, 0.152],
  [1.106, 0.088],
  [1.116, 0.0],
  [1.104, -0.096],
  [1.076, -0.16],
  [1.03, -0.2],
  [0.99, -0.206],
  [0.972, -0.14],
  [0.962, 0.06],
]);

/**
 * Finish studies. Each one is the wheel finish family with a few deliberate
 * differences, so the same wheel can be judged classic, polished or deep
 * without touching production.
 */
export const WHEEL_STUDIES = Object.freeze({
  classic: Object.freeze({
    label: 'Classic',
    description: 'The finish the wheel wore before this phase: warmer housing, softer polish, lighter bronze.',
    overrides: Object.freeze({
      housing: Object.freeze({ roughness: 0.16, envMapIntensity: 2.4 }),
      polished: Object.freeze({ roughness: 0.11, envMapIntensity: 2.4 }),
      bronze: Object.freeze({ roughness: 0.46, envMapIntensity: 0.85 }),
    }),
    beadCount: 24,
    frameInset: 0.024,
    glassOpacity: 0.18,
  }),
  polished: Object.freeze({
    label: 'Polished',
    description: 'Brighter lip and frame bevels, a slightly deeper housing and a cooler bronze body.',
    overrides: Object.freeze({
      housing: Object.freeze({ roughness: 0.15, envMapIntensity: 2.55 }),
      polished: Object.freeze({ roughness: 0.1, envMapIntensity: 2.6 }),
      bronze: Object.freeze({ roughness: 0.5, envMapIntensity: 0.82 }),
    }),
    beadCount: 36,
    frameInset: 0.026,
    glassOpacity: 0.2,
  }),
  deep: Object.freeze({
    label: 'Deep',
    description: 'A darker, cast look: rougher housing, near-black bronze and quieter reflections.',
    overrides: Object.freeze({
      housing: Object.freeze({ roughness: 0.21, envMapIntensity: 2.15 }),
      polished: Object.freeze({ roughness: 0.14, envMapIntensity: 2.2 }),
      bronze: Object.freeze({ roughness: 0.58, envMapIntensity: 0.7 }),
    }),
    beadCount: 36,
    frameInset: 0.024,
    glassOpacity: 0.16,
  }),
});

export const WHEEL_STUDY_IDS = Object.freeze(Object.keys(WHEEL_STUDIES));

/** A study descriptor, falling back to the adopted finish. */
export function resolveWheelStudy(id) {
  return WHEEL_STUDIES[id] ?? WHEEL_STUDIES.polished;
}

/** The palette a replica frame wears; a season key, an array, or today's season. */
export function resolveWheelPalette(palette) {
  if (Array.isArray(palette)) return palette;
  if (typeof palette === 'string') {
    const seasonal = getPaletteForSeasonKey(palette);
    if (seasonal.length > 0) return seasonal;
  }
  return getPaletteForDate();
}

/** The finish record one study gives a role. */
export function studyFinish(studyId, role) {
  const study = resolveWheelStudy(studyId);
  return { ...(WHEEL_FINISHES[role] ?? WHEEL_FINISHES.housing), ...(study.overrides[role] ?? {}) };
}

/**
 * A radial wedge from `inner` to `outer`, centred on 12 o'clock. The extrude
 * bevel does the rounding; the outline only has to be closed and monotonic.
 */
function wedgeShape(THREE, { inner, outer, halfAngle }) {
  const shape = new THREE.Shape();
  const point = (radius, angle) => [Math.sin(angle) * radius, Math.cos(angle) * radius];
  const corners = [
    point(inner, -halfAngle),
    point(outer, -halfAngle * 0.9),
    point(outer, halfAngle * 0.9),
    point(inner, halfAngle),
  ];
  shape.moveTo(corners[0][0], corners[0][1]);
  for (const [x, y] of corners.slice(1)) shape.lineTo(x, y);
  shape.closePath();
  return shape;
}

/** A wedge with a matching opening, so a frame reads as a real ring. */
function ringWedgeShape(THREE, { inner, outer, halfAngle, inset }) {
  const shape = wedgeShape(THREE, { inner, outer, halfAngle });
  const hole = new THREE.Path();
  const points = [
    [Math.sin(-halfAngle) * (inner + inset), Math.cos(-halfAngle) * (inner + inset)],
    [Math.sin(-halfAngle * 0.9) * (outer - inset), Math.cos(-halfAngle * 0.9) * (outer - inset)],
    [Math.sin(halfAngle * 0.9) * (outer - inset), Math.cos(halfAngle * 0.9) * (outer - inset)],
    [Math.sin(halfAngle) * (inner + inset), Math.cos(halfAngle) * (inner + inset)],
  ];
  // A hole must wind opposite to its outline, or the triangulator treats the
  // frame as solid gold and covers the chamber it is meant to open.
  const wound = [...points].reverse();
  hole.moveTo(wound[0][0], wound[0][1]);
  for (const [x, y] of wound.slice(1)) hole.lineTo(x, y);
  hole.closePath();
  shape.holes.push(hole);
  return shape;
}

/**
 * The small room the metals reflect. A dark shell with warm strips and one cool
 * panel gives polished gold a travelling highlight; it is generated once through
 * PMREM and never fetched.
 */
function createEnvironment(THREE, renderer) {
  if (!renderer || typeof THREE.PMREMGenerator !== 'function') return null;
  let generator;
  try {
    generator = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(24, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x081120, side: THREE.BackSide }),
    );
    room.add(shell);
    const addPanel = (colour, width, height, position) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ color: colour }),
      );
      panel.position.set(position[0], position[1], position[2]);
      panel.lookAt(0, 0, 0);
      room.add(panel);
    };
    addPanel(0xfff0c8, 2.2, 8, [-5.2, 4.6, 3.4]);
    addPanel(0xffdca0, 1.1, 6, [5.4, 3.0, 2.6]);
    addPanel(0x9fc6ff, 8, 4, [0, 6.2, -5.2]);
    addPanel(0xfff3d6, 6.4, 5.0, [0, 1.4, 7.0]);
    addPanel(0xbfe0ff, 3.6, 3.0, [3.2, -0.2, 5.5]);
    addPanel(0xfff8e4, 0.34, 9, [-3.6, 2.2, 6.2]);
    addPanel(0xffe6b4, 0.22, 7, [4.6, 0.8, 5.4]);
    const target = generator.fromScene(room, 0.03, 0.1, 60);
    room.traverse((object) => {
      if (object.isMesh) {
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

/**
 * Builds the replica on an already-created surface.
 *
 * @param {{
 *   surface: object,
 *   seed?: number,
 *   study?: string,
 *   palette?: string|Array|null,
 *   landing?: number|null,
 *   quality?: { tier?: string }
 * }} options
 * @returns {null | { update: (frame?: { delta?: number }) => void, setTime: (seconds: number) => void, setLanding: (index: number|null) => void, setPalette: (palette: string|Array|null) => void, dispose: () => void }}
 */
export function buildWheelWorkbench({
  surface,
  study = 'polished',
  palette = null,
  landing = null,
} = {}) {
  const stage = surface?.stage;
  const THREE = stage?.three;
  if (!THREE || !stage?.scene) return null;

  const scene = stage.scene;
  // The replica is judged on a dark field, as the instrument is seen on the site
  // against the Milky Way. Without it the page's white fill shows through every
  // glass surface and makes the palette look washed out.
  const previousBackground = scene.background ?? null;
  scene.background = new THREE.Color(0x070b14);
  const quality = stage.quality;
  const tier = quality?.tier ?? 'balanced';
  const high = tier === 'high';
  const constrained = tier === 'constrained';
  const segments = high ? 96 : constrained ? 40 : 64;

  const materials = createMaterialLibrary(THREE, { quality });
  const rig = createLightRig(THREE, { quality, budget: stage.budget });
  rig.addTo(scene);
  const environment = createEnvironment(THREE, stage.renderer);
  if (environment) {
    scene.environment = environment.texture;
    scene.environmentIntensity = 1.15;
  }

  const wheelGroup = new THREE.Group();
  scene.add(wheelGroup);

  const geographies = new Set();
  const materialSet = new Set();
  const track = (resource) => {
    if (resource) geographies.add(resource);
    return resource;
  };
  const metal = (role, overrides = {}) => {
    const material = materials.metal(role, { ...studyFinish(study, role), ...overrides });
    materialSet.add(material);
    return material;
  };
  const addMesh = (geometry, material, position = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(track(geometry), material);
    mesh.position.set(position[0], position[1], position[2]);
    wheelGroup.add(mesh);
    return mesh;
  };

  // ── Case, housing and lip ─────────────────────────────────────────────
  const caseGeometry = new THREE.CylinderGeometry(
    METER_LAYOUT.wheel.outerRadius - 0.02,
    METER_LAYOUT.wheel.outerRadius - 0.035,
    0.3,
    segments,
  );
  caseGeometry.rotateX(Math.PI / 2);
  addMesh(caseGeometry, metal('bronze'), [0, 0, -0.16]);

  const housingPoints = HOUSING_PROFILE.map(([radius, height]) => new THREE.Vector2(radius, height));
  const housingGeometry = new THREE.LatheGeometry(housingPoints, segments);
  // The lathe turns around Y; the wheel faces the camera along Z.
  housingGeometry.rotateX(Math.PI / 2);
  addMesh(housingGeometry, metal('housing'), [0, 0, -0.03]);

  for (const [radius, tube, z] of [
    [1.11, 0.0085, 0.03],
    [1.1, 0.0065, -0.088],
  ]) {
    addMesh(
      new THREE.TorusGeometry(radius, tube, 6, high ? 96 : 48),
      metal('polished'),
      [0, 0, z],
    );
  }

  // ── Bezel and its bead ring ───────────────────────────────────────────
  addMesh(new THREE.TorusGeometry(0.532, 0.024, 8, segments), metal('housing'), [0, 0, 0.11]);
  const beadGeometry = new THREE.SphereGeometry(0.0085, constrained ? 6 : 10, constrained ? 5 : 8);
  const beads = new THREE.InstancedMesh(
    track(beadGeometry),
    metal('polished'),
    resolveWheelStudy(study).beadCount,
  );
  {
    const matrix = new THREE.Matrix4();
    const count = beads.count;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      matrix.makeTranslation(Math.cos(angle) * 0.522, Math.sin(angle) * 0.522, 0.158);
      beads.setMatrixAt(index, matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
  }
  wheelGroup.add(beads);

  // ── The plate, punched with twelve windows ────────────────────────────
  const plateInner = 0.49;
  const plateOuter = METER_LAYOUT.wheel.outerRadius - 0.03;
  const cellInner = METER_LAYOUT.wheel.chamberInnerRadius + 0.004;
  const cellOuter = METER_LAYOUT.wheel.chamberOuterRadius - 0.006;
  const cellMid = (cellInner + cellOuter) / 2;
  const halfAngle = (CHAMBER_DEGREES / 2 - 1.05) * DEG2RAD;

  const plateShape = wedgeShape(THREE, {
    inner: plateInner,
    outer: plateOuter,
    halfAngle: (CHAMBER_DEGREES / 2 - 0.25) * DEG2RAD,
  });
  const window = new THREE.Path();
  window.absarc(0, cellMid, CHAMBER_CUP.radius + 0.006, 0, Math.PI * 2, true);
  plateShape.holes.push(window);
  const plateGeometry = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: constrained ? 16 : 28,
  });
  const plate = new THREE.InstancedMesh(track(plateGeometry), metal('housing'), CHAMBER_COUNT);
  {
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Matrix4();
    const offset = new THREE.Matrix4();
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      rotation.makeRotationZ(-index * CHAMBER_DEGREES * DEG2RAD);
      offset.makeTranslation(0, 0, 0.02);
      matrix.multiplyMatrices(rotation, offset);
      plate.setMatrixAt(index, matrix);
    }
    plate.instanceMatrix.needsUpdate = true;
  }
  wheelGroup.add(plate);
  addMesh(new THREE.CircleGeometry(1.02, segments), metal('bronze'), [0, 0, -0.075]);

  // ── Spokes between the windows ────────────────────────────────────────
  const spokeGeometry = track(new THREE.BoxGeometry(0.055, 0.42, 0.13));
  const spokes = new THREE.InstancedMesh(spokeGeometry, metal('polished'), CHAMBER_COUNT);
  {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3(1, 1, 1);
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const angle = ((index * CHAMBER_DEGREES + CHAMBER_DEGREES / 2) - 90) * DEG2RAD;
      position.set(
        Math.cos(angle) * (METER_LAYOUT.wheel.chamberOuterRadius - 0.25),
        Math.sin(angle) * (METER_LAYOUT.wheel.chamberOuterRadius - 0.25),
        0.055,
      );
      euler.set(0, 0, angle - Math.PI / 2);
      quaternion.setFromEuler(euler);
      matrix.compose(position, quaternion, scale);
      spokes.setMatrixAt(index, matrix);
    }
    spokes.instanceMatrix.needsUpdate = true;
  }
  wheelGroup.add(spokes);

  // ── The twelve compartments ───────────────────────────────────────────
  // Each cell is nested solid layers rather than a ring with an extruded hole:
  // a gold frame wedge, a dark gasket hairline, the palette block sitting proud
  // of the frame, and a thin glass face. A frame whose opening is a second
  // extruded path triangulates as a solid wedge and buries the chamber, so the
  // border is drawn by the layers, exactly as the production band stacks them.
  const studyRecord = resolveWheelStudy(study);
  const frameInset = studyRecord.frameInset;

  const extrudeWedge = (inner, outer, depth, bevel, bevelSegments = 2) =>
    track(
      new THREE.ExtrudeGeometry(wedgeShape(THREE, { inner, outer, halfAngle }), {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments,
        curveSegments: constrained ? 6 : 12,
      }),
    );

  const frameGeometry = extrudeWedge(
    cellInner,
    cellOuter,
    CHAMBER_CUP.compartment.frameDepth,
    CHAMBER_CUP.compartment.frameBevel,
    3,
  );
  const gasketGeometry = extrudeWedge(
    cellInner + 0.018,
    cellOuter - 0.018,
    CHAMBER_CUP.compartment.gasketDepth,
    0,
  );
  const blockGeometry = extrudeWedge(
    cellInner + frameInset,
    cellOuter - frameInset,
    0.06,
    0.018,
    3,
  );
  const glassGeometry = extrudeWedge(
    cellInner + frameInset - 0.004,
    cellOuter - frameInset + 0.004,
    0.03,
    0.014,
    3,
  );

  const cells = [];
  const colourFor = (paletteInput) => resolveWheelPalette(paletteInput);

  function applyPalette(paletteInput) {
    const palette = colourFor(paletteInput);
    for (let index = 0; index < cells.length; index += 1) {
      const hex = palette[index]?.hex ?? '#f5c451';
      cells[index].block.material.color.set(hex);
      if (cells[index].block.material.emissive) cells[index].block.material.emissive.set(hex);
      cells[index].glass.material.color.set(hex);
    }
  }

  for (let index = 0; index < CHAMBER_COUNT; index += 1) {
    const group = new THREE.Group();
    group.rotation.z = -index * CHAMBER_DEGREES * DEG2RAD;
    wheelGroup.add(group);

    const block = new THREE.Mesh(
      blockGeometry,
      trackMaterialRecord(
        materialSet,
        // The color block is the palette reference layer: the visitor's exact
        // HEX, unlit and not tone-mapped, exactly as the production shader shows
        // it. A lit PBR block is pushed into the tone-mapping shoulder by the
        // bright room and would misrepresent every season as cream. The band,
        // frame, gasket and glass around it stay physically based.
        new THREE.MeshBasicMaterial({
          color: resolveWheelPalette(palette)[index]?.hex ?? '#f5c451',
          toneMapped: false,
        }),
      ),
    );
    block.position.set(0, 0, 0.258);
    group.add(block);

    const frame = new THREE.Mesh(frameGeometry, metal('polished'));
    frame.position.set(0, 0, 0.19);
    group.add(frame);

    const gasket = new THREE.Mesh(gasketGeometry, metal('gasket'));
    gasket.position.set(0, 0, 0.254);
    group.add(gasket);

    const glass = new THREE.Mesh(
      glassGeometry,
      trackMaterialRecord(
        materialSet,
        // A thin tinted skin over the block, as the production shader draws it:
        // the palette stays dominant and only the sheen and the rim whiten.
        materials.glass(0xffffff, {
          color: resolveWheelPalette(palette)[index]?.hex ?? '#f5c451',
          opacity: studyRecord.glassOpacity,
          // No transmission pass here: the cell's colour must read as itself, so
          // the skin adds only its sheen. Transmission belongs to the bowl.
          transmission: 0,
          thickness: 0,
          roughness: 0.22,
          // A sandbox surface must not wash the palette it is meant to show: the
          // skin keeps a quiet sheen and only a fraction of the room's reflection.
          envMapIntensity: 0.35,
          depthWrite: false,
        }),
      ),
    );
    glass.position.set(0, 0, 0.34);
    group.add(glass);

    cells.push({ block, glass, gasket, frame });
  }

  // ── The reading well behind the medallion ─────────────────────────────
  const well = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.475, high ? 80 : 48)),
    trackMaterialRecord(
      materialSet,
      materials.coated('well', { color: 0x141c28, map: null }),
    ),
  );
  well.position.z = 0.035;
  wheelGroup.add(well);
  addMesh(new THREE.TorusGeometry(0.424, 0.014, 6, segments), metal('polished'), [0, 0, 0.12]);

  // ── Pose and camera ──────────────────────────────────────────────────
  const camera = stage.camera;
  if (camera) {
    camera.position.set(0, 0.02, 4.3);
    if (typeof camera.lookAt === 'function') camera.lookAt(0, 0, 0);
    if (camera.isPerspectiveCamera) {
      camera.fov = 32;
      camera.updateProjectionMatrix();
    }
  }

  function applyLanding(index) {
    const landed = Number.isInteger(index) && index >= 0 && index < CHAMBER_COUNT ? index : null;
    wheelGroup.rotation.z =
      landed == null ? 0 : -(METER_LAYOUT.pointer?.angleDegrees ?? 225) * DEG2RAD + landed * CHAMBER_DEGREES * DEG2RAD;
  }
  applyLanding(landing);

  let elapsed = 0;
  let disposed = false;

  return {
    update({ delta = 0 } = {}) {
      if (disposed) return;
      elapsed += Math.max(0, Number.isFinite(delta) ? delta : 0);
      rig.update(0);
    },
    setTime(seconds) {
      if (disposed) return;
      elapsed = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
      // A small, deterministic tilt keeps a highlight moving across the lip
      // between two captures at different times.
      wheelGroup.rotation.x = Math.sin(elapsed * 0.4) * 0.035;
      rig.update(0);
    },
    setLanding(index) {
      if (disposed) return;
      applyLanding(index);
    },
    setPalette(paletteInput) {
      if (disposed) return;
      applyPalette(paletteInput);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      scene.remove(wheelGroup);
      scene.background = previousBackground;
      rig.dispose();
      materials.dispose();
      environment?.dispose?.();
      for (const geometry of geographies) {
        try {
          geometry.dispose?.();
        } catch {
          // A geometry already released with the stage needs no second pass.
        }
      }
      geographies.clear();
      for (const material of materialSet) {
        try {
          material.dispose?.();
        } catch {
          // The library's dispose already released it.
        }
      }
      materialSet.clear();
      cells.length = 0;
    },
  };
}

/** Tracks a material the library did not create (a per-cell colour block). */
function trackMaterialRecord(set, material) {
  set.add(material);
  return material;
}
