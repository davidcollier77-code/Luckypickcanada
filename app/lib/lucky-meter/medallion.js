/**
 * The central medallion's blade and its turn-over.
 *
 * The medallion is the one large maple leaf at the centre of the meter. It is
 * *not* the small external pointer leaf and it is not the falling arrival
 * leaves: those keep their own outlines and animations.
 *
 * The silhouette is the actual National Flag of Canada leaf: the 37-vertex
 * polygon published in the flag's construction drawing (the Government of
 * Canada vector, with the small corner arcs represented by their endpoints).
 * It has the flag's eleven outer points, its uneven deep V notches, its broad
 * lower lobes and its narrow central stem — the features a ring of eleven
 * evenly spaced points cannot reproduce, however deep its notches are pulled.
 *
 * The blade is extruded by the shared `buildMapleLeafGeometry` (dome, cup,
 * bevel), and the enamel is a uniformly scaled copy of the same outline rather
 * than a mitred inset: scaling preserves every notch and the stem while
 * leaving a gold rim wide enough to read at phone size.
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
 * The National Flag leaf's published outline, clockwise from the stem's
 * bottom-left corner, in the construction drawing's units (x -1860…1860,
 * y -2000…2030, y down). This is the government vector the flag is printed
 * from; each small corner arc is represented by its two endpoints.
 *
 * The shape is deliberately not a star: the eleven points sit at five
 * different radii, the notches between them vary from shallow shoulders to
 * deep V cuts, the lower lobes are broad, and a narrow stem leaves the base.
 */
const FLAG_LEAF = Object.freeze([
  Object.freeze([-90, 2030]),
  Object.freeze([-45, 1167]),
  Object.freeze([-156, 1069]),
  Object.freeze([-1015, 1220]),
  Object.freeze([-899, 900]),
  Object.freeze([-919, 827]),
  Object.freeze([-1860, 65]),
  Object.freeze([-1648, -34]),
  Object.freeze([-1614, -113]),
  Object.freeze([-1800, -685]),
  Object.freeze([-1258, -570]),
  Object.freeze([-1185, -608]),
  Object.freeze([-1080, -855]),
  Object.freeze([-657, -401]),
  Object.freeze([-546, -458]),
  Object.freeze([-750, -1510]),
  Object.freeze([-423, -1321]),
  Object.freeze([-332, -1348]),
  Object.freeze([0, -2000]),
  Object.freeze([332, -1348]),
  Object.freeze([423, -1321]),
  Object.freeze([750, -1510]),
  Object.freeze([546, -458]),
  Object.freeze([657, -401]),
  Object.freeze([1080, -855]),
  Object.freeze([1185, -608]),
  Object.freeze([1258, -570]),
  Object.freeze([1800, -685]),
  Object.freeze([1614, -113]),
  Object.freeze([1648, -34]),
  Object.freeze([1860, 65]),
  Object.freeze([919, 827]),
  Object.freeze([899, 900]),
  Object.freeze([1015, 1220]),
  Object.freeze([156, 1069]),
  Object.freeze([45, 1167]),
  Object.freeze([90, 2030]),
]);

/**
 * The eleven outer points of the flag leaf, clockwise from the lower-left
 * lobe. The narrow stem at the base is not one of the eleven points.
 */
const FLAG_TIPS = Object.freeze([
  Object.freeze([-1015, 1220]),
  Object.freeze([-1860, 65]),
  Object.freeze([-1800, -685]),
  Object.freeze([-1080, -855]),
  Object.freeze([-750, -1510]),
  Object.freeze([0, -2000]),
  Object.freeze([750, -1510]),
  Object.freeze([1080, -855]),
  Object.freeze([1800, -685]),
  Object.freeze([1860, 65]),
  Object.freeze([1015, 1220]),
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
const FLAG_MIN_Y = -2000;
const FLAG_MAX_Y = 2030;
const FLAG_Y_CENTRE = (FLAG_MIN_Y + FLAG_MAX_Y) / 2;
const SCALE = BLADE_HEIGHT / (FLAG_MAX_Y - FLAG_MIN_Y);

/**
 * Flag-drawing units to world units. The drawing's Y grows downward, so it is
 * flipped here once; the leaf stays upright, centred on the vertical and 1.74
 * tall from the stem's cut base to the apex.
 */
function toWorld([x, y]) {
  return [x * SCALE, (FLAG_Y_CENTRE - y) * SCALE];
}

/**
 * The medallion's Canadian blade, as one closed outline: the flag's own 37
 * vertices, including its narrow stem. 1.61 wide at the widest pair and 1.74
 * tall from the stem's base to the apex.
 */
export const CANADIAN_MAPLE_OUTLINE = Object.freeze(
  FLAG_LEAF.map((point) => Object.freeze(toWorld(point))),
);

/** The eleven outer points of the leaf, clockwise, without the notches. */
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
 * Raised-vein targets: a short spine to the apex, one vein per upper lobe pair,
 * one per side pair and one down the stem. Each target is a fraction of a real
 * point, and the deep cuts stop short enough that the vein's full radius stays
 * inside the enamel rather than overhanging a notch. The wider side pair is
 * kept shallow because the flag's notches there are shallow; the near-apex and
 * upper pairs carry the deep cuts.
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
    [0, tips[5][1] * 0.58],
    toward(4, 0.72),
    toward(6, 0.72),
    // The deep V beside these two tips cuts inside the 84 % enamel at half the
    // radius; stop at 0.42 so the 0.007 vein width clears the notch edge.
    toward(3, 0.42),
    toward(7, 0.42),
    toward(1, 0.55),
    toward(9, 0.55),
    [0, -Math.abs(tips[5][1]) * 0.55],
  ];
}
