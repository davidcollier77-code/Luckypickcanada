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
  /** A soft additive light behind the glyph, so the numeral is the subject. */
  glow: Object.freeze({ size: 0.86 }),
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

function smoothstep(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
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
 *   seated: boolean,
 *   seat: number,
 *   scale: number,
 *   numeralOpacity: number,
 *   plateEmissive: number,
 *   haloOpacity: number,
 *   trailOpacity: number,
 *   glowOpacity: number,
 *   arc: number,
 * }}
 */
export function numberTokenPresence(transfer) {
  const t = clamp01(transfer);
  const arc = Math.sin(t * Math.PI);
  const fly = Math.min(1, t * 1.6);
  // The numeral stays in the plaque's recess through the settle, so the reading
  // is never blank between the flight and the DOM value. `seated` hides the
  // carrier, halo and trail but keeps the glyph and its soft light.
  const seated = t >= 0.995;
  // The large flying numeral recedes into the recess and lands at the DOM
  // value's size, so the handoff neither jumps nor shrinks.
  const seat = smoothstep(clamp01((t - 0.9) / 0.1));
  const flightScale = 0.78 + Math.sin(fly * (Math.PI / 2)) * 0.3;
  return {
    visible: t > 0.004,
    seated,
    seat,
    scale: flightScale * (1 - seat * 0.5),
    numeralOpacity: 1,
    // Deliberately quiet: the plate is the carrier, the numeral is the subject.
    plateEmissive: seated ? 0 : 0.16 + arc * 0.16,
    haloOpacity: seated ? 0 : 0.16 + arc * 0.2,
    trailOpacity: seated ? 0 : arc * 0.42 * clamp01((0.88 - t) / 0.12),
    // The glyph's own light is what carries the eye along the flight and while
    // it is seated in the plaque.
    glowOpacity: seated ? 0.3 : 0.26 + arc * 0.3,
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
