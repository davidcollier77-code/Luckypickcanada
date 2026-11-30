import { describe, expect, it, vi } from 'vitest';

import {
  ANIMATION_OWNER,
  createMotionSequence,
  resolveMilestonePhase,
} from '../app/lib/motion-sequence';

function createFakeTimeline() {
  const calls = [];
  return {
    calls,
    call(callback, position) {
      const entry = { callback, position, killed: false };
      calls.push(entry);
      return {
        kill() {
          entry.killed = true;
        },
      };
    },
  };
}

describe('createMotionSequence', () => {
  it('starts at the declared initial phase and reports membership', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'active', 'done'], initialPhase: 'active' });
    expect(sequence.phase).toBe('active');
    expect(sequence.index()).toBe(1);
    expect(sequence.has('done')).toBe(true);
    expect(sequence.has('missing')).toBe(false);
    expect(sequence.phases).toEqual(['idle', 'active', 'done']);
  });

  it('emits one milestone per real phase change', () => {
    const milestones = [];
    const sequence = createMotionSequence({
      phases: ['idle', 'active'],
      onMilestone: (milestone) => milestones.push(milestone),
    });

    expect(sequence.enter('active')).toBe(true);
    expect(sequence.enter('active')).toBe(false);
    expect(sequence.enter('unknown')).toBe(false);
    expect(milestones).toHaveLength(1);
    expect(milestones[0]).toMatchObject({ phase: 'active', previous: 'idle', index: 1 });
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'one', 'two'] });
    const listener = vi.fn();
    const unsubscribe = sequence.subscribe(listener);

    sequence.enter('one');
    unsubscribe();
    sequence.enter('two');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ phase: 'one', previous: 'idle' }),
    );
  });

  it('isolates a throwing subscriber from the others', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'active'] });
    const good = vi.fn();
    sequence.subscribe(() => {
      throw new Error('observer failure');
    });
    sequence.subscribe(good);

    expect(() => sequence.enter('active')).not.toThrow();
    expect(good).toHaveBeenCalledTimes(1);
  });

  it('disposes cleanly and ignores later milestones', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'active'] });
    const listener = vi.fn();
    sequence.subscribe(listener);
    sequence.dispose();

    expect(sequence.disposed).toBe(true);
    expect(sequence.enter('active')).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it('rejects an empty phase list, duplicate phases and an unknown initial phase', () => {
    expect(() => createMotionSequence({ phases: [] })).toThrow(TypeError);
    expect(() => createMotionSequence({ phases: ['a', 'a'] })).toThrow(TypeError);
    expect(() => createMotionSequence({ phases: ['a', ''] })).toThrow(TypeError);
    expect(() => createMotionSequence({ phases: ['a'], initialPhase: 'b' })).toThrow(RangeError);
  });
});

describe('animation ownership', () => {
  it('records which system owns a target property', () => {
    const sequence = createMotionSequence({
      phases: ['idle'],
      ownership: [
        { owner: ANIMATION_OWNER.MOTION, target: 'result-panel', properties: ['opacity', 'y'] },
        { owner: ANIMATION_OWNER.THREE, target: 'meter-scene', properties: ['wheelAngle'] },
      ],
    });

    expect(sequence.ownerOf('result-panel', 'opacity')).toBe('motion');
    expect(sequence.ownerOf('meter-scene', 'wheelAngle')).toBe('three');
    expect(sequence.ownerOf('meter-scene', 'opacity')).toBeNull();
  });

  it('refuses a second owner for the same animated property', () => {
    const sequence = createMotionSequence({ phases: ['idle'] });
    sequence.claim({ owner: ANIMATION_OWNER.MOTION, target: 'panel', properties: ['opacity'] });

    expect(() =>
      sequence.claim({ owner: ANIMATION_OWNER.GSAP, target: 'panel', properties: ['opacity'] }),
    ).toThrow(/ownership conflict/i);

    expect(() =>
      sequence.claim({ owner: ANIMATION_OWNER.MOTION, target: 'panel', properties: ['opacity'] }),
    ).not.toThrow();
  });

  it('rejects an unknown owner or an empty claim', () => {
    const sequence = createMotionSequence({ phases: ['idle'] });
    expect(() => sequence.claim({ owner: 'css', target: 'panel', properties: ['opacity'] })).toThrow(
      TypeError,
    );
    expect(() => sequence.claim({ owner: 'motion', target: 'panel', properties: [] })).toThrow(
      TypeError,
    );
  });
});

describe('timeline milestone binding', () => {
  it('binds each milestone position to the timeline that owns the clock', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'opening', 'settled'] });
    const timeline = createFakeTimeline();

    const unbind = sequence.bindTimeline(timeline, [
      { phase: 'opening', at: 0.5 },
      { phase: 'settled', at: 1.4 },
    ]);

    expect(timeline.calls.map((entry) => entry.position)).toEqual([0.5, 1.4]);
    timeline.calls.forEach((entry) => entry.callback());
    expect(sequence.phase).toBe('settled');

    unbind();
    expect(timeline.calls.every((entry) => entry.killed)).toBe(true);
  });

  it('accepts an object map and validates the timeline and phases', () => {
    const sequence = createMotionSequence({ phases: ['idle', 'active'] });
    const timeline = createFakeTimeline();

    sequence.bindTimeline(timeline, { active: 1 });
    expect(timeline.calls).toHaveLength(1);

    expect(() => sequence.bindTimeline({}, { active: 1 })).toThrow(TypeError);
    expect(() => sequence.bindTimeline(timeline, { missing: 1 })).toThrow(RangeError);
    expect(() => sequence.bindTimeline(timeline, { active: -1 })).toThrow(TypeError);
  });

  it('resolves the current milestone for a position', () => {
    const milestones = [
      { phase: 'one', at: 0 },
      { phase: 'two', at: 1.2 },
      { phase: 'three', at: 2.4 },
    ];

    expect(resolveMilestonePhase(milestones, -1, 'idle')).toBe('idle');
    expect(resolveMilestonePhase(milestones, 0, 'idle')).toBe('one');
    expect(resolveMilestonePhase(milestones, 1.1, 'idle')).toBe('one');
    expect(resolveMilestonePhase(milestones, 9, 'idle')).toBe('three');
    expect(() => resolveMilestonePhase(milestones, Number.NaN)).toThrow(TypeError);
  });
});
