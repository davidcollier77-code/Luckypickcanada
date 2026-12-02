import { afterEach, describe, expect, it } from 'vitest';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';

// The tested, shell-safe form. README.md documents exactly this command as the value for the Freebuff project
// startup setting, and the assertions below execute it, so documentation drift fails the suite.
//
//   bash -lc        - the login profile supplies node/npm, which the bootstrap needs under a minimal PATH.
//   bootstrap-node  - provides Node.js 26.x, the major package.json#engines pins and the agent script enforces.
//   verify-startup  - reports context availability before any dependency work, so a later failure cannot hide it.
//   source ...      - keeps the bootstrap PATH export in the shell that runs the install.
//   CI=true install - keeps pnpm non-interactive with the frozen lockfile.
//   playwright cli  - proves the repository-local Playwright agent CLI is runnable.
//   install         - downloads the project-pinned Chromium before the strict readiness check; that check validates
//                     the browser binaries, so it cannot be the gate on a workspace that has no browser yet.
//   chromium libs   - one --setup call: provisions Chromium's Linux runtime libraries without root only when they
//                     are missing, persists the env file and the ~/.profile/~/.bashrc hooks, and prints the exports.
//   --setup         - that single call replaces the four separate --check/provision/--env/--persist invocations.
//   capture + eval  - the assignment keeps --setup's exit status, which `eval "$(…)"` would discard, so a failed
//                     download, strict check or persistence write still aborts the chain before the probe.
//   probe           - re-applies the same environment and proves a real headless launch.
const EXPECTED_STARTUP_COMMAND =
  "bash -lc 'source scripts/bootstrap-node.sh && bash scripts/verify-startup.sh && source scripts/bootstrap-pnpm.sh && CI=true pnpm install --frozen-lockfile && pnpm exec playwright cli --help && bash scripts/setup-playwright-agent.sh --install-browser && chromium_env=\"$(bash scripts/setup-chromium-libs.sh --setup)\" && eval \"$chromium_env\" && bash scripts/setup-playwright-agent.sh --probe-browser'";

// The rejected forms, kept so the guard explains why the wrapper exists.
const PATH_LOSING_COMMAND =
  "bash -lc 'bash scripts/verify-startup.sh && bash scripts/bootstrap-pnpm.sh && CI=true pnpm install --frozen-lockfile && pnpm exec playwright cli --help'";
const SHELL_DEPENDENT_COMMAND =
  'bash scripts/verify-startup.sh && source scripts/bootstrap-pnpm.sh && CI=true pnpm install --frozen-lockfile && pnpm exec playwright cli --help';

const readme = readFileSync(join(process.cwd(), 'README.md'), 'utf8');

function documentedStartupCommands(markdown) {
  const commands = [];
  const fence = /```bash\r?\n([\s\S]*?)```/g;
  let match;
  while ((match = fence.exec(markdown)) !== null) {
    for (const rawLine of match[1].split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.includes('bootstrap-pnpm.sh')) commands.push(line);
    }
  }
  return commands;
}

