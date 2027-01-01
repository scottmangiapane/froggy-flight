import { clamp, clamp01 } from '../maths.ts';
import { type Bird, birdPose, type Cat, catPose } from '../world/animals.ts';
import { BOOK_RADIUS, CASE_WIDTH, type Domino, dominoPoses, dominoSway, flungBooks } from '../world/dominoes.ts';
import { type Bed, BED_KINDS, bedTop, type Solid } from '../world/furniture.ts';
import { type Shape, toShape } from '../world/gadgets/gadget.ts';
import { distanceTo, pops } from '../world/gadgets/index.ts';
import {
  BAG, flameHeight, pupY, sockPup, type Stove, type Swing, swingPose, type Toaster, toastPoses, VACUUM_HEIGHT, VACUUM_WIDTH, vacuumX,
} from '../world/machines.ts';
import { DISH_RADIUS, dishPose, type Dishwasher, type Person, personPose } from '../world/people.ts';
import {
  BALL_RADIUS, ballPose, catBookPose, CUCKOO_RADIUS, cuckooPose, dryerPose, LIFTER_HEAD, type Performer, performerPose, PILLOW_RADIUS,
  pillowChild, pillowPose, PLATE_RADIUS, TUCKED,
} from '../world/performers.ts';
import { CEILING, CHILD, FLOOR } from '../world/space.ts';
import type { World } from '../world/world.ts';
import type { Plane } from './plane.ts';

/** What can be crashed into, and whether the plane has. */

export const HIT_RADIUS = 6;

/** Points that can hit things, as [along, above] the plane: tail, middle, nose and frog. */
const HIT_POINTS = [[-18, 0], [2, 0], [22, 0], [0, 18]] as const;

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
    const outAlong = along - clamp(along, 0, o.height);
    const outAcross = across - clamp(across, 0, CASE_WIDTH);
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
        Math.hypot(across - LIFTER_HEAD.along, y - a.y + LIFTER_HEAD.up) < 31 + radius ||
        (across > -140 - radius && across < 102 + radius && y + radius > a.y - 40)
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

/** What any part of the plane is touching. */
export function touched(plane: Plane, world: World, radius: number): ReturnType<typeof touching> {
  const cos = Math.cos(plane.angle);
  const sin = Math.sin(plane.angle);
  for (const [along, above] of HIT_POINTS) {
    const what = touching(world, plane.x + cos * along - sin * above, plane.y - sin * along - cos * above, radius);
    if (what !== 'nothing') return what;
  }
  return 'nothing';
}

/** Whether a plane would have crashed in some other world. */
export const hitBy = (plane: Plane, world: World): boolean => touched(plane, world, HIT_RADIUS) !== 'nothing';

function hitsSolid(s: Solid, x: number, y: number, radius: number): boolean {
  if (s.kind === 'pan' || s.kind === 'fan' || s.kind === 'globe') return Math.hypot(x - s.x - s.w / 2, y - s.y - s.h / 2) < s.w / 2 + radius;
  // Lampshades and the tops of clocks slope in.
  const slope = s.kind === 'lamp' ? [26, s.h - 8] as const : s.kind === 'clock' ? [s.w / 2 - 26, 30] as const : null;
  const inset = slope ? slope[0] * Math.max(0, 1 - Math.max(0, y - s.y) / slope[1]) : 0;
  // Piles of books are uneven, mostly on the left.
  const ragged = s.kind === 'books' ? 10 : 0;
  const dx = x - clamp(x, s.x + inset + ragged, s.x + s.w - inset);
  const dy = y - clamp(y, s.y, s.y + s.h);
  return dx * dx + dy * dy < radius * radius;
}

/** Flying into the side of something soft is still a crash. */
function hitsBed(b: Bed, x: number, y: number, radius: number): boolean {
  if (x + radius < b.x || x - radius > b.x + b.w || y < b.y + BED_KINDS[b.kind].depth) return false;
  const across = Math.abs(x - b.x - b.w / 2);
  switch (b.kind) {
    case 'mattress':
      // The car under it takes care of itself.
      return y - radius < b.y + BED_KINDS.mattress.depth;
    case 'ball':
      return Math.hypot(across, y - b.y - b.w / 2) < b.w / 2 + radius;
    case 'chair':
      // Only the legs, or the stalk, under there.
      if (y - radius > b.y + 50) return across < 50 + radius;
      break;
    case 'toadstool':
      if (y - radius > FLOOR - 44) return across < 36 + radius;
      break;
    default:
  }
  return y > Math.min(bedTop(b, x - radius), bedTop(b, x), bedTop(b, x + radius));
}

function hitsToast(t: Toaster, time: number, x: number, y: number, radius: number): boolean {
  if (Math.abs(t.x - x) > 100) return false;
  const pup = sockPup(t, time);
  return toastPoses(t, time).some((toast) => Math.hypot(x - toast.x, y - toast.y) < 17 + radius)
    || (pup > 0.5 && Math.hypot(x - t.x, y - pupY(t, pup)) < 25 + radius);
}

