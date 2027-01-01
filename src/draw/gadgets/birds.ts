import { clamp01 } from '../../maths.ts';
import { BLOOMS, hummingbirdPose, parrotPose, pigeonPoses, POLE, tinbirdPose } from '../../world/gadgets/birds.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { moonlit, type Palette } from '../palettes.ts';
import { box, circle, type Ctx, line, oval, polygon } from '../shapes.ts';
import { type Artist, EDGE, eye, type GadgetArt, inked, ovalPath, shape } from './kit.ts';

/** Birds with habits of their own: how they look. */

const drawParrot: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { x, y, fluffed, flying } = parrotPose(g);
  // The pole's a pale one: background, like any other perch.
  ctx.fillStyle = p.decor;
  box(ctx, g.x - 5, POLE.top, 10, FLOOR - POLE.top, 5);
  ctx.fill();
  box(ctx, g.x - 34, FLOOR - 12, 68, 12, [8, 8, 0, 0]);
  ctx.fill();
  circle(ctx, g.x, POLE.top, 11);
  const [red, blue, gold] = ['#e63946', '#3a86ff', '#ffc933'].map((c) => moonlit(c, dark)) as [string, string, string];
  const white = moonlit('#ffffff', dark);
  const gaze = Math.atan2(plane.y - y, plane.x - x);
  const head = (hx: number, hy: number) => {
    // Its crest stands up when it's about to go.
    shape(ctx, [[hx - 5, hy - 12], [hx + 3, hy - 21 - fluffed * 14], [hx + 8, hy - 14 - fluffed * 3], [hx + 16, hy - 16 - fluffed * 10], [hx + 13, hy - 5]]);
    inked(ctx, p, gold);
    ovalPath(ctx, hx, hy, 15, 15);
    inked(ctx, p, red);
    ctx.fillStyle = white;
    oval(ctx, hx - 6, hy + 1, 8, 9);
    // A hooked beak.
    ctx.fillStyle = p.solid;
    ctx.beginPath();
    ctx.moveTo(hx - 11, hy - 6);
    ctx.quadraticCurveTo(hx - 28, hy - 5, hx - 23, hy + 13);
    ctx.quadraticCurveTo(hx - 18, hy + 6, hx - 10, hy + 8);
    ctx.fill();
    eye(ctx, hx - 3, hy - 3, 5, gaze);
  };
  if (flying) {
    const flap = Math.sin(now * 21);
    const wing = (far: boolean) => {
      shape(ctx, [[x - 8, y - 4], [x + 16, y - 3], [x + 22 + (far ? 6 : 0), y - 6 - flap * 40], [x + 4 + (far ? 6 : 0), y - 4 - flap * 34]]);
      inked(ctx, p, far ? gold : blue);
    };
    shape(ctx, [[x + 12, y - 6], [x + 62, y + 2], [x + 60, y + 10], [x + 12, y + 8]]);
    inked(ctx, p, blue);
    wing(true);
    ovalPath(ctx, x + 2, y + 1, 24, 13);
    inked(ctx, p, red);
    wing(false);
    head(x - 20, y - 5);
    return;
  }
  const bx = x - 16;
  // Shuffling its feet as it goes.
  const waddle = g.t >= 0 && fluffed === 0 ? Math.sin(now * 24) * 0.07 : 0;
  ctx.translate(bx, y);
  ctx.rotate(waddle + Math.sin(now * 40) * 0.03 * fluffed);
  ctx.translate(-bx, -y);
  shape(ctx, [[bx + 1, y + 14], [bx + 14, y + 12], [bx + 11, y + 62], [bx + 3, y + 62]]);
  inked(ctx, p, blue);
  ovalPath(ctx, bx, y, 16 + fluffed * 4, 25);
  inked(ctx, p, red);
  ctx.beginPath();
  ctx.ellipse(bx + 6 + fluffed * 3, y + 3, 8, 19, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = blue;
  ctx.fill();
  ctx.fillStyle = gold;
  oval(ctx, bx + 6 + fluffed * 3, y - 8, 7, 7);
  // Holding on.
  ctx.fillStyle = p.solid;
  for (const dy of [4, 17]) {
    box(ctx, g.x - 8, y + dy, 17, 7, 3.5);
    ctx.fill();
  }
  head(bx - 1, y - 28);
};

