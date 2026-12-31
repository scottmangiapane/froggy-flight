import { clamp01, ease } from '../../maths.ts';
import { airTime, FALL } from '../fall.ts';
import { FLOOR } from '../space.ts';
import { disc, type Gadget, type Rules, type Shape, since } from './gadget.ts';

/** Things that pop up: how they behave. */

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
const COVER = 104;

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
export function jukeboxWarning(g: Gadget, time: number): number {
  const t = since(g, time);
  return t < 0.7 ? t / 0.7 : 0;
}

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

/** Things that pop up. */
export const POPUPS_RULES = {
  popupbook: {
    scary: true,
    shapes(g, time) {
      const { cover, up } = bookPose(g, time);
      const pages: Shape = [g.x + 8, g.y - 13, g.x + 92, g.y - 13, 13];
      const a = cover * Math.PI;
      if (up < 0.12) return [pages, [g.x, g.y - 20, g.x + Math.cos(a) * COVER, g.y - 20 - Math.sin(a) * COVER, 5]];
      return [pages, [g.x - 92, g.y - 13, g.x, g.y - 13, 13], [g.x - 60, g.y - 24 - 40 * up, g.x + 60, g.y - 24 - 40 * up, 24 * up], ...TOWERS.map(({ dx, w, h }): Shape =>
        [g.x + dx, g.y - 24, g.x + dx - g.size * h * FOLD * (1 - up), g.y - 24 - Math.max(0, g.size * h * up - w / 2), w / 2])];
    },
  },
  duck: {
    scary: true,
    shapes(g, time) {
      const { y, up } = duckPose(g, time);
      // Its toilet's a piece of furniture.
      return up > 0.12 ? [[g.x - 10, y, g.x + 10, y, 21], disc(g.x - 12, y - 22, 15), [g.x + 38, g.y - 4, g.x + 34, g.y - 76, 5]] : [];
    },
    wind(g, time, x, y, wind) {
      const duck = duckPose(g, time);
      if (duck.up > 0.1 && Math.abs(x - g.x) < SPOUT + 14 && y > duck.y) {
        wind.rain += 1.1;
        wind.up += 320;
      }
    },
  },
  jukebox: {
    scary: true,
    shapes(g, time) {
      const { half, tall, record } = JUKEBOX;
      return [
        disc(g.x, FLOOR - tall + half, half), [g.x - 34, FLOOR - tall + half, g.x - 34, FLOOR - 30, 30], [g.x + 34, FLOOR - tall + half, g.x + 34, FLOOR - 30, 30],
        ...recordPoses(g, time).map(({ x, y }) => disc(x, y, record)),
      ];
    },
  },
  toolbox: {
    scary: true,
    shapes(g, time) {
      const { out, springs } = toolboxPose(g, time);
      const crate: Shape = [g.x - TOOLBOX.half + 22, g.y - 23, g.x + TOOLBOX.half - 22, g.y - 23, 23];
      const lid = Math.min(1, out) * LID;
      const [hx, hy] = [g.x + TOOLBOX.half - 2, g.y - TOOLBOX.tall - 2];
      return out > 0.1 ? [crate, [hx, hy, hx - Math.cos(lid) * 112, hy - Math.sin(lid) * 112, 8], ...springs.map(({ from, to }): Shape => [...from, ...to, 13])] : [crate];
    },
  },
} satisfies Partial<Rules>;
