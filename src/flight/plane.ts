import { clamp, clamp01 } from '../maths.ts';
import type { Wind } from '../world/space.ts';

/** Paper plane flight. Units are world units and seconds; y points down. */
export interface Plane {
  x: number;
  y: number;
  speed: number;
  /** Radians; positive is nose up. */
  angle: number;
  /** Upward speed currently given by wind. */
  lift: number;
  /** Forward speed currently given by wind. */
  push: number;
  /** Upward speed left over from a bounce. */
  spring: number;
  /** How soaked the paper is, 0 to 1. Wet paper is heavy. */
  wet: number;
  stalled: boolean;
  /** From 1 when a bark hits, down to 0 as the plane steadies. */
  rattled: number;
  /** Seconds since it came to rest on something, or -1 while it's flying. */
  resting: number;
  /** While it rests: whether the button has been let go of since landing, and then pressed. */
  cue: 'held' | 'free' | 'pressed';
}

// The feel of the game lives in these numbers.
const GRAVITY = 300; // Speed gained diving and lost climbing.

const DRAG = 0.0005; // Higher sinks faster and lowers top speed.
const CLIMB_ANGLE = 0.65;
const DIVE_ANGLE = -0.6;

// Held for longer, a dive gets steeper and faster, as with real paper planes.
const STEEP_ANGLE = -0.78;

const STEEPEN_RATE = 0.35;
const PULL_UP_RATE = 3.4; // How quickly the nose answers a press...
const NOSE_DROP_RATE = 2.4; // ...and a release.
const STALL_SPEED = 140;
const RECOVER_SPEED = 215;
const WIND_RESPONSE = 7;
const MAX_SPEED = 620;

// Paper sinks, and much faster when slow, so hovering along level can't last.
const SINK = 14;

const SLOW_SINK = 44;
const SLOW_SPEED = 200;
const WET_SINK = 75;
const SOAK_RATE = 1.5;
const DRY_RATE = 0.3;

/** Rising air dries the paper faster. */
const DRAFT_DRY_RATE = 1.2;

const SPRING_FADE = 2.5;

// A bark rocks the nose up and down, and takes a bite out of the speed.
const RATTLE_SECONDS = 1;

const RATTLE_TURN = 8;
const RATTLE_RATE = 21;
const RATTLE_SPEED = 0.7;

/** Barks can't stall a plane, only leave it close to it. */
const RATTLED_SPEED = 175;

/** Share of a sideways wind that also changes the plane's own speed. */
const WIND_GRIP = 0.6;

/** However strong the headwind, the plane keeps creeping forward. */
const MIN_PROGRESS = 70;

export function createPlane(x: number, y: number): Plane {
  return { x, y, speed: 320, angle: 0.05, lift: 0, push: 0, spring: 0, wet: 0, stalled: false, rattled: 0, resting: -1, cue: 'held' };
}

export function stepPlane(p: Plane, hold: boolean, wind: Wind, dt: number): void {
  if (p.speed < STALL_SPEED) p.stalled = true;
  else if (p.speed > RECOVER_SPEED) p.stalled = false;

  const climbing = hold && !p.stalled;
  const target = climbing ? CLIMB_ANGLE : DIVE_ANGLE;
  const rate = climbing ? PULL_UP_RATE : NOSE_DROP_RATE;
  // A stalled plane needs its height, so its dive stays shallow.
  if (!hold && !p.stalled && p.angle < DIVE_ANGLE + 0.08) p.angle = Math.max(STEEP_ANGLE, p.angle - STEEPEN_RATE * dt);
  else p.angle += (target - p.angle) * (1 - Math.exp(-rate * dt));

  if (p.rattled > 0) {
    p.angle += Math.cos((1 - p.rattled) * RATTLE_SECONDS * RATTLE_RATE) * RATTLE_TURN * p.rattled * dt;
    p.rattled = Math.max(0, p.rattled - dt / RATTLE_SECONDS);
  }

  p.speed += (-GRAVITY * Math.sin(p.angle) - DRAG * p.speed * p.speed) * dt;
  p.speed += p.push * WIND_GRIP * dt;
  p.speed = clamp(p.speed, 110, MAX_SPEED);
  const response = 1 - Math.exp(-WIND_RESPONSE * dt);
  p.lift += (wind.up - p.lift) * response;
  p.push += (wind.push - p.push) * response;

  const drying = wind.up > 150 ? DRAFT_DRY_RATE : DRY_RATE;
  p.wet = clamp01(p.wet + (wind.rain * SOAK_RATE - drying) * dt);

  p.x += Math.max(MIN_PROGRESS, Math.cos(p.angle) * p.speed + p.push) * dt;
  const sink = SINK + WET_SINK * p.wet + SLOW_SINK * (SLOW_SPEED / p.speed) ** 2;
  p.y -= (Math.sin(p.angle) * p.speed + p.lift + p.spring - sink) * dt;
  p.spring *= Math.exp(-SPRING_FADE * dt);
}

/** Hit by a loud noise. Another can't add to it until the plane is nearly steady. */
export function rattlePlane(p: Plane): void {
  if (p.rattled > 0.25) return;
  p.rattled = 1;
  p.speed = Math.min(p.speed, Math.max(RATTLED_SPEED, p.speed * RATTLE_SPEED));
}

/** Any steeper than this isn't a gentle landing. */
const GENTLE_ANGLE = -0.5;

/** The least time to spend on the ground: whoever's there has a welcome ready. */
const WELCOME_SECONDS = 1.3;

export const isGentle = (p: Plane): boolean => p.angle > GENTLE_ANGLE;

/** Touches down softly. */
export function landPlane(p: Plane): void {
  Object.assign(p, { resting: 0, cue: 'held', lift: 0, push: 0, spring: 0, stalled: false, rattled: 0 });
}

/** Slides to a stop, no further than `end`, then waits for a fresh press. Returns whether it's off again. */
export function restPlane(p: Plane, hold: boolean, dt: number, top: number, end: number): boolean {
  p.resting += dt;
  if (p.cue === 'held' && !hold) p.cue = 'free';
  else if (p.cue === 'free' && hold) p.cue = 'pressed';
  p.speed *= Math.exp(-6 * dt);
  p.x = Math.max(p.x, Math.min(end, p.x + p.speed * dt));
  const settle = 1 - Math.exp(-10 * dt);
  p.y += (top - p.y) * settle;
  p.angle -= p.angle * settle;
  if (p.cue !== 'pressed' || p.resting < WELCOME_SECONDS) return false;
  // As good a start as a bounce from a dive.
  Object.assign(p, { resting: -1, spring: 440, angle: 0.55, speed: 390 });
  return true;
}

/** Bounces off something soft. Steeper, faster dives go higher. */
export function bouncePlane(p: Plane, power: number): void {
  const impact = Math.max(0, -Math.sin(p.angle) * p.speed);
  p.spring = (150 + impact) * power;
  p.angle = clamp(-p.angle * 1.2 + 0.2, 0.5, 0.95);
  p.speed = clamp(p.speed + 30, 350, MAX_SPEED);
  p.lift = Math.max(0, p.lift);
  p.stalled = false;
}
