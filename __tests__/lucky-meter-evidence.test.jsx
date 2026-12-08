import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const diagnosticsControl = vi.hoisted(() => ({ value: null, reads: 0 }));
const engineControl = vi.hoisted(() => ({ value: null }));

vi.mock('../app/lib/adaptive-performance', () => ({
  FRAME_SOURCES: { SHARED: 'adaptive-frame-loop', COSMIC: 'cosmic-engine' },
  getPerformanceDiagnostics: () => {
    diagnosticsControl.reads += 1;
    return diagnosticsControl.value;
  },
}));

vi.mock('../app/lib/lucky-meter/engine-diagnostics', () => ({
  getEngineDiagnostics: () => engineControl.value,
}));

import LuckyMeterEvidence, {
  EVIDENCE_POLL_INTERVAL_MS,
} from '../components/LuckyMeterEvidence';

function measuredDiagnostics() {
  return {
    plan: {
      tier: 'high',
      frameRate: 60,
      refreshRate: 120,
      cadence: { targetFps: 60, refreshRate: 120, divisor: 2, fps: 60 },
    },
    monitor: {
      sources: [
        {
          id: 'cosmic-engine',
          status: 'healthy',
          evidence: 'measured',
          targetFps: 60,
          fps: 59.8,
          p95FrameMs: 17.2,
          longFrameRatio: 0.004,
          sampleCount: 120,
          warnings: [],
        },
      ],
    },
  };
}

function runningEngine() {
  return {
    running: true,
    eventId: 'meteor',
    qualitySteps: 1,
    qualityScale: 0.78,
    resolutionScale: 0.86,
    nearSurface: true,
    nearDead: false,
    contextLost: false,
    stageWidth: 390,
    stageHeight: 844,
    canvasWidth: 390,
    canvasHeight: 844,
    pixelRatio: 1,
    paintedFrames: 120,
    paintCadence: 45,
    lastPaintDeltaMs: 22.2,
    lastResetReason: 'idle',
  };
}

function visit(search) {
  window.history.replaceState({}, '', `/${search}`);
}

let visibility = 'visible';

beforeEach(() => {
  diagnosticsControl.value = measuredDiagnostics();
  diagnosticsControl.reads = 0;
  engineControl.value = runningEngine();
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
  visit('');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  visit('');
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
});

describe('Lucky Meter evidence overlay', () => {
  it('renders nothing and reads nothing on a normal visit', () => {
    const { container } = render(<LuckyMeterEvidence />);

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('lucky-meter-evidence')).not.toBeInTheDocument();
    expect(diagnosticsControl.reads).toBe(0);
  });

  it('renders nothing when the flag has any value other than 1', () => {
    visit('lucky-meter?luckyMeterEvidence=0');
    render(<LuckyMeterEvidence />);

    expect(screen.queryByTestId('lucky-meter-evidence')).not.toBeInTheDocument();
    expect(diagnosticsControl.reads).toBe(0);
  });

  it('shows the active plan, measured cadence and separate cosmic evidence when opted in', () => {
    visit('lucky-meter?luckyMeterEvidence=1');
    render(<LuckyMeterEvidence />);

    const panel = screen.getByTestId('lucky-meter-evidence');
    expect(panel).toHaveClass('pointer-events-none');
    expect(panel).toHaveTextContent('Plan high · 60 fps · refresh 120.0 Hz');
    expect(panel).toHaveTextContent('Paint 60.0 fps ÷2 · viewport 1024×768 @ 1.00');
    expect(panel).toHaveTextContent('Cosmic healthy · measured · 59.8 fps (target 60)');
    expect(panel).toHaveTextContent('p95 17.2 ms · long 0.4% · 120 samples');
    expect(panel).toHaveTextContent('Engine running');
    expect(panel).toHaveTextContent('step 1 · 0.78× scale · 0.86× resolution');
    expect(panel).toHaveTextContent('near live · far live · 120 painted');
    expect(panel).toHaveTextContent('Paint target 45.0 fps · Δ22.2 ms');
  });

  it('never reports missing measurements as zero or healthy', () => {
    const states = [
      {
        evidence: 'insufficient',
        fps: null,
        sampleCount: 0,
        warnings: ['insufficient-samples'],
        expected: 'warming — 0 samples, no measured rate yet',
      },
      {
        evidence: 'paused',
        fps: null,
        sampleCount: 0,
        warnings: ['paused-hidden'],
        expected: 'paused — paused-hidden',
      },
      {
        evidence: 'stale',
        fps: null,
        sampleCount: 0,
        warnings: ['no-recent-samples'],
        expected: 'stale — the engine stopped delivering frames',
      },
    ];

    for (const state of states) {
      cleanup();
      visit('lucky-meter?luckyMeterEvidence=1');
      const diagnostics = measuredDiagnostics();
      diagnostics.monitor.sources[0] = {
        ...diagnostics.monitor.sources[0],
        ...state,
        status: state.evidence === 'paused' ? 'paused' : 'warming',
      };
      diagnosticsControl.value = diagnostics;

      render(<LuckyMeterEvidence />);

      const panel = screen.getByTestId('lucky-meter-evidence');
      expect(panel).toHaveTextContent(state.expected);
      expect(panel).not.toHaveTextContent('measured · 0');
      expect(panel).not.toHaveTextContent('· measured');
      // The plan cadence is still a resolved target, not a claim about frames.
      expect(panel).toHaveTextContent('Paint 60.0 fps ÷2');
    }

    cleanup();
    visit('lucky-meter?luckyMeterEvidence=1');
    const diagnostics = measuredDiagnostics();
    diagnostics.monitor.sources = [];
    diagnosticsControl.value = diagnostics;
    engineControl.value = null;

    render(<LuckyMeterEvidence />);
    const panel = screen.getByTestId('lucky-meter-evidence');
    expect(panel).toHaveTextContent('Cosmic not observed — the celebration has not started');
    expect(panel).toHaveTextContent('Engine unavailable');
    expect(panel).not.toHaveTextContent('healthy');
  });

  it('polls at a restrained rate only while visible and cleans up completely', () => {
    vi.useFakeTimers();
    visit('lucky-meter?luckyMeterEvidence=1');
    const { unmount } = render(<LuckyMeterEvidence />);

    expect(diagnosticsControl.reads).toBe(1);
    act(() => {
      vi.advanceTimersByTime(EVIDENCE_POLL_INTERVAL_MS);
    });
    expect(diagnosticsControl.reads).toBe(2);

    visibility = 'hidden';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const hiddenReads = diagnosticsControl.reads;
    act(() => {
      vi.advanceTimersByTime(EVIDENCE_POLL_INTERVAL_MS * 3);
    });
    expect(diagnosticsControl.reads).toBe(hiddenReads);

    visibility = 'visible';
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(diagnosticsControl.reads).toBe(hiddenReads + 1);

    unmount();
    act(() => {
      vi.advanceTimersByTime(EVIDENCE_POLL_INTERVAL_MS * 3);
    });
    expect(diagnosticsControl.reads).toBe(hiddenReads + 1);
  });
});
