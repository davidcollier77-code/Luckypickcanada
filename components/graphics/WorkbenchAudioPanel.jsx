'use client';

/**
 * Lucky Meter audio output quality panel for the Creative Workbench.
 *
 * This is the audition and measurement half of the sandbox. It plays the same
 * recordings the meter plays, lets a reviewer adjust preview volume and playback
 * rate on the already-loaded sound, measures the mix the site actually produces
 * and compares it with the decoded recording and with an earlier snapshot.
 *
 * It is deliberately thin: every piece of analysis lives in
 * `app/lib/graphics/audio-measurement.js`, so the measurement can be unit tested
 * without a browser and the panel stays a view over it.
 *
 * Resource ownership is the rule that matters here. The Lucky Meter sound set is
 * a page-level singleton shared with the resource-readiness hub and the reveal.
 * The panel must never unload a set it did not create, and it must put every
 * cue's authored volume and rate back before it lets go. The measurement tap and
 * the reference cache are the only things it owns outright.
 *
 * Nothing in this file is mounted by a visitor route: the only importer is
 * `CreativeWorkbench.jsx`, which lives behind the development gate.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AUDIO_QUALITY_TOLERANCES,
  PREVIEW_LIMITS,
  applyPreviewTuning,
  compareMeasurements,
  countHowlerSounds,
  createAudioMeasurement,
  createReferenceCache,
  restoreAuthoredTuning,
  summariseMeasurement,
} from '../../app/lib/graphics/audio-measurement.js';
import {
  LUCKY_METER_SOUND_KEYS,
  LUCKY_METER_SOUND_SOURCES,
  getLuckyMeterAudio,
  prepareLuckyMeterAudio,
  releaseLuckyMeterAudio,
} from '../../app/lib/lucky-meter/audio.js';

const DEFAULT_CUE = Object.prototype.hasOwnProperty.call(LUCKY_METER_SOUND_SOURCES, 'segmentOpen')
  ? 'segmentOpen'
  : LUCKY_METER_SOUND_KEYS[0];

function formatDb(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} dBFS` : '—';
}

function formatShare(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)} %` : '—';
}

function formatHz(value) {
  return Number.isFinite(value) ? `${Math.round(value)} Hz` : '—';
}

function formatSigned(value, digits = 2) {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(digits));
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

/** One pass/fail row shared by the reference and recovery reports. */
function CheckRow({ check }) {
  return (
    <li className="flex items-start justify-between gap-3 border-t border-slate-800 py-1.5 first:border-t-0">
      <span className="text-slate-300">{check.id}</span>
      <span className="text-right text-slate-200">
        <span
          className={
            check.pass === false
              ? 'font-semibold text-rose-300'
              : 'font-semibold text-emerald-300'
          }
        >
          {check.pass === false ? 'fail' : check.pass === true ? 'pass' : 'n/a'}
        </span>
        {check.detail ? <span className="ml-2 text-slate-400">{check.detail}</span> : null}
        {check.expected ? (
          <span className="ml-2 block text-slate-400">
            {check.expected}
            {check.actual !== undefined ? ` · got ${String(check.actual)}` : ''}
          </span>
        ) : null}
      </span>
    </li>
  );
}

