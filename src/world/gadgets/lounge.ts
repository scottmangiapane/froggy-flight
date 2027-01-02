import type { Plane } from '../../flight/plane.ts';
import { clamp, clamp01, ease, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { CEILING, FLOOR } from '../space.ts';
import { beat, disc, type Gadget, person, type Rules, type Shape } from './gadget.ts';

/** How everything that moves in living rooms and bedrooms behaves. */

/** Either end of a goldfish's leap. */
export const BOWL = { apart: 135, radius: 42 };

export function fishPose(g: Gadget, time: number): { x: number; y: number; angle: number; f: number; from: -1 | 1; swim: number } {
  const b = beat(g, time) * 2;
  const from = b < 1 ? -1 : 1;
  const u = b % 1;
  // About as long in the bowl as out of it, which is time to slip by.
  const dip = 1 - airTime(g.size * 4) / (g.period / 2);
  const f = clamp01((u - dip) / (1 - dip));
  const start = g.y - 40;
  const slope = -g.size * 4 * (1 - 2 * f);
  return {
    x: g.x + from * -1 * BOWL.apart * (2 * f - 1),
    y: start - g.size * 4 * f * (1 - f),
    angle: Math.atan2(slope, BOWL.apart * 2),
    f,
    from,
    swim: u < dip ? u / dip : 0,
  };
}

/** A cat in a box on a post. It takes a swipe as you arrive, then turns round and takes another from behind. */
export const TREE = { half: 58, box: 92, reach: 114 };

const SWIPE = { notice: 270, wait: 0.42, again: 0.24, out: 0.1, hold: 0.1, back: 0.25 };

/** How long it wriggles first. It's quicker the second time. */
const wriggle = (g: Gadget) => (g.side === 1 ? SWIPE.again : SWIPE.wait);

/**
 * How far its paw is out, from 0 to 1, and where the paw and its head are. It hides until it has noticed you, leans out a little as it gets ready,
 * and a little further as it swipes. Much further and it looked like a worm. It's back inside before it turns round.
 */
export function treePose(g: Gadget): { out: number; wiggle: number; x: number; y: number; holeY: number; headX: number; headY: number } {
  const holeY = FLOOR - g.size + TREE.box / 2;
  const t = g.t - wriggle(g);
  const out = g.t < 0 || t < 0 ? 0 : t < SWIPE.out ? ease(t / SWIPE.out) : ease(clamp01(1 - (t - SWIPE.out - SWIPE.hold) / SWIPE.back));
  const aim = g.aim ?? -0.8;
  const side = g.side ?? 1;
  const [cos, sin] = [Math.cos(aim), Math.sin(aim)];
  const wiggle = g.t >= 0 && t < 0 ? g.t / wriggle(g) : 0;
  // Which way it'll swipe isn't settled while it leans, so that's always the same.
  const lean = (g.t < 0 ? 0 : t < 0 ? ease(wiggle) : t < SWIPE.out ? 1 : out) * (1 - out);
  return {
    out, wiggle, x: g.x + cos * TREE.reach * out, y: holeY + sin * TREE.reach * out, holeY,
    // Above its arm, or behind it if that's straight up.
    headX: g.x + side * 24 * lean + (cos * 38 + side * sin * 18) * out,
    headY: holeY - 7 * lean + (sin * 38 - side * cos * 18) * out,
  };
}

/** Goes for where the plane's heading, first in front of the tree and then behind it. */
function stepTree(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < 0 && plane.x > g.x - SWIPE.notice) {
    g.t = 0;
    g.side = -1;
  }
  if (g.side === -1 && g.t > SWIPE.wait + SWIPE.out + SWIPE.hold + SWIPE.back && plane.x > g.x - 25) {
    g.t = 0;
    g.side = 1;
  }
  const wait = wriggle(g);
  if (g.t < wait || g.t - dt >= wait) return;
  const { holeY } = treePose(g);
  const x = plane.x + Math.cos(plane.angle) * plane.speed * SWIPE.out * 0.5;
  const y = plane.y - Math.sin(plane.angle) * plane.speed * SWIPE.out * 0.5;
  // Up and to this side only, as the box is in the way of the rest.
  const side = g.side ?? 1;
  const up = clamp(Math.atan2(y - holeY, Math.max(1, (x - g.x) * side)), -1.5, 0.2);
  g.aim = side === 1 ? up : Math.PI - up;
}

/** A pool table, measured back from whoever's playing: its ends, and where the cue ball sits. */
export const POOL = { from: 345, to: 55, spot: 165, height: 112, ball: 13 };

/** Seconds spent pulling the cue right back, then from the miscue to where the ball meets the plane. */
// At 0.72, dodging low at full speed left no way over the player.
const MISCUE = { ready: 0.5, rise: 0.84 };

