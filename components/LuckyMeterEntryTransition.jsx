'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  getExperienceReadiness,
  subscribeToExperienceReadiness,
} from '../app/lib/resource-readiness';
import {
  classifyEntryReadiness,
  isEntryCriticalResource,
} from '../app/lib/lucky-meter/entry-readiness';
import {
  endLuckyMeterEntry,
  getLuckyMeterEntryState,
  markLuckyMeterEntryRevealing,
  subscribeLuckyMeterEntry,
} from '../app/lib/lucky-meter/entry-transition';
import { mapleClipPath } from '../app/lib/lucky-meter/maple-clip';
import { prefersReducedMotion } from '../app/lib/graphics-capabilities';
import { useAdaptivePlan } from '../app/lib/use-adaptive-plan';
import styles from './LuckyMeterEntryTransition.module.css';

/**
 * The one full-screen Lucky Meter entry transition.
 *
 * It is mounted once in the root layout, outside the route subtree, so it
 * survives the client navigation from the homepage to the meter. It renders
 * nothing unless the homepage press started an entry.
 *
 * It is presentation only. The Resource-Readiness Hub prepares, the meter
 * route reveals, and this component reads both. It never draws the meter, never
 * plays audio and never creates a canvas, WebGL context or image request.
 *
 * Progress is the settled share of the hub's entry-critical Lucky Meter
 * resources. A resource that is ready, skipped by policy or failed is settled;
 * anything else is pending. Deferred resources such as the sound set are
 * reported separately and never hold the ring or the ready decision. When the
 * hub cannot report states, the ring is indeterminate. No numeric percentage is
 * shown.
 */

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const EXIT_MS = 340;
// A long scene task can hold the main thread after the reveal commit. The exit
// then waits for a frame the browser can actually paint, with a wall-clock
// bound for a hidden or throttled page.
const EXIT_FRAME_BOUND_MS = 1500;
// A new surface must never outlive the page's own fallbacks: the meter stage
// bounds itself at 5 s and the leaves at 1.2 s.
const ENTRY_CAP_MS = 12_000;
const ENTRY_CAP_SLOW_MS = 20_000;

const LEAF_CLIP = mapleClipPath();

function entryCapMs(plan) {
  if (plan?.saveData || plan?.networkClass === 'slow') return ENTRY_CAP_SLOW_MS;
  return ENTRY_CAP_MS;
}

