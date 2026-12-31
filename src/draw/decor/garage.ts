import { FLOOR } from '../../world/space.ts';
import { blend } from '../palettes.ts';
import { box, circle, curve, FONT, line, oval, type Point, polygon } from '../shapes.ts';
import { type DecorArt, drawFrame, hang } from './kit.ts';

/** Wall art for the garage. */

export const GARAGE_DECOR = {
  /** Somebody who lives here used to be famous. */
  winner(ctx, x, { p, scene }) {
    hang(ctx, scene, x + 130, 124, 245, () => {
      drawFrame(ctx, x, 150, 260, 190, p);
      box(ctx, x + 18, 168, 224, 154, 3);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      // The ground, and a little confetti.
      ctx.fillRect(x + 18, 312, 224, 10);
      for (const [dx, dy] of [[44, 192], [76, 222], [182, 190], [212, 222]] as const) ctx.fillRect(x + dx, dy, 9, 9);
      // A long, low car with a number on it.
      box(ctx, x + 40, 272, 184, 24, [18, 12, 8, 8]);
      ctx.fill();
      polygon(ctx, [[x + 196, 274], [x + 224, 258], [x + 224, 280]]);
      ctx.fillStyle = p.decor;
      circle(ctx, x + 166, 284, 10);
      for (const wx of [76, 198]) {
        ctx.fillStyle = p.decor2;
        circle(ctx, x + wx, 296, 17);
        ctx.fillStyle = p.decor;
        circle(ctx, x + wx, 296, 11);
        ctx.fillStyle = p.decor2;
        circle(ctx, x + wx, 296, 5);
      }
      // The winner, stood on the seat with a cup held high.
      ctx.strokeStyle = p.decor2;
      ctx.lineWidth = 7;
      line(ctx, [[x + 124, 274], [x + 124, 262]]);
      line(ctx, [[x + 138, 274], [x + 138, 262]]);
      line(ctx, [[x + 120, 248], [x + 106, 230], [x + 116, 206]]);
      line(ctx, [[x + 142, 248], [x + 156, 230], [x + 146, 206]]);
      oval(ctx, x + 131, 252, 16, 17);
      oval(ctx, x + 131, 229, 19, 13);
      for (const side of [-1, 1]) circle(ctx, x + 131 + side * 10, 218, 7);
      polygon(ctx, [[x + 115, 182], [x + 147, 182], [x + 137, 203], [x + 125, 203]]);
      ctx.fillRect(x + 121, 203, 20, 5);
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) curve(ctx, [x + 131 + side * 14, 185], [x + 131 + side * 28, 188], [x + 131 + side * 9, 198]);
      ctx.fillStyle = ctx.strokeStyle = p.decor;
      for (const side of [-1, 1]) circle(ctx, x + 131 + side * 10, 217, 3.5);
      curve(ctx, [x + 121, 231], [x + 131, 239], [x + 141, 231]);
    });
  },
  /** The old racing car. Its sheet has slid back into a heap, so its nose and most of its number show. */
  oldRacer(ctx, x, { p }) {
    const at = (dx: number, up: number): Point => [x + dx, FLOOR - up];
    // A long body, low at the front.
    ctx.fillStyle = p.decor;
    ctx.beginPath();
    ctx.moveTo(...at(4, 44));
    ctx.quadraticCurveTo(...at(10, 66), ...at(70, 76));
    ctx.lineTo(...at(210, 92));
    ctx.lineTo(...at(360, 84));
    ctx.lineTo(...at(366, 30));
    ctx.lineTo(...at(22, 26));
    ctx.quadraticCurveTo(...at(4, 28), ...at(4, 44));
    ctx.fill();
    // Grille, a stripe, and exhaust pipes along the side.
    ctx.fillStyle = p.decor2;
    for (const dx of [14, 22, 30]) ctx.fillRect(x + dx, FLOOR - 57, 4, 24);
    polygon(ctx, [at(42, 66), at(210, 84), at(210, 78), at(42, 60)]);
    circle(ctx, ...at(142, 50), 23);
    ctx.fillStyle = p.decor;
    ctx.font = `900 33px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('8', x + 142, FLOOR - 48);
    const wheel = (wx: number) => {
      ctx.fillStyle = p.decor2;
      circle(ctx, ...at(wx, 34), 39);
      for (const [r, color] of [[34, p.decor], [18, p.decor2], [7, p.decor]] as const) {
        ctx.fillStyle = color;
        circle(ctx, ...at(wx, 34), r);
      }
    };
    wheel(78);
    wheel(312);
    // The sheet, held up by the windscreen, the headrest and a tall fin, then trailing on the floor.
    ctx.fillStyle = blend(p.decor, p.decor2, 0.5);
    ctx.beginPath();
    ctx.moveTo(...at(104, 84));
    ctx.quadraticCurveTo(...at(160, 90), ...at(186, 122));
    ctx.quadraticCurveTo(...at(196, 132), ...at(208, 122));
    ctx.quadraticCurveTo(...at(226, 104), ...at(246, 118));
    ctx.quadraticCurveTo(...at(258, 126), ...at(274, 116));
    ctx.quadraticCurveTo(...at(308, 106), ...at(340, 158));
    ctx.quadraticCurveTo(...at(356, 170), ...at(370, 158));
    ctx.quadraticCurveTo(...at(376, 60), ...at(398, 26));
    ctx.quadraticCurveTo(...at(420, 4), ...at(404, 0));
    ctx.lineTo(...at(338, 0));
    // Its hem, in folds, climbing towards the front.
    for (const [dx, up, fold] of [[304, 8, 26], [270, 12, 34], [236, 20, 38], [204, 28, 50], [174, 50, 62], [142, 66, 74], [104, 84, 78]] as const) {
      ctx.quadraticCurveTo(...at(dx + 18, fold), ...at(dx, up));
    }
    ctx.fill();
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 4;
    for (const [x0, y0, x1, y1] of [[198, 118, 206, 44], [250, 114, 242, 34], [276, 108, 284, 30], [344, 150, 322, 26], [360, 150, 372, 20]] as const) {
      curve(ctx, at(x0, y0), at((x0 + x1) / 2 + 9, (y0 + y1) / 2), at(x1, y1));
    }
  },
  /** A shelf of cups. One has a new tenant. */
  trophies(ctx, x, { p }) {
    box(ctx, x, 292, 270, 14, 7);
    ctx.fill();
    for (const [cx, s] of [[48, 1], [134, 1.25], [218, 0.85]] as const) {
      const at = (dx: number, up: number): Point => [x + cx + dx * s, 292 - up * s];
      ctx.fillStyle = ctx.strokeStyle = p.decor;
      polygon(ctx, [at(-28, 84), at(28, 84), at(15, 40), at(-15, 40)]);
      polygon(ctx, [at(-5, 42), at(5, 42), at(7, 14), at(-7, 14)]);
      polygon(ctx, [at(-20, 15), at(20, 15), at(20, 0), at(-20, 0)]);
      ctx.lineWidth = 6 * s;
      for (const side of [-1, 1]) curve(ctx, at(side * 26, 78), at(side * 50, 70), at(side * 16, 48));
      ctx.fillStyle = p.decor2;
      polygon(ctx, Array.from({ length: 10 }, (_, k): Point => {
        const r = k % 2 ? 4.5 : 10;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        return at(Math.cos(a) * r, 64 - Math.sin(a) * r);
      }));
    }
    // Eyes over the rim, and a thread to the next cup.
    ctx.fillStyle = p.decor;
    circle(ctx, x + 218, 219, 13);
    ctx.fillStyle = p.decor2;
    for (const dx of [-5, 5]) circle(ctx, x + 218 + dx, 214, 3.6);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 2;
    curve(ctx, [x + 170, 190], [x + 188, 218], [x + 208, 216]);
  },
  /** Pinned up by its corners. */
  chequeredFlag(ctx, x, { p }) {
    const wave = (dx: number) => Math.sin(dx / 34) * 7;
    ctx.fillStyle = p.decor2;
    const strip = (from: number, to: number, top: number, bottom: number) =>
      polygon(ctx, [[x + from, top + wave(from)], [x + to, top + wave(to)], [x + to, bottom + wave(to)], [x + from, bottom + wave(from)]]);
    for (let i = 0; i < 7; i++) strip(i * 30, i * 30 + 30.5, 164, 314);
    ctx.fillStyle = p.decor;
    for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) if ((i + k) % 2 === 0) strip(i * 30, i * 30 + 30, 164 + k * 30, 194 + k * 30);
    for (const dx of [6, 204]) circle(ctx, x + dx, 166 + wave(dx), 6);
  },
  /** From every car they ever had. */
  numberPlates(ctx, x, { p }) {
    for (const [dx, y, w, tilt, dots] of [[0, 166, 128, -0.04, 5], [112, 214, 128, 0.05, 4], [14, 266, 128, 0.02, 6]] as const) {
      ctx.save();
      ctx.translate(x + dx + w / 2, y + 22);
      ctx.rotate(tilt);
      ctx.fillStyle = p.decor;
      box(ctx, -w / 2, -22, w, 44, 7);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, -w / 2 + 5, -17, w - 10, 34, 4);
      ctx.fill();
      ctx.fillStyle = p.decor;
      const step = (w - 34) / dots;
      for (let i = 0; i < dots; i++) if (i !== 2) ctx.fillRect(-w / 2 + 17 + i * step + 2, -9, step - 5, 18);
      ctx.restore();
    }
  },
} satisfies DecorArt;
