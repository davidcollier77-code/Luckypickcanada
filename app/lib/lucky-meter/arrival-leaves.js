/**
 * Arrival leaves: the substantial pile of autumn maple leaves that rests in the
 * foreground around the Lucky Meter when the page appears, then lifts on a
 * breeze and leaves the sky.
 *
 * This module is pure data and pure motion so the one-shot introduction can be
 * tested without a canvas. `LuckyMeterArrivalLeaves` owns the pixels; this owns
 * the composition, the timing and the path of every leaf.
 *
 * The pile is composed in four overlapping layers plus two side drifts, so it
 * reads as a real mound of dry leaves rather than a ring of stickers: the back
 * layers are smaller, darker and higher, and each layer in front is larger and
 * catches more light.
 *
 * The pile is already settled on the first frame. There is no assembly or fall:
 * the visitor arrives on a calm scene, the pile holds, and then one soft gust
 * works its way across the composition and carries the leaves away. Nothing
 * here selects, changes or reads the daily result.
 */
import { pickLeafColour, sampleWindField } from './leaf-wind';
import { STORYBOARD_TIMING } from './storyboard.js';

/**
 * When the breeze arrives, and how the crossing is shaped.
 *
 * Every value is derived from the storyboard's own intro constants, so the
 * leaves, the instrument's entrance and the Start gate share one timeline. The
 * leaf's random flight is bounded by `flightMs`, which is why the last leaf can
 * never outlive the storyboard's `leafHoldMs + leafBreezeMs` window.
 */
export const ARRIVAL_TIMING = Object.freeze({
  /** Stages 1–2: the settled pile holds while the scene is taken in. */
  restMs: STORYBOARD_TIMING.leafHoldMs,
  /** The breeze reaches each leaf inside this window. */
  liftSpreadMs: STORYBOARD_TIMING.leafLiftSpreadMs,
  /** A short, accelerating lift before the crossing carries the leaf away. */
  flightMs: STORYBOARD_TIMING.leafBreezeMs - STORYBOARD_TIMING.leafLiftSpreadMs,
  /**
   * The fraction of the crossing that is fully opaque. The rest is the fade,
   * so a leaf leaves gradually instead of blinking out at the end of its path.
   */
  holdFraction: 0.52,
});

/**
 * The one introduction timeline.
 *
 * `holdMs` is shared by the pile and the instrument, `settleMs` is the meter's
 * own CSS entrance (the pile never assembles), `breezeMs` is the whole gust and
 * `startDelayMs` is the quiet beat before Start. `totalMs` is the last leaf's
 * exit; the storyboard's `ARRIVAL_TOTAL_MS` adds the Start beat.
 */
export const ARRIVAL_TIMELINE = Object.freeze({
  holdMs: ARRIVAL_TIMING.restMs,
  settleMs: STORYBOARD_TIMING.meterSettleMs,
  breezeMs: STORYBOARD_TIMING.leafBreezeMs,
  startDelayMs: STORYBOARD_TIMING.startDelayMs,
  totalMs: ARRIVAL_TIMING.restMs + STORYBOARD_TIMING.leafBreezeMs,
});

/**
 * The mound, back to front. Bands are viewport fractions; sizes are CSS pixels
 * before the viewport scale is applied. The crown is narrow, each layer in
 * front is wider and larger, and the two flanks sit close enough to the pile to
 * read as part of it. Every band sits below the copy column, so a leaf never
 * covers a headline or the Start control.
 */
const PILE_LAYERS = Object.freeze([
  { x: [0.45, 0.55], y: [0.675, 0.705], size: [24, 32], depth: [0.5, 0.66], weight: 6 },
  { x: [0.42, 0.58], y: [0.705, 0.74], size: [30, 40], depth: [0.62, 0.8], weight: 9 },
  { x: [0.39, 0.61], y: [0.74, 0.785], size: [36, 48], depth: [0.76, 0.92], weight: 9 },
  // The base fills its full width instead of clustering at the centre; that
  // is what joins the side leaves into one mound.
  { x: [0.34, 0.66], y: [0.785, 0.845], size: [42, 56], depth: [0.88, 1], weight: 8, centred: false },
]);

