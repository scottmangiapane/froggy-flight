import { distanceTo, isScary, middleOf, POP_LIFT, POP_POINTS, pops, type Shape, SPIDER_RADIUS, spiderY, toShape } from './gadgets.ts';
import { createWorld, extendWorld } from './level.ts';
import { bouncePlane, createPlane, isGentle, landPlane, type Plane, restPlane, stepPlane } from './plane.ts';
import {
  BAG, BALL_RADIUS, ballPose, type Bed, BED_KINDS, bedTop, birdPose, BOOK_RADIUS, type BugKind, bugPose, CASE_WIDTH, catBookPose, catPose,
  CEILING, CHILD, CUCKOO_RADIUS, cuckooPose, difficulty, DISH_RADIUS, dishPose, type Domino, dominoPoses, dominoSway, dryerPose,
  flameHeight, flipLights, FLOOR, flungBooks, type Performer, performerPose, personPose, PILLOW_RADIUS, pillowChild, pillowPose,
  PLATE_RADIUS, type PullCord, pupY, roomAt, sockPup, startle, stepWorld, swingPose, toastPoses, TUCKED, VACUUM_HEIGHT, VACUUM_WIDTH,
  vacuumX, windAt, type World,
} from './world.ts';

/** Height each flight starts from. */
export const FLIGHT_Y = 345;

const BUG_POINTS = 10;
/** Bugs in a row multiply their points, up to this. */
export const MAX_STREAK = 5;
/** Time itself speeds up by this much as difficulty approaches 1. */
const SPEED_UP = 0.6;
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
const NEAR_MISS = 160;
const NEAR_MISS_POINTS = 15;
const BOUNCE_POINTS = 5;
/** For setting down softly among friends. */
const LANDING_POINTS = 25;
/** Further for anyone who just tried to grab the plane, as dodging takes it high. */
const DODGED = 245;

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

