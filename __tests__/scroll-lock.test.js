// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import {
  lockDocumentScroll,
  useDocumentScrollLock,
} from '../app/lib/scroll-lock';

/**
 * The shared modal scroll lock is reference-counted and restores the exact
 * document styles it replaced. These tests exercise the lock directly and
 * through the React hook that CheckoutModal and LuckyRevealPopup use.
 */

let originalScrollTo;
let originalInnerWidth;
let originalClientWidth;
let originalScrollXDescriptor;
let originalScrollYDescriptor;

function setScrollPosition(x, y) {
  Object.defineProperty(window, 'scrollX', { configurable: true, value: x });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
}

beforeEach(() => {
  originalScrollTo = window.scrollTo;
  originalInnerWidth = window.innerWidth;
  originalClientWidth = document.documentElement.clientWidth;
  originalScrollXDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'scrollX',
  );
  originalScrollYDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'scrollY',
  );
  window.scrollTo = vi.fn();
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 1280,
  });
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: 1265,
  });
  setScrollPosition(0, 0);
  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
});

afterEach(() => {
  cleanup();
  window.scrollTo = originalScrollTo;
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: originalInnerWidth,
  });
  Object.defineProperty(document.documentElement, 'clientWidth', {
    configurable: true,
    value: originalClientWidth,
  });
  if (originalScrollXDescriptor) {
    Object.defineProperty(window, 'scrollX', originalScrollXDescriptor);
  } else {
    delete window.scrollX;
  }
  if (originalScrollYDescriptor) {
    Object.defineProperty(window, 'scrollY', originalScrollYDescriptor);
  } else {
    delete window.scrollY;
  }
  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
  vi.restoreAllMocks();
});

describe('shared modal document scroll lock', () => {
  it('locks root and body overflow and restores every previous inline value', () => {
    document.documentElement.style.overflow = 'clip';
    document.documentElement.style.overscrollBehavior = 'auto';
    document.body.style.overflow = 'scroll';
    document.body.style.overscrollBehavior = 'contain';
    document.body.style.paddingRight = '6px';
    setScrollPosition(12, 340);

    const release = lockDocumentScroll();

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overscrollBehavior).toBe('none');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.overscrollBehavior).toBe('none');
    // 6 px existing padding plus the 15 px scrollbar the lock hides.
    expect(document.body.style.paddingRight).toBe('21px');
    expect(window.scrollTo).not.toHaveBeenCalled();

    release();

    expect(document.documentElement.style.overflow).toBe('clip');
    expect(document.documentElement.style.overscrollBehavior).toBe('auto');
    expect(document.body.style.overflow).toBe('scroll');
    expect(document.body.style.overscrollBehavior).toBe('contain');
    expect(document.body.style.paddingRight).toBe('6px');
  });

  it('does not change scroll position while locked and restores it if the browser moves it', () => {
    setScrollPosition(0, 420);
    const release = lockDocumentScroll();

    // The overflow lock itself leaves the page where it was.
    expect(window.scrollTo).not.toHaveBeenCalled();

    // Simulate a browser that dropped the scroll offset while locked.
    setScrollPosition(0, 0);
    release();

    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 420);
  });

  it('keeps the page locked until every overlapping lock is released', () => {
    const first = lockDocumentScroll();
    const second = lockDocumentScroll();

    // A duplicate release from one owner must not unlock another owner's lock.
    first();
    first();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    const third = lockDocumentScroll();
    second();
    expect(document.documentElement.style.overflow).toBe('hidden');

    third();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('supports repeated open and close cycles with exact cleanup', () => {
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const release = lockDocumentScroll();
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(document.body.style.overflow).toBe('hidden');
      release();
      expect(document.documentElement.style.overflow).toBe('');
      expect(document.body.style.overflow).toBe('');
    }
  });

  it('locks through the hook and releases on repeated toggles and unmount', () => {
    function Modal({ open }) {
      useDocumentScrollLock(open);
      return null;
    }

    const { rerender, unmount } = render(
      React.createElement(Modal, { open: true }),
    );
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    rerender(React.createElement(Modal, { open: false }));
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');

    rerender(React.createElement(Modal, { open: true }));
    expect(document.documentElement.style.overflow).toBe('hidden');

    unmount();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('lets one mounted modal unmount without unlocking another open modal', () => {
    function Modal({ open }) {
      useDocumentScrollLock(open);
      return null;
    }

    const first = render(React.createElement(Modal, { open: true }));
    const second = render(React.createElement(Modal, { open: true }));
    expect(document.documentElement.style.overflow).toBe('hidden');

    first.rerender(React.createElement(Modal, { open: false }));
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    second.unmount();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });
});
