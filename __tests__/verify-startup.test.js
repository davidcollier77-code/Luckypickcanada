import { afterEach, describe, expect, it } from 'vitest';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const verifySource = join(process.cwd(), 'scripts', 'verify-startup.sh');
const fixtures = [];

function shellQuote(value) {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

function createFixture(nodeVersion) {
  const root = mkdtempSync(join(tmpdir(), 'freebuff-verify-startup-'));
  fixtures.push(root);
  const scripts = join(root, 'scripts');
  const memoryBank = join(root, 'memory-bank');
  const docs = join(root, '.docs');
  const fakeBin = join(root, 'fake-bin');
  const home = join(root, 'home');
  mkdirSync(scripts);
  mkdirSync(memoryBank);
  mkdirSync(docs);
  mkdirSync(fakeBin);
  mkdirSync(home);

  writeFileSync(join(root, 'AGENTS.md'), [
    'At task initialization, read and health-check all four core files:',
    'memory-bank/projectBrief.md',
    'memory-bank/activeContext.md',
    'memory-bank/techContext.md',
    'memory-bank/progress.md',
    '.docs/manifest.json',
  ].join('\\n'));
  for (const name of ['projectBrief.md', 'activeContext.md', 'techContext.md', 'progress.md']) {
    writeFileSync(join(memoryBank, name), '# fixture\\n');
  }
  writeFileSync(join(docs, 'manifest.json'), JSON.stringify({ sources: {}, inventory: [] }));
  const verifyScript = join(scripts, 'verify-startup.sh');
  writeFileSync(verifyScript, require('node:fs').readFileSync(verifySource, 'utf8'));

  const fakeNode = join(fakeBin, 'node');
  writeFileSync(fakeNode, [
    '#!/bin/bash',
    'if [[ "${1:-}" == "--version" ]]; then printf "%s\\n" "$FREEBUFF_TEST_NODE_VERSION"; exit 0; fi',
    'exec ' + shellQuote(process.execPath) + ' "$@"',
  ].join('\\n'));
  chmodSync(fakeNode, 0o755);

  return {
    root,
    verifyScript,
    env: {
      ...process.env,
      HOME: home,
      FREEBUFF_TEST_NODE_VERSION: nodeVersion,
      PATH: [fakeBin, process.env.PATH].filter(Boolean).join(delimiter),
    },
  };
}

afterEach(() => {
  while (fixtures.length) rmSync(fixtures.pop(), { recursive: true, force: true });
});

describe('Freebuff startup runtime guard', () => {
  it('fails before repository context validation when the active runtime is Node.js 24', () => {
    const fixture = createFixture('v24.22.1');
    const result = spawnSync('/bin/bash', [fixture.verifyScript], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Node.js 26.x must be active');
    expect(result.stderr).toContain('v24.22.1');
    expect(result.stdout).not.toContain('Startup context check passed');
  });

  it('accepts Node.js 26 and continues the existing context validation', () => {
    const fixture = createFixture('v26.14.0');
    const result = spawnSync('/bin/bash', [fixture.verifyScript], {
      cwd: fixture.root,
      env: fixture.env,
      encoding: 'utf8',
    });

    expect(result.status, 'stdout:\\n' + result.stdout + '\\nstderr:\\n' + result.stderr).toBe(0);
    expect(result.stdout).toContain('Startup runtime check passed: v26.14.0');
    expect(result.stdout).toContain('Startup context check passed');
  });
});
