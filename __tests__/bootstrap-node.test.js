import { afterEach, describe, expect, it } from 'vitest';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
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
          'declare -F _bootstrap_node_entry >/dev/null && exit 91; true',
      ],
      { cwd: fixture.root, env: fixture.env, encoding: 'utf8' }
    );

    expect(result.status, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`).toBe(0);
    expect(result.stdout).toContain('NODE_VERSION:v26.14.0');
    expect(result.stdout).toContain(`NODE_PATH:${join(fixture.node26, 'node')}`);
    // The helper is not leaked into the caller's namespace.
    expect(result.status).not.toBe(91);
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
