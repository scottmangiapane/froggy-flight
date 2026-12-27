import { bouncePlane, createPlane, stepPlane, type Plane } from './plane.ts';
import { BALL_RADIUS, ballPose, CHILD, PILLOW_RADIUS, PILLOW_SPAN, pillowPose } from './world.ts';
import { performerPose, BAG, BED_KINDS, bedTop, birdPose, DISH_RADIUS, dishPose, bugPose, type BugKind, CEILING, catPose, createWorld, difficulty, extendWorld } from './world.ts';
import { flameHeight, flipLights, FLOOR, personPose, PLATE_RADIUS, roomAt, TUCKED, toastPoses } from './world.ts';
import { startle, stepWorld, SWING_RADIUS, swingPose, VACUUM_HEIGHT, VACUUM_WIDTH, vacuumX, windAt } from './world.ts';
import type { Performer, Bed, World } from './world.ts';

const BUG_POINTS = 10;
/** Bugs in a row multiply their points, up to this. */
export const MAX_STREAK = 5;
/** Time itself speeds up by this much as difficulty approaches 1. */
const SPEED_UP = 0.35;
const BUG_BOOST = 70;
const UNITS_PER_POINT = 50;
const HIT_RADIUS = 6;
/** Points that can hit things, as [along, above] the plane: tail, middle, nose and frog. */
const HIT_POINTS = [[-18, 0], [2, 0], [22, 0], [0, 18]] as const;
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
const NEAR_MISS = 190;
const NEAR_MISS_POINTS = 15;
/** Further for anyone who just tried to grab the plane, as dodging takes it high. */
const DODGED = 300;

/** One attempt, from launch to crash. */
export interface Run {
  plane: Plane;
  world: World;
  /** Points from bugs and near misses. */
  bonus: number;
  /** Bugs eaten since the last miss. */
  streak: number;
  lastCatch: Catch | null;
  lastScare: Catch | null;
  bounces: number;
  /** Times the lights were flipped. */
  flips: number;
  /** Crashed by being grabbed. */
  caught: boolean;
  crashed: boolean;
}

