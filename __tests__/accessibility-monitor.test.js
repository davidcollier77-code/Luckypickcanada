import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  COVERAGE_LIMITATIONS,
  INTERACTIVE_STATES,
  PRODUCTION_ORIGIN,
  PUBLIC_PAGES,
  THIRD_PARTY_EXCLUSIONS,
  WCAG_22_AA_TAGS,
  buildScanMatrix,
  mergePageInventory,
  normalizePath,
  parseSitemapLocations,
} from '../.github/scripts/accessibility-monitor/pages.mjs';
import {
  collectFindings,
  diffFindings,
  findingFingerprint,
  normalizeSelector,
  pageKey,
  parseState,
  renderIssueBody,
  renderNewFindingsComment,
  renderReportMarkdown,
  renderResolvedComment,
  renderStepSummary,
  serializeState,
  summarize,
} from '../.github/scripts/accessibility-monitor/findings.mjs';
import { scanPageInventory } from '../.github/scripts/accessibility-monitor/scan.mjs';

const scannerMocks = vi.hoisted(() => ({
  launch: vi.fn(),
  analyzePages: [],
  tagsCalls: [],
  excludeCalls: [],
  analyzeResult: { violations: [] },
}));

vi.mock('playwright', () => ({
  chromium: { launch: scannerMocks.launch },
}));

vi.mock('@axe-core/playwright', () => ({
  default: class MockAxeBuilder {
    constructor({ page }) {
      this.page = page;
    }

    withTags(tags) {
      scannerMocks.tagsCalls.push(tags);
      return this;
    }

    exclude(selector) {
      scannerMocks.excludeCalls.push(selector);
      return this;
    }

    async analyze() {
      scannerMocks.analyzePages.push(this.page);
      return scannerMocks.analyzeResult;
    }
  },
}));

const NOW = '2026-12-02T09:17:00.000Z';
const SCANNER_ORIGIN = 'https://luckypickcanada.ca';
const LUCKY_METER_URL = `${SCANNER_ORIGIN}/lucky-meter`;

function makeViolation({
  id = 'color-contrast',
  impact = 'serious',
  help = 'Elements must meet minimum colour contrast',
  description = 'Ensure the contrast between foreground and background colours meets WCAG 2 AA.',
  helpUrl = 'https://dequeuniversity.com/rules/axe/4.14/color-contrast',
  tags = ['cat.color', 'wcag2aa', 'wcag143'],
  nodes = [
    {
      target: ['main p.tagline'],
      html: '<p class="tagline">Lucky every day</p>',
      failureSummary: 'Fix any of the following: contrast 2.9:1 is below 4.5:1',
    },
  ],
} = {}) {
  return { id, impact, help, description, helpUrl, tags, nodes };
}

function makeScan({
  route = '/',
  label = 'Homepage',
  state = 'default',
  stateLabel = 'Initial page state',
  viewport = 'desktop',
  status = 'scanned',
  violations = [],
  reason,
  durationMs = 1200,
} = {}) {
  return {
    route,
    label,
    state,
    stateLabel,
    viewport,
    status,
    violations,
    reason,
    durationMs,
  };
}

function makeModel({ scans = [makeScan()], diff } = {}) {
  const generatedAt = NOW;
  const current = collectFindings(scans, generatedAt);
  const scannedKeys = new Set(
    scans
      .filter((scan) => scan.status === 'scanned')
      .map((scan) => pageKey(scan)),
  );
  const computed =
    diff ??
    diffFindings([], current, scannedKeys, {
      now: generatedAt,
      inventoryRoutes: new Set(PUBLIC_PAGES.map((page) => page.path)),
    });
  return {
    generatedAt,
    origin: PRODUCTION_ORIGIN,
    repository: 'davidcollier77-code/Luckypickcanada',
    runUrl:
      'https://github.com/davidcollier77-code/Luckypickcanada/actions/runs/123',
    runNumber: '123',
    pages: PUBLIC_PAGES,
    scans,
    diff: computed,
    limitations: COVERAGE_LIMITATIONS,
    issueUrl:
      'https://github.com/davidcollier77-code/Luckypickcanada/issues/42',
  };
}

