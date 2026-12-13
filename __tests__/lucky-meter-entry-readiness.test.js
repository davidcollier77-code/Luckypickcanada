import { describe, expect, it } from 'vitest';
import {
  classifyEntryReadiness,
  isSettledResourceState,
} from '../app/lib/lucky-meter/entry-readiness';

function snapshot(states, state = 'preparing') {
  return {
    id: 'lucky-meter',
    version: 5,
    state,
    resources: states.map((resourceState, index) => ({
      key: `key-${index}`,
      label: `resource-${index}`,
      state: resourceState,
    })),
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
  });

  it('is ready only when the hub run ended and the route revealed', () => {
    const settled = snapshot(['ready', 'ready', 'skipped'], 'ready');
    expect(classifyEntryReadiness({ snapshot: settled, revealed: false }).ready).toBe(false);
    expect(classifyEntryReadiness({ snapshot: settled, revealed: true }).ready).toBe(true);
    expect(
      classifyEntryReadiness({ snapshot: snapshot(['ready', 'preparing'], 'preparing'), revealed: true })
        .ready,
    ).toBe(false);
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
});
