import { mix } from '../../maths.ts';
import { crazyPose, rocketPose, rocketWas, SERVER, serverLocked, serverShot, serves } from '../../world/gadgets/strays.ts';
import { CHILD, FLOOR } from '../../world/space.ts';
import { moonlit, night, whiteIn } from '../palettes.ts';
import { drawPersonBody, figure } from '../people.ts';
import { box, circle, type Ctx, curve, drawGlow, line, type Point } from '../shapes.ts';
import { airIn, type Artist, type GadgetArt, inked, type Light, limb, shape, star } from './kit.ts';

/** Things that never go the same way twice: how they look. */

function drawTennisBall(ctx: Ctx, x: number, y: number, turn: number, { p, dark }: Light): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, SERVER.ball + 1);
  ctx.fillStyle = moonlit('#d7ec3f', dark);
  circle(ctx, 0, 0, SERVER.ball - 3);
  ctx.strokeStyle = moonlit('#ffffff', dark);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'butt';
  for (const side of [-1, 1]) curve(ctx, [side * 7, -7], [side * 1, 0], [side * 7, 7]);
  ctx.restore();
}

const drawServer: Artist = (ctx, g, light) => {
  const { p, dark } = light;
  const { speed, lift } = serverShot(g);
  const locked = serverLocked(g);
  const last = g.served?.at(-1);
  const since = last ? g.t - last.at : 9;
  const kick = Math.max(0, 1 - since / 0.18);
  const y = FLOOR - SERVER.up;
  for (const s of serves(g)) {
    ctx.globalAlpha = s.there;
    drawTennisBall(ctx, s.x, s.y, s.x / 24, light);
  }
  ctx.globalAlpha = 1;
  // The barrel: where it points is where the ball goes.
  ctx.save();
  ctx.translate(g.x, y);
  ctx.rotate(Math.atan2(lift, speed));
  ctx.translate(kick * 12, 0);
  shape(ctx, [[6, -18], [-SERVER.barrel, -14], [-SERVER.barrel, 14], [6, 18]]);
  inked(ctx, p, night(p.bright, dark));
  ctx.fillStyle = p.solid;
  box(ctx, -SERVER.barrel - 7, -20, 15, 40, 5);
  ctx.fill();
  ctx.restore();
  // A hopper's worth of balls in the top of its body, on two wheels.
  ctx.beginPath();
  ctx.roundRect(g.x - 40, y + 6, 80, 82, 14);
  inked(ctx, p, p.accent);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 30, y + 48, 60, 30, 8);
  ctx.fill();
  ctx.fillStyle = moonlit('#d7ec3f', dark);
  for (const dx of [-17, 0, 17]) circle(ctx, g.x + dx, y + 63, 7.5);
  for (const side of [-1, 1]) {
    ctx.fillStyle = p.solid;
    circle(ctx, g.x + side * 24, FLOOR - 19, 19);
    ctx.fillStyle = whiteIn(dark);
    circle(ctx, g.x + side * 24, FLOOR - 19, 7);
  }
  // Green while it's following you, and red once it's made up its mind.
  const lamp = locked > 0 ? '#ff4d4d' : g.t >= 0 ? '#4ade80' : p.solid;
  if (dark && g.t >= 0) drawGlow(ctx, g.x, y + 27, 34, lamp);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, y + 27, 13);
  ctx.fillStyle = lamp;
  circle(ctx, g.x, y + 27, 8.5);
};

