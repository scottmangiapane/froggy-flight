import { clamp01, ease, mix } from '../../maths.ts';
import { CEILING, FLOOR } from '../space.ts';
import { beat, disc, type Gadget, person, type Rules, type Shape, type Spot } from './gadget.ts';

/** How everything that moves in workshops behaves. */

/** A canoe that hangs from two ropes: half its length, where and how high up they're tied, how far it ends up tilting, and how far back whoever's holding it is, with the rope in their hands. */
export const CANOE = { half: 122, hangs: 86, tied: 50, tilt: 0.27, person: 330, rope: 284 };

/**
 * The bottom of a canoe, which comes down by its size, and the end of the rope that held it up.
 * There's a knot in that, which jams in the pulley, though the far end keeps going for a bit.
 * Without a size, it just hangs there. At gives a place on it, across from its middle and up from its bottom.
 */
export function canoePose(g: Gadget): { y: number; end: number; tilt: number; slipped: boolean; at: (dx: number, up: number) => Spot } {
  const u = clamp01((g.t - 0.2) / 0.75);
  const jolt = (since: number) => (g.size > 0 && since > 0 ? Math.exp(-5 * since) * Math.abs(Math.sin(since * 11)) : 0);
  const y = g.y - g.size * (1 - u * u) - 9 * jolt(g.t - 0.95);
  const more = clamp01((g.t - 0.9) / 0.32);
  const tilt = g.size > 0 ? CANOE.tilt * more * more - 0.05 * jolt(g.t - 1.22) : 0;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  // It turns about the rope at its near end.
  const at = (dx: number, up: number): Spot => {
    const [along, below] = [dx + CANOE.hangs, CANOE.tied - up];
    return [g.x - CANOE.hangs + along * cos - below * sin, y - CANOE.tied + along * sin + below * cos];
  };
  return { y, end: mix(FLOOR - 12, CEILING + 30, u * u), tilt, slipped: u > 0, at };
}

export const BENCH = { half: 128, tall: 126 };

/** Where someone's cutting a plank, how high up it is, and how long their saw is. */
export const SAW = { cut: 84, plank: 100, blade: 118 };

/** The handle of the saw and which way it points: back and forth through the plank, then held up high. */
export function sawPose(g: Gadget, time: number): { x: number; y: number; angle: number; sawing: boolean; strokes: number } {
  const b = beat(g, time);
  const up = b < 0.56 ? 0 : b < 0.68 ? ease((b - 0.56) / 0.12) : b < 0.86 ? 1 : 1 - ease((b - 0.86) / 0.14);
  const strokes = Math.min(b / 0.56, 1) * 4;
  const along = 24 * Math.sin(strokes * Math.PI * 2);
  const angle = 0.72;
  return {
    x: g.x + mix(44 + along * Math.cos(angle), 56, up), y: FLOOR - mix(142 - along * Math.sin(angle), 298, up),
    angle: mix(angle, -1.2, up), sawing: b < 0.56, strokes,
  };
}

/** Works in progress. */
export const WORKSHOP_RULES = {
  canoe: {
    notices: 740,
    scary: true,
    shapes(g) {
      const { end, at } = canoePose(g);
      const px = g.x - CANOE.person;
      return [
        [...at(-60, 24), ...at(60, 24), 22], [...at(-92, 48), ...at(92, 48), 14], disc(...at(g.t > 0.95 ? 16 : -24, 72), 20),
        ...[-1, 1].flatMap((side): Shape[] => [
          [...at(side * 108, 62), ...at(side * 116, 76), 9], [g.x + side * CANOE.hangs, CEILING, ...at(side * CANOE.hangs, CANOE.tied), 4],
        ]),
        ...(g.size > 0 ? [
          disc(px, FLOOR - 195, 31), [px, FLOOR - 136, px, FLOOR - 50, 33], [px - 25, FLOOR - 18, px + 25, FLOOR - 18, 18],
          [g.x - CANOE.rope, CEILING, g.x - CANOE.rope, end, 5],
        ] satisfies Shape[] : []),
      ];
    },
  },
  workbench: {
    shapes(g) {
      const { half, tall } = BENCH;
      return [
        [g.x - half + 10, FLOOR - tall + 10, g.x + half - 10, FLOOR - tall + 10, 10], [g.x - half - 11, FLOOR - tall + 5, g.x - half - 11, FLOOR - tall + 32, 11],
        ...[88, 54, 22].map((up): Shape => [g.x - half + 32, FLOOR - up, g.x + half - 32, FLOOR - up, 20]),
        [g.x - 9, FLOOR - tall - 7, g.x + 61, FLOOR - tall - 7, 8], disc(g.x, FLOOR - tall - 24, 11),
        [g.x - 84, FLOOR - tall - 14, g.x - 60, FLOOR - tall - 14, 13], [g.x - 88, FLOOR - tall - 44, g.x - 56, FLOOR - tall - 44, 8], disc(g.x - 72, FLOOR - tall - 60, 9), [g.x + 49, FLOOR - tall - 12, g.x + 58, FLOOR - tall - 33, 10],
      ];
    },
  },
  sawyer: {
    scary: true,
    shapes(g, time) {
      const { x, y, angle } = sawPose(g, time);
      const top = FLOOR - SAW.plank;
      return [
        ...person(g.x, FLOOR - 167), [x, y, x + Math.cos(angle) * SAW.blade, y + Math.sin(angle) * SAW.blade, 9], [g.x + 27, FLOOR - 214, x, y, 10],
        [g.x + 34, top + 8, g.x + 260, top + 8, 8], ...[70, 42, 16].map((up): Shape => [g.x + 148, FLOOR - up, g.x + 232, FLOOR - up, 16]),
      ];
    },
  },
} satisfies Partial<Rules>;