/**
 * One leaf at each side of the mound. These sit low and overlap the base band;
 * a high, detached leaf reads as edge confetti rather than part of the pile.
 */
const FLANK_BANDS = Object.freeze([
  { x: [0.33, 0.39], y: [0.76, 0.82], size: [30, 40], depth: [0.55, 0.9], weight: 1 },
  { x: [0.61, 0.67], y: [0.76, 0.82], size: [30, 40], depth: [0.55, 0.9], weight: 1 },
]);

/** Narrow viewports keep a tighter, lower mound and smaller leaves. */
const MOBILE_SCALE = 0.68;

/** Every band the composition can draw from, back to front. */
const ALL_BANDS = Object.freeze([...PILE_LAYERS, ...FLANK_BANDS]);

const TOTAL_WEIGHT = ALL_BANDS.reduce((sum, band) => sum + band.weight, 0);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(random, min, max) {
  return min + clamp(random(), 0, 0.999999) * (max - min);
}

/**
 * A triangular sample: the middle of a band is more likely than its edges, so
 * the crown reads as a dense mound instead of a uniform rectangle of leaves.
 */
function centredBetween(random, min, max) {
  const first = clamp(random(), 0, 0.999999);
  const second = clamp(random(), 0, 0.999999);
  return min + ((first + second) / 2) * (max - min);
}

/**
 * Maps a leaf index onto a band, spread proportionally across the whole
 * composition so a small count still spans the mound back to front instead of
 * clustering in the first band.
 *
 * @param {number} index
 * @param {number} total
 * @returns {number} Index into ALL_BANDS.
 */
function bandForIndex(index, total) {
  const position = total > 1 ? index / total : 0;
  let threshold = clamp(position, 0, 0.999999) * TOTAL_WEIGHT;
  for (let band = 0; band < ALL_BANDS.length; band += 1) {
    threshold -= ALL_BANDS[band].weight;
    if (threshold < 0) return band;
  }
  return ALL_BANDS.length - 1;
}

/**
 * Builds the resting composition for one introduction.
 *
 * Positions are viewport fractions, so a resize keeps the arrangement. Sizes
 * are CSS pixels and are aware of the viewport: a phone gets a smaller mound.
 * The returned leaves are already in their settled places; the motion sampler
 * draws them there from the first frame.
 *
 * @param {() => number} [random] Injectable random source.
 * @param {number} [count] Number of leaves to place.
 * @param {{ width?: number, height?: number }} [viewport]
 * @returns {Array<object>}
 */
