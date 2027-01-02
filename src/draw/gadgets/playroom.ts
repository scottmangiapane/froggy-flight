import { clamp, clamp01 } from '../../maths.ts';
import type { Gadget } from '../../world/gadgets/gadget.ts';
import {
  balloonPose, CANNON, cannonAim, cannonBall, cannonFuse, dronePose, jackPose, KID, kidSpeed, mobilePoses, TRAIN, trainX,
} from '../../world/gadgets/playroom.ts';
import { CEILING, CHILD, FLOOR } from '../../world/space.ts';
import { drawNotes } from '../notes.ts';
import { blend, INK, moonlit, night, whiteIn } from '../palettes.ts';
import { drawPersonBody, figure } from '../people.ts';
import { box, circle, type Ctx, curve, drawGlow, FONT, line, oval, type Point, polygon } from '../shapes.ts';
import { airIn, type Artist, eyes, type GadgetArt, type Light, limb, star } from './kit.ts';

/** How everything that moves in playrooms looks. */

/** A quick burst where something popped. */
function drawBurst(ctx: Ctx, g: Gadget, now: number, color: string): void {
  const u = (now - g.poppedAt) / 0.28;
  if (u >= 1) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 6 * (1 - u) + 1;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.3;
    const from = g.size * (0.5 + u);
    line(ctx, [[g.x + Math.cos(a) * from, g.y + Math.sin(a) * from], [g.x + Math.cos(a) * (from + 15), g.y + Math.sin(a) * (from + 15)]]);
  }
}

const drawBalloon: Artist = (ctx, g, { p, dark, now }) => {
  const color = night([p.accent, p.bright, '#7b4fa3', '#3a86ff'][g.look % 4]!, dark);
  if (g.poppedAt >= 0) return drawBurst(ctx, g, now, color);
  const { x, y } = balloonPose(g, now);
  ctx.strokeStyle = p.decor2;
  ctx.lineWidth = 3;
  curve(ctx, [x, y + 34], [x + Math.sin(now * 2 + g.phase * 9) * 16, y + 62], [x - 4, y + 92]);
  ctx.fillStyle = color;
  oval(ctx, x, y, g.size, g.size * 1.12);
  polygon(ctx, [[x, y + 29], [x - 7, y + 39], [x + 7, y + 39]]);
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = dark ? 0.15 : 0.55;
  oval(ctx, x - 11, y - 14, 6, 10, 0.5);
};

const drawBubble: Artist = (ctx, g, { dark, now }) => {
  const white = whiteIn(dark);
  if (g.poppedAt >= 0) return drawBurst(ctx, g, now, white);
  const { x, y } = balloonPose(g, now);
  const wobble = Math.sin(now * 4 + g.phase * 9) * 1.5;
  ctx.fillStyle = white;
  ctx.globalAlpha = dark ? 0.12 : 0.38;
  oval(ctx, x, y, g.size + wobble, g.size - wobble);
  ctx.globalAlpha = dark ? 0.6 : 0.95;
  ctx.strokeStyle = white;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, g.size * 0.64, Math.PI * 1.05, Math.PI * 1.45);
  ctx.stroke();
};