export default function WorkbenchAudioPanel({ onAudition, apiRef }) {
  const [cueName, setCueName] = useState(DEFAULT_CUE);
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [statusText, setStatusText] = useState('No measurement yet.');
  const [capability, setCapability] = useState(null);
  const [sample, setSample] = useState(null);
  const [reference, setReference] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [previewInfo, setPreviewInfo] = useState(null);
  const [snapshots, setSnapshots] = useState({ A: null, B: null });
  const [delta, setDelta] = useState(null);
  const [recovery, setRecovery] = useState(null);

  const tuningRef = useRef({ volume: 1, rate: 1 });
  tuningRef.current = { volume, rate };
  const cueRef = useRef(cueName);
  cueRef.current = cueName;

  const measurementRef = useRef(null);
  const cacheRef = useRef(null);
  const howlerRef = useRef(null);
  // The sound set this panel created, if the page had not prepared one already.
  const ownedSetRef = useRef(null);
  const authoredRef = useRef(new Map());
  // Cues this panel has started. Auditioning replaces the previous audition:
  // a rail-gun charge still playing under the next cue would be measured as part
  // of it, which pushed a single cue's peak above full scale (1.137) and made a
  // correct gain stage look 6 dB hot.
  const playedCuesRef = useRef(new Set());
  const sampleRef = useRef(null);
  const snapshotsRef = useRef({ A: null, B: null });
  const comparisonRef = useRef(null);
  const capabilityRef = useRef(null);
  const recoveryRef = useRef(null);
  const onAuditionRef = useRef(onAudition);
  onAuditionRef.current = onAudition;
  const mountedRef = useRef(true);

  const loadHowler = useCallback(async () => {
    if (howlerRef.current) return howlerRef.current;
    const { Howler } = await import('howler');
    howlerRef.current = Howler;
    return Howler;
  }, []);

  /**
   * Prepares the shared Lucky Meter set without taking ownership of one that
   * already existed. The hub may have warmed it before Start, in which case
   * unloading it here would break the page.
   */
  const ensureSounds = useCallback(async () => {
    const existing = getLuckyMeterAudio();
    const sounds = await prepareLuckyMeterAudio({ loadEventCues: true });
    if (!existing && sounds && !ownedSetRef.current) ownedSetRef.current = sounds;
    return sounds;
  }, []);

  const ensureMeasurement = useCallback(async () => {
    if (!measurementRef.current) measurementRef.current = createAudioMeasurement();
    const result = await measurementRef.current.attach();
    capabilityRef.current = measurementRef.current.capabilities();
    if (!cacheRef.current && measurementRef.current.context) {
      cacheRef.current = createReferenceCache({ context: measurementRef.current.context });
    }
    return { measurement: measurementRef.current, capability: result };
  }, []);

  const ensureCache = useCallback(async () => {
    if (cacheRef.current) return cacheRef.current;
    await loadHowler();
    const howler = howlerRef.current;
    if (!howler?.ctx) return null;
    cacheRef.current = createReferenceCache({ context: howler.ctx });
    return cacheRef.current;
  }, [loadHowler]);

  const capabilities = useCallback(async () => {
    const existing = getLuckyMeterAudio();
    let howler = howlerRef.current;
    if (!howler) {
      try {
        howler = await loadHowler();
      } catch {
        howler = null;
      }
    }
    const context = measurementRef.current?.context ?? howler?.ctx ?? null;
    // Keep the reported reasons inside the documented set: `no-graph` also
    // covers "no tap attached to this graph" after a recovery run released it.
    const derivedReason =
      !context || !measurementRef.current
        ? 'no-graph'
        : context.state !== 'running'
          ? 'context-suspended'
          : measurementRef.current.reason ?? 'no-samples';
    return {
      version: 3,
      measurement: {
        supported: measurementRef.current?.supported === true,
        reason: measurementRef.current?.supported === true ? null : derivedReason,
        sampleRate: context?.sampleRate ?? 0,
        contextState: context?.state ?? null,
        fftSize: measurementRef.current?.fftSize ?? null,
      },
      reference: {
        // Decoding needs the context Howler created; it never creates one.
        supported: Boolean(context && typeof context.decodeAudioData === 'function'),
        reason: context ? null : 'no-graph',
        decoded: cacheRef.current?.size ?? 0,
      },
      cues: LUCKY_METER_SOUND_KEYS.length,
      cueNames: [...LUCKY_METER_SOUND_KEYS],
      sharedSoundSet: Boolean(existing),
      ownedSoundSet: Boolean(ownedSetRef.current),
      tolerances: { ...AUDIO_QUALITY_TOLERANCES },
    };
  }, [loadHowler]);

  const measure = useCallback(
    async (name, options = {}) => {
      const cue = Object.prototype.hasOwnProperty.call(LUCKY_METER_SOUND_SOURCES, name)
        ? name
        : cueRef.current;
      const source = LUCKY_METER_SOUND_SOURCES[cue];
      const tuning = {
        volume: Number.isFinite(options.volume) ? options.volume : tuningRef.current.volume,
        rate: Number.isFinite(options.rate) ? options.rate : tuningRef.current.rate,
      };

      try {
        const sounds = await ensureSounds();
        const sound = sounds?.[cue];
        if (!sound || typeof sound.play !== 'function') {
          return { ok: false, cue, reason: 'cue-unavailable' };
        }

        // Silence the whole set, not only the cues this panel remembers: a
        // single measuring window must contain one recording. A cue layered
        // under another doubles the level and mixes both spectra, which is how
        // a measurement read 6 dB hot and a peak crossed full scale.
        for (const key of LUCKY_METER_SOUND_KEYS) {
          if (key === cue) continue;
          try {
            sounds?.[key]?.stop?.();
          } catch {
            // A cue that never started needs no stop.
          }
        }
        playedCuesRef.current.add(cue);

        authoredRef.current.set(cue, source.volume);
        const applied = applyPreviewTuning(sound, {
          authoredVolume: source.volume,
          volume: tuning.volume,
          rate: tuning.rate,
        });

        // Attach before playing when Howler's graph already exists, so a cue's
        // attack is not the one part of it the tap never sees. A first ever
        // play has no graph yet; the attach below then happens immediately
        // after playback starts instead.
        if (measurementRef.current) await measurementRef.current.attach();

        const played = await onAuditionRef.current?.(cue);
        if (played && played.ok === false) {
          return { ok: false, cue, reason: played.reason ?? 'playback-failed' };
        }

        const { measurement, capability: attached } = await ensureMeasurement();
        if (!attached.supported) {
          const report = {
            ok: false,
            cue,
            reason: attached.reason,
            capability: await capabilities(),
            tuning: applied,
            sample: null,
            reference: null,
            comparison: null,
          };
          if (mountedRef.current) {
            setCapability(report.capability);
            setStatusText(
              `Measurement unavailable for “${cue}” (${attached.reason}). The thresholds stay unverified.`,
            );
          }
          return report;
        }

        // Sample from the moment playback starts until the cue finishes (capped
        // at five seconds). A fixed short window measured the silence before a
        // slow cue's body and made a correct gain stage look 22 dB quiet. A
        // caller may still request a specific length without changing the
        // tolerances.
        // Eight seconds is longer than every cue in the set; the loop stops as
        // soon as the cue ends, so this cap only bounds a cue that never finishes.
        const frames = Number.isFinite(options.frames)
          ? Math.max(1, Math.min(600, Math.round(options.frames)))
          : 400;
        const intervalMs = Number.isFinite(options.intervalMs)
          ? Math.max(0, Math.min(100, Math.round(options.intervalMs)))
          : 20;
        const sampled = await measurement.sampleWindow({
          frames,
          intervalMs,
          isPlaying: () => (typeof sound.playing === 'function' ? sound.playing() : true),
        });
        const sampleSummary = summariseMeasurement(sampled.metrics);
        let referenceResult = { supported: false, reason: 'no-source', metrics: null, cached: false };
        let comparisonResult = {
          supported: false,
          reason: 'no-measurement',
          checks: [],
          pass: null,
        };

        if (sampled.metrics && source.src?.[0]) {
          const cache = await ensureCache();
          if (cache) {
            const loaded = await cache.load(source.src[0]);
            referenceResult = {
              supported: loaded.supported,
              reason: loaded.reason,
              cached: loaded.cached === true,
              metrics: summariseMeasurement(loaded.metrics),
            };
            if (loaded.metrics) {
              comparisonResult = compareMeasurements(loaded.metrics, sampled.metrics, {
                // The live mix is the recording scaled by the authored volume and
                // the preview multiplier; the comparison applies the same factor.
                gain: applied?.volume ?? 1,
                rate: applied?.rate ?? 1,
              });
            } else {
              comparisonResult = {
                supported: false,
                reason: loaded.reason ?? 'no-measurement',
                checks: [],
                pass: null,
              };
            }
          }
        }

        const report = {
          ok: sampled.supported === true,
          cue,
          reason: sampled.reason,
          capability: await capabilities(),
          tuning: applied,
          sample: {
            supported: sampled.supported === true,
            reason: sampled.reason,
            frames: sampled.frames,
            framesWithSignal: sampled.framesWithSignal,
            metrics: sampleSummary,
          },
          reference: referenceResult,
          comparison: comparisonResult,
        };

        sampleRef.current = report;
        comparisonRef.current = comparisonResult;
        capabilityRef.current = report.capability;
        if (mountedRef.current) {
          setCapability(report.capability);
          setSample(report.sample);
          setReference(referenceResult);
          setComparison(comparisonResult);
          setStatusText(
            report.ok
              ? `Measured “${cue}” at ${formatDb(sampleSummary?.rmsDb)}.`
              : `No samples for “${cue}” (${sampled.reason ?? 'unknown'}).`,
          );
        }
        return report;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        if (mountedRef.current) setStatusText(`Measurement failed: ${reason}`);
        return { ok: false, cue, reason };
      }
    },
    [capabilities, ensureCache, ensureMeasurement, ensureSounds],
  );

  const preview = useCallback(
    async (name, patch = {}) => {
      const cue = Object.prototype.hasOwnProperty.call(LUCKY_METER_SOUND_SOURCES, name)
        ? name
        : cueRef.current;
      const source = LUCKY_METER_SOUND_SOURCES[cue];
      const sounds = await ensureSounds();
      const sound = sounds?.[cue];
      if (!sound) return { ok: false, cue, reason: 'cue-unavailable' };

      const howler = await loadHowler();
      const howlsBefore = countHowlerSounds(howler);
      const applied = applyPreviewTuning(sound, {
        authoredVolume: source.volume,
        volume: Number.isFinite(patch.volume) ? patch.volume : tuningRef.current.volume,
        rate: Number.isFinite(patch.rate) ? patch.rate : tuningRef.current.rate,
      });
      authoredRef.current.set(cue, source.volume);

      const result = {
        ok: Boolean(applied),
        cue,
        // The same Howl instance served the change: nothing was re-created,
        // reloaded or decoded to hear the new setting.
        reused: sound === sounds[cue],
        reloaded: false,
        decoded: false,
        howlsBefore,
        howlsAfter: countHowlerSounds(howler),
        ...applied,
      };
      if (mountedRef.current) {
        setPreviewInfo(result);
        setStatusText(
          result.ok
            ? `Preview applied to the loaded “${cue}” (×${applied.multiplier} volume, ${applied.rate}× rate).`
            : `Preview tuning failed for “${cue}”.`,
        );
      }
      return result;
    },
    [ensureSounds, loadHowler],
  );

  const resetPreview = useCallback(async () => {
    const sounds = getLuckyMeterAudio();
    const restored = [];
    for (const [cue, authoredVolume] of authoredRef.current.entries()) {
      const sound = sounds?.[cue];
      if (!sound) continue;
      const result = restoreAuthoredTuning(sound, { authoredVolume });
      if (result) restored.push({ cue, ...result });
    }
    authoredRef.current.clear();
    if (mountedRef.current) {
      setPreviewInfo(null);
      setStatusText(
        restored.length ? `Restored ${restored.length} cue(s) to authored tuning.` : 'Nothing to restore.',
      );
    }
    return { ok: true, restored };
  }, []);

  const captureSnapshot = useCallback(async (slot) => {
    const key = slot === 'B' ? 'B' : 'A';
    const report = sampleRef.current;
    if (!report?.sample?.metrics) {
      return { ok: false, slot: key, reason: 'no-measurement' };
    }
    const snapshot = {
      slot: key,
      cue: report.cue,
      tuning: report.tuning,
      metrics: report.sample.metrics,
      capability: report.capability?.measurement ?? null,
      capturedAt: new Date().toISOString(),
    };
    // Exactly two slots, overwritten on recapture: the pair is the comparison,
    // a growing list of shots is not.
    const next = { ...snapshotsRef.current, [key]: snapshot };
    snapshotsRef.current = next;
    if (mountedRef.current) {
      setSnapshots(next);
      setStatusText(`Captured snapshot ${key} for “${snapshot.cue}”.`);
    }
    return { ok: true, snapshot };
  }, []);

  const compareSnapshots = useCallback(() => {
    const { A, B } = snapshotsRef.current;
    if (!A?.metrics || !B?.metrics) {
      return { supported: false, reason: 'need-two-snapshots', delta: null };
    }
    const bands = {
      low: Number((B.metrics.bandShares.low - A.metrics.bandShares.low).toFixed(4)),
      mid: Number((B.metrics.bandShares.mid - A.metrics.bandShares.mid).toFixed(4)),
      high: Number((B.metrics.bandShares.high - A.metrics.bandShares.high).toFixed(4)),
    };
    const result = {
      supported: true,
      reason: null,
      sameCue: A.cue === B.cue,
      delta: {
        levelDeltaDb: Number((B.metrics.rmsDb - A.metrics.rmsDb).toFixed(2)),
        bandDeltas: bands,
        centroidDelta:
          A.metrics.centroidHz > 0
            ? Number(((B.metrics.centroidHz - A.metrics.centroidHz) / A.metrics.centroidHz).toFixed(4))
            : null,
        multiplierRatio:
          A.tuning?.multiplier && B.tuning?.multiplier
            ? Number((B.tuning.multiplier / A.tuning.multiplier).toFixed(4))
            : null,
      },
      snapshots: { A, B },
    };
    if (mountedRef.current) {
      setDelta(result);
      setStatusText(
        result.delta.levelDeltaDb === null
          ? 'Snapshot comparison unavailable.'
          : `B − A: ${formatSigned(result.delta.levelDeltaDb)} dB.`,
      );
    }
    return result;
  }, []);

  const compareReference = useCallback(
    async (name) => {
      const report = sampleRef.current;
      if (!report?.sample?.metrics) return { supported: false, reason: 'no-measurement', checks: [] };
      const cue = Object.prototype.hasOwnProperty.call(LUCKY_METER_SOUND_SOURCES, name)
        ? name
        : report.cue;
      const source = LUCKY_METER_SOUND_SOURCES[cue];
      const cache = await ensureCache();
      if (!cache || !source?.src?.[0]) {
        return { supported: false, reason: 'no-context', checks: [] };
      }
      const loaded = await cache.load(source.src[0]);
      if (!loaded.metrics) return { supported: false, reason: loaded.reason, checks: [] };
      const result = compareMeasurements(loaded.metrics, report.sample.metrics, {
        gain: report.tuning?.volume ?? 1,
        rate: report.tuning?.rate ?? 1,
      });
      if (mountedRef.current) {
        setComparison(result);
        setStatusText(
          result.pass === true
            ? `“${cue}” is within tolerance of its recording.`
            : `“${cue}” is outside tolerance: ${result.checks
                .filter((check) => !check.pass)
                .map((check) => check.id)
                .join(', ')}.`,
        );
      }
      return result;
    },
    [ensureCache],
  );

  const recoveryChecks = useCallback(async () => {
    const sounds = getLuckyMeterAudio();
    const setBefore = sounds;
    const howler = howlerRef.current ?? (await loadHowler().catch(() => null));
    const checks = [];
    // Captured before the tuning map is cleared: these are the cues recovery is
    // responsible for, and the ones its playback check must look at.
    const touchedCues = [...authoredRef.current.keys()];

    const tuningChecks = [];
    for (const cue of playedCuesRef.current) {
      try {
        sounds?.[cue]?.stop?.();
      } catch {
        // A cue that never started needs no stop.
      }
    }
    playedCuesRef.current.clear();
    for (const [cue, authoredVolume] of authoredRef.current.entries()) {
      const sound = sounds?.[cue];
      if (!sound) continue;
      const restored = restoreAuthoredTuning(sound, { authoredVolume });
      tuningChecks.push({
        cue,
        ok: Boolean(restored) && Math.abs((restored?.volume ?? -1) - authoredVolume) < 1e-6,
      });
    }
    authoredRef.current.clear();
    checks.push({
      id: 'authored-tuning',
      pass: tuningChecks.every((entry) => entry.ok),
      detail: tuningChecks.length ? `${tuningChecks.length} cue(s) restored` : 'no tuning applied',
    });

    // Only the cues this panel auditioned are its responsibility; a cue the
    // page started on its own is not something recovery claims to have stopped.
    const stillPlaying = [];
    for (const cue of Object.keys(LUCKY_METER_SOUND_SOURCES)) {
      const sound = sounds?.[cue];
      if (!sound?.playing) continue;
      try {
        if (sound.playing()) stillPlaying.push(cue);
      } catch {
        stillPlaying.push(cue);
      }
    }
    const leaked = stillPlaying.filter((cue) => touchedCues.includes(cue));
    checks.push({
      id: 'preview-stopped',
      pass: leaked.length === 0,
      detail: leaked.length
        ? `still playing: ${leaked.join(', ')}`
        : stillPlaying.length
          ? `other cue(s) playing: ${stillPlaying.join(', ')}`
          : 'nothing playing',
    });

    // Release, then ask the objects themselves whether they let go. Clearing a
    // ref and asserting it is null would pass even if `dispose()` threw, which
    // is the one failure this check exists to catch.
    const tap = measurementRef.current;
    const cache = cacheRef.current;
    let releaseError = null;
    try {
      tap?.dispose();
      cache?.dispose();
    } catch (error) {
      releaseError = error instanceof Error ? error.message : String(error);
    }
    measurementRef.current = null;
    cacheRef.current = null;
    // A disposed tap reports no analyser; a disposed cache holds no entries.
    const tapReleased = !tap || tap.capabilities().supported === false;
    const cacheReleased = !cache || cache.size === 0;
    checks.push({
      id: 'workbench-resources-released',
      pass: releaseError === null && tapReleased && cacheReleased,
      detail: releaseError
        ? `release failed: ${releaseError}`
        : tap
          ? `analyser ${tapReleased ? 'released' : 'still attached'}, cache ${
              cache ? `${cache.size} entr${cache.size === 1 ? 'y' : 'ies'} kept` : 'not created'
            }`
          : 'no tap or cache to release',
    });

    const context = howler?.ctx ?? null;
    checks.push({
      id: 'shared-sound-set-intact',
      pass:
        Boolean(context) &&
        context.state !== 'closed' &&
        getLuckyMeterAudio() === setBefore &&
        setBefore !== null,
      detail: context ? `context ${context.state}` : 'no context',
    });

    checks.push({
      id: 'no-leaked-howls',
      pass: ownedSetRef.current === null || countHowlerSounds(howler) === LUCKY_METER_SOUND_KEYS.length,
      detail: `${countHowlerSounds(howler)} Howl(s) known to Howler`,
    });

    const result = {
      ok: checks.every((check) => check.pass),
      checks,
      checkedAt: new Date().toISOString(),
    };
    recoveryRef.current = result;
    if (mountedRef.current) {
      setRecovery(result);
      setStatusText(
        result.ok ? 'Recovery checks passed.' : 'Recovery checks found a problem.',
      );
    }
    return result;
  }, [loadHowler]);

  const report = useCallback(() => {
    const latest = sampleRef.current;
    return {
      version: 3,
      capability: capabilityRef.current,
      cue: latest?.cue ?? null,
      tuning: latest?.tuning ?? null,
      sample: latest?.sample ?? null,
      reference: latest?.reference ?? null,
      comparison: comparisonRef.current,
      preview: previewInfo,
      snapshots: {
        A: snapshotsRef.current.A ?? null,
        B: snapshotsRef.current.B ?? null,
      },
      delta: delta?.delta ?? null,
      recovery: recoveryRef.current,
      ownedSoundSet: Boolean(ownedSetRef.current),
    };
  }, [delta, previewInfo]);

  const api = useMemo(
    () => ({
      capabilities,
      measure,
      preview,
      resetPreview,
      captureSnapshot,
      compareSnapshots,
      compareReference,
      recovery: recoveryChecks,
      report,
    }),
    [
      capabilities,
      captureSnapshot,
      compareReference,
      compareSnapshots,
      measure,
      preview,
      recoveryChecks,
      report,
      resetPreview,
    ],
  );

  useEffect(() => {
    mountedRef.current = true;
    if (apiRef) apiRef.current = api;
    return () => {
      mountedRef.current = false;
      if (apiRef && apiRef.current === api) apiRef.current = null;
    };
  }, [api, apiRef]);

  // Unmount is the one place the panel may release the sound set — and only the
  // set it created, and only while the module still holds that same set.
  useEffect(
    () => () => {
      const sounds = getLuckyMeterAudio();
      if (sounds) {
        for (const [cue, authoredVolume] of authoredRef.current.entries()) {
          const sound = sounds[cue];
          if (sound) restoreAuthoredTuning(sound, { authoredVolume });
        }
      }
      authoredRef.current.clear();
      measurementRef.current?.dispose();
      measurementRef.current = null;
      cacheRef.current?.dispose();
      cacheRef.current = null;
      if (ownedSetRef.current && getLuckyMeterAudio() === ownedSetRef.current) {
        releaseLuckyMeterAudio();
        ownedSetRef.current = null;
      }
    },
    [],
  );

  const measurementRow = (label, value, hint) => (
    <div className="flex justify-between gap-3 border-t border-slate-800 py-1.5 first:border-t-0">
      <dt className="text-slate-300">{label}</dt>
      <dd className="text-right text-slate-100">
        {value}
        {hint ? <span className="block text-slate-400">{hint}</span> : null}
      </dd>
    </div>
  );

  return (
    <section
      aria-labelledby="workbench-audio-heading"
      className="mt-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
    >
      <h2 id="workbench-audio-heading" className="text-sm font-semibold text-white">
        Lucky Meter audio output quality
      </h2>
      <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-300">
        Auditions the meter&apos;s own recordings through the site&apos;s existing Howler mix, tunes
        preview volume and rate on the loaded sound, and measures the output against the decoded
        recording. Development only; no visitor route mounts it.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-300">
            Cue
            <select
              value={cueName}
              onChange={(event) => setCueName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            >
              {LUCKY_METER_SOUND_KEYS.map((key) => (
                <option key={key} value={key}>
                  {key} — authored volume {LUCKY_METER_SOUND_SOURCES[key].volume}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-3">
            <label
              htmlFor="workbench-preview-volume"
              className="text-xs font-medium uppercase tracking-wide text-slate-300"
            >
              Preview volume ×{volume.toFixed(2)}
            </label>
            <input
              id="workbench-preview-volume"
              type="range"
              min={PREVIEW_LIMITS.volume.min}
              max={PREVIEW_LIMITS.volume.max}
              step={PREVIEW_LIMITS.volume.step}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="mt-1 w-full accent-amber-300"
            />
          </div>

          <div className="mt-3">
            <label
              htmlFor="workbench-preview-rate"
              className="text-xs font-medium uppercase tracking-wide text-slate-300"
            >
              Preview rate {rate.toFixed(2)}×
            </label>
            <input
              id="workbench-preview-rate"
              type="range"
              min={PREVIEW_LIMITS.rate.min}
              max={PREVIEW_LIMITS.rate.max}
              step={PREVIEW_LIMITS.rate.step}
              value={rate}
              onChange={(event) => setRate(Number(event.target.value))}
              className="mt-1 w-full accent-amber-300"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => measure(cueName)}
              className="rounded-full border border-amber-300/70 bg-amber-300/10 px-3 py-1.5 text-sm text-amber-100 hover:bg-amber-300/20"
            >
              Audition and measure
            </button>
            <button
              type="button"
              onClick={() => preview(cueName, { volume, rate })}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Apply preview only
            </button>
            <button
              type="button"
              onClick={() => resetPreview()}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Reset tuning
            </button>
            <button
              type="button"
              onClick={() => captureSnapshot('A')}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Capture A
            </button>
            <button
              type="button"
              onClick={() => captureSnapshot('B')}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Capture B
            </button>
            <button
              type="button"
              onClick={() => compareSnapshots()}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Compare A/B
            </button>
            <button
              type="button"
              onClick={() => recoveryChecks()}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400"
            >
              Run recovery checks
            </button>
          </div>

          <p aria-live="polite" className="mt-3 text-xs text-slate-300">
            {statusText}
          </p>

          <dl className="mt-4 text-xs">
            {measurementRow(
              'Measurement',
              capability?.measurement?.supported ? 'supported' : 'not supported',
              capability?.measurement?.reason ? `reason: ${capability.measurement.reason}` : null,
            )}
            {measurementRow(
              'Reference decoding',
              capability?.reference?.supported ? 'supported' : 'not supported',
              capability?.reference?.reason ? `reason: ${capability.reference.reason}` : null,
            )}
            {measurementRow('Sample rate', capability?.measurement?.sampleRate || '—')}
            {measurementRow('Context', capability?.measurement?.contextState || '—')}
            {measurementRow('Analyser window', capability?.measurement?.fftSize || '—', 'samples')}
            {measurementRow('Decoded references cached', capability?.reference?.decoded ?? 0)}
          </dl>
        </div>

        <div>
          <dl className="text-xs">
            {measurementRow('Cue', sample ? sample.cue ?? cueName : '—')}
            {measurementRow('Level', formatDb(sample?.metrics?.rmsDb))}
            {measurementRow('Peak', sample?.metrics?.peak ?? '—')}
            {measurementRow('Clipping', sample?.metrics ? formatShare(sample.metrics.clippingShare) : '—', `tolerance ≤ ${formatShare(AUDIO_QUALITY_TOLERANCES.clippingShare)}`)}
            {measurementRow(
              'Band shares',
              sample?.metrics
                ? `low ${formatShare(sample.metrics.bandShares.low)} · mid ${formatShare(
                    sample.metrics.bandShares.mid,
                  )} · high ${formatShare(sample.metrics.bandShares.high)}`
                : '—',
            )}
            {measurementRow('Centroid', formatHz(sample?.metrics?.centroidHz))}
            {measurementRow(
              'Frames',
              sample ? `${sample.frames} (${sample.framesWithSignal} with signal)` : '—',
            )}
            {measurementRow(
              'Reference',
              reference?.supported
                ? `${formatDb(reference.metrics?.rmsDb)}${reference.cached ? ' (cached)' : ''}`
                : '—',
              reference?.reason ?? null,
            )}
            {measurementRow(
              'Preview',
              previewInfo?.ok
                ? `×${previewInfo.multiplier} volume · ${previewInfo.rate}× rate`
                : '—',
              previewInfo?.ok ? (previewInfo.reused ? 'same loaded Howl' : 'new Howl') : null,
            )}
            {measurementRow(
              'B − A level',
              delta?.delta ? `${formatSigned(delta.delta.levelDeltaDb)} dB` : '—',
            )}
            {measurementRow(
              'B − A centroid',
              delta?.delta?.centroidDelta != null
                ? `${formatSigned(delta.delta.centroidDelta * 100, 1)} %`
                : '—',
            )}
          </dl>

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Reference comparison
            </h3>
            {comparison?.supported ? (
              <ul className="mt-1 text-xs">
                {comparison.checks.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-slate-400">
                {comparison?.reason
                  ? `Not compared yet (${comparison.reason}).`
                  : 'Measure a cue to compare it with its recording.'}
              </p>
            )}
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              A/B snapshots
            </h3>
            <ul className="mt-1 text-xs text-slate-300">
              {['A', 'B'].map((slot) => (
                <li key={slot} className="flex justify-between gap-3 border-t border-slate-800 py-1.5 first:border-t-0">
                  <span>{slot}</span>
                  <span className="text-right text-slate-200">
                    {snapshots[slot]
                      ? `${snapshots[slot].cue} · ${formatDb(snapshots[slot].metrics.rmsDb)} · ×${snapshots[slot].tuning?.multiplier ?? 1}`
                      : 'empty'}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Recovery
            </h3>
            {recovery ? (
              <ul className="mt-1 text-xs">
                {recovery.checks.map((check) => (
                  <CheckRow key={check.id} check={check} />
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-slate-400">Run the checks after tuning.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
