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
 * the previous URL as the page referrer. Checkout session ids, recipient email
 * addresses and Stripe reveal ids must therefore be removed from the address bar
 * before the analytics configuration runs. The Stripe reveal id is kept in
 * private history state so a reload can recover the paid reveal, and any
 * remaining sensitive location still forces a full document navigation when
 * leaving the page.
 *
 * The inline initializer also sets Consent Mode defaults that deny advertising
 * storage, user data and personalization while granting analytics storage.
 * Current gtag.js still attempts the optional Google Ads join beacons when
 * only `allow_google_signals` is disabled; denying ad consent at the source
 * removes those beacons without changing the strict CSP or core analytics.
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
 * History-state key used to keep a masked Stripe reveal id recoverable when the
 * visitor reloads a bfcache-restored reveal history entry.
 */
export const REVEAL_RECOVERY_STATE_KEY = 'lpcRevealRecoveryId';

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
 * session to the homepage through history state, masks Stripe reveal paths to
 * `/reveal` before gtag.js can store the raw path while keeping the reveal id
 * recoverable through private history state, forces same-origin link clicks on
 * remaining sensitive URLs to use full document navigation so GA4 history
 * events cannot record them as page locations or referrers, and cleans a
 * restored sensitive address on bfcache pageshow.
 */
const SENSITIVE_URL_GUARD_SCRIPT = String.raw`(function (win) {
  if (!win || !win.location) return;

  var sensitiveNames = ['session_id', 'payment_id', 'recipientemail'];
  var revealRecoveryStateKey = 'lpcRevealRecoveryId';
  var revealIdPattern = /^(?:cs_|pi_)[A-Za-z0-9_]+$/i;
  var nativeReplaceState = win.history && win.history.replaceState;

  function isSensitiveParam(name) {
    return sensitiveNames.indexOf(String(name).toLowerCase()) !== -1;
  }

  function decodePathSegment(segment) {
    if (typeof segment !== 'string' || segment === '') return '';
    try {
      return decodeURIComponent(segment);
    } catch (error) {
      // Keep the raw segment when it cannot be decoded.
      return segment;
    }
  }

  function getSensitiveRevealId(rawPath) {
    var segments = String(rawPath || '').split('/');
    if (segments[1] !== 'reveal' || !segments[2]) return '';
    var segment = decodePathSegment(segments[2]);
    return /^(?:cs_|pi_)/i.test(segment) ? segment : '';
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

    if (getSensitiveRevealId(url.pathname)) {
      url.pathname = '/reveal';
    }

    return url.toString();
  }

  function isSensitiveLocation() {
    var path = win.location.pathname || '';
    if (getSensitiveRevealId(path)) return true;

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

    if (
      nextUrl.pathname === '/reveal' &&
      currentState &&
      typeof currentState === 'object' &&
      typeof currentState[revealRecoveryStateKey] === 'string' &&
      revealIdPattern.test(currentState[revealRecoveryStateKey]) &&
      typeof win.location.replace === 'function'
    ) {
      win.location.replace(
        '/reveal/' + encodeURIComponent(currentState[revealRecoveryStateKey]),
      );
      return;
    }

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

    // Mask the Stripe reveal path before hydration and analytics load so
    // gtag.js never stores the raw reveal URL as its previous location. The
    // reveal id stays recoverable through private history state on reload.
    var revealId = getSensitiveRevealId(nextUrl.pathname);
    if (revealId) {
      nextState = nextState || {};
      nextState[revealRecoveryStateKey] = revealId;
      nextUrl.pathname = '/reveal';
      stateChanged = true;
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
          var nextState = win.history ? win.history.state : null;
          var revealId = getSensitiveRevealId(win.location.pathname || '');
          if (revealId) {
            var recoveryState =
              nextState && typeof nextState === 'object'
                ? Object.assign({}, nextState)
                : {};
            recoveryState[revealRecoveryStateKey] = revealId;
            nextState = recoveryState;
          }
          replaceCurrentUrl(nextState, cleanUrl);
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
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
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

    var sensitiveNames = ['session_id', 'payment_id', 'recipientemail'];
    var keys = Array.from(url.searchParams.keys());
    for (var index = 0; index < keys.length; index += 1) {
      if (sensitiveNames.indexOf(String(keys[index]).toLowerCase()) !== -1) {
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
