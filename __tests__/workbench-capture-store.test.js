// @vitest-environment node

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Workbench capture store is the only code in this task that deletes files,
 * so its boundaries are tested rather than assumed: outside the repository, never
 * an active session, never outside its own root, and reused filenames instead of
 * an ever-growing pile of numbered captures.
 */
import {
  CAPTURE_LIMITS,
  beginSession,
  endSession,
  isWithinCaptureRoot,
  readActiveSession,
  resolveCaptureRoot,
  saveCapture,
  sessionBytes,
  sweepAbandonedSessions,
} from '../tests/workbench/capture-store';

const TIGHT_LIMITS = {
  ...CAPTURE_LIMITS,
  fileBytes: 1024,
  sessionBytes: 1500,
  totalBytes: 4096,
};

let root;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'lucky-capture-test-'));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

function writeSession(directory, metadata, { ageMs = 0 } = {}) {
  fs.mkdirSync(directory, { recursive: true });
  if (metadata) {
    fs.writeFileSync(path.join(directory, 'session.json'), JSON.stringify(metadata));
  }
  if (ageMs > 0) {
    const stamp = new Date(Date.now() - ageMs);
    fs.utimesSync(directory, stamp, stamp);
  }
}

describe('capture root', () => {
  it('resolves a directory under the system temporary directory', () => {
    const resolved = resolveCaptureRoot({ tmpdir: '/tmp', repoRoot: '/repo' });
    expect(resolved).toBe(path.join('/tmp', 'lucky-pick-workbench'));
    expect(isWithinCaptureRoot(resolved, path.join(resolved, 'session-1', 'a.png'))).toBe(true);
  });

  it('refuses a root inside the repository', () => {
    expect(() =>
      resolveCaptureRoot({ tmpdir: '/tmp', repoRoot: '/repo', override: '/repo/artifacts/captures' }),
    ).toThrow(/outside the Git tree/);
    expect(() => resolveCaptureRoot({ repoRoot: '/repo', override: '/repo' })).toThrow();
  });

  it('refuses a root that would swallow the repository', () => {
    expect(() => resolveCaptureRoot({ repoRoot: '/tmp/repo', override: '/tmp' })).toThrow();
  });
});

describe('session lifecycle', () => {
  it('creates a session directory with metadata and a pointer', () => {
    const session = beginSession({ root, now: new Date('2026-12-03T12:00:00.000Z') });

    expect(session.directory.startsWith(path.join(root, 'session-'))).toBe(true);
    const metadata = JSON.parse(fs.readFileSync(path.join(session.directory, 'session.json'), 'utf8'));
    expect(metadata.pid).toBe(process.pid);
    expect(metadata.startedAt).toBe('2026-12-03T12:00:00.000Z');

    expect(readActiveSession(root)).toMatchObject({ directory: session.directory });
  });

  it('removes only its own directory when the session ends', () => {
    const session = beginSession({ root });
    saveCapture(session, 'frame.png', Buffer.alloc(16));

    expect(endSession(session)).toBe(true);
    expect(fs.existsSync(session.directory)).toBe(false);
    expect(fs.existsSync(root)).toBe(true);
    expect(readActiveSession(root)).toBeNull();
  });

  it('refuses to end a session outside its root', () => {
    expect(() => endSession({ root, directory: path.join(root, '..', 'elsewhere'), pid: 1, startedAt: '' })).toThrow(
      /outside the capture root/,
    );
  });
});

