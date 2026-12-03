/**
 * Temporary capture storage for the Creative Workbench suite.
 *
 * Captures are diagnostics, not evidence. They belong outside the Git tree, they
 * are reused instead of accumulated, and they are removed when the session ends.
 * A run that is killed leaves a session behind, so the next startup sweeps the
 * ones it can prove are abandoned — a dead process, or a session older than the
 * abandonment window.
 *
 * Three boundaries are absolute, because a capture store that can delete the
 * wrong thing is worse than no capture store at all:
 *
 *   1. Nothing is ever created or deleted outside the resolved root.
 *   2. A session is never swept while its process is alive, and the current
 *      session is never swept at all.
 *   3. Site artwork and assets live in `public/`, which is never a capture root
 *      (a root inside the repository is refused outright).
 *
 * This module is Node-only. The browser writes nothing to disk: the Workbench
 * hands a PNG back as a data URL and Playwright decides what, if anything, to
 * keep.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Capture quotas. Kept together so the README and the tests agree. */
export const CAPTURE_LIMITS = Object.freeze({
  /** A single capture larger than this is refused, not truncated. */
  fileBytes: 25 * 1024 * 1024,
  /** Everything one session has written. */
  sessionBytes: 128 * 1024 * 1024,
  /** Everything every session under the root has written. */
  totalBytes: 512 * 1024 * 1024,
  /** A session whose process is gone may be swept after this age. */
  abandonedAfterMs: 12 * 60 * 60 * 1000,
  /** A directory without readable metadata this young is treated as starting up. */
  startupGraceMs: 5 * 60 * 1000,
});

const ROOT_DIRECTORY_NAME = 'lucky-pick-workbench';
const SESSION_PREFIX = 'session-';
const POINTER_FILE = '.active-session';

export interface CaptureSession {
  root: string;
  directory: string;
  pid: number;
  startedAt: string;
}

export interface CaptureLimits {
  fileBytes: number;
  sessionBytes: number;
  totalBytes: number;
  abandonedAfterMs: number;
  startupGraceMs: number;
}

function isInside(parent: string, candidate: string): boolean {
  const relative = path.relative(parent, candidate);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** Whether a path is genuinely below the capture root (used by teardown). */
export function isWithinCaptureRoot(root: string, candidate: string): boolean {
  return isInside(path.resolve(root), path.resolve(candidate));
}

/**
 * Resolves the capture root and refuses one that would put captures in the
 * repository. `os.tmpdir()` is genuinely outside the checkout on every platform
 * this project runs on; an override still has to pass the same check.
 */
export function resolveCaptureRoot({
  tmpdir = os.tmpdir(),
  repoRoot = process.cwd(),
  override,
}: { tmpdir?: string; repoRoot?: string; override?: string } = {}): string {
  const root = path.resolve(override ?? path.join(tmpdir, ROOT_DIRECTORY_NAME));
  const repository = path.resolve(repoRoot);
  if (root === repository || isInside(repository, root) || isInside(root, repository)) {
    throw new Error(
      `Refusing capture root "${root}": it overlaps the repository at "${repository}". Captures are temporary and must live outside the Git tree.`,
    );
  }
  return root;
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, '-');
}

function processAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM means the process exists but belongs to another user.
    return (error as NodeJS.ErrnoException)?.code === 'EPERM';
  }
}

function readSessionMetadata(directory: string): { pid?: number | string; startedAt?: string } | null {
  try {
    const raw = fs.readFileSync(path.join(directory, 'session.json'), 'utf8');
    const parsed = JSON.parse(raw) as { pid?: number | string; startedAt?: string };
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function listSessionDirectories(root: string): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith(SESSION_PREFIX))
    .map((entry) => path.join(root, entry.name));
}

/**
 * Removes sessions that are provably finished and leaves every other one alone.
 *
 * @returns The directories that were removed.
 */
export function sweepAbandonedSessions({
  root,
  pid = process.pid,
  now = new Date(),
  limits = CAPTURE_LIMITS,
}: {
  root: string;
  pid?: number;
  now?: Date;
  limits?: CaptureLimits;
}): string[] {
  const removed: string[] = [];
  for (const directory of listSessionDirectories(root)) {
    if (!isInside(root, directory)) continue;

    const metadata = readSessionMetadata(directory);
    if (!metadata) {
      // No readable metadata: either a session that is starting up right now or
      // a directory that was never finished. Only the former is protected, and
      // only for the grace window.
      try {
        const age = now.getTime() - fs.statSync(directory).mtimeMs;
        if (age < limits.startupGraceMs) continue;
      } catch {
        continue;
      }
    } else {
      // Compare numerically: the running session must never sweep itself, and a
      // metadata file written by another serializer could carry the pid as a
      // string. `processAlive` below already reads it the same way.
      if (Number(metadata.pid) === pid) continue;
      const startedAt = metadata.startedAt ? Date.parse(metadata.startedAt) : Number.NaN;
      const age = Number.isFinite(startedAt) ? now.getTime() - startedAt : Number.POSITIVE_INFINITY;
      const abandoned = !processAlive(Number(metadata.pid)) || age > limits.abandonedAfterMs;
      if (!abandoned) continue;
    }

    try {
      fs.rmSync(directory, { recursive: true, force: true });
      removed.push(directory);
    } catch {
      // A directory that cannot be removed is not worth failing a test run for;
      // the next sweep tries again.
    }
  }
  return removed;
}

