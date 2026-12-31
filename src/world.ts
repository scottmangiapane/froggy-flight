import { airTime, FALL, fallTime } from './fall.ts';
import { type Gadget, type GadgetKind, gadgetWind, stepGadget } from './gadgets.ts';
import type { Treat } from './level.ts';
import { clamp01, mix } from './maths.ts';
import type { Plane } from './plane.ts';

/** The house: what is in it, and how everything moves. No drawing here. level.ts builds it. */

/** The house: data, cat behaviour and endless generation. No drawing here. */
/** The part of the world that has to fit on screen: a little of the ceiling, down to a little of the floor. */
export const WORLD_TOP = 160;

export const WORLD_HEIGHT = 532;
export const CEILING = 178;
export const FLOOR = 672;

export type SolidKind = 'table' | 'lamp' | 'cord' | 'bookcase' | 'wall' | 'blades' | 'fan' | 'cabinet' | 'crate' | 'counter' | 'stove' | 'toaster' | 'kettle' | 'fridge' | 'seat' | 'rack'
  | 'pipes' | 'beam' | 'duct' | 'hood' | 'pan' | 'plates' | 'media' | 'tv' | 'wardrobe' | 'shelf' | 'trinket' | 'toilet' | 'cistern'
  | 'monitor' | 'printer' | 'filing' | 'cooler' | 'post' | 'perch' | 'basin' | 'bin'
  | 'clock' | 'globe' | 'books' | 'piano' | 'speaker' | 'basket' | 'planter' | 'trunk' | 'carton';

/** 'outside' is the way from one house to the next, rather than a room. */
export type Theme = 'outside' | 'living' | 'bedroom' | 'workshop' | 'kitchen' | 'gym' | 'bathroom' | 'office' | 'library'
  | 'playroom' | 'music' | 'laundry' | 'greenhouse' | 'attic' | 'garage';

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

export type BedKind = 'bed' | 'sofa' | 'armchair' | 'beanbag' | 'pouf' | 'foam' | 'ball' | 'tub' | 'chair' | 'drum' | 'toadstool' | 'lilypad' | 'trampoline' | 'mattress';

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
  foam: { height: 88, power: 1.3, round: 10, depth: 36 },
  chair: { height: 112, power: 1.2, round: 22, depth: 36 },
  tub: { height: 104, power: 1.05, round: 26, depth: 34 },
  drum: { height: 96, power: 1.35, round: 8, depth: 34 },
  toadstool: { height: 118, power: 1.25, round: 'dome', depth: 44 },
  lilypad: { height: 40, power: 1.3, round: 14, depth: 34 },
  trampoline: { height: 88, power: 1.45, round: 8, depth: 36 },
  // On top of a car, with nothing under its ends. It's as thick as it is deep.
  mattress: { height: 206, power: 1.2, round: 12, depth: 34 },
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

export type ClutterKind = 'broom' | 'tins' | 'cones' | 'can' | 'scooter' | 'skateboard';
export type PlantKind = 'fern' | 'snake' | 'rubber' | 'hanging' | ClutterKind;

/** A house plant against the back wall, or whatever's been left there in a garage. Only for show. */
export interface Plant {
  kind: PlantKind;
  x: number;
  /** Differs between plants of the same kind. */
  size: number;
}

/** Lives behind the skirting board. Only for show. */
export interface Mouse {
  x: number;
  /** Runs for its hole as the plane comes near, or lies in it, gazing at some cheese. */
  kind: 'nibbler' | 'dreamer';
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
  /** What hung from the ceiling last, so the next is something else. */
  lastHung: string;
  /** Patterns this room has had already. */
  inRoom: Set<string>;
  /** Whether each house to come ends with a garage. */
  garages: boolean[];
  /** An obstacle that has to come next, or '' for any. */
  mustHave: string;
  /** Whether the last obstacle had a vent before it. */
  hadVent: boolean;
  /** Patterns met so far, so each new thing is first seen on its own. */
  seen: Set<string>;
  /** Themes still to come, in a random order. */
  upcoming: Theme[];
  /** What's still to come outside, in a random order, before anything comes round again. */
  garden: { obstacles: GadgetKind[]; treats: Treat[]; sky: GadgetKind[] };
  /** Obstacles in a row that could be passed by staying high. */
  sinceLow: number;
  /** Obstacles in a row that could be passed by staying in the middle. */
  sinceMiddle: number;
  /** Where the last obstacle ended. */
  lastEnd: number;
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
/** 0 at the start, 0.5 after roughly 20 seconds, approaching 1. */
export const difficulty = (x: number) => Math.max(0, x) / (Math.max(0, x) + 6000);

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

/** How much of its push a jet of air or water has left, this far from its nozzle. */
export const jet = (along: number, reach: number) => 1 - (0.6 * along) / reach;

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
    const power = jet(along, DRYER_REACH);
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
export const SHOWER_HEAD = 222;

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
  // Hugged to the chest, then dipped before it's thrown.
  const dip = f > 0 || (a.t ?? -1) < 0 ? 0 : clamp01((t - turn * (PILLOW.hold + flight) - PILLOW.hold) / PILLOW.ready + 1);
  const y = mix(thrower.feet, catcher.feet, f) - 118 + 16 * Math.sin(dip * Math.PI) - PILLOW_RISE * f * (1 - f);
  return { x: mix(thrower.x, catcher.x, f), y, angle: -from * f * Math.PI * 2, from, f };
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
  if (a.kind === 'painter') return { u, y: mix(258, 206, u) };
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
    if (m.kind === 'nibbler' && m.ranAt < 0 && m.x - planeX < 260) m.ranAt = w.time;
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

/** Height of dining chairs. */
export const SEAT = FLOOR - 78;