function hitsFlame(s: Stove, time: number, x: number, y: number, radius: number): boolean {
  const height = flameHeight(s, time);
  if (y + radius < s.y - height) return false;
  // Widest low down, then it narrows to its tip.
  const up = height > 0 ? clamp01((s.y - y) / height) : 0;
  const half = up < 0.35 ? 30 : 30 * (1 - ((up - 0.35) / 0.65) ** 1.6);
  return Math.abs(x - s.x) < half + radius;
}

function hitsPerson(p: Person, x: number, y: number, radius: number): boolean {
  if (Math.abs(p.x - x) > 320) return false;
  const pose = personPose(p);
  const inHand = pose.phase === 'grab' && Math.hypot(x - pose.handX, y - pose.handY) < 20 + radius;
  return inHand || hitsGrownUp(x - p.x, y, p.y, radius);
}

function hitsBird(b: Bird, time: number, x: number, y: number, radius: number): boolean {
  if (b.fledAt >= 0) return false;
  const pose = birdPose(b, time);
  return Math.hypot(x - pose.x, y - pose.y) < 17 + radius;
}

function hitsDishwasher(p: Dishwasher, x: number, y: number, radius: number): boolean {
  if (Math.abs(p.x - x) > 300) return false;
  const dish = dishPose(p);
  return hitsGrownUp(x - p.x, y, p.y, radius) || (dish.phase === 'air' && Math.hypot(x - dish.x, y - dish.y) < DISH_RADIUS + radius);
}

function hitsSwing(s: Swing, time: number, x: number, y: number, radius: number): boolean {
  if (Math.abs(s.x - x) > 330) return false;
  const lamp = swingPose(s, time);
  if (s.kind === 'lamp') {
    // The shade, its rim, then the bulb below.
    const [lx, ly] = unturn(x, y, lamp.x, lamp.y, -lamp.angle);
    if (SHADE.some((part) => toShape(part, lx - lamp.x, ly - lamp.y) < radius)) return true;
  }
  // The cord: distance to the nearest point along it.
  const end = s.kind === 'bag' ? s.length + BAG.half - BAG.radius : s.length;
  const along = clamp((x - s.x) * Math.sin(lamp.angle) + (y - CEILING) * Math.cos(lamp.angle), 0, end);
  const cordX = s.x + Math.sin(lamp.angle) * along;
  const cordY = CEILING + Math.cos(lamp.angle) * along;
  const thickness = s.kind === 'bag' && along > s.length - BAG.half + BAG.radius ? BAG.radius : 3;
  return Math.hypot(x - cordX, y - cordY) < thickness + radius;
}

function hitsCat(c: Cat, time: number, x: number, y: number, radius: number): boolean {
  if (Math.abs(c.x - x) > 300) return false;
  const pose = catPose(c, time);
  const reach = 24 + radius;
  const [ahead, up] = pose.phase === 'sit' ? [4, 58] : [28, 36];
  return Math.hypot(x - pose.x, y - pose.y + 24) < reach || Math.hypot(x - pose.x + ahead, y - pose.y + up) < reach - 6;
}

/** What's solid within this distance of a point: someone, something, or nothing. */
function touching(world: World, x: number, y: number, radius: number): 'nothing' | 'something' | Person {
  const now = world.time;
  if (
    y + radius > FLOOR
    || world.solids.some((s) => hitsSolid(s, x, y, radius))
    || world.beds.some((b) => hitsBed(b, x, y, radius))
    || world.toasters.some((t) => hitsToast(t, now, x, y, radius))
    || world.stoves.some((s) => hitsFlame(s, now, x, y, radius))
  ) return 'something';
  const person = world.people.find((p) => hitsPerson(p, x, y, radius));
  if (person) return person;
  return world.birds.some((b) => hitsBird(b, now, x, y, radius))
    || world.dishwashers.some((p) => hitsDishwasher(p, x, y, radius))
    || world.performers.some((a) => Math.abs(a.x - x) < 370 && hitsPerformer(a, now, x, y, radius))
    // Far enough for a cannonball on its second bounce.
    || world.gadgets.some((g) => Math.abs(g.x - x) < 640 && !pops(g) && distanceTo(g, now, x, y) < radius)
    || world.dominoes.some((o) => x > o.x - 100 && hitsDominoes(o, now, x, y, radius))
    || world.swings.some((s) => hitsSwing(s, now, x, y, radius))
    || world.vacuums.some((v) => Math.abs(x - vacuumX(v, now)) < VACUUM_WIDTH / 2 + radius && y + radius > FLOOR - VACUUM_HEIGHT)
    || world.cats.some((c) => hitsCat(c, now, x, y, radius))
    ? 'something' : 'nothing';
}

/** Whether anything solid is within this distance of a point. */
export const hitsAt = (world: World, x: number, y: number, radius: number): boolean => touching(world, x, y, radius) !== 'nothing';