function walkFiles(directory: string, depth = 0): { path: string; size: number; mtimeMs: number }[] {
  if (depth > 3) return [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const files: { path: string; size: number; mtimeMs: number }[] = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(target, depth + 1));
      continue;
    }
    if (!entry.isFile() || entry.name === 'session.json') continue;
    try {
      const stat = fs.statSync(target);
      files.push({ path: target, size: stat.size, mtimeMs: stat.mtimeMs });
    } catch {
      // A file removed between listing and stat is simply gone.
    }
  }
  return files;
}

function totalSize(files: { size: number }[]): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}

/**
 * Deletes the oldest files inside `directory` until the total reaches `limit`.
 * `keep` is never deleted: it is the capture this call just wrote.
 */
function evictOldest(
  directory: string,
  limit: number,
  keep: string,
  withinRoot: string,
): string[] {
  const files = walkFiles(directory).sort((a, b) => a.mtimeMs - b.mtimeMs);
  let size = totalSize(files);
  const removed: string[] = [];
  for (const file of files) {
    if (size <= limit) break;
    if (file.path === keep) continue;
    if (!isInside(withinRoot, file.path)) continue;
    try {
      fs.rmSync(file.path, { force: true });
      size -= file.size;
      removed.push(file.path);
    } catch {
      // Leave it for the next pass rather than failing the caller.
    }
  }
  return removed;
}

const exitHooks = new Set<string>();
function registerExitCleanup(directory: string): void {
  if (exitHooks.has(directory)) return;
  exitHooks.add(directory);
  process.on('exit', () => {
    try {
      fs.rmSync(directory, { recursive: true, force: true });
    } catch {
      // Best effort: the next startup's sweep covers a directory that survives.
    }
  });
}

/**
 * Starts a capture session: sweeps abandoned sessions, creates this run's
 * directory and records the pointer the teardown reads.
 */
export function beginSession({
  root,
  pid = process.pid,
  now = new Date(),
  limits = CAPTURE_LIMITS,
}: {
  root: string;
  pid?: number;
  now?: Date;
  limits?: CaptureLimits;
}): CaptureSession {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  sweepAbandonedSessions({ root, pid, now, limits });

  const directory = path.join(root, `${SESSION_PREFIX}${pid}-${stamp(now)}`);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const session: CaptureSession = { root, directory, pid, startedAt: now.toISOString() };
  fs.writeFileSync(
    path.join(directory, 'session.json'),
    `${JSON.stringify({ pid, startedAt: session.startedAt, runner: 'playwright-workbench' }, null, 2)}\n`,
  );
  fs.writeFileSync(path.join(root, POINTER_FILE), `${directory}\n`);
  registerExitCleanup(directory);
  return session;
}

/** Reads the pointer written by `beginSession`, if any. */
export function readActiveSession(root: string): CaptureSession | null {
  try {
    const directory = fs.readFileSync(path.join(root, POINTER_FILE), 'utf8').trim();
    if (!directory || !isInside(root, directory)) return null;
    const metadata = readSessionMetadata(directory);
    return {
      root,
      directory,
      pid: Number(metadata?.pid ?? 0),
      startedAt: metadata?.startedAt ?? '',
    };
  } catch {
    return null;
  }
}

/** Rejects anything that is not a plain file name inside the session. */
export function captureFileName(name: string): string {
  const base = path.basename(String(name ?? ''));
  if (!base || base === '.' || base === '..' || base !== String(name)) {
    throw new Error(`Capture name "${name}" must be a plain file name.`);
  }
  if (!/^[A-Za-z0-9._-]+$/.test(base)) {
    throw new Error(`Capture name "${base}" contains unsupported characters.`);
  }
  return base;
}

/**
 * Writes one capture and keeps the store inside its quotas.
 *
 * The filename is stable per capture, so re-running a step overwrites its own
 * output instead of leaving a numbered copy behind.
 */
export function saveCapture(
  session: CaptureSession,
  name: string,
  data: Buffer | Uint8Array | string,
  { limits = CAPTURE_LIMITS }: { limits?: CaptureLimits } = {},
): { path: string; bytes: number; evicted: string[] } {
  const fileName = captureFileName(name);
  const target = path.join(session.directory, fileName);
  if (!isInside(session.root, target)) {
    throw new Error(`Refusing to write "${target}" outside the capture root.`);
  }

  const buffer = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
  if (buffer.byteLength > limits.fileBytes) {
    throw new Error(
      `Capture "${fileName}" is ${buffer.byteLength} bytes; the per-file limit is ${limits.fileBytes}.`,
    );
  }

  fs.writeFileSync(target, buffer);

  const evicted = [
    ...evictOldest(session.directory, limits.sessionBytes, target, session.root),
    ...evictOldest(session.root, limits.totalBytes, target, session.root),
  ];

  return { path: target, bytes: buffer.byteLength, evicted };
}

/** Bytes written by one session, excluding its metadata file. */
export function sessionBytes(session: CaptureSession): number {
  return totalSize(walkFiles(session.directory));
}

/** Bytes written by every session under the root. */
export function totalBytes(root: string): number {
  return totalSize(walkFiles(root));
}

/**
 * Ends the session: its directory and the pointer are removed.
 * Nothing outside the session directory is touched.
 */
export function endSession(session: CaptureSession): boolean {
  if (!isInside(session.root, session.directory)) {
    throw new Error(`Refusing to remove "${session.directory}": it is outside the capture root.`);
  }
  let removed = false;
  try {
    fs.rmSync(session.directory, { recursive: true, force: true });
    removed = true;
  } catch {
    removed = false;
  }
  try {
    fs.rmSync(path.join(session.root, POINTER_FILE), { force: true });
  } catch {
    // A missing pointer is already the desired state.
  }
  return removed;
}
