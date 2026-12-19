import { afterEach, describe, expect, it } from 'vitest';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const hookSource = join(process.cwd(), 'freebuff-node26-bash-env.sh');
const newline = String.fromCharCode(10);
const fixtures = [];

function writeFakeNode(binDirectory, version, major) {
  mkdirSync(binDirectory, { recursive: true });
  const executable = join(binDirectory, 'node');
  const script = [
    '#!/usr/bin/env bash',
    'if [ "$1" = "--version" ]; then printf "%s\\n" ' + JSON.stringify(version) + '; exit 0; fi',
    'if [ "$1" = "-p" ]; then printf "%s\\n" ' + JSON.stringify(major) + '; exit 0; fi',
    'exit 0',
  ].join(newline);
  writeFileSync(executable, script);
  chmodSync(executable, 0o755);
  return executable;
}

function createFixture() {
  const root = mkdtempSync(join(tmpdir(), 'freebuff-node26-hook-'));
  fixtures.push(root);
  const home = join(root, "home's workspace");
  const scripts = join(root, 'scripts');
  mkdirSync(home);
  mkdirSync(scripts);
  const node24Bin = join(root, 'node24', 'bin');
  const node26Prefix = join(home, '.local', 'node-v26');
  const node26Bin = join(node26Prefix, 'bin');
  writeFakeNode(node24Bin, 'v24.22.1', 24);
  writeFakeNode(node26Bin, 'v26.14.0', 26);
  const bashEnv = join(scripts, 'freebuff-node26-bash-env.sh');
  writeFileSync(bashEnv, readFileSync(hookSource, 'utf8'));

  return {
    root,
    home,
    node24Bin,
    node26Bin,
    node26Prefix,
    bashEnv,
    env: {
      ...process.env,
      HOME: home,
      NODE26_PREFIX: node26Prefix,
      BASH_ENV: bashEnv,
      PATH: [node24Bin, node26Bin, '/usr/bin', node26Bin, '/bin'].join(delimiter),
    },
  };
}

function runToolShell(fixture, env = fixture.env) {
  const command = [
    'source "$BASH_ENV"',
    'printf "VERSION:%s\\n" "$(node --version)"',
    'printf "NODE_PATH:%s\\n" "$(command -v node)"',
    'printf "HOOK:%s\\n" "${LUCKYPICK_NODE26_BASH_ENV_LOADED:-unset}"',
    'printf "FULL_PATH:%s\\n" "$PATH"',
  ].join(' && ');
  return spawnSync('/bin/bash', ['-c', command], {
    cwd: fixture.root,
    env,
    encoding: 'utf8',
  });
}

afterEach(() => {
  while (fixtures.length) rmSync(fixtures.pop(), { recursive: true, force: true });
});

describe('Freebuff Node.js 26 BASH_ENV hook', () => {
  it('moves a validated Node 26 candidate ahead of Node 24 and removes duplicate entries', () => {
    const fixture = createFixture();
    const result = runToolShell(fixture);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('VERSION:v26.14.0');
    expect(result.stdout).toContain(`NODE_PATH:${join(fixture.node26Bin, 'node')}`);
    expect(result.stdout).toContain('HOOK:1');
    const fullPath = result.stdout.match(/^FULL_PATH:(.*)$/m)?.[1] ?? '';
    const entries = fullPath.split(delimiter);
    expect(entries[0]).toBe(fixture.node26Bin);
    expect(entries.filter((entry) => entry === fixture.node26Bin)).toHaveLength(1);
  });

  it('finds Node 26 from PATH when NODE26_PREFIX does not provide a candidate', () => {
    const fixture = createFixture();
    const env = { ...fixture.env, NODE26_PREFIX: join(fixture.home, 'missing-prefix') };
    const result = runToolShell(fixture, env);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('VERSION:v26.14.0');
    expect(result.stdout).toContain('HOOK:1');
    const fullPath = result.stdout.match(/^FULL_PATH:(.*)$/m)?.[1] ?? '';
    expect(fullPath.split(delimiter)[0]).toBe(fixture.node26Bin);
  });

  it('does not claim Node 26 when only the workspace Node 24 executable is available', () => {
    const fixture = createFixture();
    const env = {
      ...fixture.env,
      NODE26_PREFIX: join(fixture.home, 'missing-prefix'),
      PATH: [fixture.node24Bin, '/usr/bin', '/bin'].join(delimiter),
    };
    const result = runToolShell(fixture, env);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('VERSION:v24.22.1');
    expect(result.stdout).toContain(`NODE_PATH:${join(fixture.node24Bin, 'node')}`);
    expect(result.stdout).toContain('HOOK:unset');
  });
});
