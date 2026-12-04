/**
 * Material presets for cinematic Three.js scenes.
 *
 * Three.js is never imported here: the caller passes the module it already
 * loaded, so this stays a pure factory and cannot add a bundle chunk on its
 * own. Every preset is physically based, exposed in a form a feature can tune,
 * and tracked so `dispose()` can release the whole set.
 *
 * Tiers stay conservative: glass transmission and clear-coat are only enabled on
 * the high tier, because they add render passes and fragment cost.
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
    /** Which high-tier-only paths this tier is allowed to compile. */
    capabilities: Object.freeze({
      transmission: high,
      clearcoat: high,
      shaderDetail: tier === 'constrained' ? 'reduced' : 'full',
    }),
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
