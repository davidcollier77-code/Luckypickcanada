'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { shouldPrefetchOnIntent } from '../app/lib/adaptive-performance';
import { useAdaptivePlan } from '../app/lib/use-adaptive-plan';
import {
  configureRoutePrefetch,
  prepareExperience,
  prepareExperiencesWhenIdle,
  whenIdle,
  whenPageSettled,
} from '../app/lib/resource-readiness';
import { HOMEPAGE_LIKELY_NEXT, experiencesForPath } from '../app/lib/resource-readiness-manifest';
import { beginLuckyMeterEntry, endLuckyMeterEntry } from '../app/lib/lucky-meter/entry-transition';
import { playButtonClick, preloadButtonClick } from '../app/lib/audio';

// One delegated press path for every action control. Plain navigation links are
// not included: the click belongs to buttons and button-styled actions, not to
// ordinary text navigation. The selector is shared by the preparation and the
// playback listener so both recognise the same controls.
const PRESS_SELECTOR =
  'button, [role="button"], a.gold-3d-btn, a.story-link, a.secondary-action-btn';

/**
 * Maps a delegated link event to the experience that link leads to. Only
 * same-origin, root-relative links participate; an API, external site or
 * non-registered route is ignored instead of guessed.
 *
 * @param {Event} event
 * @returns {string[]} Experience ids for the link's path.
 */
function experiencesForLinkEvent(event) {
  const target = event?.target;
  if (!target || typeof target.closest !== 'function') return [];
  const link = target.closest('a[href]');
  if (!link) return [];
  const href = link.getAttribute('href');
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return [];
  return experiencesForPath(href);
}

/**
 * Mounts the site-wide resource-readiness hub. It renders nothing and owns no
 * artwork, copy or layout.
 *
 * Responsibilities are deliberately small:
 *   - gives the hub the Next.js router prefetcher for `code` resources;
 *   - prepares the current route's registered resources in an idle period, so
 *     the first paint and hero artwork are never delayed;
 *   - on the homepage, prepares a short, plan-bounded list of likely next
 *     experiences only after the page has loaded and spare capacity exists;
 *   - turns hover, focus and press on registered links into preparation intent,
 *     using the existing prefetch policy rather than a new listener per link.
 *
 * Active-experience protection lives in the hub and is called by the reveal and
 * Daily Resonance animations themselves, not by this component.
 *
 * @returns {null} No rendered output.
 */
