import { clamp01, mix } from '../../maths.ts';
import type { BugKind } from '../../world/animals.ts';
import { type Bed, BED_KINDS, type PlantKind, type Solid } from '../../world/furniture.ts';
import { type GadgetKind, newGadget } from '../../world/gadgets/gadget.ts';
import type { Person } from '../../world/people.ts';
import type { Performer } from '../../world/performers.ts';
import { CEILING, FLOOR, LOOKS, ROLLS, type Theme } from '../../world/space.ts';
import type { World } from '../../world/world.ts';

/** What obstacles are made with: furniture, vents, bugs, and the space around them. */

export function addVent(w: World, d: number): void {
  const width = mix(200, 140, d);
  w.vents.push({ x: w.cursor, w: width, strength: mix(430, 400, d) });
  w.cursor += width;
}

/** Rooms with full-length mirrors. */
const MIRRORED: readonly Theme[] = ['living', 'bedroom', 'gym'];

/** Sizes of the ornaments a shelf can hold, in the order they're drawn. */
export const TRINKETS = [[52, 40], [28, 52], [42, 50], [34, 44], [40, 46], [30, 54]] as const;

/** How far the frog's tongue reaches: further than a real frog's, as that's more fun. */
export const TONGUE = 104;

type Hanging = 'pipes' | 'beam' | 'chandelier' | 'lanterns' | 'flowers' | 'pinata' | 'exitsign' | 'rings' | 'bicycle' | 'hungtv';

/** What hangs from each room's ceiling. At least two, as the same one never comes twice running. */
const HANGINGS: Record<Exclude<Theme, 'outside'>, readonly Hanging[]> = {
  living: ['chandelier', 'flowers'], library: ['chandelier', 'lanterns'], music: ['chandelier', 'lanterns'], bedroom: ['lanterns', 'chandelier'],
  workshop: ['bicycle', 'pipes'], office: ['exitsign', 'pipes'], gym: ['rings', 'pipes', 'hungtv'], kitchen: ['pipes', 'flowers'],
  bathroom: ['pipes', 'flowers'], laundry: ['pipes', 'flowers', 'hungtv'], playroom: ['pinata', 'lanterns'], greenhouse: ['flowers', 'lanterns'],
  attic: ['beam', 'chandelier'], garage: ['bicycle', 'pipes', 'hungtv'],
};

function pickHanging(w: World): Hanging {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  if (theme === 'outside') throw new Error('There are no ceilings outside');
  const choices = HANGINGS[theme].filter((kind) => kind !== w.lastHung);
  return choices[Math.floor(w.rng() * choices.length)]!;
}

/** Hangs something as low as bottom. Most are 190 wide: with room to grow, anything wider is moved along, and how much wider it is comes back. */
export function addHanging(w: World, centre: number, bottom: number, roomToGrow = false): number {
  const kind = pickHanging(w);
  w.lastHung = kind;
  const wider = roomToGrow && kind === 'bicycle' ? 86 : 0;
  centre += wider / 2;
  // Any higher, and these would be through the ceiling.
  if (kind === 'bicycle' || kind === 'flowers') bottom = Math.max(bottom, 340);
  if (kind === 'beam') {
    w.solids.push({ kind, x: centre - 98, y: CEILING, w: 46, h: bottom - 34 - CEILING }, { kind, x: centre + 52, y: CEILING, w: 46, h: bottom - CEILING });
  } else if (kind === 'pipes') {
    w.solids.push({ kind, x: centre - 63, y: CEILING, w: 126, h: bottom - CEILING });
  } else if (kind === 'hungtv') {
    const h = Math.min(118, bottom - CEILING - 12);
    w.solids.push({ kind: 'cord', x: centre - 8, y: CEILING, w: 16, h: bottom - h - CEILING + 4 });
    w.solids.push({ kind, x: centre - 88, y: bottom - h, w: 176, h, look: Math.floor(w.rng() * LOOKS) });
  } else {
    w.gadgets.push(newGadget({ kind, x: centre, y: bottom, size: 0, period: 2.8, phase: w.rng(), look: Math.floor(w.rng() * LOOKS) }));
  }
  return wider;
}

