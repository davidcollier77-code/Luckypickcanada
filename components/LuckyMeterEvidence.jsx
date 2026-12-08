'use client';

import { useEffect, useState } from 'react';
import {
  FRAME_SOURCES,
  getPerformanceDiagnostics,
} from '../app/lib/adaptive-performance';
import { getEngineDiagnostics } from '../app/lib/lucky-meter/engine-diagnostics';

/** URL parameter that opts a diagnostic visit into the evidence panel. */
export const EVIDENCE_QUERY_PARAM = 'luckyMeterEvidence';

/** The flag is a visibility gate, never an authentication mechanism. */
export const EVIDENCE_QUERY_VALUE = '1';

/** Restrained refresh rate: diagnostics are read, not animated. */
export const EVIDENCE_POLL_INTERVAL_MS = 1200;

/**
 * Whether this visit deliberately asked for the on-device evidence panel.
 *
 * @param {string} [search] Defaults to the live location search.
 * @returns {boolean}
 */
export function isEvidenceRequested(search) {
  const source =
    typeof search === 'string'
      ? search
      : typeof window === 'undefined'
        ? ''
        : window.location.search;
  if (!source) return false;
  try {
    return new URLSearchParams(source).get(EVIDENCE_QUERY_PARAM) === EVIDENCE_QUERY_VALUE;
  } catch {
    return false;
  }
}

function numberText(value, digits = 1) {
  return Number.isFinite(value) ? value.toFixed(digits) : '—';
}

function percentText(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : '—';
}

/**
 * Describes a rendering source without ever promoting missing data to health.
 *
 * @param {object|null|undefined} source
 * @returns {{ key: string, text: string, measured: boolean }}
 */
function describeCosmicSource(source) {
  if (!source) {
    return {
      key: 'absent',
      text: 'not observed — the celebration has not started',
      measured: false,
    };
  }
  switch (source.evidence) {
    case 'measured':
      return {
        key: 'measured',
        text: `${source.status} · measured · ${numberText(source.fps)} fps${
          Number.isFinite(source.targetFps) ? ` (target ${numberText(source.targetFps, 0)})` : ''
        }`,
        measured: true,
      };
    case 'paused':
      return {
        key: 'paused',
        text: `paused — ${(source.warnings ?? []).join(', ') || 'no frames requested'}`,
        measured: false,
      };
    case 'stale':
      return {
        key: 'stale',
        text: 'stale — the engine stopped delivering frames',
        measured: false,
      };
    case 'insufficient':
      return {
        key: 'warming',
        text: `warming — ${source.sampleCount ?? 0} samples, no measured rate yet`,
        measured: false,
      };
    default:
      return { key: 'unavailable', text: 'unavailable — no frame evidence yet', measured: false };
  }
}

function describeEngine(engine) {
  if (!engine) return { state: 'unavailable', quality: 'unavailable', surface: 'unavailable' };

  const state = engine.running
    ? 'running'
    : engine.contextLost
      ? 'context lost'
      : engine.lastResetReason === 'finished'
        ? 'finished'
        : engine.lastResetReason === 'destroyed'
          ? 'stopped'
          : 'idle — stage not running';

  const quality =
    engine.qualitySteps > 0 || engine.running
      ? `step ${engine.qualitySteps} · ${numberText(engine.qualityScale, 2)}× scale · ${numberText(
          engine.resolutionScale,
          2,
        )}× resolution`
      : 'no quality step this run';

  const near = engine.nearSurface
    ? engine.nearDead
      ? 'near dead'
      : 'near live'
    : 'near off';
  // A context exists once the engine has run; an idle stage has no surface, so
  // it must not be described as live.
  const far = engine.contextLost
    ? 'far lost'
    : engine.running || engine.paintedFrames > 0
      ? 'far live'
      : 'far idle';
  const surface = `${near} · ${far} · ${
    engine.paintedFrames > 0 ? `${engine.paintedFrames} painted` : 'none painted yet'
  }`;

  return { state, quality, surface };
}

function readEvidence() {
  const diagnostics = getPerformanceDiagnostics();
  const engine = getEngineDiagnostics();
  const monitor = diagnostics?.monitor ?? null;
  const cosmic =
    monitor?.sources?.find((source) => source.id === FRAME_SOURCES.COSMIC) ?? null;

  return {
    plan: diagnostics?.plan ?? null,
    monitor,
    cosmic,
    engine,
    viewport:
      typeof window === 'undefined'
        ? null
        : {
            width: window.innerWidth,
            height: window.innerHeight,
            pixelRatio: Number.isFinite(window.devicePixelRatio) ? window.devicePixelRatio : null,
          },
  };
}

