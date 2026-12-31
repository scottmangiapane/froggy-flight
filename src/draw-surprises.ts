import type { Light } from './draw-gadgets.ts';
import type { Gadget } from './gadgets.ts';
import { clamp01 } from './maths.ts';
import { blend, moonlit, type Palette } from './palettes.ts';
import { box, circle, type Ctx, drawGlow, line, oval, type Point, polygon, tracePath } from './shapes.ts';
import {
  BLOOMS, bookPose, duckPose, FOLD, hummingbirdPose, JUKEBOX, jukeboxWarning, LID, parrotPose, pigeonPoses, POLE, recordPoses, SPOUT, type SurpriseKind,
  tinbirdPose, TOOLBOX, toolboxPose, TOWERS,
} from './surprises.ts';
import { CEILING, FLOOR } from './world.ts';

/** Birds with ideas of their own, and things that pop up. */
type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

const INK = '#1b1b2f';
const EDGE = 7;

/** Fills the shape just traced, with an outline the same thickness all round. */
function inked(ctx: Ctx, p: Palette, fill: string): void {
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = EDGE;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}
function ovalPath(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
}
function shape(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.closePath();
}
function eye(ctx: Ctx, x: number, y: number, r: number, gaze = Math.PI): void {
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, y, r);
  ctx.fillStyle = INK;
  circle(ctx, x + Math.cos(gaze) * r * 0.35, y + Math.sin(gaze) * r * 0.35, r * 0.55);
}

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