export function createArrivalLeaves(
  random = Math.random,
  count = 34,
  viewport = { width: 1440, height: 900 },
) {
  const width = Number.isFinite(viewport?.width) ? viewport.width : 1440;
  const mobile = width < 640;
  const leaves = [];
  const requested = Math.max(1, Math.round(count) || 1);
  const total = Math.max(1, Math.min(ALL_BANDS.length * 12, requested));

  for (let index = 0; index < total; index += 1) {
    const band = ALL_BANDS[bandForIndex(index, total)];
    // Phones keep the compact pile. A tablet/desktop viewport gets a small
    // size lift so the same 34 leaves still overlap into a mound instead of
    // thinning into separate marks across the wider scene.
    const sizeScale = mobile
      ? MOBILE_SCALE
      : Math.min(1.35, Math.max(1, width / 1000));
    // Clamped to the safe frame, so a flank band never drifts off-screen.
    const xRange = [Math.max(0.03, band.x[0]), Math.min(0.97, band.x[1])];
    // A phone keeps the mound below the copy but still lets the crown sit
    // against the meter base; the old 0.72 floor flattened the back layer.
    const yRange = mobile
      ? [Math.max(0.7, band.y[0]), Math.min(0.9, band.y[1])]
      : band.y;
    const x =
      band.centred === false
        ? randomBetween(random, xRange[0], xRange[1])
        : centredBetween(random, xRange[0], xRange[1]);
    const y = randomBetween(random, yRange[0], yRange[1]);
    // The gust crosses from the left edge of the mound to the right. The
    // delay follows the leaf's x position, with only a small per-leaf jitter,
    // so a visible front sweeps the pile instead of every leaf leaving at once.
    const front = clamp((x - 0.24) / 0.52, 0, 1);
    const liftDelay = clamp(
      front * ARRIVAL_TIMING.liftSpreadMs * 0.72 +
        randomBetween(random, 0, ARRIVAL_TIMING.liftSpreadMs * 0.28),
      0,
      ARRIVAL_TIMING.liftSpreadMs,
    );

    leaves.push({
      id: `arrival-leaf-${index}`,
      x,
      y,
      // Small enough to read as a real leaf at rest, never as a banner.
      size: randomBetween(random, band.size[0], band.size[1]) * sizeScale,
      rotation: randomBetween(random, -0.85, 0.85),
      tilt: randomBetween(random, 0.58, 0.94),
      colour: pickLeafColour(random),
      depth: randomBetween(random, band.depth[0], band.depth[1]),
      liftDelay,
      // Bounded by the authored crossing: a leaf may leave early or late inside
      // the gust, but never after it. Storyboard timing stays the authority.
      flightMs: ARRIVAL_TIMING.flightMs * randomBetween(random, 0.88, 1),
      driftX: randomBetween(random, 0.16, 0.34),
      // One primary direction. A small per-leaf spread gives depth; it never
      // splits the pile into two outward-moving halves.
      driftBias: randomBetween(random, 0.85, 1.15),
      rise: randomBetween(random, 0.16, 0.32) * (mobile ? 1.15 : 1),
      spin: (random() > 0.5 ? 1 : -1) * randomBetween(random, 1.1, 2.6),
      flutterSpeed: randomBetween(random, 4.4, 8.2),
      flutterPhase: randomBetween(random, 0, Math.PI * 2),
      // A barely visible resting breath, which is what makes the later lift
      // read as a breeze rather than a fade.
      swayAmp: randomBetween(random, 0.0012, 0.0034),
      swayPhase: randomBetween(random, 0, Math.PI * 2),
      breathSpeed: randomBetween(random, 0.55, 0.95),
    });
  }

  // Back to front, so the near leaves paint over the far ones and the pile has
  // a stable depth order on every frame.
  return leaves.sort((left, right) => left.depth - right.depth);
}

/**
 * Milliseconds until every leaf has left the frame.
 *
 * @param {Array<object>} leaves
 * @returns {number}
 */
export function getArrivalDurationMs(leaves) {
  if (!Array.isArray(leaves) || leaves.length === 0) return ARRIVAL_TIMING.restMs;
  let longest = 0;
  for (const leaf of leaves) {
    const delay = Number.isFinite(leaf.liftDelay) ? leaf.liftDelay : 0;
    const flight = Number.isFinite(leaf.flightMs)
      ? leaf.flightMs
      : ARRIVAL_TIMING.flightMs;
    longest = Math.max(longest, delay + flight);
  }
  // The gust's own window is the ceiling: a malformed leaf cannot stretch the
  // introduction past the storyboard or delay Start.
  const breeze = Math.min(
    ARRIVAL_TIMING.liftSpreadMs + ARRIVAL_TIMING.flightMs,
    Math.max(0, longest),
  );
  return Math.round(ARRIVAL_TIMING.restMs + breeze);
}

/**
 * Samples one leaf at a moment in the introduction.
 *
 * The return value is everything the renderer needs: a viewport-fraction
 * position, a rotation, the two scale axes that fake a leaf turning in the
 * air, and an alpha that reaches zero exactly when the crossing ends.
 *
 * Before `restMs` the leaf is already resting in its place. From `restMs` its
 * own `liftDelay` starts a crossing that eases in, drifts, turns, flutters and
 * fades out over its full flight.
 *
 * @param {object} leaf
 * @param {number} elapsedMs Milliseconds since the introduction began.
 * @param {{ gust?: number, cross?: number }} [wind]
 * @returns {{
 *   x: number, y: number, rotation: number, scaleX: number, scaleY: number,
 *   alpha: number, visible: boolean, lifted: boolean, settled: boolean,
 *   progress: number,
 * }}
 */
