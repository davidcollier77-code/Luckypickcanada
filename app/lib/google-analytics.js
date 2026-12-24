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
 *
 * Both inline browser scripts are static text instead of serialized functions.
 * Next.js's production minifier injects `__name(...)` calls into named
 * functions, and serialized minified functions do not carry that helper into
 * the inline script.
 */
const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

/** History-state key used to hand a paid checkout session to the homepage. */
export const PENDING_CHECKOUT_SESSION_STATE_KEY = 'lpcCheckoutSessionId';

/**
 * Removes checkout identifiers and recipient email addresses from a URL before
 * it is reported to Google Analytics.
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
 * session to the homepage through history state, forces same-origin link
 * clicks on remaining sensitive URLs to use full document navigation so GA4
 * history events cannot record them as page locations or referrers, and cleans
 * a restored sensitive address on bfcache pageshow.
 */
const SENSITIVE_URL_GUARD_SCRIPT = String.raw`(function (win) {
  if (!win || !win.location) return;

  var sensitiveNames = ['session_id', 'payment_id', 'recipientemail'];
  var nativeReplaceState = win.history && win.history.replaceState;

  function isSensitiveParam(name) {
    return sensitiveNames.indexOf(String(name).toLowerCase()) !== -1;
  }

  function sanitizeUrl(rawUrl) {
    if (typeof rawUrl !== 'string' || rawUrl === '') return rawUrl;

    var url;
    try {
      url = new URL(rawUrl);
    } catch (error) {
      return rawUrl;
    }

    var keys = Array.from(url.searchParams.keys());
    for (var index = 0; index < keys.length; index += 1) {
      if (isSensitiveParam(keys[index])) {
        url.searchParams.delete(keys[index]);
      }
    }

    var segments = url.pathname.split('/');
    if (segments[1] === 'reveal' && segments[2]) {
      var segment = segments[2];
      try {
        segment = decodeURIComponent(segment);
      } catch (error) {
        // Keep the raw segment when it cannot be decoded.
      }
      if (/^(?:cs_|pi_)/i.test(segment)) {
        url.pathname = '/reveal';
      }
    }

    return url.toString();
  }

  function isSensitiveLocation() {
    var path = win.location.pathname || '';
    if (/^\/reveal\/(?:cs_|pi_)/i.test(path)) return true;

    try {
      var params = new URLSearchParams(win.location.search || '');
      var names = Array.from(params.keys());
      for (var index = 0; index < names.length; index += 1) {
        if (isSensitiveParam(names[index])) return true;
      }
    } catch (error) {
      // Ignore parsing failures; the path check above still applies.
    }

    return false;
  }

  function replaceCurrentUrl(nextState, nextHref) {
    try {
      if (typeof nativeReplaceState === 'function') {
        nativeReplaceState.call(win.history, nextState, '', nextHref);
      } else if (win.history && typeof win.history.replaceState === 'function') {
        win.history.replaceState(nextState, '', nextHref);
      }
    } catch (error) {
      // If history cannot be updated, the analytics URL sanitizer still runs.
    }
  }

  try {
    var nextUrl = new URL(win.location.href);
    var currentState = win.history && win.history.state;
    var nextState =
      currentState && typeof currentState === 'object'
        ? Object.assign({}, currentState)
        : null;
    var stateChanged = false;
    var sessionId = nextUrl.searchParams.get('session_id');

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

    var names = Array.from(nextUrl.searchParams.keys());
    for (var index = 0; index < names.length; index += 1) {
      if (isSensitiveParam(names[index])) {
        nextUrl.searchParams.delete(names[index]);
      }
    }

    var nextHref = nextUrl.toString();
    if (nextHref !== win.location.href) {
      replaceCurrentUrl(
        stateChanged ? nextState : win.history ? win.history.state : null,
        nextHref,
      );
    }
  } catch (error) {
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

    var target = event.target;
    var anchor =
      target && typeof target.closest === 'function'
        ? target.closest('a[href]')
        : null;
    if (!anchor) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (anchor.hasAttribute && anchor.hasAttribute('download')) return;

    var href = anchor.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return;

    var destination;
    try {
      destination = new URL(anchor.href || href, win.location.href);
    } catch (error) {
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

  if (typeof win.addEventListener === 'function') {
    win.addEventListener(
      'pageshow',
      function (event) {
        if (!event || !event.persisted) return;
        try {
          var cleanUrl = sanitizeUrl(win.location.href);
          if (cleanUrl === win.location.href) return;
          replaceCurrentUrl(win.history ? win.history.state : null, cleanUrl);
        } catch (error) {
          // Ignore malformed URLs; the page must continue to load.
        }
      },
      true,
    );
  }
})(window);`;

/**
 * Runs the static pre-hydration guard against a window-like object. The
 * production layout inserts `buildSensitiveUrlGuardScript()` directly so the
 * browser executes the same source without depending on minified function
 * serialization.
 *
 * @param {Window & typeof globalThis} win
 */
export function applySensitiveUrlGuard(win) {
  new Function('window', SENSITIVE_URL_GUARD_SCRIPT)(win);
}

/**
 * @returns {string}
 */
export function buildSensitiveUrlGuardScript() {
  return SENSITIVE_URL_GUARD_SCRIPT;
}

const GOOGLE_ANALYTICS_INLINE_SCRIPT = String.raw`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('js', new Date());
(function(){
  var sanitize = function(rawUrl) {
    if (typeof rawUrl !== 'string' || rawUrl === '') return rawUrl;

    var url;
    try {
      url = new URL(rawUrl);
    } catch (error) {
      return rawUrl;
    }

    var sensitiveParams = { session_id: true, payment_id: true, recipientemail: true };
    var keys = Array.from(url.searchParams.keys());
    for (var index = 0; index < keys.length; index += 1) {
      if (sensitiveParams[String(keys[index]).toLowerCase()]) {
        url.searchParams.delete(keys[index]);
      }
    }

    var segments = url.pathname.split('/');
    if (segments[1] === 'reveal' && segments[2]) {
      var segment = segments[2];
      try {
        segment = decodeURIComponent(segment);
      } catch (error) {
        // Keep the raw segment when it cannot be decoded.
      }
      if (/^(?:cs_|pi_)/i.test(segment)) {
        url.pathname = '/reveal';
      }
    }

    return url.toString();
  };
  var locationUrl = sanitize(window.location.href);
  if (locationUrl !== window.location.href) {
    gtag('set', 'page_location', locationUrl);
  }
  var referrer = document.referrer || '';
  var referrerUrl = sanitize(referrer);
  if (referrer && referrerUrl !== referrer) {
    gtag('set', 'page_referrer', referrerUrl);
  }
})();`;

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
    inlineScript: `${GOOGLE_ANALYTICS_INLINE_SCRIPT}\ngtag('config', '${measurementId}');`,
  };
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidGoogleAnalyticsMeasurementId(value) {
  return (
    typeof value === 'string' && GA4_MEASUREMENT_ID_PATTERN.test(value.trim())
  );
}
