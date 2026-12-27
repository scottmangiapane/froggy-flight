import { bouncePlane, createPlane, stepPlane, type Plane } from './plane.ts';
import { BED_KINDS, birdPose, CEILING, catPose, createWorld, difficulty, extendWorld } from './world.ts';
import { flameHeight, FLOOR, personPose, roomAt, toastPoses } from './world.ts';
import { stepWorld, SWING_RADIUS, swingPose, VACUUM_HEIGHT, VACUUM_WIDTH, vacuumX, windAt } from './world.ts';
import type { World } from './world.ts';

const HOOP_POINTS = 10;
/** Hoops in a row multiply their points, up to this. */
export const MAX_STREAK = 5;
/** Time itself speeds up by this much as difficulty approaches 1. */
const SPEED_UP = 0.35;
/** How far below a bed's top still counts as landing on it. */
const BED_DEPTH = 34;
const HOOP_BOOST = 70;
const UNITS_PER_POINT = 50;
const HIT_RADIUS = 6;
/** Points along the plane, from tail to nose, that can hit things. */
const HIT_POINTS = [-18, 2, 22];

/** One attempt, from launch to crash. */
export interface Run {
  plane: Plane;
  world: World;
  /** Points from hoops. */
  bonus: number;
  /** Hoops flown through since the last miss. */
  streak: number;
  lastHoop: { x: number; y: number; points: number } | null;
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
    lastHoop: null,
    bounces: 0,
    flips: 0,
    caught: false,
    crashed: false,
  };
  extendWorld(run.world, 3000);
  return run;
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

  if (plane.y < CEILING + 14) {
    plane.y = CEILING + 14;
    plane.angle = Math.min(plane.angle, 0);
    plane.spring = 0;
  }

  for (const h of world.hoops) {
    if (h.taken || lastX >= h.x || plane.x < h.x) continue;
    if (Math.abs(plane.y - h.y) < h.r) {
      h.taken = true;
      run.streak++;
      const lights = roomAt(world, h.x).dark ? 2 : 1;
      const points = HOOP_POINTS * Math.min(run.streak, MAX_STREAK) * lights;
      run.bonus += points;
      run.lastHoop = { x: h.x, y: h.y, points };
      plane.speed += HOOP_BOOST;
    } else {
      run.streak = 0;
    }
  }
  for (const c of world.cords) {
    const nose = plane.x + 22;
    if (lastX + 22 < c.x && nose >= c.x && plane.y > c.top - 8 && plane.y < c.bottom + 14) {
      const room = roomAt(world, c.x);
      room.dark = !room.dark;
      c.pulledAt = world.time;
      run.flips++;
    }
  }
  for (const b of world.beds) {
    const over = plane.x + 24 > b.x && plane.x - 16 < b.x + b.w;
    // The nose leads in a dive, so measure from the lowest end.
    const lowest = plane.y + Math.abs(Math.sin(plane.angle)) * 22 + HIT_RADIUS;
    if (over && lowest > b.y && lowest < b.y + BED_DEPTH && plane.angle < 0.45) {
      bouncePlane(plane, BED_KINDS[b.kind].power);
      plane.y = Math.min(plane.y, b.y - 24);
      b.hitAt = world.time;
      run.bounces++;
    }
  }
  run.crashed = hits(run, HIT_RADIUS + padding);
}

function hits(run: Run, radius: number): boolean {
  const { plane, world } = run;
  const cos = Math.cos(plane.angle);
  const sin = Math.sin(plane.angle);
  for (const offset of HIT_POINTS) {
    const x = plane.x + cos * offset;
    const y = plane.y - sin * offset;
    if (y + radius > FLOOR) return true;
    for (const s of world.solids) {
      const dx = x - Math.max(s.x, Math.min(x, s.x + s.w));
      const dy = y - Math.max(s.y, Math.min(y, s.y + s.h));
      if (dx * dx + dy * dy < radius * radius) return true;
    }
    for (const b of world.beds) {
      // Flying into the side is still a crash.
      if (x + radius > b.x && x < b.x + b.w && y > b.y + BED_DEPTH) return true;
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
      const inLap = Math.abs(x - p.x) < 34 + radius && y > p.y - 62 && y < p.y;
      if (inHand || inFace || inLap) {
        run.caught = true;
        return true;
      }
    }
    for (const b of world.birds) {
      const pose = birdPose(b);
      if (Math.hypot(x - pose.x, y - pose.y) < 17 + radius) return true;
    }
    for (const s of world.swings) {
      if (Math.abs(s.x - x) > 330) continue;
      const lamp = swingPose(s, world.time);
      if (Math.hypot(x - lamp.x, y - lamp.y) < SWING_RADIUS + radius) return true;
      // The cord: distance to the nearest point along it.
      const along = Math.min(s.length, Math.max(0, (x - s.x) * Math.sin(lamp.angle) + (y - CEILING) * Math.cos(lamp.angle)));
      const cordX = s.x + Math.sin(lamp.angle) * along;
      const cordY = CEILING + Math.cos(lamp.angle) * along;
      if (Math.hypot(x - cordX, y - cordY) < 3 + radius) return true;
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