describe('page inventory', () => {
  it('parses only same-origin sitemap locations and normalises them', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset>
        <url><loc>https://luckypickcanada.ca</loc></url>
        <url><loc>https://luckypickcanada.ca/lucky-meter/</loc></url>
        <url><loc>https://luckypickcanada.ca/terms?a=1&amp;b=2</loc></url>
        <url><loc>https://example.com/elsewhere</loc></url>
        <url><loc>https://luckypickcanada.ca/crystal-ball/preview</loc></url>
      </urlset>`;

    expect(parseSitemapLocations(xml)).toEqual(['/', '/lucky-meter', '/terms']);
  });

  it('decodes sitemap entities in one pass without double-unescaping', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset>
        <url><loc>https://luckypickcanada.ca/tom&amp;jerry</loc></url>
        <url><loc>https://luckypickcanada.ca/literal&amp;lt;tag</loc></url>
        <url><loc>https://luckypickcanada.ca/quote&#39;s</loc></url>
      </urlset>`;

    expect(parseSitemapLocations(xml)).toEqual([
      '/tom&jerry',
      '/literal&lt;tag',
      "/quote's",
    ]);
  });

  it('keeps the declared label and appends sitemap-only pages once', () => {
    const { pages, discovered } = mergePageInventory([
      '/',
      '/map',
      '/new-page',
      '/new-page',
    ]);

    expect(
      pages.filter((page) => page.path === '/').map((page) => page.label),
    ).toEqual(['Homepage']);
    expect(discovered).toEqual([
      {
        path: '/new-page',
        label: 'Discovered in sitemap.xml',
        discovered: true,
      },
    ]);
    expect(pages.find((page) => page.path === '/new-page')?.discovered).toBe(
      true,
    );
    expect(pages.find((page) => page.path === '/map')?.discovered).toBe(false);
  });

  it('normalises paths without touching the root', () => {
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('about')).toBe('/about');
    expect(normalizePath('/lucky-meter///')).toBe('/lucky-meter');
    expect(normalizePath('/')).toBe('/');
  });

  it('builds a two-viewport matrix for every page plus each interactive state', () => {
    const pages = PUBLIC_PAGES;
    const jobs = buildScanMatrix(pages);

    expect(jobs).toHaveLength(pages.length * 2 + INTERACTIVE_STATES.length * 2);
    for (const page of pages) {
      const base = jobs.filter(
        (job) => job.route === page.path && job.state === 'default',
      );
      expect(base.map((job) => job.viewport).sort()).toEqual([
        'desktop',
        'mobile-390',
      ]);
      for (const job of base) expect(job.steps).toEqual([]);
    }
    for (const state of INTERACTIVE_STATES) {
      const jobsForState = jobs.filter((job) => job.state === state.id);
      expect(jobsForState).toHaveLength(2);
      for (const job of jobsForState) {
        expect(job.route).toBe(state.path);
        expect(job.steps).toEqual(state.steps);
      }
    }
  });

  it('documents every permanently unscannable page and interaction', () => {
    const documented = COVERAGE_LIMITATIONS.map((entry) => entry.path);
    for (const path of [
      '/stories',
      '/lucky-map-of-canada',
      '/where-luck-has-been-found-in-canada',
      '/crystal-ball/preview',
      '/workbench/creative',
      '/admin/suggestions',
      '/api/*',
      '/reveal/[revealId]',
    ]) {
      expect(documented).toContain(path);
    }
    for (const entry of COVERAGE_LIMITATIONS) {
      expect(entry.reason.length).toBeGreaterThan(20);
    }
  });
});

