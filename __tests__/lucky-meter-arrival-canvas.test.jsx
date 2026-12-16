// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';

import LuckyMeterArrivalLeaves from '../components/LuckyMeterArrivalLeaves';
import { resetDisplayRefreshRate } from '../app/lib/frame-cadence';
import { getAdaptivePlan, refreshAdaptivePlan } from '../app/lib/adaptive-performance';
import { ARRIVAL_TIMING } from '../app/lib/lucky-meter/arrival-leaves';

/**
 * The arrival canvas is a Canvas 2D introduction, so this suite supplies a
 * recording 2D context and a controlled animation-frame clock. It verifies the
 * parts that cannot be seen in a snapshot: the settled first frame, the shared
 * cadence gate, the breeze hand-off, the hidden-tab lifecycle and cleanup.
 */

const paints = { clear: 0, at: [] };
const drawLog = { arc: 0, ellipse: 0, flattenScales: [], shadowGradients: [] };
const gradient = { addColorStop() {} };

function resetDrawLog() {
  drawLog.arc = 0;
  drawLog.ellipse = 0;
  drawLog.flattenScales = [];
  drawLog.shadowGradients = [];
}

function createContext2D() {
  const target = {
    arc() {
      drawLog.arc += 1;
    },
    ellipse() {
      drawLog.ellipse += 1;
    },
    scale(x, y) {
      if (x === 1 && y < 0.7) drawLog.flattenScales.push(y);
    },
  };
  return new Proxy(target, {
    get(object, key) {
      if (key === 'clearRect') {
        return () => {
          paints.clear += 1;
          paints.at.push(clock);
        };
      }
      if (key === 'createLinearGradient') {
        return () => gradient;
      }
      if (key === 'createRadialGradient') {
        return () => {
          const radial = {
            stops: [],
            addColorStop(offset, colour) {
              this.stops.push([offset, colour]);
            },
          };
          drawLog.shadowGradients.push(radial);
          return radial;
        };
      }
      if (key in object) return object[key];
      return () => {};
    },
    set(object, key, value) {
      object[key] = value;
      return true;
    },
  });
}

let frameQueue = [];
let frameId = 0;
let clock = 0;
let getContextSpy = null;

function installFrameClock() {
  frameQueue = [];
  frameId = 0;
  clock = performance.now();
  vi.stubGlobal('requestAnimationFrame', (callback) => {
    frameQueue.push(callback);
    frameId += 1;
    return frameId;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
}

function advance(frames, stepMs) {
  for (let index = 0; index < frames; index += 1) {
    clock += stepMs;
    const due = frameQueue;
    frameQueue = [];
    for (const callback of due) callback(clock);
  }
}

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => state === 'hidden',
  });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  // The shared plan caches its visibility window; re-resolve it for the new
  // state so the frame loop and the component agree immediately.
  act(() => refreshAdaptivePlan());
}

beforeEach(() => {
  paints.clear = 0;
  paints.at = [];
  resetDrawLog();
  installFrameClock();
  resetDisplayRefreshRate();
  refreshAdaptivePlan();
  getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(function getContext(type) {
      return type === '2d' ? createContext2D() : null;
    });
  global.Path2D = class Path2D {
    constructor(path) {
      this.path = path;
    }
  };
  setVisibility('visible');
});

afterEach(() => {
  cleanup();
  getContextSpy?.mockRestore();
  delete global.Path2D;
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => false,
  });
  resetDisplayRefreshRate();
});

