'use client';

import Aurora, { AuroraHandle } from './Aurora';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dynamic from 'next/dynamic';
// The component's own reveal state is named `motion`; the Motion component
// factory is aliased so the two cannot shadow each other.
import { motion as motionComponent } from 'motion/react';
import IntentPrefetchLink from './IntentPrefetchLink';
import { createMotionSequence } from '../app/lib/motion-sequence';
import { getAdaptivePlan } from '../app/lib/adaptive-performance';
import {
  getDisplayRefreshRate,
  isFrameDue,
  resolveFrameCadence,
} from '../app/lib/frame-cadence';
import { useSequencePhase } from '../app/lib/motion';
import {
  METER_MOTION_PHASES,
  METER_SEQUENCE_OWNERSHIP,
  deriveMeterMotionPhase,
  meterEntrance,
} from '../app/lib/lucky-meter/motion-presentation';

import ResonanceButton from './ResonanceButton';
import LuckyMeterArrivalLeaves from './LuckyMeterArrivalLeaves';
import LuckyMeterMessage, { TierMessageState } from './LuckyMeterMessage';

// The celebration engine and the sky writing are mounted only after the
// visitor starts the reading (the finale comes later still). Keeping their
// chunks out of the arrival bundle leaves the first paint, the 3D scene and
// the intro audio with the whole route connection to themselves.
const CosmicEventStage = dynamic(() => import('./CosmicEventStage'), {
  ssr: false,
});
const LuckyMeterSkyWriting = dynamic(() => import('./LuckyMeterSkyWriting'), {
  ssr: false,
});
// `next/dynamic` keeps its loader private. This second reference to the same
// module lets the route fetch the finale chunk after Start without changing
// the loader or putting the chunk back into the arrival bundle.
const loadLuckyMeterSkyWritingChunk = () => import('./LuckyMeterSkyWriting');
import {
  canStartSparkNow,
  waitForSparkFont,
} from '../app/lib/lucky-meter/font-readiness';
import LuckyMeterStage from './LuckyMeterStage';
import ResonanceCardShareDialog from './ResonanceCardShareDialog';
import { playButtonClick } from '../app/lib/audio';
import { beginActiveExperience } from '../app/lib/resource-readiness';
import { useCreativeExperience } from '../app/lib/use-creative-experience';
import { useDailyResetCountdown } from './daily-reset-countdown';
import { getLocalDateKey } from '../app/lib/daily-reset';
import { prefersReducedMotion } from '../app/lib/graphics-capabilities';
import {
  appendResultToHistory,
  emptyMeterHistory,
  isResultForDate,
  loadMeterState,
  saveMeterState,
} from '../app/lib/lucky-meter/storage';
import { createDailyResult } from '../app/lib/lucky-meter/selection';
import {
  ARRIVAL_TOTAL_MS,
  CELEBRATION_MS,
  NUMBER_PAUSE_END_MS,
  PERCENTAGE_END_MS,
  PERCENTAGE_START_MS,
  POUR_END_MS,
  REVEAL_COMPLETE_MS,
  STORYBOARD_TIMING,
  WHEEL_END_MS,
  getDockMs,
  getMessageTypingMs,
  getSparkWritingMs,
} from '../app/lib/lucky-meter/storyboard';
import {
  getChoreography,
  getPercentageCueSchedule,
} from '../app/lib/lucky-meter/choreography';
import {
  buildColourSpin,
  colourPointerRotation,
  sampleColourSpin,
  sampleGenerationPercentage,
} from '../app/lib/lucky-meter/reveal';
import {
  getPaletteForSeasonKey,
  getPaletteForStoredColour,
  getSeasonForDateKey,
} from '../app/lib/lucky-meter/sparks-and-seasonal-colours';
import { shareDailyResult } from '../app/lib/lucky-meter/share';
import {
  ENTERTAINMENT_DISCLAIMER,
  LUCKY_NUMBER_MAX,
  LUCKY_NUMBER_MIN,
} from '../app/lib/lucky-meter/config';
import {
  FIREWORK_CRACKLE_FADE_CUE,
  FIREWORK_CRACKLE_STOP_CUE,
  WILLOW_CRACKLE_FADE_MS,
  getCueLayers,
  isEventCue,
  REVEAL_CUE_SOUNDS,
  SUSTAINED_EVENT_SOUNDS,
} from '../app/lib/lucky-meter/event-audio';
import {
  getLuckyMeterAudio,
  prepareLuckyMeterAudio,
  releaseLuckyMeterAudio,
} from '../app/lib/lucky-meter/audio';
import { useExperienceScrollLock } from '../app/lib/lucky-meter/use-experience-scroll-lock';
import {
  getLuckyMeterEntryState,
  reportLuckyMeterEntryRoute,
  subscribeLuckyMeterEntry,
} from '../app/lib/lucky-meter/entry-transition';

interface ColourRecord {
  id: string;
  name: string;
  hex: string;
  light: boolean;
  texture?: {
    finish?: string;
    grain?: number;
    sheen?: number;
    highlight?: number;
  };
}

interface DailyResult {
  dateKey: string;
  percentage: number;
  tier: { id: string; label: string; message: string };
  event: { id: string; name: string };
  luckyNumber: number;
  season?: string;
  colour: ColourRecord;
  spark: { id: string; message: string };
}

interface DailyResonanceProps {
  isCompact?: boolean;
}

type ShareStatus = 'idle' | 'copied' | 'failed';
type Stage =
  'idle' | 'anticipating' | 'generating' | 'landed' | 'pouring' | 'revealed';
type VesselPhase = 'idle' | 'filling' | 'holding' | 'transferring' | 'settled';

/** The result lands as its own readable beat before the pour phase begins. */
const LANDED_BEAT_MS = 450;

interface RevealMotion {
  wheelAngle: number;
  percentage: number;
  numberReveal: number;
  /** How empty the selected chamber is; every other chamber stays full. */
  chamberDrain: number;
  /** How full the receiving vessel is. It rises during the pour and stays full. */
  vesselFill: number;
  /** The falling stream: only present while colour is arriving. */
  pour: number;
  /** The golden beam that carries the number to its display. */
  beam: number;
  /** The central decorative leaf's exit from the well. */
  leafExit: number;
  /** How strongly the instrument's light, rim and dust respond right now. */
  choreography: ReturnType<typeof getChoreography>;
}

function initialMotion(): RevealMotion {
  return {
    wheelAngle: 0,
    percentage: 0,
    numberReveal: 0,
    chamberDrain: 0,
    vesselFill: 0,
    pour: 0,
    beam: 0,
    leafExit: 0,
    choreography: getChoreography(0),
  };
}

function clampUnit(value: number) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(1, number));
}

/**
 * Milliseconds allowed for the complete twelve-stage flow plus a generous margin.
 * The hold is released when the celebration actually completes; this only keeps
 * queued background work from starving if a stage never reports completion.
 */
const REVEAL_PROTECTION_SLACK_MS = 20_000;

/**
 * The Daily Resonance Lucky Meter.
 *
 * One complete reading is generated per local day and persisted to Local
 * Storage only. The colour wheel and the percentage count stop on the same
 * frame; the selected segment then opens, pours its colour into the Lucky
 * Colour result area and reveals the independent Lucky Number behind it. The
 * tier message is written above the meter, held and faded before the matching
 * existing celebration. Only after the Little Spark has been written does the
 * upper-right dock show Home and the countdown together.
 *
 * The percentage, Lucky Number, Lucky Colour and Little Spark are independent
 * draws. The wheel only displays the colour that was already chosen; it never
 * selects or changes a value.
 *
 * @param props - Component display options.
 * @param props.isCompact - Reduces layout spacing and hides the Home dock; defaults to false.
 */