const drawTinbird: Artist = (ctx, g, { p, dark, now }) => {
  const { x, y, angle, winding, flying, spent } = tinbirdPose(g);
  const [yellow, red, blue] = ['#ffd23f', '#ee4266', '#3aa6dd'].map((c) => moonlit(c, dark)) as [string, string, string];
  const shiver = winding > 0 && winding < 1 ? Math.sin(now * 55) * 1.5 : 0;
  ctx.translate(x + shiver, y);
  ctx.rotate(angle);
  // The key turns as it's wound, and unwinds in the air.
  const turn = Math.cos(winding * 16 + (flying ? now * 15 : 0));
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
  shape(ctx, [[14, -7], [38, -15], [38, 5]]);
  inked(ctx, p, red);
  shape(ctx, [[-20, -9], [-37, -3], [-20, 3]]);
  inked(ctx, p, red);
  ovalPath(ctx, 0, 0, 23, 16);
  inked(ctx, p, yellow);
  ctx.fillStyle = blue;
  ctx.fillRect(-7, -14, 5, 28);
  eye(ctx, -14, -4, 5);
  // Tin wings, on a hinge.
  const flap = flying ? Math.sin(now * 30) : 0.1;
  shape(ctx, [[0, -2], [20, -1], [17, -2 - flap * 32], [6, -2 - flap * 32]]);
  inked(ctx, p, red);
  ctx.fillStyle = p.solid;
  circle(ctx, 9, -1, 3);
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

const drawPopupbook: Artist = (ctx, g, { p, dark, now }) => {
  const { cover, up, creak } = bookPose(g, now);
  const paper = moonlit('#fff8e6', dark);
  const stone = moonlit('#c9bdf0', dark);
  const roof = moonlit('#e63946', dark);
  const shade = moonlit('#8f7fd1', dark);
  const green = moonlit('#4caf6d', dark);
  const top = g.y - 24;
  if (up > 0.02) {
    ctx.save();
    // Folds flat by squashing down and leaning over.
    ctx.translate(g.x, top);
    ctx.transform(1, 0, (1 - up) * FOLD, up, 0, 0);
    const wall = (x: number, w: number, h: number) => {
      shape(ctx, [[x - w / 2, 0], [x - w / 2, -h], [x + w / 2, -h], [x + w / 2, 0]]);
      inked(ctx, p, stone);
    };
    const [left, right, keep] = TOWERS;
    const tower = ({ dx, w, h }: (typeof TOWERS)[number]) => {
      const tall = g.size * h;
      const eaves = tall - w * 0.95;
      wall(dx, w, eaves);
      ctx.fillStyle = shade;
      box(ctx, dx - 6, -eaves + 13, 12, 22, [6, 6, 0, 0]);
      ctx.fill();
      shape(ctx, [[dx - w / 2 - 6, -eaves], [dx, -tall], [dx + w / 2 + 6, -eaves]]);
      inked(ctx, p, roof);
    };
    tower(keep);
    // A dragon, looking out from behind the wall.
    const nod = Math.sin(now * 4) * 2;
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 14 + EDGE;
    line(ctx, [[36, -20], [36, -g.size * 0.52 + nod]]);
    ctx.strokeStyle = green;
    ctx.lineWidth = 14;
    line(ctx, [[36, -20], [36, -g.size * 0.52 + nod]]);
    const dy = -g.size * 0.52 + nod;
    shape(ctx, [[42, dy - 9], [48, dy - 22], [34, dy - 14]]);
    inked(ctx, p, moonlit('#ffd166', dark));
    box(ctx, 10, dy - 11, 36, 21, 10);
    inked(ctx, p, green);
    eye(ctx, 32, dy - 5, 5);
    ctx.fillStyle = p.solid;
    circle(ctx, 16, dy - 3, 2);
    tower(left);
    tower(right);
    // The wall between, with battlements and a gate.
    const h = g.size * 0.34;
    const wallTop: Point[] = [];
    for (let i = 0; i < 7; i++) {
      const x = -49 + i * 14;
      const y = i % 2 ? -h + 9 : -h;
      wallTop.push([x, y], [x + 14, y]);
    }
    shape(ctx, [[-49, 0], ...wallTop, [49, 0]]);
    inked(ctx, p, stone);
    ctx.fillStyle = shade;
    box(ctx, -14, -Math.min(38, h - 14), 28, Math.min(38, h - 14), [14, 14, 0, 0]);
    ctx.fill();
    ctx.restore();
  }
  // Its cover swings over from the right to lie flat on the left.
  const swing = cover > 0 ? cover : creak * (0.05 + 0.03 * Math.sin(now * 38));
  const flat = swing > 0.97;
  const block = (side: 1 | -1) => {
    const x = side > 0 ? g.x : g.x - 104;
    ctx.fillStyle = p.solid;
    box(ctx, x - (side > 0 ? 4 : 0), top - 2, 108, 26, 4);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(x + (side > 0 ? 0 : 4), top + 15, 100, 5);
    ctx.fillStyle = paper;
    ctx.fillRect(x + (side > 0 ? 0 : 4), top + 3, 96, 10);
  };
  block(1);
  if (flat) block(-1);
  else {
    ctx.save();
    ctx.translate(g.x, top + 2);
    ctx.rotate(-Math.PI * swing);
    ctx.fillStyle = p.solid;
    box(ctx, -5, -8, 111, 12, 4);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(0, -4, 101, 4);
    ctx.restore();
  }
};

const drawDuck: Artist = (ctx, g, { p, dark, now }) => {
  const { y, up, rattle, lid } = duckPose(g, now);
  const water = moonlit('#5cc8f2', dark, 0.45);
  const foam = moonlit('#e4f8ff', dark, 0.4);
  const yellow = moonlit('#ffd23f', dark);
  const rim = g.y + 3;
  if (up > 0) {
    ctx.save();
    // It all comes out of the bowl.
    ctx.beginPath();
    ctx.rect(g.x - 160, CEILING, 320, rim - CEILING);
    ctx.clip();
    ctx.fillStyle = water;
    box(ctx, g.x - SPOUT, y + 8, SPOUT * 2, rim - y + 20, 8);
    ctx.fill();
    ctx.fillStyle = foam;
    for (let i = 0; i < 4; i++) {
      const from = y + 24 + ((i * 53 + 400 - ((now * 420) % 212) + 212) % 212);
      if (from < rim) box(ctx, g.x - 9 + (i % 3) * 7, from, 4, 24, 2);
      if (from < rim) ctx.fill();
    }
    for (let i = 0; i < 5; i++) circle(ctx, g.x + (i - 2) * 12, y + 19 + Math.sin(now * 17 + i * 2) * 3, 9);
    for (let i = 0; i < 4; i++) circle(ctx, g.x + (i - 1.5) * 15, rim - 2 + Math.sin(now * 15 + i * 2) * 3, 9);
    ctx.translate(g.x, y);
    ctx.rotate(Math.sin(now * 8) * 0.12);
    shape(ctx, [[12, -8], [31, -17], [27, 7]]);
    inked(ctx, p, yellow);
    ovalPath(ctx, 0, 2, 25, 16);
    inked(ctx, p, yellow);
    shape(ctx, [[-23, -24], [-38, -20], [-23, -15]]);
    inked(ctx, p, moonlit('#ff8c42', dark));
    ovalPath(ctx, -12, -21, 15, 15);
    inked(ctx, p, yellow);
    // The join, where its head's outline crosses its body.
    ctx.fillStyle = yellow;
    oval(ctx, -8, -5, 12, 7);
    ctx.fillStyle = moonlit('#f0a91b', dark);
    oval(ctx, 7, 1, 10, 6, -0.25);
    eye(ctx, -17, -24, 4.5);
    ctx.restore();
  }
  // The lid rattles, then flies up against the cistern.
  ctx.save();
  ctx.translate(g.x + 38, g.y - 2);
  ctx.rotate(lid * 1.5 + rattle * (0.04 + Math.abs(Math.sin(now * 31)) * 0.09));
  ctx.fillStyle = p.solid;
  box(ctx, -78, -8, 82, 12, 5);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, -74, -5, 74, 6, 3);
  ctx.fill();
  ctx.restore();
};

