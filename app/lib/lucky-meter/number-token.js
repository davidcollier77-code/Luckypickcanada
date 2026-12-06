/**
 * The Lucky Number's travelling token.
 *
 * The number is the moving element of the transfer, not the gold tile that
 * carries it. These constants and the presence curve are shared by the scene
 * and its tests so the numeral can never be buried behind its own plate again:
 *
 *   - the plate's extrusion plus its bevel is the plate's true front face, and
 *     the numeral plane must sit clearly in front of it;
 *   - the numeral fills the plate's face rather than hiding inside it;
 *   - while the token is flying, the plate's glow and halo are held well below
 *     the numeral, so the cream glyph is the brightest object in the frame.
 *
 * Nothing here touches the transfer path, its destination, the storyboard or
 * the result selection.
 */

/** The token's physical construction, in world units. */
export const NUMBER_TOKEN = Object.freeze({
  plate: Object.freeze({
    width: 0.62,
    height: 0.46,
    radius: 0.1,
    depth: 0.06,
    bevel: 0.02,
  }),
  numeral: Object.freeze({
    /** The transparent plane that carries the glyph texture. */
    size: 0.52,
  }),
  halo: Object.freeze({ size: 1.6 }),
  trailCount: 6,
});

/**
 * The numeral plane's local Z.
 *
 * `ExtrudeGeometry` with a bevel extends by `bevelThickness` in *both*
 * directions, so the plate's front face is `depth + bevel`, not `depth`. The
 * old 0.082 sat inside a 0.092 front face, which is why the visitor saw a
 * blank gold tile: the glyph was behind opaque gold.
 */
export const NUMBER_TOKEN_NUMERAL_Z =
  NUMBER_TOKEN.plate.depth + NUMBER_TOKEN.plate.bevel + 0.008;

/** The plate's real front face, before the numeral's clearance is added. */
export const NUMBER_TOKEN_PLATE_FRONT_Z =
  NUMBER_TOKEN.plate.depth + NUMBER_TOKEN.plate.bevel;

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

/**
 * Everything the token presents during the transfer.
 *
 * `transfer` is the storyboard's own 0–1 progress, so the caller keeps one
 * clock. The numeral stays fully opaque for the whole flight while the plate
 * and halo peak below it, and the trail tapers away before the plaque so no
 * ghost is left beside the reading.
 *
 * @param {number} transfer 0–1 through the transfer window.
 * @returns {{
 *   visible: boolean,
 *   scale: number,
 *   numeralOpacity: number,
 *   plateEmissive: number,
 *   haloOpacity: number,
 *   trailOpacity: number,
 *   arc: number,
 * }}
 */
export function numberTokenPresence(transfer) {
  const t = clamp01(transfer);
  const arc = Math.sin(t * Math.PI);
  const fly = Math.min(1, t * 1.6);
  return {
    visible: t > 0.004 && t < 0.995,
    scale: 0.78 + Math.sin(fly * (Math.PI / 2)) * 0.3,
    numeralOpacity: 1,
    // Deliberately quiet: the plate is the carrier, the numeral is the subject.
    plateEmissive: 0.16 + arc * 0.16,
    haloOpacity: 0.16 + arc * 0.2,
    trailOpacity: arc * 0.42 * clamp01((0.88 - t) / 0.12),
    arc,
  };
}

/**
 * The glyph's drawn size inside the square numeral texture, as a fraction of
 * the canvas. Exposed so the scene and the tests share one budget.
 */
export const NUMBER_GLYPH_LAYOUT = Object.freeze({
  canvas: 512,
  maxWidthRatio: 0.78,
  maxHeightRatio: 0.68,
  keylineRatio: 0.022,
});
