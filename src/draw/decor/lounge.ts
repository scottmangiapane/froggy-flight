import { clamp01 } from '../../maths.ts';
import { FLOOR } from '../../world/space.ts';
import { blend, INK, type Palette } from '../palettes.ts';
import { box, circle, type Ctx, curve, drawGlow, line, oval, type Point, polygon } from '../shapes.ts';
import { type DecorArt, drawFrame, hang } from './kit.ts';

/** Wall art for living rooms, bedrooms and libraries. */

/** A frog's smiling face. */
function drawFrogFace(ctx: Ctx, x: number, y: number, r: number, p: Palette): void {
  ctx.fillStyle = p.decor;
  oval(ctx, x, y, r, r * 0.72);
  for (const side of [-1, 1]) circle(ctx, x + side * r * 0.5, y - r * 0.62, r * 0.36);
  ctx.fillStyle = p.decor2;
  for (const side of [-1, 1]) circle(ctx, x + side * r * 0.5, y - r * 0.64, r * 0.17);
  ctx.strokeStyle = p.decor2;
  ctx.lineWidth = Math.max(3, r * 0.13);
  ctx.lineCap = 'round';
  curve(ctx, [x - r * 0.5, y + r * 0.1], [x, y + r * 0.5], [x + r * 0.5, y + r * 0.1]);
}