const drawTrain: Artist = (ctx, g, { p, dark, now }) => {
  const [left, right] = [g.x - TRAIN.half, g.x + TRAIN.half];
  // A play table with a drawer for every truck.
  ctx.fillStyle = p.solid;
  box(ctx, left - 6, g.y + 4, right - left + 12, FLOOR - g.y - 4, 4);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const w = (right - left - 20) / 4;
    const x = left + 10 + i * w;
    ctx.fillStyle = i % 2 ? p.accent : night(p.bright, dark);
    box(ctx, x + 5, g.y + 28, w - 10, FLOOR - g.y - 42, 8);
    ctx.fill();
    ctx.fillStyle = whiteIn(dark);
    circle(ctx, x + w / 2, g.y + 50, 7);
  }
  const front = trainX(g, now);
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, CEILING, TRAIN.half * 2, FLOOR - CEILING);
  ctx.clip();
  // The engine leads, then two trucks of toys.
  ctx.translate(front, g.y);
  ctx.fillStyle = p.solid;
  ctx.fillRect(20, -13, TRAIN.length - 30, 5);
  ctx.fillStyle = night(p.bright, dark);
  box(ctx, 6, -36, 44, 28, [14, 4, 4, 4]);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, 40, -50, 26, 42, 4);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, 36, -54, 34, 7, 3);
  ctx.fill();
  ctx.fillRect(14, -50, 10, 16);
  ctx.fillRect(10, -54, 18, 6);
  ctx.fillStyle = dark ? '#ffe066' : '#fff8e6';
  box(ctx, 47, -43, 13, 13, 3);
  ctx.fill();
  for (const [x, color] of [[78, p.accent], [130, night(p.bright, dark)]] as const) {
    ctx.fillStyle = p.solid;
    if (x === 78) star(ctx, x + 14, -36, 13);
    else circle(ctx, x + 14, -34, 11);
    circle(ctx, x + 31, -32, 9);
    ctx.fillStyle = color;
    box(ctx, x, -32, 44, 24, 4);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  for (const x of [16, 34, 56, 88, 112, 140, 164]) {
    circle(ctx, x, -6, 7);
    ctx.fillStyle = p.decor2;
    circle(ctx, x + Math.cos(now * 9) * 3, -6 + Math.sin(now * 9) * 3, 2);
    ctx.fillStyle = p.solid;
  }
  // Puffs of smoke, left behind.
  ctx.fillStyle = whiteIn(dark);
  for (let i = 0; i < 4; i++) {
    const u = (now * 1.4 + i / 4) % 1;
    ctx.globalAlpha = (dark ? 0.25 : 0.7) * (1 - u);
    circle(ctx, 19 + u * 74, -58 - u * 40, 5 + u * 11);
  }
  ctx.restore();
  // The headlamp grows as it comes out of one tunnel, and dwindles into the other.
  const lamp = Math.min(clamp01((right + 15 - front) / 75), clamp01((front - left + 25) / 75));
  if (dark && lamp > 0) drawGlow(ctx, clamp(front, left, right), g.y - 22, 80 * lamp, '#ffe066');
  // Track and tunnels.
  ctx.fillStyle = p.solid;
  box(ctx, left - 28, g.y, TRAIN.half * 2 + 56, 16, 6);
  ctx.fill();
  ctx.fillStyle = p.accent;
  for (let x = left + 26; x < right - 20; x += 30) ctx.fillRect(x, g.y + 3, 14, 4);
  const warning = front > right - 10 ? Math.max(0, 1 - (front - right) / 120) : 0;
  for (const [x, lit] of [[left - 14, 0], [right + 14, warning]] as const) {
    ctx.fillStyle = p.solid;
    box(ctx, x - 30, g.y - 64, 60, 66, [30, 30, 0, 0]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, x - 22, g.y - 56, 44, 56, [22, 22, 0, 0]);
    ctx.fill();
    ctx.fillStyle = INK;
    box(ctx, x - 14, g.y - 44, 28, 44, [14, 14, 0, 0]);
    ctx.fill();
    if (lit > 0) {
      ctx.fillStyle = '#ffe066';
      circle(ctx, x - 2, g.y - 22, 4 + lit * 5);
      drawGlow(ctx, x - 2, g.y - 22, 20 + lit * 50, '#ffe066');
    }
  }
};

