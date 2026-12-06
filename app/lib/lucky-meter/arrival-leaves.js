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
 * catches more light. The breeze then lifts the whole pile away in one gust.
 * Nothing here selects, changes or reads the daily result.
 */
import { pickLeafColour, sampleWindField } from './leaf-wind';
import { STORYBOARD_TIMING } from './storyboard.js';

/**
 * When the breeze arrives, and how the crossing is shaped.
 *
 * Every value is derived from the storyboard's own intro constants, so the
 * leaves, the instrument's entrance and the Start gate share one timeline.
 * The leaf's random flight is bounded by `flightMs`, which is why the last leaf
 * can never outlive the storyboard's `leafHoldMs + leafBreezeMs` window.
 */
export const ARRIVAL_TIMING = Object.freeze({
  /** Stages 1–2: the pile has settled and holds long enough to register. */
  restMs: STORYBOARD_TIMING.leafHoldMs,
  /**
   * The pile assembles inside this window, before the hold: every leaf falls
   * into its place, lands and stays there, while the instrument arrives.
   */
  assembleMs: STORYBOARD_TIMING.leafAssembleMs,
  /** One leaf's fall, from its entry point to its place in the pile. */
  dropMs: 700,
  /** The breeze reaches each leaf inside this window. */
  liftSpreadMs: STORYBOARD_TIMING.leafLiftSpreadMs,
  /** A short, accelerating lift before the crossing carries the leaf away. */
  flightMs: STORYBOARD_TIMING.leafBreezeMs - STORYBOARD_TIMING.leafLiftSpreadMs,
  /** The fraction of the crossing that is fully opaque. */
  holdFraction: 0.62,
});

/**
 * The one introduction timeline.
 *
 * `holdMs` is shared by the pile and the instrument, `breezeMs` is the whole
 * gust and `startDelayMs` is the quiet beat before Start. `totalMs` is the last
 * leaf's exit; the storyboard's `ARRIVAL_TOTAL_MS` adds the Start beat.
 */
export const ARRIVAL_TIMELINE = Object.freeze({
  assembleMs: ARRIVAL_TIMING.assembleMs,
  holdMs: ARRIVAL_TIMING.restMs,
  breezeMs: STORYBOARD_TIMING.leafBreezeMs,
  startDelayMs: STORYBOARD_TIMING.startDelayMs,
  totalMs: ARRIVAL_TIMING.restMs + STORYBOARD_TIMING.leafBreezeMs,
});

/**
 * The mound, back to front. Bands are viewport fractions; sizes are CSS pixels
 * before the viewport scale is applied. Every band sits below the copy column,
 * so a leaf never covers a headline or the Start control.
 */
const PILE_LAYERS = Object.freeze([
  { x: [0.34, 0.66], y: [0.682, 0.73], size: [24, 32], depth: [0.5, 0.66], weight: 7 },
  { x: [0.27, 0.73], y: [0.716, 0.784], size: [30, 40], depth: [0.62, 0.8], weight: 9 },
  { x: [0.2, 0.8], y: [0.764, 0.85], size: [36, 48], depth: [0.76, 0.92], weight: 9 },
  { x: [0.14, 0.86], y: [0.822, 0.93], size: [42, 56], depth: [0.88, 1], weight: 7 },
]);

