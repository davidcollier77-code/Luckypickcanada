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
const activeReleases = new Set();

function setScrollPosition(x, y) {
  Object.defineProperty(window, 'scrollX', { configurable: true, value: x });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
}

// Track direct locks so a failed assertion cannot leave the module-level
// reference count elevated for the following tests.
function acquireLock() {
  const release = lockDocumentScroll();
  activeReleases.add(release);
  return release;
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
  for (const release of Array.from(activeReleases)) release();
  activeReleases.clear();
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

    const release = acquireLock();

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

  it('restores single-axis declarations, priorities and unrelated inline styles exactly', () => {
    const html = document.documentElement;
    const body = document.body;
    html.style.setProperty('overflow-y', 'clip', 'important');
    html.style.setProperty('overscroll-behavior-x', 'contain');
    body.style.setProperty('overflow-y', 'scroll');
    body.style.setProperty('overflow-x', 'auto', 'important');
    body.style.setProperty('overscroll-behavior-y', 'none', 'important');
    body.style.setProperty('padding-right', '6px', 'important');
    body.style.setProperty('color', 'red');

    const release = acquireLock();

    expect(html.style.getPropertyValue('overflow-x')).toBe('hidden');
    expect(html.style.getPropertyValue('overflow-y')).toBe('hidden');
    expect(body.style.getPropertyValue('overflow-x')).toBe('hidden');
    expect(body.style.getPropertyValue('overflow-y')).toBe('hidden');
    expect(body.style.getPropertyValue('overscroll-behavior-x')).toBe('none');
    expect(body.style.getPropertyValue('overscroll-behavior-y')).toBe('none');
    expect(body.style.paddingRight).toBe('21px');
    expect(body.style.getPropertyValue('color')).toBe('red');
    // Unrelated inline edits made while locked remain after restoration.
    body.style.setProperty('background-color', 'blue');

    release();

    expect(html.style.getPropertyValue('overflow-x')).toBe('');
    expect(html.style.getPropertyValue('overflow-y')).toBe('clip');
    expect(html.style.getPropertyPriority('overflow-y')).toBe('important');
    expect(html.style.getPropertyValue('overscroll-behavior-x')).toBe(
      'contain',
    );
    expect(html.style.getPropertyPriority('overscroll-behavior-x')).toBe('');
    expect(html.style.getPropertyValue('overscroll-behavior-y')).toBe('');
    expect(body.style.getPropertyValue('overflow-x')).toBe('auto');
    expect(body.style.getPropertyPriority('overflow-x')).toBe('important');
    expect(body.style.getPropertyValue('overflow-y')).toBe('scroll');
    expect(body.style.getPropertyPriority('overflow-y')).toBe('');
    expect(body.style.getPropertyValue('overscroll-behavior-x')).toBe('');
    expect(body.style.getPropertyValue('overscroll-behavior-y')).toBe('none');
    expect(body.style.getPropertyPriority('overscroll-behavior-y')).toBe(
      'important',
    );
    expect(body.style.getPropertyValue('padding-right')).toBe('6px');
    expect(body.style.getPropertyPriority('padding-right')).toBe('important');
    expect(body.style.getPropertyValue('color')).toBe('red');
    expect(body.style.getPropertyValue('background-color')).toBe('blue');
  });

  it('does not change scroll position while locked and restores it if the browser moves it', () => {
    setScrollPosition(0, 420);
    const release = acquireLock();

    // The overflow lock itself leaves the page where it was.
    expect(window.scrollTo).not.toHaveBeenCalled();

    // Simulate a browser that dropped the scroll offset while locked.
    setScrollPosition(0, 0);
    release();

    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expect(window.scrollTo).toHaveBeenCalledWith({
      left: 0,
      top: 420,
      behavior: 'instant',
    });
  });

  it('keeps the page locked until every overlapping lock is released', () => {
    const first = acquireLock();
    const second = acquireLock();

    // A duplicate release from one owner must not unlock another owner's lock.
    first();
    first();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    const third = acquireLock();
    second();
    expect(document.documentElement.style.overflow).toBe('hidden');

    third();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('supports repeated open and close cycles with exact cleanup', () => {
    for (let cycle = 0; cycle < 3; cycle += 1) {
      const release = acquireLock();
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
