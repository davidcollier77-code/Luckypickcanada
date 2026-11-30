import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards `specs/246-actions-runtime-upgrade`.
 *
 * The workflow references are executed by GitHub, so the checks here are
 * static contracts over the committed YAML: every reference must be an
 * immutable commit with a release comment that names the release that commit
 * belongs to, the three upgraded actions must stay on their verified releases,
 * and no privileged workflow may acquire a checkout of untrusted code.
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
const UPGRADED_ACTIONS = {
  "actions/checkout": {
    sha: "3d3c42e5aac5ba805825da76410c181273ba90b1",
    version: "v7.0.1",
    references: 20,
  },
  "actions/setup-node": {
    sha: "949feb2413d6458794dcd2491c4babbbce0c15c1",
    version: "v7.1.0",
    references: 10,
  },
  "github/codeql-action/upload-sarif": {
    sha: "915412ff23e8b7659517e607487dbeae018f2934",
    version: "v4.39.5",
    references: 1,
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

describe("workflow action references", () => {
  it("pins every non-excluded reference to a full commit SHA with a release comment", () => {
    const offending = [];
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        if (!/^[0-9a-f]{40}$/.test(reference.sha)) {
          offending.push(`${name}: ${reference.line} (not a 40-character commit SHA)`);
          continue;
        }
        if (!/^v\d+\.\d+\.\d+$/.test(reference.comment)) {
          offending.push(`${name}: ${reference.line} (missing or malformed release comment)`);
        }
      }
    }
    expect(offending).toEqual([]);
  });

  it("runs the upgraded actions on their verified releases, with no mixed majors", () => {
    const observed = {};
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        if (!(reference.action in UPGRADED_ACTIONS)) continue;
        const expected = UPGRADED_ACTIONS[reference.action];
        observed[reference.action] ??= [];
        observed[reference.action].push(`${name}: ${reference.reference}`);
        expect(
          reference.reference,
          `${name} must pin ${reference.action} to ${expected.version}`,
        ).toBe(`${reference.action}@${expected.sha}`);
        expect(
          reference.comment,
          `${name} must label ${reference.action} as ${expected.version}`,
        ).toBe(expected.version);
      }
    }

    for (const [action, expected] of Object.entries(UPGRADED_ACTIONS)) {
      expect(observed[action], `${action} must stay in use`).toHaveLength(
        expected.references,
      );
    }
  });

  it("keeps the retired action runtimes out of the workflow directory", () => {
    // The Node 20 action runtime was retired on 2026-09-23. These are the
    // commits the previous pins used; a reintroduced one would run deprecated.
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const retired of [
        "11d5960a326750d5838078e36cf38b85af677262",
        "11bd71901bbe5b1630ceea73d27597364c9af683",
        "249970729cb0ef3589644e2896645e5dc5ba9c38",
        "1bd86f2fdb4b86187fa4059f16f31a3202acc9ea",
      ]) {
        expect(workflows[name], `${name} still pins a retired release`).not.toContain(
          retired,
        );
      }
    }
  });

  it("leaves the excluded reviewer workflow's mutable references alone", () => {
    const pullfrog = workflows["pullfrog.yml"];
    expect(pullfrog).toBeDefined();
    expect(pullfrog).toContain("uses: actions/checkout@v6");
    expect(pullfrog).toContain("uses: pullfrog/pullfrog@v0");
  });

  it("changes no action outside the authorised upgrade", () => {
    const expected = {
      "actions/cache": ["55cc8345863c7cc4c66a329aec7e433d2d1c52a9", "v6.1.0"],
      "actions/upload-artifact": ["cf430e030ddbb5b0abf93d22962f4752f3646cd9", "v7.0.2"],
      "actions/download-artifact": ["9000827ccba6bdab643e8b6fd33ac0654aef8333", "v8.0.2"],
      "pnpm/action-setup": ["73e46992e05b19abd31f2f3c20e0e7370d762115", "v6.1.1"],
      "astral-sh/setup-uv": ["1db35dd8eee11c5894872e0b383ae6c406cf738d", "v10.4.0"],
      "microsoft/DevSkim-Action": ["4b5047945a44163b94642a1cecc0d93a3f428cc6", "v1.0.16"],
      "peter-evans/create-pull-request": ["3ffccacd46053766916f087ce41d627c0b8cf2d1", "v8.1.3"],
    };
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const reference of references(workflows[name])) {
        if (!(reference.action in expected)) continue;
        const [sha, version] = expected[reference.action];
        expect(reference.sha, `${name} must not change ${reference.action}`).toBe(sha);
        expect(reference.comment, `${name} must keep ${reference.action} labelled`).toBe(
          version,
        );
      }
    }
  });
});

