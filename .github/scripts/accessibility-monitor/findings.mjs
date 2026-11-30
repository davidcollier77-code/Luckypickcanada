/**
 * Finding identity, scan-to-scan comparison and report rendering.
 *
 * These functions are deliberately free of Playwright and GitHub imports so
 * the comparison rules and every published document can be unit-tested without
 * a browser or a network call.
 */

import { createHash } from 'node:crypto';

export const SEVERITY_ORDER = ['critical', 'serious', 'moderate', 'minor', 'unknown'];
export const STATE_MARKER = 'accessibility-monitor:state:v1';

/** Rank used to sort findings by severity. */
export function severityRank(impact) {
  const index = SEVERITY_ORDER.indexOf(impact);
  return index === -1 ? SEVERITY_ORDER.length - 1 : index;
}

/**
 * Normalises one axe target selector.
 *
 * `:nth-child()` is removed only from the identity so inserting an element
 * above another cannot turn one unchanged violation into a resolved finding
 * plus a new one. The original selector is still reported.
 */
export function normalizeSelector(selector) {
  return String(selector)
    .replace(/:nth-child\(\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTargets(targets) {
  const list = Array.isArray(targets) ? targets : [targets];
  return list.map(normalizeSelector).filter(Boolean);
}

/** Stable identity for one route/state/viewport combination. */
export function pageKey({ route, state = 'default', viewport }) {
  return `${route}|${state}|${viewport}`;
}

/** Stable identity for one violation on one element. */
export function findingFingerprint({ route, state = 'default', viewport, rule, targets }) {
  const payload = [
    route,
    state,
    viewport,
    rule,
    normalizeTargets(targets).join(' '),
  ].join('|');
  return createHash('sha256').update(payload).digest('hex').slice(0, 20);
}

function truncate(value, limit) {
  const text = String(value ?? '');
  return text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;
}

function wcagTags(tags) {
  return (Array.isArray(tags) ? tags : []).filter((tag) => /^wcag/i.test(tag));
}

/**
 * Flattens successful scans into one finding per violated element.
 *
 * One finding per element keeps resolution tracking precise: fixing one node
 * of a multi-node rule resolves that finding without hiding the rest.
 */
export function collectFindings(scans, now) {
  const findings = [];
  const seen = new Set();

  for (const scan of scans) {
    if (scan.status !== 'scanned') continue;
    for (const violation of scan.violations ?? []) {
      for (const node of violation.nodes ?? []) {
        const targets = node.target ?? [];
        const fingerprint = findingFingerprint({
          route: scan.route,
          state: scan.state,
          viewport: scan.viewport,
          rule: violation.id,
          targets,
        });
        if (seen.has(fingerprint)) continue;
        seen.add(fingerprint);
        findings.push({
          fingerprint,
          route: scan.route,
          state: scan.state,
          viewport: scan.viewport,
          rule: violation.id,
          impact: violation.impact ?? 'unknown',
          help: violation.help ?? '',
          description: violation.description ?? '',
          helpUrl: violation.helpUrl ?? '',
          wcag: wcagTags(violation.tags),
          targets: Array.isArray(targets) ? targets : [targets],
          html: truncate(node.html, 400),
          failureSummary: truncate(node.failureSummary, 800),
          firstSeen: now,
          lastSeen: now,
        });
      }
    }
  }

  return sortFindings(findings);
}

export function sortFindings(findings) {
  return [...findings].sort((a, b) => {
    const severity = severityRank(a.impact) - severityRank(b.impact);
    if (severity !== 0) return severity;
    return (
      a.route.localeCompare(b.route) ||
      a.state.localeCompare(b.state) ||
      a.viewport.localeCompare(b.viewport) ||
      a.rule.localeCompare(b.rule) ||
      String(a.targets?.join(' ')).localeCompare(String(b.targets?.join(' ')))
    );
  });
}

/**
 * Compares this scan with the findings reported by the previous one.
 *
 * A page that could not be scanned this run keeps its previous findings, so a
 * transient failure can never look like a fix. A page that has left the
 * inventory entirely is treated as resolved, because it can no longer be
 * reported every week.
 */
export function diffFindings(
  previousFindings,
  currentFindings,
  scannedKeys,
  { now, inventoryRoutes } = {},
) {
  const resolvedAt = now ?? new Date().toISOString();
  const previous = Array.isArray(previousFindings) ? previousFindings : [];
  const previousByFingerprint = new Map(
    previous.filter((finding) => finding?.fingerprint).map((finding) => [
      finding.fingerprint,
      finding,
    ]),
  );
  const currentFingerprints = new Set(currentFindings.map((finding) => finding.fingerprint));

  const created = [];
  const existing = [];
  for (const finding of currentFindings) {
    const prior = previousByFingerprint.get(finding.fingerprint);
    if (prior) {
      existing.push({
        ...finding,
        firstSeen: prior.firstSeen ?? finding.firstSeen,
        lastSeen: resolvedAt,
      });
    } else {
      created.push({ ...finding, firstSeen: finding.firstSeen ?? resolvedAt, lastSeen: resolvedAt });
    }
  }

  const routes = inventoryRoutes instanceof Set ? inventoryRoutes : null;
  const resolved = previous.filter((finding) => {
    if (!finding?.fingerprint) return false;
    const routeGone = routes ? !routes.has(finding.route) : false;
    if (routeGone) return true;
    return scannedKeys.has(pageKey(finding)) && !currentFingerprints.has(finding.fingerprint);
  });
  const unverified = previous.filter(
    (finding) =>
      finding?.fingerprint &&
      (!routes || routes.has(finding.route)) &&
      !scannedKeys.has(pageKey(finding)),
  );

  return {
    new: sortFindings(created),
    existing: sortFindings(existing),
    resolved: sortFindings(resolved),
    unverified: sortFindings(unverified),
    nextState: sortFindings([...created, ...existing, ...unverified]).map(toStateEntry),
  };
}

/** Compact representation kept between scans in the tracking issue. */
export function toStateEntry(finding) {
  return {
    fingerprint: finding.fingerprint,
    route: finding.route,
    state: finding.state,
    viewport: finding.viewport,
    rule: finding.rule,
    impact: finding.impact,
    help: finding.help,
    helpUrl: finding.helpUrl,
    targets: finding.targets,
    firstSeen: finding.firstSeen,
    lastSeen: finding.lastSeen,
  };
}

/** Reads the hidden state block from a tracking-issue body. */
export function parseState(body) {
  const empty = { version: 1, findings: [], lastRun: null };
  if (!body) return empty;

  const text = String(body);
  const marker = new RegExp(`<!--\\s*${STATE_MARKER}\\s*([\\s\\S]*?)-->`);
  const match = marker.exec(text);
  const serialized = match ? match[1].trim() : text.trim();
  if (!serialized.startsWith('{')) return empty;

  try {
    const parsed = JSON.parse(serialized);
    if (!parsed || typeof parsed !== 'object') return empty;
    const findings = Array.isArray(parsed.findings)
      ? parsed.findings.filter((finding) => finding && typeof finding.fingerprint === 'string')
      : [];
    return {
      version: 1,
      findings,
      lastRun: typeof parsed.lastRun === 'object' && parsed.lastRun ? parsed.lastRun : null,
    };
  } catch {
    return empty;
  }
}

/** Serialises the state as the hidden comment embedded in the issue body. */
export function serializeState({ findings, lastRun }) {
  const payload = { version: 1, lastRun: lastRun ?? null, findings: findings ?? [] };
  return `<!-- ${STATE_MARKER}\n${JSON.stringify(payload)}\n-->`;
}

function formatCount(value, singular, plural = `${singular}s`) {
  return `${value} ${value === 1 ? singular : plural}`;
}

export function summarize(model) {
  const bySeverity = Object.fromEntries(SEVERITY_ORDER.map((impact) => [impact, 0]));
  for (const finding of [...model.diff.new, ...model.diff.existing, ...model.diff.unverified]) {
    bySeverity[finding.impact] = (bySeverity[finding.impact] ?? 0) + 1;
  }
  const outstanding =
    model.diff.new.length + model.diff.existing.length + model.diff.unverified.length;
  return {
    outstanding,
    bySeverity,
    scanned: model.scans.filter((scan) => scan.status === 'scanned').length,
    failed: model.scans.filter((scan) => scan.status === 'failed').length,
    skipped: model.scans.filter((scan) => scan.status === 'skipped').length,
    pages: model.pages.length,
    new: model.diff.new.length,
    existing: model.diff.existing.length,
    resolved: model.diff.resolved.length,
    unverified: model.diff.unverified.length,
  };
}

function findingLines(findings, { includeHtml = false } = {}) {
  const lines = [];
  for (const finding of findings) {
    lines.push(
      `- **${finding.impact}** \`${finding.rule}\` (${finding.wcag?.length ? finding.wcag.join(', ') : 'WCAG A/AA'}) — \`${finding.route}\` (${finding.state}, ${finding.viewport})`,
      `  - Affected element: \`${(finding.targets ?? []).join('`, `')}\``,
    );
    if (finding.failureSummary) lines.push(`  - Detail: ${finding.failureSummary}`);
    lines.push(
      `  - Recommended correction: ${finding.description || finding.help}`,
      `  - Guidance: ${finding.helpUrl}`,
    );
    if (includeHtml && finding.html) lines.push(`  - Rendered HTML: \`${finding.html}\``);
    lines.push(
      `  - First seen: ${finding.firstSeen}${finding.lastSeen ? ` · Last seen: ${finding.lastSeen}` : ''}`,
    );
    lines.push('');
  }
  return lines;
}

function pageTable(model) {
  const lines = [
    '| Page | State | Viewport | Result |',
    '| --- | --- | --- | --- |',
  ];
  for (const scan of model.scans) {
    let result;
    if (scan.status === 'scanned') {
      const count = scan.violations?.length ?? 0;
      result = count === 0 ? `Clean (${scan.durationMs} ms)` : `${count} finding(s) (${scan.durationMs} ms)`;
    } else {
      result = `${scan.status}${scan.reason ? ` — ${scan.reason}` : ''}`;
    }
    lines.push(
      `| \`${scan.route}\` | ${scan.stateLabel} | ${scan.viewport} | ${result} |`,
    );
  }
  return lines;
}

function limitationLines(model) {
  return model.limitations.map((entry) => `- \`${entry.path}\` — ${entry.reason}`);
}

/** Full human-readable report published as a workflow artifact. */
export function renderReportMarkdown(model) {
  const totals = summarize(model);
  const lines = [
    `# Accessibility monitoring report — ${model.generatedAt}`,
    '',
    `- **Site:** ${model.origin}`,
    `- **Repository:** ${model.repository || 'unknown'}`,
    `- **Workflow run:** ${model.runUrl ?? 'local run'}`,
    `- **Checks:** axe-core WCAG 2.2 Level A/AA rules, no rule disabled; the only exclusion is the Cloudflare Turnstile frame.`,
    `- **Layouts:** ${[...new Set(model.scans.map((scan) => scan.viewport))].join(', ')}`,
    `- **Coverage:** ${totals.pages} public pages, ${totals.scanned} successful route/state/viewport scans.`,
    '',
    '## Summary',
    '',
    `- **${formatCount(totals.outstanding, 'outstanding finding')}** — ${totals.new} new, ${totals.existing} previously reported, ${totals.unverified} not re-verified this run.`,
    `- **${formatCount(totals.resolved, 'finding')}** resolved since the previous scan.`,
    `- Severity of outstanding findings: ${SEVERITY_ORDER.map((impact) => `${impact} ${totals.bySeverity[impact] ?? 0}`).join(', ')}.`,
    `- Scans: ${totals.scanned} successful, ${totals.failed} failed, ${totals.skipped} skipped.`,
    '',
    '## New findings',
    '',
    ...(totals.new ? findingLines(model.diff.new, { includeHtml: true }) : ['None.', '']),
    '## Previously reported and still present',
    '',
    ...(totals.existing ? findingLines(model.diff.existing) : ['None.', '']),
    '## Not re-verified this run',
    '',
    ...(totals.unverified
      ? [
          'These findings were reported previously and the page could not be scanned this run. They stay open until a scan verifies a fix.',
          '',
          ...findingLines(model.diff.unverified),
        ]
      : ['None.', '']),
    '## Resolved since the previous scan',
    '',
    ...(totals.resolved ? findingLines(model.diff.resolved) : ['None.', '']),
    '## Pages scanned',
    '',
    ...pageTable(model),
    '',
    '## Not scanned — documented coverage limitations',
    '',
    ...limitationLines(model),
    '',
    '## Notes',
    '',
    '- This monitor never changes website code and never opens an implementation pull request. Findings need review and approval before any corrective work begins.',
    '- The weekly run is independent of pull-request verification; the accessibility checks introduced in PR #2085 are unchanged.',
  ];
  return `${lines.join('\n')}\n`;
}

/** Concise tracking-issue body, including the hidden state block. */
export function renderIssueBody(model, stateComment) {
  const totals = summarize(model);
  const status =
    totals.outstanding === 0
      ? '✅ No outstanding accessibility findings.'
      : `${formatCount(totals.outstanding, 'outstanding accessibility finding')} — ${totals.new} new, ${totals.existing} previously reported, ${totals.unverified} not re-verified this run.`;
  const reportLink = model.runUrl
    ? `[workflow run ${model.runNumber ?? ''}](${model.runUrl}) — artifact \`accessibility-monitor-report-${model.runNumber ?? 'latest'}\``
    : 'local run (no workflow artifact)';
  const lines = [
    stateComment,
    '',
    '# Accessibility monitoring — live site findings',
    '',
    `**Status:** ${status}`,
    '',
    `**Last scan:** ${model.generatedAt} · **Site:** ${model.origin} · **Full report:** ${reportLink}`,
    '',
    `Automated axe-core WCAG 2.2 A/AA checks across ${totals.pages} public pages, ${[...new Set(model.scans.map((scan) => scan.viewport))].join(' and ')} layouts, and the documented interactive states. No rule is disabled; the only exclusion is the Cloudflare Turnstile frame.`,
    '',
    '## New findings',
    '',
    ...(totals.new ? findingLines(model.diff.new) : ['None.', '']),
    '## Previously reported and still present',
    '',
    ...(totals.existing
      ? findingLines(
          totals.existing > 30 ? model.diff.existing.slice(0, 30) : model.diff.existing,
        )
      : ['None.', '']),
    ...(totals.existing > 30
      ? [`_${totals.existing - 30} more previously reported finding(s) are listed in the full report artifact._`, '']
      : []),
    '## Resolved since the previous scan',
    '',
    ...(totals.resolved ? findingLines(model.diff.resolved) : ['None.', '']),
    '## Not re-verified this run',
    '',
    ...(totals.unverified ? findingLines(model.diff.unverified) : ['None.', '']),
    '## Coverage',
    '',
    `${totals.scanned} successful scans, ${totals.failed} failed, ${totals.skipped} skipped. The full page-by-page table is in the report artifact.`,
    '',
    '### Not scanned — documented limitations',
    '',
    ...limitationLines(model),
    '',
    '---',
    '',
    'This issue is maintained by the weekly **Accessibility Monitor** workflow. Findings are for review and approval; the monitor does not change website code or open pull requests.',
  ];
  return `${lines.join('\n')}\n`;
}

/** GitHub Actions job summary — a concise run summary. */
export function renderStepSummary(model) {
  const totals = summarize(model);
  const status = totals.outstanding === 0 ? '✅ No outstanding findings' : `⚠️ ${totals.outstanding} outstanding`;
  const lines = [
    `## Accessibility monitor — ${status}`,
    '',
    `- New: ${totals.new} · Previously reported: ${totals.existing} · Resolved: ${totals.resolved} · Not re-verified: ${totals.unverified}`,
    `- Scans: ${totals.scanned} successful, ${totals.failed} failed, ${totals.skipped} skipped across ${totals.pages} pages.`,
    `- Severity: ${SEVERITY_ORDER.map((impact) => `${impact} ${totals.bySeverity[impact] ?? 0}`).join(', ')}.`,
  ];
  if (model.issueUrl) lines.push(`- Tracking issue: ${model.issueUrl}`);
  if (model.runUrl) lines.push(`- Report artifact: \`accessibility-monitor-report-${model.runNumber ?? 'latest'}\``);
  lines.push(
    '',
    'The full report is uploaded as a workflow artifact. The monitor does not modify website code or open implementation pull requests.',
  );
  return `${lines.join('\n')}\n`;
}

/** Notification comment posted only when new findings appear. */
export function renderNewFindingsComment(model, owner) {
  const totals = summarize(model);
  const mention = owner ? `@${owner} ` : '';
  const lines = [
    `${mention}the weekly accessibility monitor found **${formatCount(totals.new, 'new finding')}** on ${model.origin}.`,
    '',
    `The tracking issue has the details; the full report is the \`accessibility-monitor-report-${model.runNumber ?? 'latest'}\` artifact${model.runUrl ? ` from [run ${model.runNumber ?? ''}](${model.runUrl})` : ''}.`,
    '',
    'Findings need review and approval before any corrective work begins.',
  ];
  return `${lines.join('\n')}\n`;
}

export function renderResolvedComment(model) {
  const totals = summarize(model);
  return [
    `✅ All previously reported accessibility findings are resolved. This scan of ${model.origin} found no outstanding WCAG 2.2 A/AA violations across ${totals.scanned} route/state/viewport scans.`,
    '',
    'The issue is closed. It reopens automatically if a later scan reports new findings.',
  ].join('\n');
}