export default function DailyResonance({
  isCompact = false,
}: DailyResonanceProps) {
  const [result, setResult] = useState<DailyResult | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [vesselPhase, setVesselPhase] = useState<VesselPhase>('idle');
  const [motion, setMotion] = useState<RevealMotion>(initialMotion);
  const [isFlashing, setIsFlashing] = useState(false);
  const [numberFlashing, setNumberFlashing] = useState(false);
  const [numberSettled, setNumberSettled] = useState(false);
  const [colourSettled, setColourSettled] = useState(false);
  const [stageActive, setStageActive] = useState(false);
  const [stageDuration, setStageDuration] = useState(0);
  const [eventCompleted, setEventCompleted] = useState(false);
  const [messageState, setMessageState] = useState<TierMessageState>('hidden');
  const [messageSettled, setMessageSettled] = useState(false);
  const [sparkWriting, setSparkWriting] = useState(false);
  const [sparkComplete, setSparkComplete] = useState(false);
  const [sparkResumeElapsedMs, setSparkResumeElapsedMs] = useState(0);
  const [dockReady, setDockReady] = useState(false);
  const [leavesCleared, setLeavesCleared] = useState(false);
  // The introduction is revealed only when the complete meter and the resting
  // leaf pile are both ready. The two readiness signals are independent: the
  // stage can finish its 3D hand-off while the leaf canvas is still drawing its
  // first hidden frame, or the reverse.
  const [stageReady, setStageReady] = useState(false);
  const [leavesReady, setLeavesReady] = useState(false);
  // The compact widget keeps its original, immediate arrival. Only the full
  // route waits for both renderers before it reveals the complete scene.
  const [arrivalReady, setArrivalReady] = useState(isCompact);
  const [arrivalReadyMs, setArrivalReadyMs] = useState<number | null>(null);
  // The entry transition is opaque until the Resource-Readiness Hub settles.
  // The destination can reveal its stage and leaves long before that, so the
  // arrival presentation must wait for the layer to start leaving. Otherwise a
  // slow phone plays the settled pile, the breeze and the Start gate behind an
  // opaque screen, and the visitor only sees their aftermath.
  const [entryPhase, setEntryPhase] = useState(
    () => getLuckyMeterEntryState().phase,
  );
  const entryCovering = !isCompact && entryPhase === 'preparing';
  // The introduction is visible only when its gate is open and no entry layer
  // still covers the page. A direct visit has no entry, so this is true as soon
  // as the stage and leaves are ready, exactly as before.
  const arrivalVisible = isCompact || (arrivalReady && !entryCovering);
  const [shareStatus, setShareStatus] = useState<ShareStatus>('idle');
  const [sharePreviewOpen, setSharePreviewOpen] = useState(false);
  const [shareOpener, setShareOpener] = useState<HTMLElement | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [history, setHistory] = useState(emptyMeterHistory);
  // True only after this mount has run the live storyboard. A refresh that
  // restores a finished reading must not replay the result's one-shot entrance.
  const [runStarted, setRunStarted] = useState(false);

  // The full route owns the page while the introduction, reading or
  // celebration is active. The compact widget never locks, and the finished
  // dock unlocks the closing note and footer.
  useExperienceScrollLock(!isCompact && !dockReady);

  // The entry transition publishes one phase and owns the fade. The route only
  // subscribes, so it can start the arrival when the layer begins to leave. It
  // never prepares, waits or renders a second loader.
  useEffect(() => {
    const unsubscribe = subscribeLuckyMeterEntry((next) => {
      setEntryPhase((current) =>
        current === next.phase ? current : next.phase,
      );
    });
    // The effect runs after the first render. If the entry advanced between the
    // state seed and this subscription, the listener missed that change, so
    // re-read after subscribing: the snapshot holds any earlier change and the
    // listener covers every later one.
    setEntryPhase((current) => {
      const phase = getLuckyMeterEntryState().phase;
      return current === phase ? current : phase;
    });
    return unsubscribe;
  }, []);

  // One interface progression for the whole meter. The phase is derived from the
  // storyboard-driven stage state below; the sequence adds no clock and drives
  // no scene value. The Three.js meter and the cinematic engine keep their own
  // frames, and every sound cue stays with the existing audio module.
  const meterMotionSequence = useMemo(
    () =>
      createMotionSequence({
        phases: METER_MOTION_PHASES,
        ownership: METER_SEQUENCE_OWNERSHIP,
      }),
    [],
  );
  const meterMotionPhase = useSequencePhase(meterMotionSequence);
  const targetMeterPhase = deriveMeterMotionPhase({
    stage,
    vesselPhase,
    sparkWriting,
    sparkComplete,
    dockReady,
    stageActive,
    leavesCleared,
  });

  // A restored finished reading paints its result immediately; a live run lets
  // the result settle into the scene once, when the storyboard reaches it.
  const resultEntrance = runStarted
    ? meterEntrance('result', reducedMotion)
    : {
        initial: false,
        animate: { opacity: 1, y: 0, scaleX: 1 },
        transition: { duration: 0 },
      };
  const plateEntrance = runStarted
    ? meterEntrance('plate', reducedMotion, { opacity: 1, scaleX: 1 })
    : {
        initial: false,
        animate: { opacity: 1, scaleX: 1 },
        transition: { duration: 0 },
      };

  useEffect(() => {
    meterMotionSequence.enter(targetMeterPhase);
  }, [meterMotionSequence, targetMeterPhase]);

  useEffect(() => {
    if (
      stage === 'anticipating' ||
      stage === 'generating' ||
      stage === 'landed' ||
      stage === 'pouring'
    ) {
      setRunStarted(true);
    }
  }, [stage]);

  useEffect(() => () => meterMotionSequence.dispose(), [meterMotionSequence]);

  // The Lucky Meter declares its renderer and sound set once in the visual
  // registry; the readiness hub prepares those resources automatically. The
  // activation path below still owns playback and the toolkit does not draw.
  //
  // There is deliberately no mount-time audio load here. On the homepage path
  // the hub starts preparing every resource from the press, during navigation;
  // on a direct visit it prepares after the page settles. Loading at mount was
  // the eager work that competed with the destination document's own load.
  const { readiness: preparation } = useCreativeExperience('lucky-meter');
  const preparedResources = (
    preparation as {
      resources?: Array<{ kind?: string; state?: string }>;
    } | null
  )?.resources;
  const audioPreparation = preparedResources?.find(
    (resource) => resource.kind === 'audio',
  );
  const audioState = audioPreparation?.state ?? 'idle';

  const {
    ready,
    dateKey,
    formatted: resetCountdown,
  } = useDailyResetCountdown();

  /** The quiet beat between the last leaf leaving and Start arriving. */
  const handleArrivalCleared = useCallback(() => {
    if (startRevealTimerRef.current !== null) return;
    startRevealTimerRef.current = window.setTimeout(() => {
      startRevealTimerRef.current = null;
      if (isMountedRef.current) setLeavesCleared(true);
    }, STORYBOARD_TIMING.startDelayMs);
  }, []);

  // A static fallback: if the arrival canvas cannot run at all, Start still
  // appears after the same total beat instead of being hidden forever. The
  // clock starts only after the complete scene is visible, so neither a slow
  // readiness wait nor a covering entry transition can shorten the authored
  // introduction.
  useEffect(() => {
    if (result || leavesCleared || !arrivalVisible) return undefined;
    const timer = window.setTimeout(() => {
      if (isMountedRef.current) setLeavesCleared(true);
    }, ARRIVAL_TOTAL_MS);
    return () => window.clearTimeout(timer);
  }, [arrivalVisible, result, leavesCleared]);

  useEffect(
    () => () => {
      if (startRevealTimerRef.current !== null) {
        window.clearTimeout(startRevealTimerRef.current);
        startRevealTimerRef.current = null;
      }
    },
    [],
  );

  const auroraRef = useRef<AuroraHandle>(null);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  // The storyboard values are computed from elapsed time; this gate only limits
  // how often they are committed to React, matching the scene's paint cadence.
  const lastMotionPaintRef = useRef(-Infinity);
  const shareTimerRef = useRef<number | null>(null);
  const wheelSpinRef = useRef<ReturnType<typeof buildColourSpin> | null>(null);
  const revealStartRef = useRef(0);
  // True once the generating stage has painted, so its first visible frame is
  // the curve's zero rather than a sample taken before the commit.
  const generationPaintedRef = useRef(false);
  const isMountedRef = useRef(true);
  const visitsAbortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<DailyResult | null>(null);
  const historyRef = useRef(emptyMeterHistory());
  const stageDurationRef = useRef(0);
  const eventCompletedRef = useRef(false);
  const messageCompletedRef = useRef(false);
  const sparkCompletedRef = useRef(false);
  // The Spark's live writing pen. The writer updates it per glyph and the meter
  // scene reads it once per frame, so the dust can follow the writing edge
  // without re-rendering this component for every character.
  const sparkWritingProbeRef = useRef({
    active: false,
    penX: 0.5,
    progress: 0,
  });
  // The one wall-clock start of the Spark's writing. It is saved when the
  // first glyph begins and cleared on completion, so a refresh can resume the
  // exact sentence instead of restarting it from the beginning.
  const sparkStartedAtRef = useRef<number | null>(null);
  const sparkWritingStartedRef = useRef(false);
  const skyWritingChunkRef = useRef<Promise<boolean> | null>(null);
  const skyWritingChunkReadyRef = useRef(false);
  const beginSequenceRef = useRef<
    | ((
        next: DailyResult,
        nextHistory: ReturnType<typeof emptyMeterHistory>,
        duration: number,
        options: { fresh: boolean },
      ) => void)
    | null
  >(null);
  const thunderRef = useRef({ count: 0, lastAt: 0, finalePlayed: false });
  const eventSoundInstancesRef = useRef<
    Record<string, Array<{ id: number; volume: number }>>
  >({});
  const readingSoundInstancesRef = useRef<
    Record<string, Array<{ id: number; volume: number }>>
  >({});
  const audioStopTimersRef = useRef<number[]>([]);
  const readingStopTimersRef = useRef<number[]>([]);
  const readingEnvelopeTimersRef = useRef<number[]>([]);
  const readingAudioSuppressedRef = useRef(false);
  const sequenceGenerationRef = useRef(0);
  const revealProtectionRef = useRef<(() => void) | null>(null);
  const startRevealTimerRef = useRef<number | null>(null);
  const revealSafetyTimerRef = useRef<number | null>(null);
  // When the route mounted, for the readiness-wait measurement. It is a
  // diagnostic attribute, never a timing input.
  const arrivalMountAtRef = useRef(0);

  useEffect(() => {
    arrivalMountAtRef.current = performance.now();
  }, []);

  const handleStageReady = useCallback(() => setStageReady(true), []);
  const handleLeavesReady = useCallback(() => setLeavesReady(true), []);

  useEffect(() => {
    if (isCompact) setArrivalReady(true);
  }, [isCompact]);

  // The leaf canvas is Canvas 2D and normally paints on mount. This bound is a
  // safety for a browser that refuses a 2D context: the complete meter still
  // appears, and the Start fallback below still owns the gate. It is unrelated
  // to the 3D scene's own readiness, which is reported only by a presented
  // canvas or by a genuine rendering failure.
  useEffect(() => {
    if (result || leavesReady) return undefined;
    const timer = window.setTimeout(() => {
      if (isMountedRef.current) setLeavesReady(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [result, leavesReady]);

  // Reveal the stage and the resting pile together, then start the leaf clock.
  // The measured wait is exposed for QA; it is not used to time the arrival.
  useEffect(() => {
    if (result || arrivalReady || !stageReady || !leavesReady) return;
    setArrivalReady(true);
    setArrivalReadyMs(
      Math.max(0, Math.round(performance.now() - arrivalMountAtRef.current)),
    );
    // The full route owns its reveal. The entry transition waits for this exact
    // moment, so it can never expose the stage or the leaves separately. The
    // compact widget never starts an entry; the call is a no-op there.
    if (!isCompact) reportLuckyMeterEntryRoute({ revealed: true });
  }, [arrivalReady, isCompact, leavesReady, result, stageReady]);

  // A restored result skips the live storyboard above, so it must report its
  // own reveal. A live run keeps waiting for the staged arrival; otherwise the
  // entry could leave before the reading has settled into the scene.
  useEffect(() => {
    if (isCompact || !result || runStarted) return;
    reportLuckyMeterEntryRoute({ revealed: true });
  }, [isCompact, result, runStarted]);

  // Sampling waits for the generating stage to commit, so the percentage never
  // appears part-way up its curve. Effects run after the commit that paints it.
  useEffect(() => {
    if (stage === 'generating') generationPaintedRef.current = true;
  }, [stage]);

  const releaseRevealWindow = useCallback(() => {
    if (revealSafetyTimerRef.current !== null) {
      window.clearTimeout(revealSafetyTimerRef.current);
      revealSafetyTimerRef.current = null;
    }
    const release = revealProtectionRef.current;
    revealProtectionRef.current = null;
    release?.();
  }, []);

  const protectRevealWindow = useCallback(
    (safetyMs: number) => {
      if (typeof window === 'undefined' || revealProtectionRef.current) return;
      revealProtectionRef.current = beginActiveExperience('lucky-meter-reveal');
      revealSafetyTimerRef.current = window.setTimeout(
        releaseRevealWindow,
        Math.max(1000, safetyMs) + REVEAL_PROTECTION_SLACK_MS,
      );
    },
    [releaseRevealWindow],
  );

  const palette = useMemo(() => {
    if (result?.season) {
      const stored = getPaletteForSeasonKey(result.season);
      if (stored.length > 0) {
        return getPaletteForStoredColour(
          result.colour,
          stored,
        ) as ColourRecord[];
      }
    }
    if (result) {
      return getPaletteForStoredColour(
        result.colour,
        getSeasonForDateKey(result.dateKey)?.colours ?? [],
      ) as ColourRecord[];
    }
    // Before Start the wheel still shows the current season's twelve chambers,
    // so READY is the same object the reveal will use. This reads the local
    // date only; it never selects a colour.
    if (dateKey) {
      return (getSeasonForDateKey(dateKey)?.colours ?? []) as ColourRecord[];
    }
    return [];
  }, [result, dateKey]);

  const ringPhase =
    stage === 'generating' || stage === 'anticipating'
      ? 'spin'
      : stage === 'landed'
        ? 'landed'
        : stage === 'pouring'
          ? 'pouring'
          : stage === 'revealed'
            ? 'revealed'
            : 'idle';

  const isRevealed = stage === 'revealed';
  const hasDetails = stage === 'pouring' || stage === 'revealed';
  // Home sits in its usual top-right position from the moment the page opens,
  // including the server-rendered first paint: it is not gated behind a
  // hydration flag. Starting the reveal hides it at once; it returns together
  // with the countdown only after the Spark and the final hold are complete.
  // The countdown is never present at the beginning.
  const showHome = !isCompact && (dockReady || !result);
  const showCountdown = !isCompact && dockReady && !stageActive;
  const showShare = !isCompact && dockReady && isRevealed && Boolean(result);

  /**
   * Fades and stops the live instances of the reading's own layers. Called when
   * a reading is cancelled, replaced, hidden, rolled over or unmounted; it is
   * paired with the sequence token and the timer clears in `clearSequence` so
   * a later reading can never overlap a stopped one or receive stale callbacks.
   * Previous reading envelope and fade-stop timers are cancelled first so
   * repeated cleanup or a hidden tab never accumulates orphaned timer handles
   * or lets a stale layer envelope fire on a stopped instance.
   */
  const stopReadingAudio = useCallback((fadeMs = 120) => {
    readingEnvelopeTimersRef.current.forEach((timer) =>
      window.clearTimeout(timer),
    );
    readingEnvelopeTimersRef.current = [];
    readingStopTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    readingStopTimersRef.current = [];
    const active = readingSoundInstancesRef.current;
    readingSoundInstancesRef.current = {};
    const sounds = getLuckyMeterAudio();
    if (!sounds) return;
    REVEAL_CUE_SOUNDS.forEach((key) => {
      const sound = sounds[key];
      const instances = active[key] ?? [];
      if (!sound || instances.length === 0) return;
      instances.forEach(({ id, volume }) => {
        let current = volume;
        try {
          const live =
            typeof sound.volume === 'function' ? sound.volume(id) : undefined;
          if (Number.isFinite(live)) current = live;
        } catch {
          // Keep the authored target if the getter is unavailable.
        }
        try {
          if (typeof sound.fade === 'function') {
            sound.fade(current, 0, fadeMs, id);
            const timer = window.setTimeout(() => {
              try {
                sound.stop(id);
              } catch {
                // Optional audio only.
              }
            }, fadeMs + 60);
            readingStopTimersRef.current.push(timer);
          } else {
            sound.stop(id);
          }
        } catch {
          try {
            sound.stop(id);
          } catch {
            // Optional audio only.
          }
        }
      });
    });
  }, []);

  const clearSequence = useCallback(() => {
    sequenceGenerationRef.current += 1;
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    audioStopTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    audioStopTimersRef.current = [];
    stopReadingAudio();
    generationPaintedRef.current = false;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, [stopReadingAudio]);

  const schedule = useCallback((callback: () => void, delayMs: number) => {
    const timer = window.setTimeout(callback, Math.max(0, delayMs));
    timersRef.current.push(timer);
    return timer;
  }, []);

  /**
   * Fades out any cue that could outlive its action and then stops it. Called
   * when the cinematic finishes, when the day rolls over and on unmount.
   */
  const stopEventAudio = useCallback((fadeMs = 320) => {
    // Cancel queued arrival playback and stale fade/stop timers first. A timer
    // that is already waiting to play a second rustle must not start during the
    // reveal after Start has ended the arrival.
    audioStopTimersRef.current.forEach((timer) => window.clearTimeout(timer));
    audioStopTimersRef.current = [];
    const sounds = getLuckyMeterAudio();
    if (!sounds) return;
    const activeInstances = eventSoundInstancesRef.current;
    SUSTAINED_EVENT_SOUNDS.forEach((key) => {
      const sound = sounds[key];
      const instances = activeInstances[key] ?? [];
      if (!sound || instances.length === 0) return;

      instances.forEach(({ id, volume }) => {
        let shouldScheduleStop = false;
        // Start the fade from the live volume: an arrival layer may still be
        // fading in when Start is pressed, and fading from its target would
        // briefly raise it before it falls.
        let current = volume;
        try {
          const live =
            typeof sound.volume === 'function' ? sound.volume(id) : undefined;
          if (Number.isFinite(live)) current = live;
        } catch {
          // Keep the authored target if the getter is unavailable.
        }
        try {
          if (typeof sound.fade === 'function') {
            sound.fade(current, 0, fadeMs, id);
            shouldScheduleStop = true;
          } else {
            sound.stop(id);
          }
        } catch {
          try {
            sound.stop(id);
          } catch {
            // Optional audio only.
          }
        }

        if (shouldScheduleStop) {
          const timer = window.setTimeout(() => {
            try {
              sound.stop(id);
            } catch {
              // Optional audio only.
            }
          }, fadeMs + 60);
          audioStopTimersRef.current.push(timer);
        }
      });
    });
    eventSoundInstancesRef.current = {};
  }, []);

  const playEventCue = useCallback((cue: string) => {
    if (!isMountedRef.current || !isEventCue(cue)) return;
    const sounds = getLuckyMeterAudio();
    if (!sounds) return;
    const play = (layer: {
      sound: string;
      rate: number;
      volume: number;
      delayMs?: number;
      fadeInMs?: number;
      fadeOutAtMs?: number;
      fadeOutMs?: number;
    }) => {
      const sound = sounds[layer.sound];
      if (!sound) return;
      // A delayed or failed audio load must never fire a stale cue later (for
      // example the arrival wind after the leaves have already left, or the
      // finale after a failed decode). Howler reports load state explicitly;
      // test doubles without `state()` keep their existing playback contract.
      if (typeof sound.state === 'function') {
        let state;
        try {
          state = sound.state();
        } catch {
          state = undefined;
        }
        if (state && state !== 'loaded') return;
      }
      try {
        const id = sound.play();
        if (typeof sound.rate === 'function') sound.rate(layer.rate, id);
        const target = layer.volume;
        if (typeof sound.volume === 'function') {
          if (
            typeof layer.fadeInMs === 'number' &&
            layer.fadeInMs > 0 &&
            typeof sound.fade === 'function'
          ) {
            sound.volume(0, id);
            sound.fade(0, target, layer.fadeInMs, id);
          } else {
            sound.volume(target, id);
          }
        }
        if (
          SUSTAINED_EVENT_SOUNDS.includes(layer.sound) &&
          typeof id === 'number'
        ) {
          const instances = eventSoundInstancesRef.current[layer.sound] ?? [];
          instances.push({ id, volume: target });
          eventSoundInstancesRef.current[layer.sound] = instances;
        }
        if (REVEAL_CUE_SOUNDS.includes(layer.sound) && typeof id === 'number') {
          const instances = readingSoundInstancesRef.current[layer.sound] ?? [];
          instances.push({ id, volume: target });
          readingSoundInstancesRef.current[layer.sound] = instances;
        }
        // The arrival layers own their exit. The wind and both rustle accents
        // are silent before the Start gate; a stopped sound makes the timer a
        // harmless no-op.
        if (
          typeof layer.fadeOutAtMs === 'number' &&
          layer.fadeOutAtMs > 0 &&
          typeof layer.fadeOutMs === 'number' &&
          layer.fadeOutMs > 0 &&
          typeof sound.fade === 'function'
        ) {
          // Reading layers cancel their envelope timers when the reading is
          // stopped or hidden; event layers keep the existing arrival/thunder
          // timer ownership.
          const envelopeTimers = REVEAL_CUE_SOUNDS.includes(layer.sound)
            ? readingEnvelopeTimersRef
            : audioStopTimersRef;
          const fadeTimer = window.setTimeout(() => {
            try {
              sound.fade(target, 0, layer.fadeOutMs, id);
            } catch {
              // Optional audio only.
            }
            const stopTimer = window.setTimeout(() => {
              try {
                sound.stop(id);
              } catch {
                // Optional audio only.
              }
            }, layer.fadeOutMs + 60);
            envelopeTimers.current.push(stopTimer);
          }, layer.fadeOutAtMs);
          envelopeTimers.current.push(fadeTimer);
        }
      } catch {
        // A failed cue never affects the visual sequence.
      }
    };

    const scheduleLayer = (layer: Parameters<typeof play>[0]) => {
      if (typeof layer.delayMs === 'number' && layer.delayMs > 0) {
        const timer = window.setTimeout(() => play(layer), layer.delayMs);
        audioStopTimersRef.current.push(timer);
        return;
      }
      play(layer);
    };

    // Every strike keeps its own delayed thunder. Only a near-simultaneous
    // duplicate is dropped so two cues cannot stack on the same frame; each
    // layer's own fade envelope bounds its rumble, so overlapping strikes stay
    // distinct without clipping. The finale still owns one reserved rumble.
    if (cue.startsWith('thunder-')) {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const isFinaleThunder = cue === 'thunder-finale';
      if (isFinaleThunder && thunderRef.current.finalePlayed) return;
      if (thunderRef.current.count > 0 && now - thunderRef.current.lastAt < 160)
        return;
      thunderRef.current = {
        count: thunderRef.current.count + 1,
        lastAt: now,
        finalePlayed: thunderRef.current.finalePlayed || isFinaleThunder,
      };
    }

    const suppressReadingAudio = readingAudioSuppressedRef.current;
    getCueLayers(cue).forEach((layer) => {
      if (suppressReadingAudio && REVEAL_CUE_SOUNDS.includes(layer.sound)) {
        return;
      }
      scheduleLayer(layer);
    });
  }, []);

  /**
   * Fades the live willow crackle in step with the visually decaying sparks.
   * The stop marker that follows on the same engine timeline performs the
   * actual stop; this fade never invents a wall-clock deadline of its own.
   */
  const fadeWillowCrackle = useCallback(() => {
    const sounds = getLuckyMeterAudio();
    const sound = sounds?.willowCrackle;
    const instances = eventSoundInstancesRef.current.willowCrackle ?? [];
    if (!sound || instances.length === 0) return;

    instances.forEach(({ id, volume }) => {
      let current = volume;
      try {
        const live =
          typeof sound.volume === 'function' ? sound.volume(id) : undefined;
        if (Number.isFinite(live)) current = live;
      } catch {
        // Keep the authored target if the getter is unavailable.
      }
      try {
        if (typeof sound.fade === 'function') {
          sound.fade(current, 0, WILLOW_CRACKLE_FADE_MS, id);
        }
      } catch {
        // The stop marker still ends the instance; optional audio only.
      }
    });
  }, []);

  /** Stops the willow crackle immediately at the end of its visible sparks. */
  const stopWillowCrackle = useCallback(() => {
    const sounds = getLuckyMeterAudio();
    const sound = sounds?.willowCrackle;
    const instances = eventSoundInstancesRef.current.willowCrackle ?? [];
    if (sound) {
      instances.forEach(({ id }) => {
        try {
          sound.stop(id);
        } catch {
          // Optional audio only.
        }
      });
    }
    delete eventSoundInstancesRef.current.willowCrackle;
  }, []);

  /**
   * Routes engine cues. Playable cues use the authored map; the crackle
   * lifecycle markers are handled before `isEventCue` so they never become
   * playable cues themselves.
   */
  const handleStageCue = useCallback(
    (cue: string) => {
      if (!isMountedRef.current) return;
      if (cue === FIREWORK_CRACKLE_FADE_CUE) {
        fadeWillowCrackle();
        return;
      }
      if (cue === FIREWORK_CRACKLE_STOP_CUE) {
        stopWillowCrackle();
        return;
      }
      playEventCue(cue);
    },
    [fadeWillowCrackle, playEventCue, stopWillowCrackle],
  );

  /**
   * The arrival's breeze soundscape. It is one cue with a natural wind bed and
   * two dry-leaf accents, played on the same frame the gust reaches the pile.
   * It stays silent when the shared set is not prepared or the browser refused
   * playback.
   */
  const handleArrivalBreeze = useCallback(() => {
    if (!isMountedRef.current) return;
    playEventCue('arrival-breeze');
  }, [playEventCue]);

  const persistLifecycle = useCallback(
    (
      nextResult: DailyResult | null,
      nextHistory: ReturnType<typeof emptyMeterHistory>,
      flags: {
        eventCompleted?: boolean;
        messageCompleted?: boolean;
        sparkCompleted?: boolean;
        revealCompleted?: boolean;
      },
      duration: number,
    ) => {
      if (!nextResult) return;
      saveMeterState({
        result: nextResult,
        history: nextHistory,
        eventCompleted: flags.eventCompleted === true,
        messageCompleted: flags.messageCompleted === true,
        sparkCompleted: flags.sparkCompleted === true,
        sparkStartedAt: sparkStartedAtRef.current,
        revealCompleted: flags.revealCompleted === true,
        stageDurationMs: duration,
      });
    },
    [],
  );

  const markSparkComplete = useCallback(() => {
    sparkCompletedRef.current = true;
    sparkStartedAtRef.current = null;
    sparkWritingStartedRef.current = false;
    setSparkComplete(true);
    setSparkWriting(false);
    // Keep the resume edge through completion: the already-written prefix must
    // stay inert when the line is promoted to its finished state. A fresh reveal,
    // a legacy restart and local midnight still clear it explicitly.
    const next = resultRef.current;
    persistLifecycle(
      next,
      historyRef.current,
      {
        revealCompleted: true,
        messageCompleted: true,
        eventCompleted: true,
        sparkCompleted: true,
      },
      stageDurationRef.current,
    );
    schedule(() => {
      if (isMountedRef.current) {
        setDockReady(true);
        playEventCue('dock-arrive');
      }
    }, STORYBOARD_TIMING.dockDelayMs);
  }, [persistLifecycle, playEventCue, schedule]);

  /**
   * Fetches the finale chunk once a reading exists, never before Start. The
   * writer still mounts through `next/dynamic`; this makes the route-split
   * download overlap the wheel and celebration instead of the Spark's start.
   */
  const preloadSkyWriting = useCallback(() => {
    if (skyWritingChunkRef.current) return skyWritingChunkRef.current;
    skyWritingChunkRef.current = loadLuckyMeterSkyWritingChunk().then(
      () => {
        skyWritingChunkReadyRef.current = true;
        return true;
      },
      () => false,
    );
    return skyWritingChunkRef.current;
  }, []);

  useEffect(() => {
    if (result) void preloadSkyWriting();
  }, [preloadSkyWriting, result]);

  /**
   * Starts the Spark's writing exactly once and records its saved start. The
   * finale is a route-split chunk; if that chunk is still loading, the saved
   * start and the cue wait for it, so a slow download cannot play audio over
   * an empty slot or save progress the glyphs have not reached.
   */
  const startSparkWriting = useCallback(() => {
    if (sparkCompletedRef.current || sparkWritingStartedRef.current) return;
    const begin = () => {
      if (
        !isMountedRef.current ||
        sparkCompletedRef.current ||
        sparkWritingStartedRef.current
      ) {
        return;
      }
      sparkWritingStartedRef.current = true;
      sparkStartedAtRef.current = Date.now();
      setSparkResumeElapsedMs(0);
      setSparkWriting(true);
      persistLifecycle(
        resultRef.current,
        historyRef.current,
        {
          revealCompleted: true,
          messageCompleted: true,
          eventCompleted: true,
          sparkCompleted: false,
        },
        stageDurationRef.current,
      );
      playEventCue('spark-write');
    };
    if (skyWritingChunkReadyRef.current) {
      begin();
      return;
    }
    void preloadSkyWriting().then(begin);
  }, [persistLifecycle, playEventCue, preloadSkyWriting]);

  /** Starts the tier celebration after the message has settled. */
  const startCelebration = useCallback(
    (next: DailyResult, duration: number) => {
      if (!isMountedRef.current) return;
      messageCompletedRef.current = true;
      // The temporary tier sentence is gone before the celebration's first
      // frame; it is never left over the open sky during the cinematic.
      setMessageState('hidden');
      setMessageSettled(false);
      setStageActive(true);
      eventCompletedRef.current = false;
      setEventCompleted(false);
      persistLifecycle(
        next,
        historyRef.current,
        {
          revealCompleted: true,
          messageCompleted: true,
          eventCompleted: false,
          sparkCompleted: false,
        },
        duration,
      );
      setAnnouncement(
        // The stored HEX is a diagnostic, not a visitor-facing value: the
        // announcement names the colour exactly as the reading does.
        `Today's resonance is ${next.percentage} percent. ${next.tier.message} Lucky Number ${next.luckyNumber}. Lucky Colour ${next.colour.name}.`,
      );
      auroraRef.current?.setPhase('gather');
    },
    [persistLifecycle],
  );

  /**
   * Writes the exact tier message above the meter, holds it long enough to read
   * and settles it visibly. The 800 ms settle replaces the old fade: the line
   * stays at full opacity from here on. Used by a fresh run and by a refresh
   * that landed after the reveal but before the message finished.
   */
  const beginMessagePhase = useCallback(
    (
      next: DailyResult,
      duration: number,
      revealRemainingMs = REVEAL_COMPLETE_MS - PERCENTAGE_END_MS,
    ) => {
      const typingMs = getMessageTypingMs(next.tier.message);
      const writingStart = STORYBOARD_TIMING.messageDelayMs;
      const holdStart = writingStart + typingMs;
      const settleStart = holdStart + STORYBOARD_TIMING.messageHoldMs;
      const doneAt = settleStart + STORYBOARD_TIMING.messageSettleMs;
      // The sentence may finish writing before the transfer does. It stays
      // readable until both are complete, then unmounts; the celebration keeps
      // its own quiet beat after that, so the sky is always clear first.
      const removeAt = Math.max(doneAt, Math.max(0, revealRemainingMs));

      schedule(() => {
        if (!isMountedRef.current) return;
        setMessageState('writing');
        setMessageSettled(false);
        playEventCue('message-write');
      }, writingStart);
      schedule(() => {
        if (isMountedRef.current) setMessageState('holding');
      }, holdStart);
      schedule(() => {
        if (isMountedRef.current) setMessageSettled(true);
      }, settleStart);
      schedule(() => {
        if (isMountedRef.current) {
          setMessageState('hidden');
          setMessageSettled(false);
        }
      }, removeAt);
      schedule(
        () => startCelebration(next, duration),
        removeAt + STORYBOARD_TIMING.eventDelayMs,
      );
    },
    [playEventCue, schedule, startCelebration],
  );

  /**
   * Runs the reveal on one clock: the leaf exit, the wheel's own five-turn
   * 4,400 ms spin, the independent 9,400 ms percentage generation, the 2,000 ms
   * pour, the 1,500 ms number pause and the 1,500 ms golden-beam transfer.
   *
   * The wheel stops at 6,300 ms on the already-selected colour while the
   * percentage keeps its five-beat movement until 11,300 ms. The selected
   * chamber drains; every other chamber stays full and the receiving vessel
   * stays full after the pour. The stored values are only ever displayed.
   */
  const beginSequence = useCallback(
    (
      next: DailyResult,
      _nextHistory: ReturnType<typeof emptyMeterHistory>,
      duration: number,
      options: { fresh: boolean },
    ) => {
      const activePalette = getPaletteForStoredColour(
        next.colour,
        getPaletteForSeasonKey(next.season || '').length > 0
          ? getPaletteForSeasonKey(next.season || '')
          : getSeasonForDateKey(next.dateKey)?.colours || [],
      );
      const spin = buildColourSpin(next.colour.id, Math.random, activePalette);
      wheelSpinRef.current = spin;
      generationPaintedRef.current = false;

      setStage('anticipating');
      setVesselPhase('idle');
      setMotion({
        wheelAngle: spin.startRotation,
        percentage: 0,
        numberReveal: 0,
        chamberDrain: 0,
        vesselFill: 0,
        pour: 0,
        beam: 0,
        choreography: getChoreography(0),
        leafExit: 0,
      });
      setNumberSettled(false);
      setColourSettled(false);
      setStageActive(false);
      setMessageState('hidden');
      setMessageSettled(false);
      setEventCompleted(false);
      eventCompletedRef.current = false;
      messageCompletedRef.current = false;
      sparkCompletedRef.current = false;
      setSparkComplete(false);
      setDockReady(false);
      auroraRef.current?.setPhase('awaken');
      schedule(() => auroraRef.current?.setPhase('gather'), 320);

      if (!options.fresh) {
        setAnnouncement('Preparing today’s resonance.');
      }

      // A new reading owns fresh audio even if the previous one was hidden.
      readingAudioSuppressedRef.current = false;
      // Each run owns a sequence token. `clearSequence` increments it, so any
      // callback from a cancelled, replaced or rolled-over reading fails this
      // check even if its timer was already queued when the reading changed.
      const sequenceId = ++sequenceGenerationRef.current;
      const isCurrentSequence = () =>
        isMountedRef.current && sequenceGenerationRef.current === sequenceId;
      const scheduleReading = (callback: () => void, delayMs: number) =>
        schedule(() => {
          if (!isCurrentSequence()) return;
          callback();
        }, delayMs);

      const startedAt = performance.now();
      revealStartRef.current = startedAt;
      lastMotionPaintRef.current = -Infinity;
      let finished = false;

      const finish = () => {
        if (finished || !isCurrentSequence()) return;
        finished = true;
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        setMotion({
          wheelAngle: spin.endRotation,
          percentage: next.percentage,
          numberReveal: 1,
          chamberDrain: 1,
          vesselFill: 1,
          pour: 0,
          beam: 0,
          leafExit: 1,
          choreography: getChoreography(REVEAL_COMPLETE_MS),
        });
        setStage('revealed');
        setVesselPhase('settled');
        setNumberSettled(true);
        setNumberFlashing(!reducedMotion);
        setColourSettled(true);
        playEventCue('number-reveal');
        if (!reducedMotion) {
          schedule(
            () => {
              if (isMountedRef.current) setNumberFlashing(false);
            },
            STORYBOARD_TIMING.numberFlashMs *
              STORYBOARD_TIMING.numberFlashCount +
              80,
          );
        }
        persistLifecycle(
          next,
          historyRef.current,
          {
            revealCompleted: true,
            messageCompleted: false,
            eventCompleted: false,
            sparkCompleted: false,
          },
          duration,
        );
        setAnnouncement(
          `Today's resonance is ${next.percentage} percent. ${next.tier.label}. Lucky Number ${next.luckyNumber}. Lucky Colour ${next.colour.name}.`,
        );
      };

      // Stage hand-offs and audio cues are timers, so a throttled frame clock
      // can never skip a cue. The frame loop only samples the live values.
      scheduleReading(() => {
        setStage('generating');
        playEventCue('wheel-start');
        // The continuous percentage motion bed shares generation's start and
        // ends on the 11,300 ms window close through its authored envelope.
        playEventCue('percentage-motion');
      }, PERCENTAGE_START_MS);
      // The percentage display has its own independent clock: its restrained
      // milestone accents punctuate the motion bed inside the wheel window and
      // continue after the wheel has stopped. The landing tick shares the lock
      // frame with the pour.
      for (const milestone of getPercentageCueSchedule()) {
        if (milestone.cue === 'percentage-land') continue;
        scheduleReading(() => playEventCue(milestone.cue), milestone.atMs);
      }
      scheduleReading(() => {
        setIsFlashing(true);
        playEventCue('wheel-stop');
        scheduleReading(
          () => setIsFlashing(false),
          STORYBOARD_TIMING.flashMs + 40,
        );
      }, WHEEL_END_MS);
      scheduleReading(() => {
        // The stored result appears on the exact frame its own window closes,
        // even if a throttled frame clock has not sampled the last value.
        setMotion((previous) => ({
          ...previous,
          wheelAngle: spin.endRotation,
          percentage: next.percentage,
        }));
        setStage('landed');
        setVesselPhase('filling');
        playEventCue('percentage-land');
        playEventCue('colour-pour');
        setAnnouncement(
          `Today's resonance is ${next.percentage} percent. ${next.tier.label}.`,
        );
        auroraRef.current?.setPhase('impact', next.event.name);
        // The exact tier sentence appears on the lock frame, while the colour
        // pours and the number travels. It is removed before the celebration.
        beginMessagePhase(next, duration);
      }, PERCENTAGE_END_MS);
      scheduleReading(() => {
        setStage('pouring');
      }, PERCENTAGE_END_MS + LANDED_BEAT_MS);
      scheduleReading(() => {
        // The pour ends full and drains only the selected chamber. A timer owns
        // this hand-off so a paused frame loop can never leave the vessel short.
        setMotion((previous) => ({
          ...previous,
          chamberDrain: 1,
          vesselFill: 1,
          pour: 0,
        }));
        setVesselPhase('holding');
        playEventCue('bowl-full');
      }, POUR_END_MS);
      scheduleReading(() => {
        setVesselPhase('transferring');
        // The number leaves the cup here, not with the colour.
        playEventCue('number-depart');
      }, NUMBER_PAUSE_END_MS);
      scheduleReading(finish, REVEAL_COMPLETE_MS + 20);

      const step = (timestamp: number) => {
        if (!isCurrentSequence()) return;
        // The gate uses the vsync-aligned rAF timestamp; elapsed-time motion
        // values keep their existing performance.now() clock. Sampling the gate
        // with performance.now() would compare callback start latency instead of
        // frame cadence and could hold an available frame.
        const stamp = Number.isFinite(timestamp)
          ? timestamp
          : performance.now();
        const elapsedMs = performance.now() - startedAt;

        // The storyboard samples elapsed time every callback, but the colour
        // spin, percentage sampling, drain/pour/transfer derivation and
        // choreography are only needed when a new visual state will actually be
        // committed. They run inside the due-frame branch so a high-refresh
        // callback stream never repeats that math for a frame it skips. The
        // elapsed-time read, the due decision and the completion check below
        // still run on every callback, and the first callback is due because
        // `lastMotionPaintRef` starts at -Infinity.
        const cadence = resolveFrameCadence(
          getAdaptivePlan().frameRate,
          getDisplayRefreshRate(),
        );
        if (isFrameDue(lastMotionPaintRef.current, stamp, cadence.fps)) {
          lastMotionPaintRef.current = stamp;

          const leafExit = clampUnit(
            (elapsedMs - STORYBOARD_TIMING.anticipationMs) /
              STORYBOARD_TIMING.leafExitMs,
          );
          const wheelElapsed = Math.max(
            0,
            Math.min(
              STORYBOARD_TIMING.wheelMs,
              elapsedMs - PERCENTAGE_START_MS,
            ),
          );
          const wheel = sampleColourSpin(
            wheelElapsed,
            spin,
            next.colour.id,
            STORYBOARD_TIMING.wheelMs,
            activePalette,
          );
          const wheelAngle =
            elapsedMs >= WHEEL_END_MS ? spin.endRotation : wheel.rotation;
          const percentageElapsed = Math.max(
            0,
            Math.min(
              STORYBOARD_TIMING.percentageMs,
              elapsedMs - PERCENTAGE_START_MS,
            ),
          );
          const percentage = !generationPaintedRef.current
            ? 0
            : elapsedMs >= PERCENTAGE_END_MS
              ? next.percentage
              : sampleGenerationPercentage(
                  percentageElapsed,
                  STORYBOARD_TIMING.percentageMs,
                  next.percentage,
                );
          const drain = clampUnit(
            (elapsedMs - PERCENTAGE_END_MS) /
              Math.max(1, STORYBOARD_TIMING.pourMs),
          );
          const pour =
            elapsedMs < PERCENTAGE_END_MS || elapsedMs > POUR_END_MS
              ? 0
              : clampUnit(
                  Math.min(1, drain < 0.14 ? drain / 0.14 : (1 - drain) / 0.14),
                );
          const transfer = clampUnit(
            (elapsedMs - NUMBER_PAUSE_END_MS) /
              Math.max(1, STORYBOARD_TIMING.transferMs),
          );

          setMotion({
            wheelAngle,
            percentage,
            chamberDrain: drain,
            vesselFill: drain,
            pour,
            beam: elapsedMs >= REVEAL_COMPLETE_MS ? 0 : transfer,
            numberReveal: transfer,
            leafExit,
            choreography: getChoreography(elapsedMs),
          });
        }

        if (elapsedMs >= REVEAL_COMPLETE_MS) {
          finish();
          return;
        }
        rafRef.current = window.requestAnimationFrame(step);
      };

      rafRef.current = window.requestAnimationFrame(step);
    },
    [
      beginMessagePhase,
      persistLifecycle,
      playEventCue,
      reducedMotion,
      schedule,
    ],
  );

  beginSequenceRef.current = beginSequence;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      releaseRevealWindow();
    };
  }, [releaseRevealWindow]);

  // Reduced motion is respected for the wheel, the pour, the message typing,
  // the cinematic and the sky writing; the reading is presented calmly instead.
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    )
      return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) =>
      setReducedMotion(event.matches);
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  // Load today's persisted result. Refresh resumes exactly the stage that never
  // finished: the wheel and pour, the message, the celebration or the Spark.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const localKey = getLocalDateKey();
    const loaded = loadMeterState();
    setHistory(loaded.history);
    historyRef.current = loaded.history;

    if (isResultForDate(loaded.result, localKey)) {
      const saved = loaded.result as DailyResult;
      // D12: every celebration is exactly 12,000 ms. A legacy stored duration
      // is deliberately ignored, so a refresh during the celebration restarts
      // the same celebration for its full length without re-timing the saved
      // percentage, Lucky Number, colour or tier.
      const duration = CELEBRATION_MS;
      const eventDone = loaded.eventCompleted === true;
      const messageDone = loaded.messageCompleted === true;

      resultRef.current = saved;
      stageDurationRef.current = duration;
      eventCompletedRef.current = eventDone;
      messageCompletedRef.current = messageDone;
      sparkCompletedRef.current = loaded.sparkCompleted === true;
      const savedSparkStartedAt =
        Number.isFinite(loaded.sparkStartedAt) && loaded.sparkStartedAt > 0
          ? (loaded.sparkStartedAt as number)
          : null;
      sparkStartedAtRef.current = savedSparkStartedAt;
      sparkWritingStartedRef.current = savedSparkStartedAt !== null;
      setSparkResumeElapsedMs(0);
      thunderRef.current = { count: 0, lastAt: 0, finalePlayed: false };

      setResult(saved);
      setMotion({
        wheelAngle: colourPointerRotation(
          saved.colour.id,
          getPaletteForStoredColour(
            saved.colour,
            getPaletteForSeasonKey(saved.season || '').length > 0
              ? getPaletteForSeasonKey(saved.season || '')
              : getSeasonForDateKey(saved.dateKey)?.colours || [],
          ),
        ),
        percentage: saved.percentage,
        numberReveal: 1,
        chamberDrain: 1,
        vesselFill: 1,
        pour: 0,
        beam: 0,
        leafExit: 1,
        choreography: getChoreography(REVEAL_COMPLETE_MS),
      });
      setNumberSettled(true);
      setColourSettled(true);
      setVesselPhase('settled');
      setStageDuration(duration);
      setEventCompleted(eventDone);
      setShareStatus('idle');
      setAnnouncement(
        `Today's resonance is ${saved.percentage} percent. ${saved.tier.label}. ${saved.tier.message} Lucky Number ${saved.luckyNumber}. Lucky Colour ${saved.colour.name}.`,
      );

      if (loaded.sparkCompleted === true) {
        setSparkComplete(true);
        setDockReady(true);
      }

      // A revealed reading keeps its exact tier line visible for the rest of
      // the day. If the refresh interrupted the writing, the replay path below
      // owns the message so the sentence never flashes complete before it is
      // typed again.
      if (loaded.revealCompleted === true && (messageDone || eventDone)) {
        // A resumed finished or celebrating reading never re-shows the
        // temporary sentence: it belongs before the cinematic, not over it.
        setMessageState('hidden');
        setMessageSettled(false);
      }

      if (prefersReducedMotion()) {
        // Nothing is animated, so the reading and its Spark are complete.
        eventCompletedRef.current = true;
        messageCompletedRef.current = true;
        sparkCompletedRef.current = true;
        setStage('revealed');
        setEventCompleted(true);
        setSparkComplete(true);
        setDockReady(true);
        // Reduced motion still shows the exact sentence, including for a
        // legacy payload that predates the lifecycle flags.
        setMessageState('holding');
        setMessageSettled(true);
        auroraRef.current?.setPhase('settled', saved.event.name);
        saveMeterState({
          result: saved,
          history: loaded.history,
          eventCompleted: true,
          messageCompleted: true,
          revealCompleted: true,
          sparkCompleted: true,
          stageDurationMs: duration,
        });
        return;
      }

      if (!eventDone) {
        if (loaded.revealCompleted !== true) {
          // Refresh during the wheel or the pour: replay both motions on the
          // stored values, then the message and the cinematic. Nothing is drawn.
          protectRevealWindow(
            getDockMs(saved.tier.message, duration, saved.spark.message),
          );
          beginSequenceRef.current?.(saved, loaded.history, duration, {
            fresh: false,
          });
        } else if (!messageDone) {
          // The pour completed but the message did not: write it now, then play
          // the celebration instead of skipping either.
          protectRevealWindow(
            getDockMs(saved.tier.message, duration, saved.spark.message),
          );
          setStage('revealed');
          // The reveal is already complete, so the sentence starts now and the
          // celebration waits only for the sentence itself.
          beginMessagePhase(saved, duration, 0);
        } else {
          // Resume the unfinished cinematic from its first frame. The message
          // has already been written and stays visible through it.
          protectRevealWindow(
            getDockMs(saved.tier.message, duration, saved.spark.message),
          );
          setStage('revealed');
          setStageActive(true);
          setMessageState('hidden');
          setMessageSettled(false);
        }
      } else if (loaded.sparkCompleted !== true) {
        setStage('revealed');
        // A refresh resumes the writing from its saved start. Once the whole
        // 3,800–5,200 ms window has passed, completion is finished here
        // exactly once instead of showing a line that can never finish.
        const sparkTotal = getSparkWritingMs(saved.spark.message);
        const elapsed =
          savedSparkStartedAt === null
            ? null
            : Math.max(0, Date.now() - savedSparkStartedAt);
        if (elapsed !== null && elapsed >= sparkTotal) {
          sparkCompletedRef.current = true;
          sparkStartedAtRef.current = null;
          sparkWritingStartedRef.current = false;
          setSparkWriting(false);
          setSparkComplete(true);
          setDockReady(true);
          persistLifecycle(
            saved,
            loaded.history,
            {
              revealCompleted: true,
              messageCompleted: true,
              eventCompleted: true,
              sparkCompleted: true,
            },
            duration,
          );
        } else if (elapsed !== null) {
          setSparkResumeElapsedMs(elapsed);
          setSparkWriting(true);
        } else {
          // A legacy payload has no start. It restarts the writing once and
          // does not claim a saved start, so a refresh during this replay
          // restarts the line instead of skipping ahead.
          setSparkResumeElapsedMs(0);
          setSparkWriting(true);
        }
      } else {
        setStage('revealed');
        sparkStartedAtRef.current = null;
        sparkWritingStartedRef.current = false;
        setDockReady(true);
      }
    }
  }, []);

  // Roll over after local midnight, including in an already-open tab.
  useEffect(() => {
    if (!ready || !dateKey) return;
    if (result && result.dateKey !== dateKey) {
      clearSequence();
      stopEventAudio();
      releaseRevealWindow();
      resultRef.current = null;
      historyRef.current = emptyMeterHistory();
      stageDurationRef.current = 0;
      eventCompletedRef.current = false;
      messageCompletedRef.current = false;
      sparkCompletedRef.current = false;
      thunderRef.current = { count: 0, lastAt: 0, finalePlayed: false };
      setResult(null);
      setStage('idle');
      setMotion(initialMotion());
      setIsFlashing(false);
      setNumberSettled(false);
      setColourSettled(false);
      setStageActive(false);
      setEventCompleted(false);
      setMessageState('hidden');
      setMessageSettled(false);
      setSparkWriting(false);
      setSparkComplete(false);
      setSparkResumeElapsedMs(0);
      sparkStartedAtRef.current = null;
      sparkWritingStartedRef.current = false;
      setDockReady(false);
      setLeavesCleared(true);
      setShareStatus('idle');
      setSharePreviewOpen(false);
      setShareOpener(null);
      setAnnouncement('');
      auroraRef.current?.setPhase('idle');
    }
  }, [
    ready,
    dateKey,
    result,
    clearSequence,
    stopEventAudio,
    releaseRevealWindow,
  ]);

  // A hidden tab pauses the visual timeline; any sustained event audio stops
  // with it instead of continuing unobserved behind the frozen scene. A
  // reading's own layers also fade out and stay suppressed for that run so
  // throttled timers cannot replay overdue cues together when the tab returns.
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      readingAudioSuppressedRef.current = true;
      stopReadingAudio(120);
      if (stageActive) stopEventAudio(120);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [stageActive, stopEventAudio, stopReadingAudio]);

  // Unload only the Howl instances this experience prepared.
  useEffect(() => {
    return () => {
      clearSequence();
      visitsAbortRef.current?.abort();
      visitsAbortRef.current = null;
      if (shareTimerRef.current !== null)
        window.clearTimeout(shareTimerRef.current);

      audioStopTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      audioStopTimersRef.current = [];
      readingEnvelopeTimersRef.current.forEach((timer) =>
        window.clearTimeout(timer),
      );
      readingEnvelopeTimersRef.current = [];
      readingStopTimersRef.current.forEach((timer) =>
        window.clearTimeout(timer),
      );
      readingStopTimersRef.current = [];
      eventSoundInstancesRef.current = {};
      readingSoundInstancesRef.current = {};
      releaseLuckyMeterAudio();
    };
  }, [clearSequence]);

  /** Loads the shared set and starts the deferred celebration cues on activation. */
  const ensureRevealAudio = useCallback(async () => {
    try {
      await prepareLuckyMeterAudio({ loadEventCues: true });
    } catch (error) {
      // Audio is optional; a blocked or missing sound must never stop the reveal.
      console.warn(
        'Lucky Meter audio unavailable; continuing without sound.',
        error,
      );
    }
  }, []);

  /** Reduced motion presents the completed reading and the dock at once. */
  const completeCalmly = useCallback(
    (
      next: DailyResult,
      nextHistory: ReturnType<typeof emptyMeterHistory>,
      duration: number,
    ) => {
      const activePalette = getPaletteForStoredColour(
        next.colour,
        getPaletteForSeasonKey(next.season || '').length > 0
          ? getPaletteForSeasonKey(next.season || '')
          : getSeasonForDateKey(next.dateKey)?.colours || [],
      );
      setStage('revealed');
      setMotion({
        wheelAngle: colourPointerRotation(next.colour.id, activePalette),
        percentage: next.percentage,
        numberReveal: 1,
        chamberDrain: 1,
        vesselFill: 1,
        pour: 0,
        beam: 0,
        leafExit: 1,
        choreography: getChoreography(REVEAL_COMPLETE_MS),
      });
      setNumberSettled(true);
      setNumberFlashing(false);
      setColourSettled(true);
      setVesselPhase('settled');
      // Reduced motion still shows the exact sentence; it appears whole and
      // remains visible for the finished state.
      setMessageState('holding');
      setMessageSettled(true);
      setEventCompleted(true);
      setSparkComplete(true);
      setDockReady(true);
      setLeavesCleared(true);
      eventCompletedRef.current = true;
      messageCompletedRef.current = true;
      sparkCompletedRef.current = true;
      sparkStartedAtRef.current = null;
      sparkWritingStartedRef.current = false;
      setSparkResumeElapsedMs(0);
      setAnnouncement(
        `Today's resonance is ${next.percentage} percent. ${next.tier.label}. ${next.tier.message} Lucky Number ${next.luckyNumber}. Lucky Colour ${next.colour.name}.`,
      );
      auroraRef.current?.setPhase('settled', next.event.name);
      persistLifecycle(
        next,
        nextHistory,
        {
          revealCompleted: true,
          messageCompleted: true,
          eventCompleted: true,
          sparkCompleted: true,
        },
        duration,
      );
    },
    [persistLifecycle],
  );

  const handleReveal = useCallback(() => {
    if (stage !== 'idle' || result || typeof window === 'undefined') return;

    // The arrival cue belongs to the introduction only. If a visitor presses
    // Start while the wind or a rustle accent is still audible, fade it out
    // before the reveal's own cues begin.
    stopEventAudio(240);

    const localKey = ready && dateKey ? dateKey : getLocalDateKey();
    let next: DailyResult;
    try {
      next = createDailyResult({ dateKey: localKey, history }) as DailyResult;
    } catch (error) {
      console.error('Unable to prepare today’s resonance:', error);
      setAnnouncement(
        'Today’s resonance could not be prepared. Please try again.',
      );
      return;
    }
    const nextHistory = appendResultToHistory(history, next);
    const duration = CELEBRATION_MS;

    resultRef.current = next;
    historyRef.current = nextHistory;
    stageDurationRef.current = duration;
    eventCompletedRef.current = false;
    messageCompletedRef.current = false;
    sparkCompletedRef.current = false;
    thunderRef.current = { count: 0, lastAt: 0, finalePlayed: false };

    setHistory(nextHistory);
    saveMeterState({
      result: next,
      history: nextHistory,
      eventCompleted: false,
      messageCompleted: false,
      revealCompleted: false,
      sparkCompleted: false,
      sparkStartedAt: null,
      stageDurationMs: duration,
    });

    setResult(next);
    setShareStatus('idle');
    setEventCompleted(false);
    setSparkWriting(false);
    setSparkComplete(false);
    setSparkResumeElapsedMs(0);
    sparkStartedAtRef.current = null;
    sparkWritingStartedRef.current = false;
    setDockReady(false);
    setStageDuration(duration);
    clearSequence();
    setAnnouncement('Preparing today’s resonance.');

    void playButtonClick().catch(() => {});
    // Warm the shared set; the storyboard's own cue fires at generation start.
    void ensureRevealAudio();

    // Preserve the existing total-ritual counter.
    visitsAbortRef.current?.abort();
    const visitsController = new AbortController();
    visitsAbortRef.current = visitsController;
    fetch('/api/visits', { method: 'POST', signal: visitsController.signal })
      .then((response) => {
        if (!response.ok)
          throw new Error(`Visit counter responded with ${response.status}`);
        return response.json();
      })
      .then(() => undefined)
      .catch((error) => {
        if (error?.name !== 'AbortError')
          console.error('Failed to update visits:', error);
      })
      .finally(() => {
        if (visitsAbortRef.current === visitsController)
          visitsAbortRef.current = null;
      });

    if (reducedMotion) {
      completeCalmly(next, nextHistory, duration);
      return;
    }

    protectRevealWindow(
      getDockMs(next.tier.message, duration, next.spark.message),
    );
    beginSequence(next, nextHistory, duration, { fresh: true });
  }, [
    beginSequence,
    clearSequence,
    completeCalmly,
    dateKey,
    ensureRevealAudio,
    history,
    protectRevealWindow,
    ready,
    reducedMotion,
    result,
    stage,
    stopEventAudio,
  ]);

  const handleStageComplete = useCallback(() => {
    releaseRevealWindow();
    setStageActive(false);
    setEventCompleted(true);
    eventCompletedRef.current = true;
    messageCompletedRef.current = true;
    stopEventAudio();
    persistLifecycle(
      resultRef.current,
      historyRef.current,
      {
        revealCompleted: true,
        messageCompleted: true,
        eventCompleted: true,
        sparkCompleted: false,
      },
      stageDurationRef.current,
    );
    if (!sparkCompletedRef.current) {
      // The whole start runs inside the existing 1,300 ms delay: the bounded
      // font gate settles the italic face before the first glyph, and the
      // recording of the saved start happens exactly once, at that first glyph.
      // A face that is already loaded or unsupported starts synchronously at
      // the approved delay; only a genuinely loading face waits, and it can
      // only ever wait within its own 1,200 ms bound.
      const fontGate = canStartSparkNow({ reducedMotion })
        ? null
        : waitForSparkFont({ reducedMotion });
      const begin = () => {
        if (!isMountedRef.current || sparkCompletedRef.current) return;
        // The saved start and the cue wait for the preloaded finale chunk, so
        // a slow download cannot play audio over an empty slot or save
        // progress the glyphs cannot reach.
        startSparkWriting();
      };
      schedule(() => {
        if (!isMountedRef.current) return;
        if (fontGate) void fontGate.then(begin);
        else begin();
      }, STORYBOARD_TIMING.sparkStartDelayMs);
    }
  }, [
    persistLifecycle,
    reducedMotion,
    releaseRevealWindow,
    schedule,
    startSparkWriting,
    stopEventAudio,
  ]);

  const performTextShare = useCallback(async () => {
    if (!result) return null;

    const outcome = await shareDailyResult(result);
    if (!isMountedRef.current) return outcome;

    if (outcome.status === 'copied') {
      setShareStatus('copied');
    } else if (outcome.status === 'failed') {
      setShareStatus('failed');
    } else {
      setShareStatus('idle');
      return outcome;
    }

    if (shareTimerRef.current !== null)
      window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) setShareStatus('idle');
    }, 2400);
    return outcome;
  }, [result]);

  // Both Share controls open the Resonance Card preview. The existing text
  // share flow stays intact as the fallback when card generation fails.
  const handleShare = useCallback(
    (event?: React.MouseEvent<HTMLButtonElement>) => {
      if (!result) return;
      void playButtonClick().catch(() => {});
      setShareOpener(event?.currentTarget ?? null);
      setSharePreviewOpen(true);
    },
    [result],
  );

  const handleCloseSharePreview = useCallback(() => {
    setSharePreviewOpen(false);
  }, []);

  const handleTextShareFallback = useCallback(async () => {
    const outcome = await performTextShare();
    if (!outcome) return true;
    if (outcome.status === 'failed') return false;
    setSharePreviewOpen(false);
    return true;
  }, [performTextShare]);

  const shareLabel =
    shareStatus === 'copied'
      ? 'Copied ✓'
      : shareStatus === 'failed'
        ? 'Sharing unavailable'
        : 'Share My Resonance';
  // The corner control is deliberately small; its accessible name stays the
  // full action so the visible label can be one short word.
  const dockShareLabel =
    shareStatus === 'copied'
      ? 'Copied ✓'
      : shareStatus === 'failed'
        ? 'Unavailable'
        : 'Share';

  const showSparkWriting = (sparkWriting || sparkComplete) && Boolean(result);
  const arrivalPending =
    !isCompact && !result && !arrivalReady && !leavesCleared;

  const countdownBlock = (
    <div
      className="lucky-countdown lucky-countdown--dock"
      data-testid="lucky-meter-countdown"
    >
      <p className="text-[12px] tracking-[0.18em] text-slate-300/80 uppercase">
        Next Reveal In
      </p>
      <div
        className="lucky-countdown__value text-lg tabular-nums sm:text-xl"
        aria-label="Time until daily reset"
      >
        {resetCountdown}
      </div>
    </div>
  );

  return (
    <div
      data-finished={result ? 'true' : 'false'}
      data-motion-phase={meterMotionPhase ?? 'arrival'}
      data-arrival-pending={arrivalPending ? 'true' : 'false'}
      data-arrival-ready={arrivalReady ? 'true' : 'false'}
      data-arrival-ready-ms={arrivalReadyMs ?? undefined}
      data-audio-state={audioState}
      data-audio-ready={audioState === 'ready' ? 'true' : 'false'}
      className={`lucky-meter-experience relative z-0 flex w-full flex-1 flex-col items-center overflow-x-clip ${
        isCompact ? 'is-compact' : ''
      }`}
    >
      <div className="pointer-events-none absolute inset-0 rounded-full bg-indigo-500/5 blur-[120px]" />
      <Aurora ref={auroraRef} />
      {/* The Milky Way artwork, position and overlay are unchanged. Wide
          landscape viewports get a landscape crop of the same artwork: the
          portrait derivative is sized to the viewport width, so `object-cover`
          hides about 62% of its height. The crop is the exact band visible at
          the 40% anchor (1400×975 from y=634 of 2559) and is about 300 KB
          smaller. The threshold is the crop's own aspect ratio (1400/975), so
          the crop is used only where `cover` fills the box without clipping the
          sides; 4:3 tablets and tall windows keep the portrait set. PageSpeed's
          1350×940 desktop viewport (1.4362) is just above it. Phones keep the
          portrait set. */}
      <picture className="pointer-events-none absolute inset-0 -z-20 h-full w-full">
        <source
          media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)"
          srcSet="/images/lucky-meter-night-sky-wide-1024w.avif 1024w, /images/lucky-meter-night-sky-wide.avif 1400w"
          sizes="100vw"
          type="image/avif"
        />
        <source
          media="(min-width: 1024px) and (min-aspect-ratio: 1400/975)"
          srcSet="/images/lucky-meter-night-sky-wide-1024w.webp 1024w, /images/lucky-meter-night-sky-wide.webp 1400w"
          sizes="100vw"
          type="image/webp"
        />
        <source
          srcSet="/images/lucky-meter-night-sky-640w.avif 640w, /images/lucky-meter-night-sky-1024w.avif 1024w, /images/lucky-meter-night-sky.avif 1400w"
          sizes="100vw"
          type="image/avif"
        />
        <source
          srcSet="/images/lucky-meter-night-sky-640w.webp 640w, /images/lucky-meter-night-sky-1024w.webp 1024w, /images/lucky-meter-night-sky.webp 1400w"
          sizes="100vw"
          type="image/webp"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/lucky-meter-night-sky.webp"
          srcSet="/images/lucky-meter-night-sky-640w.webp 640w, /images/lucky-meter-night-sky-1024w.webp 1024w, /images/lucky-meter-night-sky.webp 1400w"
          sizes="100vw"
          alt=""
          role="presentation"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover"
          style={{ objectPosition: 'center 40%' }}
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <div className="pointer-events-none absolute inset-0 -z-10 bg-slate-950/40" />

      {/* Finished navigation lives in the corners: the countdown upper-left,
          Home upper-right and the small secondary Share directly beneath it.
          Home is already present at arrival, disappears on Start and returns
          with the countdown and Share only when the reading is complete. */}
      {!isCompact && (
        <div data-testid="lucky-meter-dock" className="lucky-finish-controls">
          <div className="lucky-finish-controls__left">
            {showCountdown && (
              <motionComponent.div {...meterEntrance('dock', reducedMotion)}>
                {countdownBlock}
              </motionComponent.div>
            )}
          </div>
          <div className="lucky-finish-controls__right">
            {showHome && (
              <motionComponent.div {...meterEntrance('dock', reducedMotion)}>
                <IntentPrefetchLink
                  href="/"
                  data-testid="lucky-meter-home"
                  aria-label="Return to Home"
                  className="gold-3d-btn gold-sheen lucky-home-btn rounded-full font-bold transition-all duration-300 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 10.6 12 3l9 7.6" />
                    <path d="M5.6 9.6V21h12.8V9.6" />
                  </svg>
                  <span>Home</span>
                  <span className="gold-sheen__clip" aria-hidden="true" />
                </IntentPrefetchLink>
              </motionComponent.div>
            )}
            {showShare && (
              <button
                type="button"
                onClick={handleShare}
                data-testid="lucky-meter-share"
                aria-label="Share My Resonance"
                className="gold-3d-btn gold-sheen lucky-share-btn lucky-share-btn--dock rounded-full px-4 py-2 text-[12px] font-bold transition-all duration-300 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                <span className="gold-cta-emoji" aria-hidden="true">
                  ✦
                </span>
                {dockShareLabel}
                <span className="gold-sheen__clip" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* The settled scene: the pile is already resting around the base, then
          one breeze carries it away and Start appears after a quiet beat. */}
      {!result && !leavesCleared && (
        <LuckyMeterArrivalLeaves
          active={arrivalVisible}
          onReady={handleLeavesReady}
          onCleared={handleArrivalCleared}
          // Reduced motion draws a still scene, so there is no breeze to hear.
          onBreeze={reducedMotion ? undefined : handleArrivalBreeze}
        />
      )}

      {stageActive && result && (
        <CosmicEventStage
          eventId={result.event.id as 'meteor' | 'lightning' | 'fireworks'}
          durationMs={stageDuration}
          reducedMotion={reducedMotion}
          onCue={handleStageCue}
          onComplete={handleStageComplete}
        />
      )}

      <div
        className={`relative z-20 flex w-full flex-1 flex-col items-center ${
          isCompact
            ? 'justify-center px-2 pt-6 pb-3'
            : `justify-start px-4 pb-5 ${
                result ? 'pt-32' : 'pt-24'
              } sm:justify-center sm:px-6 sm:pt-24 sm:pb-8`
        }`}
      >
        <div
          className={`lucky-meter-content flex w-full flex-col items-center ${
            isCompact ? '' : 'max-w-4xl'
          }`}
          // The instrument is one centred column at every size; legacy desktop
          // row rules must never split it again.
          style={{ flexDirection: 'column' }}
        >
          {/* The exact tier message is written above the meter, held, then
              settles visibly. It never fades: it stays at full opacity through
              the celebration and the finished state. */}
          <div
            className={`lucky-meter-message-slot flex w-full flex-col items-center justify-end ${
              isCompact ? 'min-h-[3.2rem]' : 'min-h-[5.5rem] sm:min-h-[6.5rem]'
            }`}
          >
            {result && (
              <LuckyMeterMessage
                message={result.tier.message}
                state={messageState}
                settled={messageSettled}
                reducedMotion={reducedMotion}
                isCompact={isCompact}
              />
            )}

            {/* Frame 8: after the celebration, the maple-leaf cursor writes the
                Little Spark in the same reserved space. */}
            {showSparkWriting && result && (
              <LuckyMeterSkyWriting
                message={result.spark.message}
                state={
                  sparkComplete
                    ? 'written'
                    : sparkWriting
                      ? 'writing'
                      : 'waiting'
                }
                reducedMotion={reducedMotion}
                isCompact={isCompact}
                resumedElapsedMs={sparkResumeElapsedMs}
                writingProbe={sparkWritingProbeRef}
                onComplete={markSparkComplete}
              />
            )}
          </div>

          {/* The number belongs to the selected chamber as soon as the pour
              starts; the 3D plane reveals it with the falling liquid and then
              carries it to the separate display. The DOM panel still waits
              for the transfer to settle. */}
          <LuckyMeterStage
            phase={ringPhase}
            compact={isCompact}
            wheelAngle={motion.wheelAngle}
            colours={palette}
            colourId={result?.colour?.id ?? null}
            colourSettled={colourSettled}
            number={hasDetails ? (result?.luckyNumber ?? null) : null}
            numberSettled={numberSettled}
            numberLanding={runStarted}
            numberReveal={motion.numberReveal}
            chamberDrain={motion.chamberDrain}
            // The landed beat is the result's first readable frame and the pour
            // has already begun; only the detail panels wait for "pouring".
            vesselFill={
              stage === 'landed' || hasDetails ? motion.vesselFill : 0
            }
            pour={stage === 'landed' || hasDetails ? motion.pour : 0}
            beam={motion.beam}
            leafExit={motion.leafExit}
            choreography={motion.choreography}
            vesselPhase={vesselPhase}
            colour={result?.colour ?? null}
            showDetails={hasDetails}
            seasonName={
              result ? (getSeasonForDateKey(result.dateKey)?.name ?? '') : ''
            }
            reducedMotion={reducedMotion}
            // The introduction is a first-visit event. `leavesCleared` also
            // turns true at midnight rollover, so clearing the old result must
            // not re-add the arrival class and fade the already-visible meter.
            // The bloom starts only once the readiness gate has revealed the
            // complete scene, not while the stage is still hidden.
            arrival={!result && !leavesCleared && arrivalVisible}
            onReady={handleStageReady}
            sparkWriting={sparkWriting}
            sparkWritingProbe={sparkWritingProbeRef}
            className={isCompact ? 'mt-2' : 'mt-3 sm:mt-4'}
          >
            {stage === 'anticipating' ? (
              <div
                className="flex flex-col items-center justify-center"
                data-testid="lucky-meter-center"
              >
                <h1 className="sr-only">Today&apos;s Daily Resonance</h1>
              </div>
            ) : stage === 'generating' ? (
              <div
                className="flex flex-col items-center justify-center"
                data-testid="lucky-meter-center"
              >
                <h1 className="sr-only">Today&apos;s Daily Resonance</h1>
                {/* The medallion has turned; the generating percentage now
                    sits alone in the exact centre of the meter. */}
                <div
                  data-testid="lucky-meter-value"
                  data-value={motion.percentage}
                  data-plaque="hidden"
                  aria-label={`${motion.percentage} percent`}
                  className="text-gold-gradient flex items-center leading-none font-bold tabular-nums"
                  style={{
                    fontSize: isCompact
                      ? '2.5rem'
                      : 'clamp(2.4rem, 7.2vh, 4.3rem)',
                  }}
                >
                  {motion.percentage}
                  <span className="ml-0.5 align-top text-[0.42em]">%</span>
                </div>
              </div>
            ) : stage === 'landed' || hasDetails ? (
              <motionComponent.div
                className="flex flex-col items-center justify-center"
                data-testid="lucky-meter-center"
                {...resultEntrance}
              >
                <h1 className="sr-only">Today&apos;s Daily Resonance</h1>
                <div
                  data-testid="lucky-meter-value"
                  data-value={motion.percentage}
                  className={`text-gold-gradient leading-none font-bold tabular-nums ${
                    isFlashing ? 'animate-lucky-flash' : ''
                  }`}
                  style={{
                    fontSize: isCompact
                      ? '2.1rem'
                      : 'clamp(2rem, 6.4vh, 3.9rem)',
                  }}
                >
                  {motion.percentage}
                  <span className="ml-0.5 align-top text-[0.42em]">%</span>
                </div>
                <motionComponent.div
                  className="lucky-tier-plate mt-1"
                  data-testid="lucky-meter-plaque"
                  {...plateEntrance}
                >
                  <span aria-hidden="true" className="lucky-tier-plate__rule" />
                  <p className="lucky-tier-plate__label whitespace-nowrap">
                    {result?.tier.label}
                  </p>
                  <span aria-hidden="true" className="lucky-tier-plate__rule" />
                </motionComponent.div>
              </motionComponent.div>
            ) : (
              <div
                className="flex flex-col items-center justify-center"
                data-testid="lucky-meter-center"
              >
                <h1 className="sr-only">Daily Resonance Ritual</h1>
                {/* The closed medallion is the READY reading. Nothing is
                    printed over it until it has physically turned. */}
              </div>
            )}
          </LuckyMeterStage>

          {!result && stage === 'idle' && (
            <div
              data-testid="lucky-meter-start"
              data-ready={leavesCleared ? 'true' : 'false'}
              className={`lucky-meter-start-slot mt-2 flex w-full justify-center transition-all duration-700 ease-out ${
                leavesCleared
                  ? 'translate-y-0 opacity-100'
                  : 'pointer-events-none translate-y-2 opacity-0'
              }`}
            >
              {/* The kicker is read-only and lives beside the control it
                  introduces, so the idle state is one block, not two. */}
              <div className="sr-only">
                <p className="mb-4 text-sm tracking-widest text-slate-400 uppercase">
                  Daily Resonance Ritual
                </p>
              </div>
              {/* The button stays in the accessibility tree so it is never a
                  mystery control, but it cannot be clicked or tabbed to until
                  the breeze has cleared and the pause has passed. */}
              <ResonanceButton
                onClick={handleReveal}
                tabIndex={leavesCleared ? 0 : -1}
                label="Start My Lucky Meter"
              />
            </div>
          )}

          {hasDetails && result && isRevealed && !isCompact && (
            <p className="mt-2 text-center text-[12px] leading-relaxed text-slate-400">
              {ENTERTAINMENT_DISCLAIMER}
            </p>
          )}

          {hasDetails && result && isRevealed && isCompact && (
            <div className="mt-2.5 flex w-full flex-col items-center">
              <button
                type="button"
                onClick={handleShare}
                className="gold-3d-btn gold-sheen lucky-share-btn w-full rounded-full px-6 py-2.5 font-bold transition-all duration-300 ease-in-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:w-auto"
              >
                <span className="gold-cta-emoji" aria-hidden="true">
                  ✦
                </span>
                {shareLabel}
                <span className="gold-sheen__clip" aria-hidden="true" />
              </button>
              {sparkComplete && <div className="mt-2">{countdownBlock}</div>}
            </div>
          )}

          <div className="sr-only" role="status" aria-live="polite">
            {announcement}
          </div>
        </div>
      </div>
      <ResonanceCardShareDialog
        open={sharePreviewOpen}
        result={result}
        openerElement={shareOpener}
        onClose={handleCloseSharePreview}
        onFallback={handleTextShareFallback}
      />
    </div>
  );
}
