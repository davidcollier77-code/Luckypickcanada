'use client';

import { useEffect, useRef } from 'react';

// Every native control that can hold focus inside a dialog. Elements hidden by
// their own styles or by an ancestor are filtered out at the moment of the Tab
// press, so a collapsed section can never become a dead focus stop.
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const NON_CONTENT_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE']);

/**
 * Returns the visible, focusable controls inside the container, in tab order.
 *
 * @param {HTMLElement} container The dialog element.
 * @returns {HTMLElement[]} Focusable controls.
 */
function focusableIn(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((element) => {
    if (!(element instanceof HTMLElement)) return false;
    if (element.hidden || element.getAttribute('aria-hidden') === 'true') return false;
    if (element.getClientRects().length === 0) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none';
  });
}

/**
 * Marks every sibling on the path from the dialog to the body as inert. This
 * removes the background from the tab order and from pointer interaction while
 * the dialog is open, including a portal rendered beside the application root.
 * Only elements changed here are restored, so an already-inert region stays so.
 *
 * @param {HTMLElement} container The dialog element.
 * @returns {() => void} Restores the exact previous inert state.
 */
function markBackgroundInert(container) {
  const changed = [];
  let node = container;

  while (node && node !== document.body) {
    const parent = node.parentElement;
    if (!parent) break;

    for (const sibling of Array.from(parent.children)) {
      if (sibling === node) continue;
      if (!(sibling instanceof HTMLElement)) continue;
      if (NON_CONTENT_TAGS.has(sibling.tagName)) continue;
      if (sibling.inert) continue;
      sibling.inert = true;
      changed.push({ element: sibling, wasInert: false });
    }

    node = parent;
  }

  return () => {
    for (const { element, wasInert } of changed) {
      element.inert = wasInert;
    }
  };
}

/**
 * Focuses a control inside the dialog and brings it into view within the
 * dialog's own scrollable region when needed. The document scroll position is
 * not changed because the modal owns the viewport while it is open.
 *
 * @param {HTMLElement} element The control receiving focus.
 * @returns {void}
 */
function focusWithinDialog(element) {
  element.focus({ preventScroll: true });
  if (typeof element.scrollIntoView !== 'function') return;

  const pageX = window.scrollX;
  const pageY = window.scrollY;
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (window.scrollX !== pageX || window.scrollY !== pageY) {
    try {
      window.scrollTo({ left: pageX, top: pageY, behavior: 'instant' });
    } catch {
      // The dialog's scroll lock restores the page position when it closes.
    }
  }
}

/**
 * Contains keyboard focus inside one open dialog, blocks background focus, and
 * restores focus to the control that opened it.
 *
 * @param {object} options
 * @param {HTMLElement | null} options.container The dialog element.
 * @param {HTMLElement | null} [options.initialFocus] Element to focus first.
 * @param {HTMLElement | null} [options.returnFocusElement] Explicit opener.
 * @param {HTMLElement | null} [options.fallbackReturnFocusElement] Fallback target used when the explicit opener is disconnected before restoration.
 * @param {() => void} [options.onEscape] Called when Escape is pressed.
 * @returns {() => void} Deactivates the trap and restores focus and inert state.
 */
