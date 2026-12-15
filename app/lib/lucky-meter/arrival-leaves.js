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
 * reads as settled dry leaves rather than a ring of stickers: the back layers
 * are smaller, darker and higher, and each layer in front is larger and catches
 * more light. Every band lies on the implied foreground surface below the
 * instrument; no leaf begins up beside the meter and no ground is drawn.
 *
 * The pile is already settled on the first frame. There is no assembly or fall:
 * the visitor arrives on a calm scene, the pile holds completely still, and then
 * one soft gust works its way across the composition and carries the leaves
 * away. Nothing here selects, changes or reads the daily result.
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
 * The foreground resting band on the implied surface. The instrument's lowest
 * visible elements (the colour display and number plaque) end above this line,
 * so every leaf rests below the meter base instead of beside the glass bowl,
 * wheel, plaque or colour display. The band also keeps the front leaves and
 * their tight contact shadows inside the viewport; no floor or pool is painted.
 */
const GROUND_FLOOR = 0.835;
const GROUND_CEILING = 0.955;

/**
 * Lowest painted point of a resting, foreshortened leaf and its tight contact
 * shadow, measured below the leaf centre as a fraction of its size. A leaf is
 * squashed vertically by at most 0.66 while lying flat and rotated inside the
 * plane; its furthest vertical reach is 0.66 * 0.5 * sqrt(tilt^2 + 1) * size
 * with tilt <= 0.94, about 0.453 * size. The contact shadow sits immediately
 * beneath the blade (offset 0.06 * size, vertical radius 0.075 * size), so it
 * never reaches further than the leaf. 0.46 leaves a small safe margin.
 */
export const ARRIVAL_LEAF_BOTTOM_EXTENT = 0.46;

/** Resting vertical foreshortening bounds: leaves lie nearly flat, never
 * facing the camera like hanging decorations. */
const FLAT_MIN = 0.5;
const FLAT_MAX = 0.66;

/**
 * Highest resting y fraction whose leaf and contact shadow stay inside a
 * canvas of `height` CSS pixels. Coordinates are fractions of viewport height
 * while leaf sizes are CSS pixels, so a short landscape canvas needs a lower
 * ceiling than a tall one.
 *
 * @param {number} size Leaf size in CSS pixels.
 * @param {number} height Canvas height in CSS pixels.
 * @returns {number}
 */
export function getArrivalLeafMaxYFraction(size, height) {
  const canvasHeight = Number.isFinite(height) && height > 0 ? height : 900;
  const leafSize = Number.isFinite(size) && size > 0 ? size : 0;
  return Math.max(0, 1 - (leafSize * ARRIVAL_LEAF_BOTTOM_EXTENT) / canvasHeight);
}

/**
 * Fits a resting or lifting leaf state inside the current canvas height by
 * reducing its y fraction when its contact shadow would be cropped at the
 * bottom. The original state is returned when it already fits, so normal
 * viewports keep the exact same pose and no extra object is allocated.
 *
 * @param {{ size?: number }} leaf
 * @param {{ y?: number }} state
 * @param {number} height
 * @returns {object}
 */
export function fitArrivalLeafState(leaf, state, height) {
  if (!state || !Number.isFinite(state.y)) return state;
  const maxY = getArrivalLeafMaxYFraction(leaf?.size, height);
  if (state.y <= maxY) return state;
  return { ...state, y: maxY };
}

/**
 * Fits a leaf's resting origin before sampling its lift. Adjusting only the
 * sampled state after the fact would pin an out-of-frame leaf to the bottom
 * until its rise passes the old origin, delaying the start of the lift.
 *
 * @param {{ size?: number, y?: number }} leaf
 * @param {number} height
 * @returns {object}
 */
export function fitArrivalLeaf(leaf, height) {
  if (!leaf || !Number.isFinite(leaf.y)) return leaf;
  const maxY = getArrivalLeafMaxYFraction(leaf.size, height);
  if (leaf.y <= maxY) return leaf;
  return { ...leaf, y: maxY };
}

/**
 * The resting layers, back to front. Bands are viewport fractions; sizes are
 * CSS pixels before the viewport scale is applied. Every band sits inside the
 * foreground resting band below the instrument base on the implied surface.
 */
const PILE_LAYERS = Object.freeze([
  { x: [0.34, 0.66], y: [0.835, 0.865], size: [24, 32], depth: [0.5, 0.66], weight: 7 },
  { x: [0.27, 0.73], y: [0.855, 0.89], size: [30, 40], depth: [0.62, 0.8], weight: 9 },
  { x: [0.2, 0.8], y: [0.88, 0.92], size: [36, 48], depth: [0.76, 0.92], weight: 9 },
  { x: [0.14, 0.86], y: [0.9, 0.94], size: [42, 56], depth: [0.88, 1], weight: 7 },
]);

