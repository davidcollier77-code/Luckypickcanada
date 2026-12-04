import fs from 'node:fs';
import path from 'node:path';
import { endSession, isWithinCaptureRoot, readActiveSession, resolveCaptureRoot } from './capture-store';

/**
 * Ends one Workbench run.
 *
 * The session's own directory is removed, together with the run's Playwright
 * output directory. Both are inside the resolved capture root and are checked
 * against it before anything is deleted: this is the only place in the suite
 * that removes files, and it must never be able to reach further than the
 * sandbox it created.
 *
 * A run that was killed before this ran leaves its session behind; the next
 * `beginSession` sweeps it once its process is gone.
 */
export default async function workbenchGlobalTeardown() {
  const root = resolveCaptureRoot();
  const session = readActiveSession(root);
  if (!session) {
    console.log('[workbench] no capture session to clean up');
    return;
  }

  const outputDirectory = path.join(root, 'playwright-output');
  if (isWithinCaptureRoot(root, outputDirectory)) {
    try {
      fs.rmSync(outputDirectory, { recursive: true, force: true });
    } catch {
      // Left for the next run's own cleanup.
    }
  }

  const removed = endSession(session);
  console.log(
    `[workbench] capture session ${removed ? 'removed' : 'left for the next sweep'}: ${session.directory}`,
  );
}
