import { clamp01 } from '../maths.ts';

/** The size of the world, and other basics. It imports nothing that imports it, so anything can use it while loading. */

/** The part of the world that has to fit on screen: a little of the ceiling, down to a little of the floor. */
export const WORLD_TOP = 160;

export const WORLD_HEIGHT = 532;
export const CEILING = 178;
export const FLOOR = 672;

/** 'outside' is the way from one house to the next, rather than a room. */
export type Theme = 'outside' | 'living' | 'bedroom' | 'workshop' | 'kitchen' | 'gym' | 'bathroom' | 'office' | 'library'
  | 'playroom' | 'music' | 'laundry' | 'greenhouse' | 'attic' | 'garage';

/** Number of different-looking people. */
export const LOOKS = 375;

export const WALL_WIDTH = 34;

/** 0 at the start, 0.5 after roughly 20 seconds, approaching 1. Flat out, it's as hard as it gets from the start. */
export const difficulty = (x: number, flatOut: boolean) => flatOut ? 1 : Math.max(0, x) / (Math.max(0, x) + 6000);

/** Indoors gets harder sooner than gardens do, and a little further. It's still 0 at the start, so beginners don't notice. */
export const indoorDifficulty = (x: number, flatOut: boolean) => flatOut ? 1.12 : (1.12 * Math.max(0, x)) / (Math.max(0, x) + 2200);

export interface Wind {
  up: number;
  push: number;
  /** 0 to 1, or less than 0 for hot air that dries the paper. */
  rain: number;
}

/**
 * How much harder rising air blows for being near where it comes from, which
 * rescues anyone low down. There's nothing extra by the end of its reach.
 */
export const rush = (source: number, y: number, reach = 272) => 1 + 0.45 * clamp01(1 - (source - y) / reach);

/** How much of its push a jet of air or water has left, this far from its nozzle. */
export const jet = (along: number, reach: number) => 1 - (0.6 * along) / reach;

/** Seconds into a repeating cycle. */
export const cycle = (o: { period: number; phase: number }, time: number) =>
  ((time / o.period + o.phase) % 1) * o.period;

/** Something that does the same thing over and over, but not quite the same each time if it's wild. */
export interface Turns {
  period: number;
  phase: number;
  /** From 0 for always the same, to 1 for as different as it gets. */
  wild?: number;
  /** Patternless numbers from 0 to 1, chosen in advance, that decide what it does each time. */
  rolls?: readonly number[];
}

/** Which of its rolls it uses, for each time round a cycle. Each time has two. */
export const ROLLS = 24;
export const turnOf = (o: Turns, time: number): number => (((Math.floor(time / o.period + o.phase) * 2) % ROLLS) + ROLLS) % ROLLS;

const chance = (o: Turns, time: number, which: 0 | 1) => o.rolls?.[turnOf(o, time) + which] ?? 0;

/** How high to throw this time, as a share of the most. Anything that's thrown has to show which it'll be before it goes. */
export const howHigh = (o: Turns, time: number, least: number) => 1 - (1 - least) * (o.wild ?? 0) * chance(o, time, 0);

/** How long to dither for this time, up to most. */
export const dither = (o: Turns, time: number, most: number) => most * (o.wild ?? 0) * chance(o, time, 1);

/** Children are this much smaller than everyone else. */
export const CHILD = 0.7;

/** Height of dining chairs. */
export const SEAT = FLOOR - 78;
