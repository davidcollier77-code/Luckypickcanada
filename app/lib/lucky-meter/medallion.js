/**
 * The central medallion's blade and its turn-over.
 *
 * The medallion is the one large maple leaf at the centre of the meter. It is
 * *not* the small external pointer leaf and it is not the falling arrival
 * leaves: those keep their own outlines and animations.
 *
 * The silhouette is the National Flag of Canada's stylized 11-point maple
 * leaf, built from the published construction geometry (sharp-corner
 * coordinates in flag units). Two lessons are baked in:
 *
 *   - an 11-point leaf spread over the whole circle reads as a star, so the
 *     points stay within the flag leaf's compact, bottom-heavy footprint;
 *   - a bare polygon through the sharp corners has almost no notches, so it
 *     reads as a shield. A notch is inserted between every adjacent pair of
 *     points, exactly where the flag rounds the inward corners.
 *
 * The blade is extruded by the shared `buildMapleLeafGeometry` (dome, cup,
 * bevel), and the enamel is a uniformly scaled copy of the same outline rather
 * than a mitred inset: scaling keeps the eleven teeth sharp while leaving a
 * gold rim wide enough to read at phone size.
 *
 * `medallionFlip` owns the turn-over: a short anticipation, a weighted turn and
 * a damped settle. It is a pure function of the storyboard's leaf-exit
 * progress, so the scene never needs a second smoothing pass.
 */

/** Fraction of the leaf-exit window spent turning up to speed. */
const TURN_START = 0.08;
/** Progress at which the blade has fully turned over. */
const TURN_END = 0.86;
/** How far the medallion lifts out of the well, in world units. */
const FLIP_LIFT = 0.37;
/** How much the medallion shrinks as it settles at the top of the well. */
const FLIP_SCALE_DROP = 0.45;
/** The early counter-rotation that gives the blade weight, in radians. */
const ANTICIPATION = 0.115;

/**
 * The flag leaf's sharp corners, clockwise from the stem's bottom-left corner,
 * in the construction sheet's units: one apex, four lobe pairs a side and the
 * two stem corners. Eleven points in total.
 */
const FLAG_TIPS = Object.freeze([
  Object.freeze([-1.8, -40.6]),
  Object.freeze([-20.3, -24.4]),
  Object.freeze([-37.2, -1.3]),
  Object.freeze([-36, 13.7]),
  Object.freeze([-15, 30.2]),
  Object.freeze([0, 40]),
  Object.freeze([15, 30.2]),
  Object.freeze([36, 13.7]),
  Object.freeze([37.2, -1.3]),
  Object.freeze([20.3, -24.4]),
  Object.freeze([1.8, -40.6]),
]);

/**
 * The two inward corners the flag construction already supplies: the notches
 * between the upper and middle points, on the left and the right.
 */
const FLAG_NOTCHES = Object.freeze([
  Object.freeze({ after: 3, point: Object.freeze([-21.6, 17.1]) }),
  Object.freeze({ after: 6, point: Object.freeze([21.6, 17.1]) }),
]);

/**
 * The blade's shared relief parameters, used by the production scene and the
 * Workbench preview alike, so the two cannot drift.
 */
export const MEDALLION_BLADE = Object.freeze({
  thickness: 0.12,
  bevel: 0.03,
  dome: 0.05,
  cup: 0.02,
});

/**
 * The enamel's shared construction: the same relief at a fraction of the
 * outline, lifted so no part of it is coplanar with the gold beneath.
 *
 * `buildMapleLeafGeometry` gives dome and cup lift to the cap only; its bevel
 * bands stay flat. The enamel's outer band is therefore at `lift + 0.007`
 * (half thickness 0.015 minus the 0.008 bevel), while the blade surface under
 * the enamel's edge reaches at most `0.06 + 0.032` in the notch valleys where
 * both the dome and cup still apply. A lift of 0.094 clears that worst case by
 * about 0.007 and leaves the crown at 0.159 — the enamel reads as a raised
 * inlay with a gold rim rather than a coplanar decal.
 */
export const MEDALLION_ENAMEL = Object.freeze({
  scale: 0.84,
  thickness: 0.03,
  bevel: 0.008,
  lift: 0.094,
});

/**
 * The raised veins' shared dimensions. `frontZ` sits just above the enamel's
 * crown (0.159) and `backZ` just behind the blade's reverse face (0.11).
 */
export const MEDALLION_VEIN = Object.freeze({
  radius: 0.007,
  frontZ: 0.167,
  backZ: -0.118,
});

/** The blade's height in world units, including the stem. */
const BLADE_HEIGHT = 1.74;
const FLAG_HEIGHT = 40 - -40.6;
const SCALE = BLADE_HEIGHT / FLAG_HEIGHT;
const FLAG_Y_CENTRE = (40 - 40.6) / 2;