describe('abandoned-session sweep', () => {
  it('removes a dead process and keeps the current and live ones', () => {
    const dead = path.join(root, 'session-999999-2026-12-03T00-00-00-000Z');
    const current = path.join(root, 'session-1-2026-12-03T00-00-00-000Z');
    const live = path.join(root, 'session-2-2026-12-03T00-00-00-000Z');

    const livePid = 424242;
    const originalKill = process.kill.bind(process);
    let livePidWasChecked = false;
    const killSpy = vi.spyOn(process, 'kill').mockImplementation((pid, signal) => {
      if (pid === livePid && signal === 0) {
        livePidWasChecked = true;
        return true;
      }
      return originalKill(pid, signal);
    });

    writeSession(dead, { pid: 999999, startedAt: new Date().toISOString() });
    writeSession(current, { pid: process.pid, startedAt: new Date().toISOString() });
    writeSession(live, { pid: livePid, startedAt: new Date().toISOString() });

    let removed;
    try {
      removed = sweepAbandonedSessions({ root });
      expect(livePidWasChecked).toBe(true);
    } finally {
      killSpy.mockRestore();
    }
    expect(removed).toEqual([dead]);
    expect(fs.existsSync(dead)).toBe(false);
    expect(fs.existsSync(current)).toBe(true);
    expect(fs.existsSync(live)).toBe(true);
  });

  it('protects the running session even when its metadata carries the pid as a string', () => {
    const stringPid = path.join(root, 'session-string-2026-12-03T00-00-00-000Z');
    // Old enough to look abandoned by age alone: only the pid keeps it alive.
    writeSession(stringPid, {
      pid: String(process.pid),
      startedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    });

    const removed = sweepAbandonedSessions({ root });

    expect(removed).toEqual([]);
    expect(fs.existsSync(stringPid)).toBe(true);
  });

  it('gives a metadata-less directory a startup grace window, then sweeps it', () => {
    const starting = path.join(root, 'session-new-2026-12-03T00-00-00-000Z');
    const abandoned = path.join(root, 'session-old-2026-12-03T00-00-00-000Z');
    writeSession(starting, null, { ageMs: 60_000 });
    writeSession(abandoned, null, { ageMs: 2 * 60 * 60 * 1000 });

    const removed = sweepAbandonedSessions({ root });

    expect(removed).toEqual([abandoned]);
    expect(fs.existsSync(starting)).toBe(true);
  });
});

describe('saveCapture', () => {
  it('overwrites the same filename instead of accumulating captures', () => {
    const session = beginSession({ root });

    saveCapture(session, 'audio-quality-report.json', '{"first":true}');
    saveCapture(session, 'audio-quality-report.json', '{"second":true}');

    const files = fs.readdirSync(session.directory).filter((name) => name !== 'session.json');
    expect(files).toEqual(['audio-quality-report.json']);
    expect(fs.readFileSync(path.join(session.directory, files[0]), 'utf8')).toBe('{"second":true}');
  });

  it('refuses a name that is not a plain file name', () => {
    const session = beginSession({ root });
    expect(() => saveCapture(session, '../escape.png', Buffer.alloc(4))).toThrow(/plain file name/);
    expect(() => saveCapture(session, 'nested/frame.png', Buffer.alloc(4))).toThrow(/plain file name/);
    expect(() => saveCapture(session, 'frame?.png', Buffer.alloc(4))).toThrow(/unsupported characters/);
  });

  it('refuses a file above the per-file limit', () => {
    const session = beginSession({ root });
    expect(() => saveCapture(session, 'huge.png', Buffer.alloc(2048), { limits: TIGHT_LIMITS })).toThrow(
      /per-file limit/,
    );
  });

  it('keeps the session inside its byte quota by evicting the oldest capture', () => {
    const session = beginSession({ root });
    const limits = { ...TIGHT_LIMITS, sessionBytes: 1500 };

    const names = ['a.png', 'b.png', 'c.png'];
    names.forEach((name, index) => {
      saveCapture(session, name, Buffer.alloc(700, index), { limits });
      const stamp = new Date(Date.now() - (names.length - index) * 10_000);
      fs.utimesSync(path.join(session.directory, name), stamp, stamp);
    });

    const files = fs.readdirSync(session.directory).filter((name) => name !== 'session.json');
    expect(sessionBytes(session)).toBeLessThanOrEqual(limits.sessionBytes);
    expect(files).not.toContain('a.png');
    expect(files).toContain('c.png');
  });

  it('never writes outside the capture root', () => {
    const session = beginSession({ root });
    const result = saveCapture(session, 'frame.png', Buffer.alloc(8));
    expect(isWithinCaptureRoot(root, result.path)).toBe(true);
  });
});
