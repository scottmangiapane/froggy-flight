import type { Solid } from '../../world/furniture.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { FROG } from '../frog.ts';
import { INK, night } from '../palettes.ts';
import { box, circle, type Ctx, curve, polygon } from '../shapes.ts';
import type { SolidArt } from './kit.ts';

/** Furniture for kitchens, bathrooms and laundries. */

/** Somebody's drawing of a frog, stuck to the fridge. */
function drawMagnets(ctx: Ctx, s: Solid, dark: boolean): void {
  const lit = (color: string) => night(color, dark, 0.6);
  ctx.fillStyle = lit('#ff6b9d');
  circle(ctx, s.x + 96, s.y + 32, 7);
  ctx.fillStyle = lit('#4cc9f0');
  box(ctx, s.x + 70, s.y + 42, 13, 13, 3);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x + 84, s.y + s.h * 0.3 + 34);
  ctx.rotate(0.06);
  ctx.fillStyle = lit('#ffffff');
  ctx.fillRect(-27, 0, 54, 60);
  ctx.fillStyle = lit(FROG);
  box(ctx, -17, 24, 34, 24, 11);
  ctx.fill();
  for (const dx of [-9, 9]) circle(ctx, dx, 23, 7.5);
  ctx.fillStyle = lit(INK);
  for (const dx of [-9, 9]) circle(ctx, dx, 22, 2.6);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  curve(ctx, [-9, 35], [0, 45], [9, 35]);
  ctx.fillStyle = lit('#ffd43b');
  circle(ctx, 0, 3, 6);
  ctx.restore();
}

