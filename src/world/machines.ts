import { clamp01 } from '../maths.ts';
import { airTime } from './fall.ts';
import { CEILING, cycle } from './space.ts';

/** Vents, fans, vacuums, toasters, stoves and swinging lamps. */

export interface Vent {
  x: number;
  w: number;
  strength: number;
}

/** Moving air from a ceiling fan (down) or a desk fan (sideways). */
export interface Fan {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Upward and rightward push at full power. */
  up: number;
  push: number;
  /** Seconds per on/off cycle, or 0 if always on. */
  period: number;
}

/** Robot vacuum: patrols from x to x + w and blows air upward. */
export interface Vacuum {
  x: number;
  w: number;
  period: number;
  phase: number;
}

/** A lamp or punchbag swinging from the ceiling. x is its pivot. */
export interface Swing {
  kind: 'lamp' | 'bag';
  x: number;
  length: number;
  /** Radians either side. */
  swing: number;
  period: number;
  phase: number;
}

/** Pops up two slices of toast, or sheets of paper, on a cycle. x is its middle, y its top. */
export interface Toaster {
  kind: 'toast' | 'paper' | 'sock';
  x: number;
  y: number;
  period: number;
  phase: number;
}

/** A skillet that flares up. In between, its heat gives lift. */
export interface Stove {
  x: number;
  y: number;
  period: number;
  phase: number;
}

export const VACUUM_HEIGHT = 24;
export const VACUUM_WIDTH = 88;
export const VACUUM_DRAFT = 150;

/** Where the middle of a vacuum is. */
export const vacuumX = (v: Vacuum, time: number) =>
  v.x + v.w / 2 + (Math.sin((time / v.period + v.phase) * Math.PI * 2) * v.w) / 2;

/** How hard a fan is blowing, 0 to 1. */
export const fanPower = (f: Fan, time: number) =>
  f.period === 0 ? 1 : clamp01(0.5 + 1.3 * Math.sin((time / f.period) * Math.PI * 2));

export const STOVE_DRAFT = 170;
const FLAME_WARNING = 1;
const FLAME_SECONDS = 0.85;

/** Height of the skillet's flame, or 0 between bursts. */
export function flameHeight(s: Stove, time: number): number {
  const t = cycle(s, time) - FLAME_WARNING;
  if (t < 0 || t > FLAME_SECONDS) return 0;
  return 205 * Math.sin((t / FLAME_SECONDS) * Math.PI) ** 0.5;
}

/** Rises from 0 to 1 while the skillet sizzles before a burst. */
export function sizzle(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING ? t / FLAME_WARNING : 0;
}

/** How strongly the stove's heat rises: none during a burst, then it builds up again gently. */
export function stoveHeat(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING
    ? Math.min(1, (FLAME_WARNING - t) / 0.2)
    : clamp01((t - FLAME_WARNING - FLAME_SECONDS) / 0.8);
}

const TOAST_WARNING = 0.7;
const TOAST_HEIGHT = 335;

/** Rises from 0 to 1 while the toaster rattles before popping. */
export function toasterHeat(t: Toaster, time: number): number {
  const c = cycle(t, time);
  return c < TOAST_WARNING ? c / TOAST_WARNING : 0;
}

/** The slices currently in the air. */
export function toastPoses(t: Toaster, time: number): { x: number; y: number; angle: number }[] {
  const poses = [];
  for (const i of [0, 1]) {
    const height = TOAST_HEIGHT - i * 90;
    const u = (cycle(t, time) - TOAST_WARNING - i * 0.16) / airTime(height * 4);
    if (u <= 0 || u >= 1) continue;
    const side = i * 2 - 1;
    poses.push({
      x: t.x + side * (13 + 26 * Math.sin(u * Math.PI)),
      y: t.y + 14 - height * 4 * u * (1 - u),
      angle: side * u * Math.PI * 2,
    });
  }
  return poses;
}

/** The puppy in the washing, from 0 to 1: up to watch the socks it dug out, and down before they land on it. */
export function sockPup(t: Toaster, time: number): number {
  if (t.kind !== 'sock') return 0;
  const c = cycle(t, time) - TOAST_WARNING;
  return clamp01((c - 0.22) / 0.16) * clamp01((1.34 - c) / 0.12);
}

/** The middle of its head. */
export const pupY = (t: Toaster, pup: number) => t.y + 44 - pup * 78;

/** Half the length and width of a punchbag. */
export const BAG = { half: 62, radius: 30 };

export const SWING_RADIUS = 38;

/** Where the lamp at the end of the cord is, and the cord's angle. */
export function swingPose(s: Swing, time: number): { x: number; y: number; angle: number } {
  const angle = s.swing * Math.sin((time / s.period + s.phase) * Math.PI * 2);
  return { x: s.x + Math.sin(angle) * s.length, y: CEILING + Math.cos(angle) * s.length, angle };
}
