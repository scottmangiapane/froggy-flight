import type { Gadget } from '../../world/gadgets/gadget.ts';
import { AIRER, airerClothes, airerPose } from '../../world/gadgets/laundry.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { night, whiteIn } from '../palettes.ts';
import { drawPupHead } from '../pets.ts';
import { box, circle, type Ctx, line, outline, oval, type Point, polygon } from '../shapes.ts';
import { airIn, type Artist, type GadgetArt, type Light, star } from './kit.ts';

/** How everything that moves in laundries looks. */

/** Whether a place is inside a shape. */
const within = (shape: readonly Point[], x: number, y: number): boolean =>
  shape.reduce((inside, [x0, y0], i) => {
    const [x1, y1] = shape[(i + 1) % shape.length]!;
    return y0 > y !== y1 > y && x < x0 + ((x1 - x0) * (y - y0)) / (y1 - y0) ? !inside : inside;
  }, false);

const drawWashing: Artist = (ctx, g, light) => {
  const { p, plane, now } = light;
  // The line hangs from the ceiling between each garment.
  ctx.strokeStyle = p.decor;
  ctx.lineWidth = 3;
  for (const side of [-49, 49]) line(ctx, [[g.x + side, CEILING], [g.x + side, g.y]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 4;
  line(ctx, [[g.x - 49, g.y], [g.x + 49, g.y]]);
  // It flutters after the plane has gone by.
  const past = plane.x - g.x;
  const breeze = past > 0 && past < 700 ? Math.exp(-past / 220) * Math.sin(past / 30) * 10 : 0;
  const sway = Math.sin(now * 1.6 + g.phase * 6) * 2 + breeze;
  drawGarment(ctx, g, light, sway);
};

/** Pegged up by its top edge. */
function drawGarment(ctx: Ctx, g: Gadget, { p, dark }: Light, sway: number): void {
  const color = [p.accent, night(p.bright, dark), whiteIn(dark), night('#3a86ff', dark), night('#ff8fab', dark)][g.look % 5]!;
  const [x, y, h] = [g.x, g.y, g.size];
  const kind = g.look % 5;
  const shapeAt = (sway: number): Point[] => {
    const hem = (dx: number): Point => [x + dx + sway, y + h];
    const garments: Point[][] = [
      // T-shirt.
      [[x - 24, y], [x + 24, y], [x + 34, y + 34], [x + 23, y + 40], hem(23), hem(-23), [x - 23, y + 40], [x - 34, y + 34]],
      // Trousers.
      [[x - 25, y], [x + 25, y], hem(29), hem(6), [x, y + h * 0.42], hem(-6), hem(-29)],
      // Towel.
      [[x - 29, y], [x + 29, y], hem(29), hem(-29)],
      // Long johns.
      [[x - 24, y], [x + 24, y], hem(25), hem(5), [x, y + h * 0.5], hem(-5), hem(-25)],
      // Dress.
      [[x - 17, y], [x + 17, y], [x + 15, y + h * 0.4], hem(33), hem(-33), [x - 15, y + h * 0.4]],
    ];
    return garments[kind]!;
  };
  const shape = shapeAt(sway);
  ctx.fillStyle = color;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  outline(ctx, shape);
  polygon(ctx, shape);
  ctx.fillStyle = kind === 2 ? p.accent : dark ? p.decor2 : '#ffffff';
  if (kind === 0) star(ctx, x + sway * 0.5, y + h * 0.5, 13);
  else if (kind === 2) {
    // Stripes, following the towel as it swings.
    const [[left], [right], [hemRight], [hemLeft]] = shape as [Point, Point, Point, Point];
    for (const up of [18, 32]) {
      const across = (from: number, to: number, at: number): Point => [to + ((from - to) * at) / h, y + h - at];
      polygon(ctx, [
        across(left + 3, hemLeft + 3, up), across(right - 3, hemRight - 3, up),
        across(right - 3, hemRight - 3, up - 7), across(left + 3, hemLeft + 3, up - 7),
      ]);
    }
  }
  else if (kind === 4 || kind === 3) {
    const still = shapeAt(0);
    for (let r = 0; r < 9; r++) for (let k = -2; k <= 2; k++) {
      const dx = x + (k + (r % 2) / 2) * 20;
      const dy = y + 14 + r * 21;
      // Only whole dots, as cutting them off at the edges is slow to draw. Chosen as it hangs still, or they'd blink as it sways.
      if (![-7, 7].every((side) => within(still, dx + side, dy) && within(still, dx, dy + side))) continue;
      // The further down, the more they swing. A dress only does below its waist.
      const down = (dy - y) / h;
      circle(ctx, dx + sway * (kind === 4 ? Math.max(0, (down - 0.4) / 0.6) : down), dy, 3.6);
    }
  }
  ctx.fillStyle = night('#e0a860', dark);
  for (const side of [-15, 15]) {
    box(ctx, x + side - 3, y - 7, 6, 18, 2);
    ctx.fill();
  }
}

/** An old-fashioned airer on pulleys, balanced by a laundry basket. Somebody got in for a nap, and now neither end can settle. */
const drawAirer: Artist = (ctx, g, light) => {
  const { p, dark, plane, now } = light;
  const { half, ropes, drop, basket: across, wide, deep } = AIRER;
  const { clothes, basket, sway } = airerPose(g, now);
  const rail = clothes - drop;
  const bx = g.x + across;
  const rim = basket - deep;
  const cord = (points: Point[]) => {
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [color, w] of [[p.solid, 9], [night('#ecd2a0', dark), 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, points);
    }
  };
  for (const side of [-1, 1]) cord([[g.x + side * ropes, CEILING + 9], [g.x + side * ropes, rail]]);
  cord([[bx, CEILING + 9], [bx, rim - 62]]);
  cord([[bx - wide + 6, rim + 4], [bx, rim - 64], [bx + wide - 6, rim + 4]]);
  cord([[g.x - ropes, CEILING + 9], [bx, CEILING + 9]]);
  for (const x of [g.x - ropes, g.x + ropes, bx]) {
    ctx.fillStyle = p.solid;
    circle(ctx, x, CEILING + 13, 15);
    ctx.fillStyle = night('#c9d2e8', dark);
    circle(ctx, x, CEILING + 13, 6);
  }
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, rail - 8, half * 2, 16, 8);
  ctx.fill();
  ctx.fillStyle = night('#d9a066', dark);
  box(ctx, g.x - half + 5, rail - 3, half * 2 - 10, 6, 3);
  ctx.fill();
  for (const one of airerClothes(g, clothes)) drawGarment(ctx, one, light, sway);
  // The puppy, then the basket in front of it.
  ctx.save();
  ctx.translate(bx, rim - 23);
  drawPupHead(ctx, p, dark, [(plane.x - bx) / 150, (plane.y - rim) / 150], 0.15 + Math.sin(now * 2.6) * 0.1);
  ctx.restore();
  const sides: Point[] = [[bx - wide, rim], [bx + wide, rim], [bx + wide - 13, basket - 3], [bx - wide + 13, basket - 3]];
  ctx.fillStyle = night('#e0b070', dark);
  polygon(ctx, sides);
  // Woven, stopping short of the sides.
  ctx.fillStyle = night('#b57a45', dark);
  for (const [row, dy] of [18, 32, 46].entries()) {
    const reach = wide - 10 - (dy / deep) * 13;
    for (let dx = -reach + (row % 2) * 9; dx + 10 <= reach; dx += 18) ctx.fillRect(bx + dx, rim + dy - 2, 10, 5);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  outline(ctx, sides);
  ctx.fillStyle = p.solid;
  box(ctx, bx - wide - 5, rim - 6, wide * 2 + 10, 14, 7);
  ctx.fill();
  ctx.fillStyle = night('#e0b070', dark);
  box(ctx, bx - wide, rim - 1, wide * 2, 4, 2);
  ctx.fill();
};

const drawWasher: Artist = (ctx, g, { p, dark, now }) => {
  // Suds stream up out of the top.
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const u = (now * (0.3 + (i % 4) * 0.05) + i * 0.137) % 1;
    const y = FLOOR - 122 - u * (FLOOR - 122 - CEILING);
    const x = g.x + Math.sin(i * 5.1) * (34 + u * 38) + Math.sin(now * 2 + i) * 7;
    const r = 4 + ((i * 5) % 9);
    ctx.globalAlpha = dark ? 0 : 0.28 * Math.sin(u * Math.PI);
    circle(ctx, x, y, r);
    ctx.globalAlpha = 0.85 * airIn(dark) * Math.sin(u * Math.PI);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const rattle = Math.sin(now * 43) * 1.6;
  ctx.translate(g.x + rattle, 0);
  // Foam pushes up from inside.
  ctx.fillStyle = whiteIn(dark);
  for (let i = -2; i <= 2; i++) circle(ctx, i * 19, FLOOR - 120 + Math.sin(now * 3 + i * 2) * 2, 13);
  ctx.fillStyle = p.solid;
  box(ctx, -56, FLOOR - 121, 112, 121, 10);
  ctx.fill();
  ctx.fillStyle = dark ? p.decor2 : '#ffffff';
  box(ctx, -49, FLOOR - 114, 98, 107, 6);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, -49, FLOOR - 114, 98, 22, [6, 6, 0, 0]);
  ctx.fill();
  ctx.fillStyle = night(p.bright, dark);
  circle(ctx, 34, FLOOR - 103, 6);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, FLOOR - 49, 37);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, FLOOR - 49, 28, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? '#1c2a52' : '#8ed8f8';
  ctx.fillRect(-30, FLOOR - 80, 60, 64);
  for (const [i, color] of [p.accent, p.bright, '#7b4fa3'].entries()) {
    const a = now * 5 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = night(color, dark);
    oval(ctx, Math.cos(a) * 14, FLOOR - 49 + Math.sin(a) * 14, 15, 8, a + 1);
  }
  ctx.restore();
};

export const LAUNDRY_ART = {
  washing: drawWashing,
  washer: drawWasher,
  airer: drawAirer,
} satisfies GadgetArt;
