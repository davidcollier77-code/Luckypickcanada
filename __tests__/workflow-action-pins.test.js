import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards the repository's verified immutable GitHub Actions pins:
 *
 *  - checkout, setup-node and setup-uv stay on their individually verified
 *    upstream release commits, with matching release-version comments;
 *  - every checkout in a `pull_request_target`/`workflow_run` workflow still
 *    resolves to trusted code, so the checkout v7 fork-PR guard is satisfied
 *    rather than bypassed with `allow-unsafe-pr-checkout`;
 *  - setup-node keeps Node.js 26 and the pnpm lockfile cache inputs.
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
 * Verified upstream release pins. Current main still uses setup-node v7.1.0
 * and setup-uv v10.4.0; the open #2153 Dependabot upgrade uses v7.2.0 and
 * v10.4.2. Both states must remain testable while that update is reviewed.
 *
 * Each eligible workflow set must use one consistent pin per action. Only
 * these exact upstream tag commits are accepted; mixing old and new pins or
 * using an unverified commit fails the test.
 *
 * Public SHAs are split into two strings to avoid false positives from source
 * heuristics that look for token-like values.
 */
const VERIFIED_PINS = {
  "actions/checkout": [
    {
      sha: "3d3c42e5aac5ba805825da76410c" + "181273ba90b1",
      version: "v7.0.1",
    },
  ],
  "actions/setup-node": [
    {
      sha: "949feb2413d6458794dcd2491c4b" + "abbbce0c15c1",
      version: "v7.1.0",
    },
    {
      sha: "8fccf151e3ba8038c300f83b40c8fd1e" + "94f9c5ce",
      version: "v7.2.0",
    },
  ],
  "astral-sh/setup-uv": [
    {
      sha: "1db35dd8eee11c5894872e0b383ae6c" + "406cf738d",
      version: "v10.4.0",
    },
    {
      sha: "36300bab3f61b84e19f32b6bd26b7897" + "f3c7e951",
      version: "v10.4.2",
    },
  ],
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
 * The input lines of a step starting at `uses:`: every following line indented
 * deeper than the step's own marker, stopping at the next step or sibling key.
 * The threshold is derived from the `uses:` line instead of a fixed 8-space
 * constant, so a workflow that indents differently cannot silently hide a
 * `ref:` or `repository:` input from the trust checks below.
 */
function stepInputs(lines, startIndex) {
  const marker = /^(\s*)(-\s+)?uses:/.exec(lines[startIndex]);
  const markerIndent = marker[1].length;
  // `- uses:` puts the marker at the `-`; a bare `uses:` key sits two spaces
  // deeper than the step it belongs to.
  const stepIndent = marker[2] ? markerIndent : Math.max(markerIndent - 2, 0);
  const inputs = [];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim() === "") continue;
    if (/^\s*/.exec(line)[0].length <= stepIndent) break;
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

/**
 * Whether the workflow's own top-level `on:` block names a privileged trigger.
 * Comment lines are dropped first and only the `on:` block is read, so a trigger
 * name in a shell body or a comment cannot decide the detection either way, and
 * indentation does not matter.
 */
function isPrivileged(workflow) {
  const lines = workflow
    .split("\n")
    .map((line) => line.replace(/\s+#.*$/, "").replace(/^\s*#.*$/, ""));
  const start = lines.findIndex((line) => /^["']?on["']?\s*:/.test(line));
  if (start === -1) return false;
  const block = [lines[start].replace(/^["']?on["']?\s*:/, "")];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (lines[index].trim() !== "" && !/^\s/.test(lines[index])) break;
    block.push(lines[index]);
  }
  return /\b(?:pull_request_target|workflow_run)\b/.test(block.join("\n"));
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

  it("uses one verified release pin per action across eligible workflows", () => {
    const observed = new Map();
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        const allowedPins = VERIFIED_PINS[reference.action];
        if (!allowedPins) continue;

        const verifiedPin = allowedPins.find(
          (pin) => pin.sha === reference.sha && pin.version === reference.comment,
        );
        expect(
          verifiedPin,
          `${name} must use a verified ${reference.action} release pin`,
        ).toBeDefined();

        // A failed assertion must remain the reported failure; do not
        // dereference an unknown pin and replace it with a TypeError.
        if (!verifiedPin) continue;

        const pinIdentity = `${verifiedPin.version}@${verifiedPin.sha}`;
        const actionPins = observed.get(reference.action) ?? new Set();
        actionPins.add(pinIdentity);
        observed.set(reference.action, actionPins);
      }
    }

    // Every action in the allowlist must still be used.
    expect([...observed.keys()].sort()).toEqual(Object.keys(VERIFIED_PINS).sort());

    // A branch may use its baseline or the in-flight upgraded release, but it
    // must not mix those releases across workflows for the same action.
    for (const [action, pins] of observed) {
      expect(
        pins.size,
        `${action} must use one consistent verified pin across eligible workflows`,
      ).toBe(1);
    }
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
