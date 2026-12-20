import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path) => readFileSync(join(process.cwd(), path), 'utf8');

const reportWorkflow = read('.github/workflows/pr-verification-report.yml');
const reportScript = read('.github/scripts/pr_verification_report.py');
const visualQa = read('.github/workflows/visual-qa.yml');
const scopeWorkflow = read('.github/workflows/pr-scope-verification.yml');
const integrityWorkflow = read('.github/workflows/verification-integrity.yml');
const protectedWorkflow = read('.github/workflows/protected-files.yml');
const dependabot = read('.github/dependabot.yml');
const upsert = read('.github/scripts/upsert_pr_comment.sh');
const suite = read('.github/scripts/checker_suite.py');

const CATEGORY_NAMES = [
  'QA Checker',
  'PR Scope Verification',
  'Protected File Changes',
  'Verification Integrity',
  'Governance and Workflow Verification',
  'Dependency Health & Vulnerability Review',
];

describe('consolidated PR verification report', () => {
  it('publishes exactly the six top-level checker categories', () => {
    for (const name of CATEGORY_NAMES) {
      expect(reportScript).toContain(`"${name}"`);
    }
    // The category tuple is the only place the ordered names are declared.
    const block = reportScript
      .split('CATEGORIES = (')[1]
      .split(')\nCATEGORY_NAMES')[0];
    const names = [...block.matchAll(/\("([a-z-]+)", "([^"]+)"\)/g)].map(
      (match) => match[2],
    );
    expect(names).toEqual(CATEGORY_NAMES);
  });

  it('limits the report to the four required statuses', () => {
    expect(reportScript).toContain(
      'STATUSES = (PASSED, FAILED, WARNING, NOT_RUN)',
    );
    const statusBlock = reportScript
      .split('PASSED = "PASSED"')[1]
      .split('STATUSES =')[0];
    expect(statusBlock).toContain('FAILED = "FAILED"');
    expect(statusBlock).toContain('WARNING = "WARNING"');
    expect(statusBlock).toContain('NOT_RUN = "NOT RUN"');
    expect(reportScript).not.toContain('BLOCKED =');
    // An authorized skip is a per-item label, not a fifth category status and
    // not a pass; the category statuses stay exactly the four above.
    expect(reportScript).toContain('qa_skip.is_authorized_record');
    expect(read('.github/scripts/qa_skip.py')).toContain(
      'SKIPPED — NOT APPLICABLE',
    );
    // The renderer's tables and sections use the report vocabulary only.
    expect(reportScript).toContain(
      '"| # | Checker category | Status | Summary |"',
    );
    expect(reportScript).toContain('"### %d. %s — %s"');
  });

  it('keeps Visual QA inside QA Checker and all four shards visible', () => {
    for (const shard of [1, 2, 3, 4]) {
      expect(reportScript).toContain(`"Visual QA (shard ${shard}/4)"`);
    }
    expect(reportScript).toContain('QA_SUPPORTING_CHECKS');
    const block = reportScript.split('CATEGORIES = (')[1].split(')\n')[0];
    expect(block).not.toContain('Visual QA');
    expect(
      existsSync(
        join(process.cwd(), '.github/workflows/visual-qa-summary.yml'),
      ),
    ).toBe(false);
    expect(
      existsSync(join(process.cwd(), '.github/workflows/checker-suite.yml')),
    ).toBe(false);
  });

  it('publishes one sticky comment and updates it in place', () => {
    expect(reportWorkflow.match(/upsert_pr_comment\.sh/g)).toHaveLength(1);
    expect(reportWorkflow).toContain("'<!-- qa-verification-report -->'");
    expect(reportWorkflow).toContain(
      'Publish or update the consolidated report',
    );
  });

  it('bounds report and integrity waits to the 15-minute deadline', () => {
    expect(reportWorkflow).toContain('--poll-interval 10');
    expect(reportWorkflow).not.toContain('--poll-interval 15');
    expect(reportWorkflow).not.toContain('--wait-seconds 1560');
    // The wait must precede the evidence fetch so the report describes settled
    // current-head checks, and it must be bounded by the job timeout.
    expect(
      reportWorkflow.indexOf('Wait for current-head checks to settle'),
    ).toBeLessThan(
      reportWorkflow.indexOf(
        'Fetch pull request, diff, comments and current-head checks',
      ),
    );
    const waitSeconds = Number(reportWorkflow.match(/--wait-seconds (\d+)/)[1]);
    const timeoutMinutes = Number(
      reportWorkflow.match(/timeout-minutes: (\d+)/)[1],
    );
    expect(waitSeconds).toBe(810);
    expect(timeoutMinutes).toBe(15);
    expect(waitSeconds).toBeLessThan(timeoutMinutes * 60);
    // Leave enough time inside the job budget for the evidence fetch, audit,
    // render and publish after the bounded wait.
    expect(timeoutMinutes * 60 - waitSeconds).toBeGreaterThanOrEqual(60);
    // The reporting deadline no longer holds the PR for a 25-minute shard
    // timeout. Incomplete checks at the deadline stay truthful instead.
    const slowestCheckSeconds =
      Math.max(
        ...[...visualQa.matchAll(/timeout-minutes: (\d+)/g)].map((match) =>
          Number(match[1]),
        ),
      ) * 60;
    expect(waitSeconds).toBeLessThan(slowestCheckSeconds);
    // Check jobs keep generous own timeouts so valid work is never killed.
    expect(visualQa).toContain('timeout-minutes: 25');
    expect(visualQa).toContain('timeout-minutes: 20');

    // The integrity audit uses the same bounded wait and deadline.
    expect(integrityWorkflow).toContain('--wait-seconds 810');
    expect(integrityWorkflow).toContain('--poll-interval 10');
    expect(integrityWorkflow).not.toContain('--wait-seconds 1800');
    expect(integrityWorkflow.match(/timeout-minutes: (\d+)/)[1]).toBe('15');
    // Waiting never replaces or weakens the status gate below.
    expect(reportWorkflow).toContain('wait_status');
    expect(reportWorkflow).toContain('RENDER_STATUS');
  });

  it('refreshes after owner approvals and never leaves a stale report', () => {
    expect(reportWorkflow).toContain('issue_comment:');
    expect(reportWorkflow).toContain('github.event.issue.number');
    expect(reportWorkflow).toContain(
      "startsWith(github.event.comment.body, '/approve-')",
    );
    expect(reportWorkflow).toContain('check-runs?per_page=100&filter=all');
    expect(reportWorkflow).toContain('[.[].check_runs[]]');
    // Pagination stays: one page would cap a busy head's check runs.
    expect(reportWorkflow).toContain('gh api --paginate --slurp');
    expect(reportWorkflow).toContain(
      '"repos/${REPOSITORY}/commits/${head_sha}/check-runs?per_page=100&filter=all"',
    );
    expect(reportWorkflow).toContain('NOT RUN placeholder');
    expect(reportWorkflow).toContain('RENDER_STATUS');
    // Exit 1 is a FAILED category with a rendered report, not a render error.
    expect(reportWorkflow).toContain('"$status" -ne 1');
    expect(reportWorkflow).not.toContain('if [[ "$status" -ne 0 ||');
    expect(upsert).toContain('refusing to leave a stale report visible');
  });

  it('runs Dependency Health and Vulnerability Review on every pull request', () => {
    expect(reportScript).toContain('Dependency Health & Vulnerability Review');
    expect(reportScript).toContain(
      'does not depend on a Dependabot update having run',
    );
    expect(reportScript).toContain('duplicate that evidence');
    expect(reportWorkflow).toContain(
      'dependabot/alerts?state=open&per_page=100',
    );
    // The weekly updater stays configured exactly as before.
    expect(dependabot.match(/interval: weekly/g)).toHaveLength(2);
  });

  it('uses only trusted-event triggers and never executes pull request code', () => {
    expect(reportWorkflow).toContain('pull_request_target:');
    expect(reportWorkflow).toContain('workflow_run:');
    expect(reportWorkflow).toContain('ref: main');
    expect(reportWorkflow).not.toContain('pull_request.head.sha');
    expect(reportWorkflow).not.toContain('head.repo');
    expect(reportWorkflow).not.toContain('contents: write');
    expect(reportWorkflow).not.toContain('actions: write');
    expect(reportWorkflow).not.toContain('security-events: write');
    for (const workflow of [
      'Visual QA',
      'Validate OpenNext Repair',
      'PR Scope Verification',
      'Protected File Changes',
      'Verification Integrity',
    ]) {
      expect(reportWorkflow).toContain(workflow);
    }
  });

  it('keeps the upsert script refusing unmarked or oversized bodies', () => {
    expect(upsert).toContain('head -n 1');
    expect(upsert).toContain('60000');
    expect(upsert).toContain('issues/comments/${existing}');
    expect(upsert).toContain('PATCH');
    expect(upsert).toContain('issues/${PR_NUMBER}/comments');
    expect(upsert).toContain('POST');
  });

  it('keeps only the advisory modes the consolidated report owns', () => {
    for (const mode of ['test-quality', 'performance']) {
      expect(suite).toContain(`"${mode}"`);
    }
    // These duplicated the code-scanning category and the QA Checker's Playwright
    // evidence, and no workflow ever invoked them; they must not come back as a
    // second reporting path.
    for (const retired of ['security-summary', 'browser-summary']) {
      expect(suite).not.toContain(`"${retired}"`);
    }
    expect(reportScript).toContain('review_test_quality');
    expect(reportScript).toContain('review_performance');
    expect(reportScript).toContain('review_files');
  });
});

