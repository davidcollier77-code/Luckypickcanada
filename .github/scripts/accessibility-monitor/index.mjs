#!/usr/bin/env node
/**
 * Weekly live-site accessibility monitor.
 *
 * Discovers the public page inventory, scans it with the repository's existing
 * Playwright/axe tooling, writes a detailed report artifact, and keeps one
 * ongoing GitHub issue in sync with new, still-open and resolved findings.
 *
 * Run from the repository root:
 *   node .github/scripts/accessibility-monitor/index.mjs
 *   node .github/scripts/accessibility-monitor/index.mjs --no-issue-sync --output /tmp/a11y
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  COVERAGE_LIMITATIONS,
  PRODUCTION_ORIGIN,
  TRACKING_ISSUE_TITLE,
  buildScanMatrix,
  mergePageInventory,
  parseSitemapLocations,
} from './pages.mjs';
import {
  collectFindings,
  diffFindings,
  pageKey,
  parseState,
  renderIssueBody,
  renderNewFindingsComment,
  renderReportMarkdown,
  isCleanScan,
  renderResolvedComment,
  renderStepSummary,
  serializeState,
  summarize,
} from './findings.mjs';
import { scanPageInventory } from './scan.mjs';
import { createGitHubClient } from './github.mjs';

const USAGE = `Weekly live-site accessibility monitor

Options:
  --origin <url>          Site to scan (default: ${PRODUCTION_ORIGIN})
  --output <directory>    Report directory (default: accessibility-report)
  --no-issue-sync         Do not read or update the GitHub tracking issue
  --previous-state <file> Read the previous state from a file instead of the issue
  --help                  Show this help

Environment for issue sync: GITHUB_TOKEN, GITHUB_REPOSITORY. Optional:
GITHUB_REPOSITORY_OWNER, GITHUB_RUN_ID, GITHUB_RUN_NUMBER, GITHUB_SERVER_URL.`;

function messageOf(error) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/g, ' ').slice(0, 500);
}

function parseArguments(argv) {
  const options = {
    origin: process.env.ACCESSIBILITY_MONITOR_ORIGIN || PRODUCTION_ORIGIN,
    output: 'accessibility-report',
    issueSync: true,
    previousState: null,
    help: false,
  };

  const readValue = (index, flag, inline) => {
    if (inline !== undefined) return inline;
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value.`);
    return value;
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    const [flag, inline] = argument.includes('=')
      ? [argument.slice(0, argument.indexOf('=')), argument.slice(argument.indexOf('=') + 1)]
      : [argument, undefined];

    if (flag === '--help' || flag === '-h') {
      options.help = true;
    } else if (flag === '--origin') {
      options.origin = readValue(index, flag, inline);
      if (inline === undefined) index += 1;
    } else if (flag === '--output') {
      options.output = readValue(index, flag, inline);
      if (inline === undefined) index += 1;
    } else if (flag === '--previous-state') {
      options.previousState = readValue(index, flag, inline);
      if (inline === undefined) index += 1;
    } else if (flag === '--no-issue-sync') {
      options.issueSync = false;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  let origin;
  try {
    origin = new URL(options.origin);
  } catch {
    throw new Error(`--origin must be an absolute URL, got ${JSON.stringify(options.origin)}.`);
  }
  if (!/^https?:$/.test(origin.protocol)) {
    throw new Error('--origin must use http or https.');
  }
  options.origin = origin.origin;
  return options;
}

/** Reads sitemap.xml and merges it into the declared inventory. */
async function discoverInventory(origin) {
  try {
    const response = await fetch(new URL('/sitemap.xml', origin), {
      headers: { Accept: 'application/xml,text/xml;q=0.9,*/*;q=0.1' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const locations = parseSitemapLocations(await response.text(), origin);
    return { inventory: mergePageInventory(locations), limitation: null };
  } catch (error) {
    return {
      inventory: mergePageInventory([]),
      limitation: {
        path: '/sitemap.xml',
        reason: `Could not be read (${messageOf(error)}); the declared public page inventory was scanned instead.`,
      },
    };
  }
}

/** One scan entry for a page/viewport/state that could not be verified. */
function scanLimitation(scan) {
  const target = `${scan.route} (${scan.stateLabel}, ${scan.viewport})`;
  if (scan.status === 'failed') {
    return { path: target, reason: `Scan failed: ${scan.reason}` };
  }
  return { path: target, reason: `Interactive state not reachable this run: ${scan.reason}` };
}

async function readPreviousStateFile(file) {
  try {
    return parseState(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read --previous-state ${file}: ${messageOf(error)}`);
  }
}

function publishReport(outputDirectory, model) {
  return mkdir(outputDirectory, { recursive: true }).then(async () => {
    await writeFile(
      path.join(outputDirectory, 'report.md'),
      renderReportMarkdown(model),
      'utf8',
    );
    await writeFile(
      path.join(outputDirectory, 'report.json'),
      JSON.stringify({ ...model, summary: summarize(model) }, null, 2),
      'utf8',
    );
    await writeFile(
      path.join(outputDirectory, 'summary.md'),
      renderStepSummary(model),
      'utf8',
    );
  });
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  const repository = process.env.GITHUB_REPOSITORY ?? '';
  if (options.issueSync && !process.env.GITHUB_TOKEN) {
    throw new Error('Issue sync needs GITHUB_TOKEN; pass --no-issue-sync for a local run.');
  }
  if (options.issueSync && !repository) {
    throw new Error('Issue sync needs GITHUB_REPOSITORY; pass --no-issue-sync for a local run.');
  }

  const runId = process.env.GITHUB_RUN_ID ?? '';
  const runNumber = process.env.GITHUB_RUN_NUMBER ?? '';
  const serverUrl = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  const runUrl = repository && runId ? `${serverUrl}/${repository}/actions/runs/${runId}` : null;
  const owner = process.env.GITHUB_REPOSITORY_OWNER || repository.split('/')[0] || '';

  const { inventory, limitation } = await discoverInventory(options.origin);
  const jobs = buildScanMatrix(inventory.pages);

  // Read the tracking issue before scanning. A GitHub API failure must stop the
  // run before it can publish a report that cannot tell new findings from the
  // previously reported ones.
  let issue = null;
  let previous = { findings: [], lastRun: null };
  let client = null;
  if (options.issueSync) {
    client = createGitHubClient({ token: process.env.GITHUB_TOKEN, repository });
    issue = await client.findTrackingIssue(TRACKING_ISSUE_TITLE);
    previous = parseState(issue?.body);
  } else if (options.previousState) {
    previous = await readPreviousStateFile(options.previousState);
  }

  process.stdout.write(
    `Accessibility monitor: ${inventory.pages.length} pages, ${jobs.length} route/state/viewport scans on ${options.origin}\n`,
  );

  const scans = await scanPageInventory(jobs, {
    origin: options.origin,
    onProgress: (line) => process.stdout.write(`  ${line}\n`),
  });

  const generatedAt = new Date().toISOString();
  const scannedKeys = new Set(
    scans.filter((scan) => scan.status === 'scanned').map((scan) => pageKey(scan)),
  );
  const currentFindings = collectFindings(scans, generatedAt);
  const inventoryRoutes = new Set(inventory.pages.map((page) => page.path));

  const diff = diffFindings(previous.findings, currentFindings, scannedKeys, {
    now: generatedAt,
    inventoryRoutes,
    // A failed sitemap read yields only the declared pages. It cannot prove a
    // discovered route was removed, so those findings stay not re-verified.
    inventoryComplete: limitation === null,
  });

  const limitations = [
    ...COVERAGE_LIMITATIONS,
    ...(limitation ? [limitation] : []),
    ...scans.filter((scan) => scan.status !== 'scanned').map(scanLimitation),
  ];

  const model = {
    generatedAt,
    origin: options.origin,
    repository,
    runUrl,
    runNumber,
    pages: inventory.pages,
    scans,
    diff,
    limitations,
    issueUrl: issue?.html_url ?? null,
  };

  const totals = summarize(model);
  if (totals.scanned === 0) {
    await publishReport(options.output, model);
    throw new Error(
      `Every one of the ${scans.length} scans failed; the tracking issue was left unchanged. See ${options.output}/report.md.`,
    );
  }

  await publishReport(options.output, model);

  if (client) {
    const lastRun = {
      generatedAt,
      runUrl,
      runNumber,
      scanned: totals.scanned,
      outstanding: totals.outstanding,
    };
    const stateComment = serializeState({ findings: diff.nextState, lastRun });
    const body = renderIssueBody(model, stateComment);
    if (body.length > 65_000) {
      throw new Error(
        `The tracking issue body would be ${body.length} characters, over GitHub's 65,536 limit. Reduce the outstanding finding count before the next run.`,
      );
    }

    if (!issue) {
      if (totals.outstanding > 0) {
        const created = await client.createIssue(TRACKING_ISSUE_TITLE, body);
        issue = { ...created, state: 'open' };
        model.issueUrl = created.html_url;
        if (totals.new > 0 && owner) {
          await client.comment(created.number, renderNewFindingsComment(model, owner));
        }
        process.stdout.write(`Created tracking issue ${created.html_url}\n`);
      } else {
        process.stdout.write(
          'No outstanding findings and no tracking issue exists; no issue was created.\n',
        );
      }
    } else {
      model.issueUrl = issue.html_url;
      if (isCleanScan(totals)) {
        await client.updateIssue(issue.number, { body, state: 'closed' });
        if (issue.state === 'open') {
          await client.comment(issue.number, renderResolvedComment(model));
        }
        process.stdout.write(`Closed tracking issue ${issue.html_url}: no outstanding findings.\n`);
      } else {
        await client.updateIssue(issue.number, { body, state: 'open' });
        if (totals.new > 0) {
          await client.comment(issue.number, renderNewFindingsComment(model, owner));
          process.stdout.write(`Posted a new-findings notification on ${issue.html_url}\n`);
        }
        process.stdout.write(`Updated tracking issue ${issue.html_url}\n`);
        if (totals.outstanding === 0) {
          process.stdout.write(
            `Kept tracking issue ${issue.html_url} open: coverage was incomplete.\n`,
          );
        }
      }
    }
  }

  // The summary is written after issue sync so it can link the issue.
  await writeFile(
    path.join(options.output, 'summary.md'),
    renderStepSummary(model),
    'utf8',
  );

  const stdoutSummary = [
    '',
    `Accessibility monitor finished: ${totals.outstanding} outstanding (${totals.new} new, ${totals.existing} previously reported, ${totals.unverified} not re-verified), ${totals.resolved} resolved.`,
    `Scans: ${totals.scanned} successful, ${totals.failed} failed, ${totals.skipped} skipped.`,
    `Report: ${path.resolve(options.output, 'report.md')}`,
    model.issueUrl ? `Tracking issue: ${model.issueUrl}` : 'Tracking issue: not updated',
  ].join('\n');
  process.stdout.write(`${stdoutSummary}\n`);

  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    process.stderr.write(`Accessibility monitor failed: ${messageOf(error)}\n`);
    process.exitCode = 1;
  });