export function createRun(seed: number, gentle = false): Run {
  const run: Run = {
    plane: createPlane(0, FLIGHT_Y),
    world: createWorld(seed, gentle),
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
  dt *= 1 + SPEED_UP * difficulty(plane.x);
  const lastX = plane.x;
  if (plane.resting >= 0) rest(run, hold, dt);
  else stepPlane(plane, hold, windAt(world, plane.x, plane.y), dt);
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
      const rarity = b.kind === 'dragonfly' ? 3 : b.kind === 'butterfly' ? 2 : 1;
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
    // Once per pass, however long it takes to brush by.
    if (Math.abs(c.x - plane.x) > 80 || world.time - c.pulledAt < 1.5) continue;
    if (touchesCord(plane, c)) {
      flipLights(world, roomAt(world, c.x));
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
  for (const g of world.gadgets) {
    const middle = middleOf(g, world.time);
    if (Math.abs(middle - plane.x) > 300) continue;
    // Things that travel only count once, even if they come back past.
    const passing = g.kind === 'mower' || g.kind === 'bin' || g.kind === 'parrot'
      ? g.startledAt < 0 && plane.x >= middle && plane.x - middle < 20
      : lastX < g.x && plane.x >= g.x;
    if (pops(g)) {
      // The frog's head counts too.
      const near = Math.min(distanceTo(g, world.time, plane.x + 8, plane.y), distanceTo(g, world.time, plane.x + 6, plane.y - 24));
      if (near > 16) continue;
      g.poppedAt = world.time;
      plane.spring = Math.max(plane.spring, 0) + POP_LIFT;
      run.bonus += POP_POINTS;
      run.pops++;
      run.lastScare = { x: g.x, y: g.y + 40, points: POP_POINTS, kind: null };
    } else if (g.kind === 'spider' && g.poppedAt >= 0) {
      continue;
    } else if (g.kind === 'spider' && touchesCord(plane, { x: g.x, top: CEILING, bottom: spiderY(g, world.time) - SPIDER_RADIUS - 14 })) {
      // Cuts the strand, and down it goes.
      g.poppedAt = world.time;
      g.startledAt = world.time;
      run.bonus += NEAR_MISS_POINTS;
      run.lastScare = { x: g.x, y: plane.y + 20, points: NEAR_MISS_POINTS, kind: null };
    } else if (isScary(g) && passing && distanceTo(g, world.time, plane.x, plane.y - 10) < 78) {
      g.startledAt = world.time;
      run.bonus += NEAR_MISS_POINTS;
      run.lastScare = { x: middle, y: plane.y + 20, points: NEAR_MISS_POINTS, kind: null };
    }
  }
  for (const o of world.dominoes) {
    if (lastX < o.x && plane.x >= o.x && Math.abs(plane.y - (o.y - 95)) < NEAR_MISS) {
      o.startledAt = world.time;
      run.bonus += NEAR_MISS_POINTS;
      run.lastScare = { x: o.x, y: o.y - 95, points: NEAR_MISS_POINTS, kind: null };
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
    if (plane.resting >= 0 || plane.x + 30 < b.x || plane.x - 30 > b.x + b.w || sunk(plane, b) <= 0) continue;
    // Already climbing means it's on its way off, so it just slides clear.
    if (b.kind === 'lilypad' && plane.angle < 0.45 && isGentle(plane)) {
      landPlane(plane);
      b.hitAt = world.time;
      b.hitX = plane.x;
      run.landings++;
      run.bonus += LANDING_POINTS;
      run.lastScare = { x: plane.x, y: plane.y + 20, points: LANDING_POINTS, kind: null };
    } else if (plane.angle < 0.45) {
      // Only the first time, or it'd pay to stay and bounce.
      if (b.hitAt < 0) {
        run.bonus += BOUNCE_POINTS;
        run.lastScare = { x: plane.x, y: plane.y + 20, points: BOUNCE_POINTS, kind: null };
      }
      bouncePlane(plane, BED_KINDS[b.kind].power);
      b.hitAt = world.time;
      b.hitX = plane.x;
      run.bounces++;
      // Which sets off the alarm.
      if (b.kind === 'mattress') {
        for (const g of world.gadgets) if (g.kind === 'car' && Math.abs(g.x - plane.x) < 300) g.startledAt = world.time;
      }
    }
    plane.y -= sunk(plane, b);
  }
  run.crashed = hits(run, HIT_RADIUS + padding);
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

/** A standing child, from their feet up. */
function hitsChild(dx: number, y: number, feet: number, radius: number): boolean {
  const head = feet - 262 * CHILD;
  if (Math.hypot(dx, y - head) < 32 * CHILD + radius) return true;
  // Legs are narrower than the rest.
  const half = y - radius > feet - 80 * CHILD ? 28 : 34;
  return Math.abs(dx) < half * CHILD + radius && y > head && y < feet + radius;
}

/** Someone at full height, standing or sitting. y is their chest. */
function hitsGrownUp(dx: number, y: number, chest: number, radius: number): boolean {
  // Legs are narrower than the rest.
  const half = y - radius > chest + 86 ? 28 : 34;
  return Math.hypot(dx, y - (chest - 95)) < 31 + radius || (Math.abs(dx) < half + radius && y > chest - 62);
}

const SHADE: readonly Shape[] = [[-14, -2, 14, -2, 19], [-34, 16, 34, 16, 9], [0, 20, 0, 20, 16]];

/** Where a point would be if something turned by this angle about (cx, cy) were upright again. */
function unturn(x: number, y: number, cx: number, cy: number, angle: number): [number, number] {
  const [dx, dy, cos, sin] = [x - cx, y - cy, Math.cos(angle), Math.sin(angle)];
  return [cx + dx * cos + dy * sin, cy - dx * sin + dy * cos];
}

function hitsDominoes(o: Domino, time: number, x: number, y: number, radius: number): boolean {
  const { ladder, body } = dominoSway(o, time);
  const [bx, by] = unturn(...unturn(x, y, o.x, FLOOR, ladder), o.x, o.y + 167, body);
  if (hitsGrownUp(bx - o.x, by, o.y, radius)) return true;
  for (const pose of dominoPoses(o)) {
    // Measured along and across the bookcase, whichever way it's leaning.
    const [dx, up] = [x - pose.x, FLOOR - y];
    const along = dx * Math.sin(pose.angle) + up * Math.cos(pose.angle);
    const across = up * Math.sin(pose.angle) - dx * Math.cos(pose.angle);
    const outAlong = along - Math.max(0, Math.min(along, o.height));
    const outAcross = across - Math.max(0, Math.min(across, CASE_WIDTH));
    if (Math.hypot(outAlong, outAcross) < radius) return true;
  }
  return flungBooks(o).some((b) => b.there > 0.5 && Math.hypot(x - b.x, y - b.y) < BOOK_RADIUS + radius);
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
      const pillow = pillowPose(a);
      return (
        Math.hypot(x - pillow.x, y - pillow.y) < PILLOW_RADIUS + radius ||
        ([-1, 1] as const).some((which) => {
          const child = pillowChild(a, which);
          return hitsChild(x - child.x, y, child.feet, radius);
        })
      );
    }
    case 'painter':
      // The pole is pale: only the roller and the painter are solid.
      return hitsGrownUp(across, y, a.y, radius) || (side < 52 + radius && Math.abs(y - pose.y) < 14 + radius);
    case 'dryer': {
      const dryer = dryerPose(a, time);
      return (
        hitsGrownUp(across, y, a.y, radius) ||
        Math.hypot(x - dryer.x, y - dryer.y) < 19 + radius ||
        // Their hair, streaming out behind them.
        Math.hypot(across + 46, y - a.y + 106) < 13 + radius
      );
    }
    case 'tosser': {
      const ball = ballPose(a, time);
      return hitsGrownUp(across, y, a.y, radius) || (ball.f > 0 && ball.f < 1 && Math.hypot(x - ball.x, y - ball.y) < BALL_RADIUS + radius);
    }
    case 'bookcat': {
      const book = catBookPose(a, time);
      return (
        // The cat, then the books behind it.
        Math.hypot(across + 10, y - a.y + 60) < 20 + radius ||
        (Math.hypot(across + 3, y - a.y + 26) < 26 + radius && y < a.y) ||
        (across > 34 - radius && across < 107 + radius && y + radius > a.y - 68 && y < a.y) ||
        (book.f < 1 && book.there > 0.5 && Math.hypot(x - book.x, y - book.y) < BOOK_RADIUS + radius)
      );
    }
    case 'cuckoo': {
      const { y: beak, out } = cuckooPose(a, time);
      return out > 0.15 && (Math.hypot(across, y - beak) < CUCKOO_RADIUS + radius || (side < 7 + radius && y > beak));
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
  const { plane } = run;
  const cos = Math.cos(plane.angle);
  const sin = Math.sin(plane.angle);
  return HIT_POINTS.some(([along, above]) =>
    hitsAt(run, plane.x + cos * along - sin * above, plane.y - sin * along - cos * above, radius));
}

/** Whether the plane would have crashed in some other world. */
export const hitBy = (run: Run, world: World): boolean => hits({ ...run, world }, HIT_RADIUS);

/** Whether anything solid is within this distance of a point. */
export function hitsAt(run: Run, x: number, y: number, radius: number): boolean {
  const { world } = run;
  if (y + radius > FLOOR) return true;
  for (const s of world.solids) {
    if (s.kind === 'pan' || s.kind === 'fan' || s.kind === 'globe') {
      if (Math.hypot(x - s.x - s.w / 2, y - s.y - s.h / 2) < s.w / 2 + radius) return true;
      continue;
    }
    // Lampshades and the tops of clocks slope in.
    const slope = s.kind === 'lamp' ? [26, s.h - 8] as const : s.kind === 'clock' ? [s.w / 2 - 26, 30] as const : null;
    const inset = slope ? slope[0] * Math.max(0, 1 - Math.max(0, y - s.y) / slope[1]) : 0;
    // Piles of books are uneven, mostly on the left.
    const ragged = s.kind === 'books' ? 10 : 0;
    const dx = x - Math.max(s.x + inset + ragged, Math.min(x, s.x + s.w - inset));
    const dy = y - Math.max(s.y, Math.min(y, s.y + s.h));
    if (dx * dx + dy * dy < radius * radius) return true;
  }
  for (const b of world.beds) {
    // Flying into the side is still a crash.
    if (x + radius < b.x || x - radius > b.x + b.w || y < b.y + BED_KINDS[b.kind].depth) continue;
    if (b.kind === 'mattress') {
      // The car under it takes care of itself.
      if (y - radius < b.y + BED_KINDS.mattress.depth) return true;
    } else if (b.kind === 'ball') {
      if (Math.hypot(x - b.x - b.w / 2, y - b.y - b.w / 2) < b.w / 2 + radius) return true;
    } else if ((b.kind === 'chair' && y - radius > b.y + 50) || (b.kind === 'toadstool' && y - radius > FLOOR - 44)) {
      // Only the stalk, or the legs, under there.
      if (Math.abs(x - b.x - b.w / 2) < (b.kind === 'chair' ? 50 : 36) + radius) return true;
    } else if (y > Math.min(bedTop(b, x - radius), bedTop(b, x), bedTop(b, x + radius))) return true;
  }
  for (const t of world.toasters) {
    if (Math.abs(t.x - x) > 100) continue;
    for (const toast of toastPoses(t, world.time)) {
      if (Math.hypot(x - toast.x, y - toast.y) < 17 + radius) return true;
    }
    const pup = sockPup(t, world.time);
    if (pup > 0.5 && Math.hypot(x - t.x, y - pupY(t, pup)) < 25 + radius) return true;
  }
  for (const s of world.stoves) {
    // The flame is widest low down, then narrows to its tip.
    const height = flameHeight(s, world.time);
    if (y + radius < s.y - height) continue;
    const up = height > 0 ? Math.min(1, Math.max(0, (s.y - y) / height)) : 0;
    const half = up < 0.35 ? 30 : 30 * (1 - ((up - 0.35) / 0.65) ** 1.6);
    if (Math.abs(x - s.x) < half + radius) return true;
  }
  for (const p of world.people) {
    if (Math.abs(p.x - x) > 320) continue;
    const pose = personPose(p);
    const inHand = pose.phase === 'grab' && Math.hypot(x - pose.handX, y - pose.handY) < 20 + radius;
    if (inHand || hitsGrownUp(x - p.x, y, p.y, radius)) {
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
    if (hitsGrownUp(x - p.x, y, p.y, radius)) return true;
    const dish = dishPose(p);
    if (dish.phase === 'air' && Math.hypot(x - dish.x, y - dish.y) < DISH_RADIUS + radius) return true;
  }
  for (const a of world.performers) {
    if (Math.abs(a.x - x) < 370 && hitsPerformer(a, world.time, x, y, radius)) return true;
  }
  for (const g of world.gadgets) {
    // Far enough for a cannonball on its second bounce.
    if (Math.abs(g.x - x) < 640 && !pops(g) && distanceTo(g, world.time, x, y) < radius) return true;
  }
  for (const o of world.dominoes) {
    if (x > o.x - 100 && hitsDominoes(o, world.time, x, y, radius)) return true;
  }
  for (const s of world.swings) {
    if (Math.abs(s.x - x) > 330) continue;
    const lamp = swingPose(s, world.time);
    if (s.kind === 'lamp') {
      // The shade, its rim, then the bulb below.
      const [lx, ly] = unturn(x, y, lamp.x, lamp.y, -lamp.angle);
      if (SHADE.some((part) => toShape(part, lx - lamp.x, ly - lamp.y) < radius)) return true;
    }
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
  return false;
}
