'use client';

import { useSyncExternalStore } from 'react';
import {
  formatDailyResetRemaining,
  getDailyResetState,
} from '../app/lib/daily-reset';

/**
 * One store owns the only countdown timer. Every display subscribes to the
 * same snapshot, so Card Reveal, Crystal Ball and Lucky Meter cannot drift.
 */
const listeners = new Set();
let timeoutId = null;
let currentNow = 0;

function notify() {
  currentNow = Date.now();
  for (const listener of [...listeners]) listener();
}

/**
 * Re-arms the shared clock for the next whole second.
 *
 * Aligning every tick to the second boundary is what keeps a displayed frame
 * close to the clock: a callback the browser delivered late re-aligns
 * immediately instead of carrying its delay into the frames that follow, so a
 * starved renderer shows a frame at most one interval old rather than drifting
 * further behind the visitor's clock. Every frame is still computed from
 * `Date.now()`, so no error accumulates.
 */
function scheduleTick() {
  if (timeoutId !== null || listeners.size === 0) return;

  // The delay is a number derived from `Date.now()`, never a string and never
  // data from a request, so it cannot carry injectable code. DS172411 is
  // dispositioned at the call site the way the rest of this repository does it.
  const id = /* DevSkim: ignore DS172411 */ window.setTimeout(() => {
    // `clearTimeout` cannot cancel a task the browser has already queued, so a
    // callback can still run after its timer was superseded. It must not clear
    // the newer handle, and it must not arm a second chain.
    if (timeoutId !== id) return;

    timeoutId = null;
    try {
      notify();
    } finally {
      // A listener that throws must not leave the shared clock disarmed.
      scheduleTick();
    }
  }, 1000 - (Date.now() % 1000));

  timeoutId = id;
}

function handleWake() {
  if (listeners.size > 0) notify();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') handleWake();
}

/**
 * Registers a listener and returns its unsubscribe function. Exported so the
 * shared timer contract can be exercised directly by the unit suite.
 *
 * @param {() => void} listener
 * @returns {() => void}
 */
export function subscribe(listener) {
  listeners.add(listener);

  if (listeners.size === 1) {
    currentNow = Date.now();
    scheduleTick();
    window.addEventListener('focus', handleWake);
    window.addEventListener('pageshow', handleWake);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
      currentNow = 0;
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('pageshow', handleWake);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

function getSnapshot() {
  return currentNow;
}

function getServerSnapshot() {
  return 0;
}

/**
 * Reads the shared next-local-midnight countdown.
 *
 * @returns {{ ready: boolean, now: number, dateKey: string | null, deadlineMs: number, remainingMs: number, formatted: string }}
 *   `ready` is false during server rendering and the first hydration paint.
 *   `now` is the shared one-second clock timestamp, so time-of-day displays can
 *   update from the same interval as the countdown instead of starting another.
 */
export function useDailyResetCountdown() {
  const now = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (now === 0) {
    return {
      ready: false,
      now: 0,
      dateKey: null,
      deadlineMs: 0,
      remainingMs: 0,
      formatted: '--:--:--',
    };
  }

  const state = getDailyResetState(new Date(now));
  return {
    ready: true,
    now,
    ...state,
    formatted: formatDailyResetRemaining(state.remainingMs),
  };
}