describe("privileged workflow trust boundaries", () => {
  const privileged = workflowFiles.filter(
    (name) => !EXCLUDED_WORKFLOWS.has(name) && isPrivileged(workflows[name]),
  );

  it("detects exactly the workflows that run with a privileged trigger", () => {
    // Anchored on the detection itself: a new `pull_request_target` or
    // `workflow_run` workflow must be reviewed rather than silently accepted.
    expect(privileged).toEqual(PRIVILEGED_WORKFLOWS);
  });

  it("never opts into the checkout unsafe-fork escape hatch", () => {
    for (const name of workflowFiles) {
      expect(workflows[name], `${name} must not opt into unsafe checkouts`).not.toContain(
        "allow-unsafe-pr-checkout",
      );
    }
  });

  it("checks out only trusted revisions in every privileged workflow", () => {
    const trustedRefs = new Set([
      "ref: main",
      "ref: ${{ github.event.pull_request.base.sha }}",
    ]);
    const offending = [];

    for (const name of privileged) {
      const steps = stepsFor(workflows[name], "actions/checkout");
      expect(steps.length, `${name} must declare its checkout steps`).toBeGreaterThan(0);

      for (const step of steps) {
        const inputs = step.inputs.join("\n");
        // A fork repository, a pull-request head ref or a payload head/merge SHA
        // is what the checkout v7 guard refuses in these workflows.
        if (/^repository:/m.test(inputs)) {
          offending.push(`${name}: ${step.line} names an explicit repository`);
        }
        if (/^commit:/m.test(inputs)) {
          offending.push(`${name}: ${step.line} names an explicit commit`);
        }
        if (/(pull_request|workflow_run)\.(head|pull_requests)/.test(inputs)) {
          offending.push(`${name}: ${step.line} resolves the pull-request head`);
        }
        if (/refs\/pull\//.test(inputs)) {
          offending.push(`${name}: ${step.line} resolves a refs/pull ref`);
        }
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
  it("keeps installing Node.js 26 with the pnpm lockfile cache", () => {
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const step of stepsFor(workflows[name], "actions/setup-node")) {
        const inputs = step.inputs.join("\n");
        expect(inputs, `${name}: ${step.line} must install Node.js 26`).toMatch(
          /^node-version: '26(?:\.x)?'$/m,
        );
        if (/^cache: pnpm$/m.test(inputs)) {
          expect(inputs, `${name}: ${step.line} must keep the lockfile cache path`).toMatch(
            /^cache-dependency-path: pnpm-lock\.yaml$/m,
          );
        }
        // v7 still exposes these; none is used here, and adding one would change
        // registry authentication behaviour.
        expect(inputs, `${name}: ${step.line} must not configure a registry`).not.toMatch(
          /^(?:registry-url|scope|token|mirror|mirror-token):/m,
        );
      }
    }
  });

  it("keeps the pinned pnpm version on every action-setup step", () => {
    let steps = 0;
    for (const name of workflowFiles) {
      if (EXCLUDED_WORKFLOWS.has(name)) continue;
      for (const step of stepsFor(workflows[name], String.raw`pnpm/action-setup`)) {
        steps += 1;
        expect(
          step.inputs.join("\n"),
          `${name}: ${step.line} must keep the pinned pnpm version`,
        ).toMatch(/^version: 10\.30\.3$/m);
      }
    }
    expect(steps).toBeGreaterThan(0);
  });
});
