import { clamp01, ease, mix } from '../maths.ts';
import { type Vacuum, vacuumX } from './machines.ts';
import { CEILING } from './space.ts';

/** Bugs, cats, mice, and the ordinary bird. */

export type BugKind = 'fly' | 'moth' | 'dragonfly' | 'butterfly';

/** Something for the frog to eat. x and y are the middle of its patch. */
export interface Bug {
  kind: BugKind;
  x: number;
  y: number;
  phase: number;
  /** How close the frog must get. */
  reach: number;
  state: 'free' | 'caught' | 'missed';
}

export interface Cat {
  x: number;
  /** Surface the cat sits on. */
  y: number;
  jump: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** Set when the cat is riding a vacuum. */
  ride?: Vacuum;
}

/** Waits on a perch, then flies at the plane's height. */
export interface Bird {
  x: number;
  y: number;
  /** Where it aims, relative to the plane. */
  offset: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** Height it's flying to, fixed at take-off so it can be dodged. */
  targetY: number;
  /** World time it was scared off its perch, or -1. */
  fledAt: number;
}

/** Lives behind the skirting board. Only for show. */
export interface Mouse {
  x: number;
  /** Runs for its hole as the plane comes near, or lies in it, gazing at some cheese. */
  kind: 'nibbler' | 'dreamer';
  /** World time it bolted, or -1. */
  ranAt: number;
}

export const CAT_NOTICE = 340;
const CAT_CROUCH = 0.55;
const CAT_LEAP = 0.95;

/** Where a bug is as it flits about its patch. */
export function bugPose(b: Bug, time: number): { x: number; y: number } {
  const t = time + b.phase;
  switch (b.kind) {
    case 'fly':
      return { x: b.x + Math.sin(t * 5) * 9, y: b.y + Math.sin(t * 7.3) * 10 };
    case 'moth':
      return { x: b.x + Math.cos(t * 2.2) * 92, y: b.y + Math.sin(t * 2.2) * 62 };
    case 'butterfly':
      return { x: b.x + Math.sin(t * 1.3) * 70, y: b.y + Math.sin(t * 2.6) * 34 + Math.sin(t * 9) * 7 };
    case 'dragonfly':
      return { x: b.x + Math.sin(t * 1.9) * 130, y: b.y + Math.sin(t * 3.1) * 36 };
  }
}

export const BIRD_NOTICE = 620;
export const BIRD_WINDUP = 0.5;
const BIRD_SPEED = 290;

interface BirdPose {
  x: number;
  y: number;
  phase: 'perch' | 'flap' | 'fly' | 'flee';
}

export function birdPose(b: Bird, time: number): BirdPose {
  if (b.fledAt >= 0) {
    // Up and away from the plane, faster than it can follow.
    const t = time - b.fledAt;
    const y = Math.max(CEILING + 26, b.y - 260 * t) + Math.sin(t * 9) * 5;
    return { x: b.x + 260 * t + 420 * t * t, y, phase: 'flee' };
  }
  if (b.t < 0) return { x: b.x, y: b.y, phase: 'perch' };
  if (b.t < BIRD_WINDUP) return { x: b.x, y: b.y, phase: 'flap' };
  const t = b.t - BIRD_WINDUP;
  const u = clamp01(t / 0.65);
  return {
    x: b.x - BIRD_SPEED * t,
    y: mix(b.y, b.targetY, ease(u)) + Math.sin(t * 7) * 6 * u,
    phase: 'fly',
  };
}

interface CatPose {
  x: number;
  /** Where its feet are. */
  y: number;
  phase: 'sit' | 'crouch' | 'leap';
  /** Progress through the phase, 0 to 1. */
  u: number;
}

export function catPose(c: Cat, time: number): CatPose {
  const x = c.ride ? vacuumX(c.ride, time) : c.x;
  if (c.t < 0) return { x, y: c.y, phase: 'sit', u: 0 };
  if (c.t < CAT_CROUCH) return { x, y: c.y, phase: 'crouch', u: c.t / CAT_CROUCH };
  const u = (c.t - CAT_CROUCH) / CAT_LEAP;
  const reach = c.ride ? 0 : 30;
  if (u < 1) return { x: x - reach * u, y: c.y - c.jump * 4 * u * (1 - u), phase: 'leap', u };
  return { x: x - reach, y: c.y, phase: 'sit', u: 0 };
}