export const KITCHEN_SOLIDS = {
  counter(ctx, s, { p }) {
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = p.accent;
    const doors = Math.max(1, Math.round(s.w / 100));
    const door = (s.w - 10) / doors - 10;
    for (let i = 0; i < doors; i++) {
      box(ctx, s.x + 10 + i * (door + 10), s.y + 22, door, s.h - 34, 6);
      ctx.fill();
    }
  },
  stove(ctx, s, { p }) {
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = p.accent;
    box(ctx, s.x + 22, s.y + 38, s.w - 44, 54, 8);
    ctx.fill();
    ctx.fillStyle = p.wall;
    for (let i = 0; i < 4; i++) circle(ctx, s.x + 46 + i * 36, s.y + 22, 6);
  },
  toaster(ctx, s, { p, dark }) {
    ctx.fillStyle = p.bright;
    if (dark) ctx.fillStyle = p.accent;
    box(ctx, s.x, s.y, s.w, s.h, [18, 18, 6, 6]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, s.x + 10, s.y, s.w - 20, 6, 3);
    ctx.fill();
    ctx.fillRect(s.x, s.y + s.h - 8, s.w, 8);
    box(ctx, s.x - 7, s.y + 16, 12, 8, 4);
    ctx.fill();
  },
  kettle(ctx, s, { p }) {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(s.x + 32, s.y + 14, 22, Math.PI, 0);
    ctx.stroke();
    polygon(ctx, [[s.x + 50, s.y + 26], [s.x + 72, s.y + 4], [s.x + 78, s.y + 10], [s.x + 60, s.y + 46]]);
    ctx.fillStyle = p.accent;
    box(ctx, s.x, s.y + 12, 64, s.h - 12, [26, 26, 8, 8]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    ctx.fillRect(s.x, s.y + s.h - 8, 64, 8);
  },
  fridge(ctx, s, { p, dark }) {
    box(ctx, s.x, s.y, s.w, s.h, [16, 16, 0, 0]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, s.x + 9, s.y + 9, s.w - 18, s.h * 0.3, 8);
    ctx.fill();
    box(ctx, s.x + 9, s.y + s.h * 0.3 + 18, s.w - 18, s.h * 0.7 - 28, 8);
    ctx.fill();
    ctx.fillStyle = dark ? p.solid : '#ffffff';
    box(ctx, s.x + 20, s.y + s.h * 0.3 - 26, 8, 26, 4);
    ctx.fill();
    box(ctx, s.x + 20, s.y + s.h * 0.3 + 32, 8, 44, 4);
    ctx.fill();
    drawMagnets(ctx, s, dark);
  },
  hood(ctx, s, { p, dark }) {
    box(ctx, s.x, s.y, s.w, s.h, [20, 20, 6, 6]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x, s.y + s.h - 15, s.w, 9);
    ctx.fillStyle = '#fff3bf';
    for (const x of [46, s.w - 46]) circle(ctx, s.x + x, s.y + s.h - 1, 6);
    if (dark) {
      // One wide beam, right down to the stove: two little glows looked like bugs.
      const [from, to] = [s.y + s.h, FLOOR - 104];
      ctx.globalAlpha = 0.08;
      for (const spread of [30, 6]) polygon(ctx, [[s.x + 24, from], [s.x + s.w - 24, from], [s.x + s.w + spread - 24, to], [s.x - spread + 24, to]]);
      ctx.globalAlpha = 1;
    }
  },
  pan(ctx, s, { p, dark, wake }) {
    // Left rocking once the plane has gone by.
    const r = s.w / 2;
    ctx.save();
    ctx.translate(s.x + r, CEILING);
    ctx.rotate(-wake(s.x, s.y) * 0.16);
    ctx.translate(-s.x - r, -CEILING);
    ctx.fillRect(s.x + r - 6, s.y - 46, 12, 52);
    circle(ctx, s.x + r, s.y + r, r);
    ctx.fillStyle = (s.look ?? 0) % 2 ? p.bright : p.accent;
    if (dark) ctx.fillStyle = p.accent;
    circle(ctx, s.x + r, s.y + r, r - 7);
    ctx.fillStyle = p.solid;
    ctx.globalAlpha = 0.25;
    circle(ctx, s.x + r, s.y + r, r - 16);
    ctx.restore();
  },
  plates(ctx, s, { p, dark }) {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? p.solid : dark ? p.decor2 : '#ffffff';
      box(ctx, s.x + (i % 2) * 3, s.y + s.h - 9 - i * 8.7, s.w - (i % 2) * 6, 9, 4);
      ctx.fill();
    }
  },
  basin(ctx, s, { p, dark }) {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x + s.w - 14, s.y + s.h);
    ctx.lineTo(s.x + s.w - 14, s.y + 12);
    ctx.quadraticCurveTo(s.x + s.w - 18, s.y + 3, s.x + s.w - 38, s.y + 5);
    ctx.stroke();
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    ctx.lineWidth = 5;
    box(ctx, s.x + 3, s.y + 13, s.w - 32, s.h - 13, [4, 4, 20, 20]);
    ctx.stroke();
    ctx.fill();
  },
  toilet(ctx, s, { p, dark }) {
    // Bowl, seat and foot.
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x + 6, s.y + 14);
    ctx.quadraticCurveTo(s.x + 10, s.y + 52, s.x + 36, s.y + 56);
    ctx.lineTo(s.x + 30, FLOOR - 3);
    ctx.lineTo(s.x + 84, FLOOR - 3);
    ctx.lineTo(s.x + 84, s.y + 14);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, s.x, s.y, s.w, 15, 7);
    ctx.fill();
  },
  cistern(ctx, s, { p, dark }) {
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 6;
    box(ctx, s.x + 4, s.y + 12, s.w - 8, s.h - 15, 6);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, s.x, s.y, s.w, 14, 5);
    ctx.fill();
    box(ctx, s.x - 4, s.y + 26, 16, 7, 3);
    ctx.fill();
  },
  basket(ctx, s, { p }) {
    // Wicker, heaped with washing that stays below its rim.
    polygon(ctx, [[s.x + 1, s.y + 8], [s.x + s.w - 1, s.y + 8], [s.x + s.w - 10, FLOOR], [s.x + 10, FLOOR]]);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x, s.y + 14, s.w, s.h - 22);
    // Woven: strands pass over and under the uprights.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3.5;
    for (let row = 0; row * 13 + 34 < s.h; row++) {
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) ctx.lineTo(s.x + (i * s.w) / 32, s.y + 22 + row * 13 + Math.sin((i * Math.PI) / 4 + row * Math.PI) * 3.5);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = p.solid;
    box(ctx, s.x - 4, s.y, s.w + 8, 14, 7);
    ctx.fill();
  },
} satisfies SolidArt;
