import { describe, it, expect } from "vitest";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Guards `specs/250-manual-check-trigger`.
 *
 * A pull request created or updated by an automation token gets its
 * `pull_request` runs in the approval-required state, and those runs produce no
 * check runs at all. The three always-required verification workflows
 * therefore accept an owner `/run-checks <sha>` comment and check out the
 * revision that comment names.
 *
 * This suite pins both halves of that contract: the workflows must keep their
 * existing triggers and check names while wiring the comment event to the
 * resolver, and the resolver must reject everything except an owner comment
 * naming the current head of a same-repository pull request.
 */

const workflowsDirectory = join(process.cwd(), ".github", "workflows");
const readWorkflow = (name) => readFileSync(join(workflowsDirectory, name), "utf8");
const resolverPath = join(process.cwd(), ".github", "scripts", "resolve-run-checks-target.sh");

const HEAD_SHA = "8f76972572760a82d8bd6ff86f5306e08b6d54c3";
const BASE_SHA = "4f53050872931cba5e1e8ef2bf687964e6f25f8e";
const REPOSITORY = "davidcollier77-code/Luckypickcanada";
const OWNER = "davidcollier77-code";

const TARGETS = [
  { file: "devskim.yml", check: "DevSkim scan and Security upload", job: "lint" },
  {
    file: "validate-open-next-repair.yml",
    check: "Validate OpenNext build artifacts",
    job: "validate",
  },
  { file: "visual-qa.yml", check: "Application Verification", job: "verify" },
];

const RESOLVED_REF = "ref: ${{ needs.resolve.outputs.head_sha }}";
const CHANGES_REF = "ref: ${{ needs.changes.outputs.head_sha }}";

function parseOutputs(text) {
  const values = {};
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    // GITHUB_OUTPUT accepts `name=value` and the multi-line `name<<DELIM` form.
    const match = /^([A-Za-z0-9_]+)(?:<<(.+)|=(.*))$/.exec(lines[index]);
    if (!match) continue;
    const [, key, delimiter, inline] = match;
    if (!delimiter) {
      values[key] = inline;
      continue;
    }
    const collected = [];
    index += 1;
    while (index < lines.length && lines[index] !== delimiter) {
      collected.push(lines[index]);
      index += 1;
    }
    values[key] = collected.join("\n");
  }
  return values;
}

