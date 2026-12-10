// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  lockExperienceScroll,
  SCROLL_RESTORATION_BOOTSTRAP,
} from '../app/lib/lucky-meter/experience-scroll';

/**
 * The full-route scroll lock is a plain function so its exact restore path can
 * be tested without React. The hook only decides when to call it.
 */

let originalScrollTo;
let originalInnerWidth;
let originalClientWidth;

beforeEach(() => {
  originalScrollTo = window.scrollTo;
  originalInnerWidth = window.innerWidth;
  originalClientWidth = document.documentElement.clientWidth;
  window.scrollTo = vi.fn();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1015 });
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: 1000,
  });
  window.sessionStorage.clear();
  document.documentElement.style.overflow = 'auto';
  document.documentElement.style.overscrollBehavior = 'auto';
  document.body.style.position = 'relative';
  document.body.style.top = '12px';
  document.body.style.left = '3px';
  document.body.style.right = '4px';
  document.body.style.width = '99%';
  document.body.style.overflow = 'auto';
  document.body.style.overscrollBehavior = 'auto';
  document.body.style.paddingRight = '4px';
  document.body.style.touchAction = 'auto';
  Object.defineProperty(window.history, 'scrollRestoration', {
    configurable: true,
    writable: true,
    value: 'auto',
  });
  delete window.__luckyMeterScrollRestoration;
});

afterEach(() => {
  window.scrollTo = originalScrollTo;
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: originalInnerWidth,
  });
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: originalClientWidth,
  });
  document.documentElement.removeAttribute('data-lucky-meter-scroll-locked');
  document.documentElement.style.overflow = '';
  document.documentElement.style.overscrollBehavior = '';
  document.body.removeAttribute('style');
  window.sessionStorage.clear();
  delete window.__luckyMeterScrollRestoration;
  vi.restoreAllMocks();
});

describe('full-route scroll lock', () => {
  it('fixes the body, compensates the scrollbar and resets to the top', () => {
    const restore = lockExperienceScroll();

    expect(document.documentElement).toHaveAttribute(
      'data-lucky-meter-scroll-locked',
      'true',
    );
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.top).toBe('0px');
    expect(document.body.style.left).toBe('0px');
    expect(document.body.style.right).toBe('0px');
    expect(document.body.style.width).toBe('100%');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.overscrollBehavior).toBe('none');
    // 1015 px viewport minus a 1000 px client area leaves 15 px for the bar.
    expect(document.body.style.paddingRight).toBe('15px');
    // Pinch zoom stays available; panning is blocked by the fixed body.
    expect(document.body.style.touchAction).toBe('pinch-zoom');
    expect(window.history.scrollRestoration).toBe('manual');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);

    restore();
  });

  it('restores every inline style and the previous scroll restoration', () => {
    const restore = lockExperienceScroll();
    restore();

    expect(document.documentElement).not.toHaveAttribute(
      'data-lucky-meter-scroll-locked',
    );
    expect(document.documentElement.style.overflow).toBe('auto');
    expect(document.documentElement.style.overscrollBehavior).toBe('auto');
    expect(document.body.style.position).toBe('relative');
    expect(document.body.style.top).toBe('12px');
    expect(document.body.style.left).toBe('3px');
    expect(document.body.style.right).toBe('4px');
    expect(document.body.style.width).toBe('99%');
    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.style.overscrollBehavior).toBe('auto');
    expect(document.body.style.paddingRight).toBe('4px');
    expect(document.body.style.touchAction).toBe('auto');
    expect(window.history.scrollRestoration).toBe('auto');
    // The lock resets to the top once. Restoring must not move the document
    // again: after Back, that would overwrite the destination's scroll offset.
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(
      window.sessionStorage.getItem('lucky-pick-lucky-meter-scroll-restoration'),
    ).toBe('auto');
  });

  it('uses the session original after a traversal left the meter entry manual', () => {
    // A Back traversal leaves the meter history entry on `manual`. The original
    // is still in sessionStorage, so a later Forward visit must use it.
    window.sessionStorage.setItem(
      'lucky-pick-lucky-meter-scroll-restoration',
      'auto',
    );
    window.history.scrollRestoration = 'manual';

    const restore = lockExperienceScroll();
    expect(window.history.scrollRestoration).toBe('manual');
    restore();

    expect(window.history.scrollRestoration).toBe('auto');
    expect(
      window.sessionStorage.getItem('lucky-pick-lucky-meter-scroll-restoration'),
    ).toBe('auto');
  });

  it('hides the closing note and footer while locked and restores them', () => {
    const note = document.createElement('div');
    note.className = 'lucky-meter-note';
    const footer = document.createElement('footer');
    document.body.append(note, footer);

    try {
      const restore = lockExperienceScroll();
      expect(note.style.visibility).toBe('hidden');
      expect(footer.style.visibility).toBe('hidden');
      expect(note).toHaveAttribute('aria-hidden', 'true');
      expect(note.inert).toBe(true);
      expect(footer.inert).toBe(true);

      restore();
      expect(note.style.visibility).toBe('');
      expect(footer.style.visibility).toBe('');
      expect(note).not.toHaveAttribute('aria-hidden');
      expect(note.inert).not.toBe(true);
      expect(footer.inert).not.toBe(true);
    } finally {
      note.remove();
      footer.remove();
    }
  });

  it('uses the pre-hydration value so a remount cannot overwrite the original', () => {
    // The inline script records `auto` and then sets the live value to manual.
    window.__luckyMeterScrollRestoration = 'auto';
    window.history.scrollRestoration = 'manual';

    const restore = lockExperienceScroll();
    expect(window.history.scrollRestoration).toBe('manual');
    restore();

    expect(window.history.scrollRestoration).toBe('auto');
    expect(window.__luckyMeterScrollRestoration).toBeUndefined();
  });

  it('still records the original and locks when storage is blocked', () => {
    // Safari with blocked cookies and other storage-restricted browsers throw
    // on sessionStorage access. That must not skip the manual override.
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    window.history.scrollRestoration = 'auto';

    window.eval(SCROLL_RESTORATION_BOOTSTRAP);

    expect(window.history.scrollRestoration).toBe('manual');
    expect(window.__luckyMeterScrollRestoration).toBe('auto');

    const restore = lockExperienceScroll();
    restore();
    expect(window.history.scrollRestoration).toBe('auto');
  });

  it('is safe to restore twice', () => {
    const restore = lockExperienceScroll();
    restore();
    expect(() => restore()).not.toThrow();
    expect(document.body.style.position).toBe('relative');
  });
});
