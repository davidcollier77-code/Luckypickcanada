import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';

const engine = vi.hoisted(() => ({ createCosmicEventEngine: vi.fn() }));

vi.mock('../components/cosmic-event-engine', () => ({
  createCosmicEventEngine: engine.createCosmicEventEngine,
}));

import CosmicEventStage from '../components/CosmicEventStage';

function getFallbackGlow(stage) {
  return stage.querySelector('div');
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  engine.createCosmicEventEngine.mockReset();
});

describe('CosmicEventStage graphics fallbacks', () => {
  it('shows the static glow when WebGL cannot start', () => {
    engine.createCosmicEventEngine.mockReturnValue(null);

    render(<CosmicEventStage eventId="meteor" durationMs={9000} />);

    const stage = screen.getByTestId('cosmic-event-stage');
    expect(stage).toHaveAttribute('data-event', 'meteor');
    expect(getFallbackGlow(stage)?.getAttribute('style')).toContain('radial-gradient');
  });

  it('shows the static glow when the running context is lost', () => {
    let options;
    engine.createCosmicEventEngine.mockImplementation((value) => {
      options = value;
      return { destroy: vi.fn() };
    });

    render(<CosmicEventStage eventId="lightning" durationMs={9000} />);

    const stage = screen.getByTestId('cosmic-event-stage');
    expect(getFallbackGlow(stage)).toBeNull();

    act(() => options.onContextLost());

    expect(getFallbackGlow(stage)?.getAttribute('style')).toContain('radial-gradient');
  });

  it('still completes after the documented duration plus the safety margin', () => {
    vi.useFakeTimers();
    engine.createCosmicEventEngine.mockReturnValue({ destroy: vi.fn() });
    const onComplete = vi.fn();

    render(<CosmicEventStage eventId="fireworks" durationMs={9000} onComplete={onComplete} />);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('renders the foreground canvas above all result UI, below the entry overlay, and pointer-transparent', () => {
    engine.createCosmicEventEngine.mockReturnValue({
      hasForeground: true,
      destroy: vi.fn(),
    });

    render(<CosmicEventStage eventId="fireworks" durationMs={12000} />);

    const stage = screen.getByTestId('cosmic-event-stage');
    const foreground = screen.getByTestId('cosmic-event-foreground');
    // Far surface stays behind the result UI (z-10 vs z-20); both surfaces
    // ignore pointer input.
    expect(stage.className).toContain('z-10');
    expect(stage.className).toContain('pointer-events-none');
    expect(foreground.className).toContain('pointer-events-none');
    expect(foreground.className).toContain('fixed inset-0');
    expect(foreground.className).toContain('opacity-100');
    expect(foreground).toHaveStyle({ zIndex: '50' });

    // Existing stacking: content z-20, dock z-40, entry overlay z-70. The
    // foreground gold/white rain therefore crosses every result panel and
    // control, while still leaving Share, Home and the countdown clickable.
    const globals = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8');
    const dockRule = globals.match(/\.lucky-finish-controls\s*\{([^}]*)\}/);
    expect(dockRule?.[1]).toMatch(/z-index:\s*40/);
    const entryCss = readFileSync(
      join(process.cwd(), 'components/LuckyMeterEntryTransition.module.css'),
      'utf8',
    );
    expect(entryCss).toMatch(/\.root\s*\{[^}]*z-index:\s*70/s);
    const resonance = readFileSync(join(process.cwd(), 'components/DailyResonance.tsx'), 'utf8');
    expect(resonance).toMatch(/relative z-20 flex w-full/);
  });
});
