import type { Plane } from '../../flight/plane.ts';
import { clamp, clamp01, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { CEILING, FLOOR } from '../space.ts';
import { child, disc, type Gadget, type Rules, type Serve, type Shape, type Spot } from './gadget.ts';

/** Things that never go the same way twice: how they behave. */

const roll = (g: Gadget, i: number): number => g.rolls![i % g.rolls!.length]!;

/** A tennis ball machine. Up is the height of the barrel's hinge, and holds how long it keeps still before it fires, so there's time to move. */
export const SERVER = { up: 122, barrel: 66, ball: 13, speed: 560, holds: 0.32, stops: 300, tips: 1300 };

/** The most lift that keeps a ball under the ceiling. */
const MOST_LIFT = Math.sqrt(2 * FALL * (FLOOR - SERVER.up - CEILING - 24));

/** Until it's seen anyone. */
const AT_REST = { speed: SERVER.speed, lift: 380 };

export const serverShot = (g: Gadget) => g.shot ?? AT_REST;

/** From 0 to 1 once it's stopped following the plane and is about to fire. */
export const serverLocked = (g: Gadget): number =>
  g.t < 0 ? 0 : clamp01(((g.t % g.period) - g.period + SERVER.holds) / SERVER.holds);

/** Tips its barrel so that the ball would meet the plane if it carried on as it is, then holds still and fires. */
function stepServer(g: Gadget, plane: Plane, dt: number): void {
  const away = g.x - plane.x;
  if (g.t < 0 || away < SERVER.stops) return;
  const served = g.served ?? [];
  if (Math.floor(g.t / g.period) > Math.floor((g.t - dt) / g.period)) {
    g.served = [...served, { at: g.t, ...serverShot(g) }];
  } else if (serverLocked(g) === 0) {
    const meets = away / (SERVER.speed + Math.cos(plane.angle) * plane.speed);
    const needs = clamp((FLOOR - SERVER.up - plane.y) / meets + (FALL / 2) * meets, 60, MOST_LIFT);
    const { lift } = serverShot(g);
    g.shot = { speed: SERVER.speed, lift: lift + clamp(needs - lift, -SERVER.tips * dt, SERVER.tips * dt) };
  }
}

/** Where a ball is now: in the air, then bouncing away as it fades. */
function serveAt(g: Gadget, { at, speed, lift }: Serve): { x: number; y: number; there: number } {
  const t = g.t - at;
  const drop = SERVER.up - SERVER.ball;
  const lands = (lift + Math.sqrt(lift ** 2 + 2 * FALL * drop)) / FALL;
  const x = g.x - speed * t;
  if (t < lands) return { x, y: FLOOR - SERVER.up - lift * t + (FALL / 2) * t * t, there: 1 };
  const u = t - lands;
  return { x, y: FLOOR - SERVER.ball - Math.max(0, 380 * u - (FALL / 2) * u * u), there: clamp01((0.6 - u) / 0.2) };
}

export const serves = (g: Gadget) => (g.served ?? []).map((s) => serveAt(g, s)).filter((s) => s.there > 0);

/** A toy rocket with a wonky fin. Turns is how long it keeps to each swoop. */
const ROCKET = { fuse: 0.5, turns: 0.54, count: 6, middle: { back: 235, y: 395 }, half: 24, rests: 15 };

/** Where each swoop ends: round and round, but never the same distance or always the same way. */
function swoop(g: Gadget, i: number): Spot {
  if (i <= 0) return [g.x, FLOOR - 42 + i * 120];
  let a = mix(-0.9, 0.5, roll(g, 0));
  let way = roll(g, 1) < 0.5 ? -1 : 1;
  for (let k = 2; k <= i; k++) {
    if (roll(g, k) < 0.35) way = -way;
    a += way * mix(1.2, 2.2, (roll(g, k) * 7) % 1);
  }
  const out = mix(0.6, 1, roll(g, i + 10));
  return [g.x - ROCKET.middle.back + Math.cos(a) * 165 * out, ROCKET.middle.y + Math.sin(a) * 125 * out];
}

/** Smoothly through each of those. */
function flightAt(g: Gadget, u: number): Spot {
  const i = Math.floor(u);
  const f = u - i;
  const [a, b, c, d] = [swoop(g, i - 1), swoop(g, i), swoop(g, i + 1), swoop(g, i + 2)];
  return ([0, 1] as const).map((k) =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)) as Spot;
}