function toWorld([x, y]) {
  return [x * SCALE, (y - FLAG_Y_CENTRE) * SCALE];
}

/**
 * A notch between two adjacent points, pulled toward the blade's centre.
 *
 * The pull has to be deep: the flag's notches are long V-shaped valleys, not
 * shallow dimples. A 0.68 midpoint leaves an eleven-point star; 0.42 keeps the
 * eleven teeth but gives the silhouette its maple valleys and stem.
 */
function notchBetween(before, after, depth = 0.42) {
  return toWorld([
    ((before[0] + after[0]) / 2) * depth,
    ((before[1] + after[1]) / 2) * depth,
  ]);
}

/**
 * The blade outline: point, notch, point, … clockwise from the stem's
 * bottom-left corner, with the stem's flat bottom closing the shape.
 */
function buildOutline() {
  const outline = [];
  for (let index = 0; index < FLAG_TIPS.length; index += 1) {
    outline.push(toWorld(FLAG_TIPS[index]));
    const known = FLAG_NOTCHES.find((notch) => notch.after === index);
    if (known) {
      outline.push(toWorld(known.point));
    } else if (index < FLAG_TIPS.length - 1) {
      outline.push(notchBetween(FLAG_TIPS[index], FLAG_TIPS[index + 1]));
    }
  }
  return outline;
}

/**
 * The medallion's Canadian 11-point blade, as one closed outline: eleven
 * points separated by ten notches. Centred on the vertical, 1.61 wide at the
 * widest pair and 1.74 tall including the stem.
 */
export const CANADIAN_MAPLE_OUTLINE = Object.freeze(
  buildOutline().map((point) => Object.freeze(point)),
);

/** The eleven points of the leaf, clockwise, without the notches. */
export const CANADIAN_MAPLE_POINTS = Object.freeze(
  FLAG_TIPS.map((point) => Object.freeze(toWorld(point))),
);

function clamp01(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

function smoothstep(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(value) {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * The medallion's turn-over for one moment of the leaf-exit window.
 *
 * `progress` is the storyboard's own `leafExit` (0 at anticipation, 1 when the
 * window closes), so no second clock or smoothing pass is involved.
 *
 * The blade first winds back a few degrees, turns with weight, then settles
 * with a damped wobble. Every output has an exact value at both ends of the
 * window, so the finished medallion is always the same object however the
 * visitor's frame clock behaved.
 *
 * @param {number} progress 0–1 through the leaf-exit window.
 * @returns {{ progress: number, turn: number, lift: number, scale: number, tilt: number, glint: number }}
 */
export function medallionFlip(progress) {
  const t = clamp01(progress);
  // A short wind-up that returns to zero before the turn builds.
  const wind = Math.sin(Math.PI * clamp01(t / 0.26)) * -ANTICIPATION;
  const travel = clamp01((t - TURN_START) / (TURN_END - TURN_START));
  const turn = Math.PI * easeInOutCubic(travel) + wind * (1 - travel);
  const liftProgress = smoothstep(clamp01((t - 0.12) / 0.7));
  const settle = t > TURN_END ? (t - TURN_END) / (1 - TURN_END) : 0;
  // The blade rocks once as it arrives at the top of the well, then rests.
  const wobble = Math.sin(t * Math.PI * 3) * 0.05 * (1 - t) * (1 - t);
  const tilt = wobble + Math.sin(settle * Math.PI) * 0.014;
  return {
    progress: t,
    turn,
    lift: FLIP_LIFT * liftProgress,
    scale: 1 - FLIP_SCALE_DROP * liftProgress,
    tilt,
    glint: Math.sin(travel * Math.PI) * 0.7 + Math.sin(settle * Math.PI) * 0.3,
  };
}

/** The exact end state of the flip, used by tests and the reduced-motion path. */
export const MEDALLION_FLIP_END = Object.freeze(medallionFlip(1));

/**
 * Raised-vein targets: a short spine to the apex, one vein per upper lobe pair
 * and the stem. Each target is a fraction of a real point, so a vein can never
 * reach past the enamel the way the old hand-placed coordinates did.
 *
 * @param {ReadonlyArray<readonly number[]>} [points]
 * @returns {number[][]} `[x, y]` pairs, symmetric around the vertical.
 */
export function medallionVeinTargets(points = CANADIAN_MAPLE_POINTS) {
  const tips =
    Array.isArray(points) && points.length === CANADIAN_MAPLE_POINTS.length
      ? points
      : CANADIAN_MAPLE_POINTS;
  const toward = (index, fraction) => {
    const [x, y] = tips[index];
    return [x * fraction, y * fraction];
  };
  return [
    [0, tips[5][1] * 0.6],
    toward(4, 0.74),
    toward(6, 0.74),
    toward(3, 0.7),
    toward(7, 0.7),
    toward(2, 0.62),
    toward(8, 0.62),
    [0, tips[0][1] * 0.45],
  ];
}
