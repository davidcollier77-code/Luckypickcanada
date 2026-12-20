import { afterEach, describe, expect, it } from 'vitest';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

// scripts/bootstrap-node.sh is what makes the documented startup command work on an
// image that ships another Node.js major and no version manager. These fixtures cover
// the two decisions it can make without the network: reuse an existing 26.x install,
// and fail with one actionable message when it cannot install one. The download path
// itself needs nodejs.org and is exercised by the real startup run, not here.
const bootstrapSource = join(process.cwd(), 'scripts', 'bootstrap-node.sh');
const fixtures = [];

function writeFakeNode(directory, version) {
  const bin = join(directory, 'bin');
  mkdirSync(bin, { recursive: true });
  const node = join(bin, 'node');
  writeFileSync(
    node,
    [
      // Absolute shebang: the fixture PATH deliberately omits /usr/bin, so `env`
      // could not resolve bash for a fake node launched from it.
      '#!/bin/bash',
      `if [[ "$*" == *process.versions.node* ]]; then printf '%s\\n' '${version.split('.')[0]}'; exit 0; fi`,
      `if [[ "$*" == "--version" ]]; then printf 'v${version}\\n'; exit 0; fi`,
      'exit 1',
    ].join('\n')
  );
  chmodSync(node, 0o755);
  return bin;
}

function createFixture({ withNode26 = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'freebuff-node-bootstrap-'));
  fixtures.push(root);

  const scripts = join(root, 'scripts');
  const home = join(root, 'home');
  mkdirSync(scripts);
  mkdirSync(home);
  writeFileSync(join(scripts, 'bootstrap-node.sh'), readFileSync(bootstrapSource, 'utf8'));

  const node24 = writeFakeNode(join(root, 'node-24'), '24.22.1');
  const node26 = withNode26 ? writeFakeNode(join(root, 'node-26'), '26.14.0') : '';
  if (withNode26) {
    for (const name of ['npm', 'npx']) {
      const command = join(node26, name);
      writeFileSync(
        command,
        ['#!/bin/bash', `printf '${name}-node:%s\\n' "$(node --version)"`, 'exit 0'].join('\n')
      );
      chmodSync(command, 0o755);
    }
  }

  const env = {
    ...process.env,
    HOME: home,
    BOOTSTRAP_SCRIPT: join(scripts, 'bootstrap-node.sh'),
    NODE26_PREFIX: join(home, '.local', 'node-v26'),
    PATH: withNode26 ? [node24, '/usr/bin', '/bin'].join(delimiter) : [node24].join(delimiter),
  };
  if (withNode26) env.NODE26_BIN_DIR = node26;
  else delete env.NODE26_BIN_DIR;

  return { root, env, node26 };
}

afterEach(() => {
  while (fixtures.length) rmSync(fixtures.pop(), { recursive: true, force: true });
});

