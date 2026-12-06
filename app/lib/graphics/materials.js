/**
 * Material presets for cinematic Three.js scenes.
 *
 * Three.js is never imported here: the caller passes the module it already
 * loaded, so this stays a pure factory and cannot add a bundle chunk on its
 * own. Every preset is physically based, exposed in a form a feature can tune,
 * and tracked so `dispose()` can release the whole set.
 *
 * Tiers stay conservative: glass transmission and clear-coat are only enabled on
 * the high tier, because they add render passes and fragment cost. Both finish
 * families expose that decision as `capabilities.shaderDetail`, so a constrained
 * scene can build a genuinely reduced shader instead of disabling the effects
 * inside the high-tier program.
 */

const PRESETS = Object.freeze({
  GOLD: 'gold',
  ENAMEL: 'enamel',
  GLASS: 'glass',
  GLOW: 'glow',
});

export const MATERIAL_PRESETS = PRESETS;

function isHigh(quality) {
  return quality?.tier === 'high';
}

/**
 * The receptacle's finish family: the fixed spout and the receiving vessel.
 *
 * The Lucky Meter's supporting components are one gold pour and one cut-crystal
 * bowl. Their finishes are described once here, so every spout and vessel surface
 * reads as one instrument and a finish can be judged in the Workbench before it
 * reaches the visitor. `glass` and `rim` are crystal records the scene's crystal
 * shader consumes, not PBR records: the bowl stays a shader material at every
 * tier, and only that shader decides its high-tier-only paths.
 */
export const RECEPTACLE_FINISHES = Object.freeze({
  spout: Object.freeze({
    color: 0xe3a029,
    metalness: 1,
    roughness: 0.16,
    envMapIntensity: 2.4,
    emissive: 0x3a1e02,
    emissiveIntensity: 0.5,
  }),
  trim: Object.freeze({
    color: 0xffcf7a,
    metalness: 1,
    roughness: 0.11,
    envMapIntensity: 2.4,
  }),
  bore: Object.freeze({ color: 0x1a0c03 }),
  rimEdge: Object.freeze({ color: 0xeaffff, opacity: 0.72 }),
  glass: Object.freeze({
    tint: 0xdffcff,
    deepTint: 0x9fc6ff,
    facet: true,
    facets: 5.5,
    brightness: 1,
    alphaScale: 1,
    bodyGradient: true,
    height: 1,
  }),
  rim: Object.freeze({
    tint: 0xf2ffff,
    deepTint: 0x9fc6ff,
    facet: false,
    brightness: 1.4,
  }),
});

/** The roles the receptacle finish family defines, in construction order. */
export const RECEPTACLE_FINISH_ROLES = Object.freeze(Object.keys(RECEPTACLE_FINISHES));

/** Resolves a role name (or an explicit finish record) to a finish record. */
function resolveReceptacleFinish(role) {
  if (role && typeof role === 'object') return role;
  return RECEPTACLE_FINISHES[role] ?? RECEPTACLE_FINISHES.spout;
}

/**
 * The wheel's finish family.
 *
 * The Lucky Meter's twelve-chamber wheel is built from four metal layers, a
 * gasket, a coated reading well and an enamel inlay. They are described once
 * here so the production wheel and its development replica wear the same
 * language and a finish can be tuned in one place. A `coated` record is applied
 * on the high tier only: every lower tier never configures the clear-coat path.
 */
export const WHEEL_FINISHES = Object.freeze({
  housing: Object.freeze({
    color: 0xe3a029,
    metalness: 1,
    roughness: 0.15,
    envMapIntensity: 2.55,
    emissive: 0x3a1e02,
    emissiveIntensity: 0.5,
  }),
  polished: Object.freeze({
    color: 0xffd489,
    metalness: 1,
    roughness: 0.1,
    envMapIntensity: 2.6,
  }),
  bronze: Object.freeze({
    color: 0x5f431a,
    metalness: 1,
    roughness: 0.5,
    envMapIntensity: 0.82,
  }),
  ornament: Object.freeze({
    color: 0xffc65e,
    metalness: 1,
    roughness: 0.3,
    envMapIntensity: 1.3,
    emissive: 0x2e1c05,
    emissiveIntensity: 0.6,
  }),
  medallion: Object.freeze({
    // A struck-medal gold: high metalness and a tight roughness give the
    // bevelled blade a crisp travelling highlight as it turns over, while the
    // low authored emissive keeps the relief readable without flattening it.
    color: 0xf7c85c,
    metalness: 0.92,
    roughness: 0.15,
    envMapIntensity: 2.2,
    emissive: 0x3a2408,
    emissiveIntensity: 0.26,
  }),
  gasket: Object.freeze({
    color: 0x0b0703,
    metalness: 0.55,
    roughness: 0.5,
    envMapIntensity: 0.8,
  }),
  well: Object.freeze({
    color: 0xffffff,
    metalness: 0.52,
    roughness: 0.38,
    envMapIntensity: 0.85,
    coated: Object.freeze({ clearcoat: 0.7, clearcoatRoughness: 0.24 }),
  }),
  enamel: Object.freeze({
    color: 0xc21d10,
    metalness: 0.4,
    roughness: 0.22,
    envMapIntensity: 1.2,
    emissive: 0x5e0c04,
    emissiveIntensity: 0.9,
    coated: Object.freeze({ clearcoat: 1, clearcoatRoughness: 0.12 }),
  }),
});