const drawJackbox: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { x, y, out, winding } = jackPose(g);
  const top = FLOOR - 74;
  const shiver = winding * Math.sin(now * 60) * 3;
  if (out > 0) {
    // The spring, then the clown.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    const coils = 11;
    line(ctx, Array.from({ length: coils + 1 }, (_, i): Point => {
      const u = i / coils;
      return [g.x + (x - g.x) * u + (i % 2 ? 13 : -13), top + (y + 24 - top) * u];
    }));
    ctx.fillStyle = p.accent;
    for (let i = -2; i <= 2; i++) circle(ctx, x + i * 13, y + 29, 10);
    ctx.fillStyle = night(p.bright, dark);
    for (const side of [-1, 1]) for (const [dx, dy] of [[31, -6], [28, 8], [25, -19]] as const) circle(ctx, x + side * dx, y + dy, 11);
    ctx.fillStyle = whiteIn(dark);
    circle(ctx, x, y, 30);
    eyes(ctx, x, y - 5, 11, 8, Math.atan2(plane.y - y, plane.x - x));
    ctx.fillStyle = '#e63946';
    circle(ctx, x, y + 5, 7);
    ctx.fillStyle = '#7a2331';
    ctx.beginPath();
    ctx.arc(x, y + 11, 12, 0.1, Math.PI - 0.1);
    ctx.fill();
    ctx.fillStyle = p.accent;
    polygon(ctx, [[x - 19, y - 24], [x + 5, y - 66], [x + 21, y - 22]]);
    ctx.fillStyle = p.solid;
    circle(ctx, x + 5, y - 66, 7);
  }
  ctx.translate(shiver, 0);
  // Its lid swings on a hinge: rattling as it winds up, then flipping right back.
  ctx.fillStyle = p.solid;
  ctx.save();
  ctx.translate(g.x + 47, top - 1);
  ctx.rotate(out > 0 ? 1.9 * out : winding * (0.05 + Math.sin(now * 47) * 0.02));
  box(ctx, -99, -5, 104, 11, 4);
  ctx.fill();
  ctx.restore();
  box(ctx, g.x - 50, top, 100, 74, [7, 2, 7, 7]);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, g.x - 42, top + 8, 84, 58, 4);
  ctx.fill();
  ctx.fillStyle = night(p.bright, dark);
  star(ctx, g.x, top + 38, 23);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x + 47, top - 1, 8);
  ctx.fillStyle = whiteIn(dark);
  circle(ctx, g.x + 47, top - 1, 3);
  // The handle turns as it winds up.
  const a = 0.6 + winding * 14;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[g.x - 50, top + 38], [g.x - 60, top + 38], [g.x - 60 + Math.cos(a) * 5, top + 38 + Math.sin(a) * 19]]);
  circle(ctx, g.x - 60 + Math.cos(a) * 5, top + 38 + Math.sin(a) * 19, 6);
};

const drawMobile: Artist = (ctx, g, { p, dark, now }) => {
  const hub = g.y - 70;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[g.x, CEILING], [g.x, hub]]);
  const colors = [night(p.bright, dark), whiteIn(dark), p.accent, whiteIn(dark)];
  const ornaments = mobilePoses(g, now).map((o, i) => ({ ...o, i })).sort((a, b) => a.depth - b.depth);
  // Paler than what they hold, as only the ornaments hurt, but not so pale that those seem to float.
  ctx.strokeStyle = blend(p.wall, p.solid, dark ? 0.75 : 0.5);
  for (const o of ornaments) {
    const end = hub + 10 + o.depth * 7;
    ctx.lineWidth = 5;
    line(ctx, [[g.x, hub], [o.x, end]]);
    ctx.lineWidth = 3;
    line(ctx, [[o.x, end], [o.x, o.y - 16]]);
  }
  circle(ctx, g.x, hub, 10);
  for (const o of ornaments) {
    const r = 23 + o.depth * 2;
    ctx.fillStyle = p.solid;
    if (o.i % 4 === 0) star(ctx, o.x, o.y, r + 6);
    else circle(ctx, o.x, o.y, r);
    ctx.fillStyle = colors[o.i]!;
    if (o.i === 0) star(ctx, o.x, o.y, r - 1);
    else circle(ctx, o.x, o.y, r - 4);
    if (o.i === 1) {
      // A moon.
      ctx.fillStyle = p.solid;
      circle(ctx, o.x + 8, o.y - 5, r - 9);
    } else if (o.i === 2) {
      // A ringed planet.
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(o.x, o.y, r + 5, 7, -0.3, 0, Math.PI);
      ctx.stroke();
    } else if (o.i === 3) {
      // A sleepy cloud.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(o.x + side * 8, o.y - 2, 4, 0, Math.PI);
        ctx.stroke();
      }
    }
  }
  drawNotes(ctx, g.x - 145, g.y + 20, now, dark);
};