export default function LuckyMeterEntryTransition() {
  const pathname = usePathname();
  const plan = useAdaptivePlan();
  const [entry, setEntry] = useState(getLuckyMeterEntryState);
  const [snapshot, setSnapshot] = useState(null);
  const [readyMs, setReadyMs] = useState(null);
  const exitingRef = useRef(false);
  const exitTimerRef = useRef(0);
  const frameRef = useRef(0);
  const frameBoundRef = useRef(0);
  const startedAtRef = useRef(null);
  const previousPathnameRef = useRef(pathname);

  const active = entry.phase !== 'idle';

  useEffect(() => subscribeLuckyMeterEntry(setEntry), []);

  useEffect(() => {
    if (!active) {
      setSnapshot(null);
      setReadyMs(null);
      exitingRef.current = false;
      startedAtRef.current = null;
      return undefined;
    }
    startedAtRef.current = entry.startedAt;
    // A new entry must not inherit a cancelled entry's pending exit frames or
    // fade timer.
    exitingRef.current = false;
    if (exitTimerRef.current) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = 0;
    }
    if (frameRef.current) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    }
    if (frameBoundRef.current) {
      window.clearTimeout(frameBoundRef.current);
      frameBoundRef.current = 0;
    }
    setSnapshot(getExperienceReadiness('lucky-meter'));
    return subscribeToExperienceReadiness('lucky-meter', setSnapshot);
  }, [active, entry.startedAt]);

  // The transition belongs to the homepage press and its destination only. A
  // Back navigation from the meter must end it, and a navigation anywhere else
  // ends it too, so it can never sit over another page.
  useEffect(() => {
    const previous = previousPathnameRef.current;
    previousPathnameRef.current = pathname;
    if (!active) return;
    if (pathname === '/' && previous !== '/') {
      endLuckyMeterEntry('cancelled');
      return;
    }
    if (pathname === '/' || pathname === '/lucky-meter') return;
    endLuckyMeterEntry('route-change');
  }, [active, pathname]);

  const beginExit = useCallback((reason) => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    const generation = getLuckyMeterEntryState().generation;

    const reveal = () => {
      if (frameRef.current) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = 0;
      }
      if (frameBoundRef.current) {
        window.clearTimeout(frameBoundRef.current);
        frameBoundRef.current = 0;
      }
      // A cancelled entry's pending frame must not reveal or close a later one.
      if (getLuckyMeterEntryState().generation !== generation) return;
      markLuckyMeterEntryRevealing(reason);
      const reduced = prefersReducedMotion();
      exitTimerRef.current = window.setTimeout(() => {
        if (getLuckyMeterEntryState().generation !== generation) return;
        endLuckyMeterEntry(reason);
      }, reduced ? 0 : EXIT_MS);
    };

    // Two frames after the reveal signal: the first lets the route commit its
    // reveal, the second proves the main thread can paint again. A 7 s scene
    // task on a software-rendered host otherwise freezes the fade itself.
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = window.requestAnimationFrame(reveal);
    });
    frameBoundRef.current = window.setTimeout(reveal, EXIT_FRAME_BOUND_MS);
  }, []);

  const classification = classifyEntryReadiness({
    snapshot,
    revealed: entry.routeRevealed,
  });

  // Diagnostics only. The ring counts a skipped resource as settled, so the
  // entry test reads these labels to tell a real preparation (the Spark face
  // loaded) from one that policy skipped. No label carries sensitive data.
  // Match the skip count: only entry-critical resources are named here, so a
  // skipped deferred audio resource cannot appear beside a zero skip count.
  const skippedLabels = (Array.isArray(snapshot?.resources) ? snapshot.resources : [])
    .filter(
      (resource) => isEntryCriticalResource(resource) && resource.state === 'skipped',
    )
    .map((resource) => resource.label ?? resource.key);

  // Report the measured wait once, for diagnostics only. It never times the
  // arrival, the reveal or the exit.
  useEffect(() => {
    if (!classification.ready || readyMs !== null) return;
    const started = startedAtRef.current;
    if (typeof started !== 'number') return;
    setReadyMs(Math.max(0, Math.round(performance.now() - started)));
  }, [classification.ready, readyMs]);

  useEffect(() => {
    if (classification.ready) beginExit('ready');
  }, [beginExit, classification.ready]);

  // The bounded exit. A failed, blocked or silent resource ends the entry and
  // leaves the page's existing fallbacks in charge.
  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setTimeout(() => beginExit('timeout'), entryCapMs(plan));
    return () => window.clearTimeout(timer);
  }, [active, beginExit, entry.generation, plan?.networkClass, plan?.saveData]);

  useEffect(
    () => () => {
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      if (frameBoundRef.current) window.clearTimeout(frameBoundRef.current);
    },
    [],
  );

  if (!active) return null;

  const determinate = classification.determinate;
  const progress = determinate ? classification.progress : 0;
  const arcStyle = determinate
    ? {
        strokeDasharray: `${RING_CIRCUMFERENCE}`,
        strokeDashoffset: `${RING_CIRCUMFERENCE * (1 - progress)}`,
      }
    : {
        strokeDasharray: `${RING_CIRCUMFERENCE * 0.26} ${RING_CIRCUMFERENCE * 0.74}`,
        strokeDashoffset: '0',
      };

  return (
    <div
      data-testid="lucky-meter-entry-transition"
      data-entry-state={entry.phase}
      data-entry-route={pathname === '/lucky-meter' ? 'meter' : 'leaving'}
      data-entry-trigger={entry.trigger ?? undefined}
      data-entry-settled={classification.settled}
      data-entry-total={classification.total}
      data-entry-skipped={classification.skipped}
      data-entry-skipped-labels={skippedLabels.join(',') || undefined}
      data-entry-failed={classification.failed}
      data-entry-deferred-total={classification.deferredTotal}
      data-entry-deferred-settled={classification.deferredSettled}
      data-entry-deferred-pending={classification.deferredPending}
      data-entry-deferred-failed={classification.deferredFailed}
      data-entry-determinate={determinate ? 'true' : 'false'}
      data-entry-experience-state={classification.experienceState ?? 'unknown'}
      data-entry-ready-ms={readyMs ?? undefined}
      data-entry-exit-reason={entry.exitReason ?? undefined}
      className={styles.root}
    >
      <span className={styles.sky} aria-hidden="true" />
      <span className={styles.band} aria-hidden="true" />
      <span className={styles.stars} aria-hidden="true" />
      <span className={styles.glow} aria-hidden="true" />

      <div className={styles.centre}>
        <div className={styles.ring} data-determinate={determinate ? 'true' : 'false'}>
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            <circle className={styles.track} cx="60" cy="60" r={RING_RADIUS} />
            <circle
              className={styles.arc}
              cx="60"
              cy="60"
              r={RING_RADIUS}
              style={arcStyle}
            />
          </svg>
          <span
            className={styles.leaf}
            aria-hidden="true"
            style={{ clipPath: LEAF_CLIP, WebkitClipPath: LEAF_CLIP }}
          />
        </div>

        <p
          className={styles.label}
          role="status"
          aria-live="polite"
          aria-busy={entry.phase === 'preparing'}
        >
          Preparing your Lucky Meter…
        </p>
      </div>
    </div>
  );
}
