import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const ROUTES = ['/', '/reveal', '/crystal-ball', '/map', '/about', '/lucky-meter'];

/**
 * WCAG 2.2 Level A and AA tags.
 *
 * These tags select every axe rule that maps to an A or AA success criterion in
 * WCAG 2.0, 2.1 and 2.2, so the audit grows with axe's rule set instead of
 * pinning an arbitrary rule list. No rule is disabled: the site is corrected
 * where a rule applies.
 */
const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * The only third-party element the audit excludes, and only the element itself.
 *
 * Cloudflare Turnstile renders its challenge inside a cross-origin document the
 * site cannot modify, so a finding inside that document could never be fixed
 * here. Excluding the widget's frame keeps every rule enabled for the rest of
 * the page; no other exclusion is permitted.
 */
const THIRD_PARTY_EXCLUSIONS = ['iframe[src*="challenges.cloudflare.com"]'];

/**
 * Loads a route, tolerating the one navigation race the Next dev server owns.
 *
 * When a page compiles a server action for the first time, `next dev` sends a
 * full Fast Refresh reload to every connected page. If that reload lands while
 * Playwright is waiting for the document navigation, Chromium aborts the
 * navigation Playwright started and rejects `page.goto` with
 * `net::ERR_ABORTED`. The route itself is unaffected, so wait for the
 * superseding reload to settle and repeat the same document load once. Every
 * route assertion below still runs against every route.
 */
async function visit(page: Page, route: string) {
  try {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes('net::ERR_ABORTED')) throw error;
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.goto(route, { waitUntil: 'domcontentloaded' });
  }
}

test('all audited routes render one main landmark and uniquely named navigation regions', async ({ page }) => {
  for (const route of ROUTES) {
    await visit(page, route);
    await expect(page.locator('main')).toHaveCount(1);
    await expect(page.locator('main#main-content')).toHaveCount(1);
    const labels = await page.locator('nav').evaluateAll((navs) =>
      navs.map((nav) => nav.getAttribute('aria-label')?.trim() ?? ''),
    );
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every(Boolean)).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
  }
});

test('Lucky Meter begins with an H1 in the rendered heading sequence', async ({ page }) => {
  await visit(page, '/lucky-meter');
  const firstLevel = await page.locator('h1,h2,h3,h4,h5,h6').first().evaluate((heading) =>
    Number(heading.tagName.slice(1)),
  );
  expect(firstLevel).toBe(1);
});

test('skip link is keyboard-visible and moves focus to the shared main landmark', async ({ page }) => {
  await visit(page, '/map');
  await page.keyboard.press('Tab');
  const skipLink = page.locator('a.skip-link');
  await expect(skipLink).toBeFocused();

  /**
   * Reports whether the focused link has finished sliding into the viewport.
   *
   * `running` is the transition itself, read from the element's own animation
   * list. On a loaded runner the 160 ms focus transition can start or finish
   * seconds after the Tab press, so "settled" has to mean the animation ended
   * rather than a fixed window having elapsed.
   */
  const settleState = () => skipLink.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const running = element.getAnimations().some((animation) => animation.playState === 'running');
    const onScreen = rect.width > 0 && rect.height > 0 && rect.top >= 0 &&
      rect.bottom <= window.innerHeight && style.visibility !== 'hidden' && style.display !== 'none';
    return { running, onScreen };
  });

  // The link moves with a 160 ms focus transition, so wait for the settled
  // position instead of sampling a mid-animation frame. The assertion itself is
  // unchanged: the link must end up fully inside the viewport and visible.
  await expect
    .poll(async () => {
      const state = await settleState();
      return state.onScreen && !state.running;
    }, { timeout: 15_000, intervals: [50, 100, 250] })
    .toBe(true);

  const settled = await settleState();
  expect(settled.onScreen).toBe(true);
  expect(settled.running).toBe(false);
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main-content')).toBeFocused();
});