describe('Node.js bootstrap', () => {
  it('reuses an existing 26.x install and puts it first on the sourced PATH', () => {
    const fixture = createFixture({ withNode26: true });
    const result = spawnSync(
      '/bin/bash',
      [
        '-c',
        'source "$BOOTSTRAP_SCRIPT" || exit $?; ' +
          'printf "NODE_VERSION:%s\\n" "$(node --version)"; ' +
          'printf "NODE_PATH:%s\\n" "$(command -v node)"; ' +
          '(declare -F _bootstrap_node_entry >/dev/null || declare -F _bootstrap_node_expose_bins >/dev/null) && exit 91; true',
      ],
      { cwd: fixture.root, env: fixture.env, encoding: 'utf8' }
    );

    expect(result.status, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('NODE_VERSION:v26.14.0');
    expect(result.stdout).toContain(`NODE_PATH:${join(fixture.node26, 'node')}`);
    // The helper is not leaked into the caller's namespace.
    expect(result.status).not.toBe(91);
  });

  it('exposes the validated Node 26 commands to later non-interactive shells', () => {
    const fixture = createFixture({ withNode26: true });
    const localBin = join(fixture.env.HOME, '.local', 'bin');
    const started = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(started.status, `stdout:\n${started.stdout}\nstderr:\n${started.stderr}`).toBe(0);
    expect(readlinkSync(join(localBin, 'node'))).toBe(join(fixture.node26, 'node'));
    expect(readlinkSync(join(localBin, 'npm'))).toBe(join(fixture.node26, 'npm'));
    expect(readlinkSync(join(localBin, 'npx'))).toBe(join(fixture.node26, 'npx'));

    // Simulate the pnpm executable installed into the same PATH directory.
    const pnpm = join(localBin, 'pnpm');
    writeFileSync(
      pnpm,
      ['#!/bin/bash', 'printf "PNPM_NODE_VERSION:%s\\n" "$(node --version)"', 'exit 0'].join('\n')
    );
    chmodSync(pnpm, 0o755);

    // A later tool shell has Node 24 later on PATH but does not source the bootstrap.
    const later = spawnSync(
      '/bin/bash',
      [
        '-c',
        [
          'printf "NODE_PATH:%s\\n" "$(command -v node)"',
          'printf "NODE_VERSION:%s\\n" "$(node --version)"',
          'printf "NPM_PATH:%s\\n" "$(command -v npm)"',
          'printf "NPM_OUTPUT:%s\\n" "$(npm --version)"',
          'printf "NPX_PATH:%s\\n" "$(command -v npx)"',
          'printf "NPX_OUTPUT:%s\\n" "$(npx --version)"',
          'printf "PNPM_PATH:%s\\n" "$(command -v pnpm)"',
          'printf "PNPM_OUTPUT:%s\\n" "$(pnpm --version)"',
        ].join('; '),
      ],
      {
        cwd: fixture.root,
        env: {
          ...fixture.env,
          PATH: [localBin, join(fixture.root, 'node-24'), '/usr/bin', '/bin'].join(delimiter),
        },
        encoding: 'utf8',
      }
    );

    expect(later.status, `stdout:\n${later.stdout}\nstderr:\n${later.stderr}`).toBe(0);
    expect(later.stdout).toContain(`NODE_PATH:${join(localBin, 'node')}`);
    expect(later.stdout).toContain('NODE_VERSION:v26.14.0');
    expect(later.stdout).toContain(`NPM_PATH:${join(localBin, 'npm')}`);
    expect(later.stdout).toContain('NPM_OUTPUT:npm-node:v26.14.0');
    expect(later.stdout).toContain(`NPX_PATH:${join(localBin, 'npx')}`);
    expect(later.stdout).toContain('NPX_OUTPUT:npx-node:v26.14.0');
    expect(later.stdout).toContain(`PNPM_PATH:${join(localBin, 'pnpm')}`);
    expect(later.stdout).toContain('PNPM_OUTPUT:PNPM_NODE_VERSION:v26.14.0');
  });

  it('keeps existing links when the bootstrap runs again', () => {
    const fixture = createFixture({ withNode26: true });
    const localBin = join(fixture.env.HOME, '.local', 'bin');
    const command = 'source "$BOOTSTRAP_SCRIPT" || exit $?';
    const first = spawnSync('/bin/bash', ['-c', command], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(first.status, `stdout:\n${first.stdout}\nstderr:\n${first.stderr}`).toBe(0);
    const expected = ['node', 'npm', 'npx'].map((name) => [name, join(fixture.node26, name)]);
    for (const [name, target] of expected) {
      expect(readlinkSync(join(localBin, name))).toBe(target);
    }

    const second = spawnSync('/bin/bash', ['-c', command], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(second.status, `stdout:\n${second.stdout}\nstderr:\n${second.stderr}`).toBe(0);
    for (const [name, target] of expected) {
      expect(readlinkSync(join(localBin, name))).toBe(target);
    }
  });

  it('accepts existing relative symlinks that resolve to the validated Node 26 commands', () => {
    const fixture = createFixture({ withNode26: true });
    const localBin = join(fixture.env.HOME, '.local', 'bin');
    mkdirSync(localBin, { recursive: true });
    const expected = ['node', 'npm', 'npx'].map((name) => [
      name,
      relative(localBin, join(fixture.node26, name)),
    ]);
    for (const [name, target] of expected) {
      symlinkSync(target, join(localBin, name));
    }

    const result = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(result.status, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`).toBe(0);
    for (const [name, target] of expected) {
      expect(readlinkSync(join(localBin, name))).toBe(target);
    }
  });

  it('refuses conflicting pre-existing paths without partial links', () => {
    const fileFixture = createFixture({ withNode26: true });
    const fileLocalBin = join(fileFixture.env.HOME, '.local', 'bin');
    mkdirSync(fileLocalBin, { recursive: true });
    const nodePath = join(fileLocalBin, 'node');
    const nodeContent = '#!/bin/bash\nprintf "CUSTOM_NODE\\n"\n';
    writeFileSync(nodePath, nodeContent);
    chmodSync(nodePath, 0o755);

    const fileResult = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: fileFixture.root,
      env: fileFixture.env,
      encoding: 'utf8',
    });

    expect(fileResult.status).toBe(1);
    expect(fileResult.stderr).toContain('refusing to overwrite existing path');
    expect(fileResult.stderr).toContain(nodePath);
    expect(readFileSync(nodePath, 'utf8')).toBe(nodeContent);
    expect(existsSync(join(fileLocalBin, 'npm'))).toBe(false);
    expect(existsSync(join(fileLocalBin, 'npx'))).toBe(false);

    const linkFixture = createFixture({ withNode26: true });
    const linkLocalBin = join(linkFixture.env.HOME, '.local', 'bin');
    mkdirSync(linkLocalBin, { recursive: true });
    const unrelatedTarget = join(linkFixture.root, 'node-24', 'node');
    symlinkSync(unrelatedTarget, join(linkLocalBin, 'npm'));

    const linkResult = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: linkFixture.root,
      env: linkFixture.env,
      encoding: 'utf8',
    });

    expect(linkResult.status).toBe(1);
    expect(linkResult.stderr).toContain('refusing to overwrite existing symlink');
    expect(linkResult.stderr).toContain(join(linkLocalBin, 'npm'));
    expect(readlinkSync(join(linkLocalBin, 'npm'))).toBe(unrelatedTarget);
    expect(existsSync(join(linkLocalBin, 'node'))).toBe(false);
    expect(existsSync(join(linkLocalBin, 'npx'))).toBe(false);
  });

  it('rejects unrelated commands when PATH already finds Node 26 through .local/bin', () => {
    const fixture = createFixture({ withNode26: true });
    const localBin = join(fixture.env.HOME, '.local', 'bin');
    mkdirSync(localBin, { recursive: true });
    symlinkSync(join(fixture.node26, 'node'), join(localBin, 'node'));
    symlinkSync(join(fixture.node26, 'npx'), join(localBin, 'npx'));
    const npmPath = join(localBin, 'npm');
    const npmContent = '#!/bin/bash\nprintf "UNRELATED_NPM\\n"\n';
    writeFileSync(npmPath, npmContent);
    chmodSync(npmPath, 0o755);

    const result = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: fixture.root,
      env: {
        ...fixture.env,
        PATH: [localBin, join(fixture.root, 'node-24'), '/usr/bin', '/bin'].join(delimiter),
      },
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('refusing to overwrite existing path');
    expect(result.stderr).toContain(npmPath);
    expect(readFileSync(npmPath, 'utf8')).toBe(npmContent);
  });

  it('fails without exposing a partial toolchain when a Node 26 command is missing', () => {
    const fixture = createFixture({ withNode26: true });
    rmSync(join(fixture.node26, 'npx'));
    const localBin = join(fixture.env.HOME, '.local', 'bin');
    const result = spawnSync('/bin/bash', ['-c', 'source "$BOOTSTRAP_SCRIPT" || exit $?'], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('missing executable');
    expect(result.stderr).toContain(join(fixture.node26, 'npx'));
    expect(existsSync(localBin)).toBe(false);
  });

  it('fails with one actionable message and leaves the caller running when it cannot install', () => {
    const fixture = createFixture();
    // The fixture PATH deliberately contains no curl/sha256sum/tar, so bash is
    // addressed by absolute path while the script under test keeps that PATH.
    const result = spawnSync(
      '/bin/bash',
      [
        '-c',
        'source "$BOOTSTRAP_SCRIPT"; status=$?; ' +
          'printf "CALLER_SURVIVED:%s\\n" "$status"; ' +
          'printf "NODE_VERSION:%s\\n" "$(node --version)"',
      ],
      { cwd: fixture.root, env: fixture.env, encoding: 'utf8' }
    );

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('CALLER_SURVIVED:1');
    // The pre-existing Node.js is untouched.
    expect(result.stdout).toContain('NODE_VERSION:v24.22.1');
    expect(result.stderr).toContain('cannot install Node.js 26 without curl, sha256sum and tar');
  });

  it('refuses an unsafe install prefix before deleting anything', () => {
    const fixture = createFixture();
    // The install branch removes and rewrites this path, so the root and $HOME must be
    // rejected in every spelling — extra slashes, trailing slashes or a trailing dot.
    const unsafePrefixes = [
      '/',
      '//',
      '/./',
      `${fixture.env.HOME}/`,
      `${fixture.env.HOME}/./`,
      `${fixture.env.HOME}/..`,
    ];

    for (const prefix of unsafePrefixes) {
      fixture.env.NODE26_PREFIX = prefix;
      const result = spawnSync(
        '/bin/bash',
        ['-c', 'source "$BOOTSTRAP_SCRIPT"; printf "CALLER_SURVIVED:%s\\n" "$?"'],
        { cwd: fixture.root, env: fixture.env, encoding: 'utf8' }
      );

      expect(result.status, `${prefix}: ${result.stderr}`).toBe(0);
      expect(result.stdout, prefix).toContain('CALLER_SURVIVED:1');
      expect(result.stderr, prefix).toContain('refusing unsafe install prefix');
    }
  });

  it('exits non-zero when executed directly instead of apart from a caller', () => {
    const fixture = createFixture();
    // The PATH is set explicitly rather than inherited: without curl/sha256sum/tar the
    // script must stop at its dependency check, not attempt a network install.
    const result = spawnSync('/bin/bash', [fixture.env.BOOTSTRAP_SCRIPT], {
      cwd: fixture.root,
      env: { ...fixture.env, PATH: join(fixture.root, 'node-24') },
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('cannot install Node.js 26');
  });
});
