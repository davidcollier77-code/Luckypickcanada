import { describe, expect, it } from 'vitest';
import {
  CHAMBER_COUNT,
  METER_LAYOUT,
  NUMBER_PATH_CLEARANCE,
  chamberWorldPosition,
  measureNumberPathClearance,
  numberTransferPath,
  sampleNumberPath,
} from '../app/lib/lucky-meter/meter-layout.js';
import {
  NUMBER_PAUSE_END_MS,
  PERCENTAGE_CUE_TIMES,
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
  POUR_END_MS,
  REVEAL_COMPLETE_MS,
  WHEEL_END_MS,
  getChoreography,
  getPercentageCueSchedule,
  getRevealCueSchedule,
} from '../app/lib/lucky-meter/choreography.js';
import { getCueLayers } from '../app/lib/lucky-meter/event-audio.js';
import { GENERATION_BEATS } from '../app/lib/lucky-meter/reveal.js';
import { STORYBOARD_TIMING } from '../app/lib/lucky-meter/storyboard.js';

/** The wheel angle that lands `index` under the fixed 7:30 spout. */
function landedAngle(index) {
  return (((225 - index * 30) % 360) + 360) % 360;
}

describe('Lucky Number transfer', () => {
  it('starts in the selected cup, which always lands under the 7:30 spout', () => {
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const angle = landedAngle(index);
      const cup = chamberWorldPosition(index, angle);
      expect(cup.angle).toBeCloseTo(225, 5);

      const path = numberTransferPath({ index, wheelAngle: angle });
      expect(path[0][0]).toBeCloseTo(cup.x, 6);
      expect(path[0][1]).toBeCloseTo(cup.y, 6);
      // The start is in front of the wheel face, not inside the plate.
      expect(path[0][2]).toBeGreaterThan(0.2);
    }
  });

  it('clears the bowl and the spout mouth for every selected chamber', () => {
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const clearance = measureNumberPathClearance(
        numberTransferPath({ index, wheelAngle: landedAngle(index) }),
      );
      expect(clearance.bowl).toBeGreaterThan(NUMBER_PATH_CLEARANCE.bowl);
      expect(clearance.spout).toBeGreaterThan(NUMBER_PATH_CLEARANCE.spout);
    }
  });

  it('ends inside the plaque recess beneath its header', () => {
    for (let index = 0; index < CHAMBER_COUNT; index += 1) {
      const end = sampleNumberPath(
        numberTransferPath({ index, wheelAngle: landedAngle(index) }),
        1,
      );
      expect(end.x).toBeCloseTo(METER_LAYOUT.plaque.x, 2);
      expect(end.y).toBeCloseTo(METER_LAYOUT.plaque.y - 0.09, 2);
    }
  });

  it('is a continuous path that never jumps', () => {
    const path = numberTransferPath({ index: 0, wheelAngle: landedAngle(0) });
    let previous = sampleNumberPath(path, 0);
    for (let step = 1; step <= 64; step += 1) {
      const point = sampleNumberPath(path, step / 64);
      expect(
        Math.hypot(point.x - previous.x, point.y - previous.y),
      ).toBeLessThan(0.25);
      previous = point;
    }
  });
});