describe('arrival canvas first frame', () => {
  it('paints the settled pile immediately, before any animation frame', () => {
    const onBreeze = vi.fn();
    const { getByTestId } = render(
      <LuckyMeterArrivalLeaves onCleared={vi.fn()} onBreeze={onBreeze} />,
    );

    const canvas = getByTestId('lucky-meter-arrival-leaves');
    expect(canvas).toHaveAttribute('data-phase', 'resting');
    expect(canvas).toHaveAttribute('data-leaf-count', '34');
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    // The synchronous resize draw is the first frame and it is already the
    // resting scene: nothing has to fall into place first.
    expect(paints.clear).toBe(1);
    expect(onBreeze).not.toHaveBeenCalled();
  });

  it('paints flat leaves with tight contact shadows and no ground pool, strip or horizon', () => {
    render(<LuckyMeterArrivalLeaves active={false} onCleared={vi.fn()} />);

    // No broad ellipse/arc is painted behind the pile. The old full-width
    // ground pool used an arc inside a wide scale; nothing may replace it.
    expect(drawLog.arc).toBe(0);
    // Every leaf contributes exactly one tight contact-shadow ellipse. The
    // shadow gradients stay faint (no dense dark blob or platform).
    expect(drawLog.ellipse).toBe(34);
    expect(drawLog.shadowGradients.length).toBeGreaterThan(0);
    for (const radial of drawLog.shadowGradients) {
      expect(radial.stops[0][1]).toBe('rgba(0, 0, 0, 0.22)');
      expect(radial.stops.at(-1)[1]).toBe('rgba(0, 0, 0, 0)');
    }
    // Each of the 34 resting leaves is foreshortened into the implied plane.
    expect(drawLog.flattenScales).toHaveLength(34);
    for (const flatten of drawLog.flattenScales) {
      expect(flatten).toBeGreaterThanOrEqual(0.5);
      expect(flatten).toBeLessThanOrEqual(0.66);
    }
  });

  it('paints the resting pile and reports ready before the gate reveals it', () => {
    const onReady = vi.fn();
    render(
      <LuckyMeterArrivalLeaves active={false} onReady={onReady} onCleared={vi.fn()} />,
    );

    // The hidden canvas already holds the complete resting composition, so the
    // first visible frame cannot be blank or half-built.
    expect(paints.clear).toBe(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    // No clock and no frame loop run until the parent reveals the scene.
    expect(frameQueue).toHaveLength(0);
  });

  it('starts the introduction clock only when active becomes true', () => {
    const onBreeze = vi.fn();
    const view = render(
      <LuckyMeterArrivalLeaves active={false} onCleared={vi.fn()} onBreeze={onBreeze} />,
    );
    expect(frameQueue).toHaveLength(0);

    view.rerender(
      <LuckyMeterArrivalLeaves active onCleared={vi.fn()} onBreeze={onBreeze} />,
    );
    act(() => advance(90, 16.67));
    expect(paints.clear).toBeGreaterThan(1);
    expect(onBreeze).not.toHaveBeenCalled();

    act(() => advance(90, 16.67));
    expect(onBreeze).toHaveBeenCalledTimes(1);
  });
});

describe('arrival canvas cadence', () => {
  it('never paints faster than the resolved cadence and skips callbacks', () => {
    render(<LuckyMeterArrivalLeaves onCleared={vi.fn()} />);
    const before = paints.at.length;

    // Ninety callbacks over one second: a 90 Hz display, the case Spec 281
    // introduced the shared frame loop for.
    act(() => advance(90, 11.11));

    const times = paints.at.slice(before);
    const gaps = times.slice(1).map((time, index) => time - times[index]);
    const gatedFps = getAdaptivePlan().cadence.fps;
    // The loop's own interval is the resolved cadence minus its one-millisecond
    // tolerance; no gap may be shorter than that.
    const interval = 1000 / gatedFps - 1;

    expect(times.length).toBeGreaterThan(10);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(interval - 0.01);
    // It follows the gated cadence instead of repainting on every callback.
    expect(times.length).toBeLessThan(90);
  });
});

describe('arrival canvas breeze and completion', () => {
  it('starts the breeze once, after the calm hold, and then clears', () => {
    const onBreeze = vi.fn();
    const onCleared = vi.fn();
    const { queryByTestId } = render(
      <LuckyMeterArrivalLeaves onCleared={onCleared} onBreeze={onBreeze} />,
    );

    // 1.5 s: still inside the settled hold, so no breeze yet.
    act(() => advance(90, 16.67));
    expect(onBreeze).not.toHaveBeenCalled();

    // Past the hold: one breeze, exactly once.
    act(() => advance(90, 16.67));
    expect(onBreeze).toHaveBeenCalledTimes(1);
    act(() => advance(30, 16.67));
    expect(onBreeze).toHaveBeenCalledTimes(1);

    // Past the crossing: the layer removes itself and reports completion once.
    act(() => advance(200, 16.67));
    expect(onCleared).toHaveBeenCalledTimes(1);
    expect(queryByTestId('lucky-meter-arrival-leaves')).toBeNull();
  });

  it('holds the call to action until the crossing has finished', () => {
    const onCleared = vi.fn();
    render(<LuckyMeterArrivalLeaves onCleared={onCleared} />);

    // The full hold plus the whole gust, minus a little.
    const almost = Math.ceil(
      (ARRIVAL_TIMING.restMs + ARRIVAL_TIMING.flightMs).valueOf() / 16.67,
    );
    act(() => advance(almost, 16.67));
    expect(onCleared).not.toHaveBeenCalled();
  });
});

describe('arrival canvas lifecycle', () => {
  it('pauses while the tab is hidden and resumes from the same moment', () => {
    const onCleared = vi.fn();
    render(<LuckyMeterArrivalLeaves onCleared={onCleared} />);
    act(() => advance(30, 16.67));

    const beforeHide = paints.clear;
    setVisibility('hidden');
    act(() => advance(60, 16.67));
    // Nothing is painted while hidden, and the hidden time never counts as
    // animation time, so completion cannot fire behind the scenes.
    expect(paints.clear).toBe(beforeHide);
    expect(onCleared).not.toHaveBeenCalled();

    setVisibility('visible');
    act(() => advance(10, 16.67));
    expect(paints.clear).toBeGreaterThan(beforeHide);
    expect(onCleared).not.toHaveBeenCalled();
  });

  it('does not restart the loop when the tab is shown after completion', () => {
    const onCleared = vi.fn();
    render(<LuckyMeterArrivalLeaves onCleared={onCleared} />);

    act(() => advance(450, 16.67));
    expect(onCleared).toHaveBeenCalledTimes(1);
    const settled = paints.clear;

    // The arrival is over and its canvas is gone; a later visibility change
    // must not schedule frames against the detached canvas.
    setVisibility('hidden');
    setVisibility('visible');
    act(() => advance(30, 16.67));

    expect(paints.clear).toBe(settled);
    expect(onCleared).toHaveBeenCalledTimes(1);
  });

  it('stops every frame and listener when it is unmounted', () => {
    const onCleared = vi.fn();
    const { unmount } = render(<LuckyMeterArrivalLeaves onCleared={onCleared} />);
    act(() => advance(5, 16.67));

    const before = paints.clear;
    unmount();

    act(() => advance(30, 16.67));
    expect(paints.clear).toBe(before);
    // The visibility listener is gone, so a late event cannot restart work.
    expect(() => setVisibility('hidden')).not.toThrow();
    expect(() => setVisibility('visible')).not.toThrow();
    act(() => advance(10, 16.67));
    expect(paints.clear).toBe(before);
    expect(onCleared).not.toHaveBeenCalled();
  });

  it('draws one static frame under reduced motion and never schedules a loop', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
      })),
    );
    refreshAdaptivePlan();

    const onBreeze = vi.fn();
    const { getByTestId } = render(
      <LuckyMeterArrivalLeaves onCleared={vi.fn()} onBreeze={onBreeze} />,
    );

    expect(getByTestId('lucky-meter-arrival-leaves')).toHaveAttribute(
      'data-phase',
      'resting',
    );
    // One static draw, and no frame was requested at all.
    expect(paints.clear).toBe(1);
    expect(frameQueue).toHaveLength(0);

    act(() => advance(20, 16.67));
    expect(paints.clear).toBe(1);
    // A still scene has no breeze to hear.
    expect(onBreeze).not.toHaveBeenCalled();
  });
});