/**
 * A compact, read-only performance evidence panel for physical-device checks on
 * the real Lucky Meter route.
 *
 * It is completely absent — no DOM, no timer, no listener — unless the visitor
 * deliberately arrives with `?luckyMeterEvidence=1`. That flag is only a
 * visibility gate: every value comes from the existing adaptive plan, frame
 * monitor and engine diagnostic state, and nothing device-identifying is read.
 * The panel is pointer-transparent so it can never block the meter, Start,
 * Share or any effect, and its timer exists only while the panel is active and
 * the document is visible.
 */
export default function LuckyMeterEvidence() {
  const [evidence, setEvidence] = useState(null);

  useEffect(() => {
    if (!isEvidenceRequested()) return undefined;

    let pollTimer = 0;
    const stopPolling = () => {
      if (pollTimer) {
        window.clearInterval(pollTimer);
        pollTimer = 0;
      }
    };
    const read = () => {
      if (document.visibilityState === 'hidden') {
        stopPolling();
        return;
      }
      setEvidence(readEvidence());
    };

    const startPolling = () => {
      if (!pollTimer) pollTimer = window.setInterval(read, EVIDENCE_POLL_INTERVAL_MS);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopPolling();
        return;
      }
      read();
      startPolling();
    };

    read();
    startPolling();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!evidence) return null;

  const plan = evidence.plan;
  const cosmic = describeCosmicSource(evidence.cosmic);
  const engine = describeEngine(evidence.engine);
  const viewport = evidence.viewport;
  const cadence = plan?.cadence ?? null;
  const warnings = evidence.cosmic?.warnings ?? [];
  const showWarnings = cosmic.measured || warnings.length > 0;
  const engineCanvas =
    evidence.engine?.canvasWidth > 0 && evidence.engine?.canvasHeight > 0
      ? `${evidence.engine.canvasWidth}×${evidence.engine.canvasHeight} px @ ${numberText(
          evidence.engine.pixelRatio,
          2,
        )}`
      : 'not available';
  const paintTarget =
    evidence.engine?.paintedFrames > 0
      ? `${numberText(evidence.engine.paintCadence)} fps · Δ${numberText(
          evidence.engine.lastPaintDeltaMs,
        )} ms`
      : 'none yet';

  return (
    <aside
      data-testid="lucky-meter-evidence"
      aria-label="Lucky Meter performance evidence"
      className="pointer-events-none fixed left-2 top-2 z-50 w-[min(19rem,92vw)] select-none rounded-lg border border-white/15 bg-slate-950/85 p-2 font-mono text-[10px] leading-[1.35] text-white/85 shadow-lg backdrop-blur-sm"
    >
      <p className="border-b border-white/10 pb-1 text-[10px] font-semibold tracking-wide text-amber-300">
        Lucky Meter evidence
      </p>
      <p className="mt-1">
        Plan {plan?.tier ?? 'unknown'} · {numberText(plan?.frameRate, 0)} fps · refresh{' '}
        {Number.isFinite(plan?.refreshRate) ? `${numberText(plan.refreshRate)} Hz` : 'not measured'}
      </p>
      <p>
        Paint {cadence ? `${numberText(cadence.fps)} fps ÷${cadence.divisor}` : 'not resolved'} ·
        viewport {viewport ? `${viewport.width}×${viewport.height} @ ${numberText(viewport.pixelRatio, 2)}` : '—'}
      </p>
      <p>Canvas {engineCanvas}</p>
      <p>Cosmic {cosmic.text}</p>
      {cosmic.measured && (
        <p>
          p95 {numberText(evidence.cosmic.p95FrameMs)} ms · long{' '}
          {percentText(evidence.cosmic.longFrameRatio)} · {evidence.cosmic.sampleCount ?? 0} samples
        </p>
      )}
      <p>Warnings {showWarnings ? warnings.join(', ') || 'none' : '—'}</p>
      <p>
        Engine {engine.state}
      </p>
      <p>
        {engine.quality} · {engine.surface}
      </p>
      <p>Paint target {paintTarget}</p>
    </aside>
  );
}
