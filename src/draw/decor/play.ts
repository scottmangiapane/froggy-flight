import { FLOOR } from '../../world/space.ts';
import { blend } from '../palettes.ts';
import { box, circle, line, oval, type Point, polygon } from '../shapes.ts';
import { type DecorArt, drawString, hang } from './kit.ts';

/** Wall art for playrooms, music rooms, greenhouses and attics. */

export const PLAY_DECOR = {
  /** A rainbow between two clouds. */
  rainbow(ctx, x, { p }) {
    ctx.lineCap = 'butt';
    for (const [i, r] of [118, 94, 70].entries()) {
      ctx.strokeStyle = i % 2 ? p.decor2 : p.decor;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.arc(x + 140, 285, r, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = p.decor2;
    for (const cx of [46, 234]) for (const [dx, dy, r] of [[-28, 6, 20], [0, -6, 28], [28, 6, 20]] as const) circle(ctx, x + cx + dx, 288 + dy, r);
  },
  /** Hot-air balloon, drifting a little. */
  balloon(ctx, x, { p, time }) {
    const y = 200 + Math.sin(time * 0.6) * 5;
    circle(ctx, x + 100, y, 74);
    polygon(ctx, [[x + 34, y + 34], [x + 166, y + 34], [x + 118, y + 104], [x + 82, y + 104]]);
    ctx.fillStyle = p.decor2;
    ctx.beginPath();
    ctx.ellipse(x + 100, y, 28, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [[x + 80, y + 50], [x + 120, y + 50], [x + 107, y + 104], [x + 93, y + 104]]);
    ctx.fillStyle = p.decor;
    box(ctx, x + 80, y + 116, 40, 30, [3, 3, 9, 9]);
    ctx.fill();
  },
  /** Giraffe height chart. */
  giraffe(ctx, x, { p }) {
    box(ctx, x + 60, 276, 40, FLOOR - 276, 12);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 62, 264, 50, 25, 0.12, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [[x + 84, 252], [x + 122, 232], [x + 104, 266]]);
    ctx.lineWidth = 7;
    line(ctx, [[x + 70, 246], [x + 66, 220]]);
    line(ctx, [[x + 86, 246], [x + 88, 220]]);
    circle(ctx, x + 66, 218, 7);
    circle(ctx, x + 88, 218, 7);
    ctx.fillStyle = p.decor2;
    circle(ctx, x + 56, 256, 6);
    for (let i = 0; i < 9; i++) {
      circle(ctx, x + (i % 2 ? 72 : 88), 286 + i * 42, 9);
      ctx.fillRect(x + 108, 296 + i * 42, i % 2 ? 16 : 28, 5);
    }
  },
  guitars(ctx, x, { p }) {
    for (const [i, gx] of [60, 190].entries()) {
      ctx.fillStyle = p.decor;
      ctx.fillRect(x + gx - 7, 120, 14, 130);
      box(ctx, x + gx - 14, 96, 28, 36, 6);
      ctx.fill();
      circle(ctx, x + gx, 262, i ? 34 : 38);
      circle(ctx, x + gx, 318, i ? 44 : 50);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + gx, 276, 15);
      ctx.fillRect(x + gx - 20, 326, 40, 8);
    }
  },
  goldRecords(ctx, x, { p }) {
    for (const [dx, dy] of [[0, 120], [150, 190]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x + dx, dy, 128, 128, 8);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      circle(ctx, x + dx + 64, dy + 64, 52);
      ctx.fillStyle = p.decor;
      circle(ctx, x + dx + 64, dy + 64, 20);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + dx + 64, dy + 64, 5);
    }
  },
  /** A ribbon of music. */
  ribbonOfMusic(ctx, x, { p, dark }) {
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) ctx.lineTo(x + k * 26, 190 + i * 19 + Math.sin(k * 0.55) * 24);
      ctx.stroke();
    }
    for (const [k, i, pair] of [[2, 3, 1], [5, 1, 0], [7.5, 3, 1]] as const) {
      const [nx, ny] = [x + k * 26, 190 + i * 19 + Math.sin(k * 0.55) * 24];
      ctx.fillStyle = ctx.strokeStyle = blend(p.decor, dark ? '#000000' : p.floor, 0.18);
      ctx.lineWidth = 7;
      circle(ctx, nx, ny, 12);
      line(ctx, [[nx + 10, ny], [nx + 10, ny - 62]]);
      if (pair) {
        circle(ctx, nx + 44, ny - 6, 12);
        line(ctx, [[nx + 10, ny - 62], [nx + 54, ny - 68], [nx + 54, ny - 6]]);
      }
      ctx.strokeStyle = p.decor;
    }
  },
  /** Hanging baskets of flowers. */
  hangingBaskets(ctx, x, { p, time }) {
    for (const [hx, hy] of [[50, 210], [190, 170]] as const) {
      const sway = Math.sin(time * 0.9 + hx) * 3;
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 4;
      for (const side of [-1, 1]) line(ctx, [[x + hx, 60], [x + hx + side * 40 + sway, hy]]);
      ctx.beginPath();
      ctx.arc(x + hx + sway, hy, 46, 0, Math.PI);
      ctx.fill();
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 ? p.decor : p.wall;
        circle(ctx, x + hx + i * 19 + sway, hy - 8 - (i % 2 ? 9 : 0), 16);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + hx + i * 19 + sway, hy - 8 - (i % 2 ? 9 : 0), 5);
      }
      ctx.fillStyle = p.decor;
    }
  },
  /** Sunflowers, standing tall. */
  sunflowers(ctx, x, { p, time }) {
    for (const [sx, h, r] of [[40, 300, 36], [122, 360, 44], [204, 270, 32]] as const) {
      const sway = Math.sin(time * 0.8 + sx) * 6;
      const y = FLOOR - h;
      ctx.strokeStyle = ctx.fillStyle = p.decor;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(x + sx, FLOOR);
      ctx.quadraticCurveTo(x + sx, FLOOR - h * 0.5, x + sx + sway, y);
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + sx + side * 24, FLOOR - h * 0.4 + side * 16, 26, 10, side * -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 10; i++) circle(ctx, x + sx + sway + Math.cos(i * 0.628) * r, y + Math.sin(i * 0.628) * r, r * 0.36);
      circle(ctx, x + sx + sway, y, r);
      ctx.fillStyle = p.wall;
      circle(ctx, x + sx + sway, y, r * 0.62);
    }
  },
  /** Tools hung in a row: spade, fork, watering can. */
  tools(ctx, x) {
    box(ctx, x, 170, 280, 12, 6);
    ctx.fill();
    for (const tx of [40, 110]) ctx.fillRect(x + tx - 5, 176, 10, 84);
    box(ctx, x + 18, 250, 44, 64, [6, 6, 22, 22]);
    ctx.fill();
    ctx.fillRect(x + 88, 254, 44, 9);
    for (const dx of [88, 106, 124]) ctx.fillRect(x + dx, 254, 8, 58);
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x + 214, 218, 30, Math.PI, 0);
    ctx.stroke();
    box(ctx, x + 180, 218, 68, 74, 8);
    ctx.fill();
    line(ctx, [[x + 246, 276], [x + 280, 226]]);
  },
  /** Pegged up to dry: a flower, a carrot and a pea pod. */
  seedPackets(ctx, x, { p }) {
    const low = drawString(ctx, x, 164, 250, 10, p);
    for (let i = 0; i < 3; i++) {
      const px = x + 45 + i * 80;
      const y = low((px - x) / 250) - 4;
      ctx.fillStyle = p.decor;
      box(ctx, px - 28, y, 56, 78, 4);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(px - 21, y + 18, 42, 52);
      ctx.fillStyle = ctx.strokeStyle = p.decor;
      const middle = y + 44;
      if (i === 0) {
        for (let k = 0; k < 6; k++) circle(ctx, px + Math.cos(k * 1.047) * 10, middle + Math.sin(k * 1.047) * 10, 6.5);
        ctx.fillStyle = p.decor2;
        circle(ctx, px, middle, 5);
      } else if (i === 1) {
        polygon(ctx, [[px - 10, middle - 7], [px + 10, middle - 7], [px, middle + 21]]);
        ctx.lineWidth = 4;
        for (const dx of [-7, 0, 7]) line(ctx, [[px, middle - 7], [px + dx, middle - 20]]);
      } else {
        oval(ctx, px, middle, 21, 10, -0.6);
        ctx.fillStyle = p.decor2;
        for (const k of [-1, 0, 1]) circle(ctx, px + k * 9, middle - k * 6, 3.6);
      }
    }
  },
  /** Climbing a trellis. */
  ivy(ctx, x, { p, dark }) {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 7;
    for (const dx of [20, 75, 130]) line(ctx, [[x + dx, 300], [x + dx, FLOOR]]);
    for (const y of [336, 420, 504, 588]) line(ctx, [[x + 4, y], [x + 146, y]]);
    const at = (u: number): Point => [x + 75 + Math.sin(u * 7.5) * 44, FLOOR - u * 350];
    ctx.strokeStyle = ctx.fillStyle = blend(dark ? '#245043' : '#4f9d69', p.decor2, 0.4);
    ctx.lineWidth = 5;
    line(ctx, Array.from({ length: 25 }, (_, i) => at(i / 24)));
    // Pointed leaves to either side, smaller towards the top.
    for (let i = 0; i < 15; i++) {
      const u = 0.03 + i / 15;
      const [lx, y] = at(Math.min(1, u));
      const side = i % 2 ? 1 : -1;
      const r = 31 - u * 12;
      polygon(ctx, [
        [lx, y], [lx + side * r * 0.35, y - r * 0.55], [lx + side * r * 0.62, y - r * 0.3], [lx + side * r * 1.1, y - r * 0.35],
        [lx + side * r * 0.72, y + r * 0.12], [lx + side * r * 0.68, y + r * 0.5], [lx + side * r * 0.3, y + r * 0.28],
      ]);
    }
  },
  /** Round window, with the storm outside and a web in it. */
  roundWindow(ctx, x, { p, time }) {
    circle(ctx, x + 110, 220, 92);
    const sky = blend(p.decor, '#3a4a78', 0.85);
    ctx.fillStyle = sky;
    circle(ctx, x + 110, 220, 78);
    ctx.fillStyle = blend(sky, '#1d2647', 0.35);
    for (const [dx, dy, r] of [[-34, -32, 27], [0, -45, 30], [35, -31, 26], [8, -24, 24]] as const) circle(ctx, x + 110 + dx, 220 + dy, r);
    // Each streak stops at the edge of the glass, which saves a clip.
    ctx.strokeStyle = blend(sky, '#ffffff', 0.4);
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const dx = -62 + i * 14;
      const half = Math.sqrt(76 ** 2 - (Math.abs(dx) + 6) ** 2);
      const dy = -half + ((time * 1.5 + i * 0.381) % 1) * Math.max(0, half * 2 - 18);
      line(ctx, [[x + 107 + dx, 220 + dy], [x + 113 + dx, 238 + dy]]);
    }
    ctx.strokeStyle = p.decor;
    ctx.fillStyle = p.decor;
    ctx.fillRect(x + 105, 140, 10, 160);
    ctx.fillRect(x + 30, 215, 160, 10);
    ctx.lineWidth = 2.5;
    for (const r of [22, 40, 58]) {
      ctx.beginPath();
      ctx.arc(x + 105, 225, r, Math.PI / 2, Math.PI);
      ctx.stroke();
    }
    line(ctx, [[x + 105, 225], [x + 60, 270]]);
  },
  /** Something large under a dust sheet. It has feet. It also, now and then, breathes. */
  dustSheet(ctx, x, { p, time }) {
    const breath = Math.sin(time * 0.9) * 4;
    ctx.fillRect(x + 34, FLOOR - 26, 14, 26);
    ctx.fillRect(x + 206, FLOOR - 26, 14, 26);
    ctx.fillStyle = p.decor2;
    ctx.beginPath();
    ctx.moveTo(x + 6, FLOOR - 16);
    ctx.bezierCurveTo(x + 26, FLOOR - 130, x + 30, FLOOR - 220 - breath, x + 88, FLOOR - 212 - breath);
    ctx.bezierCurveTo(x + 122, FLOOR - 206, x + 120, FLOOR - 150, x + 168, FLOOR - 146);
    ctx.bezierCurveTo(x + 226, FLOOR - 142, x + 226, FLOOR - 70, x + 248, FLOOR - 16);
    for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(x + 228 - i * 40, FLOOR - (i % 2 ? 26 : 6), x + 208 - i * 40.4, FLOOR - 16);
    ctx.fill();
    ctx.lineWidth = 6;
    line(ctx, [[x + 74, FLOOR - 168], [x + 56, FLOOR - 50]]);
    line(ctx, [[x + 180, FLOOR - 114], [x + 194, FLOOR - 46]]);
  },
  /** A portrait whose eyes move. */
  portrait(ctx, x, { p, dark, time, scene }) {
    hang(ctx, scene, x + 95, 110, 205, () => {
      box(ctx, x + 20, 110, 150, 190, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.beginPath();
      ctx.ellipse(x + 95, 205, 56, 76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.decor;
      circle(ctx, x + 95, 186, 30);
      box(ctx, x + 57, 218, 76, 65, [30, 30, 0, 0]);
      ctx.fill();
      box(ctx, x + 68, 146, 54, 20, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      for (const ex of [84, 106]) circle(ctx, x + ex, 184, 7);
      ctx.fillStyle = blend(p.decor, dark ? '#000000' : p.floor, 0.4);
      for (const ex of [84, 106]) circle(ctx, x + ex + Math.sin(time * 0.7) * 3.5, 184, 3.5);
    });
  },
  /** A rocking horse, still rocking. */
  rockingHorse(ctx, x, { p, time }) {
    ctx.save();
    ctx.translate(x + 120, FLOOR);
    ctx.rotate(Math.sin(time * 1.7) * 0.07);
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(0, -330, 324, Math.PI * 0.36, Math.PI * 0.64);
    ctx.stroke();
    for (const [a, b] of [[-54, -70], [48, 66]] as const) line(ctx, [[a, -100], [b, -20]]);
    box(ctx, -72, -146, 136, 56, 28);
    ctx.fill();
    polygon(ctx, [[-70, -110], [-90, -196], [-52, -206], [-26, -136]]);
    ctx.beginPath();
    ctx.ellipse(-92, -196, 32, 18, -0.45, 0, Math.PI * 2);
    ctx.fill();
    polygon(ctx, [[-74, -206], [-66, -232], [-56, -206]]);
    line(ctx, [[62, -128], [86, -92]]);
    ctx.fillStyle = p.decor2;
    circle(ctx, -90, -200, 4);
    box(ctx, -20, -150, 46, 34, [4, 4, 14, 14]);
    ctx.fill();
    ctx.restore();
  },
} satisfies DecorArt;
