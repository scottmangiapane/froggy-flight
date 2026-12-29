import { airTime, FALL, fallTime } from './fall.ts';
import { CANNON, HOOP, KID, POOL, type Gadget, gadgetWind, type GadgetKind, shapesOf, stepGadget } from './gadgets.ts';
import { OUTSIDE_PALETTE, PALETTE_COUNT } from './palettes.ts';
import type { Plane } from './plane.ts';

/** The house: data, cat behaviour and endless generation. No drawing here. */
/** The part of the world that has to fit on screen: a little of the ceiling, down to a little of the floor. */
export const WORLD_TOP = 116;
export const WORLD_HEIGHT = 576;
export const CEILING = 134;
export const FLOOR = 672;

export type SolidKind = 'table' | 'lamp' | 'cord' | 'bookcase' | 'wall' | 'blades' | 'fan' | 'cabinet' | 'crate' | 'counter' | 'stove' | 'toaster' | 'kettle' | 'fridge' | 'seat' | 'rack'
  | 'pipes' | 'beam' | 'duct' | 'hood' | 'pan' | 'plates' | 'media' | 'tv' | 'wardrobe' | 'shelf' | 'trinket' | 'toilet' | 'cistern'
  | 'monitor' | 'printer' | 'filing' | 'cooler' | 'post' | 'perch' | 'basin' | 'bin'
  | 'clock' | 'globe' | 'books' | 'piano' | 'speaker' | 'basket' | 'planter' | 'trunk';
/** 'outside' is the way from one house to the next, rather than a room. */
export type Theme = 'outside' | 'living' | 'bedroom' | 'workshop' | 'kitchen' | 'gym' | 'bathroom' | 'office' | 'library'
  | 'playroom' | 'music' | 'laundry' | 'greenhouse' | 'attic';

export interface Solid {
  kind: SolidKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Picks between versions of the same kind: what's on a screen, or which ornament. */
  look?: number;
}

export interface Vent {
  x: number;
  w: number;
  strength: number;
}

/** Moving air from a ceiling fan (down) or a desk fan (sideways). */
export interface Fan {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Upward and rightward push at full power. */
  up: number;
  push: number;
  /** Seconds per on/off cycle, or 0 if always on. */
  period: number;
}

export type BedKind = 'bed' | 'sofa' | 'armchair' | 'beanbag' | 'pouf' | 'ball' | 'tub' | 'chair' | 'drum' | 'toadstool' | 'lilypad' | 'trampoline';

interface BedShape {
  height: number;
  /** How strongly it throws the plane back up. */
  power: number;
  /** Radius of its top corners, or a shape that's round all over. */
  round: number | 'dome' | 'ball';
  /** Landing within this far of its top is a bounce; any lower is a crash. */
  depth: number;
}

export const BED_KINDS: Record<BedKind, BedShape> = {
  bed: { height: 84, power: 1, round: 16, depth: 34 },
  sofa: { height: 104, power: 1, round: 28, depth: 34 },
  armchair: { height: 118, power: 1, round: 36, depth: 40 },
  beanbag: { height: 78, power: 0.95, round: 'dome', depth: 42 },
  pouf: { height: 76, power: 1.3, round: 'dome', depth: 42 },
  chair: { height: 112, power: 1.2, round: 22, depth: 36 },
  tub: { height: 104, power: 1.05, round: 26, depth: 34 },
  drum: { height: 96, power: 1.35, round: 8, depth: 34 },
  toadstool: { height: 118, power: 1.25, round: 'dome', depth: 44 },
  lilypad: { height: 40, power: 1.3, round: 14, depth: 34 },
  trampoline: { height: 88, power: 1.45, round: 8, depth: 36 },
  ball: { height: 150, power: 1.2, round: 'ball', depth: 62 },
};

/** Height of its surface at x, or Infinity beside it. Drawing and collisions share this. */
export function bedTop(b: Bed, x: number): number {
  const half = b.w / 2;
  const across = Math.abs(x - b.x - half);
  if (across >= half) return Infinity;
  const { round, height } = BED_KINDS[b.kind];
  if (round === 'dome') return FLOOR - height * (1 - (across / half) ** 2.6) ** (1 / 2.6);
  const r = round === 'ball' ? half : round;
  const inset = across - (half - r);
  return inset > 0 ? b.y + r - Math.sqrt(r * r - inset * inset) : b.y;
}

/** Something soft to bounce on. y is its top. */
export interface Bed {
  kind: BedKind;
  x: number;
  y: number;
  w: number;
  /** World time of the last bounce, for drawing. */
  hitAt: number;
  /** Where it landed. */
  hitX: number;
}

/** Robot vacuum: patrols from x to x + w and blows air upward. */
export interface Vacuum {
  x: number;
  w: number;
  period: number;
  phase: number;
}

export type BugKind = 'fly' | 'moth' | 'dragonfly' | 'butterfly';

/** Something for the frog to eat. x and y are the middle of its patch. */
export interface Bug {
  kind: BugKind;
  x: number;
  y: number;
  phase: number;
  /** How close the frog must get. */
  reach: number;
  state: 'free' | 'caught' | 'missed';
}

export interface Cat {
  x: number;
  /** Surface the cat sits on. */
  y: number;
  jump: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** Set when the cat is riding a vacuum. */
  ride?: Vacuum;
}

export interface Room {
  x0: number;
  x1: number;
  index: number;
  /** Which colours it uses. */
  palette: number;
  theme: Theme;
  /** Lights off: air can't be seen, and bugs are worth double. */
  dark: boolean;
}

/** Waits on a perch, then flies at the plane's height. */
export interface Bird {
  x: number;
  y: number;
  /** Where it aims, relative to the plane. */
  offset: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** Height it's flying to, fixed at take-off so it can be dodged. */
  targetY: number;
  /** World time it was scared off its perch, or -1. */
  fledAt: number;
}

/** A lamp or punchbag swinging from the ceiling. x is its pivot. */
export interface Swing {
  kind: 'lamp' | 'bag';
  x: number;
  length: number;
  /** Radians either side. */
  swing: number;
  period: number;
  phase: number;
}

/** Pops up two slices of toast, or sheets of paper, on a cycle. x is its middle, y its top. */
export interface Toaster {
  kind: 'toast' | 'paper' | 'sock';
  x: number;
  y: number;
  period: number;
  phase: number;
}

/** A skillet that flares up. In between, its heat gives lift. */
export interface Stove {
  x: number;
  y: number;
  period: number;
  phase: number;
}

/** Number of different-looking people. */
export const LOOKS = 375;

/** Someone sitting at a table, or standing or walking about. */
export interface Person {
  x: number;
  /** Chest height: the tabletop, for anyone sitting. */
  y: number;
  standing: boolean;
  /** Whether they grab at the plane, or are too busy with their phone. */
  grabs: boolean;
  /** They walk this far either side of home, until they notice the plane. */
  home: number;
  walk: number;
  phase: number;
  /** Picks skin, hair, style and shirt; see LOOKS. */
  look: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
  /** World time they last got a fright, or -1. */
  startledAt: number;
  /** Where they grab, fixed when the arm shoots out. */
  targetX: number;
  targetY: number;
}

/** Someone washing up, who fumbles a plate when the plane gets close. */
export interface Dishwasher {
  x: number;
  /** Chest height. */
  y: number;
  /** See LOOKS. */
  look: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
}

/** Running water, which soaks the paper. */
export interface Shower {
  x: number;
  w: number;
}