const fixtures = [];

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), 'freebuff-startup-command-'));
  fixtures.push(root);

  const scripts = join(root, 'scripts');
  const fakeBin = join(root, 'fake-bin');
  const home = join(root, 'home');
  mkdirSync(scripts);
  mkdirSync(fakeBin);
  mkdirSync(home);

  // Stand-in for scripts/bootstrap-pnpm.sh: the behaviour under test is that it
  // puts the validated pnpm directory on the PATH of the shell that sources it.
  writeFileSync(
    join(scripts, 'bootstrap-pnpm.sh'),
    [
      '#!/usr/bin/env bash',
      '# Test fixture only.',
      'export PATH="$FREE_BUFF_TEST_BIN:$PATH"',
      'printf "bootstrap-ran\\n"',
    ].join('\n')
  );

  // Stand-in for scripts/verify-startup.sh: it must run before the bootstrap and
  // the install, so its output order is what the assertions check.
  writeFileSync(
    join(scripts, 'verify-startup.sh'),
    ['#!/usr/bin/env bash', '# Test fixture only.', 'printf "verify-startup-ran\\n"'].join('\n')
  );

  // Stand-in for scripts/bootstrap-node.sh: the runtime has to be present before the
  // context check runs, so its place in the chain and its PATH export are what matter.
  writeFileSync(
    join(scripts, 'bootstrap-node.sh'),
    ['#!/usr/bin/env bash', '# Test fixture only.', 'printf "bootstrap-node-ran\\n"'].join('\n')
  );

  // Stand-in for scripts/setup-chromium-libs.sh: the command must call it once, and that
  // one call must both record the runtime work and export the environment the probe
  // inherits. The real --setup writes its diagnostics to stderr, so the fixture does too.
  writeFileSync(
    join(scripts, 'setup-chromium-libs.sh'),
    [
      '#!/usr/bin/env bash',
      '# Test fixture only.',
      'case "${1:-}" in',
      '  --setup)',
      '    printf "setup\\n" >> "$FREE_BUFF_TEST_LIBS_LOG"',
      '    [[ "${FREE_BUFF_TEST_FAIL_SETUP:-}" == 1 ]] && { printf "provisioning failed\\n" >&2; exit 1; }',
      '    printf "provisioning\\n" >&2',
      '    printf \'export FIXTURE_CHROMIUM_LIBS=1\\n\'',
      '    ;;',
      '  *) printf "unexpected argument: %s\\n" "${1:-}" >&2; exit 2 ;;',
      'esac',
    ].join('\n')
  );

  // Stand-in for scripts/setup-playwright-agent.sh: neither the download nor the launch
  // probe is executed in the fixture, only each call's place in the chain, its arguments
  // and the environment it inherits from the same shell are. It is called twice now, so
  // the log appends instead of overwriting.
  writeFileSync(
    join(scripts, 'setup-playwright-agent.sh'),
    [
      '#!/usr/bin/env bash',
      '# Test fixture only.',
      'printf "agent-ran %s\\n" "$*"',
      'printf "%s\\n" "$*" >> "$FREE_BUFF_TEST_PROBE_LOG"',
      'printf "chromium-libs=%s\\n" "${FIXTURE_CHROMIUM_LIBS:-unset}" >> "$FREE_BUFF_TEST_PROBE_LOG"',
    ].join('\n')
  );

  const callLog = join(root, 'pnpm.log');
  const probeLog = join(root, 'probe.log');
  const libsLog = join(root, 'libs.log');
  const fakePnpm = join(fakeBin, 'pnpm');
  writeFileSync(
    fakePnpm,
    ['#!/usr/bin/env bash', 'printf "%s\\n" "$*" >> "$FREE_BUFF_TEST_LOG"', 'exit 0'].join('\n')
  );
  chmodSync(fakePnpm, 0o755);

  // Deliberately excludes the fake bin, $HOME/.local/bin and anything else that
  // could resolve a pnpm: only the shell itself is reachable.
  const env = {
    ...process.env,
    HOME: home,
    FREE_BUFF_TEST_BIN: fakeBin,
    FREE_BUFF_TEST_LOG: callLog,
    FREE_BUFF_TEST_PROBE_LOG: probeLog,
    FREE_BUFF_TEST_LIBS_LOG: libsLog,
    PATH: ['/usr/bin', '/bin'].join(delimiter),
  };
  delete env.CI;
  delete env.PNPM_HOME;
  delete env.COREPACK_HOME;

  return { root, callLog, probeLog, libsLog, env };
}

function runInFixture(fixture, shell, command, overrides = {}) {
  return spawnSync(shell, ['-c', command], {
    cwd: fixture.root,
    env: { ...fixture.env, ...overrides },
    encoding: 'utf8',
  });
}

const posixShellSupportsSource =
  spawnSync('sh', ['-c', 'source /dev/null'], { encoding: 'utf8' }).status === 0;

afterEach(() => {
  while (fixtures.length) rmSync(fixtures.pop(), { recursive: true, force: true });
});

describe('documented Freebuff startup command', () => {
  it('documents exactly the tested shell-safe form, once', () => {
    const commands = documentedStartupCommands(readme);

    expect(commands).toEqual([EXPECTED_STARTUP_COMMAND]);
    expect(commands[0]).not.toBe(PATH_LOSING_COMMAND);
    expect(commands[0]).not.toBe(SHELL_DEPENDENT_COMMAND);
  });

  it('creates no dependency on the platform shell supporting `source`', () => {
    const [command] = documentedStartupCommands(readme);

    expect(command.startsWith("bash -lc '")).toBe(true);
    expect(command).toContain('source scripts/bootstrap-pnpm.sh');
  });

  it('checks startup context before installing dependencies or the Playwright CLI', () => {
    const [command] = documentedStartupCommands(readme);

    const nodeBootstrap = command.indexOf('source scripts/bootstrap-node.sh');
    const contextCheck = command.indexOf('bash scripts/verify-startup.sh');
    const bootstrap = command.indexOf('source scripts/bootstrap-pnpm.sh');
    const install = command.indexOf('pnpm install --frozen-lockfile');
    const playwright = command.indexOf('pnpm exec playwright cli --help');

    expect(nodeBootstrap).toBeGreaterThanOrEqual(0);
    expect(nodeBootstrap).toBeLessThan(contextCheck);
    expect(contextCheck).toBeGreaterThanOrEqual(0);
    expect(contextCheck).toBeLessThan(bootstrap);
    expect(bootstrap).toBeLessThan(install);
    expect(install).toBeLessThan(playwright);
  });

  it('installs the pinned browser before the runtime step and probes after it', () => {
    const [command] = documentedStartupCommands(readme);

    const cli = command.indexOf('pnpm exec playwright cli --help');
    const install = command.indexOf('setup-playwright-agent.sh --install-browser');
    const runtime = command.indexOf('setup-chromium-libs.sh --setup');
    const probe = command.indexOf('setup-playwright-agent.sh --probe-browser');

    // --setup ends with the strict ldd check, which validates the browser binaries, so it
    // cannot come first on a workspace that has no browser yet. The probe comes after it
    // because it needs the environment --setup exports and persists.
    expect(cli).toBeGreaterThanOrEqual(0);
    expect(install).toBeGreaterThan(cli);
    expect(install).toBeLessThan(runtime);
    expect(runtime).toBeLessThan(probe);
  });

  it('calls the Chromium runtime script once and never repeats its own reuse guard', () => {
    const [command] = documentedStartupCommands(readme);

    expect(command.match(/setup-chromium-libs\.sh/g)).toHaveLength(1);
    expect(command).not.toContain('--check >/dev/null');
    expect(command).not.toContain('setup-chromium-libs.sh --env');
    expect(command).not.toContain('setup-chromium-libs.sh --persist');
  });

  it('keeps the runtime step\'s exit status instead of discarding it inside eval', () => {
    const [command] = documentedStartupCommands(readme);

    // `eval "$(… --setup)"` evaluates an empty string when the script fails and returns
    // 0, which would let the chain reach the probe and hide the real error.
    expect(command).not.toContain('eval "$(bash scripts/setup-chromium-libs.sh');
    expect(command).toContain('chromium_env="$(bash scripts/setup-chromium-libs.sh --setup)"');
    expect(command).toContain('&& eval "$chromium_env"');
  });

  it('keeps the frozen install non-interactive', () => {
    const [command] = documentedStartupCommands(readme);

    expect(command).toContain('CI=true pnpm install --frozen-lockfile');
  });
});

