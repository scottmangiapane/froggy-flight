import { hitsAt } from '../flight/hits.ts';
import { SHELF } from '../flight/intro.ts';
import type { Mirror, Plant, PlantKind } from '../world/furniture.ts';
import { POLE } from '../world/gadgets/birds.ts';
import { SCREEN } from '../world/gadgets/overhead.ts';
import { CEILING, FLOOR, type Theme, WALL_WIDTH } from '../world/space.ts';
import type { Room, World } from '../world/world.ts';

/**
 * Everything pale behind the action, and where it fits. Nothing in the background overlaps anything else.
 * Obstacles come first, then mirrors and plants, which are left out if they'd be in the way,
 * and then the shapes on the walls, which move along to wherever there's room.
 */

/** How much slower the background goes by than whatever's in front of it, so it looks further away. */
export const DEPTH = 0.08;

/** How far that moves something at this spot, when the middle of the view is here. Only things in the middle are where they really are. */
export const drift = (x: number, middle: number): number => (middle - x) * DEPTH;

/** The most it moves anything on a wide screen, and the most that brings two neighbours together. */
const DRIFT = DEPTH * 700;

const CLOSING = DEPTH * 330;

const widen = ([x0, y0, x1, y1]: Area, by: number): Area => [x0 - by, y0, x1 + by, y1];

type Area = readonly [left: number, top: number, right: number, bottom: number];

/** The space each shape takes up. */
const AREAS = {
  sunPainting: [-12, 150, 202, 380],
  pictures: [-6, 170, 226, 310],
  clock: [18, 168, 142, 292],
  arch: [0, 340, 200, 672],
  paintTins: [0, 204, 260, 314],
  moonPainting: [-7, 140, 217, 340],
  saws: [0, 170, 250, 338],
  pans: [0, 150, 270, 296],
  dumbbells: [0, 188, 260, 322],
  gymMirror: [0, 130, 300, 460],
  plates: [0, 199, 280, 324],
  utensils: [0, 180, 230, 316],
  towels: [0, 206, 240, 356],
  porthole: [4, 144, 196, 336],
  whiteboard: [0, 150, 290, 340],
  bookshelves: [0, 196, 410, 672],
  fireplace: [60, 168, 340, 672],
  rainbow: [-2, 155, 282, 314],
  balloon: [26, 126, 174, 351],
  giraffe: [12, 208, 185, 672],
  guitars: [10, 96, 234, 368],
  goldRecords: [0, 120, 278, 318],
  ribbonOfMusic: [-3, 152, 315, 293],
  soap: [0, 174, 260, 284],
  shirts: [0, 130, 270, 296],
  hangingBaskets: [-6, 58, 247, 256],
  sunflowers: [-15, 252, 254, 677],
  tools: [0, 170, 285, 314],
  roundWindow: [18, 128, 202, 312],
  dustSheet: [6, 248, 455, 672],
  portrait: [10, 110, 180, 300],
  rockingHorse: [-27, 267, 436, 674],
  lostFrog: [0, 150, 136, 338],
  medals: [0, 165, 240, 284],
  pushUps: [0, 150, 200, 340],
  pegboard: [0, 160, 280, 330],
  blueprint: [0, 170, 220, 320],
  toothbrushes: [0, 188, 190, 318],
  seashells: [-10, 149, 230, 312],
  ironingBoard: [10, 133, 80, 406],
  oddSocks: [-5, 160, 265, 262],
  treasureMap: [0, 160, 260, 330],
  butterflies: [-10, 134, 220, 307],
  seedPackets: [-5, 158, 255, 254],
  ivy: [0, 300, 150, 672],
  frogFamily: [-12, 124, 242, 317],
  catPainting: [-12, 114, 172, 347],
  winner: [-2, 124, 262, 340],
  trophies: [0, 176, 270, 306],
  chequeredFlag: [0, 150, 210, 330],
  oldRacer: [0, 500, 414, 672],
  numberPlates: [0, 160, 240, 316],
} satisfies Record<string, Area>;

export type Decor = keyof typeof AREAS;

