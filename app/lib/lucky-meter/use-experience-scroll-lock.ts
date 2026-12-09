'use client';

import { useEffect } from 'react';
import { lockExperienceScroll } from './experience-scroll';

/**
 * Applies the full-route scroll lock while `active` is true.
 *
 * The hook is intentionally thin: the lock and its exact restore path live in
 * `experience-scroll.js`, where they can be tested without React. The caller
 * passes `!isCompact && !dockReady`, so the compact widget never locks and the
 * finished dock unlocks the page for the closing note and footer.
 *
 * @param active Whether the full experience is still active.
 */
export function useExperienceScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return undefined;
    return lockExperienceScroll();
  }, [active]);
}
