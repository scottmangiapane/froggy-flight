import { box, circle, line, polygon } from '../shapes.ts';
import { type DecorArt, drawFrame, drawString, hang } from './kit.ts';

/** Wall art for kitchens, bathrooms and laundries. */

export const KITCHEN_DECOR = {
  /** Plates on a rack, and mugs hanging below. */
  plates(ctx, x, { p }) {
    box(ctx, x, 262, 280, 12, 6);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = p.decor;
      circle(ctx, x + 40 + i * 66, 230, 31);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 40 + i * 66, 230, 19);
      ctx.fillStyle = p.decor;
      box(ctx, x + 24 + i * 66, 292, 30, 32, [3, 3, 9, 9]);
      ctx.fill();
      ctx.fillRect(x + 37 + i * 66, 270, 4, 26);
    }
  },
  /** Pans on a rail. */
  pans(ctx, x, { p }) {
    box(ctx, x, 150, 270, 10, 5);
    ctx.fill();
    for (const [px, r] of [[45, 40], [138, 30], [220, 36]] as const) {
      ctx.fillStyle = p.decor;
      ctx.fillRect(x + px - 5, 156, 10, 66);
      circle(ctx, x + px, 216 + r, r);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + px, 216 + r, r * 0.68);
    }
  },
  /** Utensils on a rail: ladle, spatula, whisk, spoon. */
  utensils(ctx, x, { p }) {
    box(ctx, x, 180, 230, 10, 5);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + 30 + i * 54, 186, 8, 84);
      const cx = x + 34 + i * 54;
      if (i === 1) {
        box(ctx, cx - 17, 262, 34, 46, 6);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        for (const slot of [-8, 0, 8]) ctx.fillRect(cx + slot - 2, 272, 4, 26);
        ctx.fillStyle = p.decor;
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, 288, i === 2 ? 15 : 20, i === 0 ? 18 : 28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  },
  /** Towels on a rail. */
  towels(ctx, x, { p }) {
    box(ctx, x, 210, 240, 10, 5);
    ctx.fill();
    for (const [tx, tw, th] of [[24, 84, 150], [130, 70, 110]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x + tx, 206, tw, th, [6, 6, 3, 3]);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(x + tx, 206 + th - 34, tw, 8);
      ctx.fillRect(x + tx, 206 + th - 20, tw, 8);
    }
  },
  /** Porthole with a little boat. */
  porthole(ctx, x, { p }) {
    circle(ctx, x + 100, 240, 96);
    ctx.fillStyle = p.decor2;
    circle(ctx, x + 100, 240, 78);
    // The sea runs just under the frame, or there'd be a crack between them.
    const shore = Math.asin(28 / 80);
    ctx.fillStyle = p.decor;
    ctx.beginPath();
    ctx.arc(x + 100, 240, 80, shore, Math.PI - shore);
    ctx.fill();
    polygon(ctx, [[x + 66, 250], [x + 134, 250], [x + 120, 272], [x + 80, 272]]);
    polygon(ctx, [[x + 98, 188], [x + 98, 244], [x + 68, 244]]);
    polygon(ctx, [[x + 104, 200], [x + 104, 244], [x + 126, 244]]);
  },
  /** Two brushes in a cup, and their toothpaste. */
  toothbrushes(ctx, x, { p }) {
    box(ctx, x, 304, 190, 14, 7);
    ctx.fill();
    ctx.lineWidth = 8;
    line(ctx, [[x + 54, 270], [x + 34, 206]]);
    line(ctx, [[x + 64, 270], [x + 82, 196]]);
    ctx.fillRect(x + 21, 200, 13, 24);
    ctx.fillRect(x + 84, 190, 13, 24);
    box(ctx, x + 32, 250, 56, 54, [4, 4, 12, 12]);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x + 32, 268, 56, 9);
    ctx.fillStyle = p.decor;
    polygon(ctx, [[x + 116, 232], [x + 164, 232], [x + 152, 290], [x + 128, 290]]);
    ctx.fillRect(x + 129, 292, 22, 12);
    ctx.fillStyle = p.decor2;
    circle(ctx, x + 140, 256, 9);
  },
  seashells(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 110, 154, 240, () => {
      drawFrame(ctx, x, 180, 220, 130, p);
      // A scallop.
      ctx.beginPath();
      ctx.arc(x + 56, 246, 27, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(x + 62, 272);
      ctx.lineTo(x + 50, 272);
      ctx.fill();
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 3;
      for (const dx of [-15, 0, 15]) line(ctx, [[x + 56 + dx * 0.2, 268], [x + 56 + dx, 226]]);
      // A starfish.
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 12;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        line(ctx, [[x + 118, 248], [x + 118 + Math.cos(a) * 21, 248 + Math.sin(a) * 21]]);
      }
      // A snail's.
      circle(ctx, x + 175, 245, 23);
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) ctx.lineTo(x + 175 + Math.cos(i * 0.55) * (3 + i * 0.72), 245 + Math.sin(i * 0.55) * (3 + i * 0.72));
      ctx.stroke();
    });
  },
  /** Shelf of soap: boxes and bottles. */
  soap(ctx, x, { p }) {
    box(ctx, x, 270, 260, 14, 7);
    ctx.fill();
    for (const [bx, bw, bh, bottle] of [[16, 60, 88, 0], [92, 44, 70, 1], [152, 44, 82, 1], [208, 42, 56, 0]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x + bx, 270 - bh, bw, bh, bottle ? [18, 18, 4, 4] : 4);
      ctx.fill();
      if (bottle) ctx.fillRect(x + bx + bw / 2 - 8, 270 - bh - 14, 16, 18);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + bx + bw / 2, 270 - bh * 0.42, bw * 0.27);
    }
  },
  /** Shirts on a rail. */
  shirts(ctx, x, { p }) {
    box(ctx, x, 130, 270, 10, 5);
    ctx.fill();
    for (const i of [0, 1, 2]) {
      const hx = x + 48 + i * 86;
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 5;
      line(ctx, [[hx, 138], [hx, 158]]);
      ctx.fillStyle = i === 1 ? p.decor2 : p.decor;
      polygon(ctx, [[hx - 16, 158], [hx + 16, 158], [hx + 42, 190], [hx + 28, 206], [hx + 24, 296], [hx - 24, 296], [hx - 28, 206], [hx - 42, 190]]);
      ctx.fillStyle = i === 1 ? p.decor : p.decor2;
      for (const y of [190, 218, 246]) circle(ctx, hx, y, 4);
    }
  },
  /** Folded away on its hook. */
  ironingBoard(ctx, x, { p }) {
    circle(ctx, x + 45, 140, 7);
    ctx.lineWidth = 7;
    line(ctx, [[x + 30, 384], [x + 60, 404]]);
    line(ctx, [[x + 60, 384], [x + 30, 404]]);
    box(ctx, x + 10, 146, 70, 244, [35, 35, 12, 12]);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    box(ctx, x + 19, 156, 52, 224, [26, 26, 6, 6]);
    ctx.fill();
    ctx.fillStyle = p.decor;
    for (let i = 0; i < 9; i++) circle(ctx, x + 32 + (i % 2) * 26, 194 + i * 20, 5);
  },
  /** None of them match. */
  oddSocks(ctx, x, { p }) {
    const low = drawString(ctx, x, 166, 260, 12, p);
    for (let i = 0; i < 4; i++) {
      const sx = x + 38 + i * 60;
      const y = low((sx - x) / 260) - 2;
      const h = 44 + ((i * 3) % 4) * 7;
      ctx.fillStyle = p.decor;
      box(ctx, sx - 12, y, 24, h + 14, [3, 3, 10, 10]);
      ctx.fill();
      box(ctx, sx - 12, y + h - 8, 44, 22, 11);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      if (i === 0) for (const dy of [12, 24, 36]) ctx.fillRect(sx - 12, y + dy, 24, 5);
      else if (i === 1) for (const [dx, dy] of [[-4, 16], [5, 30], [-4, 44], [16, 54]] as const) circle(ctx, sx + dx, y + dy, 4);
      else if (i === 2) ctx.fillRect(sx - 12, y + 8, 24, 10);
      else circle(ctx, sx + 24, y + h + 3, 7);
    }
  },
} satisfies DecorArt;