describe('preserved automated QA', () => {
  it('keeps the full unit suite, type check and four Playwright shards', () => {
    expect(visualQa).toContain('pnpm run test');
    expect(visualQa).toContain('pnpm exec tsc --noEmit');
    expect(visualQa).toContain('shard: [1, 2, 3, 4]');
    expect(visualQa).toContain('--shards 4');
    expect(visualQa).toContain('plan-playwright-shards.mjs');
    expect(visualQa).toContain('--forbid-only');
    expect(visualQa).toContain('name: Visual QA (shard ${{ matrix.shard }}/4)');
    expect(visualQa).toContain('name: Application Verification');
    expect(visualQa).toContain('Verify committed visual baselines');
    expect(visualQa).toContain('playwright install --with-deps chromium');
    expect(visualQa).toContain('Upload Playwright report');
    expect(visualQa).toContain('test_pr_verification_report');
    expect(visualQa).toContain('pr_verification_report.py');
  });

  it('keeps the weekly Dependabot update configuration', () => {
    expect(dependabot).toContain('package-ecosystem: github-actions');
    expect(dependabot).toContain('package-ecosystem: npm');
    expect(dependabot.match(/interval: weekly/g)).toHaveLength(2);
  });

  it('keeps the scope and protected-file gates in place', () => {
    expect(scopeWorkflow).toContain('check_qa_pr_scope.py');
    expect(scopeWorkflow).not.toContain('<!-- qa-review-report -->');
    expect(scopeWorkflow).toContain('review_pr_changes.py');

    // Authorization is the repository owner's digest-bound command comment, not
    // an Actions environment deployment. The digest binds the head, the complete
    // description and the exact protected files, so a later commit, a
    // description edit or a different file set invalidates an earlier approval.
    expect(protectedWorkflow).not.toContain('environment:');
    expect(protectedWorkflow).toContain('issue_comment:');
    expect(protectedWorkflow).toContain(
      'types: [opened, synchronize, reopened, edited]',
    );
    expect(protectedWorkflow).toContain('protected_file_approval.py verify');
    expect(protectedWorkflow).toContain('--expected-digest "$EXPECTED_DIGEST"');
    expect(protectedWorkflow).toContain('protected_changed');
    expect(protectedWorkflow).toContain('failing closed');
    // The command the report shows the owner and the command the gate verifies
    // are produced by one shared module, so the owner is never given a stale or
    // different line.
    expect(reportScript).toContain('protected_file_approval');
    expect(reportScript).toContain('owner_approved');
    expect(read('.github/scripts/protected_file_approval.py')).toContain(
      '"/%s %s" % (COMMAND, digest)',
    );
  });

  it('keeps the protected-file list identical in the gate and the report', () => {
    const workflowBlock = protectedWorkflow
      .split('protected_files=(')[1]
      .split(')')[0];
    const workflowPaths = [...workflowBlock.matchAll(/"([^"]+)"/g)]
      .map((match) => match[1])
      .sort();
    const reportBlock = reportScript
      .split('PROTECTED_FILES = (')[1]
      .split(')')[0];
    const reportPaths = [...reportBlock.matchAll(/"([^"]+)"/g)]
      .map((match) => match[1])
      .sort();
    expect(workflowPaths.length).toBeGreaterThan(10);
    expect(workflowPaths).toEqual(reportPaths);

    expect(integrityWorkflow).toContain('verify_pr_verification_status.py');
    expect(integrityWorkflow).toContain('--wait-seconds');
  });
});

