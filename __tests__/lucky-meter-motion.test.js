import { describe, expect, it } from 'vitest';

import {
  METER_MOTION_PHASES,
  METER_MOTION_PRESETS,
  METER_SEQUENCE_OWNERSHIP,
  buildMeterMilestones,
  deriveMeterMotionPhase,
  meterEntrance,
} from '../app/lib/lucky-meter/motion-presentation';
import { createMotionSequence } from '../app/lib/motion-sequence';
import {
  NUMBER_PAUSE_END_MS,
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
  REVEAL_COMPLETE_MS,
} from '../app/lib/lucky-meter/storyboard';

describe('Lucky Meter Motion phase mapping', () => {
  it('follows the storyboard stages without adding a clock', () => {
    expect(deriveMeterMotionPhase()).toBe('arrival');
    expect(deriveMeterMotionPhase({ leavesCleared: true })).toBe('ready');
    expect(deriveMeterMotionPhase({ stage: 'anticipating' })).toBe('anticipating');
    expect(deriveMeterMotionPhase({ stage: 'generating' })).toBe('generating');
    expect(deriveMeterMotionPhase({ stage: 'landed', vesselPhase: 'filling' })).toBe('landed');
    expect(deriveMeterMotionPhase({ stage: 'pouring' })).toBe('pouring');
    expect(deriveMeterMotionPhase({ stage: 'pouring', vesselPhase: 'transferring' })).toBe(
      'transferring',
    );
    expect(deriveMeterMotionPhase({ stage: 'revealed' })).toBe('revealed');
    expect(deriveMeterMotionPhase({ stage: 'revealed', stageActive: true })).toBe('celebration');
    expect(deriveMeterMotionPhase({ stage: 'revealed', sparkWriting: true })).toBe('spark');
    expect(deriveMeterMotionPhase({ stage: 'revealed', sparkComplete: true })).toBe('complete');
    expect(deriveMeterMotionPhase({ stage: 'revealed', dockReady: true })).toBe('complete');
  });

  it('declares every phase in storyboard order', () => {
    expect(METER_MOTION_PHASES).toEqual([
      'arrival',
      'ready',
      'anticipating',
      'generating',
      'landed',
      'pouring',
      'transferring',
      'revealed',
      'celebration',
      'spark',
      'complete',
    ]);
  });
});

describe('Lucky Meter milestone bridge', () => {
  it('reads the fixed positions from the one storyboard', () => {
    const milestones = buildMeterMilestones();
    expect(milestones).toEqual([
      { phase: 'anticipating', atMs: 0 },
      { phase: 'generating', atMs: PERCENTAGE_START_MS },
      { phase: 'landed', atMs: PERCENTAGE_END_MS },
      { phase: 'pouring', atMs: PERCENTAGE_END_MS + 450 },
      { phase: 'transferring', atMs: NUMBER_PAUSE_END_MS },
      { phase: 'revealed', atMs: REVEAL_COMPLETE_MS },
    ]);
  });

  it('keeps milestones strictly increasing so one authority orders them', () => {
    const milestones = buildMeterMilestones();
    for (let index = 1; index < milestones.length; index += 1) {
      expect(milestones[index].atMs).toBeGreaterThan(milestones[index - 1].atMs);
    }
  });

  it('binds the meter milestones to a cinematic timeline that keeps the clock', () => {
    const sequence = createMotionSequence({
      phases: METER_MOTION_PHASES,
      initialPhase: 'anticipating',
      ownership: METER_SEQUENCE_OWNERSHIP,
    });
    const calls = [];
    const timeline = {
      call(callback, position) {
        calls.push({ callback, position });
        return { kill() {} };
      },
    };

    sequence.bindTimeline(
      timeline,
      buildMeterMilestones().map((milestone) => ({
        phase: milestone.phase,
        at: milestone.atMs / 1000,
      })),
    );

    expect(calls.map((entry) => entry.position)).toEqual([
      0,
      PERCENTAGE_START_MS / 1000,
      PERCENTAGE_END_MS / 1000,
      (PERCENTAGE_END_MS + 450) / 1000,
      NUMBER_PAUSE_END_MS / 1000,
      REVEAL_COMPLETE_MS / 1000,
    ]);

    calls.forEach((entry) => entry.callback());
    expect(sequence.phase).toBe('revealed');
  });

  it('declares one owner per animated property', () => {
    const sequence = createMotionSequence({
      phases: METER_MOTION_PHASES,
      ownership: METER_SEQUENCE_OWNERSHIP,
    });

    expect(sequence.ownerOf('meter-result', 'opacity')).toBe('motion');
    expect(sequence.ownerOf('meter-tier-plate', 'scaleX')).toBe('motion');
    expect(sequence.ownerOf('meter-dock', 'y')).toBe('motion');
    expect(sequence.ownerOf('meter-scene', 'wheelAngle')).toBe('three');
    expect(sequence.ownerOf('meter-scene', 'percentage')).toBe('three');
    expect(sequence.ownerOf('meter-celebration', 'frames')).toBe('canvas');
    expect(sequence.ownerOf('meter-cues', 'cues')).toBe('audio');
    expect(sequence.ownerOf('meter-scene', 'opacity')).toBeNull();
  });
});

describe('Lucky Meter Motion presets', () => {
  it('returns a resolved entrance for every named preset', () => {
    for (const name of Object.keys(METER_MOTION_PRESETS)) {
      expect(meterEntrance(name, false).transition.duration).toBeGreaterThan(0);
      expect(meterEntrance(name, true).transition.duration).toBe(0);
      expect(meterEntrance(name, true).initial).toBe(false);
    }
  });

  it('settles the result without competing with the scene', () => {
    expect(meterEntrance('result', false)).toEqual({
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0, scaleX: 1 },
      transition: { duration: 0.3, delay: 0, ease: 'easeOut' },
    });
  });

  it('rejects an unknown preset', () => {
    expect(() => meterEntrance('scene', false)).toThrow(RangeError);
  });
});
