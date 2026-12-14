import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_TIMELINE,
  ARRIVAL_TIMING,
  createArrivalLeaves,
  getArrivalDurationMs,
  sampleArrivalLeaf,
  sampleArrivalWind,
} from '../app/lib/lucky-meter/arrival-leaves';
import {
  ARRIVAL_TOTAL_MS,
  STORYBOARD_TIMING,
} from '../app/lib/lucky-meter/storyboard';

const still = () => 0.5;

/** A deterministic, well-spread source for composition metrics. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function overlapCount(leaves, width, height) {
  let count = 0;
  for (let index = 0; index < leaves.length; index += 1) {
    const left = leaves[index];
    const hit = leaves.some((right, other) => {
      if (other === index) return false;
      return (
        Math.abs(left.x - right.x) < (left.size + right.size) / (2 * width) &&
        Math.abs(left.y - right.y) < (left.size + right.size) / (2 * height)
      );
    });
    if (hit) count += 1;
  }
  return count;
}

/** A leaf with every authored field, so the sampler is exercised in full. */
const leaf = {
  x: 0.5,
  y: 0.8,
  rotation: 0.2,
  tilt: 0.8,
  liftDelay: 0,
  flightMs: 1900,
  driftX: 0.25,
  driftSign: 1,
  rise: 0.2,
  spin: 1.5,
  flutterSpeed: 6,
  flutterPhase: 0.3,
  swayAmp: 0.002,
  swayPhase: 0.5,
  breathSpeed: 0.75,
};

describe('arrival leaves composition', () => {
  it('piles substantial leaves in the foreground around the base of the meter', () => {
    const leaves = createArrivalLeaves(seeded(42), 34, { width: 1440, height: 900 });

    expect(leaves).toHaveLength(34);
    for (const item of leaves) {
      // The whole pile sits below the headline and the Start control.
      expect(item.y).toBeGreaterThanOrEqual(0.55);
      expect(item.y).toBeLessThanOrEqual(0.94);
      expect(item.x).toBeGreaterThanOrEqual(0.03);
      expect(item.x).toBeLessThanOrEqual(0.97);
      expect(item.size).toBeGreaterThanOrEqual(24);
      // The base sizes are 24–56 px, with a viewport-aware lift up to 1.35×
      // on a wide desktop so the same leaf count still overlaps.
      expect(item.size).toBeLessThanOrEqual(56 * 1.35 + 1e-9);
      expect(item.colour.albedo).toHaveLength(3);
      expect(item.id).toMatch(/^arrival-leaf-/);
    }

    // A pile needs depth and overlap, not one flat row of the same object.
    const depths = leaves.map((item) => item.depth);
    expect(Math.min(...depths)).toBeLessThan(0.6);
    expect(Math.max(...depths)).toBeGreaterThan(0.9);
    // Back to front, so the near leaves always paint over the far ones.
    expect(depths).toEqual([...depths].sort((left, right) => left - right));
    // The composition is one central mound: the crown is narrow, the base is
    // wider, almost everything is inside the central band, and the leaves
    // overlap instead of reading as isolated stickers.
    expect(leaves.filter((item) => item.x > 0.2 && item.x < 0.8)).toHaveLength(
      leaves.length,
    );
    expect(leaves.filter((item) => item.x > 0.3 && item.x < 0.7).length).toBeGreaterThanOrEqual(
      Math.ceil(leaves.length * 0.6),
    );
    const spread = (subset) => {
      const xs = subset.map((item) => item.x);
      return Math.max(...xs) - Math.min(...xs);
    };
    // Compare the crown layer with the front layer. A broader depth filter
    // would mix the middle layers into the crown and hide the actual taper.
    const back = leaves.filter((item) => item.depth < 0.62);
    const front = leaves.filter((item) => item.depth > 0.9);
    expect(back.length).toBeGreaterThan(0);
    expect(front.length).toBeGreaterThan(0);
    expect(spread(front)).toBeGreaterThan(spread(back));
    expect(overlapCount(leaves, 1440, 900) / leaves.length).toBeGreaterThanOrEqual(0.6);
  });

  it('places every leaf in its settled pose: nothing falls into place', () => {
    const leaves = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    for (const item of leaves) {
      // The old assembly fields are gone, so no leaf can start above the pile
      // and drop into it before the scene can be taken in.
      expect(item).not.toHaveProperty('dropDelay');
      expect(item).not.toHaveProperty('dropMs');
      expect(item).not.toHaveProperty('dropDistance');
      expect(item).not.toHaveProperty('entryX');
      expect(item).not.toHaveProperty('dropSpin');

      const first = sampleArrivalLeaf(item, 0, { gust: 0, cross: 0 });
      expect(first.visible).toBe(true);
      expect(first.settled).toBe(true);
      expect(first.lifted).toBe(false);
      expect(first.alpha).toBe(1);
      expect(first.y).toBe(item.y);
      // The resting breath is a small rotation and sway, never a fall.
      expect(Math.abs(first.x - item.x)).toBeLessThanOrEqual(item.swayAmp + 1e-9);
      expect(Math.abs(first.rotation - item.rotation)).toBeLessThanOrEqual(0.03);
    }
  });

  it('uses a smaller, lower pile on a phone without moving it into the copy', () => {
    const mobile = createArrivalLeaves(still, 34, { width: 390, height: 844 });
    const desktop = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    expect(mobile).toHaveLength(34);
    expect(Math.max(...mobile.map((item) => item.size))).toBeLessThan(
      Math.max(...desktop.map((item) => item.size)),
    );
    for (const item of mobile) {
      // The phone headline and Start span the width, so the leaves stay below.
      expect(item.y).toBeGreaterThanOrEqual(0.7);
      expect(item.y).toBeLessThanOrEqual(0.9);
      expect(item.x).toBeGreaterThanOrEqual(0.24);
      expect(item.x).toBeLessThanOrEqual(0.76);
    }
  });

  it('is deterministic for a fixed random source and varies otherwise', () => {
    const first = createArrivalLeaves(still, 34, { width: 1440, height: 900 });
    const second = createArrivalLeaves(still, 34, { width: 1440, height: 900 });
    expect(second).toEqual(first);

    let value = 0;
    const stepping = () => {
      value = (value + 0.137) % 1;
      return value;
    };
    const varied = createArrivalLeaves(stepping, 34, { width: 1440, height: 900 });
    expect(varied.map((item) => item.x)).not.toEqual(first.map((item) => item.x));
  });
});