/** A mirror on the back wall. The plane shows up in it as it passes. */
export interface Mirror {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Someone busy doing the same thing over and over: working out, painting,
 * jumping on the bed. They never go for the plane.
 */
export interface Performer {
  kind: 'bench' | 'chinups' | 'runner' | 'jumper' | 'pillows' | 'painter' | 'dryer' | 'tosser' | 'bookcat' | 'cuckoo';
  x: number;
  /** The bench, the bar they hang from, what children stand on, or else chest height. */
  y: number;
  period: number;
  phase: number;
  /** See LOOKS. */
  look: number;
  /** World time they last got a fright, or -9. */
  startledAt: number;
  /** Seconds since a pillow fight noticed the plane, once it has. */
  t?: number;
}

/** Someone on a stepladder who loses their balance and knocks over a row of bookcases. */
export interface Domino {
  /** Where they stand, just before the first bookcase. */
  x: number;
  /** Chest height. */
  y: number;
  /** See LOOKS. */
  look: number;
  /** How many bookcases, and how tall they are. */
  count: number;
  height: number;
  /** Seconds since they noticed the plane, or -1. */
  t: number;
  /** World time they last got a fright, or -9. */
  startledAt: number;
}

/** Brushing it flips the lights in its room. Doesn't affect flight. */
export interface PullCord {
  x: number;
  top: number;
  bottom: number;
  pulledAt: number;
}

/** An open window. x and w cover the part of the room its gusts reach. */
export interface Storm {
  x: number;
  w: number;
  push: number;
  up: number;
  /** Whether rain blows in with the gusts. */
  rain: boolean;
  period: number;
  phase: number;
}

export type PlantKind = 'fern' | 'snake' | 'rubber' | 'hanging';

/** A house plant against the back wall. Only for show. */
export interface Plant {
  kind: PlantKind;
  x: number;
  /** Differs between plants of the same kind. */
  size: number;
}

/** Lives behind the skirting board. Runs for its hole as the plane comes near. Only for show. */
export interface Mouse {
  x: number;
  /** World time it bolted, or -1. */
  ranAt: number;
}

/** A front door, standing open. Its opening goes all the way down to the ground. */
export interface Door {
  /** The left of the wall it's in. */
  x: number;
  /** The top of the opening. */
  y: number;
  /** Which side of the wall is outside: 1 for the right, -1 for the left. */
  out: 1 | -1;
}

export interface World {
  rng: () => number;
  /** Seconds since launch; drives everything that moves by itself. */
  time: number;
  /** Everything left of this has been generated. */
  cursor: number;
  chunksLeft: number;
  lastPattern: string;
  /** Whether the last obstacle had a vent before it. */
  hadVent: boolean;
  /** Patterns met so far, so each new thing is first seen on its own. */
  seen: Set<string>;
  /** Themes still to come, in a random order. */
  upcoming: Theme[];
  /** What's still to come outside, in a random order, before anything comes round again. */
  garden: { obstacles: GadgetKind[]; treats: Treat[] };
  /** Obstacles in a row that could be passed by staying high. */
  sinceLow: number;
  /** Whether this is a beginner's first room. */
  gentle: boolean;
  /** Rooms still to come before going outside. */
  roomsLeft: number;
  /** Whether each of the next few rooms is dark: one in every three is. */
  darkness: boolean[];
  rooms: Room[];
  solids: Solid[];
  vents: Vent[];
  fans: Fan[];
  beds: Bed[];
  vacuums: Vacuum[];
  birds: Bird[];
  swings: Swing[];
  toasters: Toaster[];
  stoves: Stove[];
  people: Person[];
  performers: Performer[];
  dishwashers: Dishwasher[];
  dominoes: Domino[];
  gadgets: Gadget[];
  mice: Mouse[];
  showers: Shower[];
  mirrors: Mirror[];
  cords: PullCord[];
  storms: Storm[];
  doors: Door[];
  plants: Plant[];
  bugs: Bug[];
  cats: Cat[];
}

const CAT_NOTICE = 340;
export const CAT_CROUCH = 0.55;
export const CAT_LEAP = 0.95;
export const WALL_WIDTH = 34;
export const VACUUM_HEIGHT = 24;
export const VACUUM_WIDTH = 88;
export const VACUUM_DRAFT = 150;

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

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 at the start, 0.5 after roughly 20 seconds, approaching 1. */
export const difficulty = (x: number) => Math.max(0, x) / (Math.max(0, x) + 6000);

/** Each batch of rooms holds all of these, so speciality rooms come up half as often. */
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
    garden: { obstacles: [], treats: [] },
    sinceLow: 0,
    gentle,
    lastPattern: '',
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

/** Forgets everything well behind x. */
export function trimWorld(w: World, x: number): void {
  w.rooms = w.rooms.filter((r) => r.x1 > x);
  w.solids = w.solids.filter((s) => s.x + s.w > x);
  w.vents = w.vents.filter((v) => v.x + v.w > x);
  w.fans = w.fans.filter((f) => f.x + f.w > x);
  w.beds = w.beds.filter((b) => b.x + b.w > x);
  w.vacuums = w.vacuums.filter((v) => v.x + v.w > x);
  w.bugs = w.bugs.filter((b) => b.x > x);
  w.cats = w.cats.filter((c) => c.x > x);
  w.birds = w.birds.filter((b) => b.x > x);
  w.swings = w.swings.filter((s) => s.x + 250 > x);
  w.toasters = w.toasters.filter((t) => t.x + 60 > x);
  w.stoves = w.stoves.filter((s) => s.x + 100 > x);
  w.dishwashers = w.dishwashers.filter((p) => p.x + 300 > x);
  w.gadgets = w.gadgets.filter((g) => g.x + 450 > x);
  w.mice = w.mice.filter((m) => m.x + 300 > x);
  w.dominoes = w.dominoes.filter((o) => dominoEnd(o) > x);
  w.showers = w.showers.filter((s) => s.x + s.w > x);
  w.mirrors = w.mirrors.filter((m) => m.x + m.w > x);
  w.performers = w.performers.filter((a) => a.x + 400 > x);
  w.people = w.people.filter((p) => p.x + 300 > x);
  w.cords = w.cords.filter((c) => c.x > x);
  w.storms = w.storms.filter((s) => s.x + s.w > x);
  w.plants = w.plants.filter((p) => p.x > x);
  w.doors = w.doors.filter((o) => o.x + 250 > x);
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Where the middle of a vacuum is. */
export const vacuumX = (v: Vacuum, time: number) =>
  v.x + v.w / 2 + (Math.sin((time / v.period + v.phase) * Math.PI * 2) * v.w) / 2;

/** How hard a fan is blowing, 0 to 1. */
export const fanPower = (f: Fan, time: number) =>
  f.period === 0 ? 1 : clamp01(0.5 + 1.3 * Math.sin((time / f.period) * Math.PI * 2));

export interface Wind {
  up: number;
  push: number;
  /** 0 to 1, or less than 0 for hot air that dries the paper. */
  rain: number;
}

/**
 * How much harder rising air blows for being near where it comes from, which
 * rescues anyone low down. There's nothing extra by the end of its reach.
 */
export const rush = (source: number, y: number, reach = 272) => 1 + 0.45 * clamp01(1 - (source - y) / reach);

/** Outside, the wind swirls upwards this often, across the whole garden. */
const UPDRAFT_PERIOD = 4;
const UPDRAFT_WARNING = 0.7;
const UPDRAFT_SECONDS = 1.6;
/** Enough rain to keep paper damp, though an updraft dries it a little. */
const DRIZZLE = 0.48;
/** How far from the next house its shelter reaches. */
export const SHELTER = 320;

const updraftCycle = (time: number) => time % UPDRAFT_PERIOD;

/** How hard the updraft outside is blowing, 0 to 1. */
export function updraft(time: number): number {
  const t = (updraftCycle(time) - UPDRAFT_WARNING) / UPDRAFT_SECONDS;
  return t > 0 && t < 1 ? Math.min(1, Math.sin(t * Math.PI) * 1.7) : 0;
}

/** Rises from 0 to 1 as leaves stir before an updraft. */
export function updraftWarning(time: number): number {
  const t = updraftCycle(time);
  return t < UPDRAFT_WARNING ? t / UPDRAFT_WARNING : 0;
}

/** How far windmills outside have turned. They race as an updraft gathers. */
export function updraftSpin(time: number): number {
  const early = time + 0.5;
  const u = clamp01((early % UPDRAFT_PERIOD) / (UPDRAFT_WARNING + UPDRAFT_SECONDS));
  return time * 1.6 + (Math.floor(early / UPDRAFT_PERIOD) + 1 - (1 - u) ** 2) * Math.PI * 12;
}

/** From 0 as an updraft starts to 1 as the next is about to be. */
export const updraftAge = (time: number): number =>
  Math.max(0, (updraftCycle(time) - UPDRAFT_WARNING) / (UPDRAFT_PERIOD - UPDRAFT_WARNING));

/** Lightning outside, from 0 to 1. */
export const skyFlash = (time: number): number => glare(time % 7.3);

/** How bright a flash of lightning is: up quickly, but not at once, then dying away. */
const glare = (t: number) => Math.min(1, t / 0.08) * Math.max(0, 1 - t / 0.65) ** 1.5;

export function windAt(w: World, x: number, y: number): Wind {
  const wind = { up: 0, push: 0, rain: 0 };
  const garden = roomAt(w, x);
  if (garden.theme === 'outside') {
    // The next house shelters its door, so nobody's thrown at the wall above it.
    const rising = updraft(w.time) * clamp01((garden.x1 - SHELTER - x) / 300);
    // A steady tailwind, easing off while it blows upwards instead.
    wind.push += (110 + 35 * Math.sin(w.time * 0.9)) * (1 - 0.6 * rising);
    wind.up += 390 * rising * rush(FLOOR, y) * clamp01((y - CEILING) / 160);
    wind.rain += DRIZZLE;
  }
  for (const s of w.storms) {
    if (x > s.x + WINDOW_INSET && x < s.x + s.w) {
      const power = gustPower(s, w.time);
      wind.push += s.push * power;
      wind.up += s.up * power;
      if (s.rain) wind.rain += power;
    }
  }
  for (const g of w.gadgets) gadgetWind(g, w.time, x, y, wind);
  for (const s of w.showers) {
    if (x > s.x && x < s.x + s.w && y > SHOWER_HEAD) {
      wind.rain += 1;
      wind.up -= 40;
    }
  }
  for (const a of w.performers) {
    if (a.kind !== 'dryer' || Math.abs(a.x - x) > DRYER_REACH + 70) continue;
    const { x: fromX, y: fromY, aim } = dryerPose(a, w.time);
    const [dx, dy] = [x - fromX, y - fromY];
    const along = -dx * Math.sin(aim) - dy * Math.cos(aim);
    const across = Math.abs(dx * Math.cos(aim) - dy * Math.sin(aim));
    if (along < 0 || along > DRYER_REACH || across > 34 + along * 0.24) continue;
    const power = 1 - (0.6 * along) / DRYER_REACH;
    wind.up += 430 * Math.cos(aim) * power * clamp01((y - CEILING) / 150);
    wind.push -= 210 * Math.sin(aim) * power;
    // The opposite of rain.
    wind.rain -= 1;
  }
  for (const v of w.vents) {
    if (x < v.x || x > v.x + v.w) continue;
    // Fades near the ceiling so the plane isn't pinned against it.
    wind.up += v.strength * rush(FLOOR, y) * clamp01((y - CEILING) / 140);
  }
  for (const v of w.vacuums) {
    if (Math.abs(x - vacuumX(v, w.time)) < VACUUM_DRAFT / 2) {
      wind.up += 420 * rush(FLOOR - VACUUM_HEIGHT, y) * clamp01((y - 250) / 130);
    }
  }
  for (const s of w.stoves) {
    // Fades well below the hood, so as not to throw anyone into it.
    if (Math.abs(x - s.x) < STOVE_DRAFT / 2) wind.up += 360 * stoveHeat(s, w.time) * rush(s.y, y) * clamp01((y - 280) / 130);
  }
  for (const f of w.fans) {
    if (x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) {
      const power = fanPower(f, w.time);
      // A ceiling fan's downdraft weakens towards the floor.
      wind.up += f.up * power * (f.up < 0 ? 1 - (0.7 * (y - f.y)) / f.h : rush(f.y + f.h, y));
      // A desk fan is strongest beside it, and weakest at the far end.
      const along = f.push > 0 ? (x - f.x) / f.w : 1 - (x - f.x) / f.w;
      wind.push += f.push * power * (f.up === 0 ? 1.3 - 0.6 * along : 1);
    }
  }
  return wind;
}

/** Height the water starts from. */
export const SHOWER_HEAD = 212;

export const STOVE_DRAFT = 170;
const FLAME_WARNING = 1;
const FLAME_SECONDS = 0.85;

/** Seconds into a repeating cycle. */
const cycle = (o: { period: number; phase: number }, time: number) =>
  ((time / o.period + o.phase) % 1) * o.period;

/** Height of the skillet's flame, or 0 between bursts. */
export function flameHeight(s: Stove, time: number): number {
  const t = cycle(s, time) - FLAME_WARNING;
  if (t < 0 || t > FLAME_SECONDS) return 0;
  return 205 * Math.sin((t / FLAME_SECONDS) * Math.PI) ** 0.5;
}

/** Rises from 0 to 1 while the skillet sizzles before a burst. */
export function sizzle(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING ? t / FLAME_WARNING : 0;
}

const GUST_WARNING = 0.8;
const GUST_SECONDS = 1.5;

/** From each end of a storm to the glass. What blows in is carried on past the far side. */
export const WINDOW_INSET = 70;

/** How hard the wind is blowing in, 0 to 1. */
export function gustPower(s: Storm, time: number): number {
  const t = (cycle(s, time) - GUST_WARNING) / GUST_SECONDS;
  return t > 0 && t < 1 ? Math.min(1, Math.sin(t * Math.PI) * 1.5) : 0;
}

/** Rises from 0 to 1 as the curtains stir before a gust. */
export function gustWarning(s: Storm, time: number): number {
  const t = cycle(s, time);
  return t < GUST_WARNING ? t / GUST_WARNING : 0;
}

/** One flash of lightning as the warning begins, from 0 to 1. */
export function lightning(s: Storm, time: number): number {
  return glare(cycle(s, time));
}

/** The same, but only as bright as the window is in view. Without its window, it looks as if the lights are faulty. */
export function lightningSeen(s: Storm, time: number, left: number, right: number): number {
  const x = s.x + WINDOW_INSET;
  const w = s.w - WINDOW_INSET * 2;
  const inView = (Math.min(right, x + w) - Math.max(left, x)) / Math.min(w, right - left);
  return lightning(s, time) * clamp01((inView - 0.35) / 0.3);
}

/** How strongly the stove's heat rises: none during a burst, then it builds up again gently. */
export function stoveHeat(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING
    ? Math.min(1, (FLAME_WARNING - t) / 0.2)
    : clamp01((t - FLAME_WARNING - FLAME_SECONDS) / 0.8);
}

const TOAST_WARNING = 0.7;
const TOAST_HEIGHT = 335;

/** Rises from 0 to 1 while the toaster rattles before popping. */
export function toasterHeat(t: Toaster, time: number): number {
  const c = cycle(t, time);
  return c < TOAST_WARNING ? c / TOAST_WARNING : 0;
}

/** The slices currently in the air. */
export function toastPoses(t: Toaster, time: number): { x: number; y: number; angle: number }[] {
  const poses = [];
  for (const i of [0, 1]) {
    const height = TOAST_HEIGHT - i * 90;
    const u = (cycle(t, time) - TOAST_WARNING - i * 0.16) / airTime(height * 4);
    if (u <= 0 || u >= 1) continue;
    const side = i * 2 - 1;
    poses.push({
      x: t.x + side * (13 + 26 * Math.sin(u * Math.PI)),
      y: t.y + 14 - height * 4 * u * (1 - u),
      angle: side * u * Math.PI * 2,
    });
  }
  return poses;
}

/** The puppy in the washing, from 0 to 1: up to watch the socks it dug out, and down before they land on it. */
export function sockPup(t: Toaster, time: number): number {
  if (t.kind !== 'sock') return 0;
  const c = cycle(t, time) - TOAST_WARNING;
  return clamp01((c - 0.22) / 0.16) * clamp01((1.34 - c) / 0.12);
}
/** The middle of its head. */
export const pupY = (t: Toaster, pup: number) => t.y + 44 - pup * 78;

const PERSON_NOTICE = 340;
export const WALK_RATE = 1.1;
const PERSON_REACH = 160;
const PERSON_WINDUP = 0.5;
const PERSON_LUNGE = 0.22;
const PERSON_HOLD = 0.14;
const PERSON_RETURN = 0.45;

export interface PersonPose {
  handX: number;
  handY: number;
  phase: 'rest' | 'windup' | 'grab' | 'return';
  /** How far the fingers are spread: 0 is a closed hand. */
  open: number;
}

export function personPose(p: Person): PersonPose {
  const rest = p.standing
    ? p.grabs
      ? { x: p.x - 42, y: p.y + 48 }
      : { x: p.x - 50, y: p.y - 34 }
    : { x: p.x - 36, y: p.y - 8 };
  const back = { x: p.x - 64, y: p.y - 92 };
  const blend = (a: { x: number; y: number }, b: { x: number; y: number }, u: number) => {
    const eased = u * u * (3 - 2 * u);
    return { handX: mix(a.x, b.x, eased), handY: mix(a.y, b.y, eased) };
  };
  const target = { x: p.targetX, y: p.targetY };
  let t = p.t;
  if (t < 0) return { handX: rest.x, handY: rest.y, phase: 'rest', open: 0 };
  if (t < PERSON_WINDUP) return { ...blend(rest, back, t / PERSON_WINDUP), phase: 'windup', open: t / PERSON_WINDUP };
  t -= PERSON_WINDUP;
  if (t < PERSON_LUNGE) return { ...blend(back, target, t / PERSON_LUNGE), phase: 'grab', open: 1 };
  t -= PERSON_LUNGE;
  if (t < PERSON_HOLD) return { handX: target.x, handY: target.y, phase: 'grab', open: 1 };
  t -= PERSON_HOLD;
  const u = clamp01(t / PERSON_RETURN);
  return { ...blend(target, rest, u), phase: 'return', open: 1 - u };
}

/** Aims where the plane is heading, as far as the arm reaches. */
function aim(p: Person, plane: Plane): void {
  const shoulderY = p.y - 30;
  const lead = PERSON_LUNGE + 0.04;
  const dx = plane.x + Math.cos(plane.angle) * plane.speed * lead - p.x;
  const dy = plane.y - Math.sin(plane.angle) * plane.speed * lead - shoulderY;
  const shrink = Math.min(1, PERSON_REACH / Math.hypot(dx, dy));
  p.targetX = p.x + dx * shrink;
  p.targetY = Math.min(p.y - 20, shoulderY + dy * shrink);
}

/** Where a bug is as it flits about its patch. */
export function bugPose(b: Bug, time: number): { x: number; y: number } {
  const t = time + b.phase;
  switch (b.kind) {
    case 'fly':
      return { x: b.x + Math.sin(t * 5) * 9, y: b.y + Math.sin(t * 7.3) * 10 };
    case 'moth':
      return { x: b.x + Math.cos(t * 2.2) * 92, y: b.y + Math.sin(t * 2.2) * 62 };
    case 'butterfly':
      return { x: b.x + Math.sin(t * 1.3) * 70, y: b.y + Math.sin(t * 2.6) * 34 + Math.sin(t * 9) * 7 };
    case 'dragonfly':
      return { x: b.x + Math.sin(t * 1.9) * 130, y: b.y + Math.sin(t * 3.1) * 36 };
  }
}

/** Everyone in the room notices the lights change, and birds still on a perch leave. */
export function flipLights(w: World, room: Room): void {
  room.dark = !room.dark;
  for (const b of w.birds) {
    if (roomAt(w, b.x) === room && b.t < BIRD_WINDUP && b.fledAt < 0) b.fledAt = w.time;
  }
  for (const p of w.people) {
    if (roomAt(w, p.x) === room) startle(p, w.time);
  }
  for (const a of w.performers) {
    if (roomAt(w, a.x) === room) a.startledAt = w.time;
  }
  for (const g of w.gadgets) {
    if (roomAt(w, g.x) === room) g.startledAt = w.time;
  }
}

/** Makes someone gasp. Only for show: it doesn't change where they grab. */
export function startle(p: Person, time: number): void {
  // A phone can only be dropped once.
  if (p.grabs || p.startledAt < 0) p.startledAt = time;
}

export const roomAt = (w: World, x: number): Room => w.rooms.find((r) => x < r.x1) ?? w.rooms[0]!;

/** Children are this much smaller than everyone else. */
export const CHILD = 0.7;

/** How high a child bounces on a bed. */
const JUMP = 85;

/** One child's on the sofa, and the other's on the floor well past its end, so there's room to fly under the throw. */
export const pillowChild = (a: Performer, side: -1 | 1): { x: number; feet: number } =>
  side < 0 ? { x: a.x - 105, feet: a.y } : { x: a.x + 330, feet: FLOOR };
const PILLOW_RISE = 1380;
/** Seconds of winding up once the plane's near, then of holding it between throws. */
const PILLOW = { ready: 0.35, hold: 0.7 };
export const PILLOW_RADIUS = 25;

/** The pillow, and which child threw it last: -1 left, 1 right. */
export function pillowPose(a: Performer): { x: number; y: number; angle: number; from: -1 | 1; f: number } {
  // The far child has it until the plane turns up, then it goes back and forth.
  const flight = airTime(PILLOW_RISE);
  const t = (a.t ?? -1) < 0 ? 0 : a.t! + PILLOW.hold - PILLOW.ready;
  const turn = Math.floor(t / (PILLOW.hold + flight));
  const from = turn % 2 ? -1 : 1;
  const f = clamp01((t - turn * (PILLOW.hold + flight) - PILLOW.hold) / flight);
  const [thrower, catcher] = [pillowChild(a, from), pillowChild(a, from < 0 ? 1 : -1)];
  const y = mix(thrower.feet, catcher.feet, f) - 118 - PILLOW_RISE * f * (1 - f);
  return { x: mix(thrower.x - from * 34, catcher.x + from * 34, f), y, angle: -from * f * Math.PI * 2, from, f };
}

/** How far the wastebasket is from whoever's throwing at it. */
export const TOSS = 330;
export const BALL_RADIUS = 14;

/** A paper ball on its way to the basket. f is 0 while it's still in hand. */
export function ballPose(a: Performer, time: number): { x: number; y: number; f: number; windup: number } {
  const c = cycle(a, time);
  const flight = airTime(1250);
  const hold = a.period - flight - 0.05;
  // High enough to fly under, and slow enough to see coming.
  const f = clamp01((c - hold) / flight);
  return { x: a.x - 52 - (TOSS - 52) * f, y: mix(a.y - 104, FLOOR - 58, f) - 1250 * f * (1 - f), f, windup: clamp01(c / hold) };
}

export const DRYER_REACH = 340;

/** The dryer, and the direction it blows: 0 is straight up, more is back the way you came. It goes through their hair first. */
export function dryerPose(a: Performer, time: number): { x: number; y: number; aim: number } {
  return { x: a.x + 84, y: a.y - 68, aim: 1.2 + 0.25 * Math.sin((time / a.period + a.phase) * Math.PI * 2) };
}

const DISH_NOTICE = 460;
const FUMBLE_SECONDS = 0.35;
const DISH_THROW = 820;

/** The plate a dishwasher is holding, throwing in fright, or has smashed on the floor. */
export function dishPose(p: Dishwasher): { x: number; y: number; angle: number; phase: 'held' | 'air' | 'smashed'; since: number } {
  const x = p.x - 46;
  const y = p.y + 34;
  if (p.t < FUMBLE_SECONDS) {
    const wobble = p.t < 0 ? 0 : Math.sin(p.t * 40) * 0.3;
    return { x, y, angle: wobble, phase: 'held', since: 0 };
  }
  const t = p.t - FUMBLE_SECONDS;
  const at = y - DISH_THROW * t + (FALL / 2) * t * t;
  // Solves the same arc for when it reaches the floor.
  const landing = (DISH_THROW + Math.sqrt(DISH_THROW ** 2 + 2 * FALL * (FLOOR - 8 - y))) / FALL;
  if (t > landing) return { x: x - 105 * landing, y: FLOOR - 8, angle: 0, phase: 'smashed', since: t - landing };
  return { x: x - 105 * t, y: at, angle: -t * 7, phase: 'air', since: t };
}

export const DISH_RADIUS = 24;

const DOMINO_NOTICE = 500;
/** How long they wobble before the first bookcase goes. */
export const DOMINO_WOBBLE = 0.55;
/** Thickness of each bookcase, and the distance from one to the next. */
export const CASE_WIDTH = 70;
const CASE_STEP = 170;
/** How long each takes to fall, and how soon it hits the next one. */
const CASE_FALL = 0.75;
const CASE_KNOCK = 0.41;

/** Which way up each bookcase is: the bottom right corner it tips over, and its angle from upright. */
/** How far whoever's up the stepladder is swaying: their ladder about its feet, and them about its top. */
export function dominoSway(o: Domino, time: number): { ladder: number; body: number } {
  const falling = o.t - DOMINO_WOBBLE;
  // Teeters more and more, lunges for the shelf, then slowly gets their balance back.
  let body = Math.sin(time * 1.8) * 0.015;
  if (o.t >= 0 && falling < 0) body = Math.sin(o.t * 21) * 0.13 * (o.t / DOMINO_WOBBLE);
  else if (falling >= 0) body = Math.sin(falling * 11 + 0.6) * 0.17 * Math.exp(-falling * 1.3);
  return { ladder: body * 0.35, body };
}

export function dominoPoses(o: Domino): { x: number; angle: number }[] {
  const poses: { x: number; angle: number }[] = [];
  // Backwards, as each can only fall as far as the next one lets it.
  for (let i = o.count - 1; i >= 0; i--) {
    const x = o.x + 75 + i * CASE_STEP + CASE_WIDTH;
    const u = Math.max(0, (o.t - DOMINO_WOBBLE - i * CASE_KNOCK) / CASE_FALL);
    const settle = u < 1 ? 0 : 0.06 * Math.abs(Math.sin((u - 1) * 9)) * Math.exp((1 - u) * 5);
    const free = (Math.PI / 2) * (Math.min(1, u ** 2.2) - settle);
    const next = poses[0];
    poses.unshift({ x, angle: next ? Math.min(free, leaningOn(next.angle, o.height)) : free });
  }
  return poses;
}

/** The furthest a bookcase can tip before it meets the next one, itself at this angle. */
function leaningOn(next: number, height: number): number {
  const gap = CASE_STEP * Math.cos(next) - CASE_WIDTH;
  // Its top corner against the other's side, or its side against the other's bottom corner.
  if (gap > 0) return next + Math.asin(Math.min(1, gap / height));
  return Math.atan2(CASE_STEP - CASE_WIDTH * Math.cos(next), CASE_WIDTH * Math.sin(next));
}

/** Just past the end of the last bookcase, once it has fallen. */
export const dominoEnd = (o: Domino) => o.x + 75 + (o.count - 1) * CASE_STEP + CASE_WIDTH + o.height;

export const BOOK_RADIUS = 15;

/** Books flung from the tops of the bookcases as they go. Landed ones are left out. */
export function flungBooks(o: Domino): { x: number; y: number; angle: number; look: number; there: number }[] {
  const books = [];
  for (let i = 0; i < o.count; i++) {
    const since = o.t - DOMINO_WOBBLE - i * CASE_KNOCK - 0.12;
    if (since < 0) continue;
    const up = 500 + (i % 2) * 100;
    // Lies where it lands for a moment, then fades.
    const lands = (up + Math.sqrt(up ** 2 + 2 * FALL * (o.height + 4))) / FALL;
    const there = clamp01((lands + 0.6 - since) / 0.3);
    if (there === 0) continue;
    const t = Math.min(since, lands);
    const y = FLOOR - o.height - 12 - up * t + (FALL / 2) * t * t;
    books.push({ x: o.x + 100 + i * CASE_STEP + (140 + (i % 3) * 52) * t, y, angle: (t / lands) * Math.PI * (i % 2 ? 4 : 2), look: i, there });
  }
  return books;
}

/** The book a cat is pushing off its shelf. f goes from 0 to 1 as it falls. there is how far it has faded in, and landed how much is left of the one before. */
export function catBookPose(a: Performer, time: number): { x: number; y: number; angle: number; f: number; push: number; there: number; landed: number } {
  const c = cycle(a, time);
  const drop = fallTime(FLOOR - a.y);
  const hold = a.period - drop;
  const push = clamp01(c / hold);
  const f = clamp01((c - hold) / drop);
  const x = a.x - 66 - 50 * push * push - 26 * f;
  return { x, y: a.y - 9 + (FLOOR - a.y) * f * f, angle: -f * Math.PI * 2, f, push, there: clamp01(c / 0.25), landed: clamp01((0.6 - c) / 0.3) };
}

export const CUCKOO_RADIUS = 20;
const CUCKOO_WARNING = 0.7;

/** How far a cuckoo has sprung out of its clock, and how close it is to doing so. */
export function cuckooPose(a: Performer, time: number): { y: number; out: number; warning: number } {
  const c = cycle(a, time);
  const t = c - CUCKOO_WARNING;
  // Out in a flash with a bit of a bounce, then slowly back in.
  let out = 0;
  if (t > 0 && t < 0.12) out = t / 0.12;
  else if (t >= 0.12 && t < 0.75) out = 1 + 0.14 * Math.sin((t - 0.12) * 28) * Math.exp((0.12 - t) * 6);
  else if (t >= 0.75) out = clamp01(1 - (t - 0.75) / 0.3);
  return { y: a.y + 26 - out * 125, out, warning: t < 0 ? c / CUCKOO_WARNING : 0 };
}

export const PLATE_RADIUS = 44;
/** From an athlete's chest to their feet, tucked up behind them on the bar. */
export const TUCKED = 148;

/** How far down a bed is pushed, this many seconds after something lands on it. */
export const bedGive = (since: number): number => (since < 0.6 ? Math.sin(since * 22) * 14 * (1 - since / 0.6) : 0);

/** How far through a lift they are, 0 to 1, and the height of the barbell or their chest. */
export function performerPose(a: Performer, time: number): { u: number; y: number } {
  const wave = 0.5 - 0.5 * Math.cos((time / a.period + a.phase) * Math.PI * 2);
  // Lingers at the top and bottom.
  const u = wave * wave * (3 - 2 * wave);
  if (a.kind === 'bench') return { u, y: a.y - mix(74, 158, u) };
  if (a.kind === 'jumper') {
    // Feet: a quick hop up, and down again. Never so high that there's no way over.
    const c = ((((time / a.period + a.phase) % 1) + 1) % 1) * a.period;
    const air = airTime(JUMP * 4);
    const rest = a.period - air;
    // Sinks into the bed as it gives, then up again.
    if (c < rest) return { u: 0, y: a.y + Math.max(0, bedGive(c)) };
    const hop = (c - rest) / air;
    return { u: 4 * hop * (1 - hop), y: a.y - JUMP * 4 * hop * (1 - hop) };
  }
  // Stays well above their head, so there's always a way between.
  if (a.kind === 'painter') return { u, y: mix(238, 176, u) };
  // High enough at the top for their chin to clear the bar.
  if (a.kind === 'chinups') return { u, y: a.y + mix(140, 56, u) };
  return { u, y: a.y };
}

/** Half the length and width of a punchbag. */
export const BAG = { half: 62, radius: 30 };
export const SWING_RADIUS = 38;

/** Where the lamp at the end of the cord is, and the cord's angle. */
export function swingPose(s: Swing, time: number): { x: number; y: number; angle: number } {
  const angle = s.swing * Math.sin((time / s.period + s.phase) * Math.PI * 2);
  return { x: s.x + Math.sin(angle) * s.length, y: CEILING + Math.cos(angle) * s.length, angle };
}

const BIRD_NOTICE = 620;
export const BIRD_WINDUP = 0.5;
const BIRD_SPEED = 290;

export interface BirdPose {
  x: number;
  y: number;
  phase: 'perch' | 'flap' | 'fly' | 'flee';
}

export function birdPose(b: Bird, time: number): BirdPose {
  if (b.fledAt >= 0) {
    // Up and away from the plane, faster than it can follow.
    const t = time - b.fledAt;
    const y = Math.max(CEILING + 26, b.y - 260 * t) + Math.sin(t * 9) * 5;
    return { x: b.x + 260 * t + 420 * t * t, y, phase: 'flee' };
  }
  if (b.t < 0) return { x: b.x, y: b.y, phase: 'perch' };
  if (b.t < BIRD_WINDUP) return { x: b.x, y: b.y, phase: 'flap' };
  const t = b.t - BIRD_WINDUP;
  const u = clamp01(t / 0.65);
  return {
    x: b.x - BIRD_SPEED * t,
    y: mix(b.y, b.targetY, u * u * (3 - 2 * u)) + Math.sin(t * 7) * 6 * u,
    phase: 'fly',
  };
}

export interface CatPose {
  x: number;
  /** Where its feet are. */
  y: number;
  phase: 'sit' | 'crouch' | 'leap';
  /** Progress through the phase, 0 to 1. */
  u: number;
}

export function catPose(c: Cat, time: number): CatPose {
  const x = c.ride ? vacuumX(c.ride, time) : c.x;
  if (c.t < 0) return { x, y: c.y, phase: 'sit', u: 0 };
  if (c.t < CAT_CROUCH) return { x, y: c.y, phase: 'crouch', u: c.t / CAT_CROUCH };
  const u = (c.t - CAT_CROUCH) / CAT_LEAP;
  const reach = c.ride ? 0 : 30;
  if (u < 1) return { x: x - reach * u, y: c.y - c.jump * 4 * u * (1 - u), phase: 'leap', u };
  return { x: x - reach, y: c.y, phase: 'sit', u: 0 };
}

/** Moves everything that acts by itself. */
export function stepWorld(w: World, plane: Plane, dt: number): void {
  const { x: planeX, y: planeY } = plane;
  w.time += dt;
  for (const p of w.people) {
    if (p.t < 0) p.x = p.home + Math.sin(w.time * WALK_RATE + p.phase) * p.walk;
    if (p.t >= 0) p.t += dt;
    else if (p.grabs && p.x - planeX < PERSON_NOTICE && p.x > planeX) p.t = 0;
    if (p.t >= 0 && p.t < PERSON_WINDUP) aim(p, plane);
  }
  for (const p of w.dishwashers) {
    if (p.t >= 0) p.t += dt;
    else if (p.x - planeX < DISH_NOTICE && p.x > planeX) p.t = 0;
  }
  for (const g of w.gadgets) stepGadget(g, plane, dt, w.time);
  for (const a of w.performers) {
    if (a.kind !== 'pillows') continue;
    // Not always at the same moment.
    if (a.t === undefined) a.t = a.x - planeX < 320 + a.phase * 100 ? 0 : undefined;
    else a.t += dt;
  }
  for (const m of w.mice) {
    if (m.ranAt < 0 && m.x - planeX < 260) m.ranAt = w.time;
  }
  for (const o of w.dominoes) {
    if (o.t < 0) {
      if (o.x - planeX < DOMINO_NOTICE && o.x > planeX) o.t = 0;
      continue;
    }
    if (o.t < DOMINO_WOBBLE && o.t + dt >= DOMINO_WOBBLE) o.startledAt = w.time;
    o.t += dt;
  }
  for (const b of w.birds) {
    if (b.fledAt >= 0) continue;
    if (b.t < 0) {
      if (b.x - planeX < BIRD_NOTICE && b.x > planeX) b.t = 0;
      continue;
    }
    if (b.t < BIRD_WINDUP) {
      b.targetY = Math.min(FLOOR - 40, Math.max(CEILING + 40, planeY + b.offset));
    }
    b.t += dt;
  }
  for (const c of w.cats) {
    if (c.t >= 0) c.t += dt;
    else if (c.x - planeX < CAT_NOTICE && c.x > planeX) c.t = 0;
  }
}

function addVent(w: World, d: number): void {
  const width = mix(200, 140, d);
  w.vents.push({ x: w.cursor, w: width, strength: mix(430, 400, d) });
  w.cursor += width;
}

/** Rooms with full-length mirrors. */
const MIRRORED: readonly Theme[] = ['living', 'bedroom', 'gym'];

/** Sizes of the ornaments a shelf can hold, in the order they're drawn. */
const TRINKETS = [[52, 40], [28, 52], [42, 50], [34, 44], [40, 46], [30, 54]] as const;

interface Pattern {
  /** How likely, relative to the others. */
  weight: number;
  /** Difficulty from which it can appear. */
  from: number;
  /** Patterns that must have been met first. */
  after?: string[];
}

const PATTERNS: Record<Exclude<Theme, 'outside'>, Record<string, Pattern>> = {
  living: {
    hanging: { weight: 3, from: 0 },
    table: { weight: 2, from: 0 },
    swarm: { weight: 1, from: 0 },
    lamp: { weight: 2, from: 0 },
    bookcase: { weight: 2, from: 0 },
    sofa: { weight: 3, from: 0 },
    fish: { weight: 4, from: 0 },
    pool: { weight: 5, from: 0 },
    cattree: { weight: 5, from: 0 },
    tv: { weight: 3, from: 0 },
    pillows: { weight: 4, from: 0.05 },
    shelf: { weight: 2, from: 0 },
    armchairs: { weight: 3, from: 0.3, after: ['sofa'] },
    bird: { weight: 2, from: 0.35 },
    person: { weight: 3, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    birdSofa: { weight: 2, from: 0.5, after: ['bird', 'sofa'] },
    cat: { weight: 3, from: 0.2 },
    vacuum: { weight: 2, from: 0.25 },
    vacuumCat: { weight: 3, from: 0.3, after: ['vacuum'] },
    swing: { weight: 2, from: 0.4 },
    squeeze: { weight: 1, from: 0.5 },
  },
  bedroom: {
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
    bird: { weight: 3, from: 0.3 },
    birds: { weight: 2, from: 0.6, after: ['bird'] },
    ceilingFan: { weight: 2, from: 0.3 },
    bedCase: { weight: 2, from: 0.45, after: ['bed'] },
    bedFan: { weight: 2, from: 0.45, after: ['bed', 'ceilingFan'] },
    swing: { weight: 2, from: 0.4 },
    cat: { weight: 1, from: 0.35 },
  },
  workshop: {
    hanging: { weight: 3, from: 0 },
    headwind: { weight: 2, from: 0 },
    tailwind: { weight: 2, from: 0 },
    ceilingFan: { weight: 1, from: 0 },
    pouf: { weight: 3, from: 0 },
    crates: { weight: 3, from: 0 },
    painter: { weight: 4, from: 0 },
    drone: { weight: 4, from: 0 },
    shelf: { weight: 2, from: 0 },
    lamp: { weight: 1, from: 0 },
    tunnel: { weight: 3, from: 0.4 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 17, from: 0.1 },
    swing: { weight: 2, from: 0.4 },
    fanTable: { weight: 2, from: 0.5, after: ['ceilingFan'] },
    squeeze: { weight: 2, from: 0.5 },
    birds: { weight: 1, from: 0.6, after: ['bird'] },
  },
  kitchen: {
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
    hanging: { weight: 3, from: 0 },
    shower: { weight: 4, from: 0 },
    dryer: { weight: 4, from: 0 },
    bubbles: { weight: 3, from: 0 },
    tub: { weight: 4, from: 0 },
    vanity: { weight: 2, from: 0 },
    toilet: { weight: 2, from: 0 },
    lamp: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    shelf: { weight: 1, from: 0 },
    tunnel: { weight: 1, from: 0.4 },
    cat: { weight: 1, from: 0.35 },
  },
  office: {
    hanging: { weight: 3, from: 0 },
    desk: { weight: 4, from: 0 },
    chairs: { weight: 3, from: 0 },
    tosser: { weight: 3, from: 0 },
    printer: { weight: 3, from: 0 },
    drone: { weight: 2, from: 0.15 },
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
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    train: { weight: 5, from: 0 },
    jackbox: { weight: 5, from: 0 },
    cannon: { weight: 5, from: 0 },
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
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
    drums: { weight: 5, from: 0 },
    tuba: { weight: 5, from: 0 },
    trombone: { weight: 5, from: 0 },
    metronome: { weight: 5, from: 0 },
    disco: { weight: 3, from: 0 },
    speakers: { weight: 3, from: 0 },
    lamp: { weight: 1, from: 0 },
    cat: { weight: 1, from: 0.35 },
  },
  laundry: {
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
    hanging: { weight: 3, from: 0 },
    flytrap: { weight: 5, from: 0 },
    sprinkler: { weight: 4, from: 0 },
    beehive: { weight: 5, from: 0 },
    toadstools: { weight: 5, from: 0 },
    gnomes: { weight: 3, from: 0 },
    planters: { weight: 2, from: 0 },
    swarm: { weight: 2, from: 0 },
    bird: { weight: 2, from: 0.3 },
    person: { weight: 1, from: 0.25 },
  },
  attic: {
    hanging: { weight: 3, from: 0 },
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
  library: {
    storm: { weight: 17, from: 0.1 },
    hanging: { weight: 3, from: 0 },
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

/** These block the way over the top, so they can't be passed by staying high. */
const LOW: ReadonlySet<string> = new Set([
  'hanging', 'lamp', 'swing', 'bird', 'birds', 'tunnel', 'squeeze', 'pans', 'stove', 'chinups', 'bag', 'mobile', 'disco', 'beehive',
]);
/** Nothing here moves by itself, or comes after you. */
const GENTLE: ReadonlySet<string> = new Set([
  'table', 'bookcase', 'sofa', 'lamp', 'bed', 'wardrobe', 'shelf', 'tv', 'pouf', 'crates', 'fridge', 'ball', 'rack', 'tub', 'vanity', 'toilet',
  'bubbles', 'balloons', 'filing', 'cooler', 'blocks', 'drums', 'speakers', 'baskets', 'toadstools', 'gnomes', 'planters', 'stacks', 'globe', 'trunks',
  'hanging',
]);
/** No more than this many others in a row. */
const HIGH_RUN = 2;
/** Low, still furniture, with room to hang something over it. */
const PAIRS: ReadonlySet<string> = new Set([
  'table', 'bookcase', 'tv', 'trunks', 'gnomes', 'planters', 'baskets', 'vanity', 'toilet', 'filing', 'cooler', 'desk', 'crates', 'blocks', 'stacks', 'globe',
]);

/** How far the frog's tongue reaches: further than a real frog's, as that's more fun. */
const TONGUE = 104;

/** What hangs from each room's ceiling. */
const HANGINGS: Record<Exclude<Theme, 'outside'>, 'pipes' | 'beam' | 'chandelier' | 'lanterns' | 'flowers' | 'pinata' | 'hoist' | 'exitsign' | 'rings'> = {
  living: 'chandelier', library: 'chandelier', music: 'chandelier', bedroom: 'lanterns', workshop: 'hoist', office: 'exitsign', gym: 'rings',
  kitchen: 'pipes', bathroom: 'pipes', laundry: 'pipes', playroom: 'pinata', greenhouse: 'flowers', attic: 'beam',
};

/** Hangs something as low as bottom. */
function addHanging(w: World, centre: number, bottom: number): void {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  if (theme === 'outside') return;
  const kind = HANGINGS[theme];
  if (kind === 'beam') {
    w.solids.push({ kind, x: centre - 98, y: CEILING, w: 46, h: bottom - 34 - CEILING }, { kind, x: centre + 52, y: CEILING, w: 46, h: bottom - CEILING });
  } else if (kind === 'pipes') {
    w.solids.push({ kind, x: centre - 63, y: CEILING, w: 126, h: bottom - CEILING });
  } else {
    w.gadgets.push({ kind, x: centre, y: bottom, size: 0, period: 2.8, phase: w.rng(), look: Math.floor(w.rng() * LOOKS), t: -1, startledAt: -9, poppedAt: -9 });
  }
}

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
  if (bottom < 262) return false;
  addHanging(w, tallest.x, bottom);
  for (const b of w.bugs.slice(from.bugs)) if (Math.abs(b.x - tallest.x) < 170) b.y = Math.max(b.y, bottom + 65);
  return true;
}

/** New things are this much likelier, so each run shows its variety early. */
const UNSEEN_BONUS = 3;

function choosePattern(w: World, d: number): string {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  if (theme === 'outside') throw new Error('There are no obstacles outside');
  let choices = Object.entries(PATTERNS[theme]).filter(
    ([name, p]) => name !== w.lastPattern && d >= p.from && (p.after ?? []).every((n) => w.seen.has(n)),
  );
  if (w.gentle && w.rooms.length === 1) {
    if (w.seen.size === 0) return 'swarm';
    const still = choices.filter(([name]) => GENTLE.has(name));
    if (still.length > 0) choices = still;
  }
  if (w.sinceLow >= HIGH_RUN) {
    const low = choices.filter(([name]) => LOW.has(name));
    if (low.length > 0) choices = low;
  }
  const weigh = (name: string, p: Pattern) => p.weight * (w.seen.has(name) ? 1 : UNSEEN_BONUS);
  let pick = w.rng() * choices.reduce((sum, [name, p]) => sum + weigh(name, p), 0);
  for (const [name, p] of choices) {
    pick -= weigh(name, p);
    if (pick < 0) return name;
  }
  return choices[0]![0];
}

function addChunk(w: World): void {
  const d = difficulty(w.cursor);
  const { rng } = w;
  const range = (a: number, b: number) => mix(a, b, rng());
  const pattern = choosePattern(w, d);
  w.lastPattern = pattern;
  const isNew = !w.seen.has(pattern);
  w.seen.add(pattern);
  const { hadVent } = w;
  w.hadVent = false;

  const bug = (bx: number, y: number, kind: BugKind = 'fly') => {
    // Now and then a fly turns out to be a dragonfly.
    if (kind === 'fly' && d > 0.2 && rng() < 0.08) kind = 'dragonfly';
    w.bugs.push({ kind, x: bx, y, phase: rng() * 7, reach: TONGUE, state: 'free' });
  };
  const bookcase = (bx: number, width: number, height: number) =>
    w.solids.push({ kind: 'bookcase', x: bx, y: FLOOR - height, w: width, h: height });
  /** Sets the start of the obstacle, after a vent. */
  const vent = (room = mix(190, 130, d), optional = false) => {
    // Vents get rarer, but never before something that needs height, or twice running.
    if (optional && hadVent && rng() < 0.25 + d * 0.75) {
      w.cursor += 40;
      return w.cursor;
    }
    const ventX = w.cursor;
    addVent(w, d);
    // A low lamp stops you riding a vent all the way up.
    if (d > 0.4 && rng() < 0.3) addLamp(w, ventX + 70, range(208, 236));
    w.cursor += room;
    w.hadVent = true;
    return w.cursor;
  };
  /** Sometimes a cat sits up here, though never so high that there's no way over. */
  const maybeCat = (cx: number, y: number, chance = 0.35) => {
    if (d < 0.15 || y < 440 || rng() > chance) return;
    w.cats.push({ x: cx, y, jump: Math.min(range(70, 120), y - 350), t: -1 });
  };
  const counter = (cx: number, width: number) =>
    w.solids.push({ kind: 'counter', x: cx, y: COUNTER, w: width, h: FLOOR - COUNTER });
  const busy = (kind: Performer['kind'], cx: number, y: number, period: number) =>
    w.performers.push({ kind, x: cx, y, period, phase: rng(), look: Math.floor(rng() * LOOKS), startledAt: -9 });
  const gadget = (kind: GadgetKind, gx: number, y: number, size: number, period = 1, look = Math.floor(rng() * LOOKS)) =>
    w.gadgets.push({ kind, x: gx, y, size, period, phase: rng(), look, t: -1, startledAt: -9, poppedAt: -9 });
  const finish = (end: number, space = mix(330, 200, d)) => {
    // Often a plant or a mirror in the gap that follows.
    const { theme } = w.rooms[w.rooms.length - 1]!;
    if (MIRRORED.includes(theme) && rng() < 0.22) {
      w.mirrors.push({ x: end + Math.max(20, space * 0.45 - 65), y: 200, w: 130, h: 300 });
    } else if (rng() < 0.6) {
      const kinds: PlantKind[] = ['fern', 'snake', 'rubber', 'hanging'];
      let kind = kinds[Math.floor(rng() * kinds.length)]!;
      // There's something hanging there already.
      if (kind === 'hanging' && pattern === 'hanging') kind = 'fern';
      w.plants.push({ kind, x: end + Math.max(50, space * 0.45), size: range(0.85, 1.15) });
    }
    if (rng() < 0.08) w.mice.push({ x: end + space * 0.5 + 60, ranAt: -1 });
    w.cursor = end + space;
  };

  const before = { solids: w.solids.length, gadgets: w.gadgets.length, bugs: w.bugs.length };
  const cats = w.cats.length;

  switch (pattern) {
    case 'hanging': {
      // Room to duck after the vent's lift: more than for a lamp, as these are wider.
      const x = vent(undefined, true) + 175;
      const bottom = range(mix(290, 325, d), mix(345, 390, d));
      addHanging(w, x + 95, bottom);
      if (rng() < 0.5) bug(x + 95, bottom + range(75, 105));
      else bug(x + 270, bottom + range(70, 110));
      finish(x + 190, mix(190, 90, d));
      break;
    }
    case 'swarm': {
      const x = vent();
      const y = range(280, 380);
      const count = 3 + Math.floor(rng() * 2);
      // Falls away along a natural dive.
      const drop = range(15, 38);
      for (let i = 0; i < count; i++) bug(x + i * 170, y + i * drop);
      finish(x + (count - 1) * 170, 200);
      break;
    }
    case 'table': {
      const x = vent(undefined, true);
      const y = range(430, 490);
      const width = range(220, 320);
      addTable(w, x, y, width);
      const cat = w.seen.has('cat') && rng() < d;
      if (cat) w.cats.push({ x: x + width * 0.6, y, jump: range(70, 120), t: -1 });
      // Past the far end, for swooping down to.
      if (cat || rng() < 0.4) bug(x + width + 150, y - 10);
      else bug(x + width / 2, y - 110);
      finish(x + width);
      break;
    }
    case 'lamp': {
      // Room to duck after the vent's lift, then a shorter wait for the next one.
      const x = vent(undefined, true) + 100;
      const bottom = range(mix(285, 335, d), mix(355, 415, d));
      addLamp(w, x + 55, bottom);
      // A pull cord for the lights: always on the first lamp, then on most.
      if (isNew || rng() < 0.7) {
        w.cords.push({ x: x + 55, top: bottom, bottom: bottom + 78, pulledAt: -9 });
      }
      // Moths circle the lamp, tempting you close to it.
      if (isNew || rng() < 0.6) bug(x + 55, bottom + 10, 'moth');
      else bug(x + 175, bottom + 85);
      finish(x + 110, mix(190, 80, d));
      break;
    }
    case 'bookcase': {
      const x = vent();
      const height = range(mix(160, 205, d), mix(230, 295, d));
      const width = range(100, 150);
      bookcase(x, width, height);
      maybeCat(x + width / 2, FLOOR - height);
      if (rng() < 0.6) bug(x + width / 2, FLOOR - height - 80);
      finish(x + width);
      break;
    }
    case 'cat': {
      const x = vent(undefined, true);
      if (rng() < 0.65) {
        // Up a cat tree, where it's much harder to ignore.
        const y = FLOOR - range(110, 180);
        w.solids.push({ kind: 'post', x: x + 48, y: y + 14, w: 24, h: FLOOR - y - 14 });
        w.solids.push({ kind: 'perch', x, y, w: 120, h: 16 });
        w.cats.push({ x: x + 60, y, jump: range(75, 115), t: -1 });
        bug(x + 60, y - range(155, 185));
        finish(x + 120);
        break;
      }
      w.cats.push({ x: x + 60, y: FLOOR, jump: range(140, mix(180, 235, d)), t: -1 });
      // Either safely high, or right where the cat is batting at it.
      bug(x + 20, rng() < 0.5 ? range(265, 315) : FLOOR - range(150, 210));
      finish(x + 120);
      break;
    }
    case 'squeeze': {
      const gap = mix(270, 200, d);
      const middle = range(350, 440);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 400) * 1.2);
      const top = middle + gap / 2;
      bookcase(x, 120, FLOOR - top);
      addLamp(w, x + 60, middle - gap / 2);
      bug(x + 60, middle);
      finish(x + 120);
      break;
    }
    case 'bed':
    case 'sofa':
    case 'pouf': {
      // No vent: the bounce is the way back up.
      const x = w.cursor + 60;
      const width = addBed(w, pattern, x, pattern === 'pouf' ? 230 : range(300, 380));
      // At the far end, so there's still room to land.
      if (pattern !== 'pouf') maybeCat(x + width - 50, FLOOR - BED_KINDS[pattern].height, 0.3);
      bug(x + width + 90, range(365, 420));
      finish(x + width + 90, 170);
      break;
    }
    case 'armchairs':
    case 'beanbags': {
      // Hop from one to the next.
      const kind = pattern === 'armchairs' ? 'armchair' : 'beanbag';
      const width = 170;
      const step = width + mix(230, 270, d);
      const count = d > 0.5 ? 3 : 2;
      let x = w.cursor + 60;
      for (let i = 0; i < count; i++) {
        addBed(w, kind, x, width);
        bug(x + width + (step - width) / 2, range(420, 460));
        x += step;
      }
      finish(x - step + width, 220);
      break;
    }
    case 'bird':
    case 'birds': {
      const x = vent(0, true) + 480;
      const perch = range(245, 315);
      w.birds.push({ x, y: perch, offset: 0, t: -1, targetY: 0, fledAt: -1 });
      // The second one covers the obvious way out.
      if (pattern === 'birds') {
        const offset = rng() < 0.5 ? -120 : 120;
        w.birds.push({ x: x + 150, y: perch + 40, offset, t: -1, targetY: 0, fledAt: -1 });
      }
      bug(x - 120, range(325, 455));
      finish(x, pattern === 'birds' ? 190 : 60);
      break;
    }
    case 'birdSofa': {
      const x = w.cursor + 60;
      const width = addBed(w, 'sofa', x, 340);
      w.birds.push({ x: x + width + 260, y: range(245, 315), offset: 0, t: -1, targetY: 0, fledAt: -1 });
      bug(x + width + 90, range(365, 420));
      finish(x + width + 260, 60);
      break;
    }
    case 'ball': {
      const x = vent(undefined, true) + 40;
      const size = BED_KINDS.ball.height;
      const step = size + mix(230, 260, d);
      const count = d > 0.4 && rng() < 0.6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        addBed(w, 'ball', x + i * step, size);
        bug(x + i * step + size + 100, range(340, 405));
      }
      finish(x + (count - 1) * step + size + 90, 150);
      break;
    }
    case 'chinups': {
      // You have to dive under it, which takes about 500 along if you've just climbed over something or ridden a vent.
      const last = w.vents.at(-1);
      const start = vent(450, !!last && w.cursor - last.x - last.w < 330);
      const x = start + (w.hadVent ? 120 : 330);
      const count = !isNew && d > 0.35 && rng() < 0.6 ? 2 : 1;
      const bar = CEILING + mix(52, 62, d);
      const look = Math.floor(rng() * LOOKS);
      for (let i = 0; i < count; i++) {
        const period = mix(3.2, 2.5, d);
        w.performers.push({ kind: 'chinups', x: x + i * 200, y: bar, period, phase: rng(), look: (look + i * 111) % LOOKS, startledAt: -9 });
      }
      bug(x + (count - 1) * 100, range(520, 570));
      finish(x + (count - 1) * 200 + 70, mix(190, 100, d));
      break;
    }
    case 'bench': {
      const x = vent() + 150;
      const period = mix(3, 2.3, d);
      w.performers.push({ kind: 'bench', x, y: FLOOR - 96, period, phase: rng(), look: Math.floor(rng() * LOOKS), startledAt: -9 });
      // Later on, something overhead means timing the bar instead of clearing it.
      if (!isNew && rng() < d) addLamp(w, x, range(198, 215));
      else bug(x, range(295, 340));
      finish(x + 120);
      break;
    }
    case 'jumper': {
      // Over them, or bounce off the free end.
      const x = vent() + 20;
      const width = addBed(w, 'bed', x, 400);
      busy('jumper', x + 85, FLOOR - BED_KINDS.bed.height, mix(1.02, 0.92, d));
      bug(x + width + 60, range(360, 420));
      finish(x + width + 60, 170);
      break;
    }
    case 'pillows': {
      // Close behind the vent, while there's still plenty of height.
      const x = vent(40);
      const width = addBed(w, 'sofa', x, 340);
      const middle = x + width / 2;
      busy('pillows', middle, FLOOR - BED_KINDS.sofa.height, mix(5.4, 4.8, d));
      // Between them, under the pillow.
      bug(middle + 120, range(360, 400));
      finish(middle + 365);
      break;
    }
    case 'painter': {
      const x = vent() + 80;
      busy('painter', x, FLOOR - 167, mix(3, 2.4, d));
      bug(x + 190, range(310, 390));
      finish(x + 130);
      break;
    }
    case 'dryer': {
      const x = vent() + 90;
      busy('dryer', x, FLOOR - 167, mix(3.6, 2.8, d));
      bug(x - 40, range(250, 305));
      finish(x + 110);
      break;
    }
    case 'tosser': {
      const x = vent() + 10;
      const px = x + 28 + TOSS;
      w.solids.push({ kind: 'bin', x, y: FLOOR - 74, w: 56, h: 74 });
      w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT, look: 1 });
      busy('tosser', px, 512, mix(2.6, 2.1, d));
      // Under the arc, but high enough to be on the way over the thrower's head.
      bug(x + 190, range(365, 410));
      finish(px + 60);
      break;
    }
    case 'runner': {
      const x = vent() + 120;
      w.performers.push({ kind: 'runner', x, y: FLOOR - 197, period: 1, phase: 0, look: Math.floor(rng() * LOOKS), startledAt: -9 });
      bug(x + 200, range(340, 420));
      finish(x + 120);
      break;
    }
    case 'rack': {
      const x = vent(undefined, true);
      const shelves = d > 0.3 && rng() < 0.5 ? 3 : 2;
      const width = range(180, 260);
      const h = shelves * 62 + 8;
      w.solids.push({ kind: 'rack', x, y: FLOOR - h, w: width, h });
      bug(x + width / 2, FLOOR - h - 85);
      finish(x + width);
      break;
    }
    case 'bag': {
      const x = vent(230, true);
      const length = range(150, 200);
      w.swings.push({ kind: 'bag', x, length, swing: mix(0.35, 0.6, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 130);
      finish(x + 120, 130);
      break;
    }
    case 'swing': {
      const x = vent(230, true);
      const length = range(190, 245);
      w.swings.push({ kind: 'lamp', x, length, swing: mix(0.5, 0.75, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 95);
      finish(x + 120, 110);
      break;
    }
    case 'toaster': {
      const x = vent(undefined, true);
      counter(x, 220);
      addToaster(w, x + 110, d);
      bug(x + 110, range(280, 375));
      finish(x + 220);
      break;
    }
    case 'stove': {
      // Its heat replaces the vent, if you time it.
      const x = vent(undefined, true);
      addStove(w, x + 100, d);
      addHood(w, x + 100);
      bug(x + 330, range(305, 380));
      finish(x + 330, 110);
      break;
    }
    case 'breakfast': {
      const x = vent();
      counter(x, 220);
      addToaster(w, x + 110, d);
      addStove(w, x + 320, d);
      counter(x + 420, 120);
      bug(x + 215, range(285, 365));
      finish(x + 540, 150);
      break;
    }
    case 'pans': {
      const x = vent(mix(230, 180, d), true) + 40;
      const count = d > 0.3 && rng() < 0.5 ? 4 : 3;
      w.solids.push({ kind: 'duct', x: x - 12, y: CEILING, w: (count - 1) * 92 + 92, h: 12 });
      for (let i = 0; i < count; i++) {
        const size = 58 + Math.floor(rng() * 3) * 9;
        const drop = range(54, mix(110, 150, d));
        const centre = x + 34 + i * 92;
        w.solids.push({ kind: 'cord', x: centre - 4, y: CEILING, w: 8, h: drop + 6 });
        w.solids.push({ kind: 'pan', x: centre - size / 2, y: CEILING + drop, w: size, h: size, look: i });
      }
      const end = x + (count - 1) * 92 + 68;
      bug((x + end) / 2, range(445, 500));
      finish(end, mix(250, 140, d));
      break;
    }
    case 'dishes': {
      const x = vent();
      counter(x, 270);
      w.solids.push({ kind: 'plates', x: x + 196, y: COUNTER - 44, w: 56, h: 44 });
      w.dishwashers.push({ x: x + 120, y: FLOOR - 167, look: Math.floor(rng() * LOOKS), t: -1 });
      bug(x + 330, range(340, 405));
      finish(x + 290, 170);
      break;
    }
    case 'tv': {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'media', x, y: FLOOR - 78, w: 270, h: 78 });
      w.solids.push({ kind: 'tv', x: x + 32, y: FLOOR - 212, w: 206, h: 134, look: Math.floor(rng() * 4) });
      maybeCat(x + 135, FLOOR - 212, 0.4);
      bug(x + 135, FLOOR - 212 - range(75, 130));
      finish(x + 270);
      break;
    }
    case 'train': {
      const x = vent(undefined, true) + 300;
      const y = range(500, 530);
      gadget('train', x, y, 0, mix(4.2, 3.2, d));
      // One over the tracks and one just past the bridge.
      bug(x - 40, y - range(140, 170));
      if (rng() < 0.6) bug(x + 340, y - 20);
      finish(x + 290, mix(260, 170, d));
      break;
    }
    case 'jackbox': {
      const x = vent() + 60;
      const count = !isNew && d > 0.3 && rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) gadget('jackbox', x + i * 330, FLOOR, range(150, mix(170, 205, d)));
      bug(x + (count - 1) * 330 + 130, range(330, 420));
      finish(x + (count - 1) * 330 + 60);
      break;
    }
    case 'balloons':
    case 'bubbles': {
      // Popping each one lifts you towards the next.
      const x = vent(undefined, true);
      const count = 5 + Math.floor(rng() * 3);
      const middle = range(330, 420);
      const [kind, step] = pattern === 'balloons' ? ['balloon', 125] as const : ['bubble', 112] as const;
      for (let i = 0; i < count; i++) {
        gadget(kind, x + i * step, middle + Math.sin(i * 1.1 + middle) * 72, kind === 'balloon' ? 29 : range(18, 30));
      }
      bug(x + count * step, middle);
      finish(x + count * step, mix(210, 130, d));
      break;
    }
    case 'mobile': {
      const x = vent(250, true) + 90;
      const y = CEILING + mix(112, 160, d);
      gadget('mobile', x, y, 0, mix(6, 4.4, d));
      bug(x, y + range(150, 185));
      finish(x + 150, mix(210, 130, d));
      break;
    }
    case 'blocks': {
      const x = vent();
      // Steps up to the last letter, or down from the first.
      const up = rng() < 0.5;
      const word = 'FROG';
      for (let i = 0; i < 4; i++) {
        const rows = up ? [1, 2, 3, 3][i]! : [3, 3, 2, 1][i]!;
        for (let k = 1; k <= rows; k++) {
          // The top of each stack spells the word.
          const letter = k === rows ? word.charCodeAt(i) - 65 : Math.floor(rng() * 26);
          gadget('block', x + 31 + i * 64, FLOOR - (k - 1) * 62, 62, 1, letter);
        }
      }
      bug(x + 128, FLOOR - 186 - range(80, 110));
      finish(x + 256);
      break;
    }
    case 'drums': {
      // Tuned like stepping stones.
      const count = d > 0.4 ? 3 : 2;
      let x = w.cursor + 60;
      for (let i = 0; i < count; i++) {
        addBed(w, 'drum', x, 150);
        bug(x + 150 + mix(110, 130, d), range(350, 430));
        x += 150 + mix(230, 265, d);
      }
      finish(x - 60, 150);
      break;
    }
    case 'tuba': {
      const x = vent(undefined, true) + 130;
      gadget('tuba', x, FLOOR - 167, 0, mix(2.6, 2.2, d));
      bug(x - 62, range(215, 260));
      finish(x + 50, mix(270, 170, d));
      break;
    }
    case 'trombone': {
      const x = vent() + 230;
      gadget('trombone', x, FLOOR - 167, 0, mix(2.8, 2, d));
      // Over the slide or just behind the player: there's no climbing out from under it.
      if (rng() < 0.5) bug(x + 150, range(420, 460));
      else bug(x - 130, range(300, 340));
      finish(x + 50);
      break;
    }
    case 'metronome': {
      const x = vent();
      const y = FLOOR - 142;
      w.solids.push({ kind: 'piano', x, y, w: 250, h: 142 });
      gadget('metronome', x + 125, y, range(150, 180), mix(2.7, 2.1, d));
      bug(x + 125, y - range(225, 260));
      finish(x + 250);
      break;
    }
    case 'disco': {
      const x = vent(230, true) + 40;
      const y = CEILING + range(120, mix(170, 215, d));
      gadget('disco', x, y, 50);
      bug(x, y + range(125, 155), 'moth');
      finish(x + 60, mix(220, 130, d));
      break;
    }
    case 'speakers': {
      const x = vent();
      const tall = range(200, mix(225, 270, d));
      w.solids.push({ kind: 'speaker', x, y: FLOOR - tall, w: 108, h: tall });
      if (!isNew && rng() < 0.6) {
        const low = range(120, 160);
        w.solids.push({ kind: 'speaker', x: x + 330, y: FLOOR - low, w: 108, h: low });
        bug(x + 220, range(470, 540));
        finish(x + 438);
      } else {
        bug(x + 54, FLOOR - tall - range(85, 120));
        finish(x + 108);
      }
      break;
    }
    case 'washing': {
      // Always a vent, or there's no getting over it.
      const x = vent(230) + 50;
      const count = 4 + Math.floor(rng() * 2);
      const look = Math.floor(rng() * 5);
      // Halfway up, so there's as much room above as below.
      const y = range(335, 355);
      for (let i = 0; i < count; i++) gadget('washing', x + i * 98, y, range(76, mix(112, 138, d)), 1, look + i);
      if (rng() < 0.5) bug(x + ((count - 1) * 98) / 2, y - range(80, 100));
      else bug(x + (count - 1) * 98 + 130, range(400, 450));
      finish(x + (count - 1) * 98 + 50, mix(250, 150, d));
      break;
    }
    case 'washer': {
      // Its bubbles replace the vent.
      const x = w.cursor + 130;
      gadget('washer', x, FLOOR, 0, 1);
      gadget('bubble', x + 170, range(290, 340), 24);
      gadget('bubble', x + 265, range(310, 380), 19);
      bug(x + 360, range(310, 390));
      finish(x + 360, 120);
      break;
    }
    case 'socks': {
      const x = vent(undefined, true);
      const y = FLOOR - 118;
      w.solids.push({ kind: 'basket', x, y: FLOOR - 118, w: 150, h: 118 });
      w.toasters.push({ kind: 'sock', x: x + 75, y, period: mix(3.1, 2.4, d), phase: rng() });
      bug(x + 75, range(255, 340));
      finish(x + 150);
      break;
    }
    case 'baskets': {
      const x = vent(undefined, true);
      const h = range(84, 110);
      w.solids.push({ kind: 'basket', x, y: FLOOR - h, w: 130, h });
      // Freshly dried, and occupied.
      w.cats.push({ x: x + 65, y: FLOOR - h, jump: range(90, mix(120, 160, d)), t: -1 });
      bug(x + 65, FLOOR - h - range(210, 250));
      finish(x + 130);
      break;
    }
    case 'flytrap': {
      const x = vent(undefined, true) + 120;
      const size = range(130, mix(150, 185, d));
      const y = FLOOR - 165;
      gadget('flytrap', x, y, size, mix(2.9, 2.3, d));
      // It's after the same fly.
      bug(x - 70, y - size - 10);
      finish(x + 50);
      break;
    }
    case 'sprinkler': {
      const x = vent() + 120;
      gadget('sprinkler', x, FLOOR, 0, mix(4.6, 3.6, d));
      bug(x, range(380, 460), 'butterfly');
      // Wet paper sinks fast, so there's always a way back up.
      w.cursor = x + 190;
      addVent(w, d);
      w.hadVent = true;
      finish(w.cursor, mix(190, 130, d));
      break;
    }
    case 'beehive': {
      const x = vent(240, true) + 110;
      const y = CEILING + range(105, mix(125, 150, d));
      gadget('beehive', x, y, 0, mix(4.6, 3.6, d), isNew ? 4 : 5);
      bug(x, y + range(200, 230));
      finish(x + 120, mix(240, 140, d));
      break;
    }
    case 'toadstools': {
      const count = d > 0.45 ? 3 : 2;
      let x = w.cursor + 60;
      for (let i = 0; i < count; i++) {
        addBed(w, 'toadstool', x, 180);
        bug(x + 180 + mix(100, 120, d), range(350, 430), i === 0 ? 'butterfly' : 'fly');
        x += 180 + mix(220, 255, d);
      }
      finish(x - 60, 150);
      break;
    }
    case 'gnomes': {
      const x = vent(undefined, true);
      const count = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < count; i++) gadget('gnome', x + 90 + i * 105, FLOOR, 0, 1, i === 0 ? 0 : 1 + Math.floor(rng() * 4));
      // The first is fishing for flies.
      bug(x - 10, FLOOR - 205);
      finish(x + 90 + (count - 1) * 105 + 35);
      break;
    }
    case 'planters': {
      const x = vent();
      for (const i of [0, 1, 2]) {
        const h = range(70, 110) + (i === 1 ? mix(70, 110, d) : 0);
        w.solids.push({ kind: 'planter', x: x + i * 122, y: FLOOR - h, w: 104, h, look: Math.floor(rng() * 4) });
      }
      bug(x + 174, range(290, 340), 'butterfly');
      finish(x + 348);
      break;
    }
    case 'ghost': {
      const x = vent() + 130;
      const count = !isNew && d > 0.35 && rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        gadget('ghost', x + i * 260, range(350, 430), range(60, 100), mix(3.8, 3, d), i);
        bug(x + i * 260, range(330, 450));
      }
      finish(x + (count - 1) * 260 + 80);
      break;
    }
    case 'bats': {
      const x = vent(0, true) + 430;
      const count = isNew ? 1 : 2 + (d > 0.45 && rng() < 0.4 ? 1 : 0);
      for (let i = 0; i < count; i++) gadget('bat', x + i * 120, CEILING + 34, range(130, 330));
      bug(x - 120, range(360, 460));
      finish(x + (count - 1) * 120, 110);
      break;
    }
    case 'spider': {
      const x = vent(230, true) + 40;
      const count = !isNew && d > 0.3 && rng() < 0.55 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        gadget('spider', x + i * 200, CEILING + 46, range(170, mix(210, 260, d)), mix(4, 3, d));
      }
      bug(x + (count - 1) * 100, range(520, 570));
      finish(x + (count - 1) * 200 + 40, mix(230, 140, d));
      break;
    }
    case 'knight': {
      const x = vent() + 190;
      gadget('knight', x, FLOOR, 0);
      // Behind him: in front, the axe comes down just as you'd get there.
      bug(x + 190, range(330, 400));
      finish(x + 50);
      break;
    }
    case 'trunks': {
      const x = vent();
      let at = x;
      const count = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const tw = range(120, 160);
        const th = range(80, 100);
        w.solids.push({ kind: 'trunk', x: at, y: FLOOR - th, w: tw, h: th, look: i });
        if (i === 1) w.solids.push({ kind: 'trunk', x: at + 12, y: FLOOR - th - 74, w: tw - 24, h: 74, look: i + 1 });
        at += tw + 6;
      }
      bug(x + 210, FLOOR - 174 - range(80, 120), 'moth');
      finish(at);
      break;
    }
    case 'fish': {
      const x = vent(undefined, true) + 180;
      const y = range(520, 548);
      gadget('fish', x, y, range(225, mix(245, 270, d)), mix(5, 4.5, d));
      // Between the bowls, under the leap, and no lower than their rims.
      bug(x, y - range(90, 120));
      finish(x + 185);
      break;
    }
    case 'chef': {
      const x = vent() + 190;
      counter(x - 180, 250);
      gadget('chef', x, FLOOR - 167, range(195, mix(215, 245, d)), mix(2.5, 2, d));
      bug(x + 160, range(320, 400));
      finish(x + 90);
      break;
    }
    case 'hoops': {
      const x = vent() + HOOP + 60;
      gadget('hoops', x, FLOOR - 167, 0, mix(3.4, 2.8, d));
      // It's a long way since the last vent, so there's one under the shot to climb over the player with.
      w.vents.push({ x: x - 250, w: 140, strength: mix(430, 400, d) });
      // Under the shot, like the office's.
      bug(x - 175, range(345, 385));
      finish(x + 60);
      break;
    }
    case 'cattree': {
      const x = vent() + 60;
      const size = range(215, mix(245, 280, d));
      gadget('cattree', x, FLOOR - size, size);
      // Tempting, but best reached from well above.
      bug(x + 95, FLOOR - size - range(45, 75));
      finish(x + 60);
      break;
    }
    case 'pool': {
      // Close behind the vent, as there's a player to climb over at the far end.
      const x = vent(70) + POOL.from;
      gadget('pool', x, FLOOR - 167, 0);
      bug(x + 150, range(340, 410));
      finish(x + 60);
      break;
    }
    case 'cannon': {
      const x = vent() + CANNON.reach - 60;
      gadget('cannon', x, FLOOR, range(225, mix(260, 300, d)), mix(3.1, 2.5, d));
      // Behind it, for diving to once the shot's gone over.
      bug(x + 160, range(350, 420));
      finish(x + 70);
      break;
    }
    case 'drone': {
      // The child runs off as you get near, so this needs a clear floor for as far as they'll go.
      const x = vent() + 60;
      const run = KID.seconds * KID.speed;
      gadget('drone', x, range(300, 370), range(40, mix(45, 65, d)), mix(4.4, 3.4, d));
      // Far enough on that there has to be another way up.
      w.vents.push({ x: x + run * 0.55, w: 140, strength: mix(430, 400, d) });
      bug(x + run + 130, range(340, 420));
      finish(x + run + 110);
      break;
    }
    case 'skipper': {
      const x = vent() + 60;
      gadget('skipper', x, FLOOR - 167, 0, mix(1.7, 1.35, d));
      bug(x + 150, range(300, 390));
      finish(x + 70);
      break;
    }
    case 'sheep': {
      const x = vent(undefined, true) + 40;
      const width = addBed(w, 'bed', x, 400);
      gadget('sheep', x + 200, FLOOR - 150, range(115, mix(135, 185, d)), mix(4.6, 3.6, d));
      bug(x + width + 80, range(350, 420));
      finish(x + width + 80, 160);
      break;
    }
    case 'dominoes': {
      const x = vent() + 50;
      const count = isNew || d < 0.3 || rng() < 0.5 ? 3 : 4;
      const height = range(265, mix(280, 300, d));
      const o: Domino = {
        x, y: FLOOR - 167 - range(36, 50), look: Math.floor(rng() * LOOKS), count, height, t: -1, startledAt: -9,
      };
      w.dominoes.push(o);
      // Low down, for anyone who dives in behind the falling shelves.
      bug(x + 330, range(420, 455));
      const end = dominoEnd(o);
      bug(end - 130, range(445, 490));
      // It's a long way since the last vent.
      w.hadVent = false;
      finish(end, 110);
      break;
    }
    case 'bookcat': {
      const x = vent(undefined, true) + 150;
      // Low enough to see the cat below the score.
      const y = range(300, 325);
      w.solids.push({ kind: 'shelf', x: x - 110, y, w: 230, h: 14 });
      busy('bookcat', x, y, mix(2.7, 2.1, d));
      bug(x + 10, y + range(110, 170));
      finish(x + 120);
      break;
    }
    case 'cuckoo': {
      const x = vent();
      const height = range(215, mix(235, 265, d));
      w.solids.push({ kind: 'clock', x, y: FLOOR - height, w: 96, h: height });
      busy('cuckoo', x + 48, FLOOR - height, mix(3.1, 2.5, d));
      bug(x + 48, FLOOR - height - range(105, 130));
      finish(x + 96);
      break;
    }
    case 'globe': {
      const x = vent(undefined, true);
      const y = range(530, 565);
      // Not a table: its pale legs vanish against the shelves behind.
      w.solids.push({ kind: 'cabinet', x, y, w: 170, h: FLOOR - y });
      w.solids.push({ kind: 'globe', x: x + 30, y: y - 126, w: 110, h: 110 });
      bug(x + 85, y - range(180, 205));
      finish(x + 170);
      break;
    }
    case 'stacks': {
      const x = vent();
      const step = mix(260, 220, d);
      const tallest = Math.floor(rng() * 3);
      for (const i of [0, 1, 2]) {
        const h = 26 * Math.round(range(3, 5) + (i === tallest ? mix(2, 4, d) : 0));
        w.solids.push({ kind: 'books', x: x + i * step, y: FLOOR - h, w: 92, h, look: Math.floor(rng() * 9) });
      }
      bug(x + step * 0.7, range(420, 475));
      bug(x + step * 1.7, range(420, 475));
      finish(x + step * 2 + 92);
      break;
    }
    case 'wardrobe': {
      const x = vent();
      const height = range(215, mix(245, 290, d));
      w.solids.push({ kind: 'wardrobe', x, y: FLOOR - height, w: 190, h: height });
      // Where there are clothes, there are moths.
      bug(x + 95, FLOOR - height - 80, 'moth');
      finish(x + 190);
      break;
    }
    case 'shelf': {
      const x = vent(undefined, true);
      const count = !isNew && d > 0.35 && rng() < 0.5 ? 2 : 1;
      const width = 230;
      for (let i = 0; i < count; i++) {
        const left = x + i * (width + mix(230, 190, d));
        // The second one swaps between high and low.
        const y = i === 0 ? range(370, 470) : range(350, 450);
        w.solids.push({ kind: 'shelf', x: left, y, w: width, h: 14 });
        let at = left + 12;
        let look = Math.floor(rng() * TRINKETS.length);
        while (at + 54 < left + width) {
          const [tw, th] = TRINKETS[look % TRINKETS.length]!;
          w.solids.push({ kind: 'trinket', x: at, y: y - th, w: tw, h: th, look: look % TRINKETS.length });
          at += tw + range(10, 34);
          look++;
        }
        if (rng() < 0.5) bug(left + width / 2, y + 90);
        else bug(left + width / 2, y - 130);
      }
      finish(x + (count - 1) * (width + mix(230, 190, d)) + width);
      break;
    }
    case 'shower': {
      const x = w.cursor + 40;
      w.showers.push({ x, w: 190 });
      bug(x + 95, range(310, 405));
      // Wet paper sinks fast, so lift (which also dries it) always follows.
      w.cursor = x + 190 + 50;
      addVent(w, d);
      w.hadVent = true;
      finish(w.cursor, mix(190, 130, d));
      break;
    }
    case 'tub': {
      const x = w.cursor + 60;
      const width = addBed(w, 'tub', x, 320);
      bug(x + width + 90, range(365, 420));
      finish(x + width + 90, 170);
      break;
    }
    case 'vanity': {
      const x = vent(undefined, true);
      counter(x, 210);
      w.solids.push({ kind: 'basin', x: x + 50, y: COUNTER - 30, w: 110, h: 30 });
      w.mirrors.push({ x: x + 20, y: 250, w: 170, h: 230 });
      bug(x + 105, range(310, 420));
      finish(x + 210);
      break;
    }
    case 'toilet': {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'toilet', x, y: FLOOR - 82, w: 84, h: 82 });
      w.solids.push({ kind: 'cistern', x: x + 76, y: FLOOR - 158, w: 48, h: 158 });
      bug(x + 100, FLOOR - range(260, 320));
      finish(x + 124);
      break;
    }
    case 'desk': {
      const x = vent();
      const y = 512;
      const worker = !isNew && d > 0.15 && rng() < 0.65;
      const width = worker ? 350 : 260;
      addTable(w, x, y, width);
      w.solids.push({ kind: 'monitor', x: x + 40, y: y - 112, w: 142, h: 112, look: Math.floor(rng() * 5) });
      if (worker) {
        const px = x + 262;
        w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT, look: 1 });
        addPerson(w, px, y, Math.floor(rng() * LOOKS), { standing: false, grabs: true, walk: 0 });
      }
      // An empty chair, pushed back from the desk.
      const chairX = x + width + mix(150, 190, d);
      if (!worker) addBed(w, 'chair', chairX, 130);
      const end = worker ? x + width : chairX + 130;
      bug(end + 70, range(305, 375));
      finish(end + 70, 130);
      break;
    }
    case 'chairs': {
      const x = vent(undefined, true) + 50;
      const step = 130 + mix(230, 260, d);
      for (const i of [0, 1]) {
        addBed(w, 'chair', x + i * step, 130);
        bug(x + i * step + 230, range(365, 420));
      }
      finish(x + step + 220, 150);
      break;
    }
    case 'printer': {
      const x = vent(undefined, true);
      const y = COUNTER - 46;
      counter(x, 200);
      w.solids.push({ kind: 'printer', x: x + 40, y, w: 120, h: 46 });
      w.toasters.push({ kind: 'paper', x: x + 100, y, period: mix(3.4, 2.7, d), phase: rng() });
      bug(x + 100, range(280, 375));
      finish(x + 200);
      break;
    }
    case 'filing': {
      const x = vent();
      const count = rng() < 0.5 ? 2 : 3;
      const first = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const h = (i % 2 === 0 ? first : 5 - first) * 72 + 10;
        w.solids.push({ kind: 'filing', x: x + i * 92, y: FLOOR - h, w: 92, h });
      }
      maybeCat(x + 46, FLOOR - first * 72 - 10);
      bug(x + count * 46, FLOOR - 330);
      finish(x + count * 92);
      break;
    }
    case 'cooler': {
      const x = vent(undefined, true);
      w.solids.push({ kind: 'cooler', x, y: FLOOR - 214, w: 70, h: 214 });
      bug(x + 35, FLOOR - 300);
      finish(x + 70);
      break;
    }
    case 'kettle': {
      const x = w.cursor + 60;
      counter(x, 180);
      w.solids.push({ kind: 'kettle', x: x + 40, y: COUNTER - 56, w: 72, h: 56 });
      w.fans.push({ x: x + 110, y: 200, w: 240, h: 320, up: 320, push: 60, period: 0 });
      bug(x + 400, range(285, 360));
      finish(x + 400, 110);
      break;
    }
    case 'fridge': {
      const x = vent();
      const height = range(210, mix(240, 285, d));
      w.solids.push({ kind: 'fridge', x, y: FLOOR - height, w: 136, h: height });
      if (rng() < 0.6) bug(x + 68, FLOOR - height - 80);
      finish(x + 136);
      break;
    }
    case 'dinner': {
      const x = vent();
      const people = isNew ? 1 : 1 + Math.floor(rng() * (d > 0.65 ? 3 : 2));
      const y = 512;
      const firstLook = Math.floor(rng() * LOOKS);
      const width = 90 + people * 170;
      addTable(w, x, y, width, 1);
      for (let i = 0; i < people; i++) {
        const px = x + 130 + i * 170;
        // This step changes every feature, so neighbours never match.
        const look = (firstLook + i * 111) % LOOKS;
        w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT });
        addPerson(w, px, y, look, { standing: false, grabs: true, walk: 0 });
      }
      bug(x + width + 70, range(285, 365));
      finish(x + width + 70, 130);
      break;
    }
    case 'person': {
      const x = vent();
      const walk = rng() < 0.65 ? 80 : 0;
      const px = x + 40 + walk;
      const look = Math.floor(rng() * LOOKS);
      addPerson(w, px, FLOOR - 167, look, { standing: true, grabs: rng() < 0.55, walk });
      bug(px + walk + 120, range(295, 375));
      finish(px + walk + 120, 130);
      break;
    }
    case 'storm': {
      const x = vent();
      // A narrow window blows hard, and a wide one gives a long ride.
      const width = [320, 480, 760][Math.floor(rng() * 3)]!;
      w.storms.push({
        x,
        w: width,
        // Always a tailwind: it fills the room, so a headwind couldn't be avoided.
        push: width === 320 ? 300 : 230,
        up: 40,
        // Learn the wind first; the rain comes later.
        rain: !isNew && rng() < 0.6,
        period: mix(4, 3.3, d),
        phase: rng(),
      });
      bug(x + width * 0.52, range(285, 390));
      if (width === 760) bug(x + 640, range(260, 340));
      if (width > 320 && !isNew && rng() < 0.5) bookcase(x + 340, 110, range(130, 190));
      finish(x + width, 100);
      break;
    }
    case 'crates': {
      const x = vent();
      const size = mix(62, 76, d);
      const up = rng() < 0.6;
      const most = 3;
      for (let i = 0; i < most; i++) {
        const rows = up ? i + 1 : most - i;
        for (let k = 1; k <= rows; k++) {
          w.solids.push({ kind: 'crate', x: x + i * size, y: FLOOR - k * size, w: size, h: size });
        }
      }
      bug(x + (up ? most - 0.5 : 0.5) * size, FLOOR - most * size - 75);
      finish(x + most * size);
      break;
    }
    case 'tunnel': {
      const gap = mix(270, 200, d);
      const middle = range(335, 450);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 400) * 1.2);
      const top = middle - gap / 2;
      const bottom = middle + gap / 2;
      w.solids.push({ kind: 'cabinet', x, y: CEILING, w: 220, h: top - CEILING });
      w.solids.push({ kind: 'cabinet', x, y: bottom, w: 220, h: FLOOR - bottom });
      bug(x + 110, middle);
      finish(x + 220, 130);
      break;
    }
    case 'bedCase': {
      const x = w.cursor + 60;
      const width = addBed(w, 'bed', x, range(320, 380));
      const caseX = x + width + 150;
      const height = range(165, mix(190, 225, d));
      bookcase(caseX, 100, height);
      bug(caseX + 50, FLOOR - height - 75);
      finish(caseX + 100, 170);
      break;
    }
    case 'bedFan': {
      const x = vent(110);
      const width = addBed(w, 'bed', x, range(340, 400));
      addCeilingFan(w, x + width * 0.45, d);
      bug(x + width + 110, range(365, 420));
      finish(x + width + 110, 170);
      break;
    }
    case 'ceilingFan': {
      const x = vent(120);
      addCeilingFan(w, x + 110, d);
      bug(x + 110, range(340, 435));
      finish(x + 220, 130);
      break;
    }
    case 'fanTable': {
      const x = vent(140);
      const y = range(460, 510);
      addTable(w, x - 20, y, 260);
      addCeilingFan(w, x + 110, d);
      bug(x + 110, y - 90);
      finish(x + 240, 130);
      break;
    }
    case 'headwind':
    case 'tailwind': {
      const x = vent(120);
      const reach = 360;
      const against = pattern === 'headwind';
      const fanX = against ? x + reach : x;
      const y = range(415, 470);
      const r = 46;
      w.solids.push({ kind: 'fan', x: fanX, y: y - r, w: r * 2, h: r * 2 });
      addTable(w, fanX - 24, y + r + 12, r * 2 + 48);
      w.fans.push({
        x: against ? x : x + r * 2,
        y: y - 80,
        w: reach,
        h: 160,
        up: 0,
        push: against ? -mix(110, 150, d) : 190,
        period: d > 0.5 && rng() < 0.6 ? 2.6 : 0,
      });
      if (against) bug(fanX + r, y - r - 85);
      else bug(x + r * 2 + 240, y);
      finish(x + reach + r * 2, 110);
      break;
    }
    case 'vacuum':
    case 'vacuumCat': {
      // The vacuum's moving draft replaces the vent.
      const x = w.cursor + 40;
      const vacuum = { x, w: 260, period: mix(5, 3.6, d), phase: rng() };
      w.vacuums.push(vacuum);
      if (pattern === 'vacuumCat') {
        const y = FLOOR - VACUUM_HEIGHT;
        w.cats.push({ x: x + 130, y, jump: range(90, 150), t: -1, ride: vacuum });
      }
      bug(x + 330, range(340, 420));
      finish(x + 330, 110);
      break;
    }
  }
  const paired = PAIRS.has(pattern) && d > 0.12 && w.cats.length === cats && rng() < 0.6 && pairUp(w, d, before);
  w.sinceLow = paired || LOW.has(pattern) ? 0 : w.sinceLow + 1;
}

