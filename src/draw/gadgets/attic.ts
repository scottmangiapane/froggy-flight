import { clamp } from '../../maths.ts';
import { AXE, axeAngle, axeGrip, batPose, ghostPose, spiderY } from '../../world/gadgets/attic.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { INK, night, whiteIn } from '../palettes.ts';
import { box, circle, curve, line, oval, type Point, polygon } from '../shapes.ts';
import { type Artist, eyes, frightened, type GadgetArt, star } from './kit.ts';

/** How everything that moves in attics looks. */

const drawGhost: Artist = (ctx, g, { dark, plane, now }) => {
  const { x, y, there } = ghostPose(g, now);
  // Solid only once it can hurt; until then, just a hint of an outline.
  const solid = there > 0.75;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x - 34, y + 46);
    ctx.lineTo(x - 34, y - 14);
    ctx.arc(x, y - 14, 34, Math.PI, 0);
    ctx.lineTo(x + 34, y + 46);
    for (let i = 0; i < 6; i++) {
      const at = x + 34 - ((i + 1) * 68) / 6;
      ctx.quadraticCurveTo(at + 5.7, y + (i % 2 ? 40 : 66) + Math.sin(now * 5 + i) * 3, at, y + 50);
    }
    ctx.closePath();
  };
  ctx.globalAlpha = solid ? 1 : 0.1 + there * 0.35;
  shape();
  ctx.fillStyle = whiteIn(dark);
  ctx.fill();
  ctx.strokeStyle = dark ? '#8e98d8' : '#4b4f7a';
  ctx.lineWidth = 5;
  if (!solid) ctx.setLineDash([10, 12]);
  ctx.stroke();
  ctx.setLineDash([]);
  const [gx, gy] = [Math.sign(plane.x - x) * 4, clamp((plane.y - y) * 0.04, -4, 4)];
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) oval(ctx, x + side * 12 + gx, y - 16 + gy, 5.5, 8);
  // One says boo; the other is just happy to be here.
  if (frightened(g, now) || g.look % 2 === 0) oval(ctx, x + gx, y + 8 + gy, 8, 5 + there * 6);
  else {
    ctx.beginPath();
    ctx.arc(x + gx, y + 2 + gy, 9, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = '#ff9fb1';
  ctx.globalAlpha *= 0.7;
  for (const side of [-1, 1]) oval(ctx, x + side * 22 + gx, y - 3 + gy, 6, 4);
};

const drawBat: Artist = (ctx, g, { p, dark, now }) => {
  const pose = batPose(g);
  ctx.translate(pose.x, pose.y);
  if (!pose.flying) {
    // Asleep upside down, wrapped in its wings.
    ctx.rotate(Math.sin(now * 30) * 0.12 * pose.stirring);
    ctx.fillStyle = p.solid;
    ctx.fillRect(-7, -36, 4, 18);
    ctx.fillRect(3, -36, 4, 18);
    oval(ctx, 0, -4, 14, 23);
    ctx.scale(1, -1);
    ctx.translate(0, -18);
  } else {
    const flap = Math.sin(now * 24);
    ctx.fillStyle = p.solid;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap * 0.5);
      ctx.beginPath();
      ctx.moveTo(6, -6);
      ctx.quadraticCurveTo(26, -30, 58, -14);
      ctx.quadraticCurveTo(48, -6, 46, 8);
      ctx.quadraticCurveTo(36, -2, 28, 12);
      ctx.quadraticCurveTo(20, 2, 6, 10);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 17);
  polygon(ctx, [[-15, -5], [-15, -28], [-2, -14]]);
  polygon(ctx, [[15, -5], [15, -28], [2, -14]]);
  if (pose.flying || pose.stirring > 0) {
    ctx.fillStyle = dark ? '#ffe066' : p.bright;
    for (const side of [-1, 1]) circle(ctx, side * 7, -2, 4.5);
    ctx.fillStyle = INK;
    for (const side of [-1, 1]) circle(ctx, side * 7 - 1.5, -2, 2);
  } else {
    ctx.strokeStyle = dark ? '#5a6296' : p.accent;
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) line(ctx, [[side * 7 - 4, -2], [side * 7 + 4, -2]]);
  }
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) polygon(ctx, [[side * 5 - 2.5, 7], [side * 5 + 2.5, 7], [side * 5, 13]]);
};

