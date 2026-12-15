import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hub = vi.hoisted(() => ({
  snapshot: null,
  listeners: new Set(),
  prepare: vi.fn(() => Promise.resolve(null)),
}));

const nav = vi.hoisted(() => ({ pathname: '/lucky-meter' }));
const voice = vi.hoisted(() => ({ play: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
}));

vi.mock('../app/lib/lucky-meter/audio.js', () => ({
  playLuckyMeterWelcomeVoice: voice.play,
}));

vi.mock('../app/lib/resource-readiness', () => ({
  getExperienceReadiness: () => hub.snapshot,
  prepareExperience: hub.prepare,
  subscribeToExperienceReadiness: (_id, listener) => {
    hub.listeners.add(listener);
    return () => hub.listeners.delete(listener);
  },
}));

function snapshot(states, state = 'preparing', options = {}) {
  return {
    id: 'lucky-meter',
    version: 8,
    state,
    resources: states.map((resourceState, index) => ({
      key: `key-${index}`,
      label: `resource-${index}`,
      state: resourceState,
      ...(options.deferredIndex === index ? { entryCritical: false } : {}),
    })),
  };
}

function publish(next) {
  hub.snapshot = next;
  for (const listener of hub.listeners) listener(next);
}

async function load() {
  vi.resetModules();
  const entry = await import('../app/lib/lucky-meter/entry-transition');
  const component = await import('../components/LuckyMeterEntryTransition');
  return { entry, Transition: component.default };
}

