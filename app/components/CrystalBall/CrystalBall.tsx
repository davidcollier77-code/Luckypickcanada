'use client';
import { playButtonClick, preloadCrystalBallAudio, playCrystalBallEnergy, stopCrystalBallEnergy, playCrystalBallReveal, playCrystalBallLeaf } from '../../lib/audio';

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import IntentPrefetchLink from '../../../components/IntentPrefetchLink';
import { createMotionSequence } from '../../../app/lib/motion-sequence';
import { useReducedMotionPreference, useSequencePhase } from '../../../app/lib/motion';
import styles from './CrystalBall.module.css';
import GoldenLeaf from './GoldenLeaf';
import { useDailyResetCountdown } from '../../../components/daily-reset-countdown';
import { composeGreeting, readDailyGreeting } from '../../crystal-ball-client/greetings';
import { getLocalMoment } from '../../lib/local-time';
import { PREVIEW_STORAGE } from '../../lib/crystal-ball-preview';

type Status =
  | 'idle'
  | 'loading'
  | 'preRevealPulse'
  | 'leafFalling'
  | 'error'
  | 'revealing'
  | 'completionPulse';

type FollowUpStatus = 'idle' | 'loading' | 'error' | 'done';

type LeafFlight = { fromX: number; fromY: number; dx: number; dy: number };

const PLACEHOLDER_FORTUNES = [
  'The northern lights stir within the glass, reflecting quiet possibility. Trust your instincts today, for the currents of fortune are aligning in your favour.',
  'A path once uncertain begins to clear. What you have been waiting for is closer than the mist lets on.',
  'The mists show patience rewarded. Hold steady — the answer you seek arrives on its own schedule, not yours.',
];

const GREETING_CHAR_DELAY_MS = 32;
const FOLLOW_UP_ANSWER_CHAR_DELAY_MS = 26;
const CRYSTAL_BALL_SHARE_URL = 'https://luckypickcanada.ca/crystal-ball';

function isShareAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * The Crystal Ball's interface progression. The existing `status` state remains
 * the one authority; this list only names the milestones Motion presents.
 */
const CRYSTAL_BALL_MOTION_PHASES = [
  'idle',
  'consulting',
  'gathering',
  'guiding',
  'revealing',
  'complete',
  'error',
];

function deriveCrystalBallMotionPhase(status: Status): string {
  switch (status) {
    case 'loading':
      return 'consulting';
    case 'preRevealPulse':
      return 'gathering';
    case 'leafFalling':
      return 'guiding';
    case 'revealing':
      return 'revealing';
    case 'completionPulse':
      return 'complete';
    case 'error':
      return 'error';
    default:
      return 'idle';
  }
}

type CharacterInfo = { char: string; index: number };
type WordInfo = { chars: CharacterInfo[]; startIndex: number };

function buildReadingWords(chars: CharacterInfo[]): WordInfo[] {
  const wordsArray: WordInfo[] = [];
  let currentWord: CharacterInfo[] = [];
  let currentStart = 0;

  for (let i = 0; i < chars.length; i++) {
    const character = chars[i];

    if (character.char === '\n') {
      if (currentWord.length > 0) wordsArray.push({ chars: currentWord, startIndex: currentStart });
      currentWord = [];
      wordsArray.push({ chars: [character], startIndex: i });
      currentStart = i + 1;
      continue;
    }

    if (currentWord.length === 0) currentStart = i;
    currentWord.push(character);
    if (character.char === ' ') {
      wordsArray.push({ chars: currentWord, startIndex: currentStart });
      currentWord = [];
      currentStart = i + 1;
    }
  }

  if (currentWord.length > 0) wordsArray.push({ chars: currentWord, startIndex: currentStart });
  return wordsArray;
}

