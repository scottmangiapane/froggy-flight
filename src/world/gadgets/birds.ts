import type { Plane } from '../../flight/plane.ts';
import { clamp, clamp01, ease, mix } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { CEILING, FLOOR } from '../space.ts';
import { beat, disc, type Gadget, type Rules, type Shape } from './gadget.ts';

/** Birds with habits of their own: how they behave. */

/** How long a parrot copies the plane for, then how long it fluffs itself up before it goes. */
const PARROT = { copies: 0.8, fluffs: 0.45, climbs: 420, speed: 290 };

/** The ends of its pole. */
export const POLE = { top: 214, bottom: 640 };

export function parrotPose(g: Gadget): { x: number; y: number; fluffed: number; flying: boolean } {
  const t = g.t - PARROT.copies;
  if (t < 0) return { x: g.x, y: g.y, fluffed: 0, flying: false };
  if (t < PARROT.fluffs) return { x: g.x, y: g.y, fluffed: clamp01(t / 0.15), flying: false };
  const flown = t - PARROT.fluffs;
  return { x: g.x - PARROT.speed * flown, y: g.y + Math.sin(flown * 7) * 5, fluffed: 0, flying: true };
}

/** Sidles up and down its pole to be level with the plane, until it goes. */
function stepParrot(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < 0 || g.t >= PARROT.copies) return;
  const to = clamp(plane.y, POLE.top + 40, POLE.bottom - 60);
  g.y += clamp(to - g.y, -PARROT.climbs * dt, PARROT.climbs * dt);
}

/** Two flowers that hang down, with one in a pot between them: how far along each is, and how far down it opens. */
export const BLOOMS = [{ dx: -150, y: 292 }, { dx: 0, y: 508 }, { dx: 150, y: 320 }] as const;

const SIPS = [0, 1, 2, 1] as const;
const DART = 0.2;

/** Dips its beak in each flower in turn. Dir is which way it's facing. */
export function hummingbirdPose(g: Gadget, time: number): { x: number; y: number; dir: -1 | 1; darting: number; stop: number } {
  const u = beat(g, time) * SIPS.length;
  const i = Math.floor(u);
  const at = (stop: number) => {
    const { dx, y } = BLOOMS[SIPS[stop % SIPS.length]!]!;
    // Below the ones that hang down, and above the one that doesn't.
    return [g.x + dx + (dx <= 0 ? 34 : -34), y + (dx === 0 ? -26 : 30)] as const;
  };
  const f = clamp01((u - i - (1 - DART)) / DART);
  const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
  const dir = f > 0 ? (x1 < x0 ? -1 : 1) : i % SIPS.length === 2 ? 1 : -1;
  return { x: mix(x0, x1, ease(f)), y: mix(y0, y1, ease(f)) + Math.sin(time * 6) * 4 * (1 - f), dir, darting: Math.sin(f * Math.PI), stop: i };
}

/** A clockwork bird's loop: how far before it the middle is, how high, and how big. */
const LOOP = { back: 170, y: 410, r: 108 };

const TIN = { takesOff: 0.35, loops: 1.5, along: 400, rests: 19 };