describe('Lucky Meter entry transition', () => {
  beforeEach(() => {
    hub.snapshot = null;
    hub.listeners.clear();
    hub.prepare.mockClear();
    voice.play.mockReset();
    voice.play.mockResolvedValue(true);
    nav.pathname = '/lucky-meter';
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', (callback) =>
      window.setTimeout(() => callback(performance.now()), 16),
    );
    vi.stubGlobal('cancelAnimationFrame', (handle) => window.clearTimeout(handle));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts the hub run inside the press and shows the required wording', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    expect(screen.queryByText('Preparing your Lucky Meter…')).toBeNull();

    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta' });
    });

    expect(hub.prepare).toHaveBeenCalledWith('lucky-meter', {
      priority: 'critical',
      trigger: 'entry:homepage-cta',
    });
    expect(screen.getByText('Preparing your Lucky Meter…')).toBeTruthy();
    expect(document.querySelector('[data-entry-state="preparing"]')).toBeTruthy();
    expect(document.querySelector('[data-entry-trigger="homepage-cta"]')).toBeTruthy();
  });

  it('fills the ring from the real settled share and shows no percentage', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready', 'ready', 'skipped', 'preparing', 'queued', 'fetched']));
    });

    const root = document.querySelector('[data-testid="lucky-meter-entry-transition"]');
    expect(root?.getAttribute('data-entry-settled')).toBe('3');
    expect(root?.getAttribute('data-entry-total')).toBe('6');
    // A skip settles the ring, so the skipped resource is named separately:
    // a test can tell real preparation from a policy skip.
    expect(root?.getAttribute('data-entry-skipped')).toBe('1');
    expect(root?.getAttribute('data-entry-skipped-labels')).toBe('resource-2');
    expect(root?.getAttribute('data-entry-determinate')).toBe('true');
    expect(screen.getByText('Preparing your Lucky Meter…').textContent).not.toMatch(/%|\d/);
    const arc = document.querySelector('circle[class*="arc"]');
    expect(arc?.getAttribute('style')).toContain('stroke-dashoffset');
  });

  it('does not mix deferred skip labels into the critical skip count', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready', 'ready', 'skipped'], 'preparing', { deferredIndex: 2 }));
    });

    const root = document.querySelector('[data-testid="lucky-meter-entry-transition"]');
    expect(root?.getAttribute('data-entry-skipped')).toBe('0');
    expect(root?.getAttribute('data-entry-skipped-labels')).toBeNull();
  });

  it('uses the indeterminate indicator when readiness cannot be measured', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
    });
    const root = document.querySelector('[data-testid="lucky-meter-entry-transition"]');
    expect(root?.getAttribute('data-entry-determinate')).toBe('false');
    expect(root?.getAttribute('data-entry-total')).toBe('0');
  });

  it('waits for the route reveal and then ends without a minimum duration', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready', 'ready'], 'ready'));
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');

    act(() => {
      entry.reportLuckyMeterEntryRoute({ revealed: true });
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('ready');
    expect(screen.queryByText('Preparing your Lucky Meter…')).toBeNull();
  });

  it('ends the entry when the visitor returns to the homepage', async () => {
    const { entry, Transition } = await load();
    const view = render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready', 'ready'], 'ready'));
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');

    nav.pathname = '/';
    view.rerender(<Transition />);

    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('cancelled');
  });

  it('does not let a cancelled entry close a later entry', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready'], 'ready'));
      // A ready entry with a reveal schedules the two-frame exit. Cancel before
      // those frames run, then restart, so the stale callbacks have a new entry
      // they could wrongly reveal or end.
      entry.reportLuckyMeterEntryRoute({ revealed: true });
    });

    act(() => {
      entry.endLuckyMeterEntry('cancelled');
      entry.beginLuckyMeterEntry();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');
    expect(entry.getLuckyMeterEntryState().exitReason).toBeNull();
  });

  it('ends a failed entry instead of holding the visitor', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(snapshot(['ready', 'failed'], 'failed'));
      entry.reportLuckyMeterEntryRoute({ revealed: true });
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('ready');
  });

  it('never plays the welcome voice for preparation, cancellation or a direct visit', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);

    // A direct visit never calls beginLuckyMeterEntry. A pointer press starts
    // the entry but is not the committed click; cancelling it stays silent.
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-link' });
    });
    expect(voice.play).not.toHaveBeenCalled();
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-link' });
      entry.endLuckyMeterEntry('cancelled');
    });
    expect(voice.play).not.toHaveBeenCalled();
    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
  });

  it('plays the welcome voice once for a committed click report and ignores duplicates', async () => {
    const { entry, Transition } = await load();
    const view = render(<Transition />);

    act(() => {
      // The pointer press starts the entry without the voice; the click is the
      // committed activation reported by both the link and the hub listener.
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta' });
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
      entry.beginLuckyMeterEntry({ trigger: 'homepage-link', welcomeVoice: true });
    });
    expect(voice.play).toHaveBeenCalledTimes(1);

    // A React rerender/remount does not replay the voice for this entry.
    view.rerender(<Transition />);
    cleanup();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    expect(voice.play).toHaveBeenCalledTimes(1);
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');
  });

  it('lets the voice start only while its entry still owns the overlay', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    let shouldPlay;
    voice.play.mockImplementationOnce((options) => {
      shouldPlay = options?.shouldPlay;
      return Promise.resolve(true);
    });

    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    expect(voice.play).toHaveBeenCalledWith({ shouldPlay: expect.any(Function) });
    expect(shouldPlay()).toBe(true);

    act(() => {
      entry.endLuckyMeterEntry('cancelled');
    });
    expect(shouldPlay()).toBe(false);

    // A later entry has its own generation; the stale request stays closed.
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta' });
    });
    expect(shouldPlay()).toBe(false);
  });

  it('plays once when the click itself starts the entry and once for a later entry generation', async () => {
    const { entry } = await load();

    act(() => {
      // Keyboard Enter or a programmatic click has no pointerdown.
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    expect(voice.play).toHaveBeenCalledTimes(1);

    act(() => {
      entry.endLuckyMeterEntry('cancelled');
    });
    // A new entry without a committed click does not carry the old request.
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta' });
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    expect(voice.play).toHaveBeenCalledTimes(2);
  });

  it('keeps the entry alive when the welcome voice throws or rejects', async () => {
    const { entry } = await load();
    voice.play.mockImplementationOnce(() => {
      throw new Error('autoplay blocked');
    });
    act(() => {
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');
    expect(hub.prepare).toHaveBeenCalledTimes(1);

    act(() => {
      entry.endLuckyMeterEntry('cancelled');
      voice.play.mockImplementationOnce(() => Promise.reject(new Error('asset blocked')));
      entry.beginLuckyMeterEntry({ trigger: 'homepage-cta', welcomeVoice: true });
    });
    await Promise.resolve();
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');
    expect(hub.prepare).toHaveBeenCalledTimes(2);
  });

  it('bounded the entry when nothing settles', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
    });
    act(() => {
      vi.advanceTimersByTime(12_500);
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('timeout');
  });

  it('ends on the critical reveal while deferred audio is still preparing', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      // Seven entry-critical resources are settled; the audio resource stays
      // pending and the hub run is still honestly `preparing`.
      publish(
        snapshot(
          ['ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'skipped', 'preparing'],
          'preparing',
          { deferredIndex: 7 },
        ),
      );
    });
    const root = document.querySelector('[data-testid="lucky-meter-entry-transition"]');
    expect(root?.getAttribute('data-entry-total')).toBe('7');
    expect(root?.getAttribute('data-entry-settled')).toBe('7');
    expect(root?.getAttribute('data-entry-deferred-total')).toBe('1');
    expect(root?.getAttribute('data-entry-deferred-pending')).toBe('1');
    expect(root?.getAttribute('data-entry-experience-state')).toBe('preparing');
    expect(entry.getLuckyMeterEntryState().phase).toBe('preparing');

    act(() => {
      entry.reportLuckyMeterEntryRoute({ revealed: true });
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('ready');
    expect(screen.queryByText('Preparing your Lucky Meter…')).toBeNull();
  });

  it('ends on the critical reveal when deferred audio failed', async () => {
    const { entry, Transition } = await load();
    render(<Transition />);
    act(() => {
      entry.beginLuckyMeterEntry();
      publish(
        snapshot(
          ['ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'ready', 'failed'],
          'preparing',
          { deferredIndex: 7 },
        ),
      );
      entry.reportLuckyMeterEntryRoute({ revealed: true });
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(entry.getLuckyMeterEntryState().phase).toBe('idle');
    expect(entry.getLuckyMeterEntryState().exitReason).toBe('ready');
  });
});
