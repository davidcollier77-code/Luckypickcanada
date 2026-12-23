'use client';

import { useEffect } from 'react';

/**
 * Shared, reference-counted background scroll lock for modal dialogs.
 *
 * The lock hides document overflow on both the root element and the body so
 * wheel, keyboard and touch scrolling cannot move the page behind an open
 * modal. Scrollable content inside the modal keeps its own overflow. Every
 * caller owns one lock and its idempotent release function, so an overlapping
 * modal can never unlock the page while another modal is still open.
 *
 * Each affected inline longhand is saved and restored independently with its
 * priority, so a pre-existing overflow-y or !important declaration is not lost.
 */
const OVERFLOW_LOCK_PROPERTIES = [
  ['overflow-x', 'hidden'],
  ['overflow-y', 'hidden'],
  ['overscroll-behavior-x', 'none'],
  ['overscroll-behavior-y', 'none'],
];

const BODY_LOCK_PROPERTIES = [
  ...OVERFLOW_LOCK_PROPERTIES,
  ['padding-right', null],
];

let activeLock = null;

function readInlineStyles(element, properties) {
  return properties.map(([property, lockValue]) => ({
    property,
    lockValue,
    priority: element.style.getPropertyPriority(property),
    value: element.style.getPropertyValue(property),
  }));
}

function applyInlineStyles(element, entries) {
  for (const { property, lockValue, priority } of entries) {
    if (lockValue) {
      element.style.setProperty(property, lockValue, priority);
    }
  }
}

function restoreInlineStyles(element, entries) {
  for (const { property, priority, value } of entries) {
    if (value) {
      element.style.setProperty(property, value, priority);
    } else {
      element.style.removeProperty(property);
    }
  }
}

function captureDocumentState(html, body) {
  // In a real browser clientWidth is greater than zero; the guard keeps
  // non-layout environments from reporting the whole window as a scrollbar.
  const hasLayout = html.clientWidth > 0;
  const scrollbarWidth = hasLayout
    ? Math.max(0, window.innerWidth - html.clientWidth)
    : 0;
  const computedPaddingRight =
    Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

  return {
    html,
    body,
    htmlStyles: readInlineStyles(html, OVERFLOW_LOCK_PROPERTIES),
    bodyStyles: readInlineStyles(body, BODY_LOCK_PROPERTIES),
    scrollbarWidth,
    computedPaddingRight,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
  };
}

function applyDocumentLock(state) {
  const {
    html,
    body,
    htmlStyles,
    bodyStyles,
    scrollbarWidth,
    computedPaddingRight,
  } = state;

  applyInlineStyles(html, htmlStyles);
  applyInlineStyles(body, bodyStyles);

  // Hiding the scrollbar widens the viewport; compensate so the page behind
  // the backdrop does not shift sideways while it is locked.
  if (scrollbarWidth > 0) {
    const savedPadding = bodyStyles.find(
      ({ property }) => property === 'padding-right',
    );
    body.style.setProperty(
      'padding-right',
      `${computedPaddingRight + scrollbarWidth}px`,
      savedPadding?.priority ?? '',
    );
  }
}

function restoreDocumentLock(state) {
  restoreInlineStyles(state.html, state.htmlStyles);
  restoreInlineStyles(state.body, state.bodyStyles);

  // Overflow locking preserves the scroll position in modern browsers. If a
  // browser moved the page while locked, restore the exact saved position.
  if (window.scrollX !== state.scrollX || window.scrollY !== state.scrollY) {
    try {
      window.scrollTo({
        left: state.scrollX,
        top: state.scrollY,
        behavior: 'instant',
      });
    } catch {
      // The styles are already restored; a refused scroll call must not
      // leave the document locked.
    }
  }
}

/**
 * Locks background document scrolling and returns its idempotent release.
 *
 * @returns {() => void} Restores the exact previous document styles and scroll
 *   position when the last active lock is released.
 */
export function lockDocumentScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const html = document.documentElement;
  const body = document.body;
  if (!html || !body) return () => {};

  // Count and saved state live in one object, so an outstanding lock can never
  // exist without the state needed to restore the document.
  if (!activeLock) {
    const state = captureDocumentState(html, body);
    applyDocumentLock(state);
    activeLock = { ...state, count: 0 };
  }
  activeLock.count += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;

    const lock = activeLock;
    if (!lock) return;
    lock.count = Math.max(0, lock.count - 1);
    if (lock.count > 0) return;

    activeLock = null;
    restoreDocumentLock(lock);
  };
}

/**
 * Applies the shared background scroll lock while `active` is true. The lock
 * is released on cleanup, including repeated open/close cycles and unmounts.
 *
 * @param {boolean} active Whether the owning modal is open.
 */
export function useDocumentScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;
    return lockDocumentScroll();
  }, [active]);
}
