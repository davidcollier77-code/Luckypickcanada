import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `components/DailyResonance.tsx.orig` and `components/DailyResonance.tsx.rej`
 * were patch backups left behind by an old apply attempt. They were tracked, so
 * a clone carried them even though nothing referenced them and the rejected
 * hunk had long since been applied to the real component. This guards their
 * removal so they cannot be reintroduced as source.
 */
const REMOVED_PATCH_ARTIFACTS = [
  'components/DailyResonance.tsx.orig',
  'components/DailyResonance.tsx.rej',
];

describe('obsolete patch artifacts', () => {
  it.each(REMOVED_PATCH_ARTIFACTS)('%s is gone from the tree', (path) => {
    expect(existsSync(join(process.cwd(), path))).toBe(false);
  });

  it('keeps the real component and the rest of the tree untouched', () => {
    expect(existsSync(join(process.cwd(), 'components/DailyResonance.tsx'))).toBe(true);
    // The removal is limited to the two DailyResonance artifacts; an unrelated
    // backup elsewhere is outside that task and must not be swept up here.
    expect(existsSync(join(process.cwd(), 'app/lucky-card-reveal.js.orig'))).toBe(true);
  });
});
