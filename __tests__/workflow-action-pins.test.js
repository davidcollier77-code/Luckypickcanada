import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards `specs/246-actions-runtime-upgrade`:
 *
 *  - the three upgraded actions stay on the commit their release was verified
 *    at, so a later edit cannot silently mix majors or return to the retired
 *    Node 20 runtime;
 *  - every checkout in a `pull_request_target`/`workflow_run` workflow still
 *    resolves to trusted code, so the checkout v7 fork-PR guard is satisfied
 *    rather than bypassed with `allow-unsafe-pr-checkout`;
 *  - the `setup-node` upgrade kept the Node.js 26 and pnpm lockfile cache
 *    inputs it replaced.
 *
 * The pnpm-before-`setup-node` ordering, the cache-seeding/pruning contract and
 * the Chromium cache step have their own tests; they are not repeated here.
 */

const workflowsDirectory = join(process.cwd(), ".github", "workflows");
const workflowFiles = readdirSync(workflowsDirectory)
  .filter((name) => /\.ya?ml$/.test(name))
  .sort();

/** Owner instruction: this reviewer workflow is excluded and stays mutable. */
const EXCLUDED_WORKFLOWS = new Set(["pullfrog.yml"]);

/**
 * Verified 2026-11-30 against the official upstream repositories with
 * `git ls-remote --tags <repo> refs/tags/<tag> refs/tags/<tag>^{}`.
 *
 * `actions/checkout@v7.0.1` and `actions/setup-node@v7.1.0` are lightweight
 * tags, so the tag ref itself is the commit. `github/codeql-action@v4.39.5` is
 * an annotated tag: tag object `e274593ecfcbcdc39c8f034978d84614cebcb71d`
 * dereferences to the commit pinned below, which is the value that must run.
 */
const VERIFIED_PINS = {
  "actions/checkout": {
    sha: "3d3c42e5aac5ba805825da76410c181273ba90b1",
    version: "v7.0.1",
  },
  "actions/setup-node": {
    sha: "949feb2413d6458794dcd2491c4babbbce0c15c1",
    version: "v7.1.0",
  },
  "github/codeql-action/upload-sarif": {
    sha: "915412ff23e8b7659517e607487dbeae018f2934",
    version: "v4.39.5",
  },
};

/** The four workflows whose trust model the checkout v7 guard applies to. */
const PRIVILEGED_WORKFLOWS = [
  "pr-scope-verification.yml",
  "pr-verification-report.yml",
  "protected-files.yml",
  "verification-integrity.yml",
];

const USES_PATTERN = /^\s*(?:-\s+)?uses:\s*(\S+?)(?:\s+#\s*(\S+))?\s*$/;

function read(name) {
  return readFileSync(join(workflowsDirectory, name), "utf8");
}

/** Every real `uses:` step key in a workflow, with its pin and comment. */
function references(workflow) {
  const found = [];
  for (const line of workflow.split("\n")) {
    const match = USES_PATTERN.exec(line);
    if (!match) continue;
    const [action, sha] = match[1].split("@");
    found.push({
      line: line.trim(),
      action,
      sha: sha ?? "",
      comment: match[2] ?? "",
      reference: match[1],
    });
  }
  return found;
}

/**
 * The input lines of a step starting at `uses:`: everything indented at least
 * as deep as `with:` (8 spaces) and shallower than the next `- name:` (6).
 */
function stepInputs(lines, startIndex) {
  const inputs = [];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() === "") continue;
    if (!/^\s{8,}\S/.test(line)) break;
    inputs.push(line.trim());
  }
  return inputs;
}

function stepsFor(workflow, action) {
  const lines = workflow.split("\n");
  const steps = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (!new RegExp(`^\\s*(?:-\\s+)?uses:\\s*${action}@`).test(lines[index])) continue;
    steps.push({ line: lines[index].trim(), inputs: stepInputs(lines, index) });
  }
  return steps;
}

function isPrivileged(workflow) {
  return /^ {2}(?:pull_request_target|workflow_run):/m.test(workflow);
}

