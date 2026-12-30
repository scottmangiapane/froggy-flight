import type { Light } from './draw-gadgets.ts';
import { drawArm, drawPersonBody, features, figure, skinIn, TROUSERS } from './draw-people.ts';
import { drawCatHead } from './draw-pets.ts';
import { BENCH, CANOE, canoePose, type Gadget, SAW, sawPose } from './gadgets.ts';
import { blend } from './palettes.ts';
import { box, circle, type Ctx, curve, line, outline, oval, type Point, polygon } from './shapes.ts';
import { CEILING, FLOOR } from './world.ts';

/** What's being made in the workshop. */
type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

const night = (color: string, dark: boolean) => (dark ? blend(color, '#0a0d22', 0.8) : color);
const WOOD = '#d9a066';
const DARK_WOOD = '#b57a45';
const sleeveOf = (look: number, dark: boolean) => (dark ? blend(features(look).shirt, '#0a0d22', 0.84) : features(look).shirt);

/** The right side of a canoe, from its bottom to its tip: how far across, and how high up. */
const SIDE = Array.from({ length: 33 }, (_, i): Point => {
  const [u, v] = [i / 32, 1 - i / 32];
  const curve = (a: number, b: number, c: number, d: number) => a * v ** 3 + 3 * b * v * v * u + 3 * c * v * u * u + d * u ** 3;
  return [CANOE.half * curve(0.4, 0.7, 1, 1), curve(4, 4, 26, 83)];
});
/** Across a canoe from left to right, this far below its rim. */
function along(below: number): Point[] {
  const height = (dx: number) => 54 + 29 * (dx / CANOE.half) ** 2 - below;
  // Where that meets the side.
  const end = SIDE.filter(([dx, up]) => up <= height(dx) + 0.01).at(-1)!;
  return Array.from({ length: 25 }, (_, i): Point => {
    const dx = end[0] * (i / 12 - 1);
    return [dx, height(dx)];
  });
}

