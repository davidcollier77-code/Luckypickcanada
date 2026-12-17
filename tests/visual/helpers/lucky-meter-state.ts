import { expect, type Page } from '@playwright/test';
import {
  getPaletteForSeasonKey,
  getSeasonKeyForDate,
} from '../../../app/lib/lucky-meter/sparks-and-seasonal-colours';

/**
 * Shared fixtures for the Daily Resonance browser suites.
 *
 * The cinematic, stored-state and responsive spec files all seed the same Local
 * Storage contract, so the seeding helpers, tier data and audio cue lists live
 * here instead of being copied into three files. Nothing in this module runs a
 * test; it only builds deterministic state and waits.
 *
 * Every stored-reading scenario is seeded into Local Storage before the page
 * loads, so the result is deterministic. One real run walks the complete
 * storyboard; the rest resume from a stored lifecycle point so the browser
 * suite stays fast without skipping the states it protects.
 *
 * The meter is one WebGL scene: a struck medallion, twelve seasonal chambers,
 * a fixed 7:30 pointer with its curved arm and spout, and a receiving vessel
 * that fills and stays full. There is no SVG artwork in the meter.
 */

export const STORAGE_KEY = 'lucky-pick-canada-lucky-meter-v1';
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type Season = (typeof SEASONS)[number];

export const TIERS = {
  low: {
    percentage: 24,
    label: 'Low Resonance',
    message: "You're riding a little low today, but you're still okay!",
    event: { id: 'meteor', name: 'Meteor Shower', duration: 9000 },
    luckyNumber: 12,
  },
  medium: {
    percentage: 57,
    label: 'Medium Resonance',
    message: 'Your luck is in the mid-range today.',
    event: { id: 'lightning', name: 'Cosmic Lightning', duration: 10000 },
    luckyNumber: 27,
  },
  high: {
    percentage: 91,
    label: 'High Resonance',
    message: 'Your luck is running high today!',
    event: { id: 'fireworks', name: 'Fireworks', duration: 11500 },
    luckyNumber: 44,
  },
} as const;

export type TierId = keyof typeof TIERS;

/**
 * The opening files needed to begin the ritual and complete the reading; these
 * may load before Start. They include the seven reading derivatives (six real
 * Mixkit recordings plus the percentage motion bed processed from the tick),
 * the preserved segment/dock clicks and the two natural arrival recordings.
 * The cinematic whoosh is no longer part of the Lucky Meter; it remains in the
 * other reveal.
 */
export const OPENING_AUDIO = [
  '/sounds/lucky-meter-wheel-turn.wav',
  '/sounds/lucky-meter-wheel-stop.wav',
  '/sounds/lucky-meter-percentage-tick.wav',
  '/sounds/lucky-meter-percentage-motion.wav',
  '/sounds/crystal-ball-leaf.mp3',
  '/sounds/crystal-ball-leaf.wav',
  '/sounds/lucky-meter-colour-pour.wav',
  '/sounds/lucky-meter-vessel-full.wav',
  '/sounds/lucky-meter-number-arrival.wav',
  '/sounds/chime-sound.mp3',
  '/sounds/lucky-meter-arrival-wind.wav',
  '/sounds/lucky-meter-arrival-rustle.wav',
];

/** The ten celebration cues; none may be requested before activation. */
export const CELEBRATION_AUDIO = [
  '/sounds/lucky-meter-meteor-whoosh.wav',
  '/sounds/lucky-meter-meteor-sizzle.wav',
  '/sounds/mixkit-meteor.mp3',
  '/sounds/electrical_arc.mp3',
  '/sounds/lucky-meter-firework-burst.wav',
  '/sounds/lucky-meter-silver-burst.wav',
  '/sounds/lucky-meter-willow-crackle.wav',
  '/sounds/mixkit-firework-whistle.mp3',
  '/sounds/lucky-meter-finale-boom.wav',
  '/sounds/lucky-meter-thunder-rumble.wav',
];

function localDateKey() {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export const TODAY = localDateKey();
export const CURRENT_SEASON = (getSeasonKeyForDate(new Date()) ??
  'autumn') as Season;
export const SEASON_DATES: Record<Season, string> = {
  winter: '2027-01-15T12:00:00',
  spring: '2027-04-15T12:00:00',
  summer: '2027-07-15T12:00:00',
  autumn: '2027-10-15T12:00:00',
};

export function seasonColour(season: Season, index = 6) {
  const palette = getPaletteForSeasonKey(season);
  return palette[index % palette.length];
}

export function buildState({
  tierId,
  season = CURRENT_SEASON,
  colour = seasonColour(season),
  percentage = TIERS[tierId].percentage,
  luckyNumber = TIERS[tierId].luckyNumber,
  started = true,
  messageCompleted = started,
  eventCompleted = started,
  sparkCompleted = started,
  stageDurationMs = TIERS[tierId].event.duration,
  dateKey = TODAY,
}: {
  tierId: TierId;
  season?: Season;
  colour?: ReturnType<typeof seasonColour>;
  percentage?: number;
  luckyNumber?: number;
  started?: boolean;
  messageCompleted?: boolean;
  eventCompleted?: boolean;
  sparkCompleted?: boolean;
  stageDurationMs?: number;
  dateKey?: string;
}) {
  const tier = TIERS[tierId];
  return {
    version: 1,
    dateKey,
    result: {
      dateKey,
      season,
      percentage,
      tier: { id: tierId, label: tier.label, message: tier.message },
      event: { id: tier.event.id, name: tier.event.name },
      luckyNumber,
      colour: {
        id: colour.id,
        name: colour.name,
        hex: colour.hex,
        light: colour.light,
        texture: colour.texture,
      },
      spark: {
        id: 'spark-01',
        message:
          'Even a small step forward can change the direction of your day.',
      },
      createdAt: Date.now(),
    },
    history: {
      percentages: [percentage],
      numbers: [luckyNumber],
      colours: [colour.id],
      sparks: ['spark-01'],
    },
    revealCompleted: started,
    messageCompleted,
    eventCompleted,
    sparkCompleted,
    stageDurationMs,
  };
}

export async function seed(page: Page, state: ReturnType<typeof buildState>) {
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(state)],
  );
  await page.goto('/lucky-meter', { waitUntil: 'domcontentloaded' });
}

export async function waitForStart(page: Page) {
  const start = page.getByTestId('lucky-meter-start');
  // The gate is a short arrival animation (about 6 s), but a loaded CI runner
  // can starve its timers well past 30 s. Wait for the gate, not the host.
  await expect(start).toHaveAttribute('data-ready', 'true', {
    timeout: 60_000,
  });
  return start.getByRole('button', { name: /Start My Lucky Meter/i });
}

export async function startReveal(page: Page) {
  const button = await waitForStart(page);
  await expect(async () => {
    await button.click();
    await expect(page.getByTestId('lucky-meter-ring')).not.toHaveAttribute(
      'data-phase',
      'idle',
      { timeout: 1500 },
    );
  }).toPass({ timeout: 15_000 });
}

/** Pin the wall clock at midday so a long cinematic can never cross midnight. */
export async function pinNoon(page: Page) {
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`));
}

export async function readStoredResult(page: Page) {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  }, STORAGE_KEY);
}

/** The wheel rotation that puts the stored colour under the 7:30 pointer. */
export function settledAngle(colourId: string, season: Season) {
  const palette = getPaletteForSeasonKey(season);
  const index = Math.max(
    0,
    palette.findIndex((colour: { id: string }) => colour.id === colourId),
  );
  return (((225 - index * 30) % 360) + 360) % 360;
}
