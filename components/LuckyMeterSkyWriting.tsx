'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  getSparkCharacterScheduleMs,
  getSparkRevealedCountAt,
} from '../app/lib/lucky-meter/storyboard';
import { createSkyAudioScene } from '../app/lib/lucky-meter/sky-audio-scene';
import styles from './LuckyMeterSkyWriting.module.css';

export type SkyWritingState = 'waiting' | 'writing' | 'written';

/**
 * The same maple-leaf silhouette the meter's pointer uses, so the writing tip
 * is unmistakably a Canadian maple leaf rather than a dot or a generic spark.
 */
const MAPLE_LEAF_PATH =
  'M50 3 C52.5 10 55 14 59 16.5 C57.3 19.2 57.8 22.1 60.6 24.6 ' +
  'C62.6 20.8 66.1 18.4 70.6 18.2 C69.3 22.8 70.4 27.2 73.4 30.7 ' +
  'C69.4 32.5 66.6 35.6 64.7 39.5 C69.9 41.2 73.9 44.7 76.6 49.3 ' +
  'C71.4 51.8 67.4 55.9 64.9 60.9 C62.5 57.1 58.9 54.5 54.9 53.8 ' +
  'C54.6 61.3 56.6 68.6 60.6 75 L52.4 73.5 L50 88 L47.6 73.5 L39.4 75 ' +
  'C43.4 68.6 45.4 61.3 45.1 53.8 C41.1 54.5 37.5 57.1 35.1 60.9 ' +
  'C32.6 55.9 28.6 51.8 23.4 49.3 C26.1 44.7 30.1 41.2 35.3 39.5 ' +
  'C33.4 35.6 30.6 32.5 26.6 30.7 C29.6 27.2 30.7 22.8 29.4 18.2 ' +
  'C33.9 18.4 37.4 20.8 39.4 24.6 C42.2 22.1 42.7 19.2 41 16.5 ' +
  'C45 14 47.5 10 50 3 Z';

interface LuckyMeterSkyWritingProps {
  message: string;
  state: SkyWritingState;
  reducedMotion?: boolean;
  isCompact?: boolean;
  /** Milliseconds since the saved first glyph, for a refresh mid-writing. */
  resumedElapsedMs?: number;
  /** Live multipliers for the four sky properties, used by the dev sandbox. */
  audioTuning?: Partial<Record<'level' | 'bass' | 'highs' | 'transient', number>>;
  /** The live writing pen, read by the meter's dust once per frame. */
  writingProbe?: { current: { active: boolean; penX: number; progress: number } };
  onComplete: () => void;
}

/**
 * The Little Spark, written in the sky.
 *
 * The centrepiece of the finale: the message is one sentence being written
 * across a still night sky in warm illuminated italic gold, revealed one
 * character at a time by a small glowing golden maple leaf at the writing edge.
 * It owns its own character clock, so the rest of the page does not re-render
 * per character. The schedule comes from the storyboard, so every Spark takes
 * the approved 3,800–5,200 ms however long the saved line is.
 *
 * Every started word reserves its final width, so a completed glyph can never
 * move and the line can never wrap mid-word: the sky is still while the
 * sentence is written into it. Once the sentence is written, a single gold
 * flourish is drawn beneath it as the closing stroke, and only then do Home and
 * the countdown return. The completed message stays exactly where it was
 * written, and the whole line is exposed to assistive technology only once the
 * writing has finished.
 *
 * Reduced motion presents the complete message and the complete flourish
 * immediately and reports completion once, with no cursor and no glyph animation.
 */
