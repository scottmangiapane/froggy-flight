import { CEILING, FLOOR, rush } from '../space.ts';
import { beat, disc, type Gadget, headroom, type Rules, type Shape } from './gadget.ts';

/** How everything that moves in laundries behaves. */

const GARMENTS = ['shirt', 'trousers', 'towel', 'pyjamas', 'dress'] as const;

/** What's hanging from this bit of the line. */
export const garment = (g: Gadget) => GARMENTS[g.look % GARMENTS.length]!;

/** Clothes drying on a rack, with a basket on the other end of its rope: half the rack's width, how far apart its ropes and garments are, how long the garments are, and how far on the basket is. */
export const AIRER = { half: 122, ropes: 88, apart: 78, drop: 88, basket: 296, wide: 52, deep: 60 };

/** The bottoms of both. As one goes down, the other comes up. */
export function airerPose(g: Gadget, time: number): { clothes: number; basket: number; sway: number } {
  const a = beat(g, time) * Math.PI * 2;
  return { clothes: g.y + Math.sin(a) * g.size, basket: g.y - Math.sin(a) * g.size, sway: Math.cos(a) * 4 };
}

/** What's on it, each as if it were on a line of its own. */
export const airerClothes = (g: Gadget, bottom: number): Gadget[] =>
  [-1, 0, 1].map((i) => ({ ...g, kind: 'washing', x: g.x + i * AIRER.apart, y: bottom - AIRER.drop, size: AIRER.drop - (i === 0 ? 10 : 0), look: g.look + i + 1 }));

/** What a garment on a line can be hit on. */
function garmentShapes(g: Gadget): Shape[] {
  switch (garment(g)) {
    case 'shirt':
      return [[g.x - 15, g.y + 20, g.x + 15, g.y + 20, 17], [g.x, g.y + 26, g.x, g.y + g.size - 21, 22]];
    case 'dress':
      return [
        [g.x, g.y + 15, g.x, g.y + g.size * 0.45, 15], [g.x, g.y + g.size * 0.6, g.x, g.y + g.size - 20, 20],
        [g.x - 18, g.y + g.size - 13, g.x + 18, g.y + g.size - 13, 13],
      ];
    case 'towel':
      return [[g.x - 14, g.y + 16, g.x - 14, g.y + g.size - 16, 16], [g.x + 14, g.y + 16, g.x + 14, g.y + g.size - 16, 16]];
    default:
      return [
        [g.x - 11, g.y + 14, g.x + 11, g.y + 14, 14],
        [g.x - 13, g.y + 14, g.x - 17, g.y + g.size - 12, 11], [g.x + 13, g.y + 14, g.x + 17, g.y + g.size - 12, 11],
      ];
  }
}

/** Washing. */
export const LAUNDRY_RULES = {
  washing: {
    shapes: garmentShapes,
  },
  washer: {
    shapes: (g) => [[g.x - 22, FLOOR - 88, g.x + 22, FLOOR - 88, 34], [g.x - 22, FLOOR - 34, g.x + 22, FLOOR - 34, 34]],
    wind(g, _, x, y, wind) {
      if (Math.abs(x - g.x) < 88) wind.up += 400 * rush(g.y - 122, y) * headroom(y);
    },
  },
  airer: {
    scary: true,
    shapes(g, time) {
      const { clothes, basket } = airerPose(g, time);
      const rail = clothes - AIRER.drop;
      const bx = g.x + AIRER.basket;
      return [
        ...[-1, 1].map((side): Shape => [g.x + side * AIRER.ropes, CEILING, g.x + side * AIRER.ropes, rail, 4]),
        [g.x - AIRER.half + 7, rail, g.x + AIRER.half - 7, rail, 7], ...airerClothes(g, clothes).flatMap((one) => garmentShapes(one)),
        [bx, CEILING, bx, basket - AIRER.deep - 62, 4], disc(bx, basket - AIRER.deep - 23, 26),
        [bx - AIRER.wide + 18, basket - AIRER.deep + 18, bx + AIRER.wide - 18, basket - AIRER.deep + 18, 18], [bx - AIRER.wide + 25, basket - 17, bx + AIRER.wide - 25, basket - 17, 17],
      ];
    },
  },
} satisfies Partial<Rules>;
