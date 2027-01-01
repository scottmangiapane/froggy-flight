import { FLOOR } from './space.ts';

/** Things that keep still, and things that can be bounced on. */

export type SolidKind = 'table' | 'lamp' | 'cord' | 'bookcase' | 'wall' | 'blades' | 'fan' | 'cabinet' | 'crate' | 'counter' | 'stove' | 'toaster' | 'kettle' | 'fridge' | 'seat' | 'rack'
  | 'pipes' | 'beam' | 'duct' | 'hood' | 'pan' | 'plates' | 'media' | 'tv' | 'hungtv' | 'wardrobe' | 'shelf' | 'trinket' | 'toilet' | 'cistern'
  | 'monitor' | 'printer' | 'filing' | 'cooler' | 'post' | 'perch' | 'basin' | 'bin'
  | 'clock' | 'globe' | 'books' | 'piano' | 'speaker' | 'basket' | 'planter' | 'trunk' | 'carton';

export interface Solid {
  kind: SolidKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Picks between versions of the same kind: what's on a screen, or which ornament. */
  look?: number;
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
  mattress: { height: 289, power: 1.2, round: 12, depth: 34 },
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

/** Brushing it flips the lights in its room. Doesn't affect flight. */
export interface PullCord {
  x: number;
  top: number;
  bottom: number;
  pulledAt: number;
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

/** A front door, standing open. Its opening goes all the way down to the ground. */
export interface Door {
  /** The left of the wall it's in. */
  x: number;
  /** The top of the opening. */
  y: number;
  /** Which side of the wall is outside: 1 for the right, -1 for the left. */
  out: 1 | -1;
}

/** Height the water starts from. */
export const SHOWER_HEAD = 222;

/** How far down a bed is pushed, this many seconds after something lands on it. */
export const bedGive = (since: number): number => (since < 0.6 ? Math.sin(since * 22) * 14 * (1 - since / 0.6) : 0);
