import { OUTSIDE_PALETTE } from '../draw/palettes.ts';
import { mix, shuffle } from '../maths.ts';
import type { Door } from '../world/furniture.ts';
import { type GadgetKind, newGadget } from '../world/gadgets/gadget.ts';
import { CEILING, difficulty, FLOOR, LOOKS, WALL_WIDTH } from '../world/space.ts';
import type { World } from '../world/world.ts';
import { addBed, addVent, TONGUE } from './obstacles/kit.ts';
import { addRoom } from './rooms.ts';

/** The gardens between houses. */

/** The wall of a house, with its front door open. */
function addDoor(w: World, out: Door['out'], y = FLOOR - mix(365, 320, difficulty(w.cursor, w.flatOut))): number {
  const x = w.cursor;
  w.solids.push({ kind: 'wall', x, y: CEILING, w: WALL_WIDTH, h: y - CEILING, look: 1 });
  w.doors.push({ x, y, out });
  w.rooms[w.rooms.length - 1]!.x1 = x + WALL_WIDTH / 2;
  return x + WALL_WIDTH;
}

const OBSTACLES_OUTSIDE: readonly GadgetKind[] = ['dog', 'umbrella', 'mower', 'line', 'bin', 'owl', 'hose', 'tubeman'];

/** Something friendly, for a change. */
export type Treat = 'pond' | 'trampoline';

/** What's up in the sky, so that it isn't always clear. */
const SKY: readonly GadgetKind[] = ['kite', 'geese'];

const TREATS: readonly Treat[] = ['pond', 'trampoline'];
const OUTSIDE_SPACING = 960;

/** Out of the front door, through the rain, and in at another. */
export function addOutside(w: World): void {
  const d = difficulty(w.cursor, w.flatOut);
  const { rng } = w;
  const house = w.rooms[w.rooms.length - 1]!;
  addVent(w, d);
  let start: number;
  if (house.theme === 'garage') {
    // The big door starts to come down as you get near, but always stops with room to get under.
    const [open, gap] = [430, mix(190, 160, d)];
    // It's a long way down from the vent's lift, so there's plenty of room to dive.
    w.cursor += mix(740, 700, d);
    const x = w.cursor;
    start = addDoor(w, 1, FLOOR - open);
    w.gadgets.push(newGadget({
      kind: 'rollerdoor', x: x + WALL_WIDTH / 2, y: FLOOR - open, size: open - gap, period: mix(2.7, 2.3, d), phase: 0, look: 0,
    }));
  } else {
    // Doors are low, so there has to be room to dive after the vent's lift.
    w.cursor += mix(430, 370, d);
    start = addDoor(w, 1);
  }
  w.rooms.push({ x0: house.x1, x1: Infinity, index: house.index + 1, palette: OUTSIDE_PALETTE, theme: 'outside', dark: false });
  const bug = (x: number, y: number) =>
    w.bugs.push({ kind: rng() < 0.3 ? 'moth' : 'fly', x, y, phase: rng() * 7, reach: TONGUE, state: 'free' });
  bug(start + 420, mix(300, 460, rng()));
  const gadget = (kind: GadgetKind, x: number, y: number, size: number, period = 1) =>
    w.gadgets.push(newGadget({ kind, x, y, size, period, phase: rng(), look: Math.floor(rng() * LOOKS) }));
  /** Sizes, and where a bug can be caught beside or above it. */
  const obstacle = (kind: GadgetKind, x: number): void => {
    let y = FLOOR;
    let size = 0;
    let period = 1;
    let [ahead, top] = [220, 380];
    if (kind === 'dog') size = mix(84, 108, d);
    else if (kind === 'umbrella') [y, ahead] = [FLOOR - 167, 170];
    else if (kind === 'mower') [size, period, ahead] = [mix(165, 205, d), mix(5.6, 4.8, d), 350];
    else if (kind === 'line') [y, size, period, ahead] = [FLOOR - mix(240, 268, d), mix(110, 130, d), mix(3.4, 2.7, d), 330];
    else if (kind === 'bin') [ahead, top] = [330, 340];
    else if (kind === 'owl') [y, size] = [mix(262, 280, rng()), mix(130, 215, rng())];
    else if (kind === 'hose') [size, ahead] = [mix(190, 245, d), 300];
    else if (kind === 'tubeman') [size, ahead] = [mix(205, 245, d), 240];
    gadget(kind, x, y, size, period);
    if (rng() < 0.4 && kind !== 'owl') bug(x + 30, mix(232, 262, rng()));
    else bug(x + ahead, mix(top, top + 65, rng()));
  };
  const count = 3 + Math.floor(rng() * 2);
  const treatAt = Math.floor(rng() * count);
  for (let i = 0; i < count; i++) {
    const x = start + 960 + i * OUTSIDE_SPACING;
    if (i === treatAt) {
      if (w.garden.treats.length === 0) w.garden.treats = shuffle(TREATS, rng);
      if (w.garden.treats.pop() === 'pond') {
        gadget('pond', x, FLOOR, 0);
        addBed(w, 'lilypad', x - 105, 210);
      } else addBed(w, 'trampoline', x - 120, 240);
      bug(x + 190, mix(250, 330, rng()));
    } else {
      if (w.garden.obstacles.length === 0) w.garden.obstacles = shuffle(OBSTACLES_OUTSIDE, rng);
      obstacle(w.garden.obstacles.pop()!, x);
    }
    // Halfway to the next, windmills in the grass.
    const gap = x + OUTSIDE_SPACING * 0.54;
    if (rng() < 0.6) for (const k of [0, 1, 2]) gadget('pinwheel', gap + k * 62, FLOOR, mix(48, 82, rng()));
    if (rng() < 0.7) bug(gap + 40, mix(290, 440, rng()));
  }
  // Something high up between two of them, or later on, between more.
  const gaps = shuffle(Array.from({ length: count - 1 }, (_, i) => i), rng).slice(0, d > 0.5 ? 2 : 1);
  for (const i of gaps) {
    if (w.garden.sky.length === 0) w.garden.sky = shuffle(SKY, rng);
    const kind = w.garden.sky.pop()!;
    const x = start + 960 + (i + 0.5) * OUTSIDE_SPACING;
    // Swooping any further, it could close off the whole way past.
    if (kind === 'kite') gadget(kind, x, mix(275, 290, d), mix(50, 64, d), mix(3.4, 2.7, d));
    // Any lower and ducking under them leaves nothing for what's next, with no vent to climb back up on.
    else gadget(kind, x, mix(242, 258, d), 0);
  }
  w.cursor = start + 960 + count * OUTSIDE_SPACING;
  const end = addDoor(w, -1);
  // Something tasty by the doorway, to show the way in.
  const { x, y } = w.doors[w.doors.length - 1]!;
  w.bugs.push({ kind: 'fly', x: x - 50, y: y + 125, phase: 0, reach: TONGUE, state: 'free' });
  // Including the one behind this door, three to five rooms before the next garden.
  w.roomsLeft = 2 + Math.floor(rng() * 3);
  w.hadVent = false;
  addRoom(w, end, house);
}
