import { airTime, FALL } from './fall.ts';
import { beat, type Gadget, type Shape } from './gadgets.ts';
import { clamp01, mix } from './maths.ts';
import type { Plane } from './plane.ts';
import { CEILING, FLOOR } from './world.ts';

/** Birds with ideas of their own, and things that pop up: how they move, and what they hit. draw-surprises.ts draws them. */
export type SurpriseKind = 'parrot' | 'hummingbird' | 'tinbird' | 'pigeons' | 'popupbook' | 'duck' | 'jukebox' | 'toolbox';

const ease = (u: number) => u * u * (3 - 2 * u);
const round = (x: number, y: number, r: number): Shape => [x, y, x, y, r];
/** Seconds since its routine last began. */
const since = (g: Gadget, time: number) => beat(g, time) * g.period;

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
export function stepParrot(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < 0 || g.t >= PARROT.copies) return;
  const to = Math.max(POLE.top + 40, Math.min(POLE.bottom - 60, plane.y));
  g.y += Math.max(-PARROT.climbs * dt, Math.min(PARROT.climbs * dt, to - g.y));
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
/** Winds up, takes off, goes once round and a bit more, then falls out of the sky. Angle is which way its beak points, 0 being left. */
export function tinbirdPose(g: Gadget): { x: number; y: number; angle: number; winding: number; flying: boolean; spent: boolean } {
  // Some have more to wind up, or they'd all be at the top of their loop as the plane gets there.
  const winds = 0.45 + 0.6 * g.phase;
  const ground = FLOOR - TIN.rests;
  const start = { x: g.x, y: ground, angle: 0, winding: g.t < 0 ? 0 : clamp01(g.t / winds), flying: false, spent: false };
  let t = g.t - winds;
  if (t <= 0) return start;
  const cx = g.x - LOOP.back;
  if (t < TIN.takesOff) {
    const u = t / TIN.takesOff;
    // Along the floor, then steeply up into the loop.
    const [x1, x2] = [cx + LOOP.r, cx + LOOP.r];
    const x = (1 - u) ** 2 * g.x + 2 * (1 - u) * u * x1 + u * u * x2;
    const y = (1 - u) ** 2 * ground + 2 * (1 - u) * u * ground + u * u * LOOP.y;
    return { ...start, x, y, angle: u * (Math.PI / 2), winding: 0, flying: true };
  }
  t -= TIN.takesOff;
  if (t < TIN.loops) {
    const a = (t / TIN.loops) * Math.PI * 2.5;
    return { ...start, x: cx + Math.cos(a) * LOOP.r, y: LOOP.y - Math.sin(a) * LOOP.r, angle: Math.PI / 2 - a, winding: 0, flying: true };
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

/** How far a pop-up book's cover has swung over and how far its castle has sprung up, from 0 to 1, and how much it's creaking. */
export function bookPose(g: Gadget, time: number): { cover: number; up: number; creak: number } {
  const t = since(g, time) - 0.65;
  if (t < 0) return { cover: 0, up: 0, creak: clamp01((t + 0.65) / 0.2) };
  // The castle can only stand up once the cover's flat, and has to fold away before it shuts.
  if (t < 0.14) return { cover: ease(t / 0.14), up: 0, creak: 0 };
  if (t < 1.4) return { cover: 1, up: 1 - Math.exp(-(t - 0.14) * 11) * Math.cos((t - 0.14) * 15), creak: 0 };
  return { cover: 1 - ease(clamp01((t - 1.65) / 0.28)), up: 1 - ease(clamp01((t - 1.4) / 0.25)), creak: 0 };
}
/** How far the cover is from its spine. */
export const COVER = 104;
/** How far over the castle leans as it folds flat. */
export const FOLD = 0.5;
/** The castle's towers: how far along, how wide, and how tall for each unit of size. */
export const TOWERS = [{ dx: -66, w: 38, h: 0.6 }, { dx: 64, w: 38, h: 0.68 }, { dx: 0, w: 48, h: 1 }] as const;

const DUCK = { rattles: 0.65, rises: 0.24, bobs: 1.15 };
/** Out of the toilet, from 0 to 1 and back. */
export function duckPose(g: Gadget, time: number): { y: number; up: number; rattle: number; lid: number } {
  const inside = g.y + 36;
  const t = since(g, time) - DUCK.rattles;
  if (t < 0) return { y: inside, up: 0, rattle: clamp01((t + DUCK.rattles) / 0.2), lid: 0 };
  const rise = inside - (g.y - g.size);
  const lid = Math.min(1, t / 0.1);
  const at = (up: number) => ({ y: inside - rise * up, up, rattle: 0, lid });
  if (t < DUCK.rises) return at(1 - (1 - t / DUCK.rises) ** 2);
  const bobbing = t - DUCK.rises;
  if (bobbing < DUCK.bobs) return at(1 - 0.035 * (1 - Math.cos(bobbing * ((Math.PI * 4) / DUCK.bobs))));
  const falling = bobbing - DUCK.bobs;
  const fallen = (FALL / 2) * falling * falling;
  const shut = clamp01((falling - airTime(rise * 4) / 2) / 0.12);
  return { ...at(Math.max(0, 1 - fallen / rise)), lid: 1 - shut };
}
/** Half the width of the water that holds it up. */
export const SPOUT = 15;

export const JUKEBOX = { half: 64, tall: 196, record: 23 };
/** It flashes, then flips two records out of its top, one after the other. */
export const jukeboxWarning = (g: Gadget, time: number) => { const t = since(g, time); return t < 0.7 ? t / 0.7 : 0; };
export function recordPoses(g: Gadget, time: number): { x: number; y: number; turn: number }[] {
  const poses = [];
  for (const i of [0, 1]) {
    const height = g.size - i * 86;
    const u = (since(g, time) - 0.7 - i * 0.2) / airTime(height * 4);
    if (u <= 0 || u >= 1) continue;
    const side = i * 2 - 1;
    poses.push({ x: g.x + side * (24 + 30 * Math.sin(u * Math.PI)), y: FLOOR - JUKEBOX.tall + 30 - height * 4 * u * (1 - u), turn: Math.cos(u * Math.PI * 4) });
  }
  return poses;
}

/** A toolbox's three springs: which way each leans, how long it is for each unit of size, and how it wobbles. */
const SPRINGS = [{ lean: -0.62, long: 0.86, wobble: 13 }, { lean: 0.03, long: 1, wobble: 11 }, { lean: 0.6, long: 0.8, wobble: 15 }] as const;
export const TOOLBOX = { half: 62, tall: 46 };
/** How far round its lid swings. */
export const LID = 1.95;
export function toolboxPose(g: Gadget, time: number): { out: number; rattle: number; springs: { from: [number, number]; to: [number, number] }[] } {
  const t = since(g, time) - 0.65;
  const rattle = t < 0 ? clamp01((t + 0.65) / 0.2) : 0;
  const out = t < 0 ? 0 : t < 1.35 ? 1 - Math.exp(-t * 8) * Math.cos(t * 17) : 1 - ease(clamp01((t - 1.35) / 0.35));
  const springs = SPRINGS.map(({ lean, long, wobble }, i) => {
    const a = lean + (t > 0 ? Math.sin(t * wobble) * 0.24 * Math.exp(-t * 1.6) : 0);
    const from: [number, number] = [g.x + (i - 1) * 32, g.y - TOOLBOX.tall + 14];
    const length = g.size * long * out;
    return { from, to: [from[0] + Math.sin(a) * length, from[1] - Math.cos(a) * length] as [number, number] };
  });
  return { out, rattle, springs };
}

/** Everything about one of these that a plane can hit. */
export function surpriseShapes(g: Gadget & { kind: SurpriseKind }, time: number): Shape[] {
  switch (g.kind) {
    case 'parrot': {
      const { x, y, flying } = parrotPose(g);
      return flying ? [[x - 18, y, x + 22, y + 2, 16]] : [[x - 17, y - 22, x - 15, y + 18, 17]];
    }
    case 'hummingbird': {
      const { x, y } = hummingbirdPose(g, time);
      const [left, pot, right] = BLOOMS;
      return [
        round(x, y, 15),
        ...[left, right].flatMap((b): Shape[] => [[g.x + b.dx, CEILING, g.x + b.dx, b.y - 40, 4], [g.x + b.dx, b.y - 34, g.x + b.dx, b.y - 16, 17]]),
        [g.x, pot.y + 20, g.x, FLOOR - 50, 6], round(g.x, pot.y + 20, 17), [g.x - 12, FLOOR - 26, g.x + 12, FLOOR - 26, 26],
      ];
    }
    case 'tinbird': {
      const { x, y, angle } = tinbirdPose(g);
      const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
      // Its key sticks out of its back.
      return [round(x, y, 18), [x, y, x + 6 * cos + 33 * sin, y + 6 * sin - 33 * cos, 8]];
    }
    case 'pigeons':
      return pigeonPoses(g).flatMap(({ x, y, there }) => (there > 0.5 ? [round(x, y, 17)] : []));
    case 'popupbook': {
      const { cover, up } = bookPose(g, time);
      const pages: Shape = [g.x + 8, g.y - 13, g.x + 92, g.y - 13, 13];
      const a = cover * Math.PI;
      if (up < 0.12) return [pages, [g.x, g.y - 20, g.x + Math.cos(a) * COVER, g.y - 20 - Math.sin(a) * COVER, 5]];
      return [pages, [g.x - 92, g.y - 13, g.x, g.y - 13, 13], [g.x - 60, g.y - 24 - 40 * up, g.x + 60, g.y - 24 - 40 * up, 24 * up], ...TOWERS.map(({ dx, w, h }): Shape =>
        [g.x + dx, g.y - 24, g.x + dx - g.size * h * FOLD * (1 - up), g.y - 24 - Math.max(0, g.size * h * up - w / 2), w / 2])];
    }
    case 'duck': {
      const { y, up } = duckPose(g, time);
      // Its toilet's a piece of furniture.
      return up > 0.12 ? [[g.x - 10, y, g.x + 10, y, 21], round(g.x - 12, y - 22, 15), [g.x + 38, g.y - 4, g.x + 34, g.y - 76, 5]] : [];
    }
    case 'jukebox': {
      const { half, tall, record } = JUKEBOX;
      return [
        round(g.x, FLOOR - tall + half, half), [g.x - 34, FLOOR - tall + half, g.x - 34, FLOOR - 30, 30], [g.x + 34, FLOOR - tall + half, g.x + 34, FLOOR - 30, 30],
        ...recordPoses(g, time).map(({ x, y }) => round(x, y, record)),
      ];
    }
    case 'toolbox': {
      const { out, springs } = toolboxPose(g, time);
      const crate: Shape = [g.x - TOOLBOX.half + 22, g.y - 23, g.x + TOOLBOX.half - 22, g.y - 23, 23];
      const lid = Math.min(1, out) * LID;
      const [hx, hy] = [g.x + TOOLBOX.half - 2, g.y - TOOLBOX.tall - 2];
      return out > 0.1 ? [crate, [hx, hy, hx - Math.cos(lid) * 112, hy - Math.sin(lid) * 112, 8], ...springs.map(({ from, to }): Shape => [...from, ...to, 13])] : [crate];
    }
  }
}