describe('checker workflow concurrency', () => {
  const workflows = [
    ['PR Scope Verification', scopeWorkflow, 'pr-scope'],
    ['Verification Integrity', integrityWorkflow, 'verification-integrity'],
  ];

  const activeConcurrency = (workflow) =>
    workflow
      .split('\nconcurrency:\n')[1]
      .split('\n\njobs:\n')[0]
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));

  const jobCondition = (workflow) => {
    const block = workflow.split('\n    if: >-\n')[1];
    if (!block) return '';
    const lines = [];
    for (const line of block.split('\n')) {
      if (!line.startsWith('      ')) break;
      lines.push(line.trim());
    }
    return lines.join(' ').replace(/\s+/g, ' ').trim();
  };

  it.each(workflows)(
    '%s isolates issue_comment runs from pull_request_target runs',
    (_name, workflow, prefix) => {
      // Pin the complete active concurrency block, not a substring: an extra
      // group suffix, a second key or a different cancellation value would
      // change which runs can cancel each other. Verification Integrity also
      // accepts successful workflow_run completions, sharing one head-bound PR
      // group with pull_request_target runs while comment runs stay isolated.
      const expectedGroup =
        prefix === 'verification-integrity'
          ? 'group: verification-integrity-${{ github.event_name == ' +
            "'issue_comment' && format('issue_comment-{0}-{1}', " +
            'github.event.issue.number, github.event.comment.id) || ' +
            "format('pr-{0}', github.event.pull_request.number || " +
            'github.event.issue.number || ' +
            'github.event.workflow_run.pull_requests[0].number || ' +
            'github.event.workflow_run.head_branch || ' +
            'github.event.workflow_run.id) }}'
          : `group: ${prefix}-\${{ github.event_name }}-\${{ github.event.pull_request.number || github.event.issue.number }}-\${{ github.event.comment.id || 'pr' }}`;
      expect(activeConcurrency(workflow)).toEqual([
        expectedGroup,
        'cancel-in-progress: true',
      ]);
    },
  );

  it.each(workflows)(
    '%s keeps the complete owner-only /approve- issue-comment gate',
    (name, workflow) => {
      // Pin the whole folded condition so && and || precedence cannot be
      // inverted while still containing every expected predicate. The
      // Verification Integrity workflow also reruns for successful upstream
      // workflow completions without relaxing the comment gate.
      const expectedCondition =
        name === 'Verification Integrity'
          ? "github.event_name == 'pull_request_target' || " +
            "(github.event_name == 'workflow_run' && " +
            "github.event.workflow_run.conclusion == 'success') || " +
            "(github.event_name == 'issue_comment' && " +
            'github.event.issue.pull_request && ' +
            'github.event.comment.user.login == github.repository_owner && ' +
            "startsWith(github.event.comment.body, '/approve-'))"
          : "github.event_name != 'issue_comment' || " +
            '(github.event.issue.pull_request && ' +
            'github.event.comment.user.login == github.repository_owner && ' +
            "startsWith(github.event.comment.body, '/approve-'))";
      expect(jobCondition(workflow)).toBe(expectedCondition);
    },
  );

  it('binds Verification Integrity applicability to the classified head and fails closed on a head change', () => {
    const applicabilityStep = integrityWorkflow
      .split(
        '      - name: Compute change applicability from the trusted base\n',
      )[1]
      .split('\n      - name: Audit current-head verification evidence\n')[0];
    expect(applicabilityStep).toContain(
      'classified_head="$(jq -r \'.head.sha // empty\' "$RUNNER_TEMP/pr.json")"',
    );
    expect(applicabilityStep).toContain(
      'printf \'classified_head=%s\\n\' "$classified_head" >> "$GITHUB_OUTPUT"',
    );
    expect(applicabilityStep).toContain(
      'classified_metadata="$(jq -S -c \'{head: .head.sha, base: .base.sha, body: (.body // "")}\' "$RUNNER_TEMP/pr.json" | sha256sum | awk \'{print $1}\')"',
    );
    expect(applicabilityStep).toContain(
      'printf \'classified_metadata=%s\\n\' "$classified_metadata" >> "$GITHUB_OUTPUT"',
    );
    expect(applicabilityStep).toContain(
      `classified_files="$(jq -S -c 'map(.filename // .path // "") | map(select(. != "")) | sort' "$RUNNER_TEMP/files.json" | sha256sum | awk '{print $1}')"`,
    );
    expect(applicabilityStep).toContain(
      'printf \'classified_files=%s\\n\' "$classified_files" >> "$GITHUB_OUTPUT"',
    );
    expect(applicabilityStep.indexOf('classified_head=')).toBeLessThan(
      applicabilityStep.indexOf('compute-applicability.sh'),
    );
    expect(applicabilityStep.indexOf('classified_metadata=')).toBeLessThan(
      applicabilityStep.indexOf('compute-applicability.sh'),
    );
    expect(applicabilityStep.indexOf('classified_files=')).toBeLessThan(
      applicabilityStep.indexOf('compute-applicability.sh'),
    );
    expect(integrityWorkflow).toContain(
      'CLASSIFIED_HEAD: ${{ steps.applicability.outputs.classified_head }}',
    );
    expect(integrityWorkflow).toContain(
      'CLASSIFIED_METADATA: ${{ steps.applicability.outputs.classified_metadata }}',
    );
    expect(integrityWorkflow).toContain(
      'CLASSIFIED_FILES: ${{ steps.applicability.outputs.classified_files }}',
    );
    expect(integrityWorkflow).toContain(
      'REPORT_FILE: ${{ runner.temp }}/verification-integrity.json',
    );

    const auditStep = integrityWorkflow.split(
      '      - name: Audit current-head verification evidence\n',
    )[1];
    expect(auditStep).toContain('--json "$REPORT_FILE"');
    const auditStatus = auditStep.indexOf('status=$?');
    const headCheckStart = auditStep.indexOf(
      'live_head="$(jq -r \'.head.sha // empty\' "$RUNNER_TEMP/live-pr.json")"',
    );
    const summaryPublish = auditStep.indexOf('if [[ -f "$SUMMARY_FILE" ]]');
    expect(auditStatus).toBeGreaterThan(-1);
    expect(headCheckStart).toBeGreaterThan(auditStatus);
    expect(summaryPublish).toBeGreaterThan(headCheckStart);
    const headCheck = auditStep.slice(headCheckStart, summaryPublish);
    expect(headCheck).toContain(
      'audited_head="$(jq -r \'.pr.head_sha // empty\' "$REPORT_FILE"',
    );
    expect(headCheck).toContain('live_metadata="$(jq -S -c');
    expect(headCheck).toContain(
      'repos/${REPOSITORY}/pulls/${PR_NUMBER}/files?per_page=100',
    );
    expect(headCheck).toContain('live_files="$(jq -S -c');
    expect(headCheck).toContain(
      'if [[ -z "$CLASSIFIED_HEAD" || -z "$CLASSIFIED_METADATA" || -z "$CLASSIFIED_FILES" || "$audited_head" != "$CLASSIFIED_HEAD" || "$live_head" != "$CLASSIFIED_HEAD" || "$live_metadata" != "$CLASSIFIED_METADATA" || "$live_files" != "$CLASSIFIED_FILES" ]]; then',
    );
    expect(headCheck).toContain('exit 1');
  });
});