/** Which of them each kind of room has. */
const KINDS: Record<Theme, readonly Decor[]> = {
  outside: [],
  living: ['sunPainting', 'pictures', 'arch', 'clock', 'frogFamily', 'catPainting'],
  bedroom: ['moonPainting', 'pictures', 'sunPainting', 'clock', 'catPainting'],
  workshop: ['paintTins', 'clock', 'saws', 'pegboard', 'blueprint'],
  kitchen: ['plates', 'pans', 'sunPainting', 'utensils', 'clock'],
  gym: ['dumbbells', 'clock', 'gymMirror', 'medals', 'pushUps'],
  bathroom: ['towels', 'porthole', 'pictures', 'toothbrushes', 'seashells'],
  office: ['whiteboard', 'clock', 'sunPainting', 'paintTins', 'frogFamily'],
  library: ['bookshelves', 'fireplace', 'bookshelves', 'sunPainting', 'treasureMap', 'butterflies'],
  playroom: ['rainbow', 'balloon', 'giraffe', 'sunPainting'],
  music: ['guitars', 'goldRecords', 'ribbonOfMusic', 'pictures'],
  laundry: ['soap', 'shirts', 'towels', 'ironingBoard', 'oddSocks'],
  greenhouse: ['hangingBaskets', 'sunflowers', 'tools', 'seedPackets', 'ivy'],
  attic: ['roundWindow', 'dustSheet', 'portrait', 'roundWindow', 'rockingHorse'],
  garage: ['winner', 'oldRacer', 'trophies', 'chequeredFlag', 'pegboard', 'numberPlates'],
};

/** Rooms where somebody might put up a poster, and how rarely, so that it's a treat to spot: one stretch of wall in this many. */
const POSTERED: readonly Theme[] = ['living', 'bedroom', 'workshop', 'kitchen', 'gym', 'office', 'library', 'music', 'laundry', 'garage'];

const POSTER_EVERY = 150;

/** Background shapes that stand on the floor. */
const ON_FLOOR: readonly Decor[] = ['arch', 'bookshelves', 'fireplace', 'giraffe', 'sunflowers', 'dustSheet', 'rockingHorse', 'ivy', 'oldRacer'];

/** Whatever hangs on the wall was drawn for a taller one, so it's moved down by this. */
export const DROP = 96;

/** How far each plant, or whatever a garage has instead, reaches: left, right, and up or down. */
const REACH: Record<PlantKind, readonly [left: number, right: number, tall: number]> = {
  fern: [92, 92, 182], snake: [62, 62, 226], rubber: [80, 80, 308], hanging: [62, 62, 325],
  broom: [62, 64, 214], tins: [66, 62, 118], cones: [58, 72, 126], can: [78, 64, 108], scooter: [70, 62, 138], skateboard: [24, 40, 142],
};

type Ornament = Mirror | Plant;

function areaOf(o: Ornament): Area {
  if (!('kind' in o)) return [o.x, o.y, o.x + o.w, o.y + o.h];
  const [left, right, tall] = REACH[o.kind].map((reach) => reach * o.size) as [number, number, number];
  return o.kind === 'hanging' ? [o.x - left, CEILING, o.x + right, CEILING + tall] : [o.x - left, FLOOR - tall, o.x + right, FLOOR];
}

/** Whatever a plane can fly past but is always there. */
function fixtures(w: World): Area[] {
  return [
    [SHELF.x, CEILING, SHELF.x + SHELF.w, FLOOR],
    // Front doors open into the room.
    ...w.doors.filter((o) => o.out < 0).map((o): Area => [o.x, o.y, o.x + WALL_WIDTH + 134, FLOOR]),
    // A gust blows the curtains well past the window.
    ...w.storms.map((s): Area => [s.x, CEILING, s.x + s.w + 140, FLOOR]),
    ...w.showers.map((s): Area => [s.x - 12, CEILING, s.x + s.w + 12, FLOOR]),
    ...w.performers.filter((a) => a.kind === 'painter').map((a): Area => [a.x - 50, 190, a.x + 238, 295]),
    // A projector's picture, before the screen comes down.
    ...w.gadgets.filter((g) => g.kind === 'screen').map((g): Area => [g.x - SCREEN.half, CEILING, g.x + SCREEN.half + SCREEN.past, g.y]),
    ...w.cords.map((c): Area => [c.x - 12, c.top, c.x + 12, c.bottom]),
    ...w.gadgets.filter((g) => g.kind === 'parrot').map((g): Area => [g.x - 40, POLE.top, g.x + 26, FLOOR]),
    ...w.birds.map((b): Area => [b.x - 40, CEILING, b.x + 40, b.y + 24]),
    ...w.mice.map((m): Area => (m.kind === 'dreamer' ? [m.x - 21, FLOOR - 75, m.x + 66, FLOOR] : [m.x - 162, FLOOR - 45, m.x + 21, FLOOR])),
  ];
}

