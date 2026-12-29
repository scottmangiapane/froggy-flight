import { type Decor, DROP } from './backdrop.ts';
import { clamp01 } from './maths.ts';
import { blend, type Palette } from './palettes.ts';
import { crookedness, type Scene } from './scene.ts';
import { box, circle, type Ctx, curve, line, oval, type Point, polygon } from './shapes.ts';
import { FLOOR } from './world.ts';

/** More of the pale things on walls: pictures, posters and whatever's been hung up. */

/** An empty picture frame, hung from a nail so that it can't be taken for a window. Leaves the paint set to p.decor. */
export function drawFrame(ctx: Ctx, x: number, y: number, w: number, h: number, p: Palette): void {
  ctx.strokeStyle = p.decor;
  ctx.lineCap = 'butt';
  ctx.lineWidth = 4;
  line(ctx, [[x + w * 0.25, y + 2], [x + w / 2, y - 26], [x + w * 0.75, y + 2]]);
  ctx.fillStyle = p.decor;
  circle(ctx, x + w / 2, y - 26, 5);
  box(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = p.decor2;
  box(ctx, x + 9, y + 9, w - 18, h - 18, 3);
  ctx.fill();
  ctx.fillStyle = p.decor;
}

/** Draws something hanging from (x, nail), as crooked as the plane has left it. Middle is how far down its middle is. */
export function hang(ctx: Ctx, scene: Scene, x: number, nail: number, middle: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, nail);
  ctx.rotate(crookedness(scene, x, middle + DROP));
  ctx.translate(-x, -nail);
  draw();
  ctx.restore();
}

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

/** A string between two nails, for things to hang from. Returns how low it is at each fraction of the way. */
function drawString(ctx: Ctx, x: number, y: number, w: number, sag: number, p: Palette): (u: number) => number {
  ctx.strokeStyle = ctx.fillStyle = p.decor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'butt';
  curve(ctx, [x, y], [x + w / 2, y + sag * 2], [x + w, y]);
  for (const nail of [x, x + w]) circle(ctx, nail, y, 5);
  return (u) => y + 4 * sag * u * (1 - u);
}

