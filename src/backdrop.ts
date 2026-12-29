import { hitsAt, type Run } from './run.ts';
import { CEILING, FLOOR, type Mirror, type Plant, type Room, type Theme, type World } from './world.ts';

/** The pale shapes on each room's walls, and where they fit. */

type Area = readonly [left: number, top: number, right: number, bottom: number];

/** The space each shape takes up. */
const AREAS = {
  sunPainting: [-12, 150, 202, 380],
  pictures: [-6, 170, 226, 310],
  clock: [18, 168, 142, 292],
  arch: [0, 340, 200, 672],
  paintTins: [0, 204, 260, 314],
  moonPainting: [-7, 140, 217, 340],
  gears: [11, 181, 219, 363],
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
  giraffe: [12, 136, 185, 672],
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
  workshop: ['paintTins', 'clock', 'gears', 'pegboard', 'blueprint'],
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
export const DROP = 66;

/** Everything else on a wall that a plane can fly past, between two places. */
export function fixtures(w: World, from: number, to: number): Area[] {
  const areas: Area[] = [];
  const add = (left: number, top: number, right: number, bottom: number) => {
    if (right > from && left < to) areas.push([left, top, right, bottom]);
  };
  for (const s of w.storms) add(s.x, CEILING, s.x + s.w, FLOOR);
  for (const m of w.mirrors) if (isHung(w, m)) add(m.x - 10, m.y - 10, m.x + m.w + 10, m.y + m.h + 10);
  for (const s of w.showers) add(s.x - 12, CEILING, s.x + s.w + 12, FLOOR);
  for (const a of w.performers) if (a.kind === 'painter') add(a.x - 50, 160, a.x + 238, 275);
  for (const p of w.plants) if (p.kind === 'hanging' && isHung(w, p)) add(p.x - 62 * p.size, CEILING, p.x + 62 * p.size, CEILING + 325 * p.size);
  return areas;
}

/** Size of the squares that a wall's checked in. */
const CELL = 26;
/** Everything in front of a wall that a plane could hit, whatever it is and wherever it moves to, as squares. */
function obstacles(w: World, [from, top, to, bottom]: Area): Area[] {
  const areas: Area[] = [];
  // Long enough to see how far most things swing.
  const near = { ...w, solids: w.solids.filter((s) => s.x < to + CELL && s.x + s.w > from - CELL) };
  const moments = [0, 0.7, 1.4, 2.1, 2.8].map((later) => ({ world: { ...near, time: w.time + later }, caught: false }) as Run);
  for (let x = from + CELL / 2; x < to; x += CELL) {
    for (let y = top + CELL / 2; y + CELL / 2 < bottom; y += CELL) {
      if (moments.some((run) => hitsAt(run, x, y, CELL / 2))) areas.push([x - CELL / 2, y - CELL / 2, x + CELL / 2, y + CELL / 2]);
    }
  }
  return areas;
}

const hung = new WeakMap<Mirror | Plant, boolean>();
/** Whether a mirror or a hanging plant is there at all: not if something's in front of it. Settled when it's first seen. */
export function isHung(w: World, o: Mirror | Plant): boolean {
  let is = hung.get(o);
  if (is === undefined) {
    const area: Area = 'kind' in o ? [o.x - 50 * o.size, CEILING, o.x + 50 * o.size, CEILING + 300 * o.size] : [o.x, o.y, o.x + o.w, o.y + o.h];
    hung.set(o, (is = obstacles(w, area).length === 0));
  }
  return is;
}

const GAP = 12;
const overlap = (a: Area, b: Area) =>
  a[0] < b[2] + GAP && a[2] > b[0] - GAP && a[1] < b[3] + GAP && a[3] > b[1] - GAP;

export interface Placed {
  kind: Decor;
  /** Where to draw it: across, and how far down to move it. */
  x: number;
  drop: number;
  area: Area;
}

/** What's on each stretch of wall seen so far in a world, and the latest shapes, newest last. */
const decided = new WeakMap<World, { walls: Map<string, Placed | null>; recent: Decor[] }>();

/**
 * The background shapes on part of a room's wall. Each has a stretch of wall to
 * itself, and moves along it, or gives way to another, to keep clear of anything in front.
 * It's settled the first time it's seen, so that nothing's repeated too soon.
 */
export function backdrop(w: World, room: Room, from: number, to: number): Placed[] {
  const attic = room.theme === 'attic';
  // An attic's shapes go between its rafters.
  const [stretch, margin] = attic ? [520, 24] : [430, 5];
  const kinds = KINDS[room.theme];
  const placed: Placed[] = [];
  let memory = decided.get(w);
  if (!memory) decided.set(w, (memory = { walls: new Map(), recent: [] }));
  const { walls, recent } = memory;
  const start = Math.max(from, room.x0);
  const end = Math.min(to, room.x1);
  for (let i = Math.floor(start / stretch); i * stretch < end; i++) {
    const key = `${room.x0} ${i}`;
    const known = walls.get(key);
    if (known) placed.push(known);
    if (known !== undefined) continue;
    const left = Math.max(i * stretch + margin, room.x0 + 34);
    const right = Math.min((i + 1) * stretch - margin, room.x1 - 34);
    const fixed = [...fixtures(w, left, right), ...obstacles(w, [left, CEILING, right, FLOOR - CELL / 2])];
    const inFront = w.plants.filter((p) => p.kind !== 'hanging' && p.x > left - 60 && p.x < right + 60)
      .map((p): Area => [p.x - 55 * p.size, FLOOR - 230, p.x + 55 * p.size, FLOOR]);
    const spot = (kind: Decor): Placed | null => {
      const [x0, y0, x1, y1] = AREAS[kind];
      const drop = ON_FLOOR.includes(kind) ? 0 : DROP;
      const slack = right - left - (x1 - x0);
      // From the middle of its stretch outwards.
      for (let step = 0; step * 12 <= slack / 2; step++) {
        for (const side of step === 0 ? [1] : [1, -1]) {
          const x = left + slack / 2 + side * step * 12 - x0;
          const area: Area = [x + x0, y0 + drop, x + x1, y1 + drop];
          const inWay = kind === 'fireplace' || kind === 'oldRacer' ? [...fixed, ...inFront] : fixed;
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
    walls.set(key, found);
    if (!found) continue;
    recent.push(found.kind);
    placed.push(found);
  }
  return placed;
}