export function activateFocusTrap({
  container,
  initialFocus = null,
  returnFocusElement = null,
  fallbackReturnFocusElement = null,
  onEscape,
}) {
  if (typeof document === 'undefined' || !container) return () => {};

  // A native autoFocus or an entrance effect can move focus before this effect
  // runs. Dialogs therefore capture their opener during the click that opened
  // them and pass it explicitly; the live active element is only a fallback.
  const opener =
    returnFocusElement ??
    (document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const fallbackOpener = fallbackReturnFocusElement;
  const restoreInert = markBackgroundInert(container);
  let addedContainerTabIndex = false;

  const focusFirst = () => {
    // A user or a test can put focus on a control inside the dialog before the
    // first frame. Respect that choice: only the initial opener (outside) or a
    // non-control inside the dialog should move focus.
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      container.contains(active) &&
      (active === container || active.matches(FOCUSABLE_SELECTOR))
    ) {
      return;
    }

    const target = initialFocus ?? focusableIn(container)[0] ?? container;
    if (!(target instanceof HTMLElement)) return;
    if (target === container && !container.hasAttribute('tabindex')) {
      container.setAttribute('tabindex', '-1');
      addedContainerTabIndex = true;
    }
    focusWithinDialog(target);
  };

  // One frame lets React's entrance render and any native autoFocus settle
  // before the trap takes ownership of the first focus target.
  const frame =
    typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame(focusFirst)
      : setTimeout(focusFirst, 0);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && typeof onEscape === 'function') {
      event.preventDefault();
      onEscape();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusables = focusableIn(container);
    if (focusables.length === 0) {
      event.preventDefault();
      focusFirst();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !container.contains(active)) {
        event.preventDefault();
        focusWithinDialog(last);
      }
      return;
    }

    if (active === last || !container.contains(active)) {
      event.preventDefault();
      focusWithinDialog(first);
    }
  };

  const handleFocusIn = (event) => {
    if (container.contains(event.target)) return;
    const focusables = focusableIn(container);
    if (focusables.length > 0) {
      focusWithinDialog(focusables[0]);
      return;
    }
    // Match the Tab/no-focusables path: focusFirst adds a temporary tabindex
    // when the container itself must receive focus.
    focusFirst();
  };

  document.addEventListener('keydown', handleKeyDown, true);
  document.addEventListener('focusin', handleFocusIn, true);

  let deactivated = false;
  return () => {
    if (deactivated) return;
    deactivated = true;

    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    else clearTimeout(frame);

    document.removeEventListener('keydown', handleKeyDown, true);
    document.removeEventListener('focusin', handleFocusIn, true);
    restoreInert();

    if (addedContainerTabIndex) container.removeAttribute('tabindex');
    if (opener?.isConnected) {
      opener.focus({ preventScroll: true });
    } else if (fallbackOpener?.isConnected) {
      fallbackOpener.focus({ preventScroll: true });
    }
  };
}

/**
 * Applies the focus trap to a React dialog while it is open.
 *
 * @param {object} options
 * @param {boolean} options.active Whether the dialog is open.
 * @param {{ current: HTMLElement | null }} options.containerRef Dialog ref.
 * @param {{ current: HTMLElement | null }} [options.initialFocusRef] First-focus ref.
 * @param {{ current: HTMLElement | null }} [options.returnFocusRef] Opener ref, read at activation.
 * @param {HTMLElement | null} [options.returnFocusElement] Explicit opener.
 * @param {() => void} [options.onEscape] Escape handler.
 */
export function useFocusTrap({
  active,
  containerRef,
  initialFocusRef,
  returnFocusRef = null,
  returnFocusElement = null,
  onEscape,
}) {
  const escapeRef = useRef(onEscape);
  const initialFocusTargetRef = useRef(initialFocusRef);

  useEffect(() => {
    escapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    initialFocusTargetRef.current = initialFocusRef;
  }, [initialFocusRef]);

  useEffect(() => {
    if (!active) return undefined;
    const container = containerRef?.current;
    if (!container) return undefined;

    // Read the opener now, not during the render that called the hook. A
    // trigger stores its element in a ref during the click, and that mutation
    // does not cause a render, so the activation effect must read `.current`.
    // A disconnected ref target cannot receive focus, so prefer a connected
    // fallback element instead of silently losing focus restoration. Keep that
    // fallback so cleanup can still use it if the primary opener disconnects
    // while the dialog is open.
    const refTarget = returnFocusRef?.current ?? null;
    const fallbackTarget = returnFocusElement ?? null;
    const connectedReturnFocusElement = refTarget?.isConnected
      ? refTarget
      : fallbackTarget?.isConnected
        ? fallbackTarget
        : null;

    return activateFocusTrap({
      container,
      initialFocus: initialFocusTargetRef.current?.current ?? null,
      returnFocusElement: connectedReturnFocusElement,
      fallbackReturnFocusElement: fallbackTarget,
      onEscape: () => escapeRef.current?.(),
    });
  }, [active, containerRef, returnFocusRef, returnFocusElement]);
}
