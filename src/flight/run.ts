import { createWorld, extendWorld } from '../level/level.ts';
import type { Past } from '../level/past.ts';
import { type BugKind, bugPose } from '../world/animals.ts';
import { type Bed, BED_KINDS, bedTop, type PullCord } from '../world/furniture.ts';
import { SPIDER_RADIUS, spiderY } from '../world/gadgets/attic.ts';
import { distanceTo, isScary, middleOf, POP_LIFT, POP_POINTS, pops, travels } from '../world/gadgets/index.ts';
import { startle } from '../world/people.ts';
import { cuckooPose, type Performer, performerPose, pillowPose, PLATE_RADIUS, TUCKED } from '../world/performers.ts';
import { CEILING, CHILD, difficulty } from '../world/space.ts';
import { flipLights, roomAt, stepWorld, windAt, type World } from '../world/world.ts';
import { HIT_RADIUS, touched } from './hits.ts';
import { bouncePlane, createPlane, isGentle, landPlane, type Plane, restPlane, stepPlane } from './plane.ts';

/** One flight: what happens each moment, and what it scores. */

/** Height each flight starts from. */
export const FLIGHT_Y = 345;

const BUG_POINTS = 10;

/** How many times more some are worth. */
const RARITY: Record<BugKind, number> = { fly: 1, moth: 1, butterfly: 2, dragonfly: 3 };

/** Bugs in a row multiply their points, up to this. */
export const MAX_STREAK = 5;

/** Time itself speeds up by this much as difficulty approaches 1. */
const SPEED_UP = 0.6;

const BUG_BOOST = 70;
const UNITS_PER_POINT = 50;

/** Room for the frog's head. */
const CEILING_GAP = 34;

export interface Catch {
  x: number;
  y: number;
  points: number;
  /** The bug eaten, or null for a near miss. */
  kind: BugKind | null;
}

/** Passing this close to someone's head makes them gasp. */
const NEAR_MISS = 160;

const NEAR_MISS_POINTS = 15;
const BOUNCE_POINTS = 5;

/** For setting down softly among friends. */
const LANDING_POINTS = 25;

/** Further for anyone who just tried to grab the plane, as dodging takes it high. */
const DODGED = 245;

/** One attempt, from launch to crash. */
export interface Run {
  /** What its level was made from. */
  seed: number;
  plane: Plane;
  world: World;
  /** Points from bugs and near misses. */
  bonus: number;
  /** Bugs eaten since the last miss. */
  streak: number;
  lastCatch: Catch | null;
  lastScare: Catch | null;
  bounces: number;
  /** Gentle landings on a lily pad. */
  landings: number;
  /** Times the lights were flipped. */
  flips: number;
  /** Balloons and bubbles burst. */
  pops: number;
  /** Crashed by being grabbed. */
  caught: boolean;
  crashed: boolean;
}

export function createRun(seed: number, gentle = false, flatOut = false, past?: Past): Run {
  const run: Run = {
    seed,
    plane: createPlane(0, FLIGHT_Y),
    world: createWorld(seed, gentle, flatOut, past),
    bonus: 0,
    streak: 0,
    lastCatch: null,
    lastScare: null,
    bounces: 0,
    landings: 0,
    flips: 0,
    pops: 0,
    caught: false,
    crashed: false,
  };
  extendWorld(run.world, 3000);
  return run;
}

/** Where the tongue comes from. */
export function mouthOf(p: Plane): { x: number; y: number } {
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  return { x: p.x + cos * 15 - sin * 23, y: p.y - sin * 15 - cos * 23 };
}

export const score = (run: Run) =>
  Math.floor(Math.max(0, run.plane.x) / UNITS_PER_POINT) + run.bonus;

/** Advances the run. `padding` makes the plane bigger; the level checker uses it. */
export function stepRun(run: Run, hold: boolean, dt: number, padding = 0): void {
  const { plane, world } = run;
  dt *= 1 + SPEED_UP * difficulty(plane.x, world.flatOut);
  const lastX = plane.x;
  if (plane.resting >= 0) rest(run, hold, dt);
  else stepPlane(plane, hold, windAt(world, plane.x, plane.y), dt);
  stepWorld(world, plane, dt);

  if (plane.y < CEILING + CEILING_GAP) {
    plane.y = CEILING + CEILING_GAP;
    plane.angle = Math.min(plane.angle, 0);
    plane.spring = 0;
  }
  eatBugs(run);
  pullCords(run);
  scarePeople(run, lastX);
  meetGadgets(run, lastX);
  bounce(run);
  const what = touched(plane, world, HIT_RADIUS + padding);
  run.crashed = what !== 'nothing';
  run.caught = typeof what === 'object' && what.grabs;
}

