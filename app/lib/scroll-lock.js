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
 */
let lockCount = 0;
let savedDocumentState = null;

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

  if (lockCount === 0) {
    // In a real browser clientWidth is greater than zero; the guard keeps
    // non-layout environments from reporting the whole window as a scrollbar.
    const hasLayout = html.clientWidth > 0;
    const scrollbarWidth = hasLayout
      ? Math.max(0, window.innerWidth - html.clientWidth)
      : 0;
    const computedPaddingRight =
      Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;

    savedDocumentState = {
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPaddingRight: body.style.paddingRight,
      scrollX: window.scrollX,
      scrollY: window.scrollY,
    };

    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';
    // Hiding the scrollbar widens the viewport; compensate so the page behind
    // the backdrop does not shift sideways while it is locked.
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${computedPaddingRight + scrollbarWidth}px`;
    }
  }

  lockCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount > 0 || !savedDocumentState) return;

    const state = savedDocumentState;
    savedDocumentState = null;

    html.style.overflow = state.htmlOverflow;
    html.style.overscrollBehavior = state.htmlOverscrollBehavior;
    body.style.overflow = state.bodyOverflow;
    body.style.overscrollBehavior = state.bodyOverscrollBehavior;
    body.style.paddingRight = state.bodyPaddingRight;

    // Overflow locking preserves the scroll position in modern browsers. If a
    // browser moved the page while locked, restore the exact saved position.
    if (window.scrollX !== state.scrollX || window.scrollY !== state.scrollY) {
      try {
        window.scrollTo(state.scrollX, state.scrollY);
      } catch {
        // The styles are already restored; a refused scroll call must not
        // leave the document locked.
      }
    }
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