describe('finding identity', () => {
  it('ignores nth-child shifts so an unchanged violation keeps its identity', () => {
    expect(normalizeSelector('div.wrap > p:nth-child(3)')).toBe('div.wrap > p');

    const first = findingFingerprint({
      route: '/',
      viewport: 'desktop',
      rule: 'color-contrast',
      targets: ['main > p:nth-child(2)'],
    });
    const shifted = findingFingerprint({
      route: '/',
      viewport: 'desktop',
      rule: 'color-contrast',
      targets: ['main > p:nth-child(5)'],
    });
    expect(shifted).toBe(first);
  });

  it('separates findings by route, state, viewport, rule and target', () => {
    const base = {
      route: '/',
      state: 'default',
      viewport: 'desktop',
      rule: 'button-name',
      targets: ['button'],
    };
    const fingerprints = [
      findingFingerprint(base),
      findingFingerprint({ ...base, route: '/map' }),
      findingFingerprint({ ...base, state: 'faq-open' }),
      findingFingerprint({ ...base, viewport: 'mobile-390' }),
      findingFingerprint({ ...base, rule: 'label' }),
      findingFingerprint({ ...base, targets: ['a'] }),
    ];
    expect(new Set(fingerprints).size).toBe(fingerprints.length);
  });

  it('creates one finding per violated element', () => {
    const scans = [
      makeScan({
        violations: [
          makeViolation({
            nodes: [
              { target: ['#a'], html: '<a id="a">', failureSummary: 'first' },
              { target: ['#b'], html: '<b id="b">', failureSummary: 'second' },
            ],
          }),
        ],
      }),
    ];
    const findings = collectFindings(scans, NOW);
    expect(findings).toHaveLength(2);
    expect(findings.map((finding) => finding.targets[0]).sort()).toEqual([
      '#a',
      '#b',
    ]);
    expect(findings.every((finding) => finding.impact === 'serious')).toBe(
      true,
    );
    expect(findings.every((finding) => finding.wcag.includes('wcag143'))).toBe(
      true,
    );
  });

  it('keeps sibling elements that differ only by their position', () => {
    const scans = [
      makeScan({
        violations: [
          makeViolation({
            nodes: [1, 2, 3].map((position) => ({
              target: [`ul.social > li:nth-child(${position}) > a`],
              html: `<a>item ${position}</a>`,
              failureSummary: `item ${position}`,
            })),
          }),
        ],
      }),
    ];
    const findings = collectFindings(scans, NOW);

    expect(findings).toHaveLength(3);
    expect(new Set(findings.map((finding) => finding.fingerprint)).size).toBe(
      3,
    );
  });
});