/** A trumpet-shaped flower with its mouth at y: hanging down, or with way as -1, looking up. */
function bloom(ctx: Ctx, p: Palette, x: number, y: number, way: 1 | -1, color: string, middle: string): void {
  const at = (up: number) => y - way * up;
  ctx.beginPath();
  ctx.moveTo(x - 7, at(44));
  ctx.quadraticCurveTo(x - 9, at(20), x - 23, at(5));
  ctx.lineTo(x - 11, at(9));
  ctx.lineTo(x, at(0));
  ctx.lineTo(x + 11, at(9));
  ctx.lineTo(x + 23, at(5));
  ctx.quadraticCurveTo(x + 9, at(20), x + 7, at(44));
  ctx.closePath();
  inked(ctx, p, color);
  ctx.fillStyle = middle;
  polygon(ctx, [[x - 5, at(12)], [x + 5, at(12)], [x, at(32)]]);
}

const drawHummingbird: Artist = (ctx, g, { p, dark, now }) => {
  const leaf = moonlit('#3f9b57', dark);
  const petals = moonlit('#f7588f', dark);
  const middle = moonlit('#ffd166', dark);
  const [left, pot, right] = BLOOMS;
  const stem = (x: number, from: number, to: number) => {
    ctx.fillStyle = p.solid;
    ctx.fillRect(x - 5, from, 10, to - from);
    ctx.fillStyle = leaf;
    ctx.fillRect(x - 2, from, 4, to - from);
  };
  const leaves = (x: number, y: number, size = 1) => {
    for (const side of [-1, 1]) {
      ovalPath(ctx, x + side * 15 * size, y + 4, 14 * size, 6 * size, side * 0.45);
      inked(ctx, p, leaf);
    }
  };
  for (const b of [left, right]) {
    const x = g.x + b.dx;
    stem(x, CEILING, b.y - 40);
    leaves(x, b.y - 52);
    bloom(ctx, p, x, b.y, 1, petals, middle);
  }
  stem(g.x, pot.y + 40, FLOOR - 40);
  leaves(g.x, FLOOR - 74, 1.4);
  bloom(ctx, p, g.x, pot.y, -1, petals, middle);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[g.x - 36, FLOOR - 40], [g.x + 36, FLOOR - 40], [g.x + 27, FLOOR], [g.x - 27, FLOOR]]);
  box(ctx, g.x - 41, FLOOR - 54, 82, 19, 5);
  ctx.fill();
  ctx.fillStyle = p.accent;
  polygon(ctx, [[g.x - 29, FLOOR - 35], [g.x + 29, FLOOR - 35], [g.x + 22, FLOOR - 5], [g.x - 22, FLOOR - 5]]);
  box(ctx, g.x - 36, FLOOR - 49, 72, 9, 2);
  ctx.fill();

  const { x, y, dir, darting, stop } = hummingbirdPose(g, now);
  const low = stop % 2 === 1;
  ctx.translate(x, y);
  ctx.scale(-dir, 1);
  // Its beak points into the flower, unless it's on its way to another.
  ctx.rotate((low ? -0.5 : 0.65) * (1 - darting));
  const wing = Math.sin(now * 70);
  ctx.fillStyle = moonlit('#d9f3ff', dark);
  ctx.globalAlpha = 0.45;
  oval(ctx, 8, -17, 9, 20 + wing * 5, 0.5 + wing * 0.25);
  oval(ctx, 14, -14, 8, 18 - wing * 5, 0.95 - wing * 0.25);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 4;
  line(ctx, [[-18, -5], [-41, -7]]);
  shape(ctx, [[13, -2], [36, 5], [33, 14], [10, 7]]);
  inked(ctx, p, moonlit('#118a7e', dark));
  ovalPath(ctx, 1, 0, 17, 10, 0.15);
  inked(ctx, p, moonlit('#2ec4b6', dark));
  ovalPath(ctx, -13, -6, 10, 10);
  inked(ctx, p, moonlit('#2ec4b6', dark));
  ctx.fillStyle = moonlit('#e6337a', dark);
  oval(ctx, -11, 1, 7, 4, 0.4);
  eye(ctx, -15, -8, 3.6);
};

