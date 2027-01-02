import { clamp01, ease, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { FLOOR, howHigh } from '../space.ts';
import { along, beat, type Curve, disc, type Gadget, person, type Rules } from './gadget.ts';

/** People and animals with their hands full: how they behave. */

/** The pancake, going round over the pan. */
export function pancakePose(g: Gadget, time: number): { x: number; y: number; f: number; flick: number } {
  const b = beat(g, time);
  const high = howHigh(g, time, 0.45);
  const toss = 1 - airTime(g.size * high * 4) / g.period;
  const f = clamp01((b - toss) / (1 - toss));
  // The pan dips further for a higher toss.
  return { x: g.x - 98, y: FLOOR - 146 - g.size * high * 4 * f * (1 - f), f, flick: b < toss ? clamp01((b - toss) / 0.2 + 1) * mix(0, 1.8, high) : 0 };
}

/** How far the basket is from the player. */
export const HOOP = 350;

/** Worked out when needed, as FLOOR isn't there yet when this file loads. */
export const rimY = () => FLOOR - 150;

/** The basketball: bounced on the spot, then thrown. f is 0 until it leaves their hands, and past 1 as it drops out of the net. */
export function hoopsPose(g: Gadget, time: number): { x: number; y: number; f: number; there: number } {
  const c = beat(g, time) * g.period;
  // One ball fades out by the hoop as the next fades in, by the player.
  const there = Math.min(1, c / 0.2, (g.period - c) / 0.2);
  const flight = airTime(1020);
  const hold = g.period - flight - 0.6;
  if (c < hold) {
    // Dribbles, then brings it up to throw.
    const up = clamp01((c - hold + 0.35) / 0.35);
    const bounce = Math.abs(Math.sin((c / 0.36) * Math.PI));
    return { x: g.x - 50, y: mix(FLOOR - 20 - bounce * 120, g.y - 112, ease(up)), f: 0, there };
  }
  const f = (c - hold) / flight;
  if (f <= 1) return { x: g.x - 50 - (HOOP - 50) * f, y: mix(g.y - 112, rimY() - 12, f) - 1020 * f * (1 - f), f, there };
  return { x: g.x - HOOP, y: Math.min(FLOOR - 20, rimY() - 12 + (FALL / 2) * ((f - 1) * flight) ** 2 + 120 * (f - 1)), f, there };
}

/** Height of the middle of a skipping rope, and of the feet hopping over it. */
export function skipPose(g: Gadget, time: number): { rope: number; hop: number; front: boolean } {
  const a = beat(g, time) * Math.PI * 2;
  const hop = 34 * Math.max(0, -Math.cos(a)) ** 0.7;
  const middle = FLOOR - 150;
  return { rope: middle - Math.cos(a) * (Math.cos(a) > 0 ? 200 : 146), hop, front: Math.sin(a) > 0 };
}

/** The rope from hand to hand. */
export function skipRope(g: Gadget, time: number): Curve {
  const { rope, hop } = skipPose(g, time);
  const turn = Math.sin(beat(g, time) * Math.PI * 2) * 7;
  const [reach, y] = [66 - turn * 0.4, g.y + 12 - hop + turn];
  const c = (8 * rope - 2 * y) / 6;
  return [[g.x - reach, y], [g.x - 92, c], [g.x + 92, c], [g.x + reach, y]];
}

/** People busy cooking or keeping fit. */
export const BUSY_RULES = {
  chef: {
    scary: true,
    shapes(g, time) {
      const { x, y } = pancakePose(g, time);
      return [...person(g.x, g.y), [g.x, g.y - 130, g.x, g.y - 150, 24], [x - 12, y, x + 12, y, 9], [x - 30, FLOOR - 133, x + 30, FLOOR - 133, 7]];
    },
  },
  skipper: {
    scary: true,
    shapes(g, time) {
      const { hop } = skipPose(g, time);
      return [...person(g.x, g.y - hop, FLOOR - hop), ...along(skipRope(g, time), 0.15, 0.85, 4)];
    },
  },
  hoops: {
    scary: true,
    shapes(g, time) {
      const ball = hoopsPose(g, time);
      const rim = rimY();
      return [
        ...person(g.x, g.y), ...(ball.there > 0.5 ? [disc(ball.x, ball.y, 19)] : []),
        [g.x - HOOP - 34, rim, g.x - HOOP - 34, rim - 56, 6], [g.x - HOOP - 46, rim - 20, g.x - HOOP - 46, FLOOR, 7],
        disc(g.x - HOOP + 30, rim, 4),
      ];
    },
  },
} satisfies Partial<Rules>;
