import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards `specs/249-transient-deploy-retry`.
 *
 * The "Publish to Cloudflare via Wrangler" step in the protected deployment
 * workflow retries with four bounded waits. This suite pins the contract a
 * later edit could silently weaken:
 *
 *  - the waits stay exactly 60/120/180/300, so no attempt is added;
 *  - the four rate-limit patterns that already worked survive byte-for-byte,
 *    keep `grep -Eq`, and are still evaluated before the transient class;
 *  - the transient branch is wired to `$transient_pattern` with the retry and
 *    exhaustion messages that name the class it selected;
 *  - transient Cloudflare API 5xx and connection failures are recognized,
 *    including the lowercase body wrangler actually prints for a JSON 5xx;
 *  - every other failure, including a 4xx authorization error, still exits
 *    with the original status instead of being retried;
 *  - the OpenNext cache-population bypass and the deploy command are unchanged;
 *  - nothing in the step can mask a failed deployment.
 *
 * The samples are matched with the branch's own `grep` flags, so dropping the
 * case-insensitive flag fails the suite rather than passing it silently.
 */

const workflow = readFileSync(
  join(process.cwd(), ".github", "workflows", "deploy-open-next.yml"),
  "utf8",
);

/** The retry step only, so a pattern elsewhere in the file cannot satisfy a check. */
function publishStep() {
  const start = workflow.indexOf("      - name: Publish to Cloudflare via Wrangler");
  expect(start).toBeGreaterThan(-1);
  const next = workflow.indexOf("\n      - name:", start + 1);
  return workflow.slice(start, next === -1 ? undefined : next);
}

const step = publishStep();

function patternValue(name) {
  const match = step.match(new RegExp(`${name}='([^']*)'`));
  expect(match, `${name} must be declared as a single-quoted shell variable`).not.toBeNull();
  return match[1];
}

/** The `elif … grep … "$transient_pattern"` line that selects the transient retry. */
function transientBranch() {
  const line = step
    .split("\n")
    .map((candidate) => candidate.trim())
    .find((candidate) => candidate.startsWith("elif") && candidate.includes('"$transient_pattern"'));
  expect(line, "the step must evaluate $transient_pattern in its retry branch").toBeTruthy();
  return line;
}

/** The pattern as the shell applies it, with the branch's own case sensitivity. */
function transientMatcher() {
  const flags = transientBranch().match(/grep -E([a-z]+)/);
  expect(flags, "the transient branch must call grep -E…").not.toBeNull();
  return new RegExp(patternValue("transient_pattern"), flags[1].includes("i") ? "i" : "");
}