/** Something low for each room, to go on the floor under whatever hangs there. */
const UNDER: Record<Exclude<Theme, 'outside'>, readonly [kind: Solid['kind'], width: number, height: number]> = {
  living: ['media', 200, 78], library: ['trunk', 150, 84], music: ['trunk', 150, 84], bedroom: ['trunk', 160, 84],
  workshop: ['crate', 92, 92], office: ['carton', 118, 88], gym: ['crate', 92, 92], kitchen: ['counter', 170, 104],
  bathroom: ['cabinet', 150, 92], laundry: ['basket', 130, 96], playroom: ['crate', 92, 92], greenhouse: ['planter', 104, 90],
  attic: ['trunk', 150, 90], garage: ['carton', 118, 88],
};

/** Without these, the floor was bare under everything that hangs, and rooms felt empty. They also make a gap to fly through. */
export function addUnder(w: World, centre: number, bottom: number, d: number): void {
  const { theme } = w.rooms[w.rooms.length - 1]!;
  if (theme === 'outside' || d < 0.2 || w.rng() > 0.65) return;
  const [kind, width, h] = UNDER[theme];
  if (FLOOR - h - bottom < mix(230, 170, d)) return;
  w.solids.push({ kind, x: centre - width / 2, y: FLOOR - h, w: width, h, look: Math.floor(w.rng() * 4) });
}

/** For anything that isn't the same each time: how much it varies, and its choices, made now so that levels can be checked. */
export const varied = (w: World, d: number) => ({ wild: clamp01(d), rolls: Array.from({ length: ROLLS }, w.rng) });

/** Height of kitchen worktops. */
export const COUNTER = FLOOR - 104;

export function addToaster(w: World, centre: number, d: number): void {
  const y = COUNTER - 50;
  w.solids.push({ kind: 'toaster', x: centre - 40, y, w: 80, h: 50 });
  w.toasters.push({ kind: 'toast', x: centre, y, period: mix(3.4, 2.7, d), phase: w.rng(), ...varied(w, d) });
}

export function addStove(w: World, centre: number, d: number): void {
  w.solids.push({ kind: 'stove', x: centre - 100, y: COUNTER, w: 200, h: FLOOR - COUNTER });
  w.stoves.push({ x: centre, y: COUNTER - 16, period: mix(4.2, 3.5, d), phase: w.rng() });
}

/** An extractor over the hob: no more sailing over the top of the flame. */
export function addHood(w: World, centre: number): void {
  w.solids.push({ kind: 'duct', x: centre - 32, y: CEILING, w: 64, h: 24 });
  w.solids.push({ kind: 'hood', x: centre - 85, y: CEILING + 24, w: 170, h: 40 });
}

export function addPerson(
  w: World,
  x: number,
  y: number,
  look: number,
  how: Pick<Person, 'standing' | 'grabs' | 'walk'>,
): void {
  w.people.push({ x, y, home: x, phase: look, look, t: -1, startledAt: -1, targetX: x, targetY: y, ...how });
}

export function addBed(w: World, kind: Bed['kind'], x: number, width: number): number {
  w.beds.push({ kind, x, y: FLOOR - BED_KINDS[kind].height, w: width, hitAt: -9, hitX: x });
  return width;
}

export function addCeilingFan(w: World, centre: number, d: number): void {
  const y = CEILING + 26;
  w.solids.push({ kind: 'cord', x: centre - 5, y: CEILING, w: 10, h: 26 });
  // Some bedrooms have paper planes tied to a slow one.
  const planes = w.rooms[w.rooms.length - 1]!.theme === 'bedroom' && w.rng() < 0.4;
  w.solids.push({ kind: 'blades', x: centre - 100, y, w: 200, h: 16, look: planes ? 1 : 0 });
  if (planes) w.gadgets.push(newGadget({ kind: 'paperplanes', x: centre, y: y + 8, size: 0, period: 3.4, phase: 0, look: 0 }));
  w.fans.push({ x: centre - 110, y: y + 16, w: 220, h: FLOOR - y - 40, up: -mix(200, 260, d), push: 0, period: 0 });
}

/** Solid down to the floor. Pale legs made a table look like a floating shelf. Look 1 wears a tablecloth. */
export function addTable(w: World, x: number, y: number, width: number, look = 0): void {
  w.solids.push({ kind: 'table', x, y, w: width, h: FLOOR - y, look });
}

export function addLamp(w: World, centre: number, bottom: number): void {
  const h = 62;
  w.solids.push({ kind: 'cord', x: centre - 3, y: CEILING, w: 6, h: bottom - h - CEILING });
  w.solids.push({ kind: 'lamp', x: centre - 55, y: bottom - h, w: 110, h });
}

/** What every obstacle is built with. */
type Kit = ReturnType<typeof kitFor>;