/** Height of dining chairs. */
export const SEAT = FLOOR - 78;

/** Height of kitchen worktops. */
const COUNTER = FLOOR - 104;

function addToaster(w: World, centre: number, d: number): void {
  const y = COUNTER - 50;
  w.solids.push({ kind: 'toaster', x: centre - 40, y, w: 80, h: 50 });
  w.toasters.push({ kind: 'toast', x: centre, y, period: mix(3.4, 2.7, d), phase: w.rng() });
}

function addStove(w: World, centre: number, d: number): void {
  w.solids.push({ kind: 'stove', x: centre - 100, y: COUNTER, w: 200, h: FLOOR - COUNTER });
  w.stoves.push({ x: centre, y: COUNTER - 16, period: mix(4.2, 3.5, d), phase: w.rng() });
}

/** An extractor over the hob: no more sailing over the top of the flame. */
function addHood(w: World, centre: number): void {
  w.solids.push({ kind: 'duct', x: centre - 32, y: CEILING, w: 64, h: 62 });
  w.solids.push({ kind: 'hood', x: centre - 85, y: CEILING + 62, w: 170, h: 40 });
}

function addPerson(
  w: World,
  x: number,
  y: number,
  look: number,
  how: Pick<Person, 'standing' | 'grabs' | 'walk'>,
): void {
  w.people.push({ x, y, home: x, phase: look, look, t: -1, startledAt: -1, targetX: x, targetY: y, ...how });
}

