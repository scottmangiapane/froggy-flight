import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, line, polygon } from './shapes.ts';
import { FLOOR, type Solid } from './world.ts';

/** Furniture that belongs to one kind of room: piano, speakers, baskets, planters and trunks. */
export function drawRoomSolid(ctx: Ctx, s: Solid, p: Palette, dark: boolean, time: number): void {
  const pale = dark ? p.decor2 : '#fff8e6';
  ctx.fillStyle = p.solid;
  switch (s.kind) {
    case 'piano': {
      // An upright, playing itself.
      box(ctx, s.x, s.y, s.w, s.h, [10, 10, 4, 4]);
      ctx.fill();
      ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.16);
      box(ctx, s.x + 14, s.y + 14, s.w - 28, 38, 5);
      ctx.fill();
      box(ctx, s.x + 24, s.y + 92, s.w - 48, s.h - 100, 5);
      ctx.fill();
      const keys = 16;
      const w = (s.w - 16) / keys;
      for (let i = 0; i < keys; i++) {
        const down = Math.sin(time * 5 + i * 2.7) > 0.86;
        ctx.fillStyle = down ? p.accent : dark ? '#8e98d8' : '#ffffff';
        ctx.fillRect(s.x + 8 + i * w, s.y + 62 + (down ? 3 : 0), w - 2, 23);
      }
      ctx.fillStyle = p.solid;
      for (let i = 1; i < keys; i++) if (i % 7 !== 3 && i % 7 !== 0) ctx.fillRect(s.x + 7 + i * w - 4, s.y + 62, 8, 13);
      break;
    }
    case 'speaker': {
      box(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      // The cones thump along.
      const thump = Math.max(0, Math.sin(time * 9)) ** 4;
      const middle = s.x + s.w / 2;
      const big = s.h > 180;
      const cones = big ? [[s.y + s.h - 62, 42], [s.y + s.h - 148, 34], [s.y + 32, 16]] as const : [[s.y + s.h - 56, 40], [s.y + 22, 12]] as const;
      for (const [y, r] of cones) {
        ctx.fillStyle = p.accent;
        circle(ctx, middle, y, r);
        ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.05 : 0.14);
        circle(ctx, middle, y, r * (0.76 + thump * 0.07));
        ctx.fillStyle = p.accent;
        circle(ctx, middle, y, r * (0.3 + thump * 0.09));
      }
      break;
    }
    case 'basket': {
      // Wicker, heaped with washing that stays below its rim.
      polygon(ctx, [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w - 10, FLOOR], [s.x + 10, FLOOR]]);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p.accent;
      ctx.fillRect(s.x, s.y + 14, s.w, s.h - 22);
      // Woven: strands pass over and under the uprights.
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 3.5;
      for (let row = 0; row * 13 < s.h; row++) {
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) ctx.lineTo(s.x + (i * s.w) / 32, s.y + 22 + row * 13 + Math.sin((i * Math.PI) / 4 + row * Math.PI) * 3.5);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 4, s.y, s.w + 8, 14, 7);
      ctx.fill();
      break;
    }
    case 'planter': {
      // A raised bed of vegetables, tops and all, inside its outline.
      box(ctx, s.x, s.y + 6, s.w, s.h - 6, 5);
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (let y = s.y + 34; y < FLOOR - 12; y += 24) {
        box(ctx, s.x + 7, y, s.w - 14, Math.min(19, FLOOR - 6 - y), 3);
        ctx.fill();
      }
      ctx.fillStyle = dark ? '#0f0f24' : '#6b4226';
      ctx.fillRect(s.x + 6, s.y + 14, s.w - 12, 15);
      const crop = (dark ? ['#3a3a5e', '#3a3a5e', '#3a3a5e', '#3a3a5e'] : ['#ff8c42', '#e63946', '#9b5de5', '#f6e7cb'])[s.look! % 4]!;
      for (let i = 0; i < 4; i++) {
        const x = s.x + 17 + i * 23;
        ctx.strokeStyle = dark ? '#24423a' : '#3f9b57';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        const sway = Math.sin(time * 1.8 + i + s.x) * 2;
        for (const lean of [-7, 0, 7]) line(ctx, [[x, s.y + 13], [x + lean + sway, s.y + 1 + Math.abs(lean) * 0.4]]);
        ctx.fillStyle = crop;
        circle(ctx, x, s.y + 17, 8);
      }
      break;
    }
    case 'trunk': {
      box(ctx, s.x, s.y, s.w, s.h, [16, 16, 4, 4]);
      ctx.fill();
      ctx.fillStyle = s.look! % 2 ? p.accent : blend(p.accent, p.solid, 0.35);
      box(ctx, s.x + 6, s.y + 6, s.w - 12, 22, [11, 11, 2, 2]);
      ctx.fill();
      box(ctx, s.x + 6, s.y + 33, s.w - 12, s.h - 39, 3);
      ctx.fill();
      ctx.fillStyle = p.solid;
      for (const x of [s.x + 24, s.x + s.w - 34]) ctx.fillRect(x, s.y, 10, s.h);
      ctx.fillStyle = dark ? '#8e98d8' : '#ffd166';
      box(ctx, s.x + s.w / 2 - 9, s.y + 22, 18, 21, 4);
      ctx.fill();
      ctx.fillStyle = p.solid;
      circle(ctx, s.x + s.w / 2, s.y + 32, 3);
      // Stickers from its travels.
      ctx.fillStyle = pale;
      if (s.look! % 3 === 0) circle(ctx, s.x + s.w - 52, s.y + s.h - 24, 10);
      else polygon(ctx, [[s.x + 44, s.y + s.h - 13], [s.x + 56, s.y + s.h - 35], [s.x + 68, s.y + s.h - 13]]);
      break;
    }
    default:
  }
}