/** One of those toys that really can fly: big, light wings of see-through film, flapped by clockwork. */
const drawTinbird: Artist = (ctx, g, { p, dark, now }) => {
  const { x, y, angle, winding, flying, spent, power } = tinbirdPose(g);
  const [yellow, red, blue] = ['#ffd23f', '#ee4266', '#3aa6dd'].map((c) => moonlit(c, dark)) as [string, string, string];
  const film = moonlit('#fff1b8', dark);
  const shiver = winding > 0 && winding < 1 ? Math.sin(now * 55) * 1.5 : 0;
  ctx.translate(x + shiver, y);
  ctx.rotate(angle);
  // Beating hard while there's plenty of spring left, then trailing up as it drops.
  const flap = power > 0 ? Math.sin(now * 34) * power : flying ? 0.75 : 0.12;
  /** Film stretched behind a stiff rod, bending back at its tip. */
  const wing = (far: boolean) => {
    const [lean, tip] = [far ? 7 : 0, -4 - (far ? 0.88 : 1) * flap * 58];
    shape(ctx, [[-9 + lean, -4], [-4 + lean, tip], [14 + lean, tip + flap * 5], [27 + lean, -4 - flap * 22], [22 + lean, -3]]);
    ctx.fillStyle = film;
    ctx.globalAlpha = far ? 0.45 : 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.lineWidth = 5;
    line(ctx, [[-9 + lean, -4], [-4 + lean, tip]]);
  };
  wing(true);
  // The key turns as it's wound, and unwinds in the air.
  const turn = Math.cos(winding * 16 + (power > 0 ? now * 15 : 0));
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[6, -12], [6, -30]]);
  for (const side of [-1, 1]) {
    ovalPath(ctx, 6 + side * 10 * turn, -33, Math.max(3, 8 * Math.abs(turn)), 8);
    ctx.stroke();
  }
  // Feet, with springs left in them.
  ctx.lineWidth = 5;
  const kick = spent ? Math.sin(now * 9) * 2 : 0;
  for (const dx of [-4, 7]) line(ctx, [[dx, 12], [dx + kick, 17], [dx - 8 + kick, 17]]);
  // A broad tail, to steer it round.
  shape(ctx, [[14, -6], [42, -19], [46, -5], [40, 7], [14, 5]]);
  inked(ctx, p, red);
  shape(ctx, [[-20, -9], [-37, -3], [-20, 3]]);
  inked(ctx, p, red);
  ovalPath(ctx, 0, 0, 23, 16);
  inked(ctx, p, yellow);
  ctx.fillStyle = blue;
  ctx.fillRect(-7, -14, 5, 28);
  eye(ctx, -14, -4, 5);
  wing(false);
  // The hinge.
  ctx.fillStyle = p.solid;
  circle(ctx, -9, -4, 4);
};

const drawPigeons: Artist = (ctx, g, { p, dark, now }) => {
  const grey = moonlit('#a9b4cc', dark);
  const wingColor = moonlit('#7d8ab0', dark);
  const neck = moonlit('#3fa796', dark);
  const orange = moonlit('#ff8c42', dark);
  // Crumbs, flat on the floor.
  ctx.fillStyle = p.decor2;
  for (const dx of [-118, -96, -47, -26, 22, 58, 78]) oval(ctx, g.x + dx, FLOOR - 2, 4, 2);
  pigeonPoses(g).forEach(({ x, y, flying, there }, i) => {
    if (there <= 0) return;
    ctx.save();
    ctx.globalAlpha = there;
    ctx.translate(x, y);
    const away = flying && x > g.x + 60 * i;
    if (away) ctx.scale(-1, 1);
    if (flying) ctx.rotate(away ? 0.1 : 0.75);
    const flap = Math.sin(now * 26 + i * 2);
    if (flying) {
      shape(ctx, [[-2, -2], [16, -2], [25, -4 - flap * 32], [9, -4 - flap * 32]]);
      inked(ctx, p, wingColor);
    }
    ctx.strokeStyle = orange;
    ctx.lineWidth = 4;
    if (!flying) for (const dx of [-3, 6]) line(ctx, [[dx, 10], [dx, 19]]);
    shape(ctx, [[12, -5], [35, 0], [34, 9], [10, 8]]);
    inked(ctx, p, wingColor);
    // Pecking, each in its own time, with its head up when something's coming.
    const peck = flying || g.t >= 0 ? 0 : clamp01(Math.sin(now * 5 + i * 2.3) * 2.5 - 0.6);
    const [hx, hy] = [-17 - peck * 5, -17 + peck * 24];
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 12 + EDGE;
    line(ctx, [[-10, -2], [hx, hy]]);
    ovalPath(ctx, 0, 0, 20, 13);
    inked(ctx, p, grey);
    ctx.strokeStyle = neck;
    ctx.lineWidth = 12;
    line(ctx, [[-10, -2], [hx, hy]]);
    shape(ctx, [[hx - 7, hy - 3], [hx - 18, hy + 3 + peck * 4], [hx - 7, hy + 5]]);
    inked(ctx, p, orange);
    ovalPath(ctx, hx, hy, 9, 9);
    inked(ctx, p, grey);
    eye(ctx, hx - 3, hy - 1, 3.6);
    if (flying) {
      shape(ctx, [[-6, -2], [12, -2], [18, -4 + flap * 34], [2, -4 + flap * 34]]);
      inked(ctx, p, wingColor);
    } else {
      ctx.fillStyle = wingColor;
      oval(ctx, 6, -1, 12, 7, 0.15);
    }
    ctx.restore();
  });
};

export const BIRDS_ART = {
  parrot: drawParrot,
  hummingbird: drawHummingbird,
  tinbird: drawTinbird,
  pigeons: drawPigeons,
} satisfies GadgetArt;
