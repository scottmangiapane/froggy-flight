import { clamp01 } from '../maths.ts';
import { cycle } from './space.ts';

/** Gusts, lightning, and the garden's updraft. */

/** An open window. x and w cover the part of the room its gusts reach. */
export interface Storm {
  x: number;
  w: number;
  push: number;
  up: number;
  /** Whether rain blows in with the gusts. */
  rain: boolean;
  period: number;
  phase: number;
}

/** Outside, the wind swirls upwards this often, across the whole garden. */
const UPDRAFT_PERIOD = 2.6;

/** How hard it lifts, near the top. Lighter than a vent. */
export const UPDRAFT_LIFT = 285;

const UPDRAFT_WARNING = 0.6;
const UPDRAFT_SECONDS = 1.5;

/** Enough rain to keep paper damp, though an updraft dries it a little. */
export const DRIZZLE = 0.48;

/** How far from the next house its shelter reaches. */
export const SHELTER = 320;

const updraftCycle = (time: number) => time % UPDRAFT_PERIOD;

/** How hard the updraft outside is blowing, 0 to 1. */
export function updraft(time: number): number {
  const t = (updraftCycle(time) - UPDRAFT_WARNING) / UPDRAFT_SECONDS;
  return t > 0 && t < 1 ? Math.min(1, Math.sin(t * Math.PI) * 1.7) : 0;
}

/** Rises from 0 to 1 as leaves stir before an updraft. */
export function updraftWarning(time: number): number {
  const t = updraftCycle(time);
  return t < UPDRAFT_WARNING ? t / UPDRAFT_WARNING : 0;
}

/** How far windmills outside have turned. They race as an updraft gathers. */
export function updraftSpin(time: number): number {
  const early = time + 0.5;
  const u = clamp01((early % UPDRAFT_PERIOD) / (UPDRAFT_WARNING + UPDRAFT_SECONDS));
  return time * 1.6 + (Math.floor(early / UPDRAFT_PERIOD) + 1 - (1 - u) ** 2) * Math.PI * 12;
}

/** From 0 as an updraft starts to 1 as the next is about to be. */
export const updraftAge = (time: number): number =>
  Math.max(0, (updraftCycle(time) - UPDRAFT_WARNING) / (UPDRAFT_PERIOD - UPDRAFT_WARNING));

/** Lightning outside, from 0 to 1. */
export const skyFlash = (time: number): number => glare(time % 7.3);

/** How bright a flash of lightning is: up quickly, but not at once, then dying away. */
const glare = (t: number) => Math.min(1, t / 0.08) * Math.max(0, 1 - t / 0.65) ** 1.5;

const GUST_WARNING = 0.8;
const GUST_SECONDS = 1.5;

/** From each end of a storm to the glass. What blows in is carried on past the far side. */
export const WINDOW_INSET = 70;

/** How hard the wind is blowing in, 0 to 1. */
export function gustPower(s: Storm, time: number): number {
  const t = (cycle(s, time) - GUST_WARNING) / GUST_SECONDS;
  return t > 0 && t < 1 ? Math.min(1, Math.sin(t * Math.PI) * 1.5) : 0;
}

/** Rises from 0 to 1 as the curtains stir before a gust. */
export function gustWarning(s: Storm, time: number): number {
  const t = cycle(s, time);
  return t < GUST_WARNING ? t / GUST_WARNING : 0;
}

/** One flash of lightning as the warning begins, from 0 to 1. */
export function lightning(s: Storm, time: number): number {
  return glare(cycle(s, time));
}

/** The same, but only as bright as the window is in view. Without its window, it looks as if the lights are faulty. */
export function lightningSeen(s: Storm, time: number, left: number, right: number): number {
  const x = s.x + WINDOW_INSET;
  const w = s.w - WINDOW_INSET * 2;
  const inView = (Math.min(right, x + w) - Math.max(left, x)) / Math.min(w, right - left);
  return lightning(s, time) * clamp01((inView - 0.35) / 0.3);
}
