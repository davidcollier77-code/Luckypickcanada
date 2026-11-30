import { describe, expect, it } from 'vitest';

import {
  MOTION_DEFAULT_DURATION,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_STAGGER,
  MOTION_TRANSITION,
  entranceMotion,
  exitMotion,
  resolveMotionTransition,
  staggerVariants,
} from '../app/lib/motion';

describe('Motion entrance foundation', () => {
  it('keeps the authored duration, delay and easing when motion is allowed', () => {
    expect(entranceMotion(false, { opacity: 0, y: 12 }, { duration: 0.55, delay: 0.12 })).toEqual({
      initial: { opacity: 0, y: 12 },
      transition: { duration: 0.55, delay: 0.12, ease: 'easeOut' },
    });
  });

  it('paints the final state immediately under reduced motion', () => {
    expect(entranceMotion(true, { opacity: 0, y: 12 }, { duration: 0.55, delay: 0.12 })).toEqual({
      initial: false,
      transition: { duration: 0, delay: 0, ease: 'easeOut' },
    });
  });

  it('defaults the delay to zero and keeps an explicit easing', () => {
    expect(entranceMotion(false, { opacity: 0 }, { duration: 1.2, ease: 'easeInOut' })).toEqual({
      initial: { opacity: 0 },
      transition: { duration: 1.2, delay: 0, ease: 'easeInOut' },
    });
  });

  it('copies the starting values so a caller cannot mutate the props afterwards', () => {
    const from = { opacity: 0 };
    const props = entranceMotion(false, from);
    from.opacity = 1;
    expect(props.initial).toEqual({ opacity: 0 });
  });
});

describe('Shared Motion defaults and validation', () => {
  it('never produces an undefined duration', () => {
    const resolved = resolveMotionTransition({});
    expect(resolved.duration).toBe(MOTION_DEFAULT_DURATION);
    expect(Number.isFinite(resolved.duration)).toBe(true);
    expect(entranceMotion(false, { opacity: 0 }).transition.duration).toBe(MOTION_DEFAULT_DURATION);
  });

  it('treats an omitted options argument as the documented default', () => {
    expect(entranceMotion(false, { opacity: 0 })).toEqual({
      initial: { opacity: 0 },
      transition: { duration: MOTION_DEFAULT_DURATION, delay: 0, ease: MOTION_EASE.out },
    });
  });

  it('rejects a supplied duration that is not a finite, non-negative number', () => {
    expect(() => resolveMotionTransition({ duration: Number.NaN })).toThrow(TypeError);
    expect(() => resolveMotionTransition({ duration: '0.5' })).toThrow(TypeError);
    expect(() => resolveMotionTransition({ duration: -1 })).toThrow(RangeError);
    expect(() => entranceMotion(false, { opacity: 0 }, { duration: undefined })).not.toThrow();
  });

  it('rejects an invalid delay or easing instead of passing it through', () => {
    expect(() => resolveMotionTransition({ delay: -0.2 })).toThrow(RangeError);
    expect(() => resolveMotionTransition({ delay: Infinity })).toThrow(TypeError);
    expect(() => resolveMotionTransition({ ease: 42 })).toThrow(TypeError);
  });

  it('requires a plain starting-values object for an entrance', () => {
    expect(() => entranceMotion(false, null)).toThrow(TypeError);
    expect(() => entranceMotion(false, 'opacity')).toThrow(TypeError);
    expect(() => entranceMotion(false, [0])).toThrow(TypeError);
  });

  it('collapses a spring to an immediate final state under reduced motion', () => {
    expect(
      resolveMotionTransition(
        { type: 'spring', stiffness: 240, damping: 28 },
        { reducedMotion: true },
      ),
    ).toEqual({ duration: 0, delay: 0, ease: MOTION_EASE.out });
  });

  it('keeps a spring timing model when motion is allowed', () => {
    expect(resolveMotionTransition({ type: 'spring', stiffness: 240, damping: 28 })).toEqual({
      type: 'spring',
      delay: 0,
      stiffness: 240,
      damping: 28,
    });
  });
});

describe('Shared Motion vocabulary', () => {
  it('exposes immutable, consistently named tokens', () => {
    expect(Object.isFrozen(MOTION_DURATION)).toBe(true);
    expect(Object.isFrozen(MOTION_EASE)).toBe(true);
    expect(Object.isFrozen(MOTION_STAGGER)).toBe(true);
    expect(Object.isFrozen(MOTION_TRANSITION.base)).toBe(true);
    expect(MOTION_DURATION.instant).toBe(0);
    expect(MOTION_DURATION.fast).toBeLessThan(MOTION_DURATION.base);
    expect(MOTION_DURATION.base).toBeLessThan(MOTION_DURATION.deliberate);
    expect(MOTION_STAGGER.tight).toBeLessThan(MOTION_STAGGER.loose);
  });

  it('resolves a named transition without undefined values', () => {
    expect(resolveMotionTransition(MOTION_TRANSITION.gentle)).toEqual({
      duration: MOTION_DURATION.slow,
      delay: 0,
      ease: MOTION_EASE.inOut,
    });
  });
});

describe('Shared Motion exits and stagger variants', () => {
  it('animates an exit when motion is allowed and removes it instantly otherwise', () => {
    expect(exitMotion(false, { opacity: 0, y: 8 }, { duration: 0.3 }).exit).toEqual({ opacity: 0, y: 8 });
    expect(exitMotion(true, { opacity: 0, y: 8 }, { duration: 0.3 })).toEqual({
      exit: { opacity: 0 },
      transition: { duration: 0, delay: 0, ease: MOTION_EASE.out },
    });
  });

  it('builds a parent/child stagger with one shared rhythm', () => {
    const variants = staggerVariants(false, {
      from: { opacity: 0, y: 10 },
      to: { opacity: 1, y: 0 },
      duration: 0.4,
      stagger: 0.06,
      delayChildren: 0.1,
    });

    expect(variants.container.visible.transition).toEqual({
      staggerChildren: 0.06,
      delayChildren: 0.1,
    });
    expect(variants.item.hidden).toEqual({ opacity: 0, y: 10 });
    expect(variants.item.visible).toEqual({
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, delay: 0, ease: MOTION_EASE.out },
    });
  });

  it('starts every staggered child at its final state under reduced motion', () => {
    const variants = staggerVariants(true, { from: { opacity: 0 }, to: { opacity: 1 } });
    expect(variants.item.hidden).toEqual({ opacity: 1 });
    expect(variants.container.visible.transition).toEqual({
      staggerChildren: 0,
      delayChildren: 0,
    });
    expect(variants.item.visible.transition.duration).toBe(0);
  });
});