const drawJukebox: Artist = (ctx, g, { p, dark, now }) => {
  const { half, tall, record } = JUKEBOX;
  const top = FLOOR - tall;
  const labels = ['#ff5d8f', '#ffd23f'];
  recordPoses(g, now).forEach(({ x, y, turn }, i) => {
    // Flipping over, but never quite edge on.
    const wide = Math.max(0.24, Math.abs(turn));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, wide);
    ctx.fillStyle = dark ? '#8e98d8' : INK;
    circle(ctx, 0, 0, record + 2);
    ctx.fillStyle = dark ? '#4a5390' : '#4a4a68';
    circle(ctx, 0, 0, record - 5);
    ctx.fillStyle = dark ? '#8e98d8' : INK;
    circle(ctx, 0, 0, record - 8);
    ctx.fillStyle = moonlit(labels[i]!, dark);
    circle(ctx, 0, 0, 9);
    ctx.restore();
  });
  const warning = jukeboxWarning(g, now);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, top, half * 2, tall, [half, half, 8, 8]);
  ctx.fill();
  // Bands of light, which race when it's about to go.
  const lit = Math.floor(now * (warning > 0 ? 14 : 2.5));
  const bands = ['#ff5d8f', '#ffd23f', '#2ec4b6'];
  for (let i = 0; i < 3; i++) {
    const r = half - 6 - i * 10;
    const on = (i + lit) % 3 === 0 || (warning > 0 && lit % 2 === 0);
    ctx.fillStyle = on ? bands[i]! : blend(bands[i]!, p.solid, dark ? 0.62 : 0.4);
    box(ctx, g.x - r, top + half - r, r * 2, tall - half + r - 7, [r, r, 4, 4]);
    ctx.fill();
  }
  const r = half - 36;
  ctx.fillStyle = p.solid;
  box(ctx, g.x - r - 4, top + half - r - 4, r * 2 + 8, tall - half + r - 3, [r + 4, r + 4, 4, 4]);
  ctx.fill();
  // The record that's playing, and the buttons under it.
  ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.12 : 0.3);
  circle(ctx, g.x, top + half + 2, 23);
  ctx.fillStyle = p.accent;
  circle(ctx, g.x, top + half + 2, 9);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x + Math.cos(now * 4) * 5, top + half + 2 + Math.sin(now * 4) * 5, 2);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i === lit % 6 ? '#ffffff' : blend('#ffffff', p.solid, dark ? 0.7 : 0.4);
    box(ctx, g.x - 24 + (i % 3) * 17, top + half + 38 + Math.floor(i / 3) * 15, 13, 9, 3);
    ctx.fill();
  }
  ctx.fillStyle = p.accent;
  for (let i = 0; i < 3; i++) {
    box(ctx, g.x - 24, top + half + 76 + i * 13, 47, 7, 3.5);
    ctx.fill();
  }
  if (dark) drawGlow(ctx, g.x, top + 80, 190, '#ffb3c8');
};