/** A wooden canoe, nearly finished. Somebody was letting it down gently, until they saw you. */
const drawCanoe: Artist = (ctx, g, { p, dark, now, plane }) => {
  const { hangs, tied, person, rope } = CANOE;
  const { y, end, tilt, slipped, at } = canoePose(g);
  const tan = night('#ecd2a0', dark);
  const cord = (points: Point[]) => {
    ctx.lineCap = 'butt';
    for (const [color, w] of [[p.solid, 9], [tan, 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, points);
    }
  };
  if (g.size > 0) {
    // On their knees, with the rope running through their hands.
    const px = g.x - person;
    const rx = g.x - rope;
    const chest = FLOOR - 100;
    const skin = skinIn(features(g.look).skin, dark);
    drawPersonBody(ctx, figure({ x: px, y: chest, look: g.look, startledAt: -1 }), dark, plane, now, 7, {
      gaze: slipped ? Math.atan2(y - chest, person) : Math.atan2(plane.y - chest, plane.x - px), mouth: g.t >= 0 ? 'gasp' : 'smile',
    });
    // Folded under them, with a foot sticking out behind.
    ctx.fillStyle = night('#1f2233', dark);
    box(ctx, px - 62, FLOOR - 15, 32, 15, 6);
    ctx.fill();
    ctx.fillStyle = dark ? blend(TROUSERS[g.look % 4]!, '#0a0d22', 0.84) : TROUSERS[g.look % 4]!;
    box(ctx, px - 45, FLOOR - 32, 88, 32, [14, 18, 12, 14]);
    ctx.fill();
    cord([[rx, CEILING + 14], [rx, end]]);
    ctx.fillStyle = p.solid;
    circle(ctx, rx, end, 10);
    ctx.fillStyle = tan;
    circle(ctx, rx, end, 6);
    ctx.lineCap = 'round';
    // It's gone before they can grab it.
    const sleeve = sleeveOf(g.look, dark);
    if (slipped) {
      drawArm(ctx, [px + 27, chest - 47], [rx + 6, chest - 108], 9, 1, p.solid, sleeve, skin);
      drawArm(ctx, [px - 27, chest - 47], [px - 54, chest - 98], -9, 1, p.solid, sleeve, skin);
    } else {
      drawArm(ctx, [px + 27, chest - 47], [rx + 2, chest - 66], 9, 0, p.solid, sleeve, skin);
      drawArm(ctx, [px - 27, chest - 47], [rx - 4, chest - 32], 12, 0, p.solid, sleeve, skin);
    }
    cord([[rx, CEILING + 9], [g.x + hangs, CEILING + 9]]);
    ctx.fillStyle = p.solid;
    circle(ctx, rx, CEILING + 13, 15);
  }
  for (const side of [-1, 1]) {
    cord([[g.x + side * hangs, CEILING], at(side * hangs, tied)]);
    ctx.fillStyle = p.solid;
    circle(ctx, g.x + side * hangs, CEILING + 13, 15);
    ctx.fillStyle = night('#c9d2e8', dark);
    circle(ctx, g.x + side * hangs, CEILING + 13, 6);
  }
  ctx.save();
  ctx.translate(g.x - hangs, y - tied);
  ctx.rotate(tilt);
  ctx.translate(hangs - g.x, tied - y);
  // Somebody's already using it. They slide towards the low end.
  const slid = (Math.max(0, tilt) / CANOE.tilt) * 40;
  const awake = g.size > 0 && g.t > 0.5;
  ctx.strokeStyle = p.cat;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  const flick = Math.sin(now * (awake ? 6 : 1.6)) * 8;
  const tail = g.x + 40 - slid * 2;
  if (awake) curve(ctx, [tail, y - 48], [tail - 10, y - 86], [tail + 8 + flick, y - 108]);
  else curve(ctx, [tail, y - 48], [tail + 14, y - 88], [tail + 30 + flick * 0.5, y - 74]);
  ctx.save();
  ctx.translate(g.x - 24 + slid, y - (awake ? 71 : 57 + Math.sin(now * 1.8) * 1.5));
  drawCatHead(ctx, p, [(plane.x - g.x) / 150, (plane.y - y) / 150], awake ? 1 : 0);
  ctx.restore();
  ctx.fillStyle = night(WOOD, dark);
  const hull = [...along(0), ...[...SIDE].reverse(), ...SIDE.map(([dx, up]): Point => [-dx, up])].map(([dx, up]): Point => [g.x + dx, y - up]);
  polygon(ctx, hull);
  // A rail along the top, and a seam between its planks. Both stop exactly at its sides.
  ctx.fillStyle = night(DARK_WOOD, dark);
  for (const [from, to] of [[0, 12], [25, 29]] as const) {
    polygon(ctx, [...along(from), ...along(to).reverse()].map(([dx, up]): Point => [g.x + dx, y - up]));
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  outline(ctx, hull);
  ctx.restore();
};

/** A workbench, with a vice on the end. */
const drawBench: Artist = (ctx, g, { p, dark }) => {
  const { half, tall } = BENCH;
  const top = FLOOR - tall;
  const steel = night('#c9d2e8', dark);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half + 12, top + 10, half * 2 - 24, tall - 10, 4);
  ctx.fill();
  ctx.fillStyle = night(DARK_WOOD, dark);
  ctx.fillRect(g.x - half + 18, top + 24, half * 2 - 36, tall - 30);
  // Two drawers, over a cupboard.
  ctx.fillStyle = night(WOOD, dark);
  for (const side of [-1, 1]) {
    const x = g.x + (side < 0 ? -half + 25 : 4);
    ctx.fillRect(x, top + 30, half - 29, 27);
    ctx.fillRect(x, top + 64, half - 29, tall - 77);
  }
  ctx.fillStyle = p.solid;
  for (const side of [-1, 1]) {
    box(ctx, g.x + side * half * 0.5 - 13, top + 40, 26, 7, 3.5);
    ctx.fill();
    circle(ctx, g.x + side * 17, top + 88, 5);
  }
  box(ctx, g.x - half, top, half * 2, 20, 5);
  ctx.fill();
  ctx.fillStyle = night('#ecc48d', dark);
  ctx.fillRect(g.x - half + 5, top + 5, half * 2 - 10, 9);
  // The vice.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half - 22, top - 6, 22, 50, 5);
  ctx.fill();
  ctx.fillStyle = steel;
  ctx.fillRect(g.x - half - 17, top - 1, 12, 40);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[g.x - half - 20, top + 27], [g.x - half - 32, top + 27]]);
  line(ctx, [[g.x - half - 32, top + 10], [g.x - half - 32, top + 44]]);
  // A plane: the other sort.
  const x = g.x + 26;
  ctx.fillStyle = p.solid;
  polygon(ctx, [[x - 45, top + 1], [x - 45, top - 15], [x + 45, top - 15], [x + 45, top + 1]]);
  circle(ctx, x - 26, top - 24, 11);
  polygon(ctx, [[x + 12, top - 12], [x + 34, top - 12], [x + 42, top - 42], [x + 24, top - 42]]);
  polygon(ctx, [[x - 8, top - 12], [x + 6, top - 12], [x + 16, top - 36], [x + 6, top - 38]]);
  ctx.fillStyle = steel;
  ctx.fillRect(x - 40, top - 10, 80, 7);
  ctx.fillStyle = night('#e76f51', dark);
  circle(ctx, x - 26, top - 24, 6);
  // What they're making: a birdhouse.
  const hx = g.x - 72;
  ctx.fillStyle = p.solid;
  ctx.fillRect(hx - 25, top - 44, 50, 46);
  polygon(ctx, [[hx - 37, top - 38], [hx, top - 76], [hx + 37, top - 38]]);
  ctx.fillStyle = night('#ecc48d', dark);
  ctx.fillRect(hx - 20, top - 40, 40, 38);
  ctx.fillStyle = night('#e76f51', dark);
  polygon(ctx, [[hx - 25, top - 43], [hx, top - 69], [hx + 25, top - 43]]);
  ctx.fillStyle = p.solid;
  circle(ctx, hx, top - 26, 8);
  box(ctx, hx - 3, top - 14, 6, 9, 3);
  ctx.fill();
};

