import {
  bookPose, duckPose, FOLD, JUKEBOX, jukeboxWarning, LID, recordPoses, SPOUT, TOOLBOX, toolboxPose, TOWERS,
} from '../../world/gadgets/popups.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { blend, INK, moonlit } from '../palettes.ts';
import { box, circle, drawGlow, line, oval, type Point } from '../shapes.ts';
import { type Artist, EDGE, eye, type GadgetArt, inked, ovalPath, shape } from './kit.ts';

/** Things that pop up: how they look. */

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

export const POPUPS_ART = {
  popupbook: drawPopupbook,
  duck: drawDuck,
  jukebox: drawJukebox,
  toolbox: drawToolbox,
} satisfies GadgetArt;