describe('scan-to-scan comparison', () => {
  const previousFinding = (overrides = {}) => ({
    fingerprint: 'fp-1',
    route: '/',
    state: 'default',
    viewport: 'desktop',
    rule: 'color-contrast',
    impact: 'serious',
    help: 'contrast',
    helpUrl: 'https://example.test/rule',
    targets: ['#a'],
    firstSeen: '2026-11-25T09:00:00.000Z',
    lastSeen: '2026-11-25T09:00:00.000Z',
    ...overrides,
  });

  it('reports new, persistent, resolved and unverified findings separately', () => {
    const persistentCurrent = {
      ...previousFinding(),
      fingerprint: 'fp-1',
      firstSeen: NOW,
      lastSeen: NOW,
    };
    const created = {
      ...previousFinding(),
      fingerprint: 'fp-new',
      rule: 'button-name',
      targets: ['button.icon'],
      firstSeen: NOW,
      lastSeen: NOW,
    };

    const diff = diffFindings(
      [
        previousFinding(),
        previousFinding({ fingerprint: 'fp-fixed', targets: ['#fixed'] }),
      ],
      [persistentCurrent, created],
      new Set([pageKey({ route: '/', state: 'default', viewport: 'desktop' })]),
      { now: NOW, inventoryRoutes: new Set(['/']) },
    );

    expect(diff.new.map((finding) => finding.fingerprint)).toEqual(['fp-new']);
    expect(diff.existing.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
    expect(diff.existing[0].firstSeen).toBe('2026-11-25T09:00:00.000Z');
    expect(diff.resolved.map((finding) => finding.fingerprint)).toEqual([
      'fp-fixed',
    ]);
    expect(diff.unverified).toEqual([]);
    expect(diff.nextState.map((finding) => finding.fingerprint).sort()).toEqual(
      ['fp-1', 'fp-new'],
    );
  });

  it('keeps previous findings when a page could not be scanned', () => {
    const diff = diffFindings([previousFinding()], [], new Set(), {
      now: NOW,
      inventoryRoutes: new Set(['/']),
    });

    expect(diff.resolved).toEqual([]);
    expect(diff.unverified.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
    expect(diff.nextState.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
  });

  it('resolves findings for a page that has left the inventory', () => {
    const diff = diffFindings([previousFinding()], [], new Set(), {
      now: NOW,
      inventoryRoutes: new Set(['/map']),
    });
    expect(diff.resolved.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
    expect(diff.unverified).toEqual([]);
    expect(diff.nextState).toEqual([]);
  });

  it('keeps findings unverified when the inventory could not be read completely', () => {
    const diff = diffFindings(
      [previousFinding({ route: '/promo' })],
      [],
      new Set(),
      { now: NOW, inventoryRoutes: new Set(['/']), inventoryComplete: false },
    );

    expect(diff.resolved).toEqual([]);
    expect(diff.unverified.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
    expect(diff.nextState.map((finding) => finding.fingerprint)).toEqual([
      'fp-1',
    ]);
  });
});

describe('tracking-issue state', () => {
  it('round-trips findings through the hidden issue comment', () => {
    const findings = [
      {
        fingerprint: 'fp-1',
        route: '/',
        state: 'default',
        viewport: 'desktop',
        rule: 'color-contrast',
        impact: 'serious',
        help: 'contrast',
        helpUrl: 'https://example.test/rule',
        targets: ['#a'],
        firstSeen: NOW,
        lastSeen: NOW,
      },
    ];
    const comment = serializeState({ findings, lastRun: { generatedAt: NOW } });
    const parsed = parseState(`Intro text\n${comment}\nOutro`);

    expect(parsed.findings).toEqual(findings);
    expect(parsed.lastRun).toEqual({ generatedAt: NOW });
  });

  it('compresses the hidden state so a large finding set stays bounded', () => {
    const findings = Array.from({ length: 200 }, (_, index) => ({
      fingerprint: `fp-${index}`,
      route: '/',
      state: 'default',
      viewport: 'desktop',
      rule: 'color-contrast',
      impact: 'serious',
      help: 'Elements must meet minimum colour contrast',
      helpUrl: 'https://dequeuniversity.com/rules/axe/4.14/color-contrast',
      targets: [`#finding-${index}`],
      firstSeen: NOW,
      lastSeen: NOW,
    }));
    const state = serializeState({ findings, lastRun: { generatedAt: NOW } });

    expect(state.length).toBeLessThan(30_000);
    expect(parseState(state).findings).toHaveLength(200);
  });

  it('fails closed to an empty state for malformed or missing data', () => {
    expect(parseState('')).toEqual({ version: 1, findings: [], lastRun: null });
    expect(parseState('no marker here')).toEqual({
      version: 1,
      findings: [],
      lastRun: null,
    });
    expect(
      parseState('<!-- accessibility-monitor:state:v1 {not json} -->'),
    ).toEqual({
      version: 1,
      findings: [],
      lastRun: null,
    });
    expect(parseState('{"findings": "nope"}')).toEqual({
      version: 1,
      findings: [],
      lastRun: null,
    });
  });
});

describe('published documents', () => {
  it('names the rule, severity, WCAG criterion, element, remediation and guidance', () => {
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation()] })],
    });
    const report = renderReportMarkdown(model);

    expect(report).toContain('# Accessibility monitoring report');
    expect(report).toContain('**serious** `color-contrast` (wcag2aa, wcag143)');
    expect(report).toContain('Affected element: `main p.tagline`');
    expect(report).toContain('Recommended correction: Ensure the contrast');
    expect(report).toContain(
      'Guidance: https://dequeuniversity.com/rules/axe/4.14/color-contrast',
    );
    expect(report).toContain(
      'Rendered HTML: `<p class="tagline">Lucky every day</p>`',
    );
    expect(report).toContain('## New findings');
    expect(report).toContain('## Previously reported and still present');
    expect(report).toContain('## Resolved since the previous scan');
    expect(report).toContain(
      '## Not scanned — documented coverage limitations',
    );
    expect(report).toContain('/crystal-ball/preview');
  });

  it('counts violated elements rather than axe rules in the page table', () => {
    const nodes = [
      { target: ['#a'], html: '<a id="a">', failureSummary: 'first' },
      { target: ['#b'], html: '<b id="b">', failureSummary: 'second' },
    ];
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation({ nodes })] })],
    });

    expect(renderReportMarkdown(model)).toContain(
      '| `/` | Initial page state | desktop | 2 finding(s) (1200 ms) |',
    );
  });

  it('publishes a concise issue body with the hidden state and clear status', () => {
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation()] })],
    });
    const state = serializeState({
      findings: model.diff.nextState,
      lastRun: null,
    });
    const body = renderIssueBody(model, state);

    expect(body.startsWith('<!-- accessibility-monitor:state:v1')).toBe(true);
    expect(body).toContain('1 outstanding accessibility finding');
    expect(body).toContain('## New findings');
    expect(body).toContain('## Previously reported and still present');
    expect(body).toContain('## Resolved since the previous scan');
    expect(body).toContain('artifact `accessibility-monitor-report-123`');
    expect(parseState(body).findings).toHaveLength(1);
  });

  it('bounds the new-findings section for a large first result', () => {
    const nodes = Array.from({ length: 120 }, (_, index) => ({
      target: [`#finding-${index}`],
      html: `<a id="finding-${index}">`,
      failureSummary: `finding ${index}`,
    }));
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation({ nodes })] })],
    });
    const body = renderIssueBody(
      model,
      serializeState({ findings: model.diff.nextState, lastRun: null }),
    );

    expect(body).toContain('110 more new finding(s)');
    expect(body.length).toBeLessThan(65_000);
  });

  it('keeps the issue body bounded when every section is full', () => {
    const issueFinding = (prefix, index) => ({
      fingerprint: `${prefix}-${index}`,
      route: '/',
      state: 'default',
      viewport: 'desktop',
      rule: 'color-contrast',
      impact: 'serious',
      help: 'Contrast',
      helpUrl: 'https://example.test/rule',
      targets: [`#${prefix}-${index}`],
      firstSeen: NOW,
      lastSeen: NOW,
    });
    const section = (prefix) =>
      Array.from({ length: 30 }, (_, index) => issueFinding(prefix, index));
    const model = makeModel({
      diff: {
        new: section('new'),
        existing: section('existing'),
        resolved: section('resolved'),
        unverified: section('unverified'),
        nextState: [],
      },
    });
    const body = renderIssueBody(
      model,
      serializeState({ findings: [], lastRun: null }),
    );

    expect(body).toContain('20 more new finding(s)');
    expect(body).toContain('20 more previously reported finding(s)');
    expect(body).toContain('20 more resolved finding(s)');
    expect(body).toContain('20 more not re-verified finding(s)');
    expect(body.length).toBeLessThan(65_000);
  });

  it('states clearly when nothing is outstanding', () => {
    const model = makeModel({ scans: [makeScan()] });
    const body = renderIssueBody(
      model,
      serializeState({ findings: [], lastRun: null }),
    );

    expect(summarize(model).outstanding).toBe(0);
    expect(body).toContain('✅ No outstanding accessibility findings.');
    expect(body).toContain('## Previously reported and still present');
    expect(body).toContain('None.');
  });

  it('does not claim cleanliness when coverage is incomplete', () => {
    const model = makeModel({
      scans: [makeScan({ status: 'failed', reason: 'Navigation timeout' })],
    });
    const body = renderIssueBody(
      model,
      serializeState({ findings: [], lastRun: null }),
    );

    expect(body).not.toContain('✅ No outstanding accessibility findings.');
    expect(body).toContain('coverage was incomplete');
    expect(renderStepSummary(model)).not.toContain(
      '✅ No outstanding findings',
    );
  });

  it('writes a run summary with counts and the tracking issue', () => {
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation()] })],
    });
    const summary = renderStepSummary(model);

    expect(summary).toContain('## Accessibility monitor — ⚠️ 1 outstanding');
    expect(summary).toContain('New: 1 · Previously reported: 0 · Resolved: 0');
    expect(summary).toContain('issues/42');
  });

  it('only the notification and resolved comments mention the owner', () => {
    const model = makeModel({
      scans: [makeScan({ violations: [makeViolation()] })],
    });
    expect(renderNewFindingsComment(model, 'davidcollier77-code')).toContain(
      '@davidcollier77-code',
    );
    expect(renderResolvedComment(model)).toContain('All previously reported');
    expect(renderResolvedComment(model)).not.toContain('@');
  });
});