describe('arrival leaves motion', () => {
  it('holds the settled pile still for the whole calm moment', () => {
    for (const elapsed of [0, 400, 1200, ARRIVAL_TIMING.restMs - 1]) {
      const state = sampleArrivalLeaf(leaf, elapsed, { gust: 0, cross: 0 });
      expect(state.settled).toBe(true);
      expect(state.lifted).toBe(false);
      expect(state.alpha).toBe(1);
      expect(state.progress).toBe(0);
      expect(Math.abs(state.y - leaf.y)).toBe(0);
    }

    // The hold is a real pause, not a rushed pre-roll.
    expect(ARRIVAL_TIMING.restMs).toBeGreaterThanOrEqual(2500);
  });

  it('starts the breeze softly and reaches leaves at different times', () => {
    const firstTouch = sampleArrivalLeaf(leaf, ARRIVAL_TIMING.restMs + 1, {
      gust: 0,
      cross: 0,
    });
    // One frame into the gust the first leaf has barely moved.
    expect(firstTouch.lifted).toBe(true);
    expect(Math.abs(firstTouch.x - leaf.x)).toBeLessThan(0.002);
    expect(firstTouch.alpha).toBe(1);

    const later = sampleArrivalLeaf(leaf, ARRIVAL_TIMING.restMs + 400, {
      gust: 0,
      cross: 0,
    });
    expect(Math.abs(later.x - leaf.x)).toBeGreaterThan(Math.abs(firstTouch.x - leaf.x));
    expect(later.y).toBeLessThan(leaf.y);
  });

  it('leaves the late-start leaves resting while the gust crosses the pile', () => {
    const late = { ...leaf, liftDelay: 600 };
    const waiting = sampleArrivalLeaf(late, ARRIVAL_TIMING.restMs + 400, {
      gust: 0,
      cross: 0,
    });
    expect(waiting.settled).toBe(true);
    expect(waiting.lifted).toBe(false);
    expect(waiting.alpha).toBe(1);

    const lifting = sampleArrivalLeaf(late, ARRIVAL_TIMING.restMs + 700, {
      gust: 0,
      cross: 0,
    });
    expect(lifting.lifted).toBe(true);
    expect(lifting.settled).toBe(false);
  });

  it('drifts, turns and flutters while it is carried away', () => {
    const start = ARRIVAL_TIMING.restMs + 300;
    const early = sampleArrivalLeaf(leaf, start, { gust: 0.4, cross: 0.2 });
    const later = sampleArrivalLeaf(leaf, start + 900, { gust: 0.4, cross: 0.2 });

    expect(early.progress).toBeGreaterThan(0);
    expect(later.x).toBeGreaterThan(early.x);
    expect(later.y).toBeLessThan(early.y);
    expect(later.rotation).not.toBe(early.rotation);
    expect(later.scaleX).not.toBe(early.scaleX);
    expect(early.alpha).toBe(1);
  });

  it('carries the whole pile in one primary direction', () => {
    const leaves = createArrivalLeaves(seeded(7), 34, { width: 1440, height: 900 });
    const start = ARRIVAL_TIMING.restMs + 1000;

    for (const item of leaves) {
      const moved = sampleArrivalLeaf(item, start, { gust: 0, cross: 0 });
      // One gust crosses left to right. No leaf is sent back against it.
      expect(moved.x).toBeGreaterThan(item.x);
    }
  });

  it('sends a visible lift front across the mound', () => {
    const leaves = createArrivalLeaves(seeded(11), 34, { width: 1440, height: 900 });
    const average = (subset) =>
      subset.reduce((sum, item) => sum + item.liftDelay, 0) / Math.max(1, subset.length);
    const left = leaves.filter((item) => item.x < 0.4);
    const right = leaves.filter((item) => item.x > 0.6);

    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    expect(average(left)).toBeLessThan(average(right));
    for (const item of leaves) {
      expect(item.liftDelay).toBeGreaterThanOrEqual(0);
      expect(item.liftDelay).toBeLessThanOrEqual(ARRIVAL_TIMING.liftSpreadMs);
    }
  });

  it('fades out gradually instead of disappearing', () => {
    const fadeStart = leaf.flightMs * ARRIVAL_TIMING.holdFraction;
    const at = (progress) =>
      sampleArrivalLeaf(leaf, ARRIVAL_TIMING.restMs + progress * leaf.flightMs, {
        gust: 0,
        cross: 0,
      });

    const beforeFade = at(ARRIVAL_TIMING.holdFraction - 0.02);
    expect(beforeFade.alpha).toBe(1);

    const earlyFade = at((fadeStart / leaf.flightMs + 1) / 2);
    const lateFade = at(0.9);
    expect(earlyFade.alpha).toBeGreaterThan(lateFade.alpha);
    expect(lateFade.alpha).toBeGreaterThan(0);
    expect(lateFade.visible).toBe(true);

    // The fade spans a deliberate window, not a single frame.
    expect(1 - ARRIVAL_TIMING.holdFraction).toBeGreaterThanOrEqual(0.4);

    const gone = at(1);
    expect(gone.alpha).toBe(0);
    expect(gone.visible).toBe(false);
  });

  it('reports the full duration from every leaf, capped by the storyboard', () => {
    const leaves = [
      { liftDelay: 0, flightMs: 1000 },
      { liftDelay: 240, flightMs: 2350 },
    ];
    // The longest leaf decides how long the crossing takes.
    expect(getArrivalDurationMs(leaves)).toBe(ARRIVAL_TIMING.restMs + 240 + 2350);
    expect(getArrivalDurationMs([{ liftDelay: 0, flightMs: 1000 }])).toBe(
      ARRIVAL_TIMING.restMs + 1000,
    );
    expect(getArrivalDurationMs([])).toBe(ARRIVAL_TIMING.restMs);

    // The gust's own window is still the ceiling: even a malformed leaf cannot
    // stretch the introduction past the storyboard or delay Start.
    expect(
      getArrivalDurationMs([{ liftDelay: 5000, flightMs: 5000 }]),
    ).toBe(ARRIVAL_TIMELINE.totalMs);
  });

  it('uses the shared, finite wind field', () => {
    const wind = sampleArrivalWind(1800);
    for (const value of Object.values(wind)) {
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-1);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});

describe('arrival timeline source', () => {
  it('derives every arrival value from the storyboard', () => {
    expect(ARRIVAL_TIMING.restMs).toBe(STORYBOARD_TIMING.leafHoldMs);
    expect(ARRIVAL_TIMING.liftSpreadMs).toBe(STORYBOARD_TIMING.leafLiftSpreadMs);
    expect(ARRIVAL_TIMING.flightMs).toBe(
      STORYBOARD_TIMING.leafBreezeMs - STORYBOARD_TIMING.leafLiftSpreadMs,
    );
    expect(ARRIVAL_TIMELINE.breezeMs).toBe(STORYBOARD_TIMING.leafBreezeMs);
    expect(ARRIVAL_TIMELINE.startDelayMs).toBe(STORYBOARD_TIMING.startDelayMs);
    expect(ARRIVAL_TOTAL_MS).toBe(ARRIVAL_TIMELINE.totalMs + ARRIVAL_TIMELINE.startDelayMs);
  });

  it('gives the breeze a longer, gentler passage than a rushed gust', () => {
    // The previous 2,100 ms gust crossed the whole pile almost immediately.
    expect(STORYBOARD_TIMING.leafBreezeMs).toBeGreaterThanOrEqual(2800);
    // The spread is what makes it a breeze crossing the pile.
    expect(STORYBOARD_TIMING.leafLiftSpreadMs).toBeGreaterThanOrEqual(800);
    expect(STORYBOARD_TIMING.leafLiftSpreadMs).toBeLessThan(
      STORYBOARD_TIMING.leafBreezeMs / 2,
    );
    // The quiet beat before Start is preserved.
    expect(STORYBOARD_TIMING.startDelayMs).toBeGreaterThan(0);
  });
});
