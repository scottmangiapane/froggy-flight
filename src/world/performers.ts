import { clamp01, ease, mix } from '../maths.ts';
import { airTime, fallTime } from './fall.ts';
import { bedGive } from './furniture.ts';
import { cycle, FLOOR, howHigh } from './space.ts';

/** People with something to do. */

/** Where the head of whoever's lifting weights is, from the middle of the bench and above it. */
export const LIFTER_HEAD = { along: 78, up: 33 };

/**
 * Someone busy doing the same thing over and over: working out, painting,
 * jumping on the bed. They never go for the plane.
 */
export interface Performer {
  kind: 'bench' | 'chinups' | 'runner' | 'jumper' | 'pillows' | 'painter' | 'dryer' | 'tosser' | 'bookcat' | 'cuckoo';
  x: number;
  /** The bench, the bar they hang from, what children stand on, or else chest height. */
  y: number;
  period: number;
  phase: number;
  /** How much their throws vary. See Turns. */
  wild?: number;
  rolls?: readonly number[];
  /** See LOOKS. */
  look: number;
  /** World time they last got a fright, or -9. */
  startledAt: number;
  /** Seconds since a pillow fight noticed the plane, once it has. */
  t?: number;
}

/** How high a child bounces on a bed. */
const JUMP = 85;

/** One child's on the sofa, and the other's on the floor well past its end, so there's room to fly under the throw. */
export const pillowChild = (a: Performer, side: -1 | 1): { x: number; feet: number } =>
  side < 0 ? { x: a.x - 105, feet: a.y } : { x: a.x + 330, feet: FLOOR };

const PILLOW_RISE = 1380;

/** Seconds of winding up once the plane's near, then of holding it between throws. */
const PILLOW = { ready: 0.35, hold: 0.7 };

export const PILLOW_RADIUS = 25;

/** The pillow, and which child threw it last: -1 left, 1 right. */
export function pillowPose(a: Performer): { x: number; y: number; angle: number; from: -1 | 1; f: number } {
  // The far child has it until the plane turns up, then it goes back and forth.
  const flight = airTime(PILLOW_RISE);
  const t = (a.t ?? -1) < 0 ? 0 : a.t! + PILLOW.hold - PILLOW.ready;
  const turn = Math.floor(t / (PILLOW.hold + flight));
  const from = turn % 2 ? -1 : 1;
  const f = clamp01((t - turn * (PILLOW.hold + flight) - PILLOW.hold) / flight);
  const [thrower, catcher] = [pillowChild(a, from), pillowChild(a, from < 0 ? 1 : -1)];
  // Hugged to the chest, then dipped before it's thrown.
  const dip = f > 0 || (a.t ?? -1) < 0 ? 0 : clamp01((t - turn * (PILLOW.hold + flight) - PILLOW.hold) / PILLOW.ready + 1);
  const y = mix(thrower.feet, catcher.feet, f) - 118 + 16 * Math.sin(dip * Math.PI) - PILLOW_RISE * f * (1 - f);
  return { x: mix(thrower.x, catcher.x, f), y, angle: -from * f * Math.PI * 2, from, f };
}

/** How far the wastebasket is from whoever's throwing at it. */
export const TOSS = 330;

export const BALL_RADIUS = 14;

/** How low the flattest throw goes, next to the highest. */
const FLATTEST = 0.35;

/** A paper ball on its way to the basket. f is 0 while it's still in hand. Lob is 1 for a high throw, from a raised hand, and 0 for a flat one. */
export function ballPose(a: Performer, time: number): { x: number; y: number; f: number; windup: number; lob: number } {
  const c = cycle(a, time);
  const high = howHigh(a, time, FLATTEST);
  const rise = 1250 * high;
  const lob = (high - FLATTEST) / (1 - FLATTEST);
  const flight = airTime(rise);
  const hold = a.period - flight - 0.05;
  // High enough to fly under, and slow enough to see coming.
  const f = clamp01((c - hold) / flight);
  return { x: a.x - 52 - (TOSS - 52) * f, y: mix(a.y - mix(52, 104, lob), FLOOR - 58, f) - rise * f * (1 - f), f, windup: clamp01(c / hold), lob };
}

export const DRYER_REACH = 340;

/** The dryer, and the direction it blows: 0 is straight up, more is back the way you came. It goes through their hair first. */
export function dryerPose(a: Performer, time: number): { x: number; y: number; aim: number } {
  return { x: a.x + 84, y: a.y - 68, aim: 1.2 + 0.25 * Math.sin((time / a.period + a.phase) * Math.PI * 2) };
}

/** The book a cat is pushing off its shelf. f goes from 0 to 1 as it falls. there is how far it has faded in, and landed how much is left of the one before. */
export function catBookPose(a: Performer, time: number): { x: number; y: number; angle: number; f: number; push: number; there: number; landed: number } {
  const c = cycle(a, time);
  const drop = fallTime(FLOOR - a.y);
  const hold = a.period - drop;
  const push = clamp01(c / hold);
  const f = clamp01((c - hold) / drop);
  const x = a.x - 66 - 50 * push * push - 26 * f;
  return { x, y: a.y - 9 + (FLOOR - a.y) * f * f, angle: -f * Math.PI * 2, f, push, there: clamp01(c / 0.25), landed: clamp01((0.6 - c) / 0.3) };
}

export const CUCKOO_RADIUS = 20;
const CUCKOO_WARNING = 0.7;

/** How far a cuckoo has sprung out of its clock, and how close it is to doing so. */
export function cuckooPose(a: Performer, time: number): { y: number; out: number; warning: number } {
  const c = cycle(a, time);
  const t = c - CUCKOO_WARNING;
  // Out in a flash with a bit of a bounce, then slowly back in.
  let out = 0;
  if (t > 0 && t < 0.12) out = t / 0.12;
  else if (t >= 0.12 && t < 0.75) out = 1 + 0.14 * Math.sin((t - 0.12) * 28) * Math.exp((0.12 - t) * 6);
  else if (t >= 0.75) out = clamp01(1 - (t - 0.75) / 0.3);
  return { y: a.y + 26 - out * 125, out, warning: t < 0 ? c / CUCKOO_WARNING : 0 };
}

export const PLATE_RADIUS = 44;

/** From an athlete's chest to their feet, tucked up behind them on the bar. */
export const TUCKED = 148;

/** How far through a lift they are, 0 to 1, and the height of the barbell or their chest. */
export function performerPose(a: Performer, time: number): { u: number; y: number } {
  const wave = 0.5 - 0.5 * Math.cos((time / a.period + a.phase) * Math.PI * 2);
  // Lingers at the top and bottom.
  const u = ease(wave);
  if (a.kind === 'bench') return { u, y: a.y - mix(74, 158, u) };
  if (a.kind === 'jumper') {
    // Feet: a quick hop up, and down again. Never so high that there's no way over.
    const c = ((((time / a.period + a.phase) % 1) + 1) % 1) * a.period;
    const air = airTime(JUMP * 4);
    const rest = a.period - air;
    // Sinks into the bed as it gives, then up again.
    if (c < rest) return { u: 0, y: a.y + Math.max(0, bedGive(c)) };
    const hop = (c - rest) / air;
    return { u: 4 * hop * (1 - hop), y: a.y - JUMP * 4 * hop * (1 - hop) };
  }
  // Stays well above their head, so there's always a way between.
  if (a.kind === 'painter') return { u, y: mix(258, 206, u) };
  // High enough at the top for their chin to clear the bar.
  if (a.kind === 'chinups') return { u, y: a.y + mix(140, 56, u) };
  return { u, y: a.y };
}
