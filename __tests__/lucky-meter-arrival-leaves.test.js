import { describe, expect, it } from 'vitest';
import {
  ARRIVAL_TIMELINE,
  ARRIVAL_TIMING,
  createArrivalLeaves,
  getArrivalDurationMs,
  sampleArrivalLeaf,
  sampleArrivalWind,
} from '../app/lib/lucky-meter/arrival-leaves';

const still = () => 0.5;

describe('arrival leaves composition', () => {
  it('piles substantial leaves in the foreground around the base of the meter', () => {
    const leaves = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    expect(leaves).toHaveLength(34);
    for (const leaf of leaves) {
      // The whole pile sits below the headline and the Start control.
      expect(leaf.y).toBeGreaterThanOrEqual(0.55);
      expect(leaf.y).toBeLessThanOrEqual(0.94);
      expect(leaf.x).toBeGreaterThanOrEqual(0.03);
      expect(leaf.x).toBeLessThanOrEqual(0.97);
      expect(leaf.size).toBeGreaterThanOrEqual(24);
      expect(leaf.size).toBeLessThanOrEqual(56);
      expect(leaf.colour.albedo).toHaveLength(3);
      expect(leaf.id).toMatch(/^arrival-leaf-/);
    }

    // A pile needs depth and overlap, not one flat row of the same object.
    const depths = leaves.map((leaf) => leaf.depth);
    expect(Math.min(...depths)).toBeLessThan(0.6);
    expect(Math.max(...depths)).toBeGreaterThan(0.9);
    // Back to front, so the near leaves always paint over the far ones.
    expect(depths).toEqual([...depths].sort((left, right) => left - right));
    // Most of the composition is the central mound around the meter.
    expect(leaves.filter((leaf) => leaf.x > 0.2 && leaf.x < 0.8).length).toBeGreaterThan(
      leaves.length / 2,
    );
  });

  it('uses a smaller, lower pile on a phone without moving it into the copy', () => {
    const mobile = createArrivalLeaves(still, 34, { width: 390, height: 844 });
    const desktop = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    expect(mobile).toHaveLength(34);
    expect(Math.max(...mobile.map((leaf) => leaf.size))).toBeLessThan(
      Math.max(...desktop.map((leaf) => leaf.size)),
    );
    for (const leaf of mobile) {
      // The phone headline and Start span the width, so the leaves stay below.
      expect(leaf.y).toBeGreaterThanOrEqual(0.72);
      expect(leaf.y).toBeLessThanOrEqual(0.975);
      expect(leaf.x).toBeGreaterThanOrEqual(0.03);
      expect(leaf.x).toBeLessThanOrEqual(0.97);
    }
  });

  it('lays the pile in visible overlapping layers with a staggered landing', () => {
    const leaves = createArrivalLeaves(still, 34, { width: 1440, height: 900 });

    // The mound is layered, not scattered: many pairs are close enough to
    // overlap, and each leaf carries its own fall into the pile.
    let overlaps = 0;
    for (let a = 0; a < leaves.length; a += 1) {
      for (let b = a + 1; b < leaves.length; b += 1) {
        const first = leaves[a];
        const second = leaves[b];
        if (
          Math.abs(first.x - second.x) * 1440 < (first.size + second.size) * 0.5 &&
          Math.abs(first.y - second.y) * 900 < (first.size + second.size) * 0.5
        ) {
          overlaps += 1;
        }
      }
    }
    expect(overlaps).toBeGreaterThan(leaves.length);

    for (const leaf of leaves) {
      expect(leaf.dropDelay).toBeGreaterThanOrEqual(0);
      expect(leaf.dropDelay).toBeLessThan(ARRIVAL_TIMING.assembleMs);
      expect(leaf.dropMs).toBeGreaterThan(0);
      expect(leaf.dropDelay + leaf.dropMs).toBeLessThan(ARRIVAL_TIMING.restMs);
      expect(leaf.dropDistance).toBeGreaterThan(0);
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
    expect(varied.map((leaf) => leaf.x)).not.toEqual(first.map((leaf) => leaf.x));
  });
});

describe('arrival leaves motion', () => {
  const leaf = {
    x: 0.1,
    y: 0.4,
    rotation: 0.2,
    tilt: 0.8,
    liftDelay: 100,
    flightMs: 2000,
    driftX: 0.25,
    rise: 0.2,
    spin: 1.5,
    flutterSpeed: 6,
    flutterPhase: 0.3,
    swayAmp: 0.002,
    swayPhase: 0.5,
  };

  it('assembles the pile before it rests: leaves fall in and settle', () => {
    // The arrival is a sequence, not a still image: the leaf enters above its
    // place invisible, falls in and lands before the hold begins.
    const entering = sampleArrivalLeaf(leaf, 0, { gust: 0, cross: 0 });
    expect(entering.visible).toBe(true);
    expect(entering.lifted).toBe(false);
    expect(entering.settled).toBe(false);
    expect(entering.alpha).toBeLessThan(0.2);
    expect(entering.y).toBeLessThan(leaf.y);

    const landing = sampleArrivalLeaf(leaf, 500, { gust: 0, cross: 0 });
    expect(landing.lifted).toBe(false);
    expect(landing.alpha).toBeGreaterThan(0.9);
    expect(landing.y).toBeLessThanOrEqual(leaf.y);

    const settled = sampleArrivalLeaf(
      leaf,
      ARRIVAL_TIMING.assembleMs + 200,
      { gust: 0, cross: 0 },
    );
    expect(settled.settled).toBe(true);
    expect(settled.alpha).toBe(1);
    expect(settled.y).toBeCloseTo(leaf.y, 6);
    expect(settled.lifted).toBe(false);
    expect(settled.progress).toBe(0);
  });

  it('keeps a leaf hidden until its own fall begins', () => {
    const waiting = sampleArrivalLeaf({ ...leaf, dropDelay: 500, dropMs: 300 }, 0, {
      gust: 0,
      cross: 0,
    });
    expect(waiting.visible).toBe(false);
    expect(waiting.alpha).toBe(0);
    expect(waiting.settled).toBe(false);
    expect(waiting.progress).toBe(0);
  });

  it('keeps the assembled pile inside the existing hold window', () => {
    // The whole assembly has to finish before the gust, so the total arrival
    // duration and the storyboard gate are unchanged.
    expect(ARRIVAL_TIMING.assembleMs).toBeLessThan(ARRIVAL_TIMING.restMs);

    for (const elapsed of [ARRIVAL_TIMING.restMs - 1, ARRIVAL_TIMING.restMs]) {
      const state = sampleArrivalLeaf(leaf, elapsed, { gust: 0, cross: 0 });
      expect(state.visible).toBe(true);
      expect(state.lifted).toBe(false);
      expect(state.settled).toBe(true);
      expect(state.alpha).toBe(1);
      expect(state.progress).toBe(0);
    }
  });

  it('lifts after the breeze reaches the leaf and travels across the sky', () => {
    const start = ARRIVAL_TIMING.restMs + leaf.liftDelay + 200;
    const state = sampleArrivalLeaf(leaf, start, { gust: 0.4, cross: 0.2 });
    const later = sampleArrivalLeaf(leaf, start + 900, { gust: 0.4, cross: 0.2 });

    expect(state.lifted).toBe(true);
    expect(state.visible).toBe(true);
    expect(state.progress).toBeGreaterThan(0);
    expect(later.x).toBeGreaterThan(state.x);
    expect(later.y).toBeLessThan(state.y);
    expect(later.alpha).toBe(1);
  });

  it('carries the left half of the pile the other way so the gust opens out', () => {
    const start = ARRIVAL_TIMING.restMs + leaf.liftDelay + 300;
    const right = sampleArrivalLeaf({ ...leaf, driftSign: 1 }, start, { gust: 0, cross: 0 });
    const left = sampleArrivalLeaf({ ...leaf, driftSign: -1 }, start, { gust: 0, cross: 0 });

    expect(right.x).toBeGreaterThan(left.x);
    expect(left.x).toBeLessThan(leaf.x);
  });

  it('fades and disappears exactly at the end of its crossing', () => {
    const end = ARRIVAL_TIMING.restMs + leaf.liftDelay + leaf.flightMs;
    const fading = sampleArrivalLeaf(leaf, end - 200, { gust: 0, cross: 0 });
    const gone = sampleArrivalLeaf(leaf, end, { gust: 0, cross: 0 });

    expect(fading.alpha).toBeGreaterThan(0);
    expect(fading.alpha).toBeLessThan(1);
    expect(gone.alpha).toBe(0);
    expect(gone.visible).toBe(false);
  });

  it('reports the full duration from every leaf, capped by the storyboard', () => {
    const leaves = [
      { liftDelay: 0, flightMs: 1000 },
      { liftDelay: 240, flightMs: 2350 },
    ];
    // The gust's own window is the ceiling: even a malformed leaf cannot stretch
    // the introduction past the storyboard and delay Start.
    expect(getArrivalDurationMs(leaves)).toBe(ARRIVAL_TIMELINE.totalMs);
    expect(getArrivalDurationMs([{ liftDelay: 0, flightMs: 1000 }])).toBe(
      ARRIVAL_TIMING.restMs + 1000,
    );
    expect(getArrivalDurationMs([])).toBe(ARRIVAL_TIMING.restMs);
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