/** Someone sawing a plank, who stops now and then to admire the saw. */
const drawSawyer: Artist = (ctx, g, { p, dark, now, plane }) => {
  const { cut, plank, blade } = SAW;
  const { x, y, angle, sawing } = sawPose(g, now);
  const chest = FLOOR - 167;
  const top = FLOOR - plank;
  const skin = skinIn(features(g.look).skin, dark);
  const sleeve = sleeveOf(g.look, dark);
  const gaze = sawing ? 0.9 : Math.atan2(y - 60 - (FLOOR - 262), x + 40 - g.x);
  drawPersonBody(ctx, figure({ x: g.x, y: chest, look: g.look, startledAt: -1 }), dark, plane, now, 7, { gaze, mouth: sawing ? 'focus' : 'grin' });
  drawArm(ctx, [g.x - 27, chest - 47], [g.x + 37, top - 5], -10, 0, p.solid, sleeve, skin);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[4, -15], [blade + 5, -4], [blade + 5, 9], [4, 18]]);
  ctx.fillStyle = dark ? '#8f9bd0' : '#e4eaf6';
  polygon(ctx, [[10, -9], [blade, 0], [blade, 4], [10, 12]]);
  ctx.fillStyle = p.solid;
  box(ctx, -19, -19, 36, 38, 11);
  ctx.fill();
  ctx.fillStyle = night('#e76f51', dark);
  box(ctx, -14, -14, 26, 28, 8);
  ctx.fill();
  ctx.restore();
  // Boards stacked between two trestles.
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x + 134, top + 10, 112, plank - 10);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = night(i % 2 ? WOOD : '#e6b67c', dark);
    ctx.fillRect(g.x + 138, FLOOR - 19 - i * 19, 104, 14);
  }
  ctx.lineCap = 'round';
  for (const at of [140, 240]) {
    for (const [color, w] of [[p.solid, 14], [night(DARK_WOOD, dark), 6]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, [[g.x + at - 15, FLOOR - 7], [g.x + at, top + 14], [g.x + at + 15, FLOOR - 7]]);
    }
  }
  // A heap of sawdust, and more on its way down.
  ctx.fillStyle = night('#f6dcae', dark);
  oval(ctx, g.x + cut, FLOOR - 1, 27, 8);
  if (sawing) {
    for (let i = 0; i < 6; i++) {
      const u = (now * 1.7 + i / 6) % 1;
      circle(ctx, g.x + cut + Math.sin(i * 5) * (4 + u * 9), top + 14 + u * u * (plank - 20), 2.6);
    }
  }
  // In front of the blade, so that it's cutting through.
  ctx.fillStyle = p.solid;
  box(ctx, g.x + 26, top, 242, 17, 4);
  ctx.fill();
  ctx.fillStyle = night('#ecc48d', dark);
  ctx.fillRect(g.x + 31, top + 5, 232, 7);
  drawArm(ctx, [g.x + 27, chest - 47], [x, y], sawing ? 12 : 8, 0, p.solid, sleeve, skin);
};

export const WORKSHOP_ART = { canoe: drawCanoe, workbench: drawBench, sawyer: drawSawyer } satisfies Partial<Record<Gadget['kind'], Artist>>;
