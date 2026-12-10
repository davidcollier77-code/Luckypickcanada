/**
 * Route-scoped scroll control for the full Lucky Meter experience.
 *
 * The introduction, reading and celebration are one fixed composition. While
 * they are active the page must not scroll away from the meter or expose the
 * closing note and site footer. This helper fixes the body at the top, hides
 * the document overflow, compensates for the removed scrollbar and records the
 * previous inline styles plus `history.scrollRestoration` so the route can
 * restore them exactly on leave.
 *
 * It is deliberately a plain function, not a component: the caller owns the
 * active window and the cleanup. The compact widget never calls it.
 */

const HTML_ATTRIBUTE = 'data-lucky-meter-scroll-locked';
// The browser stores scroll restoration per history entry. When the visitor
// leaves before the dock, the meter entry is already inactive, so its value
// cannot be written back. Keep the original in sessionStorage as well; a later
// Forward visit can then use the real original instead of the lock's manual
// mode.
export const SCROLL_RESTORATION_STORAGE_KEY =
  'lucky-pick-lucky-meter-scroll-restoration';

/**
 * The pre-hydration override used by app/lucky-meter/layout.js.
 *
 * It records the browser's original value and sets `manual` before hydration.
 * Storage access has its own guard, so a browser that blocks sessionStorage
 * still gets the manual override instead of skipping the whole script.
 */
export const SCROLL_RESTORATION_BOOTSTRAP =
  "try{window.scrollTo(0,0)}catch(e){};" +
  "try{var h=window.history,s=h.scrollRestoration;" +
  "if(typeof s==='string'){window.__luckyMeterScrollRestoration=s;" +
  "try{var k='lucky-pick-lucky-meter-scroll-restoration',v=sessionStorage.getItem(k);" +
  "if(typeof v==='string')window.__luckyMeterScrollRestoration=v;" +
  "else sessionStorage.setItem(k,s)}catch(e){}}" +
  "h.scrollRestoration='manual'}catch(e){}";

function readScrollRestoration() {
  try {
    return window.history.scrollRestoration;
  } catch {
    return undefined;
  }
}

function writeScrollRestoration(value) {
  if (typeof value !== 'string') return;
  try {
    window.history.scrollRestoration = value;
  } catch {
    // Older browsers may not support the property; the lock still works.
  }
}

/**
 * Locks the document and returns the exact restore function.
 *
 * @returns {() => void} Restores every value the lock changed.
 */
export function lockExperienceScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const html = document.documentElement;
  const body = document.body;
  if (!html || !body) return () => {};

  // The inline script in app/lucky-meter/layout.js stores the browser's value
  // before hydration. Prefer it so a Strict Mode remount cannot overwrite the
  // original with the already-manual value.
  const stored =
    typeof window.__luckyMeterScrollRestoration === 'string'
      ? window.__luckyMeterScrollRestoration
      : undefined;
  let persisted;
  try {
    persisted = window.sessionStorage.getItem(SCROLL_RESTORATION_STORAGE_KEY);
  } catch {
    // Private mode can refuse storage; the live value remains the fallback.
  }
  const original =
    stored ?? (typeof persisted === 'string' ? persisted : readScrollRestoration());
  const previous = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyPosition: body.style.position,
    bodyTop: body.style.top,
    bodyLeft: body.style.left,
    bodyRight: body.style.right,
    bodyWidth: body.style.width,
    bodyOverflow: body.style.overflow,
    bodyOverscroll: body.style.overscrollBehavior,
    bodyPaddingRight: body.style.paddingRight,
    bodyTouchAction: body.style.touchAction,
    scrollRestoration: original,
  };

  if (typeof persisted !== 'string' && typeof original === 'string') {
    try {
      window.sessionStorage.setItem(SCROLL_RESTORATION_STORAGE_KEY, original);
    } catch {
      // The current visit still restores even when storage is unavailable.
    }
  }

  // The closing note and the shared footer are outside the active experience.
  // Keep them out of the tab order as well as out of view on a tall viewport;
  // the dock's cleanup restores both exactly.
  const hiddenRegions = Array.from(
    document.querySelectorAll('footer, .lucky-meter-note'),
  ).map((element) => ({
    element,
    visibility: element.style.visibility,
    ariaHidden: element.getAttribute('aria-hidden'),
    inert: element.inert,
  }));
  hiddenRegions.forEach(({ element }) => {
    element.style.visibility = 'hidden';
    element.setAttribute('aria-hidden', 'true');
    // `visibility: hidden` already removes most controls from the tab order,
    // but `inert` is the explicit guarantee on every browser and also covers
    // programmatic focus. The finished dock restores the exact prior value.
    element.inert = true;
  });

  const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  body.style.position = 'fixed';
  body.style.top = '0';
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
  body.style.paddingRight = scrollbarWidth > 0 ? `${scrollbarWidth}px` : '';
  // Keep pinch zoom available while blocking panning of the fixed body.
  body.style.touchAction = 'pinch-zoom';
  html.setAttribute(HTML_ATTRIBUTE, 'true');
  writeScrollRestoration('manual');

  try {
    window.scrollTo(0, 0);
  } catch {
    // A browser that refuses the call still has the fixed body at the top.
  }

  let restored = false;
  return () => {
    if (restored) return;
    restored = true;

    html.style.overflow = previous.htmlOverflow;
    html.style.overscrollBehavior = previous.htmlOverscroll;
    body.style.position = previous.bodyPosition;
    body.style.top = previous.bodyTop;
    body.style.left = previous.bodyLeft;
    body.style.right = previous.bodyRight;
    body.style.width = previous.bodyWidth;
    body.style.overflow = previous.bodyOverflow;
    body.style.overscrollBehavior = previous.bodyOverscroll;
    body.style.paddingRight = previous.bodyPaddingRight;
    body.style.touchAction = previous.bodyTouchAction;
    html.removeAttribute(HTML_ATTRIBUTE);
    hiddenRegions.forEach(({ element, visibility, ariaHidden, inert }) => {
      element.style.visibility = visibility;
      if (ariaHidden === null) element.removeAttribute('aria-hidden');
      else element.setAttribute('aria-hidden', ariaHidden);
      element.inert = inert;
    });
    // The meter entry may be inactive already after a Back traversal. Do not
    // clear the sessionStorage original: a later Forward visit needs it.
    writeScrollRestoration(previous.scrollRestoration);

    if (typeof window.__luckyMeterScrollRestoration === 'string') {
      delete window.__luckyMeterScrollRestoration;
    }

    // Do not move the document here. The lock already keeps the experience at
    // the top, and a cleanup after Back must not reset the destination page's
    // restored scroll offset.
  };
}
