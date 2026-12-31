import { ease } from '../../maths.ts';
import { CEILING, rush } from '../space.ts';
import { beat, disc, type Gadget, headroom, person, type Rules } from './gadget.ts';

/** How everything that moves in music rooms behaves. */

const PUFF = 0.42;

/** How hard the tuba is blowing, 0 to 1. */
export const tubaPower = (g: Gadget, time: number) => {
  const b = beat(g, time);
  return b < PUFF ? Math.min(1, Math.sin((b / PUFF) * Math.PI) * 1.7) : 0;
};

/** Just above a tuba's bell. */
export const tubaBell = (g: Gadget) => ({ x: g.x - 62, y: g.y - 150 });

/** The far end of a trombone's slide. */
export const slideEnd = (g: Gadget, time: number) => g.x - 125 - 125 * ease(0.5 - 0.5 * Math.cos(beat(g, time) * Math.PI * 2));

export const metronomeAngle = (g: Gadget, time: number) => 0.62 * Math.sin(beat(g, time) * Math.PI * 2);

/** Instruments, and what goes with them. */
export const MUSIC_RULES = {
  tuba: {
    scary: true,
    shapes(g) {
      const bell = tubaBell(g);
      return [...person(g.x, g.y), [bell.x - 22, bell.y + 12, bell.x + 22, bell.y + 12, 14], [bell.x, bell.y + 24, bell.x + 8, g.y + 20, 24]];
    },
    wind(g, time, x, y, wind) {
      const bell = tubaBell(g);
      if (Math.abs(x - bell.x) < 75 && y < bell.y + 10) wind.up += 560 * tubaPower(g, time) * rush(bell.y, y, bell.y - CEILING) * headroom(y);
    },
  },
  trombone: {
    scary: true,
    shapes: (g, time) => [...person(g.x, g.y), disc(g.x - 98, g.y - 118, 22), [g.x - 80, g.y - 117, g.x - 30, g.y - 117, 6], [slideEnd(g, time), g.y - 82, g.x - 30, g.y - 82, 9]],
  },
  metronome: {
    scary: true,
    shapes(g, time) {
      const a = metronomeAngle(g, time);
      const at = (along: number): [number, number] => [g.x + Math.sin(a) * along, g.y - 14 - Math.cos(a) * along];
      return [[g.x, g.y - 24, g.x, g.y - 60, 30], [...at(0), ...at(g.size), 4], [...at(g.size * 0.74), ...at(g.size * 0.74), 17]];
    },
  },
  disco: {
    shapes: (g) => [[g.x, CEILING, g.x, g.y, 4], disc(g.x, g.y, g.size)],
  },
} satisfies Partial<Rules>;