const drawSpider: Artist = (ctx, g, { p, dark, plane, now }) => {
  const y = spiderY(g, now);
  const since = g.poppedAt >= 0 ? now - g.poppedAt : -1;
  const falling = since >= 0 && y < FLOOR - 30;
  ctx.strokeStyle = whiteIn(dark);
  ctx.lineWidth = 2;
  if (since < 0) line(ctx, [[g.x, CEILING], [g.x, y - 18]]);
  else {
    // The top half springs back up, and the rest trails after the spider.
    const loose = (from: number, length: number, wave: number) =>
      line(ctx, Array.from({ length: 9 }, (_, i): Point => [g.x + Math.sin(i * 0.9 + now * 16) * wave * (i / 8), from + (length * i) / 8]));
    loose(CEILING, 26 + 60 * Math.exp(-since * 7), 9);
    if (falling) loose(y - 18, -46, 8);
  }
  // The rest of its web, in the corner above.
  ctx.globalAlpha = 0.45;
  for (const side of [-1, 1]) {
    line(ctx, [[g.x, CEILING + 40], [g.x + side * 62, CEILING]]);
    for (const [reach, sag] of [[24, 14], [44, 27]] as const) curve(ctx, [g.x, CEILING + sag], [g.x + side * reach * 0.6, CEILING + sag * 0.8], [g.x + side * reach, CEILING]);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const wiggle = Math.sin(now * 7 + i * 1.3 + side) * 4;
      // Legs in the air all the way down.
      const lift = (falling ? -44 : -22) + i * 13;
      line(ctx, [[g.x + side * 12, y + i * 3 - 4], [g.x + side * 32, y + lift + wiggle], [g.x + side * 37, y + lift + 21 + wiggle]]);
    }
  }
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, y, 23);
  eyes(ctx, g.x, y - 5, falling ? 9 : 8, falling ? 9.5 : 7.5, Math.atan2(plane.y - y, plane.x - g.x));
};

const drawKnight: Artist = (ctx, g, { p, dark, plane, now }) => {
  const steel = night('#aebbd0', dark);
  const pale = night('#d5deeb', dark);
  const { x } = g;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  const plate = (color: string, bx: number, by: number, w: number, h: number, r: number | number[]) => {
    ctx.fillStyle = color;
    box(ctx, bx, by, w, h, r);
    ctx.fill();
    ctx.stroke();
  };
  for (const side of [-1, 1]) {
    plate(steel, x + side * 16 - 12, FLOOR - 104, 24, 94, 6);
    plate(pale, x + side * 16 - 14, FLOOR - 70, 28, 18, 8);
    plate(pale, x + side * 16 - 18, FLOOR - 14, 32, 14, [10, 6, 0, 0]);
  }
  plate(steel, x - 34, FLOOR - 230, 68, 100, [18, 18, 10, 10]);
  plate(pale, x - 28, FLOOR - 134, 56, 36, [4, 4, 12, 12]);
  ctx.fillStyle = p.accent;
  star(ctx, x + 6, FLOOR - 186, 16);
  // Helmet with a plume. Somebody's in there.
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.moveTo(x, FLOOR - 288);
  ctx.bezierCurveTo(x + 6, FLOOR - 322, x + 58, FLOOR - 316, x + 48, FLOOR - 262);
  ctx.quadraticCurveTo(x + 34, FLOOR - 290, x, FLOOR - 288);
  ctx.fill();
  plate(steel, x - 28, FLOOR - 292, 56, 60, [28, 28, 10, 10]);
  ctx.fillStyle = INK;
  box(ctx, x - 24, FLOOR - 270, 40, 13, 5);
  ctx.fill();
  const awake = g.t >= 0;
  const blink = Math.sin(now * 0.9 + g.phase * 9) > 0.96;
  if (awake || (Math.abs(plane.x - x) < 620 && !blink)) {
    ctx.fillStyle = awake ? '#ff4d4d' : '#ffe066';
    for (const dx of [-14, 2]) circle(ctx, x + dx, FLOOR - 263.5, awake ? 4.5 : 3.2);
  }
  ctx.lineWidth = 3;
  for (const i of [0, 1, 2]) line(ctx, [[x - 14 + i * 10, FLOOR - 248], [x - 14 + i * 10, FLOOR - 240]]);
  // The axe turns in his fist.
  const grip = axeGrip(g);
  ctx.save();
  ctx.translate(grip.x, grip.y);
  ctx.rotate(axeAngle(g));
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 12;
  line(ctx, [[0, 60], [0, -AXE]]);
  ctx.strokeStyle = night('#a8703c', dark);
  ctx.lineWidth = 6;
  line(ctx, [[0, 58], [0, -AXE + 2]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.fillStyle = pale;
  ctx.beginPath();
  ctx.moveTo(6, -AXE + 8);
  ctx.lineTo(-10, -AXE + 6);
  ctx.quadraticCurveTo(-20, -AXE - 6, -30, -AXE - 4);
  ctx.quadraticCurveTo(-42, -AXE + 24, -30, -AXE + 52);
  ctx.quadraticCurveTo(-20, -AXE + 54, -10, -AXE + 42);
  ctx.lineTo(6, -AXE + 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 26;
  line(ctx, [[x - 26, FLOOR - 208], [grip.x, grip.y]]);
  ctx.strokeStyle = steel;
  ctx.lineWidth = 17;
  line(ctx, [[x - 26, FLOOR - 208], [grip.x, grip.y]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.fillStyle = pale;
  circle(ctx, grip.x, grip.y, 14);
  ctx.stroke();
  plate(steel, x + 24, FLOOR - 220, 20, 78, 10);
  plate(pale, x - 46, FLOOR - 236, 30, 28, 13);
  plate(pale, x + 18, FLOOR - 236, 30, 28, 13);
};

export const ATTIC_ART = {
  ghost: drawGhost,
  bat: drawBat,
  spider: drawSpider,
  knight: drawKnight,
} satisfies GadgetArt;