describe('Choreography', () => {
  it('never changes a storyboard anchor', () => {
    expect(PERCENTAGE_START_MS).toBe(1900);
    expect(WHEEL_END_MS).toBe(6300);
    expect(PERCENTAGE_END_MS).toBe(11300);
    expect(POUR_END_MS).toBe(13300);
    expect(NUMBER_PAUSE_END_MS).toBe(14800);
    expect(REVEAL_COMPLETE_MS).toBe(17700);
  });

  it('schedules every cue on its visual event and has a layer for each', () => {
    const schedule = getRevealCueSchedule();
    expect(schedule).toEqual([
      { cue: 'wheel-start', atMs: PERCENTAGE_START_MS },
      { cue: 'percentage-motion', atMs: PERCENTAGE_START_MS },
      { cue: 'percentage-peak', atMs: 4720 },
      { cue: 'percentage-trough', atMs: 6224 },
      { cue: 'wheel-stop', atMs: WHEEL_END_MS },
      { cue: 'percentage-rise', atMs: 7728 },
      { cue: 'percentage-settle', atMs: 9984 },
      { cue: 'percentage-land', atMs: PERCENTAGE_END_MS },
      { cue: 'colour-pour', atMs: PERCENTAGE_END_MS },
      { cue: 'bowl-full', atMs: POUR_END_MS },
      { cue: 'number-depart', atMs: NUMBER_PAUSE_END_MS },
      { cue: 'number-reveal', atMs: REVEAL_COMPLETE_MS },
    ]);
    for (const { cue } of schedule) {
      expect(getCueLayers(cue, () => 0.5).length).toBeGreaterThan(0);
    }
    // Shared frames keep a fixed order: wheel-start then percentage-motion at
    // generation start, and landing tick then pour at the lock frame.
    for (let index = 1; index < schedule.length; index += 1) {
      expect(schedule[index].atMs).toBeGreaterThanOrEqual(
        schedule[index - 1].atMs,
      );
    }
    const motionCue = schedule.find(({ cue }) => cue === 'percentage-motion');
    expect(motionCue?.atMs).toBe(PERCENTAGE_START_MS);
    const [motionLayer] = getCueLayers('percentage-motion', () => 0.5);
    expect(
      motionCue.atMs + motionLayer.fadeOutAtMs + motionLayer.fadeOutMs + 60,
    ).toBe(PERCENTAGE_END_MS);
  });

  it('derives the five percentage milestones from the sampled generation beats', () => {
    const fractionTimes = Object.fromEntries(
      Object.entries(GENERATION_BEATS).map(([key, fraction]) => [
        key,
        PERCENTAGE_START_MS +
          Math.round(fraction * STORYBOARD_TIMING.percentageMs),
      ]),
    );
    expect(PERCENTAGE_CUE_TIMES).toEqual({
      peak: fractionTimes.peak,
      trough: fractionTimes.trough,
      rise: fractionTimes.rise,
      settle: fractionTimes.erraticEnd,
      land: PERCENTAGE_END_MS,
    });
    expect(PERCENTAGE_CUE_TIMES).toEqual({
      peak: 4720,
      trough: 6224,
      rise: 7728,
      settle: 9984,
      land: 11300,
    });
    const percentage = getPercentageCueSchedule();
    expect(percentage.map(({ cue }) => cue)).toEqual([
      'percentage-peak',
      'percentage-trough',
      'percentage-rise',
      'percentage-settle',
      'percentage-land',
    ]);
    expect(percentage.map(({ atMs }) => atMs)).toEqual([
      PERCENTAGE_CUE_TIMES.peak,
      PERCENTAGE_CUE_TIMES.trough,
      PERCENTAGE_CUE_TIMES.rise,
      PERCENTAGE_CUE_TIMES.settle,
      PERCENTAGE_CUE_TIMES.land,
    ]);
    // The first tick waits for the display window to start, the wheel stops
    // after the trough tick, and three ticks continue independently after it.
    expect(percentage[0].atMs).toBeGreaterThanOrEqual(PERCENTAGE_START_MS);
    expect(percentage[percentage.length - 1].atMs).toBe(PERCENTAGE_END_MS);
    const afterWheelStop = percentage.filter(({ atMs }) => atMs > WHEEL_END_MS);
    expect(afterWheelStop.map(({ cue }) => cue)).toEqual([
      'percentage-rise',
      'percentage-settle',
      'percentage-land',
    ]);
    expect(percentage.every(({ atMs }) => atMs <= PERCENTAGE_END_MS)).toBe(
      true,
    );
  });

  it('holds focus through the pour and releases it after the arrival', () => {
    expect(getChoreography(0).focus).toBe(0);
    expect(getChoreography(POUR_END_MS).focus).toBeGreaterThan(0.9);
    expect(getChoreography(REVEAL_COMPLETE_MS).focus).toBeLessThan(0.5);
    expect(
      getChoreography((PERCENTAGE_END_MS + POUR_END_MS) / 2).pourGlow,
    ).toBeGreaterThan(0);
    expect(getChoreography(POUR_END_MS + 1).pourGlow).toBe(0);
    expect(getChoreography(REVEAL_COMPLETE_MS).settle).toBe(1);
  });

  it('lights the number trail only inside its transfer window', () => {
    expect(getChoreography(NUMBER_PAUSE_END_MS - 1).flight).toBeLessThan(0.001);
    expect(
      getChoreography((NUMBER_PAUSE_END_MS + REVEAL_COMPLETE_MS) / 2).flight,
    ).toBeGreaterThan(0.8);
    expect(getChoreography(REVEAL_COMPLETE_MS + 1).flight).toBeLessThan(0.001);
  });
});