/** Fizzes on its stand, whizzes about, then runs out and drops. Angle is which way its nose points, 0 being right. */
export function rocketPose(g: Gadget): { x: number; y: number; angle: number; fuse: number; turn: number; flying: boolean; spent: boolean } {
  const t = g.t - ROCKET.fuse;
  const stood = { x: g.x, y: FLOOR - 42, angle: -Math.PI / 2, fuse: g.t < 0 ? 0 : clamp01(g.t / ROCKET.fuse), turn: 0, flying: false, spent: false };
  if (t <= 0) return stood;
  const u = Math.min(t / ROCKET.turns, ROCKET.count);
  const [x, y] = flightAt(g, u);
  const [px, py] = flightAt(g, u - 0.02);
  const angle = Math.atan2(y - py, x - px);
  if (u < ROCKET.count) return { x, y, angle, fuse: 1, turn: Math.floor(u), flying: true, spent: false };
  const fallen = t - ROCKET.count * ROCKET.turns;
  const lands = Math.sqrt((2 * (FLOOR - ROCKET.rests - y)) / FALL);
  // Tumbles until it's flat on the floor.
  const f = clamp01(fallen / lands);
  return { x, y: y + (FLOOR - ROCKET.rests - y) * f * f, angle: mix(angle, Math.PI * (angle > 0 ? 3 : -3), f), fuse: 1, turn: ROCKET.count, flying: false, spent: f === 1 };
}

/** Where it's just been, for its smoke. */
export const rocketWas = (g: Gadget, ago: number) => rocketPose({ ...g, t: g.t - ago });

/** A lumpy ball that bounces any old way, and the child who's just lost it. */
export const CRAZY = { ball: 18, hand: 54, slips: 0.3, bounces: 7 };

const DRIBBLE = { high: 92, seconds: 0.55 };

/** Bounced on the spot until the plane turns up. After that, each bounce has a height and direction of its own. */
export function crazyPose(g: Gadget, time: number): { x: number; y: number; bounces: number; there: number; turned: number } {
  const ground = FLOOR - CRAZY.ball;
  const from = g.x - CRAZY.hand;
  let t = g.t - CRAZY.slips;
  if (t < 0) {
    const up = Math.abs(Math.sin((time / DRIBBLE.seconds) * Math.PI)) * DRIBBLE.high;
    return { x: from, y: ground - up * (g.t < 0 ? 1 : 1 - (g.t / CRAZY.slips) ** 2), bounces: -1 - Math.floor(time / DRIBBLE.seconds), there: 1, turned: 0 };
  }
  let x = from;
  for (let i = 0; i < CRAZY.bounces; i++) {
    // Never so high that there's no way over, as it could be anywhere by the time you're there.
    const high = mix(120, 360, roll(g, i));
    const air = airTime(high * 4);
    // Mostly away from whoever dropped it, but now and then back again.
    const along = -mix(-70, 185, roll(g, i + 8));
    const f = t / air;
    // Never back into them.
    const next = Math.min(from, x + along * air);
    if (f < 1) {
      const there = i === CRAZY.bounces - 1 ? clamp01((1 - f) / 0.3) : 1;
      return { x: mix(x, next, f), y: ground - high * 4 * f * (1 - f), bounces: i + 1, there, turned: (x - from) / 30 + f * mix(-7, 7, roll(g, i + 16)) };
    }
    t -= air;
    x = next;
  }
  return { x, y: ground, bounces: CRAZY.bounces, there: 0, turned: 0 };
}

/** How many of its rolls have shown by now. The rest are anyone's guess. */
export const settled = (g: Gadget): number =>
  g.kind === 'rocket' ? Math.max(0, rocketPose(g).turn) + 3 : g.kind === 'crazyball' ? Math.max(0, crazyPose(g, 0).bounces) : 0;

/** Strays. */
export const STRAYS_RULES = {
  server: {
    notices: 1000,
    scary: true,
    shapes(g) {
      const { speed, lift } = serverShot(g);
      const long = SERVER.barrel / Math.hypot(speed, lift);
      const y = FLOOR - SERVER.up;
      return [
        [g.x - speed * long, y - lift * long, g.x, y, 18], [g.x - 12, y + 34, g.x + 12, y + 34, 32], [g.x - 20, FLOOR - 22, g.x + 20, FLOOR - 22, 22],
        ...serves(g).filter((s) => s.there > 0.5).map((s): Shape => disc(s.x, s.y, SERVER.ball)),
      ];
    },
    step: stepServer,
  },
  rocket: {
    notices: 760,
    scary: true,
    shapes(g) {
      const { x, y, angle } = rocketPose(g);
      const [dx, dy] = [Math.cos(angle) * ROCKET.half, Math.sin(angle) * ROCKET.half];
      return [[x - dx, y - dy, x + dx, y + dy, 13], [g.x - 20, FLOOR - 6, g.x + 20, FLOOR - 6, 6]];
    },
  },
  crazyball: {
    notices: 760,
    scary: true,
    shapes(g, time) {
      const { x, y, there } = crazyPose(g, time);
      return [...child(g.x), ...(there > 0.5 ? [disc(x, y, CRAZY.ball)] : [])];
    },
  },
} satisfies Partial<Rules>;