/** Loose leaves either side of the mound, still clear of the copy column. */
const FLANK_BANDS = Object.freeze([
  { x: [0.035, 0.12], y: [0.555, 0.78], size: [24, 40], depth: [0.55, 0.9], weight: 2 },
  { x: [0.88, 0.965], y: [0.555, 0.78], size: [24, 40], depth: [0.55, 0.9], weight: 2 },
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
    const sizeScale = mobile ? MOBILE_SCALE : 1;
    // Clamped to the safe frame, so a flank band never drifts off-screen.
    const xRange = [Math.max(0.03, band.x[0]), Math.min(0.97, band.x[1])];
    // A phone keeps the mound below the Start control.
    const yRange = mobile
      ? [Math.max(0.72, band.y[0]), Math.min(0.975, band.y[1])]
      : band.y;

    leaves.push({
      id: `arrival-leaf-${index}`,
      x: randomBetween(random, xRange[0], xRange[1]),
      y: randomBetween(random, yRange[0], yRange[1]),
      // Small enough to read as a real leaf at rest, never as a banner.
      size: randomBetween(random, band.size[0], band.size[1]) * sizeScale,
      rotation: randomBetween(random, -0.85, 0.85),
      tilt: randomBetween(random, 0.58, 0.94),
      colour: pickLeafColour(random),
      depth: randomBetween(random, band.depth[0], band.depth[1]),
      // Assembly: the leaf enters above the pile, falls into its place and
      // stays. Later bands land later, so the mound builds from the back
      // forward and the near leaves settle over the far ones.
      dropDelay: randomBetween(random, 0, ARRIVAL_TIMING.assembleMs * 0.2),
      dropMs: ARRIVAL_TIMING.dropMs * randomBetween(random, 0.88, 1.06),
      dropDistance: randomBetween(random, 0.06, 0.16) * (mobile ? 1.25 : 1),
      dropSpin: (random() > 0.5 ? 1 : -1) * randomBetween(random, 0.18, 0.5),
      entryX: randomBetween(random, -0.035, 0.035),
      liftDelay: randomBetween(random, 0, ARRIVAL_TIMING.liftSpreadMs),
      // Bounded by the authored crossing: a leaf may leave early or late inside
      // the gust, but never after it. Storyboard timing stays the authority.
      flightMs: ARRIVAL_TIMING.flightMs * randomBetween(random, 0.88, 1),
      driftX: randomBetween(random, 0.16, 0.34),
      // Half the pile is carried right and half left, so the gust opens out
      // from the centre instead of sliding everything one way.
      driftSign: index % 2 === 0 ? 1 : -1,
      rise: randomBetween(random, 0.16, 0.32) * (mobile ? 1.15 : 1),
      spin: (random() > 0.5 ? 1 : -1) * randomBetween(random, 1.1, 2.6),
      flutterSpeed: randomBetween(random, 4.4, 8.2),
      flutterPhase: randomBetween(random, 0, Math.PI * 2),
      swayAmp: randomBetween(random, 0.0012, 0.0034),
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
 * The instrument's half of the one arrival timeline.
 *
 * The meter arrives while the pile assembles, is completely settled through the
 * hold, receives one warm bloom as the breeze carries the leaves away, and is
 * at rest before Start is presented. The values are derived from the same
 * storyboard window as the leaves, so neither can drift.
 *
 * @param {number} elapsedMs Milliseconds since the introduction began.
 * @returns {{ entry: number, bloom: number, settled: boolean, ready: boolean, restGlow: number }}
 */
export function sampleArrivalInstrument(elapsedMs) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const assembleMs = Math.max(1, ARRIVAL_TIMING.assembleMs);
  const holdMs = ARRIVAL_TIMING.restMs;
  const breezeMs = Math.max(1, STORYBOARD_TIMING.leafBreezeMs);
  const entry = smoothstep(clamp(elapsed / assembleMs, 0, 1));
  const breeze = clamp((elapsed - holdMs) / breezeMs, 0, 1);
  const bloom = elapsed < holdMs ? 0 : Math.sin(breeze * Math.PI);
  return {
    entry,
    bloom,
    settled: elapsed >= assembleMs,
    ready: elapsed >= holdMs + breezeMs,
    restGlow: 0.34 + smoothstep(entry) * 0.06,
  };
}

function smoothstep(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Samples one leaf at a moment in the introduction.
 *
 * The return value is everything the renderer needs: a viewport-fraction
 * position, a rotation, the two scale axes that fake a leaf turning in the
 * air, and an alpha that reaches zero exactly when the crossing ends.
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
  const sway = Math.sin(elapsed / 1000 + (leaf?.swayPhase ?? 0));
  const baseX = Number.isFinite(leaf?.x) ? leaf.x : 0.5;
  const baseY = Number.isFinite(leaf?.y) ? leaf.y : 0.5;
  const baseRotation = Number.isFinite(leaf?.rotation) ? leaf.rotation : 0;
  const tilt = Number.isFinite(leaf?.tilt) ? leaf.tilt : 0.75;

  if (age <= 0) {
    const dropDelay = Number.isFinite(leaf?.dropDelay) ? leaf.dropDelay : 0;
    const dropMs =
      Number.isFinite(leaf?.dropMs) && leaf.dropMs > 0
        ? leaf.dropMs
        : ARRIVAL_TIMING.dropMs;
    const dropAge = elapsed - dropDelay;

    if (dropAge < 0) {
      // This leaf's fall has not begun: hold it hidden at its entry pose so the
      // renderer skips it, rather than leaning on a zero alpha to hide it.
      return {
        x: baseX + (leaf?.entryX ?? 0),
        y: baseY - (leaf?.dropDistance ?? 0.1),
        rotation: baseRotation + (leaf?.dropSpin ?? 0.3),
        scaleX: tilt * 0.62,
        scaleY: 0.9,
        alpha: 0,
        visible: false,
        lifted: false,
        settled: false,
        progress: 0,
      };
    }

    if (dropAge < dropMs) {
      // The pile assembles: each leaf falls in from above its own place,
      // rights itself and lands, with one soft wobble as it comes to rest. The
      // near bands land last, so the mound builds back to front.
      const drop = clamp(dropAge / dropMs, 0, 1);
      const eased = 1 - Math.pow(1 - drop, 3);
      const wobble = Math.sin(drop * Math.PI * 2.6) * 0.012 * (1 - drop);
      return {
        x: baseX + (leaf?.entryX ?? 0) * (1 - eased) + wobble,
        y: baseY - (leaf?.dropDistance ?? 0.1) * (1 - eased),
        rotation: baseRotation + (leaf?.dropSpin ?? 0.3) * (1 - eased),
        scaleX: tilt * (0.62 + 0.38 * eased),
        scaleY: 0.9 + 0.1 * eased,
        alpha: clamp(drop * 2.2, 0, 1),
        visible: true,
        lifted: false,
        settled: false,
        progress: 0,
      };
    }

    // Settled: the pile holds still apart from a barely visible breath, which
    // is what makes the later gust read as a lift rather than a fade.
    return {
      x: baseX + sway * (leaf?.swayAmp ?? 0.002),
      y: baseY,
      rotation: baseRotation + sway * 0.026,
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
  const driftSign = Number.isFinite(leaf?.driftSign) && leaf.driftSign < 0 ? -1 : 1;
  const flutter = Math.sin((age / 1000) * (leaf?.flutterSpeed ?? 6) + (leaf?.flutterPhase ?? 0));

  const x =
    baseX +
    (leaf?.driftX ?? 0.2) * driftSign * travel +
    cross * 0.012 * travel +
    sway * 0.003;
  const y =
    baseY -
    (leaf?.rise ?? 0.2) * lift * (1 + gust * 0.12) +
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
