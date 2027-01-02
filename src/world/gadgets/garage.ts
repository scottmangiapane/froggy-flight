import { clamp, clamp01, ease, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { CEILING, FLOOR, ROLLS, turnOf } from '../space.ts';
import { beat, child, disc, type Gadget, type Rules, type Shape, type Spot } from './gadget.ts';

/** How everything that moves in the garage behaves. */

/** Seconds an alarm goes on for, once someone's landed on the car. */
export const ALARM_SECONDS = 3.6;

/** Whether its lights are on, as they flash. */
export const alarmOn = (g: Gadget, time: number): boolean =>
  time - g.startledAt < ALARM_SECONDS && ((time - g.startledAt) * 2.4) % 1 < 0.55;

export const WHEEL = 47;

/** Seconds a motorbike revs for as you come near, and rides at you for, and how fast. */
const RIDE = { rev: 0.5, seconds: 1.25, speed: 250 };

/**
 * Someone on a motorbike: tucked down as it ticks over, then hanging back off the bars as they pull a wheelie.
 * Everything's as if it faced right, though it's really turned to face you.
 */
export function bikePose(g: Gadget, time: number) {
  // Revving first, so it's no surprise.
  const revving = g.t >= 0 && g.t < RIDE.rev;
  const t = Math.max(0, g.t - RIDE.rev);
  const [riding, slowing] = [Math.min(t, RIDE.seconds), clamp(t - RIDE.seconds, 0, 0.5)];
  const up = ease(clamp01(riding / 0.3)) * (1 - ease(clamp01(slowing / 0.35)));
  /** How far it's ridden, getting up to speed and then braking. */
  const along = RIDE.speed * ((riding < 0.3 ? (riding * riding) / 0.6 : riding - 0.15) + slowing - slowing * slowing);
  const angle = up * (0.9 + Math.sin(time * 5) * 0.05);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const shake = Math.sin(time * 60) * (revving ? 2 : 0.8);
  /** A point on the bike, so far ahead of its back wheel and above it. */
  const on = (ahead: number, above: number): Spot =>
    [g.x + along + ahead * cos - above * sin, FLOOR - WHEEL - ahead * sin - above * cos + (above > 0 ? shake : 0)];
  const from = ([x, y]: Spot, dx: number, dy: number): Spot => [x + dx, y - dy];
  const hip = from(on(40, 84), 4 * up, 12 * up);
  const shoulder = from(hip, mix(48, -24, up), mix(52, 71, up));
  const head = from(shoulder, mix(22, 5, up), mix(30, 37, up));
  return { up, revving, along, angle, on, hip, shoulder, head, front: on(205, 0), bar: on(146, 101), peg: on(74, 8) };
}

/** A tyre being pumped up until it gets away. */
export const TYRE = {
  radius: 46,
  pump: 1.3,
  hops: 3,
  /** The fastest it goes along. Each hop has its own speed and height. */
  speed: 190,
  /** Where it's pumped up, from the child doing it. */
  from: -90,
  /** A whole turn, with hops this high. */
  cycle: (height: number): number => TYRE.pump + TYRE.hops * airTime(height * 4) + 0.5,
};

/** Full is how pumped up it is, there how solid. Height and spin are for while it's bouncing. */
export function tyrePose(g: Gadget, time: number): { x: number; y: number; r: number; full: number; there: number; hop: number; spin: number } {
  const t = beat(g, time) * g.period;
  const full = clamp01(t / TYRE.pump);
  // It gets there in jerks, one for each push.
  const r = TYRE.radius * mix(0.55, 1, (Math.floor(full * 5) + ease(clamp01((full * 5) % 1))) / 5);
  const rest = { x: g.x + TYRE.from, y: FLOOR - r, r, full, there: clamp01(t / 0.35), hop: 0, spin: 0 };
  if (t < TYRE.pump) return rest;
  let left = t - TYRE.pump;
  let { x } = rest;
  // It's pumped up so hard that no two bounces are alike.
  const first = turnOf(g, time);
  const roll = (i: number) => g.rolls?.[(first + i) % ROLLS] ?? 1;
  for (let hop = 0; hop < TYRE.hops; hop++) {
    const high = g.size * mix(0.4, 1, roll(hop * 2));
    const speed = TYRE.speed * mix(0.45, 1, roll(hop * 2 + 1));
    const air = airTime(high * 4);
    if (left < air) {
      const f = left / air;
      x -= speed * left;
      return { ...rest, x, y: rest.y - high * 4 * f * (1 - f), spin: (x - rest.x) / TYRE.radius, hop: hop + 1, there: 1 };
    }
    x -= speed * air;
    left -= air;
  }
  // Rolls away once it's run out of bounce.
  x -= TYRE.speed * 0.6 * left;
  return { ...rest, x, spin: (x - rest.x) / TYRE.radius, hop: TYRE.hops + 1, there: clamp01(1 - left / 0.35) };
}

/** How far an engine on a chain is swinging. */
export const engineAngle = (g: Gadget, time: number): number => Math.sin(beat(g, time) * Math.PI * 2) * 0.27;

/** Half its width, and its height. */
export const ENGINE = { half: 50, height: 88 };

/** A bicycle slung from the ceiling: how far apart its wheels are, each side of its middle, and how big. */
export const BICYCLE = { apart: 83, radius: 55 };

/** Everything solid about a bicycle this big, with its wheels' hubs at this height. */
const bicycleShapes = (x: number, hub: number, size = 1): Shape[] => {
  const at = (dx: number, dy: number): Spot => [x + dx * size, hub + dy * size];
  const { apart, radius } = BICYCLE;
  return [
    disc(...at(-apart, 0), radius * size), disc(...at(apart, 0), radius * size), [...at(-44, -32), ...at(50, -32), 32 * size],
    // Its pedals.
    [...at(-30, 35), ...at(18, 35), 5 * size],
    [...at(-59, -89), ...at(-27, -89), 7 * size], [...at(54, -89), ...at(54, -58), 7 * size],
  ];
};

/** Where the child's bike is, next to the grown-up's, and how much smaller. */
export const SMALL_BIKE = { along: 250, size: 0.7 };

/** A game of ping pong: half the table and how high it is, where the players stand, and where they hit the ball. */
export const PING_PONG = { half: 156, table: 112, player: 230, hitX: 168, hitUp: 272, ball: 11, paddle: 21 };

/** Seconds for each part of a lob this high above the floor: up, down to the table, then up again to be hit. */
function lobTimes(size: number): [up: number, down: number, again: number] {
  const { table, hitUp, ball } = PING_PONG;
  const drop = (height: number) => airTime(height * 4) / 2;
  return [drop(size - hitUp), drop(size - table - ball), drop(hitUp - table - ball)];
}

/** Seconds for the ball to go there and back. */
export const rallyTime = (size: number): number => 2 * lobTimes(size).reduce((a, b) => a + b);

/** Where the ball is, how many times it's been hit or bounced, and each player's paddle, left then right. */
export function pingPong(g: Gadget, time: number): { x: number; y: number; knocks: number; paddles: [Spot, Spot] } {
  const { half, table, hitX, hitUp, ball } = PING_PONG;
  const [up, down, again] = lobTimes(g.size);
  const lob = g.period / 2;
  const at = (time / g.period + g.phase) * 2;
  const way = Math.floor(at) % 2 ? -1 : 1;
  const t = (at % 1) * lob;
  const bounced = t > up + down;
  const land = half * 0.6;
  // Highest at the top of the lob, and again just as it's hit.
  const fallen = bounced ? t - lob : t - up;
  const x = bounced ? mix(land, hitX, (t - up - down) / again) : mix(-hitX, land, t / (up + down));
  const y = FLOOR - (bounced ? hitUp : g.size) + (FALL / 2) * fallen * fallen;
  const paddle = (side: 1 | -1): Spot => {
    const since = way === -side ? t : t + lob;
    const until = g.period - since;
    const [ready, hit, high] = [[hitX - 18, 208], [hitX, hitUp], [hitX - 6, 326]] as const;
    const between = (a: readonly [number, number], b: readonly [number, number], u: number): Spot =>
      [g.x + side * mix(a[0], b[0], u), FLOOR - mix(a[1], b[1], u)];
    if (until < 0.18) return between(ready, hit, ease(1 - until / 0.18));
    if (since < 0.12) return between(hit, high, since / 0.12);
    return between(high, ready, ease(clamp01((since - 0.35) / 0.4)));
  };
  return { x: g.x + way * x, y: Math.min(y, FLOOR - table - ball), knocks: Math.floor(at) * 2 + (bounced ? 1 : 0), paddles: [paddle(-1), paddle(1)] };
}

/** The bottom edge of a door as it rolls down. */
export const shutterY = (g: Gadget): number => g.y + 24 + (g.size - 24) * clamp01((g.t - 0.35) / g.period);

/** Vehicles and things to do. */
export const GARAGE_RULES = {
  car: {
    // Only what's on the roof is soft.
    shapes: (g) => [
      [g.x - 265, FLOOR - 116, g.x + 261, FLOOR - 116, 33], [g.x - 263, FLOOR - 72, g.x + 259, FLOOR - 72, 34],
      [g.x - 52, FLOOR - 217, g.x + 230, FLOOR - 217, 31], [g.x - 88, FLOOR - 176, g.x + 246, FLOOR - 176, 30],
      // Its wheels.
      disc(g.x - 186, FLOOR - 49, 48), disc(g.x + 192, FLOOR - 49, 48),
    ],
  },
  motorbike: {
    notices: 800,
    scary: true,
    shapes(g, time) {
      const { on, hip, shoulder, head, front, bar } = bikePose(g, time);
      return [
        disc(...on(0, 0), WHEEL), disc(...front, WHEEL), [...on(26, 44), ...on(146, 57), 31], [...front, ...bar, 7],
        [...hip, ...shoulder, 22], disc(...head, 27),
        // Their legs, down to the pegs, and the silencer.
        [...hip, ...on(74, 8), 13], [...on(62, 3), ...on(-34, 13), 9],
      ].map(([x0, y0, x1, y1, r]): Shape => [2 * g.x - x0!, y0!, 2 * g.x - x1!, y1!, r!]);
    },
  },
  tyre: {
    scary: true,
    shapes(g, time) {
      const { x, y, r, there } = tyrePose(g, time);
      return [
        ...(there > 0.5 ? [disc(x, y, r)] : []),
        ...child(g.x),
      ];
    },
  },
  engine: {
    scary: true,
    shapes(g, time) {
      const a = engineAngle(g, time);
      const at = (along: number, across: number): Spot =>
        [g.x + Math.sin(a) * along + Math.cos(a) * across, CEILING + Math.cos(a) * along - Math.sin(a) * across];
      return [
        [g.x, CEILING, ...at(g.size, 0), 5],
        ...[20, ENGINE.height / 2, ENGINE.height - 20].map((dy): Shape => [...at(g.size + dy, -ENGINE.half + 20), ...at(g.size + dy, ENGINE.half - 20), 20]),
      ];
    },
  },
  bicycle: {
    shapes(g) {
      const hub = g.y - BICYCLE.radius;
      return [...bicycleShapes(g.x, hub), [g.x - 43, CEILING, g.x - 43, hub - 86, 4], [g.x + 55, CEILING, g.x + 55, hub - 86, 4]];
    },
  },
  bikes: {
    shapes: (g) => [
      ...bicycleShapes(g.x, FLOOR - BICYCLE.radius),
      ...bicycleShapes(g.x + SMALL_BIKE.along, FLOOR - BICYCLE.radius * SMALL_BIKE.size, SMALL_BIKE.size),
    ],
  },
  pingpong: {
    scary: true,
    shapes(g, time) {
      const { half, table, player, ball, paddle } = PING_PONG;
      const { x, y, paddles } = pingPong(g, time);
      return [
        disc(x, y, ball), [g.x - half + 10, FLOOR - table + 10, g.x + half - 10, FLOOR - table + 10, 10], [g.x, FLOOR - table, g.x, FLOOR - table - 20, 4],
        ...[74, 44, 16].map((up): Shape => [g.x - half + 34, FLOOR - up, g.x + half - 34, FLOOR - up, 16]),
        ...([-1, 1] as const).flatMap((side, i): Shape[] => {
          const px = g.x + side * player;
          return [
            disc(px, FLOOR - 262, 31), [px, FLOOR - 200, px, FLOOR - 118, 33], [px, FLOOR - 105, px, FLOOR - 28, 26],
            disc(...paddles[i]!, paddle), [px - side * 27, FLOOR - 214, ...paddles[i]!, 8],
          ];
        }),
      ];
    },
  },
  repair: {
    shapes: (g) => [
      [g.x - 213, FLOOR - 125, g.x + 213, FLOOR - 125, 57], [g.x - 12, FLOOR - 228, g.x + 46, FLOOR - 228, 52], [g.x - 80, FLOOR - 186, g.x + 114, FLOOR - 186, 42],
      [g.x - 125, FLOOR - 188, g.x - 230, FLOOR - 275, 7], [g.x - 165, FLOOR - 70, g.x - 165, FLOOR, 20],
      // The wheel and its ramp.
      disc(g.x + 185, FLOOR - 74, 48), [g.x + 150, FLOOR - 14, g.x + 220, FLOOR - 14, 14],
      // Their legs, sticking out.
      [g.x + 240, FLOOR - 46, g.x + 309, FLOOR - 46, 23], [g.x + 328, FLOOR - 30, g.x + 328, FLOOR - 60, 8],
    ],
  },
  rollerdoor: {
    notices: 980,
    scary: true,
    shapes: (g) => [[g.x, g.y, g.x, shutterY(g) - 11, 11], [g.x - 37, g.y - 36, g.x - 37, g.y - 14, 20]],
  },
} satisfies Partial<Rules>;