describe('documented startup command behaviour (executed)', () => {
  for (const shell of ['bash', 'sh']) {
    it(`reports context first and installs with pnpm absent from PATH under ${shell}`, () => {
      const fixture = createFixture();
      const [command] = documentedStartupCommands(readme);

      const result = runInFixture(fixture, shell, command);

      expect(result.status, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`).toBe(0);
      expect(result.stdout.indexOf('bootstrap-node-ran')).toBeGreaterThanOrEqual(0);
      expect(result.stdout.indexOf('bootstrap-node-ran')).toBeLessThan(
        result.stdout.indexOf('verify-startup-ran')
      );
      expect(result.stdout.indexOf('verify-startup-ran')).toBeGreaterThanOrEqual(0);
      expect(result.stdout.indexOf('verify-startup-ran')).toBeLessThan(
        result.stdout.indexOf('bootstrap-ran')
      );
      expect(result.stdout.indexOf('agent-ran --install-browser')).toBeGreaterThan(
        result.stdout.indexOf('bootstrap-ran')
      );
      expect(result.stdout.indexOf('agent-ran --probe-browser')).toBeGreaterThan(
        result.stdout.indexOf('agent-ran --install-browser')
      );
      // The single --setup call records itself and exports the paths the probe inherits.
      expect(readFileSync(fixture.libsLog, 'utf8').trim().split('\n')).toEqual(['setup']);
      // The install runs before the strict check and before the outer shell has applied
      // the exported paths, so it must not depend on them. The probe runs in the same
      // shell that applied them, after --persist.
      expect(readFileSync(fixture.probeLog, 'utf8').trim().split('\n')).toEqual([
        '--install-browser',
        'chromium-libs=unset',
        '--probe-browser',
        'chromium-libs=1',
      ]);
      expect(readFileSync(fixture.callLog, 'utf8').trim().split('\n')).toEqual([
        'install --frozen-lockfile',
        'exec playwright cli --help',
      ]);
    });
  }

  it('stops before the probe when the runtime step fails', () => {
    const fixture = createFixture();
    const [command] = documentedStartupCommands(readme);

    const result = runInFixture(fixture, 'bash', command, { FREE_BUFF_TEST_FAIL_SETUP: '1' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('provisioning failed');
    expect(result.stdout).toContain('agent-ran --install-browser');
    expect(result.stdout).not.toContain('agent-ran --probe-browser');
    // The probe never ran, so it cannot have reported anything the runtime did not do.
    expect(readFileSync(fixture.probeLog, 'utf8')).not.toContain('--probe-browser');
  });

  it('proves the rejected `bash scripts/...` form loses the bootstrap PATH', () => {
    const fixture = createFixture();

    const result = runInFixture(fixture, 'bash', PATH_LOSING_COMMAND);

    expect(result.status).toBe(127);
    expect(result.stdout).toContain('verify-startup-ran');
    expect(result.stdout).toContain('bootstrap-ran');
    expect(result.stderr).toContain('pnpm: command not found');
    expect(existsSync(fixture.callLog)).toBe(false);
  });

  it.skipIf(posixShellSupportsSource)(
    'proves the rejected `source ...` form fails under a POSIX sh',
    () => {
      const fixture = createFixture();

      const result = runInFixture(fixture, 'sh', SHELL_DEPENDENT_COMMAND);

      expect(result.status).toBe(127);
      expect(result.stderr).toContain('source: not found');
      expect(existsSync(fixture.callLog)).toBe(false);
    }
  );
});
