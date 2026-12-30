import type { Decor } from './backdrop.ts';
import { FROG } from './draw-frog.ts';
import { drawFrame, hang, drawWallArt } from './draw-wall-art.ts';
import { drawReflection } from './draw-windows.ts';
import { blend, type Palette } from './palettes.ts';
import type { Scene } from './scene.ts';
import { box, circle, type Ctx, curve, drawGlow, FONT, line, oval, type Point, polygon } from './shapes.ts';
import { FLOOR } from './world.ts';

/** The pale things on walls, which can never be hit. */

export function drawDecor(ctx: Ctx, x: number, kind: Decor, p: Palette, dark: boolean, scene: Scene): void {
  const { time } = scene;
  ctx.fillStyle = p.decor;
  switch (kind) {
    case 'sunPainting': // A little house in the hills.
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
      break;
    case 'pictures': // Pictures.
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
      break;
    case 'clock': // Clock.
      circle(ctx, x + 80, 230, 62);
      ctx.strokeStyle = p.decor2;
      ctx.lineCap = 'butt';
      ctx.lineWidth = 5;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) line(ctx, [[x + 80 + dx * 45, 230 + dy * 45], [x + 80 + dx * 54, 230 + dy * 54]]);
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      line(ctx, [[x + 80, 198], [x + 80, 230], [x + 102, 244]]);
      break;
    case 'paintTins': // Shelf of paint tins.
      box(ctx, x, 300, 260, 14, 7);
      ctx.fill();
      for (const [cx, cw, ch] of [[18, 62, 74], [96, 48, 52], [160, 74, 96]] as const) {
        ctx.fillStyle = p.decor;
        box(ctx, x + cx, 300 - ch, cw, ch, 6);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(x + cx, 300 - ch * 0.68, cw, ch * 0.36);
      }
      break;
    case 'pans': // Pans on a rail.
      box(ctx, x, 150, 270, 10, 5);
      ctx.fill();
      for (const [px, r] of [[45, 40], [138, 30], [220, 36]] as const) {
        ctx.fillStyle = p.decor;
        ctx.fillRect(x + px - 5, 156, 10, 66);
        circle(ctx, x + px, 216 + r, r);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + px, 216 + r, r * 0.68);
      }
      break;
    case 'moonPainting': // Painting of the moon and stars.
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
      break;
    case 'plates': // Plates on a rack, and mugs hanging below.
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
      break;
    case 'utensils': // Utensils on a rail: ladle, spatula, whisk, spoon.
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
      break;
    case 'towels': // Towels on a rail.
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
      break;
    case 'porthole': { // Porthole with a little boat.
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
      break;
    }
    case 'whiteboard': // Whiteboard with a rising chart.
      box(ctx, x, 150, 290, 190, 10);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 11, 161, 268, 168, 5);
      ctx.fill();
      ctx.fillStyle = p.decor;
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 32 + i * 30, 300 - i * 24, 20, 14 + i * 24);
      ctx.strokeStyle = p.decor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      line(ctx, [[x + 178, 200], [x + 252, 200]]);
      line(ctx, [[x + 178, 226], [x + 232, 226]]);
      circle(ctx, x + 216, 280, 26);
      break;
    case 'bookshelves': { // Shelves of books, almost to the ceiling.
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
      break;
    }
    case 'fireplace': { // A lit fireplace, with somebody's portrait over it.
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
      break;
    }
    case 'dumbbells': // Dumbbells on a rack.
      for (const y of [230, 310]) {
        ctx.fillStyle = p.decor;
        box(ctx, x, y, 260, 12, 6);
        ctx.fill();
        for (const dx of [20, 104, 188]) {
          ctx.fillStyle = p.decor;
          ctx.fillRect(x + dx + 8, y - 26, 38, 9);
          ctx.fillStyle = p.decor2;
          for (const end of [0, 38]) {
            box(ctx, x + dx + end, y - 42, 16, 40, 5);
            ctx.fill();
          }
        }
      }
      break;
    case 'gymMirror': // Mirror.
      box(ctx, x, 130, 300, 330, 14);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 12, 142, 276, 306, 6);
      ctx.fill();
      ctx.fillStyle = p.wall;
      polygon(ctx, [[x + 60, 420], [x + 190, 170], [x + 222, 170], [x + 92, 420]]);
      polygon(ctx, [[x + 112, 420], [x + 242, 170], [x + 254, 170], [x + 124, 420]]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 12, 142, 276, 306);
      ctx.clip();
      drawReflection(ctx, scene, x + 12, 142, 276, 306);
      ctx.restore();
      break;
    case 'saws': // Hung up by their handles, next to a clamp.
      ctx.fillStyle = p.decor;
      box(ctx, x, 170, 250, 13, 6);
      ctx.fill();
      for (const [dx, long] of [[14, 118], [92, 96]] as const) {
        ctx.fillStyle = p.decor2;
        polygon(ctx, [[x + dx + 2, 218], [x + dx + 50, 218], [x + dx + 32, 218 + long], [x + dx + 14, 218 + long]]);
        ctx.fillStyle = p.decor;
        box(ctx, x + dx, 180, 52, 46, 15);
        ctx.fill();
        ctx.fillStyle = p.wall;
        box(ctx, x + dx + 15, 193, 22, 19, 8);
        ctx.fill();
      }
      ctx.fillStyle = p.decor;
      box(ctx, x + 190, 176, 11, 150, 4);
      ctx.fill();
      box(ctx, x + 190, 194, 52, 15, 5);
      ctx.fill();
      box(ctx, x + 190, 278, 52, 15, 5);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 226, 262, 11, 52, 5);
      ctx.fill();
      break;
    case 'arch':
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
      break;
    case 'lostFrog': { // LOST: one frog. Somebody has torn off a phone number or two.
      const paper = blend(p.decor2, '#ffffff', dark ? 0.12 : 0.6);
      const ink = blend(p.decor, dark ? '#0a0d22' : '#1b1b2f', 0.3);
      const skin = blend(FROG, p.decor2, dark ? 0.72 : 0.4);
      const middle = x + 68;
      ctx.save();
      ctx.translate(middle, 150);
      ctx.rotate(-0.035);
      ctx.translate(-middle, -150);
      ctx.fillStyle = paper;
      ctx.fillRect(x + 4, 156, 128, 146);
      // Strips to tear off, along the bottom.
      for (const i of [0, 1, 3, 4]) {
        ctx.fillStyle = paper;
        ctx.fillRect(x + 4 + i * 26, 302, 24, 28);
        ctx.fillStyle = p.decor;
        for (const dx of [7, 14]) ctx.fillRect(x + 4 + i * 26 + dx, 307, 3, 18);
      }
      ctx.fillStyle = p.decor;
      ctx.fillRect(middle - 19, 149, 38, 14);
      ctx.fillStyle = ink;
      ctx.font = `900 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOST', middle, 184);
      ctx.fillStyle = skin;
      oval(ctx, middle, 258, 41, 28);
      for (const dx of [-20, 20]) circle(ctx, middle + dx, 233, 16);
      ctx.fillStyle = paper;
      for (const dx of [-20, 20]) circle(ctx, middle + dx, 232, 10.5);
      ctx.fillStyle = ink;
      for (const dx of [-20, 20]) circle(ctx, middle + dx + 1, 233, 5.5);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      curve(ctx, [middle - 20, 261], [middle, 276], [middle + 20, 261]);
      ctx.restore();
      break;
    }
    default:
      drawRoomDecor(ctx, x, kind, p, dark, scene);
  }
}

/** Pale things on the walls of the newer rooms. */
export function drawRoomDecor(ctx: Ctx, x: number, kind: Decor, p: Palette, dark: boolean, scene: Scene): void {
  const { time } = scene;
  ctx.fillStyle = p.decor;
  ctx.strokeStyle = p.decor;
  ctx.lineCap = 'round';
  switch (kind) {
    case 'rainbow': // A rainbow between two clouds.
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
    case 'balloon': { // Hot-air balloon, drifting a little.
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
    case 'giraffe': // Giraffe height chart.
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
    case 'guitars': { // Guitars.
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
    case 'goldRecords': // Gold records.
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
    case 'ribbonOfMusic': // A ribbon of music.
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
    case 'soap': // Shelf of soap: boxes and bottles.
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
    case 'shirts': // Shirts on a rail.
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
    case 'hangingBaskets': // Hanging baskets of flowers.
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
    case 'sunflowers': // Sunflowers, standing tall.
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
    case 'tools': // Tools hung in a row: spade, fork, watering can.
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
    case 'roundWindow': { // Round window, with the storm outside and a web in it.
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
    case 'dustSheet': { // Something large under a dust sheet. It has feet. It also, now and then, breathes.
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
    case 'portrait': // A portrait whose eyes move.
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
      break;
    case 'rockingHorse': // A rocking horse, still rocking.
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
    default:
      drawWallArt(ctx, x, kind, p, dark, scene);
  }
}
