import { describe, expect, it } from 'vitest';

import { entranceMotion } from '../app/lib/motion';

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
});
