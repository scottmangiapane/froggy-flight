import type { Plane } from '../flight/plane.ts';
import { clamp01, ease, mix } from '../maths.ts';
import { FALL } from './fall.ts';
import { FLOOR } from './space.ts';

/** People who grab, and people who wash up. */

/** Someone sitting at a table, or standing or walking about. */
export interface Person {
  x: number;
  /** Chest height: the tabletop, for anyone sitting. */
  y: number;
  standing: boolean;
  /** Whether they grab at the plane, or are too busy with their phone. */
  grabs: boolean;
  /** They walk this far either side of home, until they notice the plane. */
  home: number;
  walk: number;
  phase: number;
  /** Picks skin, hair, style and shirt; see LOOKS. */
  look: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
  /** World time they last got a fright, or -1. */
  startledAt: number;
  /** Where they grab, fixed when the arm shoots out. */
  targetX: number;
  targetY: number;
}

/** Someone washing up, who fumbles a plate when the plane gets close. */
export interface Dishwasher {
  x: number;
  /** Chest height. */
  y: number;
  /** See LOOKS. */
  look: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
}

export const PERSON_NOTICE = 340;
export const WALK_RATE = 1.1;
const PERSON_REACH = 160;
export const PERSON_WINDUP = 0.5;
const PERSON_LUNGE = 0.22;
const PERSON_HOLD = 0.14;
const PERSON_RETURN = 0.45;

interface PersonPose {
  handX: number;
  handY: number;
  phase: 'rest' | 'windup' | 'grab' | 'return';
  /** How far the fingers are spread: 0 is a closed hand. */
  open: number;
}

export function personPose(p: Person): PersonPose {
  const rest = p.standing
    ? p.grabs
      ? { x: p.x - 42, y: p.y + 48 }
      : { x: p.x - 50, y: p.y - 34 }
    : { x: p.x - 36, y: p.y - 8 };
  const back = { x: p.x - 64, y: p.y - 92 };
  const blend = (a: { x: number; y: number }, b: { x: number; y: number }, u: number) => {
    const eased = ease(u);
    return { handX: mix(a.x, b.x, eased), handY: mix(a.y, b.y, eased) };
  };
  const target = { x: p.targetX, y: p.targetY };
  let t = p.t;
  if (t < 0) return { handX: rest.x, handY: rest.y, phase: 'rest', open: 0 };
  if (t < PERSON_WINDUP) return { ...blend(rest, back, t / PERSON_WINDUP), phase: 'windup', open: t / PERSON_WINDUP };
  t -= PERSON_WINDUP;
  if (t < PERSON_LUNGE) return { ...blend(back, target, t / PERSON_LUNGE), phase: 'grab', open: 1 };
  t -= PERSON_LUNGE;
  if (t < PERSON_HOLD) return { handX: target.x, handY: target.y, phase: 'grab', open: 1 };
  t -= PERSON_HOLD;
  const u = clamp01(t / PERSON_RETURN);
  return { ...blend(target, rest, u), phase: 'return', open: 1 - u };
}

/** Aims where the plane is heading, as far as the arm reaches. */
export function aim(p: Person, plane: Plane): void {
  const shoulderY = p.y - 30;
  const lead = PERSON_LUNGE + 0.04;
  const dx = plane.x + Math.cos(plane.angle) * plane.speed * lead - p.x;
  const dy = plane.y - Math.sin(plane.angle) * plane.speed * lead - shoulderY;
  const shrink = Math.min(1, PERSON_REACH / Math.hypot(dx, dy));
  p.targetX = p.x + dx * shrink;
  p.targetY = Math.min(p.y - 20, shoulderY + dy * shrink);
}

/** Makes someone gasp. Only for show: it doesn't change where they grab. */
export function startle(p: Person, time: number): void {
  // A phone can only be dropped once.
  if (p.grabs || p.startledAt < 0) p.startledAt = time;
}

/** Whether they've dropped their phone. They stop where they are, and stand looking down at it. */
export const lostPhone = (p: Person): boolean => !p.grabs && p.startledAt >= 0;

export const DISH_NOTICE = 460;
const FUMBLE_SECONDS = 0.35;
const DISH_THROW = 820;

/** The plate a dishwasher is holding, throwing in fright, or has smashed on the floor. */
export function dishPose(p: Dishwasher): { x: number; y: number; angle: number; phase: 'held' | 'air' | 'smashed'; since: number } {
  const x = p.x - 46;
  const y = p.y + 34;
  if (p.t < FUMBLE_SECONDS) {
    const wobble = p.t < 0 ? 0 : Math.sin(p.t * 40) * 0.3;
    return { x, y, angle: wobble, phase: 'held', since: 0 };
  }
  const t = p.t - FUMBLE_SECONDS;
  const at = y - DISH_THROW * t + (FALL / 2) * t * t;
  // Solves the same arc for when it reaches the floor.
  const landing = (DISH_THROW + Math.sqrt(DISH_THROW ** 2 + 2 * FALL * (FLOOR - 8 - y))) / FALL;
  if (t > landing) return { x: x - 105 * landing, y: FLOOR - 8, angle: 0, phase: 'smashed', since: t - landing };
  return { x: x - 105 * t, y: at, angle: -t * 7, phase: 'air', since: t };
}

export const DISH_RADIUS = 24;