/** Pale things on the walls of the newer rooms. */
export function drawRoomDecor(ctx: Ctx, x: number, kind: number, p: Palette, dark: boolean, time: number): void {
  ctx.fillStyle = p.decor;
  ctx.strokeStyle = p.decor;
  ctx.lineCap = 'round';
  switch (kind) {
    case 18: // A rainbow between two clouds.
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
      break;
    case 19: { // Hot-air balloon, drifting a little.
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
      break;
    }
    case 20: // Giraffe height chart.
      box(ctx, x + 60, 250, 40, FLOOR - 250, 12);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 62, 238, 50, 25, 0.12, 0, Math.PI * 2);
      ctx.fill();
      polygon(ctx, [[x + 84, 226], [x + 122, 206], [x + 104, 240]]);
      ctx.lineWidth = 7;
      line(ctx, [[x + 70, 220], [x + 66, 194]]);
      line(ctx, [[x + 86, 220], [x + 88, 194]]);
      circle(ctx, x + 66, 192, 7);
      circle(ctx, x + 88, 192, 7);
      ctx.fillStyle = p.decor2;
      circle(ctx, x + 56, 230, 6);
      for (let i = 0; i < 9; i++) {
        circle(ctx, x + (i % 2 ? 72 : 88), 286 + i * 42, 9);
        ctx.fillRect(x + 108, 296 + i * 42, i % 2 ? 16 : 28, 5);
      }
      break;
    case 21: { // Guitars.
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
      break;
    }
    case 22: // Gold records.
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
      break;
    case 23: // A ribbon of music.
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
      break;
    case 24: // Shelf of soap: boxes and bottles.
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
      break;
    case 25: // Shirts on a rail.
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
      break;
    case 26: // Hanging baskets of flowers.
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
      break;
    case 27: // Sunflowers, standing tall.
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
      break;
    case 28: // Tools hung in a row: spade, fork, watering can.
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
      break;
    case 29: { // Round window, with the storm outside and a web in it.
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
      break;
    }
    case 30: { // Something large under a dust sheet. It has feet. It also, now and then, breathes.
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
      break;
    }
    case 31: // A portrait whose eyes move.
      box(ctx, x + 20, 110, 150, 190, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.beginPath();
      ctx.ellipse(x + 95, 205, 56, 76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.decor;
      circle(ctx, x + 95, 186, 30);
      box(ctx, x + 57, 218, 76, 54, [30, 30, 0, 0]);
      ctx.fill();
      box(ctx, x + 68, 146, 54, 20, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      for (const ex of [84, 106]) circle(ctx, x + ex, 184, 7);
      ctx.fillStyle = blend(p.decor, dark ? '#000000' : p.floor, 0.4);
      for (const ex of [84, 106]) circle(ctx, x + ex + Math.sin(time * 0.7) * 3.5, 184, 3.5);
      break;
    default: // A rocking horse, still rocking.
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
  }
}