function runResolver(overrides = {}, pullOverrides = {}) {
  const directory = mkdtempSync(join(tmpdir(), "run-checks-"));
  const binDirectory = join(directory, "bin");
  mkdirSync(binDirectory);

  const fixture = join(directory, "pull.json");
  writeFileSync(
    fixture,
    JSON.stringify({
      head: { sha: HEAD_SHA, repo: { full_name: REPOSITORY } },
      base: { sha: BASE_SHA },
      body: "<!-- qa-scope:start -->\n{}\n<!-- qa-scope:end -->",
      ...pullOverrides,
    }),
  );

  const gh = join(binDirectory, "gh");
  writeFileSync(gh, `#!/usr/bin/env bash\ncat "${fixture}"\n`);
  chmodSync(gh, 0o755);

  const outputFile = join(directory, "output");
  writeFileSync(outputFile, "");

  const result = spawnSync("bash", [resolverPath], {
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${binDirectory}:${process.env.PATH}`,
      GITHUB_OUTPUT: outputFile,
      GITHUB_STEP_SUMMARY: join(directory, "summary.md"),
      REPOSITORY,
      REPOSITORY_OWNER: OWNER,
      EVENT_NAME: "issue_comment",
      IS_PULL_REQUEST: "true",
      COMMENT_AUTHOR: OWNER,
      COMMENT_BODY: `/run-checks ${HEAD_SHA}`,
      ISSUE_NUMBER: "2088",
      ...overrides,
    },
  });

  return { ...result, outputs: parseOutputs(readFileSync(outputFile, "utf8")) };
}

describe("manual /run-checks trigger", () => {
  it("declares the owner-only comment trigger on all three workflows", () => {
    for (const { file } of TARGETS) {
      const source = readWorkflow(file);
      expect(source).toMatch(/^ {2}issue_comment:\n {4}types: \[created\]$/m);
    }
  });

  it("keeps every existing trigger", () => {
    const devskim = readWorkflow("devskim.yml");
    expect(devskim).toMatch(/^ {2}push:\n {4}branches: \["main"\]/m);
    expect(devskim).toMatch(/^ {2}pull_request:\n {4}branches: \["main"\]/m);
    expect(devskim).toMatch(/^ {2}schedule:\n {4}- cron: '35 1 \* \* 1'$/m);

    const openNext = readWorkflow("validate-open-next-repair.yml");
    expect(openNext).toMatch(/^ {2}workflow_dispatch: \{\}$/m);
    expect(openNext).toMatch(/^ {2}pull_request:$/m);
    expect(openNext).toMatch(/^ {2}merge_group:$/m);

    const visual = readWorkflow("visual-qa.yml");
    expect(visual).toMatch(
      /^ {2}pull_request:\n {4}branches: \[main\]\n {4}types: \[opened, synchronize, reopened\]$/m,
    );
  });

  it("keeps each required check name and job", () => {
    for (const { file, check, job } of TARGETS) {
      const source = readWorkflow(file);
      expect(source).toContain(`name: ${check}`);
      expect(source).toMatch(new RegExp(`^ {2}${job}:\\n`, "m"));
    }
  });

  it("wires the comment event through the shared resolver", () => {
    for (const { file } of TARGETS) {
      const source = readWorkflow(file);
      expect(source).toContain("name: Resolve /run-checks target");
      expect(source).toContain("run: bash .github/scripts/resolve-run-checks-target.sh");
      // The resolver must run trusted base code, never the revision it is
      // about to verify.
      expect(source).toMatch(
        /- name: Checkout trusted base\n {8}uses: actions\/checkout@[0-9a-f]{40}/,
      );
    }
  });

  it("checks out the resolved head for every job that verifies pull request code", () => {
    // The classifier job is the only job that may talk to the resolver, so the
    // workflows with a classifier read the head from it and keep their existing
    // `needs:` graph. DevSkim has no classifier and reads the resolver directly.
    const expected = {
      "devskim.yml": { resolved: 1, changes: 0 },
      "validate-open-next-repair.yml": { resolved: 1, changes: 1 },
      "visual-qa.yml": { resolved: 1, changes: 2 },
    };
    for (const { file } of TARGETS) {
      const source = readWorkflow(file);
      expect(source.split(RESOLVED_REF).length - 1).toBe(expected[file].resolved);
      expect(source.split(CHANGES_REF).length - 1).toBe(expected[file].changes);
    }
  });

  it("gates each verifying job on the resolver", () => {
    expect(readWorkflow("devskim.yml")).toMatch(
      /name: DevSkim scan and Security upload\n {4}needs: resolve/,
    );
    for (const [file, classifier] of [
      ["validate-open-next-repair.yml", "Detect build changes"],
      ["visual-qa.yml", "Detect visual changes"],
    ]) {
      const source = readWorkflow(file);
      expect(source).toMatch(new RegExp(`name: ${classifier}\\n {4}needs: resolve`));
      expect(source).toContain("head_sha: ${{ needs.resolve.outputs.head_sha }}");
    }
    // The required jobs keep the existing classifier dependency.
    expect(readWorkflow("validate-open-next-repair.yml")).toMatch(
      /name: Validate OpenNext build artifacts\n {4}needs: changes/,
    );
    expect(readWorkflow("visual-qa.yml")).toMatch(
      /name: Application Verification\n {4}needs: changes/,
    );
  });
});

describe("resolve-run-checks-target.sh", () => {
  it("emits empty outputs for every other event so the default checkout is kept", () => {
    const result = runResolver({ EVENT_NAME: "pull_request" });
    expect(result.status).toBe(0);
    expect(result.outputs).toEqual({ head_sha: "", pr_number: "", base_sha: "", body: "" });
  });

  it("resolves the current head for an owner request", () => {
    const result = runResolver();
    expect(result.status).toBe(0);
    expect(result.outputs.head_sha).toBe(HEAD_SHA);
    expect(result.outputs.pr_number).toBe("2088");
    expect(result.outputs.base_sha).toBe(BASE_SHA);
    expect(result.outputs.body).toContain("qa-scope:start");
  });

  it("rejects a stale revision", () => {
    const result = runResolver({
      COMMENT_BODY: "/run-checks 1111111111111111111111111111111111111111",
    });
    expect(result.status).not.toBe(0);
    // Workflow commands (`::error::`) are written to stdout, not stderr.
    expect(result.stdout).toContain("but the current head of #2088 is");
    expect(result.outputs.head_sha).toBeUndefined();
  });

  it("rejects a commenter who is not the repository owner", () => {
    const result = runResolver({ COMMENT_AUTHOR: "someone-else" });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("Only the repository owner");
  });

  it("rejects a comment on a plain issue", () => {
    const result = runResolver({ IS_PULL_REQUEST: "false" });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("must be commented on a pull request");
  });

  it("rejects a fork head and points at the approval banner", () => {
    const result = runResolver({}, { head: { sha: HEAD_SHA, repo: { full_name: "fork/Luckypickcanada" } } });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("Approve workflows to run");
  });

  it("rejects a malformed command", () => {
    const result = runResolver({ COMMENT_BODY: "/run-checks" });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain("40-character lowercase commit sha");
  });
});