export function sampleArrivalLeaf(leaf, elapsedMs, wind = null) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const delay = Number.isFinite(leaf?.liftDelay) ? leaf.liftDelay : 0;
  const flightMs =
    Number.isFinite(leaf?.flightMs) && leaf.flightMs > 0
      ? leaf.flightMs
      : ARRIVAL_TIMING.flightMs;
  const age = elapsed - ARRIVAL_TIMING.restMs - delay;
  const baseX = Number.isFinite(leaf?.x) ? leaf.x : 0.5;
  const baseY = Number.isFinite(leaf?.y) ? leaf.y : 0.5;
  const baseRotation = Number.isFinite(leaf?.rotation) ? leaf.rotation : 0;
  const tilt = Number.isFinite(leaf?.tilt) ? leaf.tilt : 0.75;
  const swayPhase = leaf?.swayPhase ?? 0;
  const breathSpeed = Number.isFinite(leaf?.breathSpeed) ? leaf.breathSpeed : 0.75;
  const sway = Math.sin(elapsed / 1000 + swayPhase);

  if (age <= 0) {
    // The settled pile: already in place, holding still apart from one slow
    // breath. This is the first frame the visitor sees, and it is the pose the
    // whole introduction rests on.
    const breath = Math.sin((elapsed / 1000) * breathSpeed + swayPhase);
    return {
      x: baseX + breath * (leaf?.swayAmp ?? 0.002),
      y: baseY,
      rotation: baseRotation + breath * 0.026,
      scaleX: tilt,
      scaleY: 1,
      alpha: 1,
      visible: true,
      lifted: false,
      settled: true,
      progress: 0,
    };
  }

  const progress = Math.min(1, age / flightMs);
  // Smooth start and finish: the leaf is picked up, carried, then released.
  const travel = progress * progress * (3 - 2 * progress);
  const lift = Math.sin((progress * Math.PI) / 2);
  const gust = clamp(Number.isFinite(wind?.gust) ? wind.gust : 0, -1, 1);
  const cross = clamp(Number.isFinite(wind?.cross) ? wind.cross : 0, -1, 1);
  // `driftBias` is the current composition field. Keep reading the old
  // `driftSign` so a stored or preview leaf from before this change still has a
  // finite, primary direction instead of becoming NaN.
  const driftBias = Number.isFinite(leaf?.driftBias)
    ? leaf.driftBias
    : Number.isFinite(leaf?.driftSign)
      ? leaf.driftSign
      : 1;
  const flutter = Math.sin((age / 1000) * (leaf?.flutterSpeed ?? 6) + (leaf?.flutterPhase ?? 0));

  const x =
    baseX +
    (leaf?.driftX ?? 0.2) * driftBias * travel +
    cross * 0.012 * travel +
    sway * 0.003;
  const y =
    baseY -
    (leaf?.rise ?? 0.2) * lift * (1 + gust * 0.12) -
    // The crossing carries the leaf a little further up as it goes, so it
    // leaves the frame on the wind rather than sliding sideways in place.
    travel * 0.07 +
    Math.sin(progress * Math.PI * 2 + (leaf?.flutterPhase ?? 0)) * 0.008;
  const rotation =
    baseRotation +
    (leaf?.spin ?? 1.5) * travel +
    flutter * 0.28 * (0.35 + progress);
  const scaleX = tilt * (0.42 + 0.58 * Math.abs(Math.cos(flutter * 1.35)));
  const scaleY = 1 - 0.1 * Math.sin(flutter);
  const alpha =
    progress <= ARRIVAL_TIMING.holdFraction
      ? 1
      : Math.max(
          0,
          1 -
            (progress - ARRIVAL_TIMING.holdFraction) /
              (1 - ARRIVAL_TIMING.holdFraction),
        );

  return {
    x,
    y,
    rotation,
    scaleX,
    scaleY,
    alpha,
    visible: progress < 1,
    lifted: true,
    settled: false,
    progress,
  };
}

/**
 * The shared wind for a moment in the introduction. The existing field is
 * reused unchanged, so the arrival breeze is the same wind the ornaments use.
 *
 * @param {number} elapsedMs
 * @returns {{ gust: number, lift: number, cross: number }}
 */
export function sampleArrivalWind(elapsedMs) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  return sampleWindField(elapsed / 1000);
}