/** Something slow that can be done a little at a time, so it never holds up a frame. */
type Work<T> = Generator<undefined, T>;

function finish<T>(work: Work<T>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** Size of the squares that a wall's checked in. */
const CELL = 26;

/** Everything in front of a wall that a plane could hit, whatever it is and wherever it moves to, as squares. */
function* obstacles(w: World, [from, top, to, bottom]: Area): Work<Area[]> {
  const areas: Area[] = [];
  // Long enough to see how far most things swing, and where whatever's waiting for the plane will go.
  const near = { ...w, solids: w.solids.filter((s) => s.x < to + CELL && s.x + s.w > from - CELL) };
  const moments = [0, 0.7, 1.4, 2.1, 2.8].map((later): World => ({
    ...near, time: w.time + later, gadgets: later === 0 ? w.gadgets : w.gadgets.map((g) => (g.t < 0 ? { ...g, t: later } : g)),
  }));
  // Touching the floor counts as a hit, so stop just short of it.
  const lowest = Math.min(bottom, FLOOR - 1) - CELL / 2;
  for (let x = from + CELL / 2; x < to; x += CELL) {
    for (let y = top + CELL / 2; y < lowest; y += CELL) {
      if (moments.some((world) => hitsAt(world, x, y, CELL / 2))) areas.push([x - CELL / 2, y - CELL / 2, x + CELL / 2, y + CELL / 2]);
    }
    yield;
  }
  return areas;
}

const GAP = 12;

const overlap = (a: Area, b: Area) =>
  a[0] < b[2] + GAP && a[2] > b[0] - GAP && a[1] < b[3] + GAP && a[3] > b[1] - GAP;

const fits = new WeakMap<Ornament, boolean>();

/** Whether there's room for a mirror or a plant. If not, it's left out. Settled when it's first seen. */
export const hasRoom = (w: World, o: Ornament): boolean => fits.get(o) ?? finish(findRoom(w, o));

function* findRoom(w: World, o: Ornament): Work<boolean> {
  const area = widen(areaOf(o), DRIFT);
  const has = !fixtures(w).some((f) => overlap(area, f)) && (yield* obstacles(w, area)).length === 0;
  // It may have been needed, and settled, in the meantime.
  if (!fits.has(o)) fits.set(o, has);
  return fits.get(o)!;
}

interface Placed {
  kind: Decor;
  /** Where to draw it: across, and how far down to move it. */
  x: number;
  drop: number;
  area: Area;
}

interface Memory {
  /** What's on each stretch of wall seen so far. */
  walls: Map<string, Placed | null>;
  /** The latest shapes, newest last. */
  recent: Decor[];
  /** The stretch that's being settled ahead of time. */
  ahead: { key: string; work: Work<Placed | null> } | null;
}

const decided = new WeakMap<World, Memory>();

function memoryOf(w: World): Memory {
  let memory = decided.get(w);
  if (!memory) decided.set(w, (memory = { walls: new Map(), recent: [], ahead: null }));
  return memory;
}

/** An attic's shapes go between its rafters. */
const stretchOf = (room: Room): readonly [stretch: number, margin: number] => (room.theme === 'attic' ? [520, 24] : [430, 5]);

const keyOf = (room: Room, i: number) => `${room.x0} ${i}`;

/**
 * The background shapes on part of a room's wall. Each has a stretch of wall to
 * itself, and moves along it, or gives way to another, to keep clear of anything in front.
 * It's settled the first time it's seen, so that nothing's repeated too soon.
 */
export function backdrop(w: World, room: Room, from: number, to: number): Placed[] {
  const [stretch] = stretchOf(room);
  const placed: Placed[] = [];
  const memory = memoryOf(w);
  const start = Math.max(from, room.x0);
  const end = Math.min(to, room.x1);
  for (let i = Math.floor(start / stretch); i * stretch < end; i++) {
    const key = keyOf(room, i);
    let here = memory.walls.get(key);
    if (here === undefined) here = finish(memory.ahead?.key === key ? memory.ahead.work : settle(w, room, i, memory));
    if (here) placed.push(here);
  }
  return placed;
}

/** How far past the edge of the view walls are settled, and how much is done each frame. */
const AHEAD = 1000;

const STEPS = 2;

/** Settles walls and ornaments before they're seen. All at once, it takes long enough to drop a frame. Call every frame. */
export function lookAhead(w: World, right: number): void {
  const memory = memoryOf(w);
  for (let step = 0; step < STEPS; step++) {
    memory.ahead ??= nextAhead(w, right, memory);
    if (!memory.ahead) return;
    if (memory.ahead.work.next().done) memory.ahead = null;
  }
}

/** The first stretch of wall out of view that isn't settled. */
function nextAhead(w: World, right: number, memory: Memory): Memory['ahead'] {
  for (const room of w.rooms) {
    if (room.theme === 'outside' || room.x1 < right || room.x0 > right + AHEAD) continue;
    const [stretch] = stretchOf(room);
    const end = Math.min(right + AHEAD, room.x1);
    for (let i = Math.floor(Math.max(right, room.x0) / stretch); i * stretch < end; i++) {
      const key = keyOf(room, i);
      if (!memory.walls.has(key)) return { key, work: settle(w, room, i, memory) };
    }
  }
  return null;
}

/** Decides what goes on one stretch of a room's wall. */
function* settle(w: World, room: Room, i: number, { walls, recent }: Memory): Work<Placed | null> {
  const [stretch, margin] = stretchOf(room);
  const kinds = KINDS[room.theme];
  const left = Math.max(i * stretch + margin, room.x0 + 34);
  const right = Math.min((i + 1) * stretch - margin, room.x1 - 34);
  const near: Ornament[] = [];
  for (const o of [...w.mirrors, ...w.plants]) {
    const [x0, , x1] = areaOf(o);
    if (x1 > left - GAP && x0 < right + GAP && (fits.get(o) ?? (yield* findRoom(w, o)))) near.push(o);
  }
  const inWay = [
    ...near.map((o) => widen(areaOf(o), CLOSING)),
    ...[...fixtures(w), ...(yield* obstacles(w, [left - DRIFT, CEILING, right + DRIFT, FLOOR]))].map((f) => widen(f, DRIFT)),
  ];
  const spot = (kind: Decor): Placed | null => {
    const [x0, y0, x1, y1] = AREAS[kind];
    const drop = ON_FLOOR.includes(kind) ? 0 : DROP;
    const slack = right - left - (x1 - x0);
    // From the middle of its stretch outwards.
    for (let step = 0; step * 12 <= slack / 2; step++) {
      for (const side of step === 0 ? [1] : [1, -1]) {
        const x = left + slack / 2 + side * step * 12 - x0;
        const area: Area = [x + x0, y0 + drop, x + x1, y1 + drop];
        if (!inWay.some((f) => overlap(area, f))) return { kind, x, drop, area };
      }
    }
    return null;
  };
  // Somebody misses their pet.
  const postered = POSTERED.includes(room.theme) && Math.abs(Math.floor(room.x0) + i) % POSTER_EVERY === 0;
  // Each in turn, leaving any seen lately until last. A bare wall beats the same thing twice running.
  const turn = kinds.map((_, k) => kinds[(((i + k) % kinds.length) + kinds.length) % kinds.length]!);
  const lately = (kind: Decor) => recent.slice(-3).lastIndexOf(kind);
  const order = turn.filter((kind) => kind !== recent.at(-1)).sort((a, b) => lately(a) - lately(b));
  let found: Placed | null = null;
  for (const kind of postered ? ['lostFrog' as const, ...order] : order) if ((found = spot(kind))) break;
  walls.set(keyOf(room, i), found);
  if (found) recent.push(found.kind);
  return found;
}