export function createRun(seed: number): Run {
  const run: Run = {
    plane: createPlane(0, 300),
    world: createWorld(seed),
    bonus: 0,
    streak: 0,
    lastCatch: null,
    lastScare: null,
    bounces: 0,
    flips: 0,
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
  dt *= 1 + SPEED_UP * difficulty(plane.x);
  const lastX = plane.x;
  stepPlane(plane, hold, windAt(world, plane.x, plane.y), dt);
  stepWorld(world, plane, dt);

  if (plane.y < CEILING + CEILING_GAP) {
    plane.y = CEILING + CEILING_GAP;
    plane.angle = Math.min(plane.angle, 0);
    plane.spring = 0;
  }

  const mouth = mouthOf(plane);
  for (const b of world.bugs) {
    if (b.state !== 'free' || b.x - plane.x > 400) continue;
    const bug = bugPose(b, world.time);
    if (Math.hypot(bug.x - mouth.x, bug.y - mouth.y) < b.reach) {
      b.state = 'caught';
      run.streak++;
      const lights = roomAt(world, b.x).dark ? 2 : 1;
      const rarity = b.kind === 'dragonfly' ? 3 : 1;
      const points = BUG_POINTS * Math.min(run.streak, MAX_STREAK) * lights * rarity;
      run.bonus += points;
      run.lastCatch = { ...bug, points, kind: b.kind };
      plane.speed += BUG_BOOST;
    } else if (plane.x > bug.x + b.reach) {
      b.state = 'missed';
      run.streak = 0;
    }
  }
  for (const c of world.cords) {
    const nose = plane.x + 22;
    if (lastX + 22 < c.x && nose >= c.x && plane.y > c.top - 8 && plane.y < c.bottom + 14) {
      const room = roomAt(world, c.x);
      flipLights(world, room);
      c.pulledAt = world.time;
      run.flips++;
    }
  }
  for (const p of world.people) {
    // A close shave: just as it passes overhead.
    const head = p.y - 95;
    if (lastX < p.x && plane.x >= p.x && Math.abs(plane.y - head) < (p.grabs ? DODGED : NEAR_MISS)) {
      startle(p, world.time);
      run.bonus += NEAR_MISS_POINTS;
      run.lastScare = { x: p.x, y: head, points: NEAR_MISS_POINTS, kind: null };
    }
  }
  for (const a of world.performers) {
    if (lastX < a.x && plane.x >= a.x && skims(a, world.time, plane.y)) {
      a.startledAt = world.time;
      run.bonus += NEAR_MISS_POINTS;
      run.lastScare = { x: a.x, y: plane.y + 20, points: NEAR_MISS_POINTS, kind: null };
    }
  }
  for (const b of world.beds) {
    if (plane.x + 30 < b.x || plane.x - 30 > b.x + b.w || sunk(plane, b) <= 0) continue;
    // Already climbing means it's on its way off, so it just slides clear.
    if (plane.angle < 0.45) {
      bouncePlane(plane, BED_KINDS[b.kind].power);
      b.hitAt = world.time;
      b.hitX = plane.x;
      run.bounces++;
    }
    plane.y -= sunk(plane, b);
  }
  run.crashed = hits(run, HIT_RADIUS + padding);
}

/** Whether passing a performer at this height is close enough to alarm them. */
function skims(a: Performer, time: number, y: number): boolean {
  const pose = performerPose(a, time);
  if (a.kind === 'bench') return pose.y - PLATE_RADIUS - y < 75;
  if (a.kind === 'chinups') return y - (pose.y + TUCKED) < 85;
  if (a.kind === 'jumper') return y > pose.y ? y - pose.y < 90 : pose.y - 288 * CHILD - y < 75;
  if (a.kind === 'pillows') return Math.abs(y - pillowPose(a, time).y) < 130;
  if (a.kind === 'painter') return Math.abs(y - pose.y) < 90 || a.y - 128 - y < 75;
  return Math.abs(y - (pose.y - 95)) < NEAR_MISS;
}

/** A standing child, from their feet up. */
function hitsChild(dx: number, y: number, feet: number, radius: number): boolean {
  const head = feet - 262 * CHILD;
  if (Math.hypot(dx, y - head) < 32 * CHILD + radius) return true;
  return Math.abs(dx) < 34 * CHILD + radius && y > head && y < feet + radius;
}

/** Someone at full height, standing or sitting. y is their chest. */
function hitsGrownUp(dx: number, y: number, chest: number, radius: number): boolean {
  return Math.hypot(dx, y - (chest - 95)) < 31 + radius || (Math.abs(dx) < 34 + radius && y > chest - 62);
}

function hitsPerformer(a: Performer, time: number, x: number, y: number, radius: number): boolean {
  const pose = performerPose(a, time);
  const across = x - a.x;
  const side = Math.abs(across);
  switch (a.kind) {
    case 'bench':
      return (
        Math.hypot(across, y - pose.y) < PLATE_RADIUS + radius ||
        (side < 10 + radius && y > pose.y) ||
        (across > -140 - radius && across < 100 + radius && y + radius > a.y - 40)
      );
    case 'chinups':
      return (side < 66 + radius && y - radius < a.y + 6) || (side < 31 + radius && y - radius < pose.y + TUCKED);
    case 'jumper':
      return hitsChild(across, y, pose.y, radius);
    case 'pillows': {
      const pillow = pillowPose(a, time);
      return (
        Math.hypot(x - pillow.x, y - pillow.y) < PILLOW_RADIUS + radius ||
        hitsChild(side - PILLOW_SPAN, y, a.y, radius)
      );
    }
    case 'painter':
      // The pole is pale: only the roller and the painter are solid.
      return hitsGrownUp(across, y, a.y, radius) || (side < 52 + radius && Math.abs(y - pose.y) < 14 + radius);
    case 'dryer':
      return hitsGrownUp(across, y, a.y, radius);
    case 'tosser': {
      const ball = ballPose(a, time);
      return hitsGrownUp(across, y, a.y, radius) || (ball.f < 1 && Math.hypot(x - ball.x, y - ball.y) < BALL_RADIUS + radius);
    }
    case 'runner':
      return (
        hitsGrownUp(across, y, pose.y, radius) ||
        (across > 72 - radius && across < 112 + radius && y + radius > FLOOR - 168) ||
        (side < 118 + radius && y + radius > FLOOR - 30)
      );
  }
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

function hits(run: Run, radius: number): boolean {
  const { plane, world } = run;
  const cos = Math.cos(plane.angle);
  const sin = Math.sin(plane.angle);
  for (const [along, above] of HIT_POINTS) {
    const x = plane.x + cos * along - sin * above;
    const y = plane.y - sin * along - cos * above;
    if (y + radius > FLOOR) return true;
    for (const s of world.solids) {
      if (s.kind === 'pan' || s.kind === 'fan') {
        if (Math.hypot(x - s.x - s.w / 2, y - s.y - s.h / 2) < s.w / 2 + radius) return true;
        continue;
      }
      const dx = x - Math.max(s.x, Math.min(x, s.x + s.w));
      const dy = y - Math.max(s.y, Math.min(y, s.y + s.h));
      if (dx * dx + dy * dy < radius * radius) return true;
    }
    for (const b of world.beds) {
      // Flying into the side is still a crash.
      if (x + radius < b.x || x - radius > b.x + b.w || y < b.y + BED_KINDS[b.kind].depth) continue;
      if (b.kind === 'ball') {
        if (Math.hypot(x - b.x - b.w / 2, y - b.y - b.w / 2) < b.w / 2 + radius) return true;
      } else if (y > Math.min(bedTop(b, x - radius), bedTop(b, x), bedTop(b, x + radius))) return true;
    }
    for (const t of world.toasters) {
      if (Math.abs(t.x - x) > 100) continue;
      for (const toast of toastPoses(t, world.time)) {
        if (Math.hypot(x - toast.x, y - toast.y) < 17 + radius) return true;
      }
    }
    for (const s of world.stoves) {
      const top = s.y - flameHeight(s, world.time);
      if (Math.abs(x - s.x) < 30 + radius && y + radius > top) return true;
    }
    for (const p of world.people) {
      if (Math.abs(p.x - x) > 320) continue;
      const pose = personPose(p);
      const inHand = pose.phase === 'grab' && Math.hypot(x - pose.handX, y - pose.handY) < 20 + radius;
      const inFace = Math.hypot(x - p.x, y - (p.y - 95)) < 31 + radius;
      const inLap = Math.abs(x - p.x) < 34 + radius && y > p.y - 62;
      if (inHand || inFace || inLap) {
        run.caught = p.grabs;
        return true;
      }
    }
    for (const b of world.birds) {
      if (b.fledAt >= 0) continue;
      const pose = birdPose(b, world.time);
      if (Math.hypot(x - pose.x, y - pose.y) < 17 + radius) return true;
    }
    for (const p of world.dishwashers) {
      if (Math.abs(p.x - x) > 300) continue;
      if (Math.hypot(x - p.x, y - (p.y - 95)) < 31 + radius) return true;
      if (Math.abs(x - p.x) < 34 + radius && y > p.y - 62) return true;
      const dish = dishPose(p);
      if (dish.phase === 'air' && Math.hypot(x - dish.x, y - dish.y) < DISH_RADIUS + radius) return true;
    }
    for (const a of world.performers) {
      if (Math.abs(a.x - x) < 370 && hitsPerformer(a, world.time, x, y, radius)) return true;
    }
    for (const s of world.swings) {
      if (Math.abs(s.x - x) > 330) continue;
      const lamp = swingPose(s, world.time);
      if (s.kind === 'lamp' && Math.hypot(x - lamp.x, y - lamp.y) < SWING_RADIUS + radius) return true;
      // The cord: distance to the nearest point along it.
      const end = s.kind === 'bag' ? s.length + BAG.half - BAG.radius : s.length;
      const along = Math.min(end, Math.max(0, (x - s.x) * Math.sin(lamp.angle) + (y - CEILING) * Math.cos(lamp.angle)));
      const cordX = s.x + Math.sin(lamp.angle) * along;
      const cordY = CEILING + Math.cos(lamp.angle) * along;
      const thickness = s.kind === 'bag' && along > s.length - BAG.half + BAG.radius ? BAG.radius : 3;
      if (Math.hypot(x - cordX, y - cordY) < thickness + radius) return true;
    }
    for (const v of world.vacuums) {
      const dx = Math.abs(x - vacuumX(v, world.time));
      if (dx < VACUUM_WIDTH / 2 + radius && y + radius > FLOOR - VACUUM_HEIGHT) return true;
    }
    for (const c of world.cats) {
      if (Math.abs(c.x - x) > 300) continue;
      const pose = catPose(c, world.time);
      const reach = 24 + radius;
      const bodyY = pose.y - 24;
      const headY = pose.y - (pose.phase === 'sit' ? 58 : 36);
      const headX = pose.x - (pose.phase === 'sit' ? 4 : 28);
      if (Math.hypot(x - pose.x, y - bodyY) < reach) return true;
      if (Math.hypot(x - headX, y - headY) < reach - 6) return true;
    }
  }
  return false;
}