const drawBlock: Artist = (ctx, g, { p, dark }) => {
  const [x, y] = [g.x - 31, g.y - 62];
  ctx.fillStyle = p.solid;
  box(ctx, x + 1, y + 1, 60, 60, 7);
  ctx.fill();
  const face = [p.accent, night(p.bright, dark), night('#fff8e6', dark)][(g.look + Math.round(g.y / 62)) % 3]!;
  ctx.fillStyle = face;
  box(ctx, x + 6, y + 6, 50, 50, 5);
  ctx.fill();
  ctx.fillStyle = dark ? '#8e98d8' : p.solid;
  ctx.font = `800 38px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String.fromCharCode(65 + (g.look % 26)), g.x, g.y - 29);
};

const drawCannon: Artist = (ctx, g, { p, dark, now }) => {
  const ball = cannonBall(g, now);
  const fuse = cannonFuse(g, now);
  const kick = ball ? Math.max(0, 1 - ball.f * 5) : 0;
  const aim = cannonAim(g, now);
  const hinge: Point = [g.x + CANNON.hinge.x, FLOOR - CANNON.hinge.up];
  if (ball) {
    // A puff of smoke, then the ball: soft foam, with a stripe.
    ctx.fillStyle = whiteIn(dark);
    const u = ball.f * 1.8;
    if (u < 1) {
      ctx.globalAlpha = 0.8 * (1 - u);
      const out = 100 + u * 35;
      for (const [dx, dy, r] of [[0, 0, 15], [-18, -12, 11], [-16, 13, 10], [13, -14, 9]] as const) {
        circle(ctx, hinge[0] - Math.cos(aim) * out + dx * (1 + u), hinge[1] - Math.sin(aim) * out + dy * (1 + u), r * (0.7 + u));
      }
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.globalAlpha = ball.there;
    ctx.translate(ball.x, ball.y);
    ctx.rotate(-ball.f * 9);
    ctx.fillStyle = p.solid;
    circle(ctx, 0, 0, CANNON.ball + 1);
    ctx.fillStyle = moonlit('#ff5d8f', dark);
    circle(ctx, 0, 0, CANNON.ball - 3);
    ctx.fillStyle = whiteIn(dark);
    ctx.fillRect(-CANNON.ball + 4, -3.5, CANNON.ball * 2 - 8, 7);
    ctx.restore();
  }
  // A wooden prop behind it, holding it up.
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 15], [night('#c98a4b', dark), 7]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [hinge, [g.x + CANNON.prop - 4, FLOOR - 8]]);
  }
  // The barrel narrows towards its end, and swells just before it goes.
  ctx.save();
  ctx.translate(...hinge);
  ctx.rotate(aim);
  const swell = !ball && fuse > 0.8 ? 1 + Math.sin(now * 45) * 0.03 + (fuse - 0.8) * 0.5 : 1;
  ctx.translate(kick * 10, 0);
  ctx.scale(1, swell);
  for (const [color, inset] of [[p.solid, 0], [p.accent, 6]] as const) {
    ctx.fillStyle = color;
    circle(ctx, 4, 0, 26 - inset);
    polygon(ctx, [[4, inset - 26], [inset - 84, inset - 20], [inset - 84, 20 - inset], [4, 26 - inset]]);
  }
  ctx.fillStyle = p.solid;
  box(ctx, -91, -25, 17, 50, 5);
  ctx.fill();
  ctx.fillStyle = whiteIn(dark);
  star(ctx, -38, 0, 12);
  ctx.restore();
  // A sparkling fuse, burning down.
  if (!ball) {
    const [fx, fy] = [g.x + 36 + 16 * (1 - fuse), FLOOR - 44 - 24 * (1 - fuse)];
    ctx.strokeStyle = whiteIn(dark);
    ctx.lineWidth = 4;
    line(ctx, [[g.x + 32, FLOOR - 42], [fx, fy]]);
    if (dark) drawGlow(ctx, fx, fy, 50, '#ffb347');
    ctx.fillStyle = '#ffd43b';
    star(ctx, fx, fy, 10 + Math.sin(now * 30) * 3, now * 6);
  }
  // A toy wheel.
  const { wheel } = CANNON;
  for (const [color, r] of [[p.solid, wheel], [night(p.bright, dark), wheel - 7], [p.solid, 5]] as const) {
    ctx.fillStyle = color;
    circle(ctx, g.x + 4, FLOOR - wheel, r);
  }
};

/** The child flying it: happy, until a frog turns up. Then they jump out of their skin and run. */
function drawPilot(ctx: Ctx, g: Gadget, light: Light): void {
  const { p, dark, plane, now } = light;
  const running = kidSpeed(g) > 0;
  const chest = FLOOR - 167;
  const seen = g.t >= 0;
  const jump = seen && g.t < KID.fright ? Math.sin((g.t / KID.fright) * Math.PI) * 26 : 0;
  const drone = dronePose(g, now);
  ctx.save();
  ctx.translate(g.x, FLOOR - jump);
  // Leans into it.
  ctx.rotate(running ? 0.09 : 0);
  ctx.scale(CHILD, CHILD);
  ctx.translate(-g.x, -FLOOR);
  drawPersonBody(ctx, figure({ x: g.x, y: chest, look: g.look, startledAt: seen ? now - g.t : -1, walk: running ? 1 : 0 }), dark, plane, now, 17, {
    gaze: seen ? Math.atan2(plane.y - (FLOOR - 262 * CHILD), plane.x - g.x) : Math.atan2(drone.y - (FLOOR - 262 * CHILD), drone.x - g.x),
    mouth: !seen ? 'grin' : g.t < KID.fright ? 'gasp' : 'scared',
  });
  if (running) {
    // Beads of sweat, left behind.
    ctx.fillStyle = dark ? '#8e98d8' : '#5bb8f5';
    for (let i = 0; i < 3; i++) {
      const u = (now * 2.2 + i / 3) % 1;
      circle(ctx, g.x - 36 - u * 34, chest - 112 - Math.sin(u * Math.PI) * 18 + i * 9, 6 * (1 - u));
    }
  }
  const bob = running ? Math.sin(now * 17) * 5 : 0;
  const pad: Point = [g.x + 10, chest + 2 + bob];
  limb(ctx, g, light, [g.x - 27, chest - 47], [pad[0] - 20, pad[1] + 2], -14);
  limb(ctx, g, light, [g.x + 27, chest - 47], [pad[0] + 20, pad[1] + 2], 14);
  // The controls, with an aerial.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 4;
  line(ctx, [[pad[0] + 12, pad[1] - 8], [pad[0] + 22, pad[1] - 36]]);
  ctx.fillStyle = p.solid;
  box(ctx, pad[0] - 21, pad[1] - 11, 42, 24, 6);
  ctx.fill();
  ctx.fillStyle = p.accent;
  for (const side of [-1, 1]) circle(ctx, pad[0] + side * 11, pad[1] + 1, 5);
  ctx.fillStyle = Math.sin(now * 6) > 0 ? '#ff4d4d' : '#5a1f2a';
  circle(ctx, pad[0] + 22, pad[1] - 37, 4.5);
  ctx.restore();
}

const drawDrone: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { x, y, tilt } = dronePose(g, now);
  drawPilot(ctx, g, light);
  // Air pushed down.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const u = (now * 1.5 + i / 6) % 1;
    const lane = x + ((i % 3) - 1) * 34;
    ctx.globalAlpha = 0.8 * airIn(dark) * Math.sin(u * Math.PI);
    curve(ctx, [lane, y + 24 + u * 190], [lane + 7, y + 40 + u * 190], [lane, y + 58 + u * 190]);
  }
  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  line(ctx, [[-38, -4], [38, -4]]);
  ctx.lineWidth = 5;
  line(ctx, [[-14, 14], [-20, 26]]);
  line(ctx, [[14, 14], [20, 26]]);
  for (const side of [-1, 1]) {
    // Red on one side and green on the other, like an aeroplane.
    const lamp = side < 0 ? '#ff4d4d' : '#4ade80';
    if (dark) drawGlow(ctx, side * 38, 3, 24, lamp);
    ctx.fillStyle = lamp;
    circle(ctx, side * 38, 3, 4.5);
    ctx.fillStyle = p.solid;
    ctx.fillRect(side * 38 - 4, -15, 8, 14);
    ctx.fillStyle = p.accent;
    const reach = Math.max(7, Math.abs(Math.cos(now * 47 + side)) * 27);
    box(ctx, side * 38 - reach, -18, reach * 2, 6, 3);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  box(ctx, -23, -16, 46, 36, 15);
  ctx.fill();
  // One big curious lens.
  ctx.fillStyle = dark ? '#6f8fdc' : '#ffffff';
  circle(ctx, -4, 2, 11);
  ctx.fillStyle = INK;
  circle(ctx, -7, 2, 6);
  ctx.fillStyle = Math.sin(now * 6) > 0 ? '#ff4d4d' : '#5a1f2a';
  circle(ctx, 15, -7, 3.5);
};

export const PLAYROOM_ART = {
  train: drawTrain,
  jackbox: drawJackbox,
  balloon: drawBalloon,
  bubble: drawBubble,
  mobile: drawMobile,
  block: drawBlock,
  cannon: drawCannon,
  drone: drawDrone,
} satisfies GadgetArt;