export function drawWallArt(ctx: Ctx, x: number, kind: Decor, p: Palette, dark: boolean, scene: Scene): void {
  ctx.fillStyle = ctx.strokeStyle = p.decor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'medals': // Medals on a rail.
      box(ctx, x, 165, 240, 10, 5);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const mx = x + 33 + i * 58;
        const y = 244 + (i % 2) * 16;
        ctx.fillStyle = p.decor;
        polygon(ctx, [[mx - 17, 175], [mx - 5, 175], [mx + 6, y - 14], [mx - 6, y - 14]]);
        polygon(ctx, [[mx + 17, 175], [mx + 5, 175], [mx - 6, y - 14], [mx + 6, y - 14]]);
        ctx.fillStyle = p.wall;
        circle(ctx, mx, y, 26);
        ctx.fillStyle = p.decor;
        circle(ctx, mx, y, 22);
        ctx.fillStyle = p.decor2;
        polygon(ctx, Array.from({ length: 10 }, (_, k): Point => {
          const r = k % 2 ? 5.5 : 13;
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          return [mx + Math.cos(a) * r, y + Math.sin(a) * r];
        }));
      }
      break;
    case 'pushUps': // How to do a push-up, for frogs: up, then down.
      box(ctx, x, 150, 200, 190, 6);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x + 8, 158, 184, 84, 3);
      ctx.fill();
      box(ctx, x + 8, 248, 184, 84, 3);
      ctx.fill();
      for (const [ground, height] of [[230, 34], [320, 13]] as const) {
        const [sx, sy] = [x + 128, ground - height];
        ctx.fillStyle = ctx.strokeStyle = p.decor;
        ctx.fillRect(x + 22, ground, 156, 4);
        // Up on its toes, heels behind, then a straight back. Paler than the arm, to set that off.
        ctx.strokeStyle = blend(p.decor, p.decor2, 0.38);
        ctx.lineWidth = 9;
        line(ctx, [[x + 74, ground - 8 - height * 0.5], [x + 30, ground - 19], [x + 37, ground - 5], [x + 46, ground - 4]]);
        ctx.lineWidth = 24;
        line(ctx, [[x + 78, ground - 8 - height * 0.55], [sx - 4, sy - 4]]);
        // From the shoulder, by the neck, to a hand right below it. On the way down the elbow goes up behind.
        const arm: Point[] = height > 20
          ? [[sx - 2, sy], [sx, ground - 4], [sx + 11, ground - 4]]
          : [[sx - 3, sy - 5], [sx - 27, sy - 22], [sx - 14, ground - 4], [sx - 2, ground - 4]];
        ctx.strokeStyle = p.decor;
        ctx.lineWidth = 9;
        line(ctx, arm);
        oval(ctx, sx + 20, sy - 14, 20, 14);
        circle(ctx, sx + 20, sy - 27, 8.5);
        ctx.fillStyle = ctx.strokeStyle = p.decor2;
        circle(ctx, sx + 22, sy - 28, 4);
        ctx.lineWidth = 3;
        curve(ctx, [sx + 20, sy - 10], [sx + 29, sy - 7], [sx + 36, sy - 14]);
      }
      // Arrows: up, and down.
      ctx.fillStyle = p.decor;
      polygon(ctx, [[x + 34, 172], [x + 46, 188], [x + 22, 188]]);
      ctx.fillRect(x + 30, 187, 8, 14);
      polygon(ctx, [[x + 34, 292], [x + 46, 276], [x + 22, 276]]);
      ctx.fillRect(x + 30, 263, 8, 14);
      break;
    case 'pegboard': // Everything has its place, but somebody hasn't put the spanner back.
      box(ctx, x, 160, 280, 170, 8);
      ctx.fill();
      ctx.fillStyle = blend(p.decor, p.decor2, 0.45);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) circle(ctx, x + 21 + i * 34, 182 + row * 42, 3);
      ctx.fillStyle = p.decor2;
      // Hammer.
      box(ctx, x + 47, 204, 10, 104, 5);
      ctx.fill();
      box(ctx, x + 26, 184, 52, 24, 5);
      ctx.fill();
      // Saw.
      polygon(ctx, [[x + 178, 196], [x + 258, 214], [x + 258, 232], [x + 178, 246]]);
      box(ctx, x + 154, 190, 32, 62, 10);
      ctx.fill();
      // Where the spanner goes.
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      box(ctx, x + 112, 212, 14, 74, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 119, 200, 15, Math.PI * 0.72, Math.PI * 2.28);
      ctx.stroke();
      ctx.setLineDash([]);
      // Tape measure.
      ctx.fillStyle = p.decor2;
      box(ctx, x + 176, 272, 42, 38, 10);
      ctx.fill();
      ctx.fillRect(x + 210, 302, 34, 8);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 197, 291, 10);
      break;
    case 'blueprint': // Plans for a paper plane.
      box(ctx, x, 170, 220, 150, 4);
      ctx.fill();
      ctx.strokeStyle = ctx.fillStyle = p.decor2;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 10, 180, 200, 130);
      ctx.lineWidth = 4.5;
      line(ctx, [[x + 184, 236], [x + 52, 200], [x + 80, 240], [x + 184, 236], [x + 66, 272], [x + 80, 240]]);
      // How long it is.
      ctx.lineWidth = 3;
      line(ctx, [[x + 52, 292], [x + 184, 292]]);
      for (const at of [52, 184]) line(ctx, [[x + at, 286], [x + at, 298]]);
      break;
    case 'toothbrushes': // Two brushes in a cup, and their toothpaste.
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
      break;
    case 'seashells':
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
      break;
    case 'ironingBoard': // Folded away on its hook.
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
      break;
    case 'oddSocks': { // None of them match.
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
      break;
    }
    case 'treasureMap': // An old map, with somewhere to go.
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
      break;
    case 'butterflies':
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
      break;
    case 'seedPackets': { // Pegged up to dry: a flower, a carrot and a pea pod.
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
      break;
    }
    case 'ivy': { // Climbing a trellis.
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
      break;
    }
    case 'frogFamily': // Sitting for their portrait.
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
      break;
    case 'catPainting': { // Very dignified. Its eyes follow you.
      const look = (clamp01((scene.run.plane.x - x - 80) / 600 + 0.5) - 0.5) * 8;
      hang(ctx, scene, x + 80, 119, 245, () => {
        drawFrame(ctx, x, 145, 160, 200, p);
        polygon(ctx, [[x + 28, 334], [x + 42, 286], [x + 118, 286], [x + 132, 334]]);
        // A ruff.
        ctx.fillStyle = blend(p.decor2, p.decor, 0.45);
        for (let i = 0; i < 7; i++) circle(ctx, x + 44 + i * 12, 283 + Math.sin((i / 6) * Math.PI) * 9, 11);
        ctx.fillStyle = p.decor;
        for (const side of [-1, 1]) polygon(ctx, [[x + 80 + side * 37, 238], [x + 80 + side * 35, 188], [x + 80 + side * 8, 212]]);
        oval(ctx, x + 80, 242, 39, 34);
        ctx.fillStyle = p.decor2;
        for (const side of [-1, 1]) oval(ctx, x + 80 + side * 16, 236, 10, 8);
        polygon(ctx, [[x + 75, 251], [x + 85, 251], [x + 80, 257]]);
        ctx.fillStyle = blend(p.decor, '#1b1b2f', 0.35);
        for (const side of [-1, 1]) oval(ctx, x + 80 + side * 16 + look, 236, 3.4, 7);
      });
      break;
    }
  }
}