test('footer and homepage navigation targets stay at least 24px and do not overlap', async ({ page }) => {
  await visit(page, '/');
  const footer = await page.locator('footer nav a').evaluateAll((anchors) =>
    anchors.map((anchor) => {
      const rect = anchor.getBoundingClientRect();
      const before = getComputedStyle(anchor, '::before');
      return {
        width: rect.width,
        height: rect.height,
        inset: [before.top, before.right, before.bottom, before.left],
        box: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
      };
    }),
  );
  expect(footer.length).toBeGreaterThan(0);
  for (const target of footer) {
    expect(target.width).toBeGreaterThanOrEqual(24);
    expect(target.height).toBeGreaterThanOrEqual(24);
    expect(target.inset).toEqual(['0px', '0px', '0px', '0px']);
  }
  for (let i = 0; i < footer.length; i += 1) {
    for (let j = i + 1; j < footer.length; j += 1) {
      const a = footer[i].box;
      const b = footer[j].box;
      const overlaps = Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
        Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
      expect(overlaps).toBe(false);
    }
  }
  if ((page.viewportSize()?.width ?? 0) <= 620) {
    const header = await page.locator('.homepage-main-nav a').evaluateAll((anchors) =>
      anchors.map((anchor) => {
        const rect = anchor.getBoundingClientRect();
        const before = getComputedStyle(anchor, '::before');
        return { width: rect.width, height: rect.height, inset: [before.top, before.right, before.bottom, before.left] };
      }),
    );
    expect(header.length).toBeGreaterThan(0);
    for (const target of header) {
      expect(target.width).toBeGreaterThanOrEqual(24);
      expect(target.height).toBeGreaterThanOrEqual(24);
      expect(target.inset).toEqual(['0px', '0px', '0px', '0px']);
    }
  }
});

test('mobile audited routes expose no visible reading text below 12px', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 620, 'Mobile caption floor only.');
  for (const route of ROUTES) {
    await visit(page, route);
    const undersized = await page.evaluate(() => {
      const results = [];
      for (const element of document.querySelectorAll('body *')) {
        if (element.closest('[aria-hidden="true"], .sr-only')) continue;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        if (rect.width <= 0 || rect.height <= 0 || style.display === 'none' || style.visibility === 'hidden' ||
            Number(style.opacity) <= 0.05) continue;
        const directText = Array.from(element.childNodes)
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent?.replace(/\s+/g, ' ').trim() ?? '')
          .filter(Boolean)
          .join(' ');
        const fontSize = Number.parseFloat(style.fontSize);
        if (directText && fontSize < 12) results.push({ fontSize, tag: element.tagName.toLowerCase(), text: directText.slice(0, 60) });
      }
      return results;
    });
    expect(undersized, 'Visible text below 12px on ' + route + ': ' + JSON.stringify(undersized)).toEqual([]);
  }
});

test('keyboard focus walk visits each map control once and every visited control has a visible ring', async ({ page }) => {
  test.setTimeout(45_000);
  await visit(page, '/map');
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  const seen = new Set();
  let visited = 0;
  for (let i = 0; i < 100; i += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement;
      if (!(element instanceof HTMLElement) || element === document.body) return null;
      const candidates = Array.from(document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
      ));
      const index = candidates.indexOf(element);
      if (index < 0) return null;
      const style = getComputedStyle(element);
      return {
        index,
        visibleRing: style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0,
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    if (!focused || seen.has(focused.index)) break;
    seen.add(focused.index);
    visited += 1;
    expect(focused.visibleRing, 'Focus stop ' + focused.index + ' has no visible ring (' +
      focused.outlineStyle + ' ' + focused.outlineWidth + ')').toBe(true);
  }
  expect(visited).toBeGreaterThan(0);
});

type AxeScan = Awaited<ReturnType<InstanceType<typeof AxeBuilder>['analyze']>>;

/**
 * Turns one route's axe result into a message that names what to fix and where.
 *
 * A bare `toEqual([])` on the violations array hides which route failed, which
 * rule fired and which element is responsible. Every field an implementer needs
 * is included: route, project, rule id, impact, help text, affected element
 * targets, axe's own failure summary and the rule's documented guidance URL.
 */
function describeViolations(
  project: string,
  route: string,
  violations: AxeScan['violations'],
): string {
  const lines = [
    `${violations.length} WCAG 2.2 A/AA violation(s) on ${route} [${project} project]`,
  ];
  for (const violation of violations) {
    lines.push(
      `  • ${violation.id} — ${violation.impact ?? 'unknown'} impact: ${violation.help}`,
      `    Affected: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
      `    Detail: ${violation.nodes.map((node) => node.failureSummary ?? '').filter(Boolean).join(' | ')}`,
      `    Fix: ${violation.description}`,
      `    Guidance: ${violation.helpUrl}`,
    );
  }
  return lines.join('\n');
}

expect(ROUTES.length).toBeGreaterThan(0);

for (const route of ROUTES) {
  test(`audited route ${route} has no automatically detectable WCAG 2.2 A/AA violations`, async ({ page }, testInfo) => {
    // A dev-mode route compile plus one axe injection and scan.
    test.setTimeout(180_000);
    await visit(page, route);
    let audit = new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS);
    for (const selector of THIRD_PARTY_EXCLUSIONS) audit = audit.exclude(selector);
    const results = await audit.analyze();
    expect(
      results.violations,
      describeViolations(testInfo.project.name, route, results.violations),
    ).toEqual([]);
  });
}