export const LOUNGE_DECOR = {
  /** A little house in the hills. */
  sunPainting(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 95, 139, 270, () => {
      drawFrame(ctx, x, 165, 190, 215, p);
      circle(ctx, x + 132, 222, 23);
      const hill = (color: string, height: (u: number) => number) => {
        ctx.fillStyle = color;
        const top = Array.from({ length: 17 }, (_, i): Point => [x + 15 + i * 10, height(i / 16)]);
        polygon(ctx, [[x + 15, 365], ...top, [x + 175, 365]]);
      };
      hill(blend(p.decor2, p.decor, 0.45), (u) => 318 - Math.sin(u * 2.6 + 0.9) * 26 + u * 4);
      hill(p.decor, (u) => 346 - Math.sin(u * 2.9 - 0.1) * 27);
      ctx.fillRect(x + 66, 288, 40, 34);
      ctx.fillRect(x + 92, 262, 8, 20);
      polygon(ctx, [[x + 58, 290], [x + 86, 264], [x + 114, 290]]);
      ctx.fillStyle = p.decor2;
      ctx.fillRect(x + 80, 299, 12, 19);
    });
  },
  /** Painting of the moon and stars. */
  moonPainting(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 105, 119, 240, () => {
      drawFrame(ctx, x + 5, 145, 200, 190, p);
      box(ctx, x + 20, 160, 170, 160, 3);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 105, 240, 46);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 126, 226, 40);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 48, 205, 6);
      circle(ctx, x + 160, 290, 6);
      circle(ctx, x + 60, 295, 4);
    });
  },
  pictures(ctx, x, { p, scene }) {
    ctx.lineCap = 'butt';
    hang(ctx, scene, x + 55, 170, 240, () => {
      box(ctx, x, 170, 110, 140, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      // A leaf, veins and all.
      ctx.beginPath();
      ctx.moveTo(x + 55, 192);
      ctx.quadraticCurveTo(x + 98, 236, x + 55, 276);
      ctx.quadraticCurveTo(x + 12, 236, x + 55, 192);
      ctx.fill();
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 5;
      line(ctx, [[x + 55, 270], [x + 55, 292]]);
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 4;
      line(ctx, [[x + 55, 212], [x + 55, 276]]);
      for (const y of [234, 254]) line(ctx, [[x + 40, y - 12], [x + 55, y], [x + 70, y - 12]]);
    });
    hang(ctx, scene, x + 180, 210, 250, () => {
      box(ctx, x + 140, 210, 80, 80, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      // A fish.
      oval(ctx, x + 175, 250, 21, 14);
      polygon(ctx, [[x + 190, 250], [x + 208, 236], [x + 208, 264]]);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 164, 247, 3);
    });
  },
  arch(ctx, x, { p }) {
    ctx.beginPath();
    ctx.arc(x + 100, 440, 100, Math.PI, 0);
    ctx.lineTo(x + 200, FLOOR);
    ctx.lineTo(x, FLOOR);
    ctx.fill();
    // Through it, an armchair and a lamp to read by.
    ctx.fillStyle = blend(p.decor2, p.decor, 0.25);
    ctx.beginPath();
    ctx.arc(x + 100, 440, 86, Math.PI, 0);
    ctx.lineTo(x + 186, FLOOR);
    ctx.lineTo(x + 14, FLOOR);
    ctx.fill();
    ctx.fillStyle = p.decor;
    ctx.fillRect(x + 14, FLOOR - 26, 172, 26);
    polygon(ctx, [[x + 40, 474], [x + 68, 474], [x + 80, 510], [x + 28, 510]]);
    ctx.fillRect(x + 51, 510, 6, FLOOR - 510);
    box(ctx, x + 98, 552, 66, 84, [22, 22, 0, 0]);
    ctx.fill();
    box(ctx, x + 86, 594, 90, 56, 12);
    ctx.fill();
    ctx.fillStyle = blend(p.decor2, p.decor, 0.25);
    box(ctx, x + 104, 606, 54, 14, 6);
    ctx.fill();
  },
  clock(ctx, x, { p }) {
    circle(ctx, x + 80, 230, 62);
    ctx.strokeStyle = p.decor2;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 5;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) line(ctx, [[x + 80 + dx * 45, 230 + dy * 45], [x + 80 + dx * 54, 230 + dy * 54]]);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    line(ctx, [[x + 80, 198], [x + 80, 230], [x + 102, 244]]);
  },
  /** Sitting for their portrait. */
  frogFamily(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 115, 129, 235, () => {
      drawFrame(ctx, x, 155, 230, 160, p);
      for (const [fx, y, r] of [[64, 238, 31], [160, 232, 35], [112, 274, 20]] as const) {
        ctx.fillStyle = p.decor;
        box(ctx, x + fx - r * 0.85, y + r * 0.35, r * 1.7, 304 - y - r * 0.35, [r * 0.7, r * 0.7, 0, 0]);
        ctx.fill();
        // Keeps them apart where they overlap.
        ctx.fillStyle = p.decor2;
        oval(ctx, x + fx, y, r + 4, r * 0.72 + 4);
        drawFrogFace(ctx, x + fx, y, r, p);
      }
      // A bow for one, and a tie for another.
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 64, 284, 5);
      polygon(ctx, [[x + 154, 266], [x + 166, 266], [x + 169, 292], [x + 160, 300], [x + 151, 292]]);
    });
  },
  /** The cat, looking very dignified. Its eyes follow you. */
  catPainting(ctx, x, { p, scene }) {
    const look = (clamp01((scene.run.plane.x - x - 80) / 600 + 0.5) - 0.5) * 8;
    hang(ctx, scene, x + 80, 119, 245, () => {
      drawFrame(ctx, x, 145, 160, 200, p);
      polygon(ctx, [[x + 28, 334], [x + 42, 286], [x + 118, 286], [x + 132, 334]]);
      // A ruff.
      ctx.fillStyle = blend(p.decor2, p.decor, 0.45);
      for (let i = 0; i < 7; i++) circle(ctx, x + 44 + i * 12, 283 + Math.sin((i / 6) * Math.PI) * 9, 11);
      // Dark ears, a pale face, and a dark patch over one eye.
      const patch = blend(p.decor, INK, 0.22);
      ctx.fillStyle = patch;
      for (const side of [-1, 1]) polygon(ctx, [[x + 80 + side * 37, 238], [x + 80 + side * 35, 188], [x + 80 + side * 8, 212]]);
      ctx.fillStyle = p.decor;
      oval(ctx, x + 80, 242, 39, 34);
      ctx.fillStyle = blend(p.decor2, p.decor, 0.4);
      oval(ctx, x + 77, 249, 29, 25);
      ctx.fillStyle = patch;
      oval(ctx, x + 97, 237, 17, 18);
      ctx.fillStyle = p.decor2;
      for (const side of [-1, 1]) oval(ctx, x + 80 + side * 16, 236, 10, 9);
      ctx.fillStyle = blend(p.decor, INK, 0.35);
      polygon(ctx, [[x + 75, 252], [x + 85, 252], [x + 80, 258]]);
      for (const side of [-1, 1]) circle(ctx, x + 80 + side * 16 + look, 236, 5.6);
    });
  },
  /** Shelves of books, almost to the ceiling. */
  bookshelves(ctx, x, { p }) {
    const [top, width] = [196, 410];
    box(ctx, x, top, width, FLOOR - top, [12, 12, 0, 0]);
    ctx.fill();
    ctx.fillStyle = p.wall;
    const row = 80;
    for (const side of [0, 1]) {
      for (let y = top + 16; y + row <= FLOOR; y += row) ctx.fillRect(x + 12 + side * 198, y, 188, row - 12);
    }
    // One colour at a time is much quicker.
    for (const shade of [0, 1]) {
      ctx.fillStyle = shade === 0 ? p.decor : p.decor2;
      for (const side of [0, 1]) {
        for (let y = top + 16, r = 0; y + row <= FLOOR; y += row, r++) {
          for (let i = 0; i < 11; i++) {
            const pick = (i * 7 + r * 5 + side * 3) % 10;
            // Gaps here and there.
            if (pick % 2 !== shade || pick === 9) continue;
            const h = 40 + ((i * 5 + r * 3 + side) % 4) * 6;
            ctx.fillRect(x + 16 + side * 198 + i * 16.5, y + row - 12 - h, 14, h);
          }
        }
      }
    }
  },
  /** A lit fireplace, with somebody's portrait over it. */
  fireplace(ctx, x, { p, dark, time }) {
    const middle = x + 200;
    box(ctx, middle - 118, 376, 236, FLOOR - 376, [6, 6, 0, 0]);
    ctx.fill();
    box(ctx, middle - 140, 364, 280, 24, 6);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    for (let r = 0; r < 4; r++) {
      for (const side of [-1, 1]) {
        box(ctx, middle + side * 95 - 17 + (r % 2) * 4, 404 + r * 66, 30, 44, 4);
        ctx.fill();
      }
    }
    ctx.fillStyle = blend(p.decor, dark ? '#080a1c' : '#5a3a3a', dark ? 0.6 : 0.3);
    box(ctx, middle - 70, 464, 140, FLOOR - 464, [70, 70, 0, 0]);
    ctx.fill();
    // Pale by day, so it doesn't look like something to dodge.
    const layers = [['#ff7b00', 1, 40], ['#ffb703', 0.72, 28], ['#fff3bf', 0.42, 16]] as const;
    if (dark) drawGlow(ctx, middle, 590, 230, '#ff9f43');
    for (const [color, tall, wide] of layers) {
      const h = (118 + Math.sin(time * 7 + wide) * 9 + Math.sin(time * 11.3) * 6) * tall;
      const tip = middle + Math.sin(time * 5 + wide) * 9;
      const base = FLOOR - 22;
      ctx.fillStyle = dark ? blend(color, p.wall, 0.15) : blend(color, p.decor2, 0.52);
      ctx.beginPath();
      ctx.moveTo(middle - wide * 0.8, base);
      ctx.bezierCurveTo(middle - wide * 1.6, base - h * 0.5, tip - wide * 0.3, base - h * 0.6, tip, base - h);
      ctx.bezierCurveTo(tip + wide * 0.3, base - h * 0.6, middle + wide * 1.6, base - h * 0.5, middle + wide * 0.8, base);
      ctx.fill();
    }
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    line(ctx, [[middle - 46, FLOOR - 11], [middle + 42, FLOOR - 22]]);
    line(ctx, [[middle - 42, FLOOR - 22], [middle + 46, FLOOR - 11]]);
    // The frog's great-grandfather.
    ctx.translate(0, 50);
    ctx.fillStyle = p.decor;
    box(ctx, middle - 66, 118, 132, 164, 8);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    box(ctx, middle - 54, 130, 108, 140, 4);
    ctx.fill();
    ctx.fillStyle = p.decor;
    ctx.save();
    ctx.beginPath();
    ctx.rect(middle - 54, 130, 108, 140);
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(middle, 278, 44, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(middle, 214, 34, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) circle(ctx, middle + side * 17, 191, 15);
    ctx.fillRect(middle - 21, 144, 42, 32);
    ctx.fillRect(middle - 32, 170, 64, 7);
    ctx.fillStyle = p.decor2;
    for (const side of [-1, 1]) circle(ctx, middle + side * 17, 191, 7);
    ctx.strokeStyle = p.decor2;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(middle, 208, 17, 0.4, Math.PI - 0.4);
    ctx.stroke();
    circle(ctx, middle, 252, 5);
    ctx.restore();
    ctx.translate(0, -50);
  },
  /** An old map, with somewhere to go. */
  treasureMap(ctx, x, { p, dark }) {
    ctx.fillRect(x + 8, 170, 244, 150);
    for (const side of [0, 246]) {
      box(ctx, x + side, 160, 14, 170, 7);
      ctx.fill();
    }
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x + 20, 180, 220, 130);
    ctx.fillStyle = blend(p.decor2, p.decor, 0.6);
    oval(ctx, x + 68, 268, 36, 24, 0.3);
    oval(ctx, x + 186, 222, 42, 26, -0.2);
    polygon(ctx, [[x + 110, 214], [x + 124, 190], [x + 138, 214]]);
    ctx.strokeStyle = blend(p.decor, dark ? '#080a1c' : '#5a3a3a', 0.22);
    ctx.lineCap = 'butt';
    ctx.lineWidth = 5;
    ctx.setLineDash([9, 8]);
    ctx.beginPath();
    ctx.moveTo(x + 64, 266);
    ctx.bezierCurveTo(x + 110, 300, x + 130, 236, x + 176, 236);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 6;
    line(ctx, [[x + 184, 212], [x + 204, 232]]);
    line(ctx, [[x + 204, 212], [x + 184, 232]]);
  },
  butterflies(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 105, 139, 235, () => {
      drawFrame(ctx, x, 165, 210, 140, p);
      for (const [bx, by, size] of [[62, 238, 1.1], [148, 230, 1.35]] as const) {
        for (const side of [-1, 1]) {
          oval(ctx, x + bx + side * 16 * size, by - 11 * size, 16 * size, 12 * size, side * -0.5);
          oval(ctx, x + bx + side * 12 * size, by + 11 * size, 11 * size, 9 * size, side * 0.5);
        }
        ctx.fillStyle = p.decor2;
        for (const side of [-1, 1]) circle(ctx, x + bx + side * 18 * size, by - 12 * size, 5 * size);
        ctx.fillStyle = p.decor;
        box(ctx, x + bx - 3, by - 20 * size, 6, 40 * size, 3);
        ctx.fill();
      }
    });
  },
} satisfies DecorArt;
