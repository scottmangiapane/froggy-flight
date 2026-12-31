import { PALETTE_COUNT } from '../draw/palettes.ts';
import { mix, shuffle } from '../maths.ts';
import { newGadget } from '../world/gadgets/gadget.ts';
import { shapesOf } from '../world/gadgets/index.ts';
import { CEILING, difficulty, FLOOR, WALL_WIDTH } from '../world/space.ts';
import type { World } from '../world/world.ts';
import { addOutside } from './garden.ts';
import { addHanging, addVent, kitFor, TONGUE } from './obstacles/kit.ts';
import { type ObstacleName, OBSTACLES, type Pattern, PATTERNS } from './patterns.ts';
import { addRoom, THEMES } from './rooms.ts';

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
    w.gadgets.push(newGadget({ kind: 'catflap', x: x + WALL_WIDTH / 2, y: top, size: gap, period: 1, phase: 0, look: 0 }));
  }
  w.sinceLow = 0;
  // Coming through low down, there's always an updraft to climb out on.
  w.hadVent = false;

  const room = w.rooms[w.rooms.length - 1]!;
  room.x1 = x + WALL_WIDTH / 2;
  addRoom(w, x + WALL_WIDTH, room);
}
