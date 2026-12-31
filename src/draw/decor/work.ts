import { blend } from '../palettes.ts';
import { box, circle, curve, line, oval, type Point, polygon } from '../shapes.ts';
import { drawReflection } from '../windows.ts';
import type { DecorArt } from './kit.ts';

/** Wall art for workshops, gyms and offices. */

export const WORK_DECOR = {
  /** Shelf of paint tins. */
  paintTins(ctx, x, { p }) {
    box(ctx, x, 300, 260, 14, 7);
    ctx.fill();
    for (const [cx, cw, ch] of [[18, 62, 74], [96, 48, 52], [160, 74, 96]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x + cx, 300 - ch, cw, ch, 6);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(x + cx, 300 - ch * 0.68, cw, ch * 0.36);
    }
  },
  /** Hung up by their handles, next to a clamp. */
  saws(ctx, x, { p }) {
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
  },
  /** Everything has its place, but somebody hasn't put the spanner back. */
  pegboard(ctx, x, { p }) {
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
  },
  /** Plans for a paper plane. */
  blueprint(ctx, x, { p }) {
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
  },
  /** Dumbbells on a rack. */
  dumbbells(ctx, x, { p }) {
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
  },
  /** Mirror. */
  gymMirror(ctx, x, { p, scene }) {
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
  },
  /** Medals on a rail. */
  medals(ctx, x, { p }) {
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
  },
  /** How to do a push-up, for frogs: up, then down. */
  pushUps(ctx, x, { p }) {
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
  },
  /** Whiteboard with a rising chart. */
  whiteboard(ctx, x, { p }) {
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
  },
} satisfies DecorArt;
