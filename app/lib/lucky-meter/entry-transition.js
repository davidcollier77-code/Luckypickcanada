/**
 * Presentation state for the Lucky Meter entry transition.
 *
 * This is not a loader. It owns no queue, fetch, adapter, timer or cache. It:
 *   - records that the visitor committed to the entry, inside the press;
 *   - starts the existing hub's critical preparation for `lucky-meter`;
 *   - records the destination's own reveal signal;
 *   - tells the one transition component when to show and when to end.
 *
 * The Resource-Readiness Hub stays the only preparation system, and
 * `DailyResonance` stays the owner of its reveal.
 */

import { prepareExperience } from '../resource-readiness.js';

/**
 * The one bounded preparation window. The entry transition uses it while the
 * cover is opaque, and the destination uses the same value for a direct visit
 * that has not produced a renderer surface yet. It is not a first-frame bound:
 * the scene's own watchdog owns that hand-off once its surface exists.
 */
export const LUCKY_METER_ENTRY_CAP_MS = 12_000;
export const LUCKY_METER_ENTRY_CAP_SLOW_MS = 20_000;

/**
 * @param {{ saveData?: boolean, networkClass?: string }|null} [plan]
 * @returns {number} Milliseconds.
 */
export function getLuckyMeterEntryCapMs(plan) {
  if (plan?.saveData || plan?.networkClass === 'slow') {
    return LUCKY_METER_ENTRY_CAP_SLOW_MS;
  }
  return LUCKY_METER_ENTRY_CAP_MS;
}

const listeners = new Set();

let state = {
  phase: 'idle',
  trigger: null,
  startedAt: null,
  routeRevealed: false,
  exitReason: null,
  generation: 0,
};

function snapshot() {
  return {
    phase: state.phase,
    trigger: state.trigger,
    startedAt: state.startedAt,
    routeRevealed: state.routeRevealed,
    exitReason: state.exitReason,
    generation: state.generation,
  };
}

function emit() {
  const value = snapshot();
  for (const listener of [...listeners]) {
    try {
      listener(value);
    } catch {
      // A subscriber cannot break the entry or the navigation.
    }
  }
}

/**
 * The current entry state. Returns a copy; callers cannot mutate it.
 *
 * @returns {{
 *   phase: 'idle'|'preparing'|'revealing',
 *   trigger: string|null,
 *   startedAt: number|null,
 *   routeRevealed: boolean,
 *   exitReason: string|null,
 *   generation: number,
 * }}
 */
export function getLuckyMeterEntryState() {
  return snapshot();
}

/**
 * @param {(state: ReturnType<typeof getLuckyMeterEntryState>) => void} listener
 * @returns {() => void} Unsubscribe.
 */
export function subscribeLuckyMeterEntry(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Starts one entry. Repeated presses share the first entry: a second call is a
 * no-op while the transition is active.
 *
 * The hub run is started here, synchronously, so it begins inside the visitor's
 * press rather than after React commits the overlay. A press is committed
 * intent, so this is a critical run and the speculative hover policy does not
 * suppress it.
 *
 * @param {{ trigger?: string }} [options]
 * @returns {ReturnType<typeof getLuckyMeterEntryState>}
 */
export function beginLuckyMeterEntry({ trigger = 'press' } = {}) {
  if (typeof window === 'undefined') return snapshot();
  if (state.phase !== 'idle') return snapshot();

  state = {
    phase: 'preparing',
    trigger,
    startedAt: performance.now(),
    routeRevealed: false,
    exitReason: null,
    generation: state.generation + 1,
  };
  emit();

  void prepareExperience('lucky-meter', {
    priority: 'critical',
    trigger: `entry:${trigger}`,
  }).catch(() => {
    // The hub reports failures in its snapshot. A rejected preparation must
    // never become an unhandled rejection or a stuck transition.
  });

  return snapshot();
}

/**
 * Records the destination's reveal. Only the full route reports it; the compact
 * widget never starts an entry.
 *
 * @param {{ revealed?: boolean }} [signal]
 */
export function reportLuckyMeterEntryRoute({ revealed = false } = {}) {
  if (state.phase === 'idle') return;
  if (revealed && !state.routeRevealed) {
    state = { ...state, routeRevealed: true };
    emit();
  }
}

/**
 * Moves an active entry into its exit presentation. The reason is recorded
 * now, so diagnostics can read why the fade started instead of guessing from
 * the wait.
 */
export function markLuckyMeterEntryRevealing(reason = null) {
  if (state.phase !== 'preparing') return;
  state = { ...state, phase: 'revealing', exitReason: reason ?? state.exitReason };
  emit();
}

/**
 * Ends the entry. Idempotent, and it advances the generation so a pending
 * bounded timer from the previous entry cannot act on a new one.
 *
 * @param {string} [reason]
 */
export function endLuckyMeterEntry(reason = 'done') {
  if (state.phase === 'idle') return;
  state = {
    phase: 'idle',
    trigger: null,
    startedAt: null,
    routeRevealed: false,
    exitReason: reason,
    generation: state.generation + 1,
  };
  emit();
}

/** Test-only reset. Not used by a visitor route. */
export function resetLuckyMeterEntry() {
  state = {
    phase: 'idle',
    trigger: null,
    startedAt: null,
    routeRevealed: false,
    exitReason: null,
    generation: state.generation + 1,
  };
  listeners.clear();
}

export default beginLuckyMeterEntry;
