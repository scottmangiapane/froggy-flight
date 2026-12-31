import { clamp01, ease } from '../../maths.ts';
import { CEILING, FLOOR } from '../space.ts';
import { along, beat, type Curve, disc, type Gadget, type Rules, spray } from './gadget.ts';

/** How everything that moves in greenhouses behaves. */

const TRAP_LUNGE = 0.09;

/** Three flytraps in a pot: which way each faces, how far out and how much higher than the first, its size, how far it lunges, and when. */
const TRAPS = [
  { side: 1, out: 52, up: 30, scale: 1, reach: 0.9, turn: 0.5 },
  { side: -1, out: 48, up: 0, scale: 1, reach: 1, turn: 0 },
  { side: -1, out: 112, up: -58, scale: 0.55, reach: 0.1, turn: 0.7 },
] as const;

export interface Trap {
  side: 1 | -1;
  x: number;
  y: number;
  scale: number;
  /** How far it's lunged, how shut it is, and how ready it is to go, each from 0 to 1. */
  out: number;
  shut: number;
  ready: number;
  /** From the pot up to its hinge. */
  stem: Curve;
}

/** Where each flytrap in a pot is. They take turns. */
export const trapPoses = (g: Gadget, time: number): Trap[] => TRAPS.map(({ side, out: aside, up, scale, reach, turn }) => {
  const b = (beat(g, time) + turn) % 1;
  let out = 0;
  let shut = 0;
  if (b > 0.5 && b < 0.5 + TRAP_LUNGE) out = ease((b - 0.5) / TRAP_LUNGE);
  else if (b >= 0.5 + TRAP_LUNGE) out = 1 - ease(clamp01((b - 0.68) / 0.25));
  if (b > 0.5 + TRAP_LUNGE * 0.7) shut = 1 - ease(clamp01((b - 0.9) / 0.1));
  const ready = b < 0.5 ? clamp01((b - 0.3) / 0.2) : 0;
  const sway = Math.sin(time * 1.7 + (g.phase + turn) * 9) * 6 * (1 - out) * scale;
  const x = g.x + side * (aside + 62 * out * reach - 8 * ready * scale) + sway;
  const y = g.y - up + ready * 14 * scale - g.size * out * reach;
  return {
    side, x, y, scale, out, shut, ready,
    stem: [[g.x + side * 10, FLOOR - 40], [g.x + side * 4, FLOOR - 95], [x - side * 48 * scale, y + 66 * scale], [x - side * 30 * scale, y + 5]],
  };
});

/** Which way the sprinkler points: 0 is straight up. */
export const sprinklerAim = (g: Gadget, time: number) => 0.95 * Math.sin(beat(g, time) * Math.PI * 2);

export function beePoses(g: Gadget, time: number): { x: number; y: number; dir: number }[] {
  return Array.from({ length: g.look }, (_, i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI * 2) / g.look;
    const r = 92 + 22 * Math.sin(time * 1.6 + i * 2.1);
    return { x: g.x + Math.cos(a) * r, y: g.y + 10 + Math.sin(a) * r * 0.8, dir: -Math.sin(a) };
  });
}

/** What grows there, and what looks after it. */
export const GREENHOUSE_RULES = {
  flytrap: {
    scary: true,
    shapes: (g, time) => [...trapPoses(g, time).flatMap(({ x, y, scale, stem }) => [disc(x, y, 38 * scale), ...along(stem, 0, 1, 4 + 3 * scale)]), [g.x - 12, FLOOR - 24, g.x + 12, FLOOR - 24, 26]],
  },
  sprinkler: {
    shapes: (g) => [disc(g.x, FLOOR - 14, 16)],
    wind(g, time, x, y, wind) {
      spray(wind, [x - g.x, y - (FLOOR - 26)], sprinklerAim(g, time), 16, 60);
    },
  },
  beehive: {
    scary: true,
    shapes: (g, time) => [[g.x, CEILING, g.x, g.y - 40, 4], disc(g.x, g.y - 1, 39), [g.x, g.y - 28, g.x, g.y + 26, 22], ...beePoses(g, time).map((b) => disc(b.x, b.y, 10))],
  },
  gnome: {
    shapes: (g) => [[g.x, FLOOR - 30, g.x, FLOOR - 74, 30], [g.x, FLOOR - 90, g.x + 5, FLOOR - 142, 12]],
  },
} satisfies Partial<Rules>;
