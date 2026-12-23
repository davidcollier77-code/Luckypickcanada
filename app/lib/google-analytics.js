/**
 * Google Analytics 4 configuration helpers.
 *
 * The existing GA4 property records client-side navigations through its
 * Enhanced Measurement "Page changes based on browser history events" setting.
 * The root layout therefore renders one loader and one `gtag('config', ...)`
 * call. Do not add a manual route-change page-view event here: with the
 * property's history tracking enabled, that would record each navigation twice.
 */
const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/;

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
gtag('config', '${measurementId}');`,
  };
}