/** The roles the wheel finish family defines, in construction order. */
export const WHEEL_FINISH_ROLES = Object.freeze(Object.keys(WHEEL_FINISHES));

/** Resolves a role name (or an explicit finish record) to a finish record. */
function resolveWheelFinish(role) {
  if (role && typeof role === 'object') return role;
  return WHEEL_FINISHES[role] ?? WHEEL_FINISHES.housing;
}

/** Removes the high-tier-only coating record from a finish. */
function stripCoating(finish) {
  if (!finish || !Object.prototype.hasOwnProperty.call(finish, 'coated')) return finish;
  const { coated, ...base } = finish;
  return base;
}

/**
 * Creates a material library bound to one Three.js module and quality profile.
 *
 * @param {any} THREE The loaded Three.js module.
 * @param {{ quality?: { tier?: string } }} [options]
 * @returns {{
 *   gold: (overrides?: object) => any,
 *   enamel: (color?: number|string, overrides?: object) => any,
 *   glass: (color?: number|string, overrides?: object) => any,
 *   glow: (color?: number|string, overrides?: object) => any,
 *   dispose: () => void,
 * }}
 */
export function createMaterialLibrary(THREE, { quality } = {}) {
  const created = new Set();
  const high = isHigh(quality);
  const tier = typeof quality?.tier === 'string' ? quality.tier : 'balanced';

  function track(material) {
    created.add(material);
    return material;
  }

  function standard(options) {
    return track(new THREE.MeshStandardMaterial(options));
  }

  function physical(options) {
    if (typeof THREE.MeshPhysicalMaterial !== 'function') return standard(options);
    return track(new THREE.MeshPhysicalMaterial(options));
  }

  function basic(options) {
    return track(new THREE.MeshBasicMaterial(options));
  }

  return {
    /** Warm metal: the site's gold, with a procedural environment response. */
    gold(overrides = {}) {
      return standard({
        color: 0xf5c451,
        metalness: 1,
        roughness: 0.28,
        envMapIntensity: 1.15,
        ...overrides,
      });
    },
    /**
     * One metal layer of the wheel's finish family.
     *
     * @param {string} [role] A `WHEEL_FINISHES` role.
     * @param {object} [overrides]
     */
    metal(role = 'housing', overrides = {}) {
      return standard({ ...stripCoating(resolveWheelFinish(role)), ...overrides });
    },
    /**
     * A wheel surface that wears clear-coat on the high tier only.
     *
     * Below high it is a standard material with no clear-coat keys at all, so the
     * physical material path is never compiled on a constrained device.
     *
     * @param {string} [role] A `WHEEL_FINISHES` role.
     * @param {object} [overrides]
     */
    coated(role = 'well', overrides = {}) {
      const finish = resolveWheelFinish(role);
      if (!high) return standard({ ...stripCoating(finish), ...overrides });
      return physical({ ...stripCoating(finish), ...(finish.coated ?? {}), ...overrides });
    },
    /**
     * Which high-only paths this tier may compile. `shaderDetail` is the single
     * tier decision both finish families' scenes read.
     */
    capabilities: Object.freeze({
      transmission: high,
      clearcoat: high,
      shaderDetail: tier === 'constrained' ? 'reduced' : 'full',
    }),
    /** Painted enamel, the medallion and card language. */
    enamel(color = 0x14233f, overrides = {}) {
      return standard({
        color,
        metalness: 0.35,
        roughness: 0.42,
        clearcoat: high ? 1 : undefined,
        clearcoatRoughness: 0.18,
        ...overrides,
      });
    },
    /** Glass for the crystal-ball family. Transmission is high-tier only. */
    glass(color = 0xbfe3ff, overrides = {}) {
      return physical({
        color,
        metalness: 0,
        roughness: 0.08,
        transparent: true,
        opacity: high ? 0.55 : 0.4,
        transmission: high ? 0.85 : 0,
        thickness: high ? 0.6 : 0,
        ior: 1.45,
        ...overrides,
      });
    },
    /**
     * One metal layer of the receptacle's finish family.
     *
     * @param {string} [role] A `RECEPTACLE_FINISHES` metal role.
     * @param {object} [overrides]
     */
    finish(role = 'spout', overrides = {}) {
      return standard({ ...resolveReceptacleFinish(role), ...overrides });
    },
    /**
     * The cold, unlit interior of the spout's mouth.
     *
     * @param {string} [role] A `RECEPTACLE_FINISHES` bore role.
     * @param {object} [overrides]
     */
    bore(role = 'bore', overrides = {}) {
      return basic({ ...resolveReceptacleFinish(role), side: THREE.DoubleSide, ...overrides });
    },
    /**
     * The hard catch of light along the vessel's glass edge.
     *
     * @param {string} [role] A `RECEPTACLE_FINISHES` edge role.
     * @param {object} [overrides]
     */
    edge(role = 'rimEdge', overrides = {}) {
      return basic({
        ...resolveReceptacleFinish(role),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        ...overrides,
      });
    },
    /** Emissive light source for bloom-driven cinematics. */
    glow(color = 0xffd479, overrides = {}) {
      return standard({
        color,
        emissive: color,
        emissiveIntensity: 2.2,
        metalness: 0,
        roughness: 1,
        toneMapped: false,
        ...overrides,
      });
    },
    dispose() {
      for (const material of created) {
        try {
          material.dispose?.();
        } catch {
          // A material already released by the scene must not block teardown.
        }
      }
      created.clear();
    },
  };
}