const workflows = Object.fromEntries(workflowFiles.map((name) => [name, read(name)]));

describe("workflow action pins", () => {
  it("pins every eligible action to a full commit SHA with its release comment", () => {
    const offending = [];
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        if (!/^[0-9a-f]{40}$/.test(reference.sha)) {
          offending.push(`${name}: ${reference.line} (not a 40-character commit SHA)`);
        } else if (!/^v\d+\.\d+\.\d+$/.test(reference.comment)) {
          offending.push(`${name}: ${reference.line} (missing or malformed release comment)`);
        }
      }
    }
    expect(offending).toEqual([]);
  });

  it("runs the upgraded actions on the verified release commits", () => {
    const upgraded = new Set();
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        const expected = VERIFIED_PINS[reference.action];
        if (!expected) continue;
        expect(
          reference.reference,
          `${name} must pin ${reference.action} to ${expected.version}`,
        ).toBe(`${reference.action}@${expected.sha}`);
        expect(
          reference.comment,
          `${name} must label ${reference.action} as ${expected.version}`,
        ).toBe(expected.version);
        upgraded.add(reference.action);
      }
    }
    // Every upgraded action must still be used; otherwise the loop above proves
    // nothing about it.
    expect([...upgraded].sort()).toEqual(Object.keys(VERIFIED_PINS).sort());
  });
});

describe("privileged workflow trust boundaries", () => {
  it("checks out only trusted revisions and never opts into unsafe checkouts", () => {
    for (const name of workflowFiles) {
      expect(workflows[name], `${name} must not opt into unsafe checkouts`).not.toContain(
        "allow-unsafe-pr-checkout",
      );
    }

    const detected = workflowFiles.filter(
      (name) => !EXCLUDED_WORKFLOWS.has(name) && isPrivileged(workflows[name]),
    );
    // Guard against the detection going silently vacuous.
    for (const name of PRIVILEGED_WORKFLOWS) {
      expect(detected, `the privileged trigger must be detected in ${name}`).toContain(name);
    }

    const trustedRefs = new Set([
      "ref: main",
      "ref: ${{ github.event.pull_request.base.sha }}",
    ]);
    const offending = [];

    for (const name of detected) {
      const steps = stepsFor(workflows[name], "actions/checkout");
      expect(steps.length, `${name} must declare its checkout steps`).toBeGreaterThan(0);

      for (const step of steps) {
        const inputs = step.inputs.join("\n");
        // Naming a repository is what would let a privileged workflow reach a
        // fork unrelated to the checkout v7 guard's payload checks.
        if (/^repository:/m.test(inputs)) {
          offending.push(`${name}: ${step.line} names an explicit repository`);
        }
        // An omitted ref is the default self-checkout of the workflow repository;
        // any ref that is present must be a trusted base revision, which excludes
        // the pull-request head, `refs/pull/*` and payload SHAs by construction.
        const ref = step.inputs.find((input) => input.startsWith("ref:"));
        if (ref && !trustedRefs.has(ref)) {
          offending.push(`${name}: ${step.line} checks out an untrusted ref (${ref})`);
        }
      }
    }

    expect(offending).toEqual([]);
  });
});

describe("setup-node runtime and cache contract", () => {
  it("keeps Node.js 26 and the pnpm lockfile cache on every setup-node step", () => {
    let steps = 0;
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const step of stepsFor(workflows[name], "actions/setup-node")) {
        steps += 1;
        const inputs = step.inputs.join("\n");
        expect(inputs, `${name}: ${step.line} must install Node.js 26`).toMatch(
          /^node-version: '26(?:\.x)?'$/m,
        );
        if (/^cache: pnpm$/m.test(inputs)) {
          expect(inputs, `${name}: ${step.line} must keep the lockfile cache path`).toMatch(
            /^cache-dependency-path: pnpm-lock\.yaml$/m,
          );
        }
      }
    }
    expect(steps).toBeGreaterThan(0);
  });
});