export interface Obstacle {
  /** Blocks the way over the top, so it can't be passed by staying high. */
  low?: boolean;
  /** Blocks the middle, where it's easiest to stay. */
  middle?: boolean;
  /** Nothing here moves by itself, or comes after you. */
  gentle?: boolean;
  /** Has no vent, so it can't come straight after a doorway or anything tiring, which leave planes low and slow. */
  ventless?: boolean;
  /** Takes more height than one vent gives, so it can't come first or after anything tiring either. */
  towering?: boolean;
  /** Ends a long way from its vent, with no way to climb since. */
  tiring?: boolean;
  /** Low, still furniture, with room to hang something over it. */
  pairs?: boolean;
  build: (kit: Kit) => void;
}

/** No vent's left out if the last one's further back than this. A bird after a long washing line once had no way past. */
const LONGEST_GLIDE = 850;

/** Nor if it's further back than this and they've just had to duck, for anything too tall to get over from there. */
const DUCKED_GLIDE = 680;

/** Once things get going, there's only this much of the usual room to recover between obstacles. */
const CLOSER = 0.3;

/** Tools for adding one obstacle, d being how hard things are by now. */
export function kitFor(w: World, pattern: string, isNew: boolean, d: number) {
  const { rng } = w;
  const range = (a: number, b: number) => mix(a, b, rng());
  /** Makes sure whatever hangs down to y reaches the middle, if the last thing left that open. */
  const lowEnough = (y: number) => (w.sinceMiddle > 0 ? Math.max(y, mix(345, 400, d)) : y);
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
  const vent = (room = mix(190, 130, d), optional = false, tall = false) => {
    // Vents get rarer, but never before something that needs height, or twice running.
    const since = w.cursor - (w.vents.at(-1)?.x ?? 0);
    const longest = tall && w.sinceLow === 0 ? DUCKED_GLIDE : LONGEST_GLIDE;
    if (optional && hadVent && since < longest && rng() < 0.25 + d * 0.75) {
      w.cursor += 40;
      return w.cursor;
    }
    const ventX = w.cursor;
    addVent(w, d);
    // A low lamp stops you riding a vent all the way up.
    if (d > 0.4 && rng() < 0.3 && w.lastHung !== 'lamp') addLamp(w, ventX + 70, range(246, 262));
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
    w.performers.push({ kind, x: cx, y, period, phase: rng(), look: Math.floor(rng() * LOOKS), startledAt: -9, ...varied(w, d) });
  const gadget = (kind: GadgetKind, gx: number, y: number, size: number, period = 1, look = Math.floor(rng() * LOOKS)) =>
    w.gadgets.push(newGadget({ kind, x: gx, y, size, period, phase: rng(), look, ...varied(w, d) }));
  /** Something that goes its own way, decided in advance. */
  const stray = (kind: GadgetKind, gx: number, period = 1) =>
    w.gadgets.push(newGadget({ kind, x: gx, y: FLOOR, size: 0, period, phase: rng(), look: Math.floor(rng() * LOOKS), ...varied(w, d) }));
  const finish = (end: number, usual = mix(330, 200, d)) => {
    const space = usual * mix(1, CLOSER, clamp01(d));
    // Often a plant or a mirror in the gap that follows.
    const { theme } = w.rooms[w.rooms.length - 1]!;
    if (MIRRORED.includes(theme) && rng() < 0.22) {
      w.mirrors.push({ x: end + Math.max(20, space * 0.45 - 65), y: 226, w: 130, h: 274 });
    } else if (rng() < (theme === 'garage' ? 1 : 0.6)) {
      const kinds: PlantKind[] = theme === 'garage' ? ['broom', 'tins', 'cones', 'can', 'scooter', 'skateboard'] : ['fern', 'snake', 'rubber', 'hanging'];
      let kind = kinds[Math.floor(rng() * kinds.length)]!;
      // There's something hanging there already.
      if (kind === 'hanging' && pattern === 'hanging') kind = 'fern';
      w.plants.push({ kind, x: end + Math.max(50, space * 0.45), size: range(0.85, 1.15) });
    }
    if (rng() < 0.08) {
      const at = end + space * 0.5 + 60;
      w.mice.push({ x: at, kind: Math.floor(at) % 2 ? 'nibbler' : 'dreamer', ranAt: -1 });
    }
    w.lastEnd = end;
    w.cursor = end + space;
  };
  return { w, d, rng, range, bug, bookcase, vent, maybeCat, counter, busy, gadget, stray, finish, isNew, lowEnough };
}
