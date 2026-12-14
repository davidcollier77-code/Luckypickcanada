import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

/**
 * The stage is the only Lucky Meter surface. These tests replace the Three.js
 * scene factory so the component's contract can be driven directly: the CSS
 * fallback is the first paint, the canvas takes over when the scene reports
 * ready, and a lost context returns to the complete CSS composition until the
 * scene is restored.
 */

const sceneFactory = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock('../app/lib/lucky-meter/meter-scene', () => ({
  createLuckyMeterScene: sceneFactory.create,
}));

import LuckyMeterStage from '../components/LuckyMeterStage';
import { colourPointerRotation } from '../app/lib/lucky-meter/reveal';
import { MAPLE_CLIP_ASPECT } from '../app/lib/lucky-meter/maple-clip';
import { ALL_COLOURS } from '../app/lib/lucky-meter/sparks-and-seasonal-colours';

const NAMES = [
  'Spring Mint',
  'Spring Fern',
  'Spring Moss',
  'Spring Lime',
  'Spring Sage',
  'Spring Clover',
  'Autumn Ember',
  'Autumn Amber',
  'Autumn Rust',
  'Autumn Maple',
  'Autumn Copper',
  'Autumn Ochre',
];

const PALETTE = NAMES.map((name, index) => ({
  id: `c${index + 1}`,
  name,
  hex: `#${(0x204060 + index * 0x0a0503).toString(16).slice(0, 6)}`,
  light: index % 2 === 0,
  texture: { grain: 0.2, sheen: 0.4 },
}));

const SCENE = {
  wheelAngle: 225,
  palette: PALETTE,
  colourId: 'c7',
  colourIndex: 6,
  chamberDrain: 0.25,
  vesselFill: 0.4,
  pour: 0.6,
  beam: 0.3,
  leafExit: 1,
  numberReveal: 0.5,
  phase: 'pouring',
  colour: PALETTE[6].hex,
  reducedMotion: false,
};

function stageProps(overrides = {}) {
  return {
    phase: 'pouring',
    wheelAngle: 225,
    colours: PALETTE,
    colourId: 'c7',
    colourSettled: true,
    number: 42,
    numberSettled: true,
    numberReveal: 0.5,
    chamberDrain: 0.25,
    vesselFill: 0.4,
    pour: 0.6,
    beam: 0.3,
    leafExit: 1,
    vesselPhase: 'filling',
    colour: PALETTE[6],
    showDetails: true,
    seasonName: 'Autumn',
    ...overrides,
  };
}

