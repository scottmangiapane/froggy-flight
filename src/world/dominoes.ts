import { clamp01 } from '../maths.ts';
import { FALL } from './fall.ts';
import { FLOOR } from './space.ts';

/** Bookcases that knock each other over. */

/** Someone on a stepladder who loses their balance and knocks over a row of bookcases. */
export interface Domino {
  /** Where they stand, just before the first bookcase. */
  x: number;
  /** Chest height. */
  y: number;
  /** See LOOKS. */
  look: number;
  /** How many bookcases, and how tall they are. */
  count: number;
  height: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
  /** World time they last got a fright, or -9. */
  startledAt: number;
}

export const DOMINO_NOTICE = 500;

/** How long they wobble before the first bookcase goes. */
export const DOMINO_WOBBLE = 0.55;

/** Thickness of each bookcase, and the distance from one to the next. */
export const CASE_WIDTH = 70;

const CASE_STEP = 170;

/** How long each takes to fall, and how soon it hits the next one. */
const CASE_FALL = 0.75;

const CASE_KNOCK = 0.41;

/** How far whoever's up the stepladder is swaying: their ladder about its feet, and them about its top. */
export function dominoSway(o: Domino, time: number): { ladder: number; body: number } {
  const falling = o.t - DOMINO_WOBBLE;
  // Teeters more and more, lunges for the shelf, then slowly gets their balance back.
  let body = Math.sin(time * 1.8) * 0.015;
  if (o.t >= 0 && falling < 0) body = Math.sin(o.t * 21) * 0.13 * (o.t / DOMINO_WOBBLE);
  else if (falling >= 0) body = Math.sin(falling * 11 + 0.6) * 0.17 * Math.exp(-falling * 1.3);
  return { ladder: body * 0.35, body };
}

/** Which way up each bookcase is: the bottom right corner it tips over, and its angle from upright. */
export function dominoPoses(o: Domino): { x: number; angle: number }[] {
  const poses: { x: number; angle: number }[] = [];
  // Backwards, as each can only fall as far as the next one lets it.
  for (let i = o.count - 1; i >= 0; i--) {
    const x = o.x + 75 + i * CASE_STEP + CASE_WIDTH;
    const u = Math.max(0, (o.t - DOMINO_WOBBLE - i * CASE_KNOCK) / CASE_FALL);
    const settle = u < 1 ? 0 : 0.06 * Math.abs(Math.sin((u - 1) * 9)) * Math.exp((1 - u) * 5);
    const free = (Math.PI / 2) * (Math.min(1, u ** 2.2) - settle);
    const next = poses[0];
    poses.unshift({ x, angle: next ? Math.min(free, leaningOn(next.angle, o.height)) : free });
  }
  return poses;
}

/** The furthest a bookcase can tip before it meets the next one, itself at this angle. */
function leaningOn(next: number, height: number): number {
  const gap = CASE_STEP * Math.cos(next) - CASE_WIDTH;
  // Its top corner against the other's side, or its side against the other's bottom corner.
  if (gap > 0) return next + Math.asin(Math.min(1, gap / height));
  return Math.atan2(CASE_STEP - CASE_WIDTH * Math.cos(next), CASE_WIDTH * Math.sin(next));
}

/** Just past the end of the last bookcase, once it has fallen. */
export const dominoEnd = (o: Domino) => o.x + 75 + (o.count - 1) * CASE_STEP + CASE_WIDTH + o.height;

export const BOOK_RADIUS = 15;

/** Books flung from the tops of the bookcases as they go. Landed ones are left out. */
export function flungBooks(o: Domino): { x: number; y: number; angle: number; look: number; there: number }[] {
  const books = [];
  for (let i = 0; i < o.count; i++) {
    const since = o.t - DOMINO_WOBBLE - i * CASE_KNOCK - 0.12;
    if (since < 0) continue;
    const up = 500 + (i % 2) * 100;
    // Lies where it lands for a moment, then fades.
    const lands = (up + Math.sqrt(up ** 2 + 2 * FALL * (o.height + 4))) / FALL;
    const there = clamp01((lands + 0.6 - since) / 0.3);
    if (there === 0) continue;
    const t = Math.min(since, lands);
    const y = FLOOR - o.height - 12 - up * t + (FALL / 2) * t * t;
    books.push({ x: o.x + 100 + i * CASE_STEP + (140 + (i % 3) * 52) * t, y, angle: (t / lands) * Math.PI * (i % 2 ? 4 : 2), look: i, there });
  }
  return books;
}
