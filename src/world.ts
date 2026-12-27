import { PALETTE_COUNT } from './palettes.ts';
import type { Plane } from './plane.ts';

/** The house: data, cat behaviour and endless generation. No drawing here. */
export const WORLD_HEIGHT = 720;
export const CEILING = 36;
export const FLOOR = 672;

export type SolidKind = 'table' | 'lamp' | 'cord' | 'bookcase' | 'wall' | 'blades' | 'fan' | 'cabinet' | 'crate' | 'counter' | 'stove' | 'toaster' | 'kettle' | 'fridge' | 'seat' | 'rack';
export type Theme = 'living' | 'bedroom' | 'workshop' | 'kitchen' | 'gym';

export interface Solid {
  kind: SolidKind;
  x: number;
  y: number;
  w: number;
  h: number;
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

export type BedKind = 'bed' | 'sofa' | 'armchair' | 'beanbag' | 'pouf' | 'ball';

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

export type BugKind = 'fly' | 'moth' | 'dragonfly';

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

/** Pops two slices of toast on a cycle. x is its middle, y its top. */
export interface Toaster {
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

/** Someone working out, over and over. They never go for the plane. */
export interface Athlete {
  kind: 'bench' | 'chinups' | 'runner';
  x: number;
  /** The bench, the bar they hang from, or a runner's chest. */
  y: number;
  period: number;
  phase: number;
  /** See LOOKS. */
  look: number;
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
  /** Themes still to come. Each batch visits all of them, in a random order. */
  upcoming: Theme[];
  /** Whether each of the next few rooms is dark: one in every five is. */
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
  athletes: Athlete[];
  cords: PullCord[];
  storms: Storm[];
  plants: Plant[];
  bugs: Bug[];
  cats: Cat[];
}

const CAT_NOTICE = 340;
export const CAT_CROUCH = 0.55;
export const CAT_LEAP = 0.95;
const WALL_WIDTH = 34;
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

const THEMES: readonly Theme[] = ['living', 'bedroom', 'workshop', 'kitchen', 'gym'];

function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function createWorld(seed: number): World {
  const rng = random(seed);
  const upcoming = shuffle(THEMES, rng);
  const theme = upcoming.pop()!;
  const palette = Math.floor(rng() * PALETTE_COUNT);
  const world: World = {
    rng,
    upcoming,
    // The first room is always lit.
    darkness: shuffle([true, false, false, false], rng),
    time: 0,
    cursor: mix(460, 640, rng()),
    chunksLeft: 2 + Math.floor(rng() * 3),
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
    athletes: [],
    cords: [],
    storms: [],
    plants: [],
    bugs: [{ kind: 'fly', x: 360, y: mix(230, 350, rng()), phase: 0, reach: 100, state: 'free' }],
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
  w.athletes = w.athletes.filter((a) => a.x + 200 > x);
  w.people = w.people.filter((p) => p.x + 300 > x);
  w.cords = w.cords.filter((c) => c.x > x);
  w.storms = w.storms.filter((s) => s.x + s.w > x);
  w.plants = w.plants.filter((p) => p.x > x);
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
  /** 0 to 1. */
  rain: number;
}

export function windAt(w: World, x: number, y: number): Wind {
  const wind = { up: 0, push: 0, rain: 0 };
  for (const s of w.storms) {
    if (x > s.x && x < s.x + s.w) {
      const power = gustPower(s, w.time);
      wind.push += s.push * power;
      wind.up += s.up * power;
      if (s.rain) wind.rain += power;
    }
  }
  for (const v of w.vents) {
    // Fades near the ceiling so the plane isn't pinned against it.
    if (x > v.x && x < v.x + v.w) wind.up += v.strength * clamp01((y - CEILING) / 170);
  }
  for (const v of w.vacuums) {
    if (Math.abs(x - vacuumX(v, w.time)) < VACUUM_DRAFT / 2) {
      wind.up += 420 * clamp01((y - 170) / 160);
    }
  }
  for (const s of w.stoves) {
    if (Math.abs(x - s.x) < STOVE_DRAFT / 2 && flameHeight(s, w.time) === 0) {
      wind.up += 400 * clamp01((y - 110) / 160);
    }
  }
  for (const f of w.fans) {
    if (x > f.x && x < f.x + f.w && y > f.y && y < f.y + f.h) {
      const power = fanPower(f, w.time);
      // A ceiling fan's downdraft weakens towards the floor.
      wind.up += f.up * power * (f.up < 0 ? 1 - (0.7 * (y - f.y)) / f.h : 1);
      wind.push += f.push * power;
    }
  }
  return wind;
}

export const STOVE_DRAFT = 170;
const FLAME_WARNING = 0.7;
const FLAME_SECONDS = 1;

/** Seconds into a repeating cycle. */
const cycle = (o: { period: number; phase: number }, time: number) =>
  ((time / o.period + o.phase) % 1) * o.period;

/** Height of the skillet's flame, or 0 between bursts. */
export function flameHeight(s: Stove, time: number): number {
  const t = cycle(s, time) - FLAME_WARNING;
  if (t < 0 || t > FLAME_SECONDS) return 0;
  return 300 * Math.sin((t / FLAME_SECONDS) * Math.PI) ** 0.5;
}

/** Rises from 0 to 1 while the skillet sizzles before a burst. */
export function sizzle(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING ? t / FLAME_WARNING : 0;
}

const GUST_WARNING = 0.8;
const GUST_SECONDS = 1.5;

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

/** One flash of lightning as the warning begins, fading from 1 to 0. */
export function lightning(s: Storm, time: number): number {
  return Math.max(0, 1 - cycle(s, time) / 0.35);
}

/** How visible the stove's rising heat is: it fades either side of a burst. */
export function stoveHeat(s: Stove, time: number): number {
  const t = cycle(s, time);
  return t < FLAME_WARNING
    ? Math.min(1, (FLAME_WARNING - t) / 0.2)
    : clamp01((t - FLAME_WARNING - FLAME_SECONDS) / 0.35);
}

const TOAST_WARNING = 0.7;
const TOAST_FLIGHT = 1.5;
const TOAST_HEIGHT = 420;

/** Rises from 0 to 1 while the toaster rattles before popping. */
export function toasterHeat(t: Toaster, time: number): number {
  const c = cycle(t, time);
  return c < TOAST_WARNING ? c / TOAST_WARNING : 0;
}

/** The slices currently in the air. */
export function toastPoses(t: Toaster, time: number): { x: number; y: number; angle: number }[] {
  const poses = [];
  for (const i of [0, 1]) {
    const u = (cycle(t, time) - TOAST_WARNING - i * 0.16) / TOAST_FLIGHT;
    if (u <= 0 || u >= 1) continue;
    const side = i * 2 - 1;
    poses.push({
      x: t.x + side * (13 + 26 * Math.sin(u * Math.PI)),
      y: t.y + 14 - (TOAST_HEIGHT - i * 90) * 4 * u * (1 - u),
      angle: side * u * Math.PI * 2,
    });
  }
  return poses;
}

const PERSON_NOTICE = 340;
export const WALK_RATE = 1.1;
const PERSON_REACH = 240;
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
  for (const a of w.athletes) {
    if (roomAt(w, a.x) === room) a.startledAt = w.time;
  }
}

/** Makes someone gasp. Only for show: it doesn't change where they grab. */
export function startle(p: Person, time: number): void {
  // A phone can only be dropped once.
  if (p.grabs || p.startledAt < 0) p.startledAt = time;
}

export const roomAt = (w: World, x: number): Room => w.rooms.find((r) => x < r.x1) ?? w.rooms[0]!;

export const PLATE_RADIUS = 44;
/** From an athlete's chest to their feet, tucked up behind them on the bar. */
export const TUCKED = 148;

/** How far through a lift they are, 0 to 1, and the height of the barbell or their chest. */
export function athletePose(a: Athlete, time: number): { u: number; y: number } {
  const wave = 0.5 - 0.5 * Math.cos((time / a.period + a.phase) * Math.PI * 2);
  // Lingers at the top and bottom.
  const u = wave * wave * (3 - 2 * wave);
  if (a.kind === 'bench') return { u, y: a.y - mix(74, 158, u) };
  if (a.kind === 'chinups') return { u, y: a.y + mix(168, 78, u) };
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

interface Pattern {
  /** How likely, relative to the others. */
  weight: number;
  /** Difficulty from which it can appear. */
  from: number;
  /** Patterns that must have been met first. */
  after?: string[];
}

const PATTERNS: Record<Theme, Record<string, Pattern>> = {
  living: {
    table: { weight: 2, from: 0 },
    swarm: { weight: 1, from: 0 },
    lamp: { weight: 2, from: 0 },
    bookcase: { weight: 2, from: 0 },
    sofa: { weight: 3, from: 0 },
    armchairs: { weight: 3, from: 0.3, after: ['sofa'] },
    bird: { weight: 2, from: 0.35 },
    person: { weight: 3, from: 0.25 },
    storm: { weight: 3, from: 0.2 },
    birdSofa: { weight: 2, from: 0.5, after: ['bird', 'sofa'] },
    cat: { weight: 2, from: 0.35 },
    vacuum: { weight: 2, from: 0.4 },
    vacuumCat: { weight: 2, from: 0.5, after: ['vacuum', 'cat'] },
    swing: { weight: 2, from: 0.4 },
    squeeze: { weight: 1, from: 0.5 },
  },
  bedroom: {
    bed: { weight: 3, from: 0 },
    table: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    bookcase: { weight: 1, from: 0 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 3, from: 0.2 },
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
    headwind: { weight: 2, from: 0 },
    tailwind: { weight: 2, from: 0 },
    ceilingFan: { weight: 1, from: 0 },
    pouf: { weight: 3, from: 0 },
    crates: { weight: 3, from: 0 },
    lamp: { weight: 1, from: 0 },
    tunnel: { weight: 3, from: 0.4 },
    person: { weight: 2, from: 0.25 },
    storm: { weight: 1, from: 0.2 },
    swing: { weight: 2, from: 0.4 },
    fanTable: { weight: 2, from: 0.5, after: ['ceilingFan'] },
    squeeze: { weight: 2, from: 0.5 },
    birds: { weight: 1, from: 0.6, after: ['bird'] },
  },
  kitchen: {
    toaster: { weight: 3, from: 0 },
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
    ball: { weight: 3, from: 0 },
    chinups: { weight: 3, from: 0 },
    bench: { weight: 3, from: 0 },
    runner: { weight: 2, from: 0 },
    rack: { weight: 2, from: 0 },
    bag: { weight: 2, from: 0.25 },
    headwind: { weight: 1, from: 0 },
    ceilingFan: { weight: 1, from: 0 },
    swarm: { weight: 1, from: 0 },
    person: { weight: 1, from: 0.25 },
  },
};

/** New things are this much likelier, so each run shows its variety early. */
const UNSEEN_BONUS = 3;

function choosePattern(w: World, d: number): string {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  const choices = Object.entries(PATTERNS[theme]).filter(
    ([name, p]) => name !== w.lastPattern && d >= p.from && (p.after ?? []).every((n) => w.seen.has(n)),
  );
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
    w.bugs.push({ kind, x: bx, y, phase: rng() * 7, reach: mix(100, 80, d), state: 'free' });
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
    if (d > 0.4 && rng() < 0.3) addLamp(w, ventX + 70, range(130, 180));
    w.cursor += room;
    w.hadVent = true;
    return w.cursor;
  };
  const counter = (cx: number, width: number) =>
    w.solids.push({ kind: 'counter', x: cx, y: COUNTER, w: width, h: FLOOR - COUNTER });
  const finish = (end: number, space = mix(330, 200, d)) => {
    // Often a plant in the gap that follows.
    if (rng() < 0.6) {
      const kinds: PlantKind[] = ['fern', 'snake', 'rubber', 'hanging'];
      const kind = kinds[Math.floor(rng() * kinds.length)]!;
      w.plants.push({ kind, x: end + Math.max(50, space * 0.45), size: range(0.85, 1.15) });
    }
    w.cursor = end + space;
  };

  switch (pattern) {
    case 'swarm': {
      const x = vent();
      const y = range(220, 360);
      const count = 3 + Math.floor(rng() * 2);
      // Falls away along a natural dive.
      const drop = range(20, 50);
      for (let i = 0; i < count; i++) bug(x + i * 170, y + i * drop);
      finish(x + (count - 1) * 170, 200);
      break;
    }
    case 'table': {
      const x = vent(undefined, true);
      const y = range(430, 490);
      const width = range(220, 320);
      w.solids.push({ kind: 'table', x, y, w: width, h: 18 });
      const cat = w.seen.has('cat') && rng() < d;
      if (cat) w.cats.push({ x: x + width * 0.6, y, jump: range(70, 120), t: -1 });
      // Under the table is tighter, so it's the rewarding way through.
      if (cat || rng() < 0.4) bug(x + width / 2, (y + 18 + FLOOR) / 2);
      else bug(x + width / 2, y - 110);
      finish(x + width);
      break;
    }
    case 'lamp': {
      // Room to duck after the vent's lift, then a shorter wait for the next one.
      const x = vent(undefined, true) + 100;
      const bottom = range(mix(230, 300, d), mix(330, 410, d));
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
      const height = range(mix(170, 230, d), mix(260, 360, d));
      const width = range(100, 150);
      bookcase(x, width, height);
      if (rng() < 0.6) bug(x + width / 2, FLOOR - height - 80);
      finish(x + width);
      break;
    }
    case 'cat': {
      const x = vent(undefined, true);
      w.cats.push({ x: x + 60, y: FLOOR, jump: range(150, mix(200, 290, d)), t: -1 });
      // Either safely high, or right where the cat is batting at it.
      bug(x + 20, rng() < 0.5 ? range(200, 270) : FLOOR - range(150, 210));
      finish(x + 120);
      break;
    }
    case 'squeeze': {
      const gap = mix(300, 205, d);
      const middle = range(270, 430);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 370) * 1.2);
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
      bug(x + width + 90, range(330, 400));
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
        bug(x + width + (step - width) / 2, range(400, 450));
        x += step;
      }
      finish(x - step + width, 220);
      break;
    }
    case 'bird':
    case 'birds': {
      const x = vent(0, true) + 480;
      const perch = range(170, 260);
      w.birds.push({ x, y: perch, offset: 0, t: -1, targetY: 0, fledAt: -1 });
      // The second one covers the obvious way out.
      if (pattern === 'birds') {
        const offset = rng() < 0.5 ? -120 : 120;
        w.birds.push({ x: x + 150, y: perch + 40, offset, t: -1, targetY: 0, fledAt: -1 });
      }
      bug(x - 120, range(280, 440));
      finish(x, pattern === 'birds' ? 190 : 60);
      break;
    }
    case 'birdSofa': {
      const x = w.cursor + 60;
      const width = addBed(w, 'sofa', x, 340);
      w.birds.push({ x: x + width + 260, y: range(170, 260), offset: 0, t: -1, targetY: 0, fledAt: -1 });
      bug(x + width + 90, range(330, 400));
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
        bug(x + i * step + size + 100, range(300, 380));
      }
      finish(x + (count - 1) * step + size + 90, 150);
      break;
    }
    case 'chinups': {
      // Down and under, so no vent straight before it when that can be helped.
      const x = vent(260, true) + 70;
      const count = !isNew && d > 0.35 && rng() < 0.6 ? 2 : 1;
      const bar = CEILING + mix(60, 105, d);
      const look = Math.floor(rng() * LOOKS);
      for (let i = 0; i < count; i++) {
        const period = mix(3.2, 2.5, d);
        w.athletes.push({ kind: 'chinups', x: x + i * 200, y: bar, period, phase: rng(), look: (look + i * 111) % LOOKS, startledAt: -9 });
      }
      bug(x + (count - 1) * 100, range(520, 570));
      finish(x + (count - 1) * 200 + 70, mix(190, 100, d));
      break;
    }
    case 'bench': {
      const x = vent() + 150;
      const period = mix(3, 2.3, d);
      w.athletes.push({ kind: 'bench', x, y: FLOOR - 96, period, phase: rng(), look: Math.floor(rng() * LOOKS), startledAt: -9 });
      // Later on, something overhead means timing the bar instead of clearing it.
      if (!isNew && rng() < d) addLamp(w, x, range(120, 170));
      else bug(x, range(240, 300));
      finish(x + 120);
      break;
    }
    case 'runner': {
      const x = vent() + 120;
      w.athletes.push({ kind: 'runner', x, y: FLOOR - 197, period: 1, phase: 0, look: Math.floor(rng() * LOOKS), startledAt: -9 });
      bug(x + 200, range(300, 400));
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
      const length = range(230, 290);
      w.swings.push({ kind: 'bag', x, length, swing: mix(0.35, 0.6, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 130);
      finish(x + 120, 130);
      break;
    }
    case 'swing': {
      const x = vent(230, true);
      const length = range(260, 330);
      w.swings.push({ kind: 'lamp', x, length, swing: mix(0.5, 0.75, d), period: mix(3.4, 2.7, d), phase: rng() });
      bug(x, CEILING + length + 95);
      finish(x + 120, 110);
      break;
    }
    case 'toaster': {
      const x = vent(undefined, true);
      counter(x, 220);
      addToaster(w, x + 110, d);
      bug(x + 110, range(220, 340));
      finish(x + 220);
      break;
    }
    case 'stove': {
      // Its heat replaces the vent, if you time it.
      const x = vent(undefined, true);
      addStove(w, x + 100, d);
      bug(x + 330, range(250, 350));
      finish(x + 330, 110);
      break;
    }
    case 'breakfast': {
      const x = vent();
      counter(x, 220);
      addToaster(w, x + 110, d);
      addStove(w, x + 320, d);
      counter(x + 420, 120);
      bug(x + 215, range(230, 330));
      finish(x + 540, 150);
      break;
    }
    case 'kettle': {
      const x = w.cursor + 60;
      counter(x, 180);
      w.solids.push({ kind: 'kettle', x: x + 40, y: COUNTER - 56, w: 72, h: 56 });
      w.fans.push({ x: x + 110, y: 120, w: 240, h: 400, up: 350, push: 60, period: 0 });
      bug(x + 400, range(230, 320));
      finish(x + 400, 110);
      break;
    }
    case 'fridge': {
      const x = vent();
      const height = range(230, mix(280, 340, d));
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
      w.solids.push({ kind: 'table', x, y, w: width, h: 16 });
      for (let i = 0; i < people; i++) {
        const px = x + 130 + i * 170;
        // This step changes every feature, so neighbours never match.
        const look = (firstLook + i * 111) % LOOKS;
        w.solids.push({ kind: 'seat', x: px - 42, y: SEAT, w: 84, h: FLOOR - SEAT });
        addPerson(w, px, y, look, { standing: false, grabs: true, walk: 0 });
      }
      bug(x + width + 70, range(230, 330));
      finish(x + width + 70, 130);
      break;
    }
    case 'person': {
      const x = vent();
      const walk = rng() < 0.65 ? 80 : 0;
      const px = x + 40 + walk;
      const look = Math.floor(rng() * LOOKS);
      addPerson(w, px, FLOOR - 167, look, { standing: true, grabs: rng() < 0.55, walk });
      bug(px + walk + 120, range(240, 340));
      finish(px + walk + 120, 130);
      break;
    }
    case 'storm': {
      const x = vent();
      const width = 480;
      const against = rng() < 0.5;
      w.storms.push({
        x,
        w: width,
        push: against ? -mix(130, 170, d) : 230,
        up: against ? -50 : 40,
        // Learn the wind first; the rain comes later.
        rain: !isNew && rng() < 0.6,
        period: mix(4, 3.3, d),
        phase: rng(),
      });
      bug(x + 250, range(230, 360));
      if (!isNew && rng() < 0.5) bookcase(x + 340, 110, range(130, 190));
      finish(x + width, 100);
      break;
    }
    case 'crates': {
      const x = vent();
      const size = mix(66, 84, d);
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
      const middle = range(290, 430);
      const x = vent(mix(190, 130, d) + Math.max(0, middle - 370) * 1.2);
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
      const height = range(180, mix(210, 255, d));
      bookcase(caseX, 100, height);
      bug(caseX + 50, FLOOR - height - 75);
      finish(caseX + 100, 170);
      break;
    }
    case 'bedFan': {
      const x = vent(110);
      const width = addBed(w, 'bed', x, range(340, 400));
      addCeilingFan(w, x + width * 0.45, d);
      bug(x + width + 110, range(330, 400));
      finish(x + width + 110, 170);
      break;
    }
    case 'ceilingFan': {
      const x = vent(120);
      addCeilingFan(w, x + 110, d);
      bug(x + 110, range(300, 420));
      finish(x + 220, 130);
      break;
    }
    case 'fanTable': {
      const x = vent(140);
      const y = range(460, 510);
      w.solids.push({ kind: 'table', x: x - 20, y, w: 260, h: 18 });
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
      const y = range(390, 460);
      const r = 46;
      w.solids.push({ kind: 'fan', x: fanX, y: y - r, w: r * 2, h: r * 2 });
      w.solids.push({ kind: 'table', x: fanX - 24, y: y + r + 12, w: r * 2 + 48, h: 16 });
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
      bug(x + 330, range(300, 400));
      finish(x + 330, 110);
      break;
    }
  }
}

