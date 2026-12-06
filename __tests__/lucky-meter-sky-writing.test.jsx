import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import LuckyMeterSkyWriting from '../components/LuckyMeterSkyWriting';
import {
  getSparkCharacterScheduleMs,
  getSparkRevealedCountAt,
  getSparkWritingMs,
} from '../app/lib/lucky-meter/storyboard';

const skyScene = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  setTuning: vi.fn(),
}));
vi.mock('../app/lib/lucky-meter/sky-audio-scene', () => ({
  createSkyAudioScene: vi.fn(() => skyScene),
}));

const MESSAGE = 'A small light is enough.';
const SCHEDULE = getSparkCharacterScheduleMs(MESSAGE);

const readSource = (path) => readFileSync(resolve(process.cwd(), path), 'utf8');
const css = readSource('app/globals.css');
const fonts = readSource('app/fonts.js');

describe('Lucky Meter sky-writing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('gathers without exposing the message while waiting', () => {
    render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="waiting"
        onComplete={vi.fn()}
      />,
    );

    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute('data-state', 'waiting');
    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute('data-revealed', '0');
    expect(screen.getByTestId('lucky-spark-waiting')).toHaveTextContent(/gathering/i);
    expect(screen.queryByTestId('lucky-spark-message')).not.toBeInTheDocument();
    expect(screen.queryByTestId('lucky-spark-flourish')).not.toBeInTheDocument();
  });

  it('mounts the sound-lit scene only while writing and layers it decoratively', () => {
    const view = render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={vi.fn()} />,
    );
    const finale = screen.getByTestId('lucky-spark-finale');
    const stars = finale.querySelector('.lucky-sky-writing__stars');
    const horizon = finale.querySelector('.lucky-sky-writing__horizon');

    expect(stars).toHaveAttribute('aria-hidden', 'true');
    expect(horizon).toHaveAttribute('aria-hidden', 'true');
    expect(skyScene.start).toHaveBeenCalledTimes(1);

    view.rerender(
      <LuckyMeterSkyWriting message={MESSAGE} state="written" onComplete={vi.fn()} />,
    );
    expect(skyScene.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('lucky-spark-message')).toHaveTextContent(MESSAGE);
  });

  it('applies live tuning without restarting the sound scene', () => {
    const view = render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        audioTuning={{ level: 0.5 }}
        onComplete={vi.fn()}
      />,
    );

    expect(skyScene.start).toHaveBeenCalledTimes(1);
    expect(skyScene.setTuning).toHaveBeenLastCalledWith({ level: 0.5 });

    view.rerender(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        audioTuning={{ level: 0.25, bass: 0.5 }}
        onComplete={vi.fn()}
      />,
    );

    // Tuning is pushed through the live scene, not by mounting a second one.
    expect(skyScene.start).toHaveBeenCalledTimes(1);
    expect(skyScene.setTuning).toHaveBeenLastCalledWith({ level: 0.25, bass: 0.5 });

    view.rerender(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="written"
        audioTuning={{ level: 0.25, bass: 0.5 }}
        onComplete={vi.fn()}
      />,
    );
    expect(skyScene.stop).toHaveBeenCalledTimes(1);
    expect(skyScene.setTuning).toHaveBeenCalledTimes(2);
  });

  it('reveals one character at a time with a golden cursor and completes once', () => {
    const onComplete = vi.fn();
    const view = render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        onComplete={onComplete}
      />,
    );

    const finale = screen.getByTestId('lucky-spark-finale');
    const message = screen.getByTestId('lucky-spark-message');
    expect(finale).toHaveAttribute('data-revealed', '0');
    expect(message).toHaveTextContent('');
    expect(screen.getByTestId('lucky-spark-cursor')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(SCHEDULE[0]);
    });
    expect(finale).toHaveAttribute('data-revealed', '1');
    expect(message.textContent).toMatch(/^A/);

    act(() => {
      vi.advanceTimersByTime(SCHEDULE[5] - SCHEDULE[0]);
    });
    const revealed = Number(finale.getAttribute('data-revealed'));
    expect(revealed).toBeGreaterThan(1);
    expect(revealed).toBeLessThan(MESSAGE.length);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);

    // The parent promotes the finished writing; the cursor is gone, the closing
    // flourish is drawn and the completed message stays in place.
    view.rerender(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="written"
        onComplete={onComplete}
      />,
    );
    expect(screen.queryByTestId('lucky-spark-cursor')).not.toBeInTheDocument();
    expect(screen.getByTestId('lucky-spark-flourish')).toBeInTheDocument();
    expect(screen.getByTestId('lucky-spark-message')).toHaveTextContent(MESSAGE);
    expect(screen.getAllByText(MESSAGE).length).toBeGreaterThan(0);
  });

  it('reserves a started word so no completed glyph can move', () => {
    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={vi.fn()} />,
    );

    // "A small…" has started after five characters, so the rest of "small" is
    // already laid out and hidden: the word's final width is reserved.
    act(() => {
      vi.advanceTimersByTime(SCHEDULE[4]);
    });
    const finale = screen.getByTestId('lucky-spark-finale');
    const revealed = Number(finale.getAttribute('data-revealed'));
    const message = screen.getByTestId('lucky-spark-message');
    const pending = document.querySelectorAll(
      '.lucky-sky-writing__char[data-state="pending"]',
    );

    expect(revealed).toBe(5);
    expect(pending.length).toBeGreaterThan(0);
    // The line has reached exactly the revealed prefix, and the pending glyphs
    // of the started word are already laid out after it.
    expect(message.textContent.startsWith(MESSAGE.slice(0, revealed))).toBe(true);
    expect(message.textContent.length).toBeGreaterThan(revealed);
  });

  it('keeps exactly one writing tip at the true edge of the line', () => {
    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={vi.fn()} />,
    );
    const tips = () => document.querySelectorAll('[data-testid="lucky-spark-cursor"]').length;

    expect(tips()).toBe(1);

    // "A small" is fully revealed: the tip follows the word instead of staying
    // on its last glyph.
    act(() => {
      vi.advanceTimersByTime(SCHEDULE[6]);
    });
    expect(tips()).toBe(1);

    // "A small light i" is mid-word: the tip has moved inside it.
    act(() => {
      vi.advanceTimersByTime(SCHEDULE[14] - SCHEDULE[6]);
    });
    expect(tips()).toBe(1);
    expect(screen.queryAllByTestId('lucky-spark-cursor')).toHaveLength(1);
  });

  it('shows the flourish only once the line is written and unannounced', () => {
    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={vi.fn()} />,
    );

    expect(screen.queryByTestId('lucky-spark-flourish')).not.toBeInTheDocument();

    cleanup();
    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="written" onComplete={vi.fn()} />,
    );
    expect(screen.getByTestId('lucky-spark-flourish')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('shows a restored completed Spark immediately without replaying it', () => {
    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="written" onComplete={vi.fn()} />,
    );

    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute('data-revealed', `${MESSAGE.length}`);
    expect(screen.getByTestId('lucky-spark-message')).toHaveTextContent(MESSAGE);
    expect(screen.getByTestId('lucky-spark-flourish')).toBeInTheDocument();
    expect(screen.queryByTestId('lucky-spark-cursor')).not.toBeInTheDocument();
  });

  it('writes the whole Spark inside the approved 3.8–5.2 second window', () => {
    const onComplete = vi.fn();
    render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        onComplete={onComplete}
      />,
    );

    const duration = getSparkWritingMs(MESSAGE);
    expect(duration).toBeGreaterThanOrEqual(3_800);
    expect(duration).toBeLessThanOrEqual(5_200);

    act(() => {
      vi.advanceTimersByTime(duration - 1);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('catches up to the absolute deadline after a late frame', () => {
    const delays = [];
    const realSetTimeout = window.setTimeout;
    vi.spyOn(window, 'setTimeout').mockImplementation((handler, delay) => {
      delays.push(Number(delay ?? 0));
      return realSetTimeout(handler, delay);
    });

    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);

    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={vi.fn()} />,
    );
    expect(delays[0]).toBe(SCHEDULE[0]);

    // Simulate the first glyph's frame arriving 1,200 ms late, long enough to
    // pass several deadlines. Every glyph already due is written together
    // instead of one per macrotask, so a blocked main thread cannot stretch the
    // line past its authored window.
    clock = SCHEDULE[0] + 1_200;
    act(() => {
      vi.advanceTimersByTime(SCHEDULE[0]);
    });

    const due = SCHEDULE.filter((at) => at <= clock).length;
    expect(due).toBeGreaterThan(1);
    expect(
      Number(screen.getByTestId('lucky-spark-finale').getAttribute('data-revealed')),
    ).toBe(due);
    // The next delay is the remaining time to the next unwritten glyph, never a
    // deadline already in the past and never the lateness added on top.
    expect(delays[1]).toBe(Math.max(0, SCHEDULE[due] - clock));
  });

  it('still finishes at the final deadline after a late frame', () => {
    const onComplete = vi.fn();
    const epoch = Date.now();
    let lateness = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => Date.now() - epoch + lateness);

    render(
      <LuckyMeterSkyWriting message={MESSAGE} state="writing" onComplete={onComplete} />,
    );

    const duration = getSparkWritingMs(MESSAGE);
    expect(duration).toBeGreaterThanOrEqual(3_800);
    expect(duration).toBeLessThanOrEqual(5_200);

    // The first glyph's frame arrives 1,200 ms late. Every later glyph is on
    // time, so the absolute deadlines must absorb the lateness instead of
    // shifting the whole line by it.
    lateness = 1_200;
    act(() => {
      vi.advanceTimersByTime(SCHEDULE[0]);
    });
    expect(onComplete).not.toHaveBeenCalled();
    lateness = 0;

    act(() => {
      vi.advanceTimersByTime(duration - SCHEDULE[0] - 1);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('resumes from the saved start without replaying finished glyphs', () => {
    const duration = getSparkWritingMs(MESSAGE);
    const elapsed = Math.floor(duration * 0.4);
    const expected = getSparkRevealedCountAt(SCHEDULE, elapsed);
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThan(MESSAGE.length);

    const onComplete = vi.fn();
    render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        resumedElapsedMs={elapsed}
        onComplete={onComplete}
      />,
    );

    const finale = screen.getByTestId('lucky-spark-finale');
    expect(Number(finale.getAttribute('data-revealed'))).toBe(expected);
    const resumed = document.querySelectorAll(
      '.lucky-sky-writing__char[data-resumed="true"]',
    );
    // Spaces resume as part of the written prefix, but only real glyphs carry
    // the character element, so compare against the prefix's visible glyphs.
    const resumedGlyphs = Array.from(MESSAGE.slice(0, expected)).filter(
      (character) => !/\s/.test(character),
    ).length;
    expect(resumed.length).toBe(resumedGlyphs);
    expect(resumed[0].style.animation).toBe('none');
    expect(screen.getAllByTestId('lucky-spark-cursor')).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(duration - elapsed + 10);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(Number(finale.getAttribute('data-revealed'))).toBe(MESSAGE.length);
    expect(screen.queryByTestId('lucky-spark-cursor')).not.toBeInTheDocument();
  });

  it('waits for the next unseen glyph after a refresh resumes the writer', () => {
    const elapsed = SCHEDULE[4];
    const expected = getSparkRevealedCountAt(SCHEDULE, elapsed);
    expect(expected).toBe(5);

    render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        resumedElapsedMs={elapsed}
        onComplete={vi.fn()}
      />,
    );

    const finale = screen.getByTestId('lucky-spark-finale');
    expect(Number(finale.getAttribute('data-revealed'))).toBe(expected);

    // The first timer must use the next unseen glyph's deadline. A timer left at
    // schedule[0] would already be due and reveal one glyph immediately.
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(Number(finale.getAttribute('data-revealed'))).toBe(expected);

    const wait = SCHEDULE[expected] - elapsed;
    // One millisecond has already advanced above, so stop one short of the
    // deadline in total.
    act(() => {
      vi.advanceTimersByTime(wait - 2);
    });
    expect(Number(finale.getAttribute('data-revealed'))).toBe(expected);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(Number(finale.getAttribute('data-revealed'))).toBe(expected + 1);
  });

  it('presents the whole message and flourish at once under reduced motion', () => {
    const onComplete = vi.fn();
    render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        reducedMotion
        onComplete={onComplete}
      />,
    );

    expect(screen.getByTestId('lucky-spark-finale')).toHaveAttribute(
      'data-revealed',
      `${MESSAGE.length}`,
    );
    expect(screen.getByTestId('lucky-spark-message')).toHaveTextContent(MESSAGE);
    expect(screen.queryByTestId('lucky-spark-cursor')).not.toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('declares the writing line once in the loaded display face at display scale', () => {
    expect(css.match(/font-family: var\(--font-playfair\)/g) ?? []).toHaveLength(1);
    expect(css).not.toContain('Cormorant');

    const start = css.indexOf('.lucky-sky-writing__text {');
    const base = css.slice(start, css.indexOf('\n}', start));
    expect(base).toContain('font-family: var(--font-playfair)');
    expect(base).toContain('font-style: italic');
    expect(base).toContain('font-size: clamp(1.05rem, 1.9vw, 1.42rem)');
    expect(base).toContain('line-height: 1.55');
    expect(css.match(/font-size: clamp\(1\.05rem, 1\.9vw, 1\.42rem\)/g) ?? []).toHaveLength(1);
  });

  it('removes the dead panel selectors from the sky-writing CSS', () => {
    for (const selector of [
      '.lucky-sky-writing__header',
      '.lucky-sky-writing__rule',
      '.lucky-sky-writing__label',
      '.lucky-sky-writing__quote',
    ]) {
      expect(css).not.toContain(selector);
    }
  });

  it('draws the closing flourish without adding layout', () => {
    const start = css.indexOf('.lucky-sky-writing__flourish {');
    const base = css.slice(start, css.indexOf('\n}', start));
    expect(start).toBeGreaterThanOrEqual(0);
    expect(base).toContain('position: absolute');
    expect(base).toContain('translateX(-50%)');
    expect(base).toContain('bottom: 0.1rem');
  });

  it('loads the genuine italic cut of the display face', () => {
    expect(fonts).toContain("style: ['normal', 'italic']");
  });

  it('anchors the sound-lit sky behind the line without adding layout', () => {
    for (const hook of [
      '--lucky-sky-audio-level: 0;',
      '--lucky-sky-audio-bass: 0;',
      '--lucky-sky-audio-highs: 0;',
      '--lucky-sky-audio-transient: 0;',
    ]) {
      expect(css).toContain(hook);
    }

    const horizonStart = css.indexOf('.lucky-sky-writing__horizon {');
    expect(horizonStart).toBeGreaterThanOrEqual(0);
    const horizon = css.slice(horizonStart, css.indexOf('\n}', horizonStart));
    expect(horizon).toContain('position: absolute');
    expect(horizon).toContain('pointer-events: none');
    expect(horizon).toContain('z-index: -1');
    expect(horizon).toContain('opacity: calc(');

    const starsStart = css.indexOf('.lucky-sky-writing__stars {');
    expect(starsStart).toBeGreaterThanOrEqual(0);
    const stars = css.slice(starsStart, css.indexOf('\n}', starsStart));
    expect(stars).toContain('position: absolute');
    expect(stars).toContain('pointer-events: none');
    expect(stars).toContain('background-image:');
    expect(stars).toContain('animation: luckySkyStarDrift');

    const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('.lucky-sky-writing__stars');
    expect(reduced).toContain('.lucky-sky-writing__horizon');
  });

  it('publishes the live writing pen for the meter dust', () => {
    const probe = { current: { active: false, penX: 0.5, progress: 0 } };
    const view = render(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="writing"
        writingProbe={probe}
        onComplete={vi.fn()}
      />,
    );

    expect(probe.current.active).toBe(true);
    expect(probe.current.penX).toBeGreaterThanOrEqual(0);
    expect(probe.current.penX).toBeLessThanOrEqual(1);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(probe.current.progress).toBeGreaterThan(0);
    expect(probe.current.progress).toBeLessThanOrEqual(1);

    view.rerender(
      <LuckyMeterSkyWriting
        message={MESSAGE}
        state="written"
        writingProbe={probe}
        onComplete={vi.fn()}
      />,
    );
    expect(probe.current.active).toBe(false);
    expect(probe.current.progress).toBe(1);
  });
});
