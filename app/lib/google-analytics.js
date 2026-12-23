/**
 * Google Analytics 4 configuration and URL privacy helpers.
 *
 * The existing GA4 property records client-side navigations through its
 * Enhanced Measurement "Page changes based on browser history events" setting.
 * The root layout therefore renders one loader and one `gtag('config', ...)`
 * call. Do not add a manual route-change page-view event here: with the
 * property's history tracking enabled, that would record each navigation twice.
 *
 * Automatic history tracking reports the current URL as the page location and
 * the previous URL as the page referrer. Checkout session ids and recipient
 * email addresses must therefore be removed from the address bar before the
 * analytics configuration runs, and Stripe reveal URLs must use a full document
 * navigation when leaving the page.
 */
const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

/** History-state key used to hand a paid checkout session to the homepage. */
export const PENDING_CHECKOUT_SESSION_STATE_KEY = 'lpcCheckoutSessionId';

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidGoogleAnalyticsMeasurementId(value) {
  return (
    typeof value === 'string' && GA4_MEASUREMENT_ID_PATTERN.test(value.trim())
  );
}

/**
 * Removes checkout identifiers and recipient email addresses from a URL before
 * it is reported to Google Analytics. The function is self-contained so it can
 * be serialized into the inline browser script.
 *
 * @param {string} rawUrl
 * @returns {string}
 */
export function sanitizeAnalyticsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl === '') return rawUrl;

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  const sensitiveParams = new Set([
    'session_id',
    'payment_id',
    'recipientemail',
  ]);
  for (const key of Array.from(url.searchParams.keys())) {
    if (sensitiveParams.has(key.toLowerCase())) {
      url.searchParams.delete(key);
    }
  }

  const segments = url.pathname.split('/');
  if (segments[1] === 'reveal' && segments[2]) {
    let segment = segments[2];
    try {
      segment = decodeURIComponent(segment);
    } catch {
      // Keep the raw segment when it cannot be decoded.
    }
    if (/^(?:cs_|pi_)/i.test(segment)) {
      url.pathname = '/reveal';
    }
  }

  return url.toString();
}

/**
 * Runs before hydration and analytics configuration. It removes sensitive
 * checkout and recipient parameters from the address bar, hands a paid checkout
 * session to the homepage through history state, and forces same-origin link
 * clicks on remaining sensitive URLs to use full document navigation so GA4
 * history events cannot record them as page locations or referrers.
 *
 * @param {Window & typeof globalThis} win
 */
export function applySensitiveUrlGuard(win) {
  if (!win || !win.location) return;

  const sensitiveNames = ['session_id', 'payment_id', 'recipientemail'];

  function isSensitiveParam(name) {
    return sensitiveNames.indexOf(String(name).toLowerCase()) !== -1;
  }

  function isSensitiveLocation() {
    const path = win.location.pathname || '';
    if (/^\/reveal\/(?:cs_|pi_)/i.test(path)) return true;

    try {
      const params = new URLSearchParams(win.location.search || '');
      const names = Array.from(params.keys());
      for (let index = 0; index < names.length; index += 1) {
        if (isSensitiveParam(names[index])) return true;
      }
    } catch {
      // Ignore parsing failures; the path check above still applies.
    }

    return false;
  }

  try {
    const nextUrl = new URL(win.location.href);
    const currentState = win.history && win.history.state;
    let nextState =
      currentState && typeof currentState === 'object'
        ? Object.assign({}, currentState)
        : null;
    let stateChanged = false;
    const sessionId = nextUrl.searchParams.get('session_id');

    if (
      nextUrl.pathname === '/' &&
      nextUrl.searchParams.get('payment') === 'success' &&
      sessionId
    ) {
      nextState = nextState || {};
      nextState.lpcCheckoutSessionId = sessionId;
      nextUrl.searchParams.delete('payment');
      nextUrl.searchParams.delete('session_id');
      stateChanged = true;
    }

    const names = Array.from(nextUrl.searchParams.keys());
    for (let index = 0; index < names.length; index += 1) {
      if (isSensitiveParam(names[index])) {
        nextUrl.searchParams.delete(names[index]);
      }
    }

    const nextHref = nextUrl.toString();
    if (nextHref !== win.location.href) {
      try {
        win.history.replaceState(
          stateChanged ? nextState : win.history ? win.history.state : null,
          '',
          nextHref,
        );
      } catch {
        // If history cannot be updated, the analytics URL sanitizer still runs.
      }
    }
  } catch {
    // Ignore malformed URLs; the page must continue to load.
  }

  function handleClick(event) {
    if (
      !event ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (!isSensitiveLocation()) return;

    const target = event.target;
    const anchor =
      target && typeof target.closest === 'function'
        ? target.closest('a[href]')
        : null;
    if (!anchor) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (anchor.hasAttribute && anchor.hasAttribute('download')) return;

    const href = anchor.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return;

    let destination;
    try {
      destination = new URL(anchor.href || href, win.location.href);
    } catch {
      return;
    }
    if (destination.origin !== win.location.origin) return;
    if (
      destination.pathname === win.location.pathname &&
      destination.search === win.location.search
    ) {
      return;
    }

    event.preventDefault();
    if (typeof event.stopImmediatePropagation === 'function') {
      event.stopImmediatePropagation();
    }
    win.location.assign(destination.href);
  }

  if (win.document && typeof win.document.addEventListener === 'function') {
    win.document.addEventListener('click', handleClick, true);
  }
}

/**
 * @returns {string}
 */
export function buildSensitiveUrlGuardScript() {
  return `(${applySensitiveUrlGuard.toString()})(window);`;
}

/**
 * @param {unknown} value
 * @returns {{ measurementId: string, scriptSrc: string, inlineScript: string } | null}
 */
export function buildGoogleAnalyticsConfig(value) {
  if (!isValidGoogleAnalyticsMeasurementId(value)) return null;

  const measurementId = value.trim();
  return {
    measurementId,
    scriptSrc: `https://www.googletagmanager.com/gtag/js?id=${measurementId}`,
    inlineScript: `window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('js', new Date());
(function(){
  var sanitize = ${sanitizeAnalyticsUrl.toString()};
  var locationUrl = sanitize(window.location.href);
  if (locationUrl !== window.location.href) {
    gtag('set', 'page_location', locationUrl);
  }
  var referrer = document.referrer || '';
  var referrerUrl = sanitize(referrer);
  if (referrer && referrerUrl !== referrer) {
    gtag('set', 'page_referrer', referrerUrl);
  }
})();
gtag('config', '${measurementId}');`,
  };
}