function mountScene() {
  const api = {
    setState: vi.fn(),
    setAudioTuning: vi.fn(),
    dispose: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const callbacks = {};
  sceneFactory.create.mockImplementation(async (options) => {
    Object.assign(callbacks, options);
    return api;
  });
  return { api, callbacks };
}

beforeEach(() => {
  sceneFactory.create.mockReset();
});

afterEach(() => {
  cleanup();
  // The meter-scene module mock is file-scoped; restoring spies keeps this
  // suite's mocks from leaking into any later test in the same file.
  vi.restoreAllMocks();
});

describe('Lucky Meter stage surface', () => {
  it('paints the complete CSS fallback first, then hands over to the canvas', async () => {
    const { api, callbacks } = mountScene();
    render(
      <LuckyMeterStage {...stageProps()}>
        <p>73%</p>
      </LuckyMeterStage>,
    );

    // The first paint is the fallback: no empty canvas, no missing vessel.
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-canvas-host')).not.toHaveClass('is-ready');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'pending',
    );

    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));

    act(() => {
      callbacks.onReady();
    });

    expect(screen.queryByTestId('lucky-meter-fallback')).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-canvas-host')).toHaveClass('is-ready');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'three',
    );
    expect(api.setState).toHaveBeenCalled();
    expect(api.setState.mock.calls[0][0]).toMatchObject({ phase: 'pouring', instant: true });
  });

  it('forwards an explicit render quality and passes none on a visitor route', async () => {
    const quality = { tier: 'high', maxPixelRatio: 2 };
    mountScene();
    const view = render(<LuckyMeterStage {...stageProps({ quality })} />);
    await waitFor(() => expect(sceneFactory.create).toHaveBeenCalledTimes(1));
    expect(sceneFactory.create.mock.calls[0][0].quality).toEqual(quality);
    view.unmount();

    sceneFactory.create.mockReset();
    mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(sceneFactory.create).toHaveBeenCalledTimes(1));
    // A visitor route passes nothing, so the scene resolves the device's tier.
    expect(sceneFactory.create.mock.calls[0][0].quality).toBeNull();
  });

  it('passes the workbench tuning through the existing seam without restarting', async () => {
    const initial = { level: 1, bass: 1, highs: 1, transient: 1 };
    const next = { level: 0.4, bass: 1, highs: 0.6, transient: 1 };
    const { api } = mountScene();
    const view = render(<LuckyMeterStage {...stageProps({ audioTuning: initial })} />);
    await waitFor(() => expect(api.setState).toHaveBeenCalled());

    // The first patch reaches the scene at creation; a later one uses the
    // live seam, so the scene is never restarted.
    expect(sceneFactory.create.mock.calls[0][0].audioTuning).toEqual(initial);
    view.rerender(<LuckyMeterStage {...stageProps({ audioTuning: next })} />);
    await waitFor(() => expect(api.setAudioTuning).toHaveBeenLastCalledWith(next));
    expect(sceneFactory.create).toHaveBeenCalledTimes(1);

    // A visitor never passes it, so the identity response applies.
    view.unmount();
    sceneFactory.create.mockReset();
    mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(sceneFactory.create).toHaveBeenCalledTimes(1));
    expect(sceneFactory.create.mock.calls[0][0].audioTuning).toBeNull();
  });

  it('keeps the complete fallback until the canvas is fully opaque', async () => {
    const { callbacks } = mountScene();
    const view = render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));

    const host = screen.getByTestId('lucky-vessel-canvas-host');
    // jsdom has no stylesheet, so supply the opacity signal the CSS transition
    // starts from. The fallback must survive the transparent phase and the
    // partial fade, not disappear at the first non-zero value.
    host.style.opacity = '0';
    act(() => callbacks.onReady());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'three',
    );

    host.style.opacity = '0.35';
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();

    host.style.opacity = '1';
    await waitFor(() =>
      expect(screen.queryByTestId('lucky-meter-fallback')).not.toBeInTheDocument(),
    );
    view.unmount();
  });

  it('reports readiness only after the complete canvas is visible', async () => {
    const { callbacks } = mountScene();
    const onReady = vi.fn();
    const view = render(<LuckyMeterStage {...stageProps({ onReady })} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));

    const host = screen.getByTestId('lucky-vessel-canvas-host');
    host.style.opacity = '0';
    act(() => callbacks.onReady());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(onReady).not.toHaveBeenCalled();

    host.style.opacity = '0.35';
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(onReady).not.toHaveBeenCalled();

    host.style.opacity = '1';
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    view.unmount();
  });

  it('reports the complete CSS fallback as ready when WebGL is unavailable', async () => {
    const { callbacks } = mountScene();
    const onReady = vi.fn();
    render(<LuckyMeterStage {...stageProps({ onReady })} />);
    await waitFor(() => expect(callbacks.onUnavailable).toBeTypeOf('function'));

    act(() => callbacks.onUnavailable());
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
  });

  it('locks the complete fallback when the bounded wait expires', async () => {
    mountScene();
    const onReady = vi.fn();
    const view = render(
      <LuckyMeterStage
        {...stageProps({ onReady, forceFallback: true, fallbackReason: 'start-bound' })}
      />,
    );

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-canvas-host')).not.toHaveClass('is-ready');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer-reason',
      'start-bound',
    );
    view.unmount();
  });

  it('keeps the complete CSS fallback visible when a forced fallback is released', async () => {
    const { callbacks } = mountScene();
    const view = render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));
    act(() => callbacks.onReady());
    await waitFor(() =>
      expect(screen.queryByTestId('lucky-meter-fallback')).not.toBeInTheDocument(),
    );

    // A forced fallback disposes the scene but leaves the old complete-scene
    // state behind. Releasing it must not expose the empty canvas host.
    view.rerender(
      <LuckyMeterStage
        {...stageProps({ forceFallback: true, fallbackReason: 'entry-exit' })}
      />,
    );
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();

    view.rerender(<LuckyMeterStage {...stageProps()} />);
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-canvas-host')).not.toHaveClass('is-ready');
    view.unmount();
  });

  it('forwards the drawing-surface signal without announcing readiness', async () => {
    const { callbacks } = mountScene();
    const onSurfaceReady = vi.fn();
    render(<LuckyMeterStage {...stageProps({ onSurfaceReady })} />);
    await waitFor(() => expect(callbacks.onSurfaceReady).toBeTypeOf('function'));

    act(() => callbacks.onSurfaceReady());

    expect(onSurfaceReady).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'pending',
    );
  });

  it('reports the scene fallback reason and clears it after a restore', async () => {
    const { callbacks } = mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));
    act(() => callbacks.onReady());

    act(() => callbacks.onContextLost());
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer-reason',
      'context-lost',
    );

    act(() => callbacks.onContextRestored());
    expect(screen.getByTestId('lucky-meter-ring')).not.toHaveAttribute(
      'data-meter-renderer-reason',
    );
  });

  it('reports the scene’s unavailable reason', async () => {
    const { callbacks } = mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onUnavailable).toBeTypeOf('function'));

    act(() => callbacks.onUnavailable('webgl-unavailable'));

    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer-reason',
      'webgl-unavailable',
    );
  });

  it('returns to the fallback while the context is lost and recovers after restore', async () => {
    const { callbacks } = mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));
    act(() => callbacks.onReady());
    expect(screen.queryByTestId('lucky-meter-fallback')).not.toBeInTheDocument();

    act(() => callbacks.onContextLost());
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'fallback',
    );
    expect(screen.getByTestId('lucky-vessel-canvas-host')).not.toHaveClass('is-ready');

    act(() => callbacks.onContextRestored());
    expect(screen.queryByTestId('lucky-meter-fallback')).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-canvas-host')).toHaveClass('is-ready');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'three',
    );
  });

  it('keeps the fallback permanently when WebGL is unavailable', async () => {
    const { callbacks } = mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onUnavailable).toBeTypeOf('function'));

    act(() => callbacks.onUnavailable());
    expect(screen.getByTestId('lucky-meter-fallback')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-meter-renderer',
      'fallback',
    );
    // The canvas exists but stays transparent; the fallback remains the art.
    expect(screen.getByTestId('lucky-vessel-canvas-host')).not.toHaveClass('is-ready');
  });

  it('draws the fixed 7:30 pointer and twelve chambers without SVG artwork', async () => {
    mountScene();
    const { container } = render(
      <LuckyMeterStage {...stageProps()}>
        <p>73%</p>
      </LuckyMeterStage>,
    );

    const pointer = screen.getByTestId('lucky-meter-pointer');
    expect(pointer).toHaveAttribute('data-position', '7.5');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-pointer', '7.5');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-chamber-count', '12');
    expect(screen.getByTestId('lucky-meter-ring').getAttribute('data-chamber-ids')).toBe(
      PALETTE.map((colour) => colour.id).join(' '),
    );
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-wheel-angle', '225.00');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-number', '42');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-leaf-exit', '1.00');

    // The whole meter is CSS and geometry, never SVG.
    expect(container.querySelector('svg')).toBeNull();

    const wheel = container.querySelector('.lucky-meter-fallback__wheel');
    expect(wheel.getAttribute('style')).toContain('conic-gradient');
    expect(wheel.getAttribute('style')).toContain(`rotate(210deg)`);
    expect(container.querySelector('.lucky-meter-fallback__drain')).toBeTruthy();
    expect(container.querySelector('.lucky-meter-fallback__pointer')).toBeTruthy();
    expect(container.querySelector('.lucky-meter-fallback__vessel')).toBeTruthy();
    expect(container.querySelector('.lucky-meter-fallback__beam')).toBeTruthy();

    // The receiving vessel shows the pour level it was given and stays full
    // once the pour is complete.
    const liquid = container.querySelector('.lucky-meter-fallback__liquid');
    expect(liquid.getAttribute('style')).toContain('height: 40%');
    expect(screen.getByTestId('lucky-colour-panel')).toHaveAttribute('data-vessel-fill', '0.400');
  });

  it('centres the selected fallback chamber on the pointer and drains that chamber', async () => {
    const step = 360 / PALETTE.length;
    for (const index of [0, 3, 6, 11]) {
      const colour = PALETTE[index];
      const rotation = colourPointerRotation(colour.id, PALETTE);
      const view = render(
        <LuckyMeterStage
          {...stageProps({
            colourId: colour.id,
            colour,
            wheelAngle: rotation,
            chamberDrain: 0.4,
          })}
        />,
      );

      const wheel = view.container.querySelector('.lucky-meter-fallback__wheel');
      const match = wheel.getAttribute('style').match(/rotate\((-?[\d.]+)deg\)/);
      expect(match).not.toBeNull();
      const cssRotation = Number(match[1]);
      // A band centre is index × step + step / 2; after the landing rotation it
      // must sit exactly on the fixed 225° (7:30) pointer.
      const centre = ((index * step + step / 2 + cssRotation) % 360 + 360) % 360;
      expect(centre).toBeCloseTo(225, 6);

      const drain = view.container.querySelector('.lucky-meter-fallback__drain');
      const drainStyle = drain.getAttribute('style');
      expect(drainStyle).toContain('conic-gradient');
      // jsdom omits a default `from 0deg` when it serializes the gradient, so a
      // missing `from` angle means the gradient starts at 0deg.
      const fromMatch = drainStyle.match(/from\s+(-?[\d.]+)deg/);
      const drainFrom = fromMatch ? Number(fromMatch[1]) : 0;
      expect(drainFrom).toBeCloseTo((index * step) % 360, 6);

      view.unmount();
    }
  });

  it('shows the stored colour, number and vessel phase to readers', async () => {
    mountScene();
    render(
      <LuckyMeterStage {...stageProps({ vesselFill: 1, chamberDrain: 1, vesselPhase: 'settled' })}>
        <p>73%</p>
      </LuckyMeterStage>,
    );

    const panel = screen.getByTestId('lucky-colour-panel');
    expect(panel).toHaveAttribute('data-vessel-phase', 'settled');
    expect(panel).toHaveAttribute('data-vessel-fill', '1.000');
    expect(panel).toHaveTextContent(PALETTE[6].name);
    // The value is visitor-facing by name only; a raw HEX is a diagnostic.
    expect(panel).not.toHaveTextContent(PALETTE[6].hex);
    expect(screen.getByTestId('lucky-colour-chip')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-vessel-highlight')).toHaveClass('is-active');

    const liquid = document.querySelector('.lucky-meter-fallback__liquid');
    expect(liquid.getAttribute('style')).toContain('height: 100%');
    // Only the selected chamber is drained; the stage reports that drain.
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-pour', '1.000');
  });

  it('draws the CSS fallback’s leaf and pointer from the shared Canadian silhouette', async () => {
    mountScene();
    const { container } = render(<LuckyMeterStage {...stageProps({ leafExit: 0.4 })} />);

    const leaf = container.querySelector('.lucky-meter-fallback__leaf');
    const pointer = container.querySelector('.lucky-meter-fallback__pointer');
    for (const node of [leaf, pointer]) {
      expect(node).toBeTruthy();
      const style = node.getAttribute('style');
      // 37 vertices of the flag outline, not the old 20-point star.
      const clip = style.match(/clip-path: polygon\(([^)]+)\)/);
      expect(clip).not.toBeNull();
      expect((clip[1].match(/%/g) ?? [])).toHaveLength(74);
      expect(style).not.toContain('57% 24%');
    }
    const leafAspect = leaf.getAttribute('style').match(/aspect-ratio:\s*([\d.]+)/);
    expect(Number(leafAspect[1])).toBeCloseTo(MAPLE_CLIP_ASPECT, 3);
    const wrap = pointer.closest('.lucky-meter-fallback__pointer-wrap');
    const wrapAspect = wrap.getAttribute('style').match(/aspect-ratio:\s*([\d.]+)/);
    expect(Number(wrapAspect[1])).toBeCloseTo(MAPLE_CLIP_ASPECT, 3);
  });

  it('plays the composed arrival only while it is requested', async () => {
    mountScene();
    const view = render(<LuckyMeterStage {...stageProps({ arrival: true })} />);
    const ring = screen.getByTestId('lucky-meter-ring');
    expect(ring).toHaveAttribute('data-arrival', 'true');
    // One timeline drives the entrance, the hold and the breeze’s bloom.
    expect(ring.style.getPropertyValue('--meter-arrive-ms')).toBe('900ms');
    expect(ring.style.getPropertyValue('--meter-hold-ms')).toBe('2800ms');
    expect(ring.style.getPropertyValue('--meter-breeze-ms')).toBe('2800ms');
    view.unmount();

    sceneFactory.create.mockReset();
    mountScene();
    render(<LuckyMeterStage {...stageProps()} />);
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute('data-arrival', 'false');
    expect(
      screen.getByTestId('lucky-meter-ring').style.getPropertyValue('--meter-arrive-ms'),
    ).toBe('');
  });

  it('prints the longest of the 48 colour names whole on its own line', async () => {
    const longest = ALL_COLOURS.reduce((name, colour) =>
      colour.name.length > name.name.length ? colour : name,
    );
    const palette = [longest, ...PALETTE.slice(1)];
    mountScene();
    render(
      <LuckyMeterStage
        {...stageProps({ colours: palette, colourId: longest.id, colour: longest })}
      />,
    );

    const panel = screen.getByTestId('lucky-colour-panel');
    const name = panel.querySelector('.lucky-colour-bar__name');
    const meta = panel.querySelector('.lucky-colour-bar__meta');
    expect(name.textContent).toBe('Prairie Sunflower');
    expect(name.textContent).toHaveLength(17);
    // The name and the chip + season are separate blocks in one column, so no
    // season can ever truncate the name.
    expect(meta.parentElement).toBe(name.parentElement);
    expect(name.parentElement.className).toContain('lucky-colour-bar__text');
    expect(panel.querySelector('.lucky-colour-bar__chip')).toBeInTheDocument();
  });

  it('hands the number from the 3D token to the DOM plaque in one state change', async () => {
    const { api } = mountScene();
    const view = render(<LuckyMeterStage {...stageProps({ numberSettled: false })} />);
    await waitFor(() => expect(api.setState).toHaveBeenCalled());
    expect(api.setState.mock.calls[0][0]).toMatchObject({ numberSettled: false });
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-number-settled',
      'false',
    );
    expect(screen.queryByTestId('lucky-number-panel')).not.toBeInTheDocument();

    view.rerender(<LuckyMeterStage {...stageProps({ numberSettled: true })} />);
    await waitFor(() => expect(screen.getByTestId('lucky-number-panel')).toBeInTheDocument());
    expect(screen.getByTestId('lucky-number-value')).toHaveTextContent('42');
    expect(screen.getByTestId('lucky-meter-ring')).toHaveAttribute(
      'data-number-settled',
      'true',
    );
    expect(api.setState).toHaveBeenLastCalledWith(
      expect.objectContaining({ numberSettled: true }),
    );
  });

  it('plays the number landing pulse only for a live transfer', async () => {
    mountScene();
    const view = render(<LuckyMeterStage {...stageProps({ numberLanding: false })} />);
    expect(screen.getByTestId('lucky-number-panel')).toHaveAttribute(
      'data-number-landing',
      'false',
    );

    view.rerender(<LuckyMeterStage {...stageProps({ numberLanding: true })} />);
    expect(screen.getByTestId('lucky-number-panel')).toHaveAttribute(
      'data-number-landing',
      'true',
    );
  });

  it('disposes the scene on unmount', async () => {
    const { api, callbacks } = mountScene();
    const view = render(<LuckyMeterStage {...stageProps()} />);
    await waitFor(() => expect(callbacks.onReady).toBeTypeOf('function'));

    view.unmount();
    expect(api.dispose).toHaveBeenCalledTimes(1);
  });
});
