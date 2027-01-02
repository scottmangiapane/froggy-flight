import { clamp01, ease, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { CEILING, FLOOR, howHigh } from '../space.ts';
import { beat, child, disc, type Gadget, type Rules, type Shape } from './gadget.ts';

/** How everything that moves in playrooms behaves. */

export const TRAIN = { half: 250, length: 176, height: 48 };

/** The front of the train, which comes out of the right-hand tunnel and leaves by the left. */
export const trainX = (g: Gadget, time: number) =>
  g.x + TRAIN.half - beat(g, time) * (TRAIN.half * 2 + TRAIN.length + 120);

const JACK_WIND = 0.55;

/** Out of its box from 0 to 1, with a wobble. */
export function jackPose(g: Gadget): { x: number; y: number; out: number; winding: number } {
  const t = g.t - JACK_WIND;
  const top = FLOOR - 78;
  if (t <= 0) return { x: g.x, y: top, out: 0, winding: g.t < 0 ? 0 : g.t / JACK_WIND };
  const out = 1 - Math.exp(-t * 14) * Math.cos(t * 17);
  return { x: g.x + Math.sin(t * 7) * 34 * Math.exp(-t * 0.8), y: top - out * g.size, out: Math.min(1, out), winding: 0 };
}

/** How the ornaments on a cot mobile are spaced as it turns. Depth is -1 at the back to 1 at the front. */
export function mobilePoses(g: Gadget, time: number): { x: number; y: number; depth: number }[] {
  return [0, 1, 2, 3].map((i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI) / 2;
    return { x: g.x + Math.sin(a) * 125, y: g.y + (i % 2) * 48, depth: Math.cos(a) };
  });
}

export const CANNON = { reach: 470, ball: 17, hinge: { x: 10, up: 42 }, wheel: 21, prop: 78 };

/** How high its next shot goes. The barrel takes a moment to tip from where it was for the last. */
function cannonHigh(g: Gadget, time: number): number {
  const [now, before] = [time, time - g.period].map((at) => g.size * howHigh(g, at, 0.5)) as [number, number];
  return mix(before, now, ease(clamp01((beat(g, time) * g.period) / 0.4)));
}

/** How far its barrel's tipped up from level: exactly the way its ball sets off. */
export const cannonAim = (g: Gadget, time: number): number =>
  Math.atan2(cannonHigh(g, time) * 4 + CANNON.ball - CANNON.hinge.up, CANNON.reach + CANNON.hinge.x);

/** The ball, in the air or bouncing off across the floor, or null while it's loading. there fades as it goes. */
export function cannonBall(g: Gadget, time: number): { x: number; y: number; f: number; there: number } | null {
  const high = cannonHigh(g, time);
  const flight = airTime(high * 4);
  const c = beat(g, time) * g.period - (g.period - flight - 0.5);
  if (c < 0) return null;
  const f = c / flight;
  const { hinge } = CANNON;
  // From the barrel's hinge, so it's hidden until it's out of the end.
  if (f <= 1) return { x: mix(g.x + hinge.x, g.x - CANNON.reach, f), y: mix(FLOOR - hinge.up, FLOOR - CANNON.ball, f) - high * 4 * f * (1 - f), f, there: 1 };
  const u = c - flight;
  return { x: g.x - CANNON.reach - u * 250, y: FLOOR - CANNON.ball - Math.max(0, 300 * u - (FALL / 2) * u * u), f, there: clamp01((0.5 - u) / 0.15) };
}

/** 0 to 1 as the fuse burns down. */
export const cannonFuse = (g: Gadget, time: number) => clamp01((beat(g, time) * g.period) / (g.period - airTime(cannonHigh(g, time) * 4) - 0.5));

/** How long, and how fast, the child with the drone runs. A little slower than a plane. */
export const KID = { fright: 0.35, seconds: 3, speed: 215 };

export const kidSpeed = (g: Gadget): number =>
  g.kind !== 'drone' ? 0 : KID.speed * clamp01((g.t - KID.fright) / 0.35) * clamp01((KID.fright + KID.seconds - g.t) / 0.35);