/** Points for something other than a bug, which pop up where it happened. */
function award(run: Run, points: number, x: number, y: number): void {
  run.bonus += points;
  run.lastScare = { x, y, points, kind: null };
}

function eatBugs(run: Run): void {
  const { plane, world } = run;
  const mouth = mouthOf(plane);
  for (const b of world.bugs) {
    if (b.state !== 'free' || b.x - plane.x > 400) continue;
    const bug = bugPose(b, world.time);
    if (Math.hypot(bug.x - mouth.x, bug.y - mouth.y) < b.reach) {
      b.state = 'caught';
      run.streak++;
      const lights = roomAt(world, b.x).dark ? 2 : 1;
      const points = BUG_POINTS * Math.min(run.streak, MAX_STREAK) * lights * RARITY[b.kind];
      run.bonus += points;
      run.lastCatch = { ...bug, points, kind: b.kind };
      plane.speed += BUG_BOOST;
    } else if (plane.x > bug.x + b.reach) {
      b.state = 'missed';
      run.streak = 0;
    }
  }
}

function pullCords(run: Run): void {
  const { plane, world } = run;
  for (const c of world.cords) {
    // Once per pass, however long it takes to brush by.
    if (Math.abs(c.x - plane.x) > 80 || world.time - c.pulledAt < 1.5) continue;
    if (touchesCord(plane, c)) {
      flipLights(world, roomAt(world, c.x));
      c.pulledAt = world.time;
      run.flips++;
    }
  }
}

/** Close shaves, just as the plane passes someone. LastX is where it was a moment ago. */
function scarePeople(run: Run, lastX: number): void {
  const { plane, world } = run;
  const passing = (x: number) => lastX < x && plane.x >= x;
  for (const p of world.people) {
    const head = p.y - 95;
    if (passing(p.x) && Math.abs(plane.y - head) < (p.grabs ? DODGED : NEAR_MISS)) {
      startle(p, world.time);
      award(run, NEAR_MISS_POINTS, p.x, head);
    }
  }
  for (const o of world.dominoes) {
    const head = o.y - 95;
    if (passing(o.x) && Math.abs(plane.y - head) < NEAR_MISS) {
      o.startledAt = world.time;
      award(run, NEAR_MISS_POINTS, o.x, head);
    }
  }
  for (const a of world.performers) {
    if (passing(a.x) && skims(a, world.time, plane.y)) {
      a.startledAt = world.time;
      award(run, NEAR_MISS_POINTS, a.x, plane.y + 20);
    }
  }
}

/** Pops what pops, cuts spiders' threads, and scores for passing close to anything scary. */
function meetGadgets(run: Run, lastX: number): void {
  const { plane, world } = run;
  const now = world.time;
  for (const g of world.gadgets) {
    const middle = middleOf(g, now);
    if (Math.abs(middle - plane.x) > 300) continue;
    if (pops(g)) {
      // The frog's head counts too.
      const near = Math.min(distanceTo(g, now, plane.x + 8, plane.y), distanceTo(g, now, plane.x + 6, plane.y - 24));
      if (near > 16) continue;
      g.poppedAt = now;
      plane.spring = Math.max(plane.spring, 0) + POP_LIFT;
      run.pops++;
      award(run, POP_POINTS, g.x, g.y + 40);
      continue;
    }
    if (g.kind === 'spider') {
      if (g.poppedAt >= 0) continue;
      if (touchesCord(plane, { x: g.x, top: CEILING, bottom: spiderY(g, now) - SPIDER_RADIUS - 14 })) {
        // Cuts the strand, and down it goes.
        g.poppedAt = g.startledAt = now;
        award(run, NEAR_MISS_POINTS, g.x, plane.y + 20);
        continue;
      }
    }
    // Things that travel only count once, even if they come back past.
    const passing = travels(g)
      ? g.startledAt < 0 && plane.x >= middle && plane.x - middle < 20
      : lastX < g.x && plane.x >= g.x;
    if (isScary(g) && passing && distanceTo(g, now, plane.x, plane.y - 10) < 78) {
      g.startledAt = now;
      award(run, NEAR_MISS_POINTS, middle, plane.y + 20);
    }
  }
}

