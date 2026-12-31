import { type GadgetKind, shapesOf } from './gadgets.ts';
import { mix } from './maths.ts';
import { addBed, addHanging, addVent, kitFor, type Obstacle, TONGUE } from './obstacle-kit.ts';
import { GARAGE } from './obstacles-garage.ts';
import { KITCHEN } from './obstacles-kitchen.ts';
import { LOUNGE } from './obstacles-lounge.ts';
import { PLAY } from './obstacles-play.ts';
import { SHARED } from './obstacles-shared.ts';
import { WORK } from './obstacles-work.ts';
import { OUTSIDE_PALETTE, PALETTE_COUNT } from './palettes.ts';
import { CEILING, difficulty, type Door, FLOOR, LOOKS, type Room, type Theme, WALL_WIDTH, type World } from './world.ts';

/** Endless generation: which rooms come next, and what is in them. */

/** Small seeded random generator (mulberry32), so a run can be reproduced. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Each batch of rooms holds all of these, so speciality rooms come up half as often. Garages come at the end of a house instead. */
const THEMES: readonly Theme[] = [
  'living', 'living', 'bedroom', 'bedroom', 'workshop', 'office', 'kitchen', 'gym', 'bathroom', 'library',
  'playroom', 'music', 'laundry', 'greenhouse', 'attic',
];

function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/** The next room's theme, never the same one twice running. */
function nextTheme(w: World, previous: Theme): Theme {
  if (w.upcoming.every((t) => t === previous)) w.upcoming.push(...shuffle(THEMES, w.rng));
  const i = w.upcoming.findIndex((t) => t !== previous);
  return w.upcoming.splice(i, 1)[0]!;
}

/** Gentle is for beginners: the first room has bugs to follow, then only things that keep still. */
export function createWorld(seed: number, gentle = false): World {
  const rng = random(seed);
  const upcoming = shuffle(THEMES, rng);
  const theme = upcoming.pop()!;
  const palette = Math.floor(rng() * PALETTE_COUNT);
  const world: World = {
    rng,
    upcoming,
    // The first room is always lit.
    darkness: shuffle([true, false], rng),
    time: 0,
    cursor: mix(460, 640, rng()),
    chunksLeft: 2 + Math.floor(rng() * 3),
    // The first house is a small one, so it isn't long before the first trip outside.
    roomsLeft: 1 + Math.floor(rng() * 2),
    garden: { obstacles: [], treats: [], sky: [] },
    sinceLow: 0,
    sinceMiddle: 0,
    lastEnd: 0,
    gentle,
    lastPattern: '',
    lastHung: '',
    inRoom: new Set(),
    garages: [],
    mustHave: '',
    hadVent: false,
    seen: new Set(),
    rooms: [{ x0: -2000, x1: Infinity, index: 0, palette, theme, dark: false }],
    solids: [],
    vents: [],
    fans: [],
    beds: [],
    vacuums: [],
    birds: [],
    swings: [],
    toasters: [],
    stoves: [],
    people: [],
    performers: [],
    dishwashers: [],
    dominoes: [],
    gadgets: [],
    mice: [],
    showers: [],
    mirrors: [],
    cords: [],
    storms: [],
    doors: [],
    plants: [],
    bugs: [{ kind: 'fly', x: 360, y: mix(290, 380, rng()), phase: 0, reach: TONGUE, state: 'free' }],
    cats: [],
  };
  return world;
}

/** Generates rooms until at least x. */
export function extendWorld(w: World, x: number): void {
  while (w.cursor < x) {
    if (w.chunksLeft > 0) {
      w.chunksLeft--;
      addChunk(w);
      if (w.gentle && w.rooms.length === 1) w.cats = [];
    } else {
      addWall(w);
    }
  }
}

const ALL = { ...SHARED, ...LOUNGE, ...KITCHEN, ...WORK, ...PLAY, ...GARAGE };
type ObstacleName = keyof typeof ALL;
const OBSTACLES: Readonly<Record<ObstacleName, Obstacle>> = ALL;

interface Pattern {
  /** How likely, relative to the others. */
  weight: number;
  /** Difficulty from which it can appear. */
  from: number;
  /** Patterns that must have been met first. */
  after?: ObstacleName[];
}

