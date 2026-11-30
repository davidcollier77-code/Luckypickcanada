/**
 * Live-site page inventory for the weekly accessibility monitor.
 *
 * The canonically declared pages below are always scanned. `sitemap.xml` is
 * merged on top of them so a page added to the sitemap is covered without a
 * code change, and an unexpected sitemap URL is never silently ignored.
 *
 * Everything that is deliberately not scanned is listed in
 * `COVERAGE_LIMITATIONS` with the reason, and that list is published in the
 * report and in the tracking issue. Nothing is dropped silently.
 */

export const PRODUCTION_ORIGIN = 'https://luckypickcanada.ca';

/** Title of the single ongoing tracking issue. */
export const TRACKING_ISSUE_TITLE = 'Accessibility monitoring — live site findings';

/**
 * WCAG 2.2 Level A and AA tags, the same set the pull-request accessibility
 * suite uses (tests/visual/mobile-accessibility.spec.ts). No rule is disabled.
 */
export const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * The only third-party element excluded, and only the element itself.
 *
 * Cloudflare Turnstile renders its challenge inside a cross-origin document
 * this site cannot modify, so a finding inside it could never be fixed here.
 * The pull-request accessibility suite documents and applies the same
 * exclusion.
 */
export const THIRD_PARTY_EXCLUSIONS = ['iframe[src*="challenges.cloudflare.com"]'];

/** Layouts scanned for every page. */
export const VIEWPORTS = [
  {
    name: 'desktop',
    viewport: { width: 1440, height: 900 },
    isMobile: false,
    hasTouch: false,
  },
  {
    name: 'mobile-390',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  },
];

/**
 * Every public page the repository serves, including pages that are not in
 * sitemap.xml (the legal pages, the embeddable meter widget and one
 * representative share link for the dynamic reveal route).
 */
export const PUBLIC_PAGES = [
  { path: '/', label: 'Homepage' },
  { path: '/reveal', label: 'Daily card reveal' },
  { path: '/crystal-ball', label: 'Crystal Ball' },
  { path: '/map', label: 'Lucky Community Stories map' },
  { path: '/lucky-meter', label: 'Lucky Meter' },
  { path: '/about', label: 'About' },
  { path: '/privacy', label: 'Privacy policy' },
  { path: '/terms', label: 'Terms of use' },
  { path: '/widget/daily-meter', label: 'Daily meter embed widget' },
  {
    path: '/reveal/accessibility-monitor-sample',
    label: 'Daily card reveal for a representative share link',
  },
];

/**
 * Non-destructive interactive states worth scanning.
 *
 * Each state is reached with ordinary visitor actions on a freshly loaded
 * page, so no data is written and no allowance is consumed. States that mutate
 * server state, spend an allowance or depend on a third-party challenge are
 * listed in `COVERAGE_LIMITATIONS` instead.
 */
export const INTERACTIVE_STATES = [
  {
    id: 'faq-open',
    path: '/',
    label: 'First FAQ answer expanded',
    optional: false,
    steps: [
      { action: 'click', selector: '#faq-btn-0' },
      { action: 'waitFor', selector: '#faq-answer-0:not([hidden])' },
    ],
  },
  {
    id: 'province-panel',
    path: '/map',
    label: 'Province story panel after choosing another province',
    optional: true,
    steps: [
      { action: 'click', selector: 'button.province-marker[data-province]:not(.is-active)' },
      { action: 'waitFor', selector: '.map-province-details' },
    ],
  },
  {
    id: 'story-form',
    path: '/map',
    label: 'Community story submission form open',
    optional: true,
    steps: [
      { action: 'click', selector: 'main button:has-text("Share your lucky story")' },
      { action: 'waitFor', selector: '#story-form-title' },
    ],
  },
];

/**
 * Public pages and states that are deliberately outside the scan, with the
 * reason. The reasons are verified against the production site and the
 * application routes; they are not guesses.
 */
export const COVERAGE_LIMITATIONS = [
  { path: '/stories', reason: 'Permanent 308 redirect to /map; /map is scanned.' },
  {
    path: '/lucky-map-of-canada',
    reason: 'Permanent 308 redirect to /map; /map is scanned.',
  },
  {
    path: '/where-luck-has-been-found-in-canada',
    reason: 'Permanent 308 redirect to /map; /map is scanned.',
  },
  {
    path: '/crystal-ball/preview',
    reason: 'Development-only route; the production deployment answers 404.',
  },
  {
    path: '/workbench/creative',
    reason: 'Development-only Creative Workbench; the production deployment answers 404.',
  },
  {
    path: '/developer-tools/lucky-card-test-mode',
    reason: 'Local developer tooling, not a deployed page; production answers 404.',
  },
  {
    path: '/admin/suggestions',
    reason: 'Token-protected JSON API route, not a visitor page.',
  },
  { path: '/api/*', reason: 'JSON API endpoints, not visitor pages.' },
  {
    path: '/reveal/[revealId]',
    reason: 'Unbounded dynamic route; one representative share link is scanned instead.',
  },
  {
    path: 'Crystal Ball reading',
    reason:
      'Revealing a reading spends the visitor’s daily allowance and calls the Oracle API, so only the initial state is scanned.',
  },
  {
    path: 'Lucky Meter start animation',
    reason:
      'The post-start cinematic reading runs for several seconds with WebGL and audio, so only the arrival state is scanned.',
  },
  {
    path: 'Checkout and payment dialog',
    reason:
      'The Stripe checkout flow requires a live payment session and is excluded from automated scanning.',
  },
  {
    path: 'Turnstile-protected submissions',
    reason:
      'Form submission and error states depend on a Cloudflare Turnstile challenge that automation cannot complete; the Turnstile frame itself is excluded from every scan.',
  },
];

