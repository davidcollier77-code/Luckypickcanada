import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_LEAF_BOTTOM_EXTENT,
  ARRIVAL_TIMELINE,
  ARRIVAL_TIMING,
  createArrivalLeaves,
  fitArrivalLeaf,
  fitArrivalLeafState,
  getArrivalDurationMs,
  sampleArrivalLeaf,
  sampleArrivalWind,
} from '../app/lib/lucky-meter/arrival-leaves';
import {
  ARRIVAL_TOTAL_MS,
  STORYBOARD_TIMING,
} from '../app/lib/lucky-meter/storyboard';

const still = () => 0.5;

/** The foreground ground strip every leaf must start inside. */
const GROUND = Object.freeze({ min: 0.835, max: 0.955 });

/** A leaf with every authored field, so the sampler is exercised in full. */
const leaf = {
  x: 0.5,
  y: 0.9,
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
  swayPhase: 0.5,
};

describe('arrival leaves composition', () => {
  it('piles substantial leaves on the foreground ground around the base of the meter', () => {
    const leaves = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    expect(leaves).toHaveLength(34);
    for (const item of leaves) {
      // Every leaf starts in the foreground ground strip below the instrument
      // base, never suspended beside the bowl, wheel, plaque or colour display.
      expect(item.y).toBeGreaterThanOrEqual(GROUND.min);
      expect(item.y).toBeLessThanOrEqual(GROUND.max);
      expect(item.x).toBeGreaterThanOrEqual(0.03);
      expect(item.x).toBeLessThanOrEqual(0.97);
      expect(item.size).toBeGreaterThanOrEqual(24);
      expect(item.size).toBeLessThanOrEqual(56);
      expect(item.colour.albedo).toHaveLength(3);
      expect(item.id).toMatch(/^arrival-leaf-/);
      expect(item).not.toHaveProperty('swayAmp');
      expect(item).not.toHaveProperty('breathSpeed');
    }

    // A pile needs depth and overlap, not one flat row of the same object.
    const depths = leaves.map((item) => item.depth);
    expect(Math.min(...depths)).toBeLessThan(0.6);
    expect(Math.max(...depths)).toBeGreaterThan(0.9);
    // Back to front, so the near leaves always paint over the far ones.
    expect(depths).toEqual([...depths].sort((left, right) => left - right));
    // Most of the composition is the central mound around the meter.
    expect(leaves.filter((item) => item.x > 0.2 && item.x < 0.8).length).toBeGreaterThan(
      leaves.length / 2,
    );
    // Outer loose leaves sit beside the mound on both sides, grounded in the
    // same foreground strip rather than elevated beside the instrument.
    const outer = leaves.filter((item) => item.x < 0.14 || item.x > 0.86);
    expect(outer.length).toBeGreaterThanOrEqual(2);
    expect(outer.length).toBeLessThanOrEqual(4);
    expect(outer.some((item) => item.x < 0.12)).toBe(true);
    expect(outer.some((item) => item.x > 0.88)).toBe(true);
    expect(outer.every((item) => item.y >= GROUND.min)).toBe(true);
  });

  it('keeps all 34 leaves grounded across viewports and random extremes', () => {
    const sequences = [
      () => 0,
      () => 0.999999,
      still,
      (() => {
        let value = 0;
        return () => {
          value = (value + 0.137) % 1;
          return value;
        };
      })(),
    ];
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
      { width: 412, height: 915 },
      { width: 360, height: 780 },
    ]) {
      for (const random of sequences) {
        const leaves = createArrivalLeaves(random, 34, viewport);
        expect(leaves).toHaveLength(34);
        for (const item of leaves) {
          expect(item.y, `${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(
            GROUND.min,
          );
          expect(item.y, `${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(
            GROUND.max,
          );
          expect(item.x).toBeGreaterThanOrEqual(0.03);
          expect(item.x).toBeLessThanOrEqual(0.97);
          const first = sampleArrivalLeaf(item, 0, { gust: 0, cross: 0 });
          expect(first.visible).toBe(true);
          expect(first.settled).toBe(true);
          expect(first.lifted).toBe(false);
          expect(first.x).toBe(item.x);
          expect(first.y).toBe(item.y);
        }
      }
    }
  });

  it('places every leaf in its exact resting pose: nothing falls or breathes', () => {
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
      expect(first.x).toBe(item.x);
      expect(first.y).toBe(item.y);
      expect(first.rotation).toBe(item.rotation);
      expect(first.scaleX).toBe(item.tilt);
      expect(first.scaleY).toBe(1);
    }
  });

  it('uses smaller leaves in the same ground strip on a phone', () => {
    const mobile = createArrivalLeaves(still, 34, { width: 390, height: 844 });
    const desktop = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    expect(mobile).toHaveLength(34);
    expect(Math.max(...mobile.map((item) => item.size))).toBeLessThan(
      Math.max(...desktop.map((item) => item.size)),
    );
    for (const item of mobile) {
      // A phone keeps the same foreground ground strip below the instrument.
      expect(item.y).toBeGreaterThanOrEqual(GROUND.min);
      expect(item.y).toBeLessThanOrEqual(GROUND.max);
      expect(item.x).toBeGreaterThanOrEqual(0.03);
      expect(item.x).toBeLessThanOrEqual(0.97);
    }
  });

  it('fits resting leaves and their contact shadows inside a short landscape canvas', () => {
    const viewport = { width: 844, height: 390 };
    for (const random of [() => 0, () => 0.999999, still]) {
      const leaves = createArrivalLeaves(random, 34, viewport);
      expect(leaves).toHaveLength(34);
      for (const item of leaves) {
        expect(item.y).toBeGreaterThanOrEqual(GROUND.min);
        expect(item.y).toBeLessThanOrEqual(GROUND.max);
        expect(
          item.y * viewport.height + item.size * ARRIVAL_LEAF_BOTTOM_EXTENT,
          `${item.id} at ${item.y}`,
        ).toBeLessThanOrEqual(viewport.height + 1e-6);
        const state = sampleArrivalLeaf(item, 0, { gust: 0, cross: 0 });
        expect(state.y).toBe(item.y);
      }
    }
  });

  it('keeps large leaves inside the foreground strip on shallow canvases', () => {
    const viewport = { width: 1000, height: 120 };
    for (const random of [() => 0, () => 0.999999, still]) {
      const leaves = createArrivalLeaves(random, 34, viewport);
      expect(leaves).toHaveLength(34);
      for (const item of leaves) {
        expect(item.size).toBeGreaterThan(0);
        expect(item.y).toBeGreaterThanOrEqual(GROUND.min);
        expect(item.y).toBeLessThanOrEqual(GROUND.max);
        expect(
          item.y * viewport.height + item.size * ARRIVAL_LEAF_BOTTOM_EXTENT,
          `${item.id} at ${item.y}`,
        ).toBeLessThanOrEqual(viewport.height + 1e-6);
      }
    }
  });

  it('refits the same resting leaf when the canvas height shrinks', () => {
    const leaves = createArrivalLeaves(() => 0.999999, 34, {
      width: 1440,
      height: 900,
    });
    const front = leaves[leaves.length - 1];
    const rest = sampleArrivalLeaf(front, 0, { gust: 0, cross: 0 });
    expect(front.y * 900 + front.size * ARRIVAL_LEAF_BOTTOM_EXTENT).toBeLessThanOrEqual(
      900,
    );

    // In a tall canvas the pose is already fitted and stays the same object.
    expect(fitArrivalLeafState(front, rest, 900)).toBe(rest);

    const fitted = fitArrivalLeafState(front, rest, 390);
    expect(fitted).not.toBe(rest);
    expect(fitted.y).toBeLessThan(rest.y);
    expect(fitted.y * 390 + front.size * ARRIVAL_LEAF_BOTTOM_EXTENT).toBeLessThanOrEqual(
      390 + 1e-6,
    );
  });

  it('fits the resting origin before sampling the lift', () => {
    const bottomLeaf = { ...leaf, size: 56, y: 0.95 };
    expect(fitArrivalLeaf(bottomLeaf, 900)).toBe(bottomLeaf);

    const fitted = fitArrivalLeaf(bottomLeaf, 390);
    expect(fitted).not.toBe(bottomLeaf);
    expect(fitted.y).toBeCloseTo(
      1 - (56 * ARRIVAL_LEAF_BOTTOM_EXTENT) / 390,
      10,
    );
    const rest = sampleArrivalLeaf(fitted, 0, { gust: 0, cross: 0 });
    expect(rest.y).toBe(fitted.y);
    const lifting = sampleArrivalLeaf(fitted, ARRIVAL_TIMING.restMs + 50, {
      gust: 0,
      cross: 0,
    });
    expect(lifting.lifted).toBe(true);
    expect(lifting.y).toBeLessThan(fitted.y);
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
  it('holds the settled pile exactly still for the whole calm moment', () => {
    for (const elapsed of [0, 16, 400, 1200, ARRIVAL_TIMING.restMs - 1]) {
      const state = sampleArrivalLeaf(leaf, elapsed, { gust: 0, cross: 0 });
      expect(state.settled).toBe(true);
      expect(state.lifted).toBe(false);
      expect(state.alpha).toBe(1);
      expect(state.progress).toBe(0);
      expect(state.x).toBe(leaf.x);
      expect(state.y).toBe(leaf.y);
      expect(state.rotation).toBe(leaf.rotation);
      expect(state.scaleX).toBe(leaf.tilt);
      expect(state.scaleY).toBe(1);
    }

    // The hold is a real pause, not a rushed pre-roll.
    expect(ARRIVAL_TIMING.restMs).toBeGreaterThanOrEqual(2500);
  });

  it('keeps every composed leaf still through the hold and clears every leaf by the deadline', () => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
      { width: 412, height: 915 },
      { width: 360, height: 780 },
    ]) {
      const leaves = createArrivalLeaves(
        (() => {
          let value = 0.13;
          return () => {
            value = (value * 7.3 + 0.19) % 1;
            return value;
          };
        })(),
        34,
        viewport,
      );
      const duration = getArrivalDurationMs(leaves);
      expect(duration).toBeLessThanOrEqual(ARRIVAL_TIMELINE.totalMs);
      for (const item of leaves) {
        const start = sampleArrivalLeaf(item, 0, { gust: 0, cross: 0 });
        const held = sampleArrivalLeaf(item, ARRIVAL_TIMING.restMs - 1, {
          gust: 0,
          cross: 0,
        });
        expect(held.settled).toBe(true);
        expect(held.lifted).toBe(false);
        expect(held.x).toBe(start.x);
        expect(held.y).toBe(start.y);
        expect(held.rotation).toBe(start.rotation);
        expect(held.scaleX).toBe(start.scaleX);
        expect(held.scaleY).toBe(start.scaleY);
        expect(held.alpha).toBe(start.alpha);
        const cleared = sampleArrivalLeaf(item, duration, { gust: 0, cross: 0 });
        expect(cleared.visible).toBe(false);
        expect(cleared.alpha).toBe(0);
      }
    }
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

  it('carries the left half of the pile the other way so the gust opens out', () => {
    const start = ARRIVAL_TIMING.restMs + 1000;
    const right = sampleArrivalLeaf({ ...leaf, driftSign: 1 }, start, { gust: 0, cross: 0 });
    const left = sampleArrivalLeaf({ ...leaf, driftSign: -1 }, start, { gust: 0, cross: 0 });

    expect(right.x).toBeGreaterThan(left.x);
    expect(left.x).toBeLessThan(leaf.x);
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