/** Bounces off anything soft, or lands on a lily pad. */
function bounce(run: Run): void {
  const { plane, world } = run;
  for (const b of world.beds) {
    if (plane.resting >= 0 || plane.x + 30 < b.x || plane.x - 30 > b.x + b.w || sunk(plane, b) <= 0) continue;
    // Already climbing means it's on its way off, so it just slides clear.
    if (plane.angle < 0.45) {
      if (b.kind === 'lilypad' && isGentle(plane)) {
        landPlane(plane);
        run.landings++;
        award(run, LANDING_POINTS, plane.x, plane.y + 20);
      } else {
        // Only the first time, or it'd pay to stay and bounce.
        if (b.hitAt < 0) award(run, BOUNCE_POINTS, plane.x, plane.y + 20);
        bouncePlane(plane, BED_KINDS[b.kind].power);
        run.bounces++;
        // Which sets off the alarm.
        if (b.kind === 'mattress') {
          for (const g of world.gadgets) if (g.kind === 'car' && Math.abs(g.x - plane.x) < 400) g.startledAt = world.time;
        }
      }
      b.hitAt = world.time;
      b.hitX = plane.x;
    }
    plane.y -= sunk(plane, b);
  }
}

/** Sits on a lily pad until it's time to go, and is sprung off it. */
function rest(run: Run, hold: boolean, dt: number): void {
  const { plane, world } = run;
  const pad = world.beds.find((b) => b.kind === 'lilypad' && plane.x > b.x - 30 && plane.x < b.x + b.w + 30);
  // Stops short of the flower.
  if (!pad || !restPlane(plane, hold, dt, pad.y - HIT_RADIUS - 6, pad.x + pad.w - 75)) return;
  pad.hitAt = world.time;
  pad.hitX = plane.x;
  run.bounces++;
}

/** Whether any part of the plane or the frog brushes a pull cord, or anything else that hangs. */
function touchesCord(plane: Plane, c: Pick<PullCord, 'x' | 'top' | 'bottom'>): boolean {
  const cos = Math.cos(plane.angle);
  const sin = Math.sin(plane.angle);
  // Tail, middle, nose, then the frog up to its eyes.
  for (const [along, above] of [[-20, 4], [5, 0], [28, 0], [4, 14], [9, 26], [9, 36]] as const) {
    const x = plane.x + cos * along - sin * above;
    const y = plane.y - sin * along - cos * above;
    if (Math.abs(x - c.x) < 14 && y > c.top - 8 && y < c.bottom + 14) return true;
  }
  return false;
}

/** Whether passing a performer at this height is close enough to alarm them. */
function skims(a: Performer, time: number, y: number): boolean {
  const pose = performerPose(a, time);
  if (a.kind === 'bench') return pose.y - PLATE_RADIUS - y < 75;
  if (a.kind === 'chinups') return y - (pose.y + TUCKED) < 85;
  if (a.kind === 'jumper') return y > pose.y ? y - pose.y < 90 : pose.y - 288 * CHILD - y < 75;
  if (a.kind === 'pillows') return Math.abs(y - pillowPose(a).y) < 130;
  if (a.kind === 'painter') return Math.abs(y - pose.y) < 90 || a.y - 128 - y < 75;
  if (a.kind === 'bookcat') return y - a.y < 90;
  if (a.kind === 'cuckoo') return a.y - y < 110 || cuckooPose(a, time).y - y < 75;
  return Math.abs(y - (pose.y - 95)) < NEAR_MISS;
}

/** How far the plane has sunk into a soft surface. Anything lower down is a crash instead. */
function sunk(plane: Plane, b: Bed): number {
  const limit = b.y + BED_KINDS[b.kind].depth;
  let deepest = 0;
  for (const along of [-18, 2, 22]) {
    const y = plane.y - Math.sin(plane.angle) * along;
    if (y > limit) continue;
    deepest = Math.max(deepest, y + HIT_RADIUS - bedTop(b, plane.x + Math.cos(plane.angle) * along));
  }
  return deepest;
}