function addBed(w: World, kind: Bed['kind'], x: number, width: number): number {
  w.beds.push({ kind, x, y: FLOOR - BED_KINDS[kind].height, w: width, hitAt: -9, hitX: x });
  return width;
}

function addCeilingFan(w: World, centre: number, d: number): void {
  const y = CEILING + 46;
  w.solids.push({ kind: 'cord', x: centre - 5, y: CEILING, w: 10, h: 46 });
  w.solids.push({ kind: 'blades', x: centre - 100, y, w: 200, h: 16 });
  w.fans.push({ x: centre - 110, y: y + 16, w: 220, h: FLOOR - y - 40, up: -mix(200, 260, d), push: 0, period: 0 });
}

/** Solid down to the floor. Pale legs made a table look like a floating shelf. Look 1 wears a tablecloth. */
function addTable(w: World, x: number, y: number, width: number, look = 0): void {
  w.solids.push({ kind: 'table', x, y, w: width, h: FLOOR - y, look });
}

function addLamp(w: World, centre: number, bottom: number): void {
  const h = 62;
  w.solids.push({ kind: 'cord', x: centre - 3, y: CEILING, w: 6, h: bottom - h - CEILING });
  w.solids.push({ kind: 'lamp', x: centre - 55, y: bottom - h, w: 110, h });
}