/** What each kind of room can have in it. */
const PATTERNS: Record<Exclude<Theme, 'outside'>, Partial<Record<ObstacleName, Pattern>>> = {
  living: {
    weave: { weight: 6, from: 0.25 },
    ladder: { weight: 3, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    table: { weight: 2, from: 0 },
    swarm: { weight: 1, from: 0 },
    lamp: { weight: 2, from: 0 },
    bookcase: { weight: 2, from: 0 },
    sofa: { weight: 3, from: 0 },
    fish: { weight: 4, from: 0 },
    pool: { weight: 5, from: 0 },
    drone: { weight: 3, from: 0 },
    cattree: { weight: 5, from: 0 },
    tv: { weight: 3, from: 0 },
    pillows: { weight: 4, from: 0.05 },
    shelf: { weight: 2, from: 0 },
    armchairs: { weight: 3, from: 0.3, after: ['sofa'] },
    bird: { weight: 4, from: 0.15 },
    parrot: { weight: 5, from: 0.1 },
    person: { weight: 3, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    birdSofa: { weight: 2, from: 0.5, after: ['bird', 'sofa'] },
    cat: { weight: 3, from: 0.2 },
    vacuum: { weight: 3, from: 0.15 },
    vacuumCat: { weight: 10, from: 0.2 },
    swing: { weight: 2, from: 0.4 },
    squeeze: { weight: 1, from: 0.5 },
  },
  bedroom: {
    vacuumCat: { weight: 6, from: 0.2 },
    yoyo: { weight: 5, from: 0.05 },
    weave: { weight: 6, from: 0.25 },
    ladder: { weight: 3, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    bed: { weight: 3, from: 0 },
    wardrobe: { weight: 3, from: 0 },
    jumper: { weight: 5, from: 0 },
    sheep: { weight: 5, from: 0 },
    cattree: { weight: 4, from: 0 },
    shelf: { weight: 1, from: 0 },
    tv: { weight: 1, from: 0 },
    table: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    bookcase: { weight: 1, from: 0 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    beanbags: { weight: 3, from: 0.12, after: ['bed'] },
    lamp: { weight: 2, from: 0 },
    bird: { weight: 6, from: 0.15 },
    birds: { weight: 4, from: 0.45, after: ['bird'] },
    ceilingFan: { weight: 2, from: 0.3 },
    bedCase: { weight: 2, from: 0.45, after: ['bed'] },
    bedFan: { weight: 9, from: 0.15 },
    swing: { weight: 2, from: 0.4 },
    cat: { weight: 1, from: 0.35 },
  },
  workshop: {
    weave: { weight: 6, from: 0.25 },
    hanging: { weight: 5, from: 0 },
    canoe: { weight: 3, from: 0 },
    toolbox: { weight: 4, from: 0 },
    pigeons: { weight: 4, from: 0.05 },
    workbench: { weight: 4, from: 0 },
    sawyer: { weight: 4, from: 0 },
    headwind: { weight: 2, from: 0 },
    tailwind: { weight: 2, from: 0 },
    ceilingFan: { weight: 1, from: 0 },
    foam: { weight: 3, from: 0 },
    crates: { weight: 3, from: 0 },
    painter: { weight: 4, from: 0 },
    shelf: { weight: 2, from: 0 },
    lamp: { weight: 1, from: 0 },
    tunnel: { weight: 3, from: 0.4 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    swing: { weight: 2, from: 0.4 },
    fanTable: { weight: 2, from: 0.5, after: ['ceilingFan'] },
    squeeze: { weight: 2, from: 0.5 },
    birds: { weight: 3, from: 0.45, after: ['bird'] },
  },
  kitchen: {
    vacuumCat: { weight: 5, from: 0.2 },
    airer: { weight: 4, from: 0.05 },
    weave: { weight: 6, from: 0.25 },
    hanging: { weight: 3, from: 0 },
    toaster: { weight: 3, from: 0 },
    pans: { weight: 3, from: 0 },
    dishes: { weight: 3, from: 0 },
    chef: { weight: 4, from: 0 },
    stove: { weight: 3, from: 0.12 },
    table: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    kettle: { weight: 2, from: 0 },
    dinner: { weight: 3, from: 0.15 },
    breakfast: { weight: 3, from: 0.4, after: ['toaster', 'stove'] },
    fridge: { weight: 2, from: 0 },
    person: { weight: 2, from: 0.25 },
    lamp: { weight: 1, from: 0 },
    tunnel: { weight: 1, from: 0.4 },
    cat: { weight: 1, from: 0.35 },
  },
  gym: {
    hanging: { weight: 3, from: 0 },
    ball: { weight: 3, from: 0 },
    chinups: { weight: 3, from: 0 },
    bench: { weight: 3, from: 0 },
    runner: { weight: 2, from: 0 },
    skipper: { weight: 3, from: 0 },
    hoops: { weight: 5, from: 0 },
    rack: { weight: 2, from: 0 },
    bag: { weight: 4, from: 0 },
    headwind: { weight: 1, from: 0 },
    ceilingFan: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    person: { weight: 1, from: 0.25 },
  },
  bathroom: {
    weave: { weight: 6, from: 0.25 },
    washing: { weight: 4, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    shower: { weight: 4, from: 0 },
    dryer: { weight: 4, from: 0 },
    bubbles: { weight: 3, from: 0 },
    tub: { weight: 4, from: 0 },
    vanity: { weight: 2, from: 0 },
    toilet: { weight: 1, from: 0 },
    duck: { weight: 5, from: 0 },
    lamp: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    shelf: { weight: 1, from: 0 },
    tunnel: { weight: 1, from: 0.4 },
    cat: { weight: 1, from: 0.35 },
  },
  office: {
    vacuumCat: { weight: 5, from: 0.2 },
    weave: { weight: 6, from: 0.25 },
    screen: { weight: 6, from: 0 },
    hanging: { weight: 3, from: 0 },
    desk: { weight: 4, from: 0 },
    chairs: { weight: 3, from: 0 },
    tosser: { weight: 3, from: 0 },
    printer: { weight: 3, from: 0 },
    filing: { weight: 2, from: 0 },
    cooler: { weight: 2, from: 0 },
    shelf: { weight: 1, from: 0 },
    headwind: { weight: 1, from: 0 },
    lamp: { weight: 1, from: 0 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    squeeze: { weight: 1, from: 0.5 },
  },
  playroom: {
    yoyo: { weight: 6, from: 0 },
    weave: { weight: 6, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    train: { weight: 5, from: 0 },
    tinbird: { weight: 5, from: 0 },
    jackbox: { weight: 5, from: 0 },
    cannon: { weight: 5, from: 0 },
    drone: { weight: 5, from: 0 },
    balloons: { weight: 5, from: 0 },
    mobile: { weight: 4, from: 0 },
    blocks: { weight: 3, from: 0 },
    ball: { weight: 2, from: 0 },
    jumper: { weight: 2, from: 0.1 },
    beanbags: { weight: 2, from: 0.12 },
    pillows: { weight: 1, from: 0.2 },
    cat: { weight: 1, from: 0.35 },
  },
  music: {
    weave: { weight: 6, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    bird: { weight: 4, from: 0.15 },
    drums: { weight: 5, from: 0 },
    jukebox: { weight: 5, from: 0 },
    tuba: { weight: 5, from: 0 },
    trombone: { weight: 5, from: 0 },
    metronome: { weight: 5, from: 0 },
    disco: { weight: 3, from: 0 },
    speakers: { weight: 3, from: 0 },
    lamp: { weight: 1, from: 0 },
    cat: { weight: 1, from: 0.35 },
  },
  laundry: {
    airer: { weight: 6, from: 0 },
    lamp: { weight: 2, from: 0 },
    ladder: { weight: 3, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    washing: { weight: 5, from: 0 },
    washer: { weight: 5, from: 0 },
    socks: { weight: 4, from: 0 },
    bubbles: { weight: 4, from: 0 },
    baskets: { weight: 3, from: 0 },
    kettle: { weight: 1, from: 0.2 },
    person: { weight: 1, from: 0.25 },
    cat: { weight: 2, from: 0.3 },
  },
  greenhouse: {
    weave: { weight: 6, from: 0.25 },
    hanging: { weight: 3, from: 0 },
    flytrap: { weight: 5, from: 0 },
    sprinkler: { weight: 4, from: 0 },
    beehive: { weight: 5, from: 0 },
    toadstools: { weight: 5, from: 0 },
    gnomes: { weight: 3, from: 0 },
    planters: { weight: 2, from: 0 },
    swarm: { weight: 2, from: 0 },
    bird: { weight: 4, from: 0.1 },
    hummingbird: { weight: 6, from: 0 },
    person: { weight: 1, from: 0.25 },
  },
  attic: {
    washing: { weight: 4, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    bird: { weight: 4, from: 0.15 },
    ghost: { weight: 5, from: 0 },
    bats: { weight: 5, from: 0 },
    spider: { weight: 5, from: 0 },
    knight: { weight: 5, from: 0 },
    trunks: { weight: 3, from: 0 },
    crates: { weight: 1, from: 0 },
    cuckoo: { weight: 1, from: 0.2 },
    swing: { weight: 1, from: 0.4 },
    globe: { weight: 1, from: 0 },
    storm: { weight: 17, from: 0.1 },
  },
  garage: {
    ladder: { weight: 3, from: 0.1 },
    car: { weight: 1, from: 0 },
    motorbike: { weight: 5, from: 0 },
    tyre: { weight: 5, from: 0 },
    engine: { weight: 3, from: 0 },
    hanging: { weight: 4, from: 0 },
    boxes: { weight: 3, from: 0 },
    bikes: { weight: 4, from: 0 },
    repair: { weight: 4, from: 0 },
    pingpong: { weight: 5, from: 0 },
    headwind: { weight: 1, from: 0 },
    lamp: { weight: 1, from: 0 },
    cat: { weight: 1, from: 0.35 },
  },
  library: {
    vacuumCat: { weight: 5, from: 0.2 },
    weave: { weight: 6, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    bird: { weight: 1, from: 0.15 },
    parrot: { weight: 4, from: 0.1 },
    popupbook: { weight: 5, from: 0 },
    dominoes: { weight: 5, from: 0 },
    bookcat: { weight: 4, from: 0 },
    pool: { weight: 4, from: 0 },
    cattree: { weight: 3, from: 0 },
    cuckoo: { weight: 4, from: 0 },
    globe: { weight: 4, from: 0 },
    stacks: { weight: 3, from: 0 },
    lamp: { weight: 2, from: 0 },
    swarm: { weight: 1, from: 0 },
    shelf: { weight: 1, from: 0 },
    sofa: { weight: 1, from: 0 },
    armchairs: { weight: 2, from: 0.3, after: ['sofa'] },
    person: { weight: 1, from: 0.25 },
    cat: { weight: 1, from: 0.35 },
    squeeze: { weight: 1, from: 0.5 },
  },
};

/** No more than this many in a row that leave the top open, or the middle, and fewer once things get going. */
const openRun = (d: number) => (d > 0.35 ? 1 : 2);

/** Hangs something over furniture that was just added, if there's a fair way between them. */
function pairUp(w: World, d: number, from: { solids: number; gadgets: number; bugs: number }): boolean {
  const things = [
    ...w.solids.slice(from.solids).map((s) => ({ kind: s.kind as string, x: s.x + s.w / 2, top: s.y })),
    ...w.gadgets.slice(from.gadgets).map((g) => ({ kind: g.kind as string, x: g.x, top: Math.min(...shapesOf(g, 0).map(([, y0, , y1, r]) => Math.min(y0, y1) - r)) })),
  ];
  if (things.length === 0 || things.some((t) => t.kind === 'lamp')) return false;
  const tallest = things.reduce((a, b) => (b.top < a.top ? b : a));
  const gap = mix(255, 205, d);
  const bottom = Math.min(mix(370, 400, d), tallest.top - gap);
  if (bottom < 300) return false;
  addHanging(w, tallest.x, bottom);
  for (const b of w.bugs.slice(from.bugs)) if (Math.abs(b.x - tallest.x) < 170) b.y = Math.max(b.y, bottom + 65);
  return true;
}

/** New things are this much likelier, so each run shows its variety early. */
const UNSEEN_BONUS = 3;
/** And whatever this room's had already is this much less likely. */
const AGAIN = 0.25;

function choosePattern(w: World, d: number): ObstacleName {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  if (theme === 'outside') throw new Error('There are no obstacles outside');
  let choices = (Object.entries(PATTERNS[theme]) as [ObstacleName, Pattern][]).filter(
    ([name, p]) => name !== w.lastPattern && name !== w.lastHung && d >= p.from && (p.after ?? []).every((n) => w.seen.has(n)),
  );
  const must = choices.find(([name]) => name === w.mustHave);
  w.mustHave = '';
  if (must) return must[0];
  const last = w.lastPattern && OBSTACLES[w.lastPattern as ObstacleName];
  if (w.inRoom.size === 0 || (last && last.tiring)) choices = choices.filter(([name]) => !OBSTACLES[name].ventless);
  if (w.gentle && w.rooms.length === 1) {
    if (w.seen.size === 0) return 'swarm';
    const still = choices.filter(([name]) => OBSTACLES[name].gentle);
    if (still.length > 0) choices = still;
  }
  for (const [since, blocks] of [[w.sinceMiddle, 'middle'], [w.sinceLow, 'low']] as const) {
    if (since < openRun(d)) continue;
    const blocking = choices.filter(([name]) => OBSTACLES[name][blocks]);
    if (blocking.length > 0) choices = blocking;
  }
  const weigh = (name: string, p: Pattern) => p.weight * (w.seen.has(name) ? 1 : UNSEEN_BONUS) * (w.inRoom.has(name) ? AGAIN : 1);
  let pick = w.rng() * choices.reduce((sum, [name, p]) => sum + weigh(name, p), 0);
  for (const [name, p] of choices) {
    pick -= weigh(name, p);
    if (pick < 0) return name;
  }
  return choices[0]![0];
}

function addChunk(w: World): void {
  const d = difficulty(w.cursor);
  const pattern = choosePattern(w, d);
  w.lastPattern = pattern;
  const isNew = !w.seen.has(pattern);
  w.seen.add(pattern);
  w.inRoom.add(pattern);
  const obstacle = OBSTACLES[pattern];
  const before = { solids: w.solids.length, gadgets: w.gadgets.length, bugs: w.bugs.length };
  const cats = w.cats.length;
  // Those two choose what to hang for themselves.
  if (obstacle.low && pattern !== 'hanging' && pattern !== 'weave') w.lastHung = pattern;
  obstacle.build(kitFor(w, pattern, isNew, d));
  const paired = obstacle.pairs && d > 0.12 && w.cats.length === cats && w.rng() < mix(0.6, 0.9, d) && pairUp(w, d, before);
  w.sinceLow = paired || obstacle.low ? 0 : w.sinceLow + 1;
  w.sinceMiddle = obstacle.middle ? 0 : w.sinceMiddle + 1;
}

/** The wall of a house, with its front door open. */
function addDoor(w: World, out: Door['out'], y = FLOOR - mix(365, 320, difficulty(w.cursor))): number {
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
function addOutside(w: World): void {
  const d = difficulty(w.cursor);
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
    w.gadgets.push({
      kind: 'rollerdoor', x: x + WALL_WIDTH / 2, y: FLOOR - open, size: open - gap, period: mix(2.7, 2.3, d), phase: 0, look: 0, t: -1, startledAt: -9, poppedAt: -9,
    });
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
    w.gadgets.push({ kind, x, y, size, period, phase: rng(), look: Math.floor(rng() * LOOKS), t: -1, startledAt: -9, poppedAt: -9 });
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
    else gadget(kind, x, mix(202, 220, d), 0);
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

/** Starts the next room, which goes well with the last one. */
function addRoom(w: World, x: number, last: Room): void {
  // One house in every three ends with its garage.
  if (w.garages.length === 0) w.garages = shuffle([true, false, false], w.rng);
  const theme = w.roomsLeft === 0 && w.garages.pop() ? 'garage' : nextTheme(w, last.theme);
  if (theme === 'garage') w.mustHave = 'car';
  // Any colours but the last room's.
  const palette = (last.palette + 1 + Math.floor(w.rng() * (PALETTE_COUNT - 1))) % PALETTE_COUNT;
  if (w.darkness.length === 0) w.darkness = shuffle([true, false, false], w.rng);
  const dark = w.darkness.pop()!;
  const before = w.rooms[w.rooms.length - 1]!;
  w.rooms.push({ x0: before.x1, x1: Infinity, index: before.index + 1, palette, theme, dark });
  // Garages are smaller than other rooms.
  w.inRoom.clear();
  w.chunksLeft = theme === 'garage' ? 3 + Math.floor(w.rng() * 2) : 4 + Math.floor(w.rng() * 3);
  w.cursor = x + mix(260, 190, difficulty(w.cursor));
}

/** How often a doorway is a puppy's flap instead. */
const CATFLAPS = 0.28;

/** A wall with an opening, which leads to the next room. */
function addWall(w: World): void {
  if (w.roomsLeft === 0) return addOutside(w);
  w.roomsLeft--;
  const d = difficulty(w.cursor);
  addVent(w, d);
  w.hadVent = true;
  // Now and then the door's shut, and the only way through is the puppy's.
  const flap = w.rooms.length > 1 && w.rng() < CATFLAPS;
  // Every door stands on the floor.
  const gap = flap ? mix(214, 178, d) : mix(345, 285, d);
  const top = FLOOR - gap;
  // Leaves room to dive after the vent's lift.
  w.cursor += mix(280, 220, d) + Math.max(0, FLOOR - gap / 2 - 410) * (flap ? 2.4 : 1.5);
  const x = w.cursor;
  w.solids.push({ kind: 'wall', x, y: CEILING, w: WALL_WIDTH, h: top - CEILING });
  if (flap) {
    w.gadgets.push({ kind: 'catflap', x: x + WALL_WIDTH / 2, y: top, size: gap, period: 1, phase: 0, look: 0, t: -1, startledAt: -9, poppedAt: -9 });
  }
  w.sinceLow = 0;
  // Coming through low down, there's always an updraft to climb out on.
  w.hadVent = false;

  const room = w.rooms[w.rooms.length - 1]!;
  room.x1 = x + WALL_WIDTH / 2;
  addRoom(w, x + WALL_WIDTH, room);
}