/** True when a path is documented as intentionally outside the scan. */
export function isDocumentedLimitation(pathname) {
  const normalized = normalizePath(pathname);
  return COVERAGE_LIMITATIONS.some((entry) => {
    if (entry.path.endsWith('/*')) return normalized.startsWith(entry.path.slice(0, -1));
    return entry.path === normalized;
  });
}

/** Canonical path form: decoded, leading slash, no trailing slash except root. */
export function normalizePath(pathname) {
  let value;
  try {
    value = decodeURIComponent(String(pathname));
  } catch {
    value = String(pathname);
  }
  if (!value.startsWith('/')) value = `/${value}`;
  value = value.replace(/\/{2,}/g, '/');
  if (value.length > 1) value = value.replace(/\/+$/, '');
  return value === '' ? '/' : value;
}

// Sitemap text is XML-escaped once. Decoding every entity in a single pass
// keeps an escaped ampersand from being unescaped twice (`&amp;lt;` stays the
// literal text `&lt;`), which CodeQL reports as js/double-escaping when the
// replacements run in sequence.
const SITEMAP_ENTITIES = new Map([
  ['amp', '&'],
  ['apos', "'"],
  ['gt', '>'],
  ['lt', '<'],
  ['quot', '"'],
  ['#39', "'"],
  ['#x27', "'"],
]);

function decodeSitemapText(value) {
  return String(value).replace(/&([a-z]+|#\d+|#x[0-9a-f]+);/gi, (entity, name) => {
    return SITEMAP_ENTITIES.get(name.toLowerCase()) ?? entity;
  });
}

/** Extracts same-origin paths from a sitemap document. */
export function parseSitemapLocations(xml, origin = PRODUCTION_ORIGIN) {
  const originUrl = new URL(origin);
  const locations = [];
  const seen = new Set();
  const pattern = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;

  for (const match of String(xml).matchAll(pattern)) {
    const value = decodeSitemapText(match[1]);
    let url;
    try {
      url = new URL(value, origin);
    } catch {
      continue;
    }
    if (url.origin !== originUrl.origin) continue;
    const pathname = normalizePath(url.pathname);
    if (seen.has(pathname) || isDocumentedLimitation(pathname)) continue;
    seen.add(pathname);
    locations.push(pathname);
  }

  return locations;
}

/**
 * Merges the declared inventory with sitemap discovery.
 *
 * Declared pages keep their label; a sitemap-only page is labelled as
 * discovered so the report shows where coverage came from.
 */
export function mergePageInventory(sitemapLocations = [], declared = PUBLIC_PAGES) {
  const pages = declared.map((page) => ({ ...page, discovered: false }));
  const known = new Set(pages.map((page) => page.path));
  const discovered = [];

  for (const location of sitemapLocations) {
    const pathname = normalizePath(location);
    if (known.has(pathname) || isDocumentedLimitation(pathname)) continue;
    known.add(pathname);
    const page = { path: pathname, label: 'Discovered in sitemap.xml', discovered: true };
    pages.push(page);
    discovered.push(page);
  }

  return { pages, discovered };
}

/** One scan job per page and viewport, plus one per interactive state. */
export function buildScanMatrix(pages, viewports = VIEWPORTS, states = INTERACTIVE_STATES) {
  const jobs = [];
  for (const page of pages) {
    for (const viewport of viewports) {
      jobs.push({
        route: page.path,
        label: page.label,
        state: 'default',
        stateLabel: 'Initial page state',
        viewport: viewport.name,
        viewportOptions: viewport,
        steps: [],
        optional: false,
      });
    }
    for (const state of states.filter((entry) => entry.path === page.path)) {
      for (const viewport of viewports) {
        jobs.push({
          route: page.path,
          label: page.label,
          state: state.id,
          stateLabel: state.label,
          viewport: viewport.name,
          viewportOptions: viewport,
          steps: state.steps,
          optional: state.optional === true,
        });
      }
    }
  }
  return jobs;
}

/** Absolute URL for a visitor path. */
export function routeUrl(pathname, origin = PRODUCTION_ORIGIN) {
  const base = origin.replace(/\/$/, '');
  return `${base}${pathname === '/' ? '/' : pathname}`;
}