describe("Cloudflare deploy retry contract", () => {
  it("keeps exactly the four existing bounded waits", () => {
    expect(step).toContain("for delay in 60 120 180 300; do");
    expect(step).toContain('sleep "$delay"');
    // One attempt plus one retry per wait, and no unbounded loop.
    expect(step.match(/for delay in/g)).toHaveLength(1);
    expect(step).not.toMatch(/while\s+true/);
    expect(step).not.toContain("retry-at-most");
  });

  it("initialises the failure class before the loop", () => {
    const initialised = step.indexOf("failure_kind='unknown'");
    expect(initialised, "failure_kind must be set before the loop can exhaust").toBeGreaterThan(-1);
    expect(initialised).toBeLessThan(step.indexOf("for delay in 60 120 180 300; do"));
  });

  it("preserves every existing rate-limit pattern unchanged", () => {
    const patterns = patternValue("rate_limit_pattern").split("|");
    expect(patterns).toEqual([
      "429 Too Many Requests",
      "More than 1200 requests per 300 seconds",
      "code: 10500",
      "code: 10013",
    ]);
    // The rate-limit branch keeps its exact, case-sensitive match.
    expect(step).toContain('grep -Eq "$rate_limit_pattern"');
  });

  it("evaluates the rate-limit class before the transient class", () => {
    const rateLimit = step.indexOf('grep -Eq "$rate_limit_pattern"');
    const transient = step.indexOf('grep -Eqi "$transient_pattern"');
    expect(rateLimit).toBeGreaterThan(-1);
    expect(transient).toBeGreaterThan(rateLimit);
  });

  it("wires both retry classes to their messages", () => {
    expect(transientBranch()).toBeTruthy();
    expect(step).toContain("failure_kind='rate limit'");
    expect(step).toContain("failure_kind='transient 5xx or connection failure'");
    expect(step).toContain(
      'echo "Cloudflare API ${failure_kind} detected; retrying after ${delay}s."',
    );
    expect(step).toContain(
      'echo "Cloudflare API ${failure_kind} persisted after bounded retries."',
    );
  });

  it("recognizes Cloudflare API 5xx and connection failures", () => {
    const transient = transientMatcher();
    const transientSamples = [
      "A request to the Cloudflare API (/accounts) failed. HTTP 502",
      "Bad Gateway [code: 10001]",
      "HTTP status 503",
      "status code: 504",
      "Gateway Timeout",
      "Service Unavailable",
      "Web server is down",
      "fetch failed",
      "socket hang up",
      "other side closed",
      "Error: read ECONNRESET",
      "connect ECONNREFUSED 104.16.0.1:443",
      "connect ETIMEDOUT",
      "connect ECONNABORTED",
      "write EPIPE",
      "fetch failed (UND_ERR_CONNECT_TIMEOUT)",
    ];
    for (const sample of transientSamples) {
      expect(transient.test(sample), `expected a retry for: ${sample}`).toBe(true);
    }
  });

  it("matches wrangler's real 5xx body, which carries no HTTP status", () => {
    // wrangler prints only the request line plus the body messages, and the
    // body's status text is lowercase, so the branch must ignore case.
    expect(transientBranch()).toMatch(/grep -E[a-z]*i[a-z]*\s/);
    const bodied =
      "A request to the Cloudflare API (/accounts) failed.\n" +
      "internal server error [code: 10001]";
    expect(transientMatcher().test(bodied), "a lowercase JSON 5xx body must retry").toBe(true);
    expect(transientMatcher().test("internal server error")).toBe(true);
    // Loosening the case must not drag the 4xx authorization class along: the
    // same code appears on a genuine authentication failure.
    expect(
      transientMatcher().test("Unable to authenticate request [code: 10001]"),
      "a 4xx authentication error must still fail fast",
    ).toBe(false);
  });

  it("does not retry authorization, configuration or repository errors", () => {
    const transient = transientMatcher();
    const permanentSamples = [
      "Invalid format for Authorization header [code: 6111]",
      "Invalid request headers [code: 6003]",
      "Authentication error [code: 10000]",
      "Unable to authenticate request [code: 10001]",
      "No such binding NEXT_INC_CACHE_R2_BUCKET",
      "Missing entry-point: .open-next/worker.js",
      "A pull request is already open for this branch",
      "workers.api.error.script_not_found [code: 10007]",
    ];
    for (const sample of permanentSamples) {
      expect(transient.test(sample), `expected no retry for: ${sample}`).toBe(false);
    }
  });

  it("still fails immediately, and with the original status, for anything unrecognized", () => {
    // The unrecognized branch must exit before any message or sleep.
    const elseBranch = step.match(
      /else\s*\n\s*exit "\$status"\s*\n\s*fi/,
    );
    expect(elseBranch, "unrecognized failures must exit with the deploy status").not.toBeNull();
    // Exhaustion fails the step rather than reporting success.
    expect(step).toMatch(/persisted after bounded retries\."\s*\n\s*exit 1/);
  });

  it("keeps the OpenNext bypass, token wiring and deploy command unchanged", () => {
    expect(step).toContain("OPEN_NEXT_DEPLOY: 'true'");
    expect(step).toContain("CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(step).toContain("CF_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(step).toContain("WRANGLER_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}");
    expect(step).toContain("pnpm exec wrangler deploy --config ./wrangler.jsonc");
    expect(step).toContain("set -o pipefail");
  });

  it("cannot mask a failed deployment", () => {
    expect(step).not.toContain("continue-on-error");
    expect(step).not.toMatch(/\|\|\s*true/);
    expect(step).not.toMatch(/exit 0\s*\n\s*fi\s*\n\s*sleep/);
    // The only success exit is the zero-status branch.
    expect(step.match(/exit 0/g)).toHaveLength(1);
  });

  it("leaves the deployment safeguards outside the step untouched", () => {
    expect(workflow).toContain('group: "cloudflare-deploy"');
    expect(workflow).toMatch(/concurrency:\s*\n\s*group: "cloudflare-deploy"\s*\n\s*cancel-in-progress: false/);
    expect(workflow).toMatch(/on:\s*\n\s*push:\s*\n\s*branches: \[main\]/);
  });
});