/** The drone keeps ahead of whoever's flying it. */
export function dronePose(g: Gadget, time: number): { x: number; y: number; tilt: number } {
  const a = beat(g, time) * Math.PI * 2;
  return { x: g.x + 135 + Math.sin(a) * 75, y: g.y + Math.sin(a * 2) * g.size, tilt: Math.cos(a) * 0.2 };
}

export const balloonPose = (g: Gadget, time: number) => ({
  x: g.x + Math.sin(time * 0.8 + g.phase * 7) * 7,
  y: g.y + Math.sin(time * 1.5 + g.phase * 12) * 13,
});

const floating = (g: Gadget, time: number): Shape[] => {
  if (g.poppedAt >= 0) return [];
  const { x, y } = balloonPose(g, time);
  return [disc(x, y, g.size)];
};

/** Toys. */
export const PLAYROOM_RULES = {
  train: {
    scary: true,
    shapes(g, time) {
      const shapes: Shape[] = [
        [g.x - TRAIN.half - 20, g.y + 8, g.x + TRAIN.half + 20, g.y + 8, 8],
        ...[g.y + 46, FLOOR - 40].map((y): Shape => [g.x - TRAIN.half + 34, y, g.x + TRAIN.half - 34, y, 40]),
        [g.x - TRAIN.half - 14, g.y - 34, g.x - TRAIN.half - 14, g.y - 10, 30],
        [g.x + TRAIN.half + 14, g.y - 34, g.x + TRAIN.half + 14, g.y - 10, 30],
      ];
      const front = trainX(g, time);
      const from = Math.max(front, g.x - TRAIN.half);
      const to = Math.min(front + TRAIN.length, g.x + TRAIN.half);
      if (to - from > 20) shapes.push([from + 20, g.y - 26, Math.max(from + 20, to - 20), g.y - 26, 22]);
      return shapes;
    },
  },
  jackbox: {
    notices: 400,
    scary: true,
    shapes(g) {
      const { x, y, out } = jackPose(g);
      const crate: Shape = [g.x - 12, FLOOR - 36, g.x + 12, FLOOR - 36, 38];
      return out > 0.1 ? [crate, disc(x, y, 32), [g.x, FLOOR - 78, x, y, 11]] : [crate];
    },
  },
  balloon: {
    pops: true,
    shapes: floating,
  },
  bubble: {
    pops: true,
    shapes: floating,
  },
  mobile: {
    scary: true,
    shapes: (g, time) => [[g.x, CEILING, g.x, g.y - 70, 5], ...mobilePoses(g, time).map((o) => disc(o.x, o.y, 21))],
  },
  block: {
    shapes: (g) => [[g.x - 14, g.y - 45, g.x + 14, g.y - 45, 17], [g.x - 14, g.y - 17, g.x + 14, g.y - 17, 17]],
  },
  cannon: {
    scary: true,
    shapes(g, time) {
      const ball = cannonBall(g, time);
      const [x, y, aim] = [g.x + CANNON.hinge.x, FLOOR - CANNON.hinge.up, cannonAim(g, time)];
      return [
        [x - Math.cos(aim) * 68, y - Math.sin(aim) * 68, x, y, 23], disc(g.x + 4, FLOOR - CANNON.wheel, CANNON.wheel),
        [x, y, g.x + CANNON.prop, FLOOR - 6, 6],
        ...(ball && ball.there > 0.5 ? [disc(ball.x, ball.y, CANNON.ball)] : []),
      ];
    },
  },
  drone: {
    notices: 420,
    scary: true,
    shapes(g, time) {
      const { x, y } = dronePose(g, time);
      return [
        [x - 40, y - 8, x + 40, y - 8, 8], disc(x, y + 2, 18),
        ...child(g.x),
      ];
    },
    wind(g, time, x, y, wind) {
      const drone = dronePose(g, time);
      if (Math.abs(x - drone.x) < 55 && y > drone.y) wind.up -= 190 * clamp01(1 - (y - drone.y) / 260);
    },
    step(g, _, dt) {
      g.x += kidSpeed(g) * dt;
    },
  },
} satisfies Partial<Rules>;
