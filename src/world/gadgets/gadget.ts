import type { Plane } from '../../flight/plane.ts';
import { clamp01 } from '../../maths.ts';
import { CEILING, CHILD, FLOOR, jet, type Wind } from '../space.ts';

/** What a gadget is, and what its rules are made from. Anything that moves in its own way is one. */

/** Every kind there is. Each is described once, in the record for wherever it's found. */
export type GadgetKind =
  // Toys
  | 'train' | 'jackbox' | 'balloon' | 'bubble' | 'mobile' | 'block' | 'cannon' | 'drone'
  // Instruments, and what goes with them
  | 'tuba' | 'trombone' | 'metronome' | 'disco'
  // Washing
  | 'washing' | 'washer' | 'airer'
  // What grows there, and what looks after it
  | 'flytrap' | 'sprinkler' | 'beehive' | 'gnome'
  // Whatever lurks up there
  | 'ghost' | 'bat' | 'spider' | 'knight'
  // What's outside
  | 'dog' | 'umbrella' | 'mower' | 'pond' | 'pinwheel' | 'line' | 'bin' | 'owl' | 'hose' | 'tubeman' | 'kite' | 'geese'
  // What hangs from ceilings or comes down from them, and the flap in the door
  | 'chandelier' | 'lanterns' | 'flowers' | 'pinata' | 'exitsign' | 'rings' | 'screen' | 'ladder' | 'paperplanes' | 'yoyo' | 'catflap'
  // Vehicles and things to do
  | 'car' | 'motorbike' | 'tyre' | 'engine' | 'bicycle' | 'bikes' | 'pingpong' | 'repair' | 'rollerdoor'
  // Works in progress
  | 'canoe' | 'workbench' | 'sawyer'
  // Around the house
  | 'fish' | 'cattree' | 'pool' | 'sheep'
  // People busy cooking or keeping fit
  | 'chef' | 'skipper' | 'hoops'
  // Birds with ideas of their own
  | 'parrot' | 'hummingbird' | 'tinbird' | 'pigeons'
  // Things that never go the same way twice
  | 'server' | 'rocket' | 'crazyball'
  // Things that pop up
  | 'popupbook' | 'duck' | 'jukebox' | 'toolbox';

export interface Gadget {
  kind: GadgetKind;
  x: number;
  /** Depends on the kind: what it stands on, hangs from, or floats around. */
  y: number;
  /** Depends on the kind: a length, height or reach. */
  size: number;
  period: number;
  phase: number;
  /** Picks a person, letter, garment or colour. */
  look: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** World time it last got a fright, or -9. */
  startledAt: number;
  /** World time it was popped, or -9. */
  poppedAt: number;
  /** Which way a dog is barking, or a cat is swiping. */
  aim?: number;
  /** Which side of its tree a cat is swiping at: -1 before it, 1 after. */
  side?: -1 | 1;
  /** How much its throws vary. See Turns. */
  wild?: number;
  /** Patternless numbers from 0 to 1 that decide how high it throws, or which way it goes. */
  rolls?: readonly number[];
  /** What's been fired, and when. Replaced rather than changed, as the level checker shares it. */
  served?: readonly Serve[];
  /** How fast a miscued pool ball, or the next serve, goes along, and up. */
  shot?: { speed: number; lift: number };
}

export interface Serve {
  at: number;
  speed: number;
  lift: number;
}

/** One that's not been met yet. */
export const newGadget = (of: Omit<Gadget, 't' | 'startledAt' | 'poppedAt'>): Gadget => ({ ...of, t: -1, startledAt: -9, poppedAt: -9 });

/** How one kind of gadget behaves. */
export interface Rule {
  /** Waits for the plane, from this far away. */
  notices?: number;
  /** Passing close to it is worth something. */
  scary?: true;
  /** Harmless: it pops and gives the plane a nudge. */
  pops?: true;
  /** Everything about it that the plane can hit. */
  shapes: (g: Gadget, time: number) => Shape[];
  /** Where its middle is now, for things that travel along. */
  middle?: (g: Gadget, time: number) => number;
  /** Adds whatever it's blowing, spraying or bubbling at (x, y). Only asked nearby. */
  wind?: (g: Gadget, time: number, x: number, y: number, wind: Wind) => void;
  /** Anything it does that isn't just a matter of time. */
  step?: (g: Gadget, plane: Plane, dt: number, time: number) => void;
}

export type Rules = Record<GadgetKind, Rule>;

/** A thick line. When both ends are the same, it's a disc. */
export type Shape = [x0: number, y0: number, x1: number, y1: number, r: number];

/** A curve's two ends, with its control points between them. */
export type Curve = [[number, number], [number, number], [number, number], [number, number]];

/** Part of a curve as short thick lines. */
export function along([a, b, c, d]: Curve, from: number, to: number, r: number): Shape[] {
  const at = (t: number, i: 0 | 1) =>
    a[i] * (1 - t) ** 3 + 3 * b[i] * (1 - t) ** 2 * t + 3 * c[i] * (1 - t) * t * t + d[i] * t ** 3;
  return Array.from({ length: 6 }, (_, k): Shape => {
    const [t, u] = [from + ((to - from) * k) / 6, from + ((to - from) * (k + 1)) / 6];
    return [at(t, 0), at(t, 1), at(u, 0), at(u, 1), r];
  });
}

export const SPRAY = 360;

export const disc = (x: number, y: number, r: number): Shape => [x, y, x, y, r];

export type Spot = [x: number, y: number];

/** Someone at full height, with this chest height. */
export const person = (x: number, chest: number, feet = FLOOR): Shape[] => [
  disc(x, chest - 95, 31),
  [x, chest - 36, x, chest + 50, 33],
  [x, chest + 60, x, feet - 26, 26],
];

/** A child standing here. */
export const child = (x: number): Shape[] => [
  disc(x, FLOOR - 262 * CHILD, 31 * CHILD),
  [x, FLOOR - 200 * CHILD, x, FLOOR - 118 * CHILD, 33 * CHILD],
  [x, FLOOR - 105 * CHILD, x, FLOOR - 28 * CHILD, 26 * CHILD],
];

/** How far a point is from the edge of a shape, or less than 0 inside. */
export function toShape([x0, y0, x1, y1, r]: Shape, x: number, y: number): number {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const length = dx * dx + dy * dy;
  const u = length === 0 ? 0 : clamp01(((x - x0) * dx + (y - y0) * dy) / length);
  return Math.hypot(x - x0 - dx * u, y - y0 - dy * u) - r;
}

/** Rising air fades near the ceiling, so the plane isn't pinned against it. */
export const headroom = (y: number) => clamp01((y - CEILING) / 140);

/** Soaks and pushes a plane this far from a nozzle, if it's in the way of the water. Aim 0 is straight up. */
export function spray(wind: Wind, [dx, dy]: Spot, aim: number, narrow: number, push: number): void {
  const along = dx * Math.sin(aim) - dy * Math.cos(aim);
  const across = Math.abs(dx * Math.cos(aim) + dy * Math.sin(aim));
  if (along <= 0 || along >= SPRAY || across >= narrow + along * 0.17) return;
  wind.rain += 1.1;
  wind.up += push * Math.cos(aim) * jet(along, SPRAY);
}

/** 0 to 1 through its routine. */
export const beat = (g: Gadget, time: number) => (((time / g.period + g.phase) % 1) + 1) % 1;

/** Seconds since its routine last began. */
export const since = (g: Gadget, time: number) => beat(g, time) * g.period;
