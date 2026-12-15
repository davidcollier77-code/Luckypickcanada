import { describe, expect, it } from 'vitest';
import {
  classifyEntryReadiness,
  isEntryCriticalResource,
  isSettledResourceState,
} from '../app/lib/lucky-meter/entry-readiness';

function snapshot(states, state = 'preparing', options = {}) {
  return {
    id: 'lucky-meter',
    version: 8,
    state,
    resources: states.map((resourceState, index) => {
      const entry = typeof resourceState === 'object'
        ? resourceState
        : { state: resourceState };
      return {
        key: `key-${index}`,
        label: `resource-${index}`,
        ...entry,
        ...(options.deferredIndex === index ? { entryCritical: false } : {}),
      };
    }),
  };
}

describe('Lucky Meter entry readiness', () => {
  it('counts ready, skipped and failed as settled and every other state as pending', () => {
    expect(isSettledResourceState({ state: 'ready' })).toBe(true);
    expect(isSettledResourceState({ state: 'skipped' })).toBe(true);
    expect(isSettledResourceState({ state: 'failed' })).toBe(true);
    for (const pending of ['idle', 'queued', 'preparing', 'fetched', 'initialized']) {
      expect(isSettledResourceState({ state: pending })).toBe(false);
    }

    const result = classifyEntryReadiness({
      snapshot: snapshot(['ready', 'skipped', 'preparing', 'fetched']),
      revealed: false,
    });
    expect(result.total).toBe(4);
    expect(result.settled).toBe(2);
    expect(result.pending).toBe(2);
    expect(result.progress).toBe(0.5);
    expect(result.determinate).toBe(true);
    expect(result.deferredTotal).toBe(0);
  });

  it('is ready only when the hub run ended and the route revealed for an all-critical snapshot', () => {
    const settled = snapshot(['ready', 'ready', 'skipped'], 'ready');
    expect(classifyEntryReadiness({ snapshot: settled, revealed: false }).ready).toBe(false);
    expect(classifyEntryReadiness({ snapshot: settled, revealed: true }).ready).toBe(true);
    expect(
      classifyEntryReadiness({ snapshot: snapshot(['ready', 'preparing'], 'preparing'), revealed: true })
        .ready,
    ).toBe(false);
    // A legacy snapshot with every resource settled but the hub still preparing
    // keeps its original complete-preparation contract.
    expect(
      classifyEntryReadiness({ snapshot: snapshot(['ready', 'ready'], 'preparing'), revealed: true })
        .ready,
    ).toBe(false);
  });

  it('defaults missing entryCritical flags to entry-critical', () => {
    expect(isEntryCriticalResource({})).toBe(true);
    expect(isEntryCriticalResource({ entryCritical: true })).toBe(true);
    expect(isEntryCriticalResource({ entryCritical: false })).toBe(false);
  });

  it('does not let pending or delayed deferred audio hold entry after visuals settle', () => {
    // Seven critical resources settled, the audio resource still preparing while
    // the hub run remains honestly in `preparing`.
    const states = [
      'ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'preparing',
    ];
    const preparing = snapshot(states, 'preparing', { deferredIndex: 7 });
    const beforeReveal = classifyEntryReadiness({ snapshot: preparing, revealed: false });
    expect(beforeReveal.total).toBe(7);
    expect(beforeReveal.settled).toBe(7);
    expect(beforeReveal.pending).toBe(0);
    expect(beforeReveal.progress).toBe(1);
    expect(beforeReveal.deferredTotal).toBe(1);
    expect(beforeReveal.deferredPending).toBe(1);
    expect(beforeReveal.experienceState).toBe('preparing');
    expect(beforeReveal.ready).toBe(false);

    const afterReveal = classifyEntryReadiness({ snapshot: preparing, revealed: true });
    expect(afterReveal.ready).toBe(true);

    for (const deferredState of ['queued', 'fetched', 'failed', 'skipped']) {
      const result = classifyEntryReadiness({
        snapshot: snapshot([...states.slice(0, 7), deferredState], 'preparing', {
          deferredIndex: 7,
        }),
        revealed: true,
      });
      expect(result.ready, deferredState).toBe(true);
      expect(result.settled).toBe(7);
      expect(result.pending).toBe(0);
    }
  });

  it('still waits for an unsettled critical resource even if deferred audio is settled', () => {
    const result = classifyEntryReadiness({
      snapshot: snapshot(
        ['ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'preparing', 'ready'],
        'preparing',
        { deferredIndex: 7 },
      ),
      revealed: true,
    });
    expect(result.total).toBe(7);
    expect(result.settled).toBe(6);
    expect(result.pending).toBe(1);
    expect(result.deferredSettled).toBe(1);
    expect(result.deferredPending).toBe(0);
    expect(result.ready).toBe(false);
  });

  it('reports a deferred failure separately from critical failure labels', () => {
    const result = classifyEntryReadiness({
      snapshot: snapshot(
        ['ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'failed'],
        'preparing',
        { deferredIndex: 7 },
      ),
      revealed: true,
    });
    expect(result.ready).toBe(true);
    expect(result.failed).toBe(0);
    expect(result.failedLabels).toEqual([]);
    expect(result.deferredFailed).toBe(1);
    expect(result.deferredSettled).toBe(1);
  });

  it('treats a failed run as ended work so the transition cannot hang', () => {
    const failed = snapshot(['ready', 'failed', 'skipped'], 'failed');
    const result = classifyEntryReadiness({ snapshot: failed, revealed: true });
    expect(result.failed).toBe(1);
    expect(result.pending).toBe(0);
    expect(result.failedLabels).toEqual(['resource-1']);
    expect(result.ready).toBe(true);
  });

  it('is indeterminate without a measurable snapshot', () => {
    const result = classifyEntryReadiness({ snapshot: null, revealed: true });
    expect(result.determinate).toBe(false);
    expect(result.total).toBe(0);
    expect(result.progress).toBe(0);
    expect(result.ready).toBe(false);
  });

  it('never reports readiness for an empty resource list', () => {
    const result = classifyEntryReadiness({
      snapshot: { state: 'ready', resources: [] },
      revealed: true,
    });
    expect(result.ready).toBe(false);
    expect(result.determinate).toBe(false);
  });

  it('never reports readiness when no resource is entry-critical', () => {
    const result = classifyEntryReadiness({
      snapshot: {
        state: 'ready',
        resources: [{ key: 'audio', label: 'audio', state: 'ready', entryCritical: false }],
      },
      revealed: true,
    });
    expect(result.total).toBe(0);
    expect(result.deferredTotal).toBe(1);
    expect(result.determinate).toBe(false);
    expect(result.ready).toBe(false);
  });
});