export default function ResourceReadiness() {
  const pathname = usePathname();
  const router = useRouter();
  const entryPressTargetRef = useRef(null);
  const entryPressPointerIdRef = useRef(null);
  const plan = useAdaptivePlan();
  const planRef = useRef(plan);
  const routerRef = useRef(router);
  const pathnameRef = useRef(pathname);

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    routerRef.current = router;
    configureRoutePrefetch((route) => routerRef.current.prefetch(route));
    return () => configureRoutePrefetch(null);
  }, [router]);

  // Current route: idle, and only after the page has settled. The page's own
  // markup, hero image and LCP always win; a slow connection must not have hub
  // preparation competing with its largest paint.
  useEffect(() => {
    const ids = experiencesForPath(pathname);
    if (ids.length === 0) return undefined;
    let cancelIdle = () => {};
    const cancelSettled = whenPageSettled(() => {
      cancelIdle = whenIdle(
        () => {
          for (const id of ids) {
            void prepareExperience(id, { priority: 'critical', trigger: 'route' });
          }
        },
        { timeout: 1200 },
      );
    });
    return () => {
      cancelSettled();
      cancelIdle();
    };
  }, [pathname]);

  // Homepage: wait for load plus a quiet LCP/resource window, then use idle
  // capacity. This is what keeps background preparation out of the load and LCP
  // window on slow connections, where `load` can precede the largest paint.
  useEffect(() => {
    if (pathname !== '/') return undefined;

    let cancelled = false;
    let cancelIdle = () => {};
    const cancelSettled = whenPageSettled(() => {
      if (cancelled) return;
      if (planRef.current?.prefetch === 'none') return;
      cancelIdle = prepareExperiencesWhenIdle(HOMEPAGE_LIKELY_NEXT, {
        trigger: 'homepage-idle',
      });
    });

    return () => {
      cancelled = true;
      cancelSettled();
      cancelIdle();
    };
  }, [pathname]);

  // One delegated listener set for the whole site: no per-link subscription and
  // no competing preloader. The Next.js router still owns route prefetching.
  useEffect(() => {
    const handleHover = (event) => {
      if (!shouldPrefetchOnIntent(planRef.current, 'hover')) return;
      for (const id of experiencesForLinkEvent(event)) {
        void prepareExperience(id, { priority: 'intent', trigger: 'hover' });
      }
    };

    const handleStrongIntent = (event) => {
      if (!shouldPrefetchOnIntent(planRef.current, 'strong')) return;
      for (const id of experiencesForLinkEvent(event)) {
        void prepareExperience(id, { priority: 'intent', trigger: 'focus-or-press' });
      }
    };

    // The Lucky Meter entry belongs to the homepage press. It starts the same
    // entry as the gold control, so a pointer press, a keyboard focus and an
    // Enter activation all reach one transition. Off the homepage a press is an
    // ordinary route change and starts nothing extra.
    const handleEntryPress = (event) => {
      if (pathnameRef.current !== '/') return;
      if (!experiencesForLinkEvent(event).includes('lucky-meter')) return;
      // A modified or secondary press opens the destination elsewhere, so it
      // must not start a covering entry in this tab.
      if (
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
        || (event.type === 'pointerdown' && event.button !== 0)
      ) {
        return;
      }
      if (event.type === 'pointerdown') {
        const link = event.target instanceof Element
          ? event.target.closest('a[href="/lucky-meter"]')
          : null;
        // The first pointer keeps ownership of the active press. A secondary
        // touch must not overwrite the pointer whose release or cancellation
        // will end this entry.
        if (link && entryPressPointerIdRef.current === null) {
          entryPressTargetRef.current = link;
          entryPressPointerIdRef.current = event.pointerId;
        }
      } else {
        entryPressTargetRef.current = null;
        entryPressPointerIdRef.current = null;
      }
      // Only the committed click activates the welcome voice; pointerdown
      // prepares the entry and a cancelled press never reaches this branch.
      beginLuckyMeterEntry({ trigger: 'homepage-link', welcomeVoice: event.type === 'click' });
    };

    // A mouse press that leaves the link still fires pointerup, but not click
    // or pointercancel. End the entry instead of holding the page until the
    // bound; a pointerup inside the link lets its click navigate normally.
    const handleEntryPointerUp = (event) => {
      const link = entryPressTargetRef.current;
      if (!link) return;
      if (event.pointerId !== entryPressPointerIdRef.current) return;
      entryPressTargetRef.current = null;
      entryPressPointerIdRef.current = null;
      if (event.target instanceof Node && link.contains(event.target)) return;
      endLuckyMeterEntry('cancelled');
    };

    // A press that becomes a scroll or a context menu does not navigate, so the
    // entry must end instead of waiting for its bound.
    const handleEntryCancel = (event) => {
      if (event.type === 'pointercancel') {
        const link = entryPressTargetRef.current;
        if (!link) return;
        // A pointercancel can be dispatched at the document or at the overlay
        // rather than at the link, so its target no longer identifies the CTA.
        // Match its pointer id to the press that started the entry so another
        // pointer being cancelled cannot end this one.
        if (event.pointerId !== entryPressPointerIdRef.current) return;
        entryPressTargetRef.current = null;
        entryPressPointerIdRef.current = null;
        if (pathnameRef.current !== '/') return;
        endLuckyMeterEntry('cancelled');
        return;
      }
      entryPressTargetRef.current = null;
      entryPressPointerIdRef.current = null;
      if (pathnameRef.current !== '/') return;
      if (!experiencesForLinkEvent(event).includes('lucky-meter')) return;
      endLuckyMeterEntry('cancelled');
    };

    document.addEventListener('pointerover', handleHover, { passive: true });
    document.addEventListener('focusin', handleStrongIntent);
    document.addEventListener('pointerdown', handleStrongIntent, { passive: true });
    document.addEventListener('pointerdown', handleEntryPress, { passive: true });
    document.addEventListener('pointercancel', handleEntryCancel, { passive: true });
    document.addEventListener('pointerup', handleEntryPointerUp, true);
    document.addEventListener('contextmenu', handleEntryCancel, true);
    document.addEventListener('click', handleEntryPress, true);

    return () => {
      document.removeEventListener('pointerover', handleHover);
      document.removeEventListener('focusin', handleStrongIntent);
      document.removeEventListener('pointerdown', handleStrongIntent);
      document.removeEventListener('pointerdown', handleEntryPress);
      document.removeEventListener('pointercancel', handleEntryCancel);
      document.removeEventListener('pointerup', handleEntryPointerUp, true);
      document.removeEventListener('contextmenu', handleEntryCancel, true);
      document.removeEventListener('click', handleEntryPress, true);
    };
  }, []);

  // The site's single press-sound path. The first pointer or key intent only
  // prepares the recording, so the context can resume inside that activation;
  // the capture-phase click then plays one click for an enabled action. Hover
  // never reaches this listener, and a disabled control is ignored. Existing
  // handlers that also call playButtonClick() collapse into its repeat window.
  useEffect(() => {
    let prepared = false;
    const prepare = () => {
      if (prepared) return;
      prepared = true;
      void preloadButtonClick();
    };

    const handlePress = (event) => {
      if (event.button && event.button !== 0) return;
      const target = event.target instanceof Element ? event.target.closest(PRESS_SELECTOR) : null;
      if (!target) return;
      if (target.matches(':disabled') || target.getAttribute('aria-disabled') === 'true') return;
      if (target.hasAttribute('data-no-button-sound')) return;
      void playButtonClick();
    };

    document.addEventListener('pointerdown', prepare, { passive: true, once: true });
    document.addEventListener('keydown', prepare, { once: true });
    document.addEventListener('click', handlePress, true);

    return () => {
      document.removeEventListener('pointerdown', prepare);
      document.removeEventListener('keydown', prepare);
      document.removeEventListener('click', handlePress, true);
    };
  }, []);

  return null;
}