// A typing tick only changes the word that gained a character, so memoizing the
// words keeps the rest of the reading out of the render. The visible animation
// is unchanged: each character still fades and lifts into place.
const ReadingWord = memo(function ReadingWord({
  chars,
  startIndex,
  visibleChars,
  hasCursor,
}: {
  chars: CharacterInfo[];
  startIndex: number;
  visibleChars: number;
  hasCursor: boolean;
}) {
  return (
    <span className={styles.fortuneWordWrapper}>
      {chars.map(({ char, index }) => {
        const isVisible = index - startIndex < visibleChars;
        return (
          <span
            key={`char-${index}`}
            className={`${styles.fortuneChar} ${isVisible ? styles.fortuneCharVisible : ''}`}
          >
            {char === ' ' ? '\u00A0' : char}
            {hasCursor && index === startIndex + visibleChars - 1 && (
              <span className={styles.leafCursorWrapper}>
                <GoldenLeaf className={styles.goldenLeafCursor} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
});

const ReadingText = memo(function ReadingText({
  text,
  revealedCount,
  showCursor,
  className,
}: {
  text: string;
  revealedCount: number;
  showCursor: boolean;
  className: string;
}) {
  const chars = useMemo(
    () => Array.from(text, (char, index) => ({ char, index })),
    [text],
  );
  const words = useMemo(() => buildReadingWords(chars), [chars]);
  const cursorIndex = showCursor ? revealedCount - 1 : -1;

  return (
    <div className={className} aria-hidden="true">
      {words.map((word, wordIndex) =>
        word.chars.length === 1 && word.chars[0].char === '\n' ? (
          <br key={`br-${wordIndex}`} />
        ) : (
          <ReadingWord
            key={`word-${wordIndex}`}
            chars={word.chars}
            startIndex={word.startIndex}
            visibleChars={Math.min(Math.max(revealedCount - word.startIndex, 0), word.chars.length)}
            hasCursor={
              cursorIndex >= word.startIndex &&
              cursorIndex < word.startIndex + word.chars.length
            }
          />
        ),
      )}
      {revealedCount === 0 && showCursor && (
        <span className={styles.leafCursorWrapper}>
          <GoldenLeaf className={styles.goldenLeafCursor} />
        </span>
      )}
    </div>
  );
});

async function defaultFortuneGenerator(): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  const randomBuffer = new Uint32Array(1);
  crypto.getRandomValues(randomBuffer);
  return PLACEHOLDER_FORTUNES[randomBuffer[0] % PLACEHOLDER_FORTUNES.length];
}

async function defaultFollowUpGenerator(): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return 'The mists lean closer: the answer you are looking for is already forming in the small choices you make today.';
}

export interface CrystalBallProps {
  onGenerateFortune?: () => Promise<string>;
  onAskFollowUp?: (question: string) => Promise<string>;
  initialFortune?: string | null;
  initialFollowUp?: { question: string; answer: string } | null;
  fortuneUsed?: boolean;
  followUpUsed?: boolean;
  backHref?: string;
  previewActive?: boolean;
  previewDateKey?: string | null;
  previewNow?: Date | null;
}

export default function CrystalBall({
  onGenerateFortune = defaultFortuneGenerator,
  onAskFollowUp = defaultFollowUpGenerator,
  initialFortune = null,
  initialFollowUp = null,
  fortuneUsed = false,
  followUpUsed = false,
  backHref = '/',
  previewActive = false,
  previewDateKey = null,
  previewNow = null,
}: CrystalBallProps) {
  const { ready: resetReady, formatted: resetCountdown, dateKey, now } =
    useDailyResetCountdown();
  const effectiveDateKey = previewDateKey || dateKey;
  const clockMs = previewNow ? previewNow.getTime() : now;

  const [dailyGreeting, setDailyGreeting] = useState('');
  const [greetingCharCount, setGreetingCharCount] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentFortune, setCurrentFortune] = useState<string | null>(initialFortune);
  const [showResult, setShowResult] = useState(Boolean(initialFortune));
  const [followUpQuestion, setFollowUpQuestion] = useState('');
  const [followUpAnswer, setFollowUpAnswer] = useState<string | null>(
    initialFollowUp?.answer || null,
  );
  const [savedFollowUpQuestion, setSavedFollowUpQuestion] = useState(
    initialFollowUp?.question || '',
  );
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>(
    initialFollowUp?.answer ? 'done' : 'idle',
  );
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpPanelOpen, setFollowUpPanelOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [readingShareStatus, setReadingShareStatus] = useState('');
  const [answerRevealedCount, setAnswerRevealedCount] = useState<number>(
    initialFollowUp?.answer ? Array.from(initialFollowUp.answer).length : 0,
  );
  const answerShouldTypeRef = useRef(false);
  const followUpTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Progressive reveal state
  const [revealedCharCount, setRevealedCharCount] = useState<number>(
    initialFortune ? Array.from(initialFortune).length : 0,
  );
  const [isRevealPaused, setIsRevealPaused] = useState(false);
  const [leafFlight, setLeafFlight] = useState<LeafFlight | null>(null);

  // The daily personality is chosen once per local day, then combined with the
  // salutation for the current local period. The shared one-second clock lets
  // the greeting change at a period boundary without a reload.
  useEffect(() => {
    if (!effectiveDateKey) return;
    setDailyGreeting(
      readDailyGreeting(previewActive ? PREVIEW_STORAGE : undefined, effectiveDateKey).text,
    );
  }, [effectiveDateKey, previewActive]);

  const greeting = useMemo(
    () =>
      dailyGreeting
        ? composeGreeting(dailyGreeting, getLocalMoment(new Date(clockMs || Date.now())))
        : '',
    [dailyGreeting, clockMs],
  );

  const fortuneChars = useMemo(() => currentFortune ? Array.from(currentFortune) : [], [currentFortune]);
  const shareableReading = currentFortune?.trim() ?? '';
  const greetingChars = useMemo(() => (greeting ? Array.from(greeting) : []), [greeting]);
  const answerChars = useMemo(() => (followUpAnswer ? Array.from(followUpAnswer) : []), [followUpAnswer]);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ballSceneRef = useRef<HTMLDivElement>(null);
  const ballImageRef = useRef<HTMLImageElement>(null);
  const fortunePanelRef = useRef<HTMLDivElement>(null);
  const phaseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leafFallbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // One shared reduced-motion contract instead of a second matchMedia probe.
  const prefersReducedMotion = useReducedMotionPreference();

  const motionSequence = useMemo(
    () => createMotionSequence({ phases: CRYSTAL_BALL_MOTION_PHASES }),
    [],
  );
  const motionPhase = useSequencePhase(motionSequence);
  const targetMotionPhase = deriveCrystalBallMotionPhase(status);

  useEffect(() => {
    motionSequence.enter(targetMotionPhase);
  }, [motionSequence, targetMotionPhase]);

  useEffect(() => () => motionSequence.dispose(), [motionSequence]);

  const greetingComplete = greetingCharCount >= greetingChars.length;
  const answerTyping =
    Boolean(followUpAnswer) && answerRevealedCount < answerChars.length && !prefersReducedMotion;

  const isBusy = status === 'loading' || status === 'preRevealPulse' || status === 'leafFalling' || status === 'revealing' || status === 'completionPulse';

  // The shared preference hook owns the listener; this effect keeps the
  // component's timers and energy loop teardown exactly where it was.
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
      if (phaseTimeoutRef.current) clearTimeout(phaseTimeoutRef.current);
      if (leafFallbackTimeoutRef.current) clearTimeout(leafFallbackTimeoutRef.current);
      stopCrystalBallEnergy();
    };
  }, []);

  // Adopt a fortune saved by this tab or another tab once the current reveal is
  // not busy, so a storage event can never interrupt the animation.
  useEffect(() => {
    if (!initialFortune || initialFortune === currentFortune || isBusy) return;
    setCurrentFortune(initialFortune);
    setShowResult(true);
    setStatus('idle');
    setRevealedCharCount(Array.from(initialFortune).length);
  }, [initialFortune, currentFortune, isBusy]);

  // Adopt a saved follow-up without replaying the fortune sequence.
  useEffect(() => {
    if (!initialFollowUp || followUpAnswer === initialFollowUp.answer) return;
    setSavedFollowUpQuestion(initialFollowUp.question);
    setFollowUpAnswer(initialFollowUp.answer);
    setFollowUpStatus('done');
    answerShouldTypeRef.current = false;
    setAnswerRevealedCount(Array.from(initialFollowUp.answer).length);
  }, [initialFollowUp, followUpAnswer]);

  // Type the daily greeting with the same decorative leaf cursor as a reading.
  useEffect(() => {
    if (!greeting) return;
    if (prefersReducedMotion) {
      setGreetingCharCount(greetingChars.length);
      return;
    }

    let index = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    setGreetingCharCount(0);

    const tick = () => {
      index += 1;
      setGreetingCharCount(index);
      if (index < greetingChars.length) {
        timer = setTimeout(tick, GREETING_CHAR_DELAY_MS);
      }
    };

    timer = setTimeout(tick, 180);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [greeting, greetingChars, prefersReducedMotion]);

  // Type a newly received answer; a restored answer is shown in full.
  useEffect(() => {
    if (!followUpAnswer) return;
    if (!answerShouldTypeRef.current || prefersReducedMotion) {
      answerShouldTypeRef.current = false;
      setAnswerRevealedCount(answerChars.length);
      return;
    }

    let index = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    setAnswerRevealedCount(0);

    const tick = () => {
      index += 1;
      setAnswerRevealedCount(index);
      if (index < answerChars.length) {
        timer = setTimeout(tick, FOLLOW_UP_ANSWER_CHAR_DELAY_MS);
      } else {
        answerShouldTypeRef.current = false;
      }
    };

    timer = setTimeout(tick, 140);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [followUpAnswer, answerChars, prefersReducedMotion]);

  // Focus the native keyboard on open and keep the panel in view on mobile.
  useEffect(() => {
    if (!followUpPanelOpen) return;
    let cancelled = false;
    let raf1: ReturnType<typeof requestAnimationFrame>;
    let raf2: ReturnType<typeof requestAnimationFrame>;
    // Double-rAF ensures the panel is committed to the DOM and any CSS transition
    // has started before we focus the textarea. A fixed 80 ms was too short on slow devices.
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        const field = followUpTextareaRef.current;
        if (!field) return;
        field.focus({ preventScroll: true });
        field.scrollIntoView({
          block: 'center',
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      });
    });
    return () => { cancelled = true; cancelAnimationFrame(raf1); cancelAnimationFrame(raf2); };
  }, [followUpPanelOpen, prefersReducedMotion]);

  // Handle progressive text reveal
  useEffect(() => {
    if (status === 'revealing' && currentFortune && !isRevealPaused) {
      if (revealedCharCount < fortuneChars.length) {
        let delay = prefersReducedMotion ? 0 : 20; // Base 20ms per char

        if (!prefersReducedMotion) {
            const nextChar = fortuneChars[revealedCharCount];
            // Add natural pauses for punctuation
            if (/[.,!?:;]/.test(nextChar)) {
                delay = 125;
            } else if (nextChar === ' ') {
                delay = 30;
            }
        }

        revealTimeoutRef.current = setTimeout(() => {
          setRevealedCharCount(prev => prev + 1);
        }, delay);
      } else {
        // Finished revealing chars, trigger completion pulse
        setStatus('completionPulse');
        timeoutRef.current = setTimeout(() => {
          setStatus('idle');
        }, 1500); // 1.5s warm pulse duration
      }
    }
  }, [status, revealedCharCount, currentFortune, fortuneChars, isRevealPaused, prefersReducedMotion]);

  useEffect(() => {
    if (status !== 'preRevealPulse' || !showResult || !currentFortune || prefersReducedMotion) return;

    const phaseTimeout = setTimeout(() => {
      const image = ballImageRef.current;
      const panel = fortunePanelRef.current;
      if (!image || !panel) {
        setLeafFlight(null);
        setStatus('revealing');
        setIsRevealPaused(false);
        return;
      }

      const imageRect = image.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      // Position a separate leaf over a decorative leaf detail; the source artwork stays untouched.
      const fromX = imageRect.left + imageRect.width * 0.46;
      const fromY = imageRect.top + imageRect.height * 0.39;
      const toX = panelRect.left + panelRect.width * 0.5;
      const toY = panelRect.top + Math.min(34, panelRect.height * 0.3);

      setLeafFlight({ fromX, fromY, dx: toX - fromX, dy: toY - fromY });
      playCrystalBallLeaf();
      setStatus('leafFalling');
    }, 700);

    phaseTimeoutRef.current = phaseTimeout;
    return () => {
      clearTimeout(phaseTimeout);
      if (phaseTimeoutRef.current === phaseTimeout) phaseTimeoutRef.current = null;
    };
  }, [status, showResult, currentFortune]);

  // Recover if an interrupted/throttled CSS animation never emits animationend.
  useEffect(() => {
    if (status !== 'leafFalling' || !leafFlight) return;

    const fallbackTimeout = setTimeout(() => {
      leafFallbackTimeoutRef.current = null;
      setLeafFlight(null);
      setStatus('revealing');
      setIsRevealPaused(false);
    }, 1200);

    leafFallbackTimeoutRef.current = fallbackTimeout;
    return () => {
      clearTimeout(fallbackTimeout);
      if (leafFallbackTimeoutRef.current === fallbackTimeout) leafFallbackTimeoutRef.current = null;
    };
  }, [status, leafFlight]);

  // If reduced motion is enabled or changed mid-session, finish the visible reveal immediately.
  useEffect(() => {
    if (!prefersReducedMotion || !currentFortune) return;
    if (status !== 'preRevealPulse' && status !== 'leafFalling' && status !== 'revealing') return;

    if (phaseTimeoutRef.current) clearTimeout(phaseTimeoutRef.current);
    if (leafFallbackTimeoutRef.current) clearTimeout(leafFallbackTimeoutRef.current);
    if (revealTimeoutRef.current) { clearTimeout(revealTimeoutRef.current); revealTimeoutRef.current = null; }
    setLeafFlight(null);
    setIsRevealPaused(false);
    setRevealedCharCount(fortuneChars.length);
    if (status !== 'revealing') setStatus('revealing');
  }, [prefersReducedMotion, status, currentFortune]);

  const primeCrystalBallAudio = useCallback(() => {
    void preloadCrystalBallAudio();
  }, []);

  const handleGenerateFortune = useCallback(async () => {
    if (isBusy || fortuneUsed) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    // Scroll scene into view immediately so it starts while loading
    if (ballSceneRef.current && !prefersReducedMotion) {
        ballSceneRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    setStatus('loading');
    setErrorMessage(null);
    setCurrentFortune(null);
    setRevealedCharCount(0);
    setIsRevealPaused(true);
    setShowResult(false);
    setLeafFlight(null);
    setFollowUpQuestion('');
    setFollowUpAnswer(null);
    setSavedFollowUpQuestion('');
    setFollowUpStatus('idle');
    setFollowUpError(null);
    setFollowUpPanelOpen(false);
    setAnswerRevealedCount(0);
    setReadingShareStatus('');
    answerShouldTypeRef.current = false;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);

    try {
      const answer = await onGenerateFortune();
      stopCrystalBallEnergy();
      if (!answer || answer.trim() === '') {
        throw new Error('Received an empty fortune.');
      }
      playCrystalBallReveal();

      // Strip basic Markdown emphasis markers from the fortune output
      const normalizedAnswer = answer.replace(/[*_]{1,2}/g, '');

      setCurrentFortune(normalizedAnswer);
      setShowResult(true);
      setRevealedCharCount(0);
      setLeafFlight(null);

      if (prefersReducedMotion) {
        setStatus('revealing');
        setIsRevealPaused(false);
        setRevealedCharCount(Array.from(normalizedAnswer).length);
      } else {
        // Flash first, then let a separate leaf clone fall before typing begins.
        setIsRevealPaused(true);
        setStatus('preRevealPulse');
      }

    } catch (error: unknown) {
      stopCrystalBallEnergy();
      console.error('Failed to fetch fortune:', error);
      setCurrentFortune(null);
      setShowResult(false);
      setLeafFlight(null);
      if (phaseTimeoutRef.current) clearTimeout(phaseTimeoutRef.current);
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : null);
    }
  }, [isBusy, fortuneUsed, onGenerateFortune, prefersReducedMotion]);

  const handleAskFollowUp = useCallback(async () => {
    const trimmed = followUpQuestion.trim();
    if (!trimmed || followUpStatus === 'loading' || followUpUsed || !currentFortune) return;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    setFollowUpStatus('loading');
    setFollowUpError(null);

    try {
      const answer = await onAskFollowUp(trimmed);
      stopCrystalBallEnergy();
      if (!answer || answer.trim() === '') {
        throw new Error('Received an empty follow-up answer.');
      }
      playCrystalBallReveal();
      setSavedFollowUpQuestion(trimmed);
      setFollowUpAnswer(answer.replace(/[*_]{1,2}/g, ''));
      setAnswerRevealedCount(0);
      // NOTE: ordering matters. The typing effect (which depends on `followUpAnswer`)
      // reads `answerShouldTypeRef` when it runs after this handler's batched state
      // updates are committed. The ref must be set synchronously here, in the same
      // handler, so it is already true when the effect fires.
      answerShouldTypeRef.current = true;
      setFollowUpQuestion('');
      setFollowUpPanelOpen(false);
      setFollowUpStatus('done');
    } catch (error: unknown) {
      stopCrystalBallEnergy();
      setFollowUpStatus('error');
      setFollowUpError(error instanceof Error ? error.message : null);
    }
  }, [followUpQuestion, followUpStatus, followUpUsed, currentFortune, onAskFollowUp]);

  const statusHeadline =
    status === 'loading' || status === 'preRevealPulse' || status === 'leafFalling'
      ? 'The mists are stirring…'
      : status === 'error'
        ? errorMessage || 'The connection to the ethereal realm was lost. Please try again.'
        : currentFortune
          ? 'Your daily fortune'
          : fortuneUsed
            ? 'Today’s fortune has already been revealed.'
            : 'The mists are waiting…';

  const busyLabel =
    status === 'loading'
      ? 'Consulting the Mists…'
      : status === 'preRevealPulse'
        ? 'Gathering Energy…'
        : status === 'leafFalling'
          ? 'Guiding the Leaf…'
          : 'Revealing Fortune…';

  /**
   * Shares the Crystal Ball page with the browser's native panel, then falls
   * back to the clipboard and a visible prompt. This is the same Web Share
   * approach the Community Map story share already uses; no second sharing
   * system or dependency is introduced.
   */
  async function handleCrystalBallShare() {
    playButtonClick();
    setShareStatus('');

    const url = typeof window === 'undefined' ? '' : window.location.href;
    const shareData = {
      title: 'The Crystal Ball — Lucky Pick Canada',
      text: 'Ask the Crystal Ball for a playful Canadian fortune.',
      url,
    };

    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(shareData);
        setShareStatus('Share panel opened.');
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareStatus('Crystal Ball link copied.');
        return;
      }

      window.prompt('Copy the Crystal Ball link:', url);
      setShareStatus('Copy the link to share it.');
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setShareStatus('Unable to open sharing. Copy the page link from your browser.');
      }
    }
  }

  /**
   * Shares the completed reading itself. Only `currentFortune` enters the
   * message; follow-up questions and answers are never included. The native
   * share call happens synchronously in the click handler so mobile browsers
   * keep the visitor's tap activation.
   */
  function handleShareReading() {
    if (!shareableReading || status !== 'idle') return;

    playButtonClick();
    setReadingShareStatus('');

    const title = 'My Crystal Ball Reading — Lucky Pick Canada';
    const text = `I asked the Crystal Ball on Lucky Pick Canada and received this fortune:\n\n“${shareableReading}”\n\nAsk the Crystal Ball for your own fortune:`;
    const url = CRYSTAL_BALL_SHARE_URL;
    const message = `${text}\n${url}`;

    const showCopyFallback = () => {
      window.prompt('Copy your Crystal Ball reading:', message);
      setReadingShareStatus('Copy your reading to share it.');
    };

    if (typeof navigator.share === 'function') {
      let shareResult: Promise<void>;
      try {
        shareResult = navigator.share({ title, text, url });
      } catch (error) {
        if (isShareAbortError(error)) return;
        setReadingShareStatus(
          'Unable to open sharing. Copy your reading from the page.',
        );
        return;
      }

      Promise.resolve(shareResult)
        .then(() => setReadingShareStatus('Crystal Ball reading shared.'))
        .catch((error: unknown) => {
          if (isShareAbortError(error)) return;
          setReadingShareStatus(
            'Unable to open sharing. Copy your reading from the page.',
          );
        });
      return;
    }

    if (typeof navigator.clipboard?.writeText === 'function') {
      let copyResult: Promise<void>;
      try {
        copyResult = navigator.clipboard.writeText(message);
      } catch {
        showCopyFallback();
        return;
      }

      Promise.resolve(copyResult)
        .then(() => setReadingShareStatus('Crystal Ball reading copied.'))
        .catch(showCopyFallback);
      return;
    }

    showCopyFallback();
  }

  return (
    <div className={styles.page} data-motion-phase={motionPhase ?? 'idle'}>
      {leafFlight && (
        <div
          aria-hidden="true"
          className={styles.fallingLeafFlight}
          style={{
            left: leafFlight.fromX,
            top: leafFlight.fromY,
            '--leaf-dx': `${leafFlight.dx}px`,
            '--leaf-dy': `${leafFlight.dy}px`,
            '--leaf-mid-x': `${leafFlight.dx * 0.55}px`,
            '--leaf-mid-y': `${leafFlight.dy * 0.55}px`,
          } as CSSProperties}
          onAnimationEnd={() => {
            if (status !== 'leafFalling') return;
            if (leafFallbackTimeoutRef.current) clearTimeout(leafFallbackTimeoutRef.current);
            leafFallbackTimeoutRef.current = null;
            setLeafFlight(null);
            setStatus('revealing');
            setIsRevealPaused(false);
          }}
        >
          <GoldenLeaf className={styles.fallingLeafArtwork} />
        </div>
      )}
      <div className={styles.container}>
        {/* Share and Home are one compact pair. Both use the shared gold CTA and
            the Lucky Meter Home scale, so they stay small at every width. */}
        <div className={styles.topActions}>
          <button
            type="button"
            onClick={handleCrystalBallShare}
            className="gold-3d-btn lucky-home-btn rounded-full font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            aria-label="Share the Crystal Ball"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="M8.6 10.7 15.4 6.3M8.6 13.3l6.8 4.4" />
            </svg>
            <span>Share</span>
          </button>
          <IntentPrefetchLink
            href={backHref}
            className="gold-3d-btn lucky-home-btn rounded-full font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            aria-label="Return to Home"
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
          </IntentPrefetchLink>
        </div>
        {shareStatus ? (
          <p className={styles.shareStatus} role="status">
            {shareStatus}
          </p>
        ) : null}
        <header className={styles.header}>
          <div className={styles.greeting} data-testid="crystal-ball-greeting">
            <span className="sr-only">{greeting || '\u00A0'}</span>
            <span className={styles.greetingTyped} aria-hidden="true">
              {greetingChars.slice(0, greetingCharCount).join('')}
              {greeting && !greetingComplete && !prefersReducedMotion && (
                <span className={styles.leafCursorWrapper}>
                  <GoldenLeaf className={styles.goldenLeafCursor} />
                </span>
              )}
            </span>
          </div>
          <h1 className={styles.title}>Crystal Ball</h1>
          <p className={styles.subtitle}>
            A fresh Canadian fortune is waiting in the glass. Press the button and let the mists do the rest.
          </p>
        </header>

        <div className={styles.ballScene} ref={ballSceneRef}>
          <div className={styles.ballWrapper}>
            <div
              className={`${styles.ballInnerGlow} ${
                (status === 'loading' || status === 'revealing')
                  ? styles.ballInnerGlowLoading
                  : status === 'preRevealPulse'
                    ? styles.ballInnerGlowPreRevealPulse
                    : status === 'completionPulse'
                      ? styles.ballInnerGlowPulse
                      : ''
              }`}
              aria-hidden="true"
            />
            <picture className={styles.ballArtwork}>
              {/* The artwork box is clamp(280px, 75vw, 420px). 420w covers 1x desktop,
                  576w covers DPR 1.75 portrait phones (541-564 physical px), and the
                  716w master covers high-density displays. */}
              <source
                srcSet="/assets/crystal-ball-pedestal-420w.avif 420w, /assets/crystal-ball-pedestal-576w.avif 576w, /assets/crystal-ball-pedestal.avif 716w"
                sizes="(max-width: 560px) 75vw, 420px"
                type="image/avif"
              />
              <source
                srcSet="/assets/crystal-ball-pedestal-420w.webp 420w, /assets/crystal-ball-pedestal-576w.webp 576w, /assets/crystal-ball-pedestal.webp 716w"
                sizes="(max-width: 560px) 75vw, 420px"
                type="image/webp"
              />
              <img
                ref={ballImageRef}
                src="/assets/crystal-ball-pedestal.png"
                alt="Canadian crystal ball with a jeweled maple leaf, emerald clover, sapphire pendant, and ornate gold pedestal"
                className={styles.ballImage}
                width={716}
                height={875}
                loading="eager"
                fetchPriority="high"
                decoding="async"
              />
            </picture>
            <div className={styles.plaqueOverlay} aria-hidden="true">
              <span className={styles.plaque}>LUCKYPICKCANADA.CA</span>
            </div>
          </div>

          {showResult && currentFortune && (
            <div ref={fortunePanelRef} className={styles.fortunePanel} aria-live="polite">
              {/* Screen reader only full text */}
              <p className="sr-only">{currentFortune}</p>

              {/* Visible animated text. The panel's authored CSS entrance stays;
                  Motion only settles the reading block itself, so no property
                  has two animators. */}
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: 'easeOut' }}
              >
                <ReadingText
                  text={currentFortune}
                  revealedCount={revealedCharCount}
                  showCursor={
                    status === 'revealing' && !prefersReducedMotion && !isRevealPaused
                  }
                  className={styles.fortuneTextResult}
                />
              </motion.div>
              {shareableReading && status === 'idle' && (
                <div className={styles.fortuneShare}>
                  <button
                    type="button"
                    className={styles.fortuneShareButton}
                    onClick={handleShareReading}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className={styles.fortuneShareIcon}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="18" cy="5" r="3" />
                      <circle cx="6" cy="12" r="3" />
                      <circle cx="18" cy="19" r="3" />
                      <path d="M8.6 10.7 15.4 6.3M8.6 13.3l6.8 4.4" />
                    </svg>
                    <span>Share This Reading</span>
                  </button>
                  {readingShareStatus ? (
                    <p className={styles.shareStatus} role="status">
                      {readingShareStatus}
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          )}

        </div>

        <section className={styles.card}>
          <p
            className={styles.cardStatus}
            role={status === 'error' ? 'alert' : undefined}
          >
            {statusHeadline}
          </p>

          <p
            className={styles.dailyQuotaCountdown}
            aria-label={previewActive ? 'Preview mode' : 'Time until daily reset'}
          >
            {previewActive
              ? 'Preview mode — daily allowance bypassed'
              : `Daily reset in ${resetReady ? resetCountdown : '--:--:--'}`}
          </p>

          {!currentFortune && !fortuneUsed && (
            <button
              type="button"
              className={`${styles.seekButton} gold-3d-btn inline-flex items-center justify-center`}
              onPointerEnter={primeCrystalBallAudio}
              onPointerDown={primeCrystalBallAudio}
              onFocus={primeCrystalBallAudio}
              onTouchStart={primeCrystalBallAudio}
              onClick={() => {
                primeCrystalBallAudio();
                playButtonClick();
                playCrystalBallEnergy();
                void handleGenerateFortune();
              }}
              disabled={isBusy}
            >
              {isBusy ? (
                <>
                  <svg
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none -ml-1 mr-2 h-4 w-4 text-current"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {busyLabel}
                </>
              ) : (
                <>
                  <span className="gold-cta-emoji" aria-hidden="true">🔮</span>
                  Generate My Fortune
                </>
              )}
            </button>
          )}

          {!currentFortune && fortuneUsed && (
            <p className={styles.dailyQuota} role="status">
              Today’s fortune has already been delivered. Come back after your next local midnight for a fresh one.
            </p>
          )}

          {currentFortune && status === 'idle' && (
            <section className={styles.followUp} aria-label="Ask a follow-up question">
              <AnimatePresence initial={false} mode="wait">
              {followUpAnswer ? (
                <motion.div
                  key="crystal-ball-answer"
                  className={styles.answerBlock}
                  aria-live="polite"
                  data-testid="crystal-ball-followup-answer"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
                >
                  {savedFollowUpQuestion && (
                    <p className={styles.answerQuestion}>
                      <span className={styles.answerQuestionLabel}>You asked:</span>
                      “{savedFollowUpQuestion}”
                    </p>
                  )}
                  <div className={styles.answerDivider} aria-hidden="true" />
                  <p className="sr-only">{followUpAnswer}</p>
                  <ReadingText
                    text={followUpAnswer}
                    revealedCount={answerRevealedCount}
                    showCursor={answerTyping}
                    className={styles.followUpAnswer}
                  />
                  <p className={styles.followUpNote}>
                    That’s your follow-up for today. The Crystal Ball is quiet until the next local midnight.
                  </p>
                </motion.div>
              ) : followUpPanelOpen ? (
                <motion.div
                  key="crystal-ball-followup-panel"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: 'easeOut' }}
                  className={styles.followUpPanel}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && followUpStatus !== 'loading') {
                      followUpTextareaRef.current?.blur();
                      setFollowUpPanelOpen(false);
                    }
                  }}
                >
                  <p className={styles.panelEyebrow}>One question, whispered into the glass</p>
                  <label htmlFor="crystal-ball-followup" className={styles.panelLabel}>
                    Your follow-up question
                  </label>
                  <textarea
                    id="crystal-ball-followup"
                    ref={followUpTextareaRef}
                    className={styles.followUpTextarea}
                    placeholder="Ask about your fortune…"
                    rows={5}
                    maxLength={120}
                    value={followUpQuestion}
                    onChange={(event) => setFollowUpQuestion(event.target.value)}
                    disabled={followUpStatus === 'loading' || followUpUsed}
                    enterKeyHint="send"
                  />
                  <div className={styles.panelMeta} aria-hidden="true">
                    <span>One question per day</span>
                    <span>{followUpQuestion.length}/120</span>
                  </div>

                  <div className={styles.panelActions}>
                    <button
                      type="button"
                      className={`${styles.seekButton} gold-3d-btn inline-flex items-center justify-center`}
                      onClick={() => {
                        // Blurring closes the phone's native keyboard before the request.
                        followUpTextareaRef.current?.blur();
                        playButtonClick();
                        playCrystalBallEnergy();
                        void handleAskFollowUp();
                      }}
                      disabled={
                        followUpStatus === 'loading' ||
                        followUpQuestion.trim() === '' ||
                        followUpUsed
                      }
                    >
                      {followUpStatus === 'loading' ? (
                        <>
                          <svg
                            aria-hidden="true"
                            className="animate-spin motion-reduce:animate-none -ml-1 mr-2 h-4 w-4 text-current"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Consulting the Mists…
                        </>
                      ) : (
                        <>
                          <span className="gold-cta-emoji" aria-hidden="true">🔮</span>
                          Ask the Crystal Ball
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className={styles.panelDismiss}
                      onClick={() => {
                        followUpTextareaRef.current?.blur();
                        setFollowUpPanelOpen(false);
                      }}
                      disabled={followUpStatus === 'loading'}
                    >
                      Never mind
                    </button>
                  </div>

                  {followUpStatus === 'error' && (
                    <p className={styles.followUpError} role="alert">
                      {followUpError || 'The Crystal Ball could not answer that follow-up. Please try again.'}
                    </p>
                  )}
                </motion.div>
              ) : followUpUsed ? (
                <motion.p
                  key="crystal-ball-followup-used"
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
                  className={styles.followUpNote}
                >
                  You’ve used today’s follow-up question. Come back after your next local midnight for another one.
                </motion.p>
              ) : (
                <motion.div
                  key="crystal-ball-followup-prompt"
                  initial={prefersReducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.25 }}
                >
                  <p className={styles.followUpPrompt}>
                    Curious about your fortune? Ask the Crystal Ball one follow-up question.
                  </p>
                  <button
                    type="button"
                    className={`${styles.seekButton} gold-3d-btn inline-flex items-center justify-center`}
                    onPointerEnter={primeCrystalBallAudio}
                    onFocus={primeCrystalBallAudio}
                    onClick={() => {
                      primeCrystalBallAudio();
                      playButtonClick();
                      setFollowUpPanelOpen(true);
                    }}
                  >
                    <span className="gold-cta-emoji" aria-hidden="true">🔮</span>
                    Ask a Follow-up Question
                  </button>
                </motion.div>
              )}
              </AnimatePresence>
            </section>
          )}
        </section>

      </div>
    </div>
  );
}