/**
 * Loose leaves at the outer edges of the same foreground band. Their resting
 * bands match the pile base, so they lie below the meter base rather than
 * floating beside the bowl, wheel, plaque or colour display.
 */
const FLANK_BANDS = Object.freeze([
  { x: [0.035, 0.12], y: [0.845, 0.93], size: [24, 40], depth: [0.55, 0.9], weight: 2 },
  { x: [0.88, 0.965], y: [0.845, 0.93], size: [24, 40], depth: [0.55, 0.9], weight: 2 },
]);

/** Narrow viewports keep the same foreground band with smaller leaves. */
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
 * are CSS pixels and are aware of the viewport: a phone gets smaller leaves.
 * On a short canvas the resting y is fitted so the leaf and its contact shadow
 * stay inside the canvas height. The returned leaves are already in their
 * settled places; the motion sampler draws them there from the first frame.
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
  const height = Number.isFinite(viewport?.height) && viewport.height > 0 ? viewport.height : 900;
  const mobile = width < 640;
  const leaves = [];
  const requested = Math.max(1, Math.round(count) || 1);
  const total = Math.max(1, Math.min(ALL_BANDS.length * 12, requested));

  for (let index = 0; index < total; index += 1) {
    const band = ALL_BANDS[bandForIndex(index, total)];
    const sizeScale = mobile ? MOBILE_SCALE : 1;
    // Clamped to the safe frame, so a leaf never drifts off-screen.
    const xRange = [Math.max(0.03, band.x[0]), Math.min(0.97, band.x[1])];
    // Every viewport uses the foreground resting band below the instrument base.
    const yRange = [Math.max(GROUND_FLOOR, band.y[0]), Math.min(GROUND_CEILING, band.y[1])];

    const x = randomBetween(random, xRange[0], xRange[1]);
    const authoredY = randomBetween(random, yRange[0], yRange[1]);
    const depth = randomBetween(random, band.depth[0], band.depth[1]);
    // Perspective: a leaf nearer the viewer reads slightly larger, a leaf on
    // the far side of the implied surface slightly smaller. The factor is
    // gentle (about 0.81 to 1.10) because the depth bands already differ.
    const perspective = 0.78 + clamp(depth, 0, 1) * 0.32;
    // Small enough to read as a real leaf at rest, never as a banner.
    const baseSize =
      randomBetween(random, band.size[0], band.size[1]) * sizeScale * perspective;
    // A large leaf on a very shallow canvas would need a resting y above the
    // foreground band to keep its contact shadow inside the frame. Cap its
    // size just enough to preserve both the band and the canvas bottom.
    const maxLeafSize = ((1 - GROUND_FLOOR) * height) / ARRIVAL_LEAF_BOTTOM_EXTENT;
    const size = Math.min(baseSize, maxLeafSize);
    // Keep the whole front row and its contact shadow inside a short canvas,
    // such as a landscape phone; taller viewports keep the authored y.
    const maxY = Math.max(
      GROUND_FLOOR,
      Math.min(GROUND_CEILING, getArrivalLeafMaxYFraction(size, height)),
    );
    const y = authoredY > maxY ? maxY : authoredY;

    // The breeze reaches each leaf inside the storyboard's spread. A small
    // stratified pass spreads the starts across the whole window, and jitter
    // keeps them from forming an even ladder; no two leaves are forced to
    // leave together. Storyboard timing remains the ceiling.
    const liftDelay = clamp(
      ((index + randomBetween(random, 0.05, 0.95)) / total) *
        ARRIVAL_TIMING.liftSpreadMs,
      0,
      ARRIVAL_TIMING.liftSpreadMs,
    );
    // The gust opens out from the centre: left-side leaves are carried left
    // and right-side leaves right, with a deterministic alternating split only
    // for the exact centre column. Nothing drops straight down or travels as
    // one block in a single direction.
    const driftSign = x < 0.5 ? -1 : x > 0.5 ? 1 : index % 2 === 0 ? -1 : 1;

    leaves.push({
      id: `arrival-leaf-${index}`,
      x,
      y,
      size,
      rotation: randomBetween(random, -1.1, 1.1),
      tilt: randomBetween(random, 0.58, 0.94),
      // Resting foreshortening against the implied plane. The leaf lies flat
      // and only opens toward its full silhouette once the breeze peels it up.
      flat: randomBetween(random, FLAT_MIN, FLAT_MAX),
      colour: pickLeafColour(random),
      depth,
      liftDelay,
      // Bounded by the authored crossing: a leaf may leave early or late inside
      // the gust, but never after it. Storyboard timing stays the authority.
      flightMs: ARRIVAL_TIMING.flightMs * randomBetween(random, 0.88, 1),
      driftX: randomBetween(random, 0.5, 0.74),
      driftSign,
      // A short outward slide before the leaf peels off the implied surface.
      slide: randomBetween(random, 0.012, 0.03),
      rise: randomBetween(random, 0.6, 0.8) * (mobile ? 1.04 : 1),
      spin: (random() > 0.5 ? 1 : -1) * randomBetween(random, 1.1, 2.6),
      flutterSpeed: randomBetween(random, 4.4, 8.2),
      flutterPhase: randomBetween(random, 0, Math.PI * 2),
      // Only the airborne crossing wobbles; the resting hold is completely
      // still so the later lift reads as a breeze rather than a fade.
      swayPhase: randomBetween(random, 0, Math.PI * 2),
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
 * Before `restMs` the leaf is exactly still in its resting place, with no sway
 * or breathing. From `restMs` its own `liftDelay` starts a crossing that eases
 * in, drifts, turns, flutters and fades out over its full flight.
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
  const flat = Number.isFinite(leaf?.flat) ? clamp(leaf.flat, 0.3, 0.9) : 0.58;
  const swayPhase = leaf?.swayPhase ?? 0;
  const sway = Math.sin(elapsed / 1000 + swayPhase);

  if (age <= 0) {
    // The settled pile: already in its grounded place and exactly still. This
    // is the first frame the visitor sees and the pose the whole hold rests on.
    return {
      x: baseX,
      y: baseY,
      rotation: baseRotation,
      scaleX: tilt,
      scaleY: 1,
      flatten: flat,
      shadowAlpha: 1,
      alpha: 1,
      visible: true,
      lifted: false,
      settled: true,
      progress: 0,
    };
  }

  const progress = Math.min(1, age / flightMs);
  const smooth = (value) => {
    const v = clamp(value, 0, 1);
    return v * v * (3 - 2 * v);
  };
  // Smooth start and finish: the leaf is picked up, carried, then released.
  const travel = smooth(progress);
  // A slight slide outward first, then the leaf peels off the implied surface
  // and starts to rise. Keeping the rise just behind the slide makes the lift
  // read as wind catching a lying leaf rather than a sprite moving upward.
  const slideEase = smooth(progress / 0.2);
  const liftProgress = clamp((progress - 0.055) / 0.945, 0, 1);
  const lift = Math.sin((liftProgress * Math.PI) / 2);
  const gust = clamp(Number.isFinite(wind?.gust) ? wind.gust : 0, -1, 1);
  const cross = clamp(Number.isFinite(wind?.cross) ? wind.cross : 0, -1, 1);
  const driftSign = Number.isFinite(leaf?.driftSign) && leaf.driftSign < 0 ? -1 : 1;
  const flutter = Math.sin((age / 1000) * (leaf?.flutterSpeed ?? 6) + (leaf?.flutterPhase ?? 0));
  // The leaf leaves the plane as it peels up after the slide: the same
  // foreshortening relaxes to its full silhouette as it tumbles in the air, and
  // its contact shadow fades off the implied surface almost immediately.
  const airborne = smooth(liftProgress / 0.25);
  const slide = Number.isFinite(leaf?.slide) ? Math.max(0, leaf.slide) : 0.02;

  const x =
    baseX +
    driftSign * (slide * slideEase + (leaf?.driftX ?? 0.55) * travel) +
    cross * 0.012 * travel +
    sway * 0.003;
  const y =
    baseY -
    (leaf?.rise ?? 0.7) * lift * (1 + gust * 0.12) -
    // The crossing carries the leaf further up as it goes, so it leaves the
    // frame on the wind rather than sliding sideways in place or sinking back
    // to the bottom of the screen.
    travel * 0.06 * lift +
    Math.sin(progress * Math.PI * 2 + (leaf?.flutterPhase ?? 0)) * 0.008 * lift;
  const rotation =
    baseRotation +
    (leaf?.spin ?? 1.5) * travel +
    flutter * 0.3 * airborne * (0.35 + progress);
  const restScaleX = tilt;
  const airScaleX = tilt * (0.25 + 0.75 * Math.abs(Math.cos(flutter * 1.35)));
  const scaleX = restScaleX + (airScaleX - restScaleX) * airborne;
  const scaleY = 1 + (-0.1 * Math.sin(flutter) - 1) * airborne;
  const flatten = flat + (1 - flat) * airborne;
  const shadowAlpha = Math.pow(1 - clamp(progress / 0.14, 0, 1), 1.6);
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
    flatten,
    shadowAlpha,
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