/** The wall of a house, with its front door open. */
function addDoor(w: World, out: Door['out']): number {
  const d = difficulty(w.cursor);
  const x = w.cursor;
  const y = FLOOR - mix(365, 320, d);
  w.solids.push({ kind: 'wall', x, y: CEILING, w: WALL_WIDTH, h: y - CEILING, look: 1 });
  w.doors.push({ x, y, out });
  w.rooms[w.rooms.length - 1]!.x1 = x + WALL_WIDTH / 2;
  return x + WALL_WIDTH;
}

const OBSTACLES_OUTSIDE: readonly GadgetKind[] = ['dog', 'umbrella', 'mower', 'line', 'bin', 'owl', 'hose', 'tubeman'];
/** Something friendly, for a change. */
type Treat = 'pond' | 'trampoline';
const TREATS: readonly Treat[] = ['pond', 'trampoline'];
const OUTSIDE_SPACING = 960;

/** Out of the front door, through the rain, and in at another. */
function addOutside(w: World): void {
  const d = difficulty(w.cursor);
  const { rng } = w;
  const house = w.rooms[w.rooms.length - 1]!;
  addVent(w, d);
  // Doors are low, so there has to be room to dive after the vent's lift.
  w.cursor += mix(430, 370, d);
  const start = addDoor(w, 1);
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
    else if (kind === 'mower') [size, period, ahead] = [150, mix(5.5, 4.4, d), 330];
    else if (kind === 'line') [y, size, period, ahead] = [FLOOR - mix(240, 268, d), mix(110, 130, d), mix(3.4, 2.7, d), 330];
    else if (kind === 'bin') [ahead, top] = [330, 340];
    else if (kind === 'owl') [y, size] = [mix(262, 280, rng()), mix(130, 215, rng())];
    else if (kind === 'hose') [size, ahead] = [mix(165, 215, d), 300];
    else if (kind === 'tubeman') [size, ahead] = [mix(205, 245, d), 240];
    gadget(kind, x, y, size, period);
    if (rng() < 0.4 && kind !== 'owl') bug(x + 30, mix(200, 240, rng()));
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
  w.cursor = start + 960 + count * OUTSIDE_SPACING;
  const end = addDoor(w, -1);
  // Including the one behind this door, three to five rooms before the next garden.
  w.roomsLeft = 2 + Math.floor(rng() * 3);
  w.hadVent = false;
  addRoom(w, end, house);
}

/** Starts the next room, which goes well with the last one. */
function addRoom(w: World, x: number, last: Room): void {
  const theme = nextTheme(w, last.theme);
  // Any colours but the last room's.
  const palette = (last.palette + 1 + Math.floor(w.rng() * (PALETTE_COUNT - 1))) % PALETTE_COUNT;
  if (w.darkness.length === 0) w.darkness = shuffle([true, false, false], w.rng);
  const dark = w.darkness.pop()!;
  const before = w.rooms[w.rooms.length - 1]!;
  w.rooms.push({ x0: before.x1, x1: Infinity, index: before.index + 1, palette, theme, dark });
  w.chunksLeft = 4 + Math.floor(w.rng() * 3);
  w.cursor = x + mix(260, 190, difficulty(w.cursor));
}

/** How often a doorway is a cat flap instead. */
const CATFLAPS = 0.28;

/** A wall with an opening, which leads to the next room. */
function addWall(w: World): void {
  if (w.roomsLeft === 0) return addOutside(w);
  w.roomsLeft--;
  const d = difficulty(w.cursor);
  addVent(w, d);
  w.hadVent = true;
  // Now and then the door's shut, and the only way through is the cat's.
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