function makeResponse(status, url = LUCKY_METER_URL) {
  return { status: () => status, url: () => url };
}

function makeScannerPage({ goto, evaluate } = {}) {
  return {
    goto: goto ?? vi.fn(async () => makeResponse(200)),
    waitForLoadState: vi.fn(async () => {}),
    evaluate:
      evaluate ??
      vi.fn(async (callback, argument) =>
        typeof callback === 'function' ? callback(argument) : undefined,
      ),
    waitForTimeout: vi.fn(async () => {}),
    setDefaultTimeout: vi.fn(),
    locator: vi.fn(() => ({
      first: () => ({
        click: vi.fn(async () => {}),
        waitFor: vi.fn(async () => {}),
      }),
    })),
    close: vi.fn(async () => {}),
  };
}

function installScannerBrowser(page) {
  const context = {
    newPage: vi.fn(async () => page),
    close: vi.fn(async () => {}),
  };
  const browser = {
    newContext: vi.fn(async () => context),
    close: vi.fn(async () => {}),
  };
  scannerMocks.launch.mockResolvedValue(browser);
  return { browser, context };
}

function luckyMeterJob(overrides = {}) {
  return {
    route: '/lucky-meter',
    label: 'Lucky Meter',
    state: 'default',
    stateLabel: 'Initial page state',
    viewport: 'desktop',
    viewportOptions: {
      name: 'desktop',
      viewport: { width: 1440, height: 900 },
      isMobile: false,
      hasTouch: false,
    },
    steps: [],
    optional: false,
    ...overrides,
  };
}