export default function LuckyMeterSkyWriting({
  message,
  state,
  reducedMotion = false,
  isCompact = false,
  resumedElapsedMs = 0,
  audioTuning,
  writingProbe,
  onComplete,
}: LuckyMeterSkyWritingProps) {
  const chars = useMemo(() => (message ? Array.from(message) : []), [message]);
  const schedule = useMemo(() => getSparkCharacterScheduleMs(message), [message]);
  const resumedCount = useMemo(
    () => getSparkRevealedCountAt(schedule, resumedElapsedMs),
    [schedule, resumedElapsedMs],
  );
  const [visibleCount, setVisibleCount] = useState(
    state === 'written' ? chars.length : resumedCount,
  );
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finaleRef = useRef<HTMLElement | null>(null);
  // The live multipliers are read when the scene is created and pushed on every
  // change through a separate effect, so tuning never restarts the one loop.
  const sceneRef = useRef<{ setTuning: (patch?: object) => object } | null>(null);
  const tuningRef = useRef(audioTuning);
  tuningRef.current = audioTuning;

  /**
   * The words and the spaces between them, each with the index of its first
   * character, so a revealed count can be mapped onto the exact glyphs the line
   * has reached.
   */
  const tokens = useMemo(() => {
    const parts = message ? message.split(/(\s+)/) : [];
    let offset = 0;
    return parts.map((text) => {
      const start = offset;
      offset += text.length;
      return { text, start, isSpace: /^\s+$/.test(text) };
    });
  }, [message]);

  useEffect(() => {
    if (state === 'written') {
      setVisibleCount(chars.length);
      return undefined;
    }
    if (state !== 'writing') {
      setVisibleCount(0);
      return undefined;
    }
    if (reducedMotion || chars.length === 0) {
      setVisibleCount(chars.length);
      onCompleteRef.current();
      return undefined;
    }

    // A refresh resumes from the exact glyph the saved start has reached.
    // Every already-written glyph is presented immediately with no entrance
    // animation, so the line never rewrites itself from the beginning.
    const initial = getSparkRevealedCountAt(schedule, resumedElapsedMs);
    if (initial >= chars.length) {
      setVisibleCount(chars.length);
      onCompleteRef.current();
      return undefined;
    }

    let index = initial;
    let cancelled = false;
    let timer = 0;
    setVisibleCount(initial);

    // Every character is scheduled against one absolute start time instead of
    // the previous timer's completion. A frame that arrives late can therefore
    // only delay its own glyph: the remaining glyphs use their original
    // deadlines and catch up immediately, so a busy main thread cannot push the
    // line past the storyboard's 3,800–5,200 ms window. The final deadline is
    // exactly getSparkWritingMs(message), so parent and writer never drift.
    // A resumed writer subtracts the saved elapsed time and anchors the same
    // absolute schedule at the original, pre-refresh start.
    const startedAt =
      performance.now() -
      Math.max(0, Number.isFinite(resumedElapsedMs) ? resumedElapsedMs : 0);
    const delayUntil = (at: number) => Math.max(0, startedAt + at - performance.now());

    // Reveals every glyph whose deadline has already passed. While the page is
    // producing frames that is exactly one glyph per tick, because the timer is
    // scheduled for the next deadline. When the main thread is blocked - by a
    // software rasterizer drawing the meter, a background tab or any long task -
    // the due glyphs are applied together at the next opportunity instead of one
    // per macrotask, so the line keeps the storyboard's window instead of
    // stretching to the length of the block.
    const tick = () => {
      if (cancelled) return;
      const now = performance.now();
      let next = index;
      while (next < chars.length && startedAt + (schedule[next] ?? 0) <= now) {
        next += 1;
      }
      if (next === index) {
        // The timer fired before the next deadline: wait for it instead of
        // revealing a glyph early.
        timer = window.setTimeout(tick, delayUntil(schedule[index] ?? 0));
        return;
      }
      // The last glyph keeps its own beat: one catch-up tick never completes the
      // line by itself, so even after a very long block the final letter still
      // lands on its own with the writing cursor and its entrance, instead of
      // the whole line appearing in a single frame.
      if (next >= chars.length && index < chars.length - 1) next = chars.length - 1;
      index = next;
      setVisibleCount(index);
      if (index >= chars.length) {
        onCompleteRef.current();
        return;
      }
      const at = schedule[index] ?? schedule[schedule.length - 1] ?? 0;
      timer = window.setTimeout(tick, delayUntil(at));
    };

    // A refresh resumes at the next unseen glyph, not the first glyph. For a
    // fresh start `index` is 0, so this is still schedule[0].
    const firstAt = schedule[index] ?? schedule[schedule.length - 1] ?? 0;
    timer = window.setTimeout(tick, delayUntil(firstAt));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state, reducedMotion, chars, schedule, resumedElapsedMs]);

  useEffect(() => {
    const element = finaleRef.current;
    if (!element || state !== 'writing') return undefined;
    const scene = createSkyAudioScene({
      element,
      reducedMotion,
      tuning: tuningRef.current,
    });
    sceneRef.current = scene;
    scene.start();
    return () => {
      sceneRef.current = null;
      scene.stop();
    };
  }, [state, reducedMotion]);

  useEffect(() => {
    if (state !== 'writing') return;
    sceneRef.current?.setTuning?.(audioTuning);
  }, [audioTuning, state]);

  // Reduced motion shows the finished line at once, so it never shows a
  // writing cursor even while the state is being promoted.
  const isWriting = state === 'writing' && !reducedMotion;
  const isWritten = state === 'written';

  /**
   * The text line's box, measured once per writing pass. Every glyph is already
   * laid out while the Spark writes and only its entrance changes, so the line
   * cannot move; caching the box keeps the per-glyph probe to the one rect that
   * really changes (the travelling tip) instead of forcing the whole line to
   * lay out again for every character.
   */
  const textRectRef = useRef<{ left: number; width: number } | null>(null);
  useEffect(() => {
    textRectRef.current = null;
    if (!isWriting || !finaleRef.current) return;
    const text = finaleRef.current.querySelector('.lucky-sky-writing__text');
    const rect = text?.getBoundingClientRect();
    if (rect && rect.width > 0) textRectRef.current = { left: rect.left, width: rect.width };
  }, [isWriting]);

  /**
   * Publishes the live writing pen for the meter's dust. The scene reads this
   * ref once per frame, so the pen follows every glyph without re-rendering the
   * page. `penX` is measured inside the text line: the dust leans toward the
   * writing edge as an accompaniment, while the glyph wipe and the cursor are
   * what actually write the letters.
   */
  useEffect(() => {
    if (!writingProbe) return;
    const current = writingProbe.current;
    let penX = current.penX;
    if (isWriting && finaleRef.current) {
      const textRect = textRectRef.current;
      const tip = finaleRef.current.querySelector('[data-testid="lucky-spark-cursor"]');
      const tipRect = tip?.getBoundingClientRect();
      if (textRect && tipRect) {
        penX = Math.max(
          0,
          Math.min(1, (tipRect.left + tipRect.width * 0.3 - textRect.left) / textRect.width),
        );
      }
    }
    current.active = isWriting;
    current.penX = penX;
    current.progress = chars.length > 0 ? Math.min(1, visibleCount / chars.length) : 0;
  }, [chars.length, isWriting, visibleCount, writingProbe]);

  useEffect(
    () => () => {
      if (writingProbe) writingProbe.current.active = false;
    },
    [writingProbe],
  );

  /**
   * The one writing tip, on the last word or space the line has reached.
   * Exactly one tip is rendered for the whole writing pass: it waits at the
   * start before the first glyph, sits inside a word that is still being
   * written, and moves after a finished word or a revealed space. Rendering it
   * per glyph left one tip on the last glyph of every finished word, so several
   * maple leaves glowed at once and a strict locator found more than one.
   */
  const tipTokenIndex = useMemo(() => {
    if (!isWriting || visibleCount >= chars.length) return -1;
    let index = -1;
    tokens.forEach((token, tokenIndex) => {
      if (visibleCount > token.start) index = tokenIndex;
    });
    return index;
  }, [isWriting, tokens, visibleCount]);

  const tip = (
    <span
      aria-hidden="true"
      data-testid="lucky-spark-cursor"
      className="lucky-sky-writing__cursor"
    >
      <svg viewBox="0 0 100 100" className="lucky-sky-writing__cursor-leaf">
        <path d={MAPLE_LEAF_PATH} />
      </svg>
    </span>
  );

  return (
    <section
      ref={finaleRef}
      data-testid="lucky-spark-finale"
      data-state={state}
      data-revealed={visibleCount}
      className={`lucky-sky-writing relative w-full ${
        isCompact ? 'mb-2 mt-1' : 'mb-3 mt-1 max-w-2xl sm:mb-4'
      }`}
      aria-live="polite"
    >
      {/* Presentation layers only. The Spark itself, its saved artwork, its
          character clock and its choreography are untouched: these give the
          finale a lit pocket of sky to arrive in. */}
      <span aria-hidden="true" className="lucky-sky-writing__shaft" />
      <span aria-hidden="true" className="lucky-sky-writing__aurora" />
      <span aria-hidden="true" className="lucky-sky-writing__horizon" />
      <span aria-hidden="true" className="lucky-sky-writing__stars" />

      {isWritten && <span className="sr-only">{message}</span>}

      {state === 'waiting' ? (
        <p className="lucky-sky-writing__waiting" data-testid="lucky-spark-waiting" aria-hidden="true">
          <span className="lucky-sky-writing__ember" />
          The Spark is gathering
        </p>
      ) : (
        <p
          aria-hidden="true"
          data-testid="lucky-spark-message"
          className="lucky-sky-writing__text"
          style={isCompact ? { fontSize: '1.02rem' } : undefined}
        >
          {/* Before the first glyph is drawn the tip waits at the very start of
              the line, where the writing will begin. */}
          {isWriting && visibleCount === 0 && tipTokenIndex === -1 && tip}

          {tokens.map((token, tokenIndex) => {
            const revealed = Math.max(
              0,
              Math.min(token.text.length, visibleCount - token.start),
            );
            if (revealed === 0) return null;

            // The tip has passed this token, so it follows a finished word or a
            // revealed space, at the next unstarted glyph.
            const tipFollows = tokenIndex === tipTokenIndex &&
              revealed === token.text.length;

            if (token.isSpace) {
              return (
                <React.Fragment key={`space-${tokenIndex}`}>
                  <span className="lucky-sky-writing__space">
                    {token.text.slice(0, revealed)}
                  </span>
                  {tipFollows && tip}
                </React.Fragment>
              );
            }

            // Every glyph of a started word is present, so the word's full
            // width is reserved from its first glyph and no completed glyph
            // can move when the line later wraps.
            return (
              <React.Fragment key={`word-${tokenIndex}`}>
                <span className="lucky-sky-writing__word">
                  {Array.from(token.text).map((character, index) => (
                    <React.Fragment key={`${tokenIndex}-${index}`}>
                      <span
                        className={`${styles.char} lucky-sky-writing__char`}
                        data-state={index < revealed ? 'revealed' : 'pending'}
                        data-resumed={
                          resumedCount > 0 && token.start + index < resumedCount
                            ? 'true'
                            : undefined
                        }
                        style={
                          resumedCount > 0 && token.start + index < resumedCount
                            ? { animation: 'none' }
                            : undefined
                        }
                      >
                        {character}
                      </span>
                      {/* Mid-word the tip follows the last revealed glyph. */}
                      {tokenIndex === tipTokenIndex && index === revealed - 1 &&
                        revealed < token.text.length && tip}
                    </React.Fragment>
                  ))}
                </span>
                {tipFollows && tip}
              </React.Fragment>
            );
          })}
        </p>
      )}

      {isWritten && (
        <span
          aria-hidden="true"
          data-testid="lucky-spark-flourish"
          className="lucky-sky-writing__flourish"
        />
      )}

      <span aria-hidden="true" className="lucky-sky-writing__ribbon" />
    </section>
  );
}