/** Winds up, takes off, goes once round and a bit more, then falls out of the sky. Angle is which way its beak points, 0 being left, and power how hard it's flapping. */
export function tinbirdPose(g: Gadget): { x: number; y: number; angle: number; winding: number; flying: boolean; spent: boolean; power: number } {
  // Some have more to wind up, or they'd all be at the top of their loop as the plane gets there.
  const winds = 0.45 + 0.6 * g.phase;
  const ground = FLOOR - TIN.rests;
  const start = { x: g.x, y: ground, angle: 0, winding: g.t < 0 ? 0 : clamp01(g.t / winds), flying: false, spent: false, power: 0 };
  let t = g.t - winds;
  if (t <= 0) return start;
  const cx = g.x - LOOP.back;
  if (t < TIN.takesOff) {
    const u = t / TIN.takesOff;
    // Along the floor, then steeply up into the loop.
    const [x1, x2] = [cx + LOOP.r, cx + LOOP.r];
    const x = (1 - u) ** 2 * g.x + 2 * (1 - u) * u * x1 + u * u * x2;
    const y = (1 - u) ** 2 * ground + 2 * (1 - u) * u * ground + u * u * LOOP.y;
    return { ...start, x, y, angle: u * (Math.PI / 2), winding: 0, flying: true, power: 1 };
  }
  t -= TIN.takesOff;
  if (t < TIN.loops) {
    const a = (t / TIN.loops) * Math.PI * 2.5;
    return { ...start, x: cx + Math.cos(a) * LOOP.r, y: LOOP.y - Math.sin(a) * LOOP.r, angle: Math.PI / 2 - a, winding: 0, flying: true, power: 1 - 0.55 * (t / TIN.loops) };
  }
  t -= TIN.loops;
  const fall = ground - (LOOP.y - LOOP.r);
  const lands = airTime(fall * 4) / 2;
  if (t < lands) return { ...start, x: cx - TIN.along * t, y: ground - fall + (FALL / 2) * t * t, angle: -t * 5, winding: 0, flying: true };
  // One bounce, and it's on its back.
  const u = clamp01((t - lands) / 0.4);
  return {
    ...start, x: cx - TIN.along * lands - 60 * (1 - (1 - u) ** 2), y: ground - 34 * 4 * u * (1 - u), angle: mix(-lands * 5, -Math.PI, ease(u)), winding: 0, spent: true,
  };
}

/** Where each pigeon pecks, and how long it takes to notice. The last is always slower off the mark. */
const PIGEONS = [{ dx: -84, late: 0.12 }, { dx: 0, late: 0.22 }, { dx: 88, late: 0.55 }] as const;

export function pigeonPoses(g: Gadget): { x: number; y: number; flying: boolean; there: number }[] {
  return PIGEONS.map(({ dx, late }, i) => {
    const t = g.t - late;
    const ground = FLOOR - 21;
    if (t <= 0) return { x: g.x + dx, y: ground, flying: false, there: 1 };
    // Straight up, then away over everything.
    const top = CEILING + 46 + i * 18;
    const u = clamp01(t / 0.95);
    const away = Math.max(0, t - 0.6);
    return { x: g.x + dx - 26 * u + (250 + 70 * i) * away + 460 * away * away, y: mix(ground, top, 1 - (1 - u) ** 1.7), flying: true, there: clamp01((2.1 - t) / 0.4) };
  });
}

/** Birds with ideas of their own. */
export const BIRDS_RULES = {
  parrot: {
    notices: 780,
    scary: true,
    shapes(g) {
      const { x, y, flying } = parrotPose(g);
      return flying ? [[x - 18, y, x + 22, y + 2, 16]] : [[x - 17, y - 22, x - 15, y + 18, 17]];
    },
    middle: (g) => parrotPose(g).x,
    step: stepParrot,
  },
  hummingbird: {
    scary: true,
    shapes(g, time) {
      const { x, y } = hummingbirdPose(g, time);
      const [left, pot, right] = BLOOMS;
      return [
        disc(x, y, 15),
        ...[left, right].flatMap((b): Shape[] => [[g.x + b.dx, CEILING, g.x + b.dx, b.y - 40, 4], [g.x + b.dx, b.y - 34, g.x + b.dx, b.y - 16, 17]]),
        [g.x, pot.y + 20, g.x, FLOOR - 50, 6], disc(g.x, pot.y + 20, 17), [g.x - 12, FLOOR - 26, g.x + 12, FLOOR - 26, 26],
      ];
    },
  },
  tinbird: {
    notices: 620,
    scary: true,
    shapes(g) {
      const { x, y, angle } = tinbirdPose(g);
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      // Its key sticks out of its back.
      return [disc(x, y, 18), [x, y, x + 6 * cos + 33 * sin, y + 6 * sin - 33 * cos, 8]];
    },
  },
  pigeons: {
    notices: 300,
    scary: true,
    shapes: (g) => pigeonPoses(g).flatMap(({ x, y, there }) => (there > 0.5 ? [disc(x, y, 17)] : [])),
  },
} satisfies Partial<Rules>;
