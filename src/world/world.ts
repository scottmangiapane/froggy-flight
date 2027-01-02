import type { Past } from '../level/past.ts';
import type { Plane } from '../flight/plane.ts';
import type { Treat } from '../level/garden.ts';
import { clamp, clamp01 } from '../maths.ts';
import { type Bird, BIRD_NOTICE, BIRD_WINDUP, type Bug, type Cat, CAT_NOTICE, type Mouse } from './animals.ts';
import { type Domino, DOMINO_NOTICE, DOMINO_WOBBLE, dominoEnd } from './dominoes.ts';
import { type Bed, type Door, type Mirror, type Plant, type PullCord, type Shower, SHOWER_HEAD, type Solid } from './furniture.ts';
import type { Gadget, GadgetKind } from './gadgets/gadget.ts';
import { gadgetWind, stepGadget } from './gadgets/index.ts';
import {
  type Fan, fanPower, type Stove, STOVE_DRAFT, stoveHeat, type Swing, type Toaster, type Vacuum, VACUUM_DRAFT, VACUUM_HEIGHT, vacuumX,
  type Vent,
} from './machines.ts';
import { aim, DISH_NOTICE, type Dishwasher, lostPhone, type Person, PERSON_NOTICE, PERSON_WINDUP, startle, WALK_RATE } from './people.ts';
import { DRYER_REACH, dryerPose, type Performer } from './performers.ts';
import { CEILING, FLOOR, jet, rush, type Theme, type Wind } from './space.ts';
import { DRIZZLE, gustPower, SHELTER, type Storm, updraft, UPDRAFT_LIFT, WINDOW_INSET } from './weather.ts';

/** Everything in the houses, and how it all moves on from one moment to the next. No drawing here. level/ builds it. */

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
  seen: Map<string, number>;
  /** Where each pattern first came up, to remember for the next flight. */
  met: Map<string, number>;
  /** What earlier flights met. */
  past: Past;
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
  /** As hard as it gets from the start, which is what Unfrogiving means. */
  flatOut: boolean;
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

/** Whatever the world has lists of, by where each is. */
type Lists = { [K in keyof World as World[K] extends readonly { x: number }[] ? K : never]: World[K] };
export type ListName = keyof Lists;

const wide = (o: { x: number; w: number }) => o.x + o.w;
const reaching = (reach: number) => (o: { x: number }) => o.x + reach;
/** How far along each thing is still worth keeping. */
const ENDS: { [K in ListName]: (o: World[K][number]) => number } = {
  solids: wide, vents: wide, fans: wide, beds: wide, vacuums: wide, showers: wide, mirrors: wide, storms: wide,
  bugs: reaching(0), cats: reaching(0), birds: reaching(0), cords: reaching(0), plants: reaching(0),
  swings: reaching(250), toasters: reaching(60), stoves: reaching(100), mice: reaching(300), doors: reaching(250),
  people: reaching(300), dishwashers: reaching(300), performers: reaching(400), gadgets: reaching(450),
  dominoes: dominoEnd,
};
const LISTS = Object.keys(ENDS) as ListName[];

/** Forgets whatever ends before x. */
export function trimWorld(w: World, x: number): void {
  const trim = <K extends ListName>(name: K) => {
    const end = ENDS[name] as (o: World[K][number]) => number;
    (w[name] as World[K][number][]) = (w[name] as World[K][number][]).filter((o) => end(o) > x);
  };
  LISTS.forEach(trim);
  w.rooms = w.rooms.filter((r) => r.x1 > x);
}

export function windAt(w: World, x: number, y: number): Wind {
  const wind = { up: 0, push: 0, rain: 0 };
  const garden = roomAt(w, x);
  if (garden.theme === 'outside') {
    // The next house shelters its door, so nobody's thrown at the wall above it.
    const rising = updraft(w.time) * clamp01((garden.x1 - SHELTER - x) / 300);
    // A steady tailwind, easing off while it blows upwards instead.
    wind.push += (90 + 25 * Math.sin(w.time * 0.9)) * (1 - 0.6 * rising);
    wind.up += UPDRAFT_LIFT * rising * rush(FLOOR, y) * clamp01((y - CEILING) / 160);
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

export const roomAt = (w: World, x: number): Room => w.rooms.find((r) => x < r.x1) ?? w.rooms[0]!;

/** Moves everything that acts by itself. */
export function stepWorld(w: World, plane: Plane, dt: number): void {
  const { x: planeX, y: planeY } = plane;
  w.time += dt;
  for (const p of w.people) {
    if (p.t < 0 && !lostPhone(p)) p.x = p.home + Math.sin(w.time * WALK_RATE + p.phase) * p.walk;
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
      b.targetY = clamp(planeY + b.offset, CEILING + 40, FLOOR - 40);
    }
    b.t += dt;
  }
  for (const c of w.cats) {
    if (c.t >= 0) c.t += dt;
    else if (c.x - planeX < CAT_NOTICE && c.x > planeX) c.t = 0;
  }
}