const drawRocket: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const pose = rocketPose(g);
  // Its stand.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 26, FLOOR - 12, 52, 12, 4);
  ctx.fill();
  // Smoke where it's been.
  ctx.fillStyle = whiteIn(dark);
  if (pose.fuse === 1) {
    for (let i = 1; i <= 11; i++) {
      const was = rocketWas(g, i * 0.07);
      if (!was.flying) continue;
      ctx.globalAlpha = 0.75 * airIn(dark) * (1 - i / 12);
      circle(ctx, was.x - Math.cos(was.angle) * 30, was.y - Math.sin(was.angle) * 30, 6 + i * 1.3);
    }
    ctx.globalAlpha = 1;
  }
  const shake = pose.fuse > 0 && pose.fuse < 1 ? Math.sin(now * 60) * 2 : 0;
  ctx.save();
  ctx.translate(pose.x + shake, pose.y);
  // Drawn with its nose to the right.
  ctx.rotate(pose.angle);
  if (pose.flying) {
    const long = 20 + Math.sin(now * 50) * 6;
    if (dark) drawGlow(ctx, -34, 0, 60, '#ffb347');
    for (const [color, s] of [['#ff7b3a', 1], ['#ffd43b', 0.55]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-24, -9 * s);
      ctx.lineTo(-24 - long * s * 1.4, 0);
      ctx.lineTo(-24, 9 * s);
      ctx.fill();
    }
  } else if (pose.fuse > 0 && pose.fuse < 1) {
    if (dark) drawGlow(ctx, -32, 0, 40, '#ffb347');
    ctx.fillStyle = '#ffd43b';
    star(ctx, -32, 0, 10 + Math.sin(now * 30) * 3, now * 6);
  }
  // One fin's bent, which is the whole trouble.
  const fins: Point[][] = [[[-8, -9], [-26, -23], [-26, -7]], [[-8, 9], [-17, 25], [-29, 19], [-25, 7]]];
  for (const fin of fins) {
    shape(ctx, fin);
    inked(ctx, p, p.accent);
  }
  ctx.beginPath();
  ctx.moveTo(-25, -10);
  ctx.lineTo(8, -11);
  ctx.quadraticCurveTo(28, -8, 35, 0);
  ctx.quadraticCurveTo(28, 8, 8, 11);
  ctx.lineTo(-25, 10);
  ctx.closePath();
  inked(ctx, p, whiteIn(dark));
  ctx.fillStyle = moonlit('#e63946', dark);
  ctx.beginPath();
  ctx.moveTo(14, -10);
  ctx.quadraticCurveTo(28, -7, 34, 0);
  ctx.quadraticCurveTo(28, 7, 14, 10);
  ctx.fill();
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 6.5);
  ctx.fillStyle = moonlit('#5bb8f5', dark);
  circle(ctx, 0, 0, 3.8);
  ctx.restore();
};

/** Whoever was bouncing it, reaching after it once it's gone. */
function drawDribbler(ctx: Ctx, g: Parameters<Artist>[1], light: Light, ball: { x: number; y: number }): void {
  const { dark, plane, now } = light;
  const lost = g.t >= 0;
  const chest = FLOOR - 167;
  const head = FLOOR - 262 * CHILD;
  ctx.save();
  ctx.translate(g.x, FLOOR);
  ctx.scale(CHILD, CHILD);
  ctx.translate(-g.x, -FLOOR);
  drawPersonBody(ctx, figure({ x: g.x, y: chest, look: g.look, startledAt: lost ? now - g.t : -1 }), dark, plane, now, 7, {
    gaze: Math.atan2(ball.y - head, ball.x - g.x), mouth: !lost ? 'grin' : g.t < 1 ? 'gasp' : 'scared',
  });
  const hand: Point = lost ? [g.x - 62, chest - 62] : [g.x - 58, mix(chest + 42, chest + 6, Math.min(1, (FLOOR - ball.y) / 110))];
  limb(ctx, g, light, [g.x - 27, chest - 47], hand, -10);
  limb(ctx, g, light, [g.x + 27, chest - 47], lost ? [g.x + 58, chest - 78] : [g.x + 40, chest + 32], 12);
  ctx.restore();
}

const drawCrazyBall: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const ball = crazyPose(g, now);
  drawDribbler(ctx, g, light, ball);
  if (ball.there === 0) return;
  ctx.globalAlpha = ball.there;
  ctx.translate(ball.x, ball.y);
  ctx.rotate(ball.turned);
  // Six lumps, which is why there's no telling where it'll go.
  const lumps = Array.from({ length: 6 }, (_, i): Point => [Math.cos((i * Math.PI) / 3) * 12, Math.sin((i * Math.PI) / 3) * 12]);
  ctx.fillStyle = p.solid;
  for (const [x, y] of lumps) circle(ctx, x, y, 11);
  ctx.fillStyle = moonlit('#ff5d8f', dark);
  for (const [x, y] of lumps) circle(ctx, x, y, 7.5);
  circle(ctx, 0, 0, 12);
  ctx.strokeStyle = moonlit('#ffffff', dark);
  ctx.lineWidth = 3;
  line(ctx, [[-4, -5], [3, -7]]);
};

export const STRAYS_ART = {
  server: drawServer,
  rocket: drawRocket,
  crazyball: drawCrazyBall,
} satisfies GadgetArt;