const drawToolbox: Artist = (ctx, g, { p, dark, now }) => {
  const { out, rattle, springs } = toolboxPose(g, now);
  const { half, tall } = TOOLBOX;
  const top = g.y - tall;
  const steel = moonlit('#dfe6f2', dark);
  const red = moonlit('#e63946', dark);
  const caps = ['#ffd23f', '#2ec4b6', '#ff8c42'].map((c) => moonlit(c, dark));
  ctx.translate(Math.sin(now * 57) * 2 * rattle, 0);
  // The lid's behind the springs once it's open.
  ctx.save();
  ctx.translate(g.x + half - 2, top + 3);
  ctx.rotate(Math.min(1, out) * LID + rattle * (0.05 + Math.abs(Math.sin(now * 29)) * 0.08));
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  box(ctx, -half - 18, -28, 40, 20, 8);
  ctx.stroke();
  ctx.fillStyle = p.solid;
  box(ctx, -half * 2 + 2, -14, half * 2 + 2, 18, [8, 8, 3, 3]);
  ctx.fill();
  ctx.fillStyle = red;
  box(ctx, -half * 2 + 6, -10, half * 2 - 6, 10, [5, 5, 1, 1]);
  ctx.fill();
  ctx.restore();
  if (out > 0.02) {
    springs.forEach(({ from, to }, i) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      ctx.save();
      ctx.translate(...from);
      ctx.rotate(Math.atan2(to[0] - from[0], from[1] - to[1]));
      const coils = 9;
      const zigzag = Array.from({ length: coils + 1 }, (_, k): Point => [k % 2 ? 10 : -10, (-length * k) / coils]);
      for (const [color, w] of [[p.solid, 11], [steel, 5]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        line(ctx, zigzag);
      }
      ctx.fillStyle = p.solid;
      box(ctx, -18, -length - 11, 36, 17, 8);
      ctx.fill();
      ctx.fillStyle = caps[i]!;
      box(ctx, -14, -length - 7, 28, 9, 4.5);
      ctx.fill();
      ctx.restore();
    });
  }
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, top, half * 2, tall, 6);
  ctx.fill();
  ctx.fillStyle = red;
  box(ctx, g.x - half + 4, top + 4, half * 2 - 8, tall - 8, 3);
  ctx.fill();
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x - half, top + 19, half * 2, 4);
  ctx.fillStyle = steel;
  for (const dx of [-34, 22]) {
    box(ctx, g.x + dx, top + 13, 12, 16, 3);
    ctx.fill();
  }
};

export const SURPRISES: Record<SurpriseKind, Artist> = {
  parrot: drawParrot,
  hummingbird: drawHummingbird,
  tinbird: drawTinbird,
  pigeons: drawPigeons,
  popupbook: drawPopupbook,
  duck: drawDuck,
  jukebox: drawJukebox,
  toolbox: drawToolbox,
};