/** Draw is how far back the cue is. F is 0 until the ball's hit, 1 as it lands, and more as it bounces off. */
export function poolPose(g: Gadget, time: number): { x: number; y: number; f: number; draw: number } {
  const rest = FLOOR - POOL.height - POOL.ball;
  const spot = g.x - POOL.spot;
  // Little practice strokes, until there's a plane to be put off by.
  if (g.t < 0) return { x: spot, y: rest, f: 0, draw: 9 - 9 * Math.cos((time + g.phase * 9) * 6) };
  const t = g.t - MISCUE.ready;
  if (t < 0 || !g.shot) {
    const u = clamp01(g.t / MISCUE.ready);
    return { x: spot, y: rest, f: 0, draw: u < 0.9 ? mix(9, 46, ease(u / 0.9)) : mix(46, -8, (u - 0.9) / 0.1) };
  }
  const { speed, lift } = g.shot;
  const floor = FLOOR - POOL.ball;
  const lands = (lift + Math.sqrt(lift ** 2 + 2 * FALL * (floor - rest))) / FALL;
  const f = t / lands;
  const x = spot + speed * t;
  if (f <= 1) return { x, y: rest - lift * t + (FALL / 2) * t * t, f, draw: -8 };
  const u = t - lands;
  return { x, y: floor - Math.max(0, 260 * u - (FALL / 2) * u * u), f, draw: -8 };
}

/** Hits the ball to wherever the plane is heading, so carrying on the same way is the one thing that won't do. */
function stepPool(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < MISCUE.ready || g.t - dt >= MISCUE.ready) return;
  const x = plane.x + Math.cos(plane.angle) * plane.speed * MISCUE.rise;
  const y = clamp(plane.y - Math.sin(plane.angle) * plane.speed * 0.3, CEILING + 60, FLOOR - 230);
  g.shot = {
    speed: clamp((x - g.x + POOL.spot) / MISCUE.rise, -900, -170),
    lift: (FLOOR - POOL.height - POOL.ball - y) / MISCUE.rise + (FALL / 2) * MISCUE.rise,
  };
}

/** Sheep, one after another, over a sleeping head. there fades at both ends. */
export function sheepPoses(g: Gadget, time: number): { x: number; y: number; angle: number; there: number }[] {
  const b = beat(g, time);
  return [0, 0.5].map((offset) => {
    const f = clamp01(((b + offset) % 1) / 0.78);
    return {
      x: g.x + 215 - 430 * f,
      y: g.y - g.size * 4 * f * (1 - f),
      angle: 0.55 * (1 - 2 * f),
      there: f <= 0 || f >= 1 ? 0 : Math.min(1, f / 0.12, (1 - f) / 0.12),
    };
  });
}

/** Around the house. */
export const LOUNGE_RULES = {
  fish: {
    scary: true,
    shapes(g, time) {
      const pose = fishPose(g, time);
      const bowls: Shape[] = [-1, 1].flatMap((side): Shape[] => {
        const x = g.x + side * BOWL.apart;
        return [disc(x, g.y - BOWL.radius + 4, BOWL.radius), [x - 46, g.y + 8, x + 46, g.y + 8, 8], [x, g.y + 34, x, FLOOR - 34, 34]];
      });
      return pose.f > 0 && pose.f < 1 ? [...bowls, disc(pose.x, pose.y, 16)] : bowls;
    },
  },
  cattree: {
    scary: true,
    shapes(g) {
      const { out, wiggle, x, y, holeY, headX, headY } = treePose(g);
      return [
        [g.x - TREE.half + 24, holeY - 22, g.x + TREE.half - 24, holeY - 22, 24], [g.x - TREE.half + 24, holeY + 22, g.x + TREE.half - 24, holeY + 22, 24],
        [g.x, holeY + 40, g.x, FLOOR - 10, 17], [g.x - 50, FLOOR - 10, g.x + 50, FLOOR - 10, 10],
        ...(out > 0.1 ? [[g.x, holeY, x, y, 11] as Shape] : []),
        ...(out > 0 || wiggle > 0 ? [[g.x, holeY, headX, headY, 20] as Shape] : []),
      ];
    },
    step: stepTree,
  },
  pool: {
    notices: 790,
    scary: true,
    shapes(g, time) {
      const ball = poolPose(g, time);
      const [a, b] = [g.x - POOL.from, g.x - POOL.to];
      const top = FLOOR - POOL.height;
      return [
        ...person(g.x, g.y), [a + 16, top + 16, b - 16, top + 16, 16], [a + 46, FLOOR - 38, b - 46, FLOOR - 38, 36],
        ...(ball.f < 1.2 ? [disc(ball.x, ball.y, POOL.ball)] : []),
      ];
    },
    step: stepPool,
  },
  sheep: {
    scary: true,
    shapes: (g, time) => sheepPoses(g, time).flatMap((s): Shape[] => (s.there > 0.7 ? [[s.x - 14, s.y, s.x + 14, s.y, 21]] : [])),
  },
} satisfies Partial<Rules>;