/** Height of dining chairs. */
export const SEAT = FLOOR - 78;

/** Height of kitchen worktops. */
const COUNTER = FLOOR - 104;

function addToaster(w: World, centre: number, d: number): void {
  const y = COUNTER - 50;
  w.solids.push({ kind: 'toaster', x: centre - 40, y, w: 80, h: 50 });
  w.toasters.push({ x: centre, y, period: mix(3.4, 2.7, d), phase: w.rng() });
}

function addStove(w: World, centre: number, d: number): void {
  w.solids.push({ kind: 'stove', x: centre - 100, y: COUNTER, w: 200, h: FLOOR - COUNTER });
  w.stoves.push({ x: centre, y: COUNTER - 16, period: mix(3.8, 3, d), phase: w.rng() });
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
  w.fans.push({ x: centre - 110, y: y + 16, w: 220, h: 470, up: -mix(230, 300, d), push: 0, period: 0 });
}

function addLamp(w: World, centre: number, bottom: number): void {
  const h = 62;
  w.solids.push({ kind: 'cord', x: centre - 3, y: CEILING, w: 6, h: bottom - h - CEILING });
  w.solids.push({ kind: 'lamp', x: centre - 55, y: bottom - h, w: 110, h });
}

/** A wall with an opening, which leads to the next room. */
function addWall(w: World): void {
  const d = difficulty(w.cursor);
  addVent(w, d);
  w.hadVent = true;
  const gap = mix(330, 205, d);
  const middle = mix(CEILING + 120 + gap / 2, FLOOR - 60 - gap / 2, w.rng());
  // Low openings need more room to dive after the vent's lift.
  w.cursor += mix(280, 220, d) + Math.max(0, middle - 390) * 1.5;
  const x = w.cursor;
  const top = middle - gap / 2;
  const bottom = middle + gap / 2;
  w.solids.push({ kind: 'wall', x, y: CEILING, w: WALL_WIDTH, h: top - CEILING });
  w.solids.push({ kind: 'wall', x, y: bottom, w: WALL_WIDTH, h: FLOOR - bottom });

  const room = w.rooms[w.rooms.length - 1]!;
  room.x1 = x + WALL_WIDTH / 2;
  if (w.upcoming.length === 0) {
    w.upcoming = shuffle(THEMES, w.rng);
    // Never the same theme twice running.
    if (w.upcoming.at(-1) === room.theme) w.upcoming.reverse();
  }
  const theme = w.upcoming.pop()!;
  // Any colours but the last room's.
  const palette = (room.palette + 1 + Math.floor(w.rng() * (PALETTE_COUNT - 1))) % PALETTE_COUNT;
  if (w.darkness.length === 0) w.darkness = shuffle([true, false, false, false, false], w.rng);
  const dark = w.darkness.pop()!;
  w.rooms.push({ x0: room.x1, x1: Infinity, index: room.index + 1, palette, theme, dark });
  w.chunksLeft = 4 + Math.floor(w.rng() * 3);
  w.cursor = x + WALL_WIDTH + mix(260, 190, d);
}