function setNextErrorDocument(present = false) {
  document.body.replaceChildren();
  if (!present) return;
  const marker = document.createElement('div');
  marker.id = '__next_error__';
  document.body.append(marker);
}

describe('scanner navigation validation', () => {
  beforeEach(() => {
    scannerMocks.launch.mockReset();
    scannerMocks.analyzePages = [];
    scannerMocks.tagsCalls = [];
    scannerMocks.excludeCalls = [];
    scannerMocks.analyzeResult = { violations: [] };
    setNextErrorDocument(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setNextErrorDocument(false);
  });

  it('scans a normal successful page and runs axe with the existing rules and exclusion', async () => {
    scannerMocks.analyzeResult = { violations: [makeViolation()] };
    const page = makeScannerPage({
      goto: vi.fn(async () => makeResponse(200)),
    });
    installScannerBrowser(page);

    const [scan] = await scanPageInventory([luckyMeterJob()], {
      origin: SCANNER_ORIGIN,
    });

    expect(page.goto).toHaveBeenCalledTimes(1);
    expect(page.goto).toHaveBeenCalledWith(LUCKY_METER_URL, {
      waitUntil: 'load',
      timeout: 45_000,
    });
    expect(page.waitForTimeout).toHaveBeenCalledWith(250);
    expect(scannerMocks.tagsCalls).toEqual([WCAG_22_AA_TAGS]);
    expect(scannerMocks.excludeCalls).toEqual([...THIRD_PARTY_EXCLUSIONS]);
    expect(scannerMocks.analyzePages).toHaveLength(1);
    expect(scan).toMatchObject({
      route: '/lucky-meter',
      label: 'Lucky Meter',
      state: 'default',
      stateLabel: 'Initial page state',
      viewport: 'desktop',
      status: 'scanned',
    });
    expect(scan.reason).toBeUndefined();
    expect(scan.violations).toHaveLength(1);
    expect(scan.violations[0]).toMatchObject({
      id: 'color-contrast',
      impact: 'serious',
      nodes: [
        {
          target: ['main p.tagline'],
          html: '<p class="tagline">Lucky every day</p>',
          failureSummary:
            'Fix any of the following: contrast 2.9:1 is below 4.5:1',
        },
      ],
    });
  });

  it('keeps a valid redirect ending on a successful page scanned', async () => {
    const redirectedUrl = `${SCANNER_ORIGIN}/map`;
    const page = makeScannerPage({
      goto: vi.fn(async () => makeResponse(200, redirectedUrl)),
    });
    installScannerBrowser(page);
    const job = luckyMeterJob({
      route: '/stories',
      label: 'Redirected legacy path',
    });

    const [scan] = await scanPageInventory([job], { origin: SCANNER_ORIGIN });

    expect(scan.status).toBe('scanned');
    expect(scannerMocks.analyzePages).toHaveLength(1);
  });

  it.each([400, 404, 500, 503])(
    'fails a scan for HTTP %i without running interactive steps or axe',
    async (status) => {
      const page = makeScannerPage({
        goto: vi.fn(async () => makeResponse(status)),
      });
      installScannerBrowser(page);
      const job = luckyMeterJob({
        steps: [{ action: 'click', selector: '#faq-btn-0' }],
      });

      const [scan] = await scanPageInventory([job], { origin: SCANNER_ORIGIN });

      expect(scan).toMatchObject({
        route: '/lucky-meter',
        label: 'Lucky Meter',
        state: 'default',
        stateLabel: 'Initial page state',
        viewport: 'desktop',
        status: 'failed',
        violations: [],
      });
      expect(scan.reason).toContain(`HTTP ${status}`);
      expect(scan.reason).toContain(LUCKY_METER_URL);
      expect(scan.durationMs).toBeGreaterThanOrEqual(0);
      expect(page.goto).toHaveBeenCalledTimes(1);
      expect(page.locator).not.toHaveBeenCalled();
      expect(scannerMocks.analyzePages).toEqual([]);
    },
  );

  it('fails a scan for a Next.js error document even when the HTTP status is 200', async () => {
    setNextErrorDocument(true);
    const page = makeScannerPage({
      goto: vi.fn(async () => makeResponse(200)),
    });
    installScannerBrowser(page);
    const job = luckyMeterJob({
      steps: [{ action: 'click', selector: '#faq-btn-0' }],
    });

    const [scan] = await scanPageInventory([job], { origin: SCANNER_ORIGIN });

    expect(scan).toMatchObject({
      route: '/lucky-meter',
      label: 'Lucky Meter',
      state: 'default',
      stateLabel: 'Initial page state',
      viewport: 'desktop',
      status: 'failed',
      violations: [],
    });
    expect(scan.reason).toContain('Next.js error document');
    expect(scan.reason).toContain('#__next_error__');
    expect(scan.reason).toContain(LUCKY_METER_URL);
    expect(scan.durationMs).toBeGreaterThanOrEqual(0);
    expect(page.locator).not.toHaveBeenCalled();
    expect(scannerMocks.analyzePages).toEqual([]);
  });

  it('preserves the single retry and scans the final successful response', async () => {
    const goto = vi
      .fn()
      .mockRejectedValueOnce(new Error('net::ERR_ABORTED'))
      .mockResolvedValueOnce(makeResponse(200));
    const page = makeScannerPage({ goto });
    installScannerBrowser(page);

    const [scan] = await scanPageInventory([luckyMeterJob()], {
      origin: SCANNER_ORIGIN,
    });

    expect(goto).toHaveBeenCalledTimes(2);
    expect(page.waitForLoadState).toHaveBeenCalledWith('domcontentloaded');
    expect(scan.status).toBe('scanned');
    expect(scannerMocks.analyzePages).toHaveLength(1);
  });

  it('inspects the final response after a retry and fails on HTTP 500', async () => {
    const retryUrl = `${LUCKY_METER_URL}?after-retry=1`;
    const goto = vi
      .fn()
      .mockRejectedValueOnce(new Error('Timeout 45000ms exceeded'))
      .mockResolvedValueOnce(makeResponse(500, retryUrl));
    const page = makeScannerPage({ goto });
    installScannerBrowser(page);

    const [scan] = await scanPageInventory([luckyMeterJob()], {
      origin: SCANNER_ORIGIN,
    });

    expect(goto).toHaveBeenCalledTimes(2);
    expect(scan.status).toBe('failed');
    expect(scan.reason).toContain('HTTP 500');
    expect(scan.reason).toContain(retryUrl);
    expect(scan.violations).toEqual([]);
    expect(scannerMocks.analyzePages).toEqual([]);
  });

  it('does not retry a non-retryable navigation error', async () => {
    const goto = vi.fn().mockRejectedValue(new Error('Invalid navigation URL'));
    const page = makeScannerPage({ goto });
    installScannerBrowser(page);

    const [scan] = await scanPageInventory([luckyMeterJob()], {
      origin: SCANNER_ORIGIN,
    });

    expect(goto).toHaveBeenCalledTimes(1);
    expect(scan.status).toBe('failed');
    expect(scan.reason).toContain('Invalid navigation URL');
    expect(scan.violations).toEqual([]);
    expect(scannerMocks.analyzePages).toEqual([]);
  });

  it('keeps previous findings not re-verified when real scans fail', async () => {
    const previousFinding = {
      fingerprint: 'fp-lucky-meter',
      route: '/lucky-meter',
      state: 'default',
      viewport: 'desktop',
      rule: 'document-title',
      impact: 'serious',
      help: 'Documents must have a title',
      helpUrl: 'https://example.test/document-title',
      targets: ['#__next_error__'],
      firstSeen: '2026-12-09T09:17:00.000Z',
      lastSeen: '2026-12-09T09:17:00.000Z',
    };
    const failureCases = [
      { response: makeResponse(500), errorDocument: false },
      { response: makeResponse(200), errorDocument: true },
    ];

    for (const { response, errorDocument } of failureCases) {
      setNextErrorDocument(errorDocument);
      const page = makeScannerPage({ goto: vi.fn(async () => response) });
      installScannerBrowser(page);

      const scans = await scanPageInventory([luckyMeterJob()], {
        origin: SCANNER_ORIGIN,
      });
      expect(scans[0].status).toBe('failed');
      const current = collectFindings(scans, NOW);
      const scannedKeys = new Set(
        scans
          .filter((scan) => scan.status === 'scanned')
          .map((scan) => pageKey(scan)),
      );
      const diff = diffFindings([previousFinding], current, scannedKeys, {
        now: NOW,
        inventoryRoutes: new Set(['/lucky-meter']),
      });

      expect(current).toEqual([]);
      expect(diff.new).toEqual([]);
      expect(diff.resolved).toEqual([]);
      expect(diff.unverified.map((finding) => finding.fingerprint)).toEqual([
        'fp-lucky-meter',
      ]);
      expect(diff.nextState.map((finding) => finding.fingerprint)).toEqual([
        'fp-lucky-meter',
      ]);
    }
  });
});

describe('weekly workflow contract', () => {
  const workflow = readFileSync(
    join(process.cwd(), '.github/workflows/accessibility-monitor.yml'),
    'utf8',
  );
  // Comments explain the independence contract and are not executable config.
  const workflowCode = workflow
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');

  it('runs weekly on Wednesday and on manual dispatch only', () => {
    expect(workflow).toMatch(
      /on:\n {2}schedule:\n(?: {4}#.*\n)* {4}- cron: '17 9 \* \* 3'/,
    );
    expect(workflow).toContain('workflow_dispatch:');
  });

  it('is independent of pull-request verification', () => {
    expect(workflowCode).not.toMatch(
      /pull_request|pull_request_target|workflow_run/,
    );
    expect(workflowCode).not.toContain('visual-qa');
    expect(workflowCode).not.toContain('pr-verification-report');
    expect(workflowCode).not.toContain('playwright test');
  });

  it('grants only issue write access and uploads the report artifact', () => {
    expect(workflow).toMatch(
      /permissions:\n {2}contents: read\n(?: {2}#.*\n)* {2}issues: write/,
    );
    expect(workflow).toContain(
      'name: accessibility-monitor-report-${{ github.run_number }}',
    );
    // The agreed artifact policy keeps the weekly report for two weeks.
    expect(workflow).toContain('retention-days: 14');
    expect(workflow).not.toContain('retention-days: 30');
    expect(workflow).toContain(
      'node .github/scripts/accessibility-monitor/index.mjs',
    );
  });

  it('leaves job-summary publication to the workflow step', () => {
    const index = readFileSync(
      join(process.cwd(), '.github/scripts/accessibility-monitor/index.mjs'),
      'utf8',
    );
    expect(index).not.toContain('GITHUB_STEP_SUMMARY');
  });

  it('uses the repository Node.js, pnpm and Chromium setup without adding a browser', () => {
    expect(workflow).toContain("node-version: '26'");
    expect(workflow).toContain('cache-dependency-path: pnpm-lock.yaml');
    expect(workflow.indexOf('pnpm/action-setup')).toBeLessThan(
      workflow.indexOf('actions/setup-node'),
    );
    expect(workflow).toContain(
      'pnpm exec playwright install --with-deps chromium',
    );
    expect(workflow).not.toMatch(/\b(firefox|webkit)\b/i);
    expect(workflow).not.toContain('restore-keys');
  });
});
