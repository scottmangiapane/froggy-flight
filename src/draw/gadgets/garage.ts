import { mix } from '../../maths.ts';
import {
  alarmOn, BICYCLE, bikePose, ENGINE, engineAngle, PING_PONG, pingPong, shutterY, SMALL_BIKE, TYRE, tyrePose, WHEEL,
} from '../../world/gadgets/garage.ts';
import { CEILING, CHILD, FLOOR } from '../../world/space.ts';
import { blend, clothIn, INK, moonlit, night, type Palette } from '../palettes.ts';
import { drawArm, drawHead, drawPersonBody, features, figure, skinIn } from '../people.ts';
import { box, circle, type Ctx, curve, drawGlow, line, outline, oval, type Point, polygon } from '../shapes.ts';
import type { Gadget } from '../../world/gadgets/gadget.ts';
import type { Artist, GadgetArt } from './kit.ts';

/** How everything that moves in the garage looks. */

const RUBBER = '#23233a';

/** What somebody wears to mend a car. */
const OVERALLS = ['#3d6fb4', '#4a7c59', '#7a5c99'] as const;

/** How far along from the middle of the car their chest is, and how far up. */
const MECHANIC = { chest: 165, up: 46 };

/** So that tyres stand out in the dark, as everything's nearly black. */
const tread = (dark: boolean) => (dark ? '#3a4470' : '#4a4a68');

/** A wheel standing up, with spokes to show it turning. */
function wheel(ctx: Ctx, x: number, y: number, r: number, turn: number, dark: boolean, hub: string): void {
  ctx.fillStyle = tread(dark);
  circle(ctx, x, y, r);
  ctx.fillStyle = RUBBER;
  circle(ctx, x, y, r - 3);
  ctx.fillStyle = hub;
  circle(ctx, x, y, r * 0.56);
  ctx.strokeStyle = RUBBER;
  ctx.lineCap = 'butt';
  ctx.lineWidth = r * 0.11;
  for (let i = 0; i < 3; i++) {
    const a = turn + (i * Math.PI) / 3;
    const [dx, dy] = [Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56];
    line(ctx, [[x - dx, y - dy], [x + dx, y + dy]]);
  }
  ctx.fillStyle = hub;
  circle(ctx, x, y, r * 0.18);
}

/** The family's car, packed for a trip. */
const drawCar: Artist = (ctx, g, { p, dark, now }) => {
  const since = now - g.startledAt;
  const on = alarmOn(g, now);
  const { x } = g;
  const at = (dx: number, up: number): Point => [x + dx, FLOOR - up];
  const paint = p.accent;
  const steel = night('#c9d2e8', dark);
  // A puddle of oil, which has been somebody's next job for a while.
  ctx.fillStyle = dark ? '#05060f' : blend(p.floor, INK, 0.6);
  oval(ctx, x - 10, FLOOR + 1, 90, 5);
  // A long, square body with a cabin that goes right to the back.
  ctx.lineJoin = 'round';
  const cabin: Point[] = [at(-133, 146), at(-80, 249), at(262, 249), at(285, 146)];
  ctx.lineWidth = 12;
  for (const color of [p.solid, paint]) {
    ctx.fillStyle = ctx.strokeStyle = color;
    box(ctx, x - 299, FLOOR - 150, 594, 112, [28, 20, 16, 16]);
    if (color === p.solid) ctx.stroke();
    ctx.fill();
    if (color === p.solid) outline(ctx, cabin);
    polygon(ctx, cabin);
  }
  // Windows.
  ctx.fillStyle = p.solid;
  polygon(ctx, [at(-116, 152), at(-70, 241), at(253, 241), at(271, 152)]);
  ctx.fillStyle = dark ? '#33406b' : '#d6f0ff';
  polygon(ctx, [at(-103, 159), at(-65, 234), at(39, 234), at(39, 159)]);
  polygon(ctx, [at(53, 159), at(53, 234), at(153, 234), at(153, 159)]);
  polygon(ctx, [at(167, 159), at(167, 234), at(246, 234), at(260, 159)]);
  // A frog on the dashboard, nodding.
  const nod = Math.sin(now * 2.2) * 1.2 + (since < 2.5 ? Math.sin(since * 19) * 7 * (1 - since / 2.5) : 0);
  const [fx, fy] = at(-52, 175);
  ctx.fillStyle = dark ? '#3d7a4b' : '#4cb963';
  oval(ctx, fx, fy + 11, 9, 7);
  oval(ctx, fx + nod * 0.7, fy, 12, 9);
  for (const side of [-1, 1]) circle(ctx, fx + nod + side * 6, fy - 8, 4.5);
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) circle(ctx, fx + nod + side * 6 - 1, fy - 8, 2.2);
  // A headrest, and bags piled up in the back.
  ctx.fillStyle = p.solid;
  box(ctx, x + 9, FLOOR - 211, 25, 54, [10, 10, 0, 0]);
  ctx.fill();
  box(ctx, x + 120, FLOOR - 211, 25, 54, [10, 10, 0, 0]);
  ctx.fill();
  ctx.fillStyle = night('#c98f55', dark);
  ctx.fillRect(x + 173, FLOOR - 196, 44, 37);
  ctx.fillStyle = dark ? '#4a5a94' : p.bright;
  box(ctx, x + 207, FLOOR - 187, 42, 28, 10);
  ctx.fill();
  // Doors with handles, and a stripe.
  ctx.strokeStyle = blend(paint, INK, 0.28);
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  line(ctx, [at(-106, 149), at(-100, 54), at(46, 54), at(46, 149)]);
  line(ctx, [at(46, 54), at(122, 54), at(160, 102), at(160, 149)]);
  ctx.fillStyle = blend(paint, '#ffffff', dark ? 0.1 : 0.4);
  ctx.fillRect(x - 294, FLOOR - 109, 584, 9);
  ctx.fillStyle = p.solid;
  for (const dx of [5, 120]) {
    box(ctx, x + dx, FLOOR - 138, 30, 9, 4);
    ctx.fill();
  }
  // Bumpers and lights.
  ctx.fillStyle = steel;
  for (const dx of [-316, 266]) {
    box(ctx, x + dx, FLOOR - 70, 48, 19, 9.5);
    ctx.fill();
  }
  if (on) {
    drawGlow(ctx, x - 288, FLOOR - 121, 170, '#fff3b0');
    drawGlow(ctx, x + 288, FLOOR - 121, 110, '#ff6b6b');
  }
  ctx.fillStyle = p.solid;
  circle(ctx, x - 276, FLOOR - 121, 21);
  box(ctx, x + 268, FLOOR - 142, 24, 46, 6);
  ctx.fill();
  ctx.fillStyle = on ? '#fffbe0' : dark ? '#4a5a94' : '#fff3c4';
  circle(ctx, x - 276, FLOOR - 121, 15);
  ctx.fillStyle = on ? '#ff8787' : night('#e63946', dark);
  box(ctx, x + 273, FLOOR - 137, 14, 36, 4);
  ctx.fill();
  for (const dx of [-186, 192]) {
    ctx.fillStyle = p.solid;
    circle(ctx, x + dx, FLOOR - 54, 61);
    wheel(ctx, x + dx, FLOOR - 49, 49, 0.4, dark, steel);
  }
  if (!on) return;
  // Honk!
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  for (const [side, from] of [[-1, x - 318], [1, x + 312]] as const) {
    for (const a of [-0.6, 0, 0.6]) {
      line(ctx, [[from + side * Math.cos(a) * 12, FLOOR - 138 + Math.sin(a) * 24], [from + side * Math.cos(a) * 32, FLOOR - 138 + Math.sin(a) * 52]]);
    }
  }
};

const drawMotorbike: Artist = (ctx, g, { p, dark, now, plane }) => {
  const { up, revving, along, on, hip, shoulder, head, front, bar, peg, angle } = bikePose(g, now);
  const steel = night('#c9d2e8', dark);
  const { shirt } = features(g.look);
  const leathers = night(shirt, dark, 0.72);
  const back = on(0, 0);
  // Turned round to face you.
  ctx.save();
  ctx.translate(2 * g.x, 0);
  ctx.scale(-1, 1);
  // Exhaust, thickest while it's revving.
  const puffs = revving || up > 0.1 ? 5 : 2;
  ctx.fillStyle = dark ? '#8e98d8' : '#ffffff';
  for (let i = 0; i < puffs; i++) {
    const u = (now * 1.5 + i / puffs) % 1;
    ctx.globalAlpha = (dark ? 0.3 : 0.6) * Math.sin(u * Math.PI);
    circle(ctx, back[0] - 51 - u * 80, back[1] - 5 - u * 28, 6 + u * 13);
  }
  ctx.globalAlpha = 1;
  const spin = along / WHEEL + (revving ? now * 15 : 0);
  wheel(ctx, ...back, WHEEL, spin, dark, steel);
  wheel(ctx, ...front, WHEEL, along / WHEEL / 3, dark, steel);
  const thick = (points: Point[], w: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, points);
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  // Forks, frame and silencer.
  thick([front, on(164, 78), bar], 14, p.solid);
  thick([front, on(164, 78)], 6, steel);
  thick([back, on(65, 16), on(130, 26), on(159, 81)], 18, p.solid);
  thick([on(62, 3), on(-34, 13)], 18, p.solid);
  thick([on(57, 3), on(-31, 13)], 9, steel);
  // Engine, with fins.
  thick([on(81, 29), on(117, 31)], 41, p.solid);
  for (const dy of [16, 29, 42]) thick([on(73, dy), on(122, dy + 1)], 5, steel);
  // Seat and tank.
  thick([on(-8, 70), on(62, 65)], 21, p.solid);
  thick([on(88, 70), on(135, 73)], 45, p.solid);
  thick([on(88, 70), on(135, 73)], 33, p.accent);
  thick([on(88, 65), on(132, 66)], 6, p.bright);
  // Headlamp.
  const lamp = on(184, 88);
  if (dark) drawGlow(ctx, ...lamp, 110, '#fff3b0');
  ctx.fillStyle = p.solid;
  circle(ctx, ...lamp, 16);
  ctx.fillStyle = '#fff3b0';
  circle(ctx, ...lamp, 11);

  // The rider: boot, leg, body, arm.
  const knee: Point = [(hip[0] + peg[0]) / 2 + mix(26, 17, up), (hip[1] + peg[1]) / 2 - mix(14, 13, up)];
  thick([hip, knee, peg], 28, p.solid);
  thick([hip, knee, peg], 21, blend(leathers, INK, 0.45));
  ctx.save();
  ctx.translate(...peg);
  ctx.rotate(-angle);
  ctx.fillStyle = p.solid;
  box(ctx, -13, -6, 34, 17, 7);
  ctx.fill();
  ctx.restore();
  thick([hip, shoulder], 46, p.solid);
  thick([hip, shoulder], 38, leathers);
  // A stripe down the back of the jacket.
  thick([[hip[0] - 9, hip[1] - 4], [shoulder[0] - 11, shoulder[1] + 4]], 6, night('#fff8e6', dark));
  const elbow: Point = [(shoulder[0] + bar[0]) / 2, (shoulder[1] + bar[1]) / 2 + mix(17, 5, up)];
  thick([shoulder, elbow, bar], 23, p.solid);
  thick([shoulder, elbow, bar], 16, blend(leathers, '#ffffff', dark ? 0.05 : 0.16));
  ctx.fillStyle = p.solid;
  circle(ctx, ...bar, 11);
  // Helmet, watching the plane go by.
  const gaze = Math.atan2(plane.y - head[1], 2 * g.x - plane.x - head[0]);
  ctx.fillStyle = p.solid;
  circle(ctx, ...head, 29);
  ctx.fillStyle = p.bright;
  circle(ctx, ...head, 24);
  ctx.fillStyle = INK;
  const look = Math.cos(gaze);
  box(ctx, head[0] - 17 + look * 7, head[1] - 9, 34, 17, 8);
  ctx.fill();
  ctx.fillStyle = '#8ec5ff';
  box(ctx, head[0] - 11 + look * 9, head[1] - 6, 13, 5, 2);
  ctx.fill();
  ctx.restore();
};

const drawTyre: Artist = (ctx, g, { p, dark, now, plane }) => {
  const t = tyrePose(g, now);
  const away = t.hop > 0;
  const chest = FLOOR - 167;
  const { shirt, skin } = features(g.look);
  // Up and down with the handle.
  const push = away ? 0 : 0.5 - 0.5 * Math.cos(t.full * 5 * Math.PI * 2);
  const handle = FLOOR - 74 + push * 26;
  const pumpX = g.x - 34;
  // There's a torch strapped to their head, which they keep on the tyre.
  const [lampX, lampY] = [g.x - 15, FLOOR - 262 * CHILD - 13];
  if (dark && t.there > 0) {
    const [dx, dy] = [t.x - lampX, t.y - lampY];
    const far = Math.hypot(dx, dy);
    const wide = (t.r + 26) / far;
    const reach = 1 + (t.r + 34) / far;
    const beam = ctx.createLinearGradient(lampX, lampY, lampX + dx * reach, lampY + dy * reach);
    beam.addColorStop(0, 'rgba(255, 243, 176, 0.5)');
    beam.addColorStop(0.75, 'rgba(255, 243, 176, 0.2)');
    beam.addColorStop(1, 'rgba(255, 243, 176, 0)');
    ctx.fillStyle = beam;
    ctx.globalAlpha = t.there;
    polygon(ctx, [
      [lampX, lampY], [lampX + (dx - dy * wide) * reach, lampY + (dy + dx * wide) * reach], [lampX + (dx + dy * wide) * reach, lampY + (dy - dx * wide) * reach],
    ]);
    ctx.globalAlpha = 1;
  }
  // Hose, until it's blown off.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  if (away) curve(ctx, [pumpX, FLOOR - 12], [pumpX - 20, FLOOR + 2], [pumpX - 38, FLOOR - 5 - Math.abs(Math.sin(now * 13)) * 9 * Math.max(0, 1 - (t.hop - 1))]);
  else curve(ctx, [pumpX, FLOOR - 12], [pumpX - 14, FLOOR - 1], [t.x + t.r * 0.5, FLOOR - 6]);
  ctx.save();
  ctx.translate(g.x, FLOOR);
  ctx.scale(CHILD, CHILD);
  ctx.translate(-g.x, -FLOOR);
  const gaze = Math.atan2(t.y - (FLOOR - 262 * CHILD), t.x - g.x);
  drawPersonBody(ctx, figure({ x: g.x, y: chest, look: g.look, startledAt: -1 }), dark, plane, now, 7, { gaze, mouth: away ? 'gasp' : 'grin' });
  ctx.restore();
  // The pump, and both hands on it.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[pumpX, FLOOR - 40], [pumpX, handle]]);
  ctx.fillStyle = p.solid;
  box(ctx, pumpX - 9, FLOOR - 52, 18, 50, 5);
  ctx.fill();
  box(ctx, pumpX - 17, FLOOR - 8, 34, 8, 3);
  ctx.fill();
  ctx.fillStyle = p.accent;
  ctx.fillRect(pumpX - 5, FLOOR - 46, 10, 34);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  line(ctx, [[pumpX - 16, handle], [pumpX + 16, handle]]);
  const sleeve = clothIn(shirt, dark);
  // The arms are drawn at the child's size.
  const small = (x: number, y: number): Point => [g.x + (x - g.x) / CHILD, FLOOR + (y - FLOOR) / CHILD];
  ctx.save();
  ctx.translate(g.x, FLOOR);
  ctx.scale(CHILD, CHILD);
  ctx.translate(-g.x, -FLOOR);
  for (const side of [1, -1]) {
    const hand: Point = away
      // Hands to their head: that wasn't supposed to happen.
      ? [g.x + side * 34, chest - 92]
      : small(pumpX + side * 11, handle);
    drawArm(ctx, [g.x + side * 27, chest - 47], hand, away ? side * 26 : side * 10, 0, p.solid, sleeve, skinIn(skin, dark));
  }
  ctx.restore();
  // The torch.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 23, lampY - 4, 46, 8, 3);
  ctx.fill();
  ctx.fillStyle = p.solid;
  circle(ctx, lampX, lampY, 9);
  ctx.fillStyle = dark ? '#fffbe0' : '#fff3c4';
  circle(ctx, lampX, lampY, 5.5);
  if (t.there <= 0) return;
  ctx.save();
  ctx.globalAlpha = t.there;
  ctx.translate(t.x, t.y);
  if (away && t.hop <= TYRE.hops) {
    // Flattens a little as it leaves the ground, then again as it lands.
    const near = Math.max(0, 1 - (FLOOR - t.r - t.y) / 40);
    ctx.translate(0, near * 5);
    ctx.scale(1 + near * 0.12, 1 - near * 0.14);
  }
  // Lit by the torch, so it's no darker with the lights off.
  wheel(ctx, 0, 0, t.r, t.spin, false, '#9aa3bd');
  ctx.restore();
};

/** An engine on a chain, halfway through being mended. It drips. */
const drawEngine: Artist = (ctx, g, { p, dark, now }) => {
  const steel = night('#c9d2e8', dark);
  const a = engineAngle(g, now);
  ctx.fillStyle = dark ? '#05060f' : blend(p.floor, INK, 0.6);
  oval(ctx, g.x, FLOOR + 1, 46, 5);
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.fillStyle = p.solid;
  box(ctx, -32, 0, 64, 22, [0, 0, 8, 8]);
  ctx.fill();
  ctx.rotate(-a);
  for (let at = 18, i = 0; at < g.size - 18; at += 11, i++) {
    ctx.fillStyle = p.solid;
    box(ctx, i % 2 ? -4 : -7, at, i % 2 ? 8 : 14, 15, 4);
    ctx.fill();
    if (i % 2) continue;
    ctx.fillStyle = steel;
    box(ctx, -3, at + 4, 6, 7, 3);
    ctx.fill();
  }
  ctx.translate(0, g.size);
  const { half, height } = ENGINE;
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-20, 6], [0, -20], [20, 6]]);
  box(ctx, -half, 0, half * 2, height, 11);
  ctx.fill();
  // Rocker cover, cylinders with fins, and the sump.
  ctx.fillStyle = p.accent;
  box(ctx, -half + 7, 7, half * 2 - 14, 17, 6);
  ctx.fill();
  ctx.fillStyle = steel;
  for (const dx of [-29, 0, 29]) for (const y of [31, 39, 47]) ctx.fillRect(dx - 11, y, 22, 4);
  box(ctx, -half + 13, 60, half * 2 - 26, 20, 7);
  ctx.fill();
  // The fan on the front.
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 70, 7);
  ctx.fillStyle = p.bright;
  for (const dx of [-29, 0, 29]) ctx.fillRect(dx - 3, 1, 6, 8);
  ctx.restore();
  // A drip, from wherever it is.
  const u = (now * 0.55 + g.phase) % 1;
  const from = CEILING + Math.cos(a) * (g.size + height);
  ctx.fillStyle = dark ? '#3a4470' : INK;
  const x = g.x + Math.sin(a) * (g.size + height);
  if (u < 0.4) oval(ctx, x, from + 2 + u * 8, 3.5, 3 + u * 8);
  else oval(ctx, g.x, from + 8 + ((u - 0.4) / 0.6) ** 2 * (FLOOR - from - 10), 3.5, 7);
};

/** A bicycle with its hubs at y, its wheels turning if time does. */
function bicycle(ctx: Ctx, x0: number, y: number, p: Palette, dark: boolean, now: number, paint: string): void {
  const { apart, radius } = BICYCLE;
  const [back, front] = [x0 - apart, x0 + apart];
  const steel = night('#c9d2e8', dark);
  ctx.lineCap = 'butt';
  for (const [x, speed] of [[back, 0.5], [front, 0.9]] as const) {
    ctx.strokeStyle = steel;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = now * speed + (i * Math.PI) / 4;
      line(ctx, [[x - Math.cos(a) * 47, y - Math.sin(a) * 47], [x + Math.cos(a) * 47, y + Math.sin(a) * 47]]);
    }
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(x, y, radius - 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = p.solid;
    circle(ctx, x, y, 8);
  }
  ctx.lineCap = ctx.lineJoin = 'round';
  const crank: Point = [x0 - 6, y + 6];
  const seat: Point = [x0 - 38, y - 67];
  const neck: Point = [x0 + 52, y - 67];
  for (const [color, w] of [[p.solid, 16], [paint, 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[back, y], crank, neck, seat, crank]);
    line(ctx, [[back, y], seat]);
    line(ctx, [neck, [front, y]]);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [seat, [x0 - 42, y - 84]]);
  line(ctx, [neck, [x0 + 48, y - 90], [x0 + 75, y - 90]]);
  ctx.fillStyle = p.solid;
  box(ctx, x0 - 67, y - 96, 48, 14, 7);
  ctx.fill();
  // Pedals, and a bell.
  circle(ctx, ...crank, 12);
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    const [px, py] = [crank[0] + side * 12, crank[1] + side * 28];
    line(ctx, [crank, [px, py]]);
    box(ctx, px - 13, py - 4.5, 26, 9, 4);
    ctx.fill();
  }
  ctx.fillStyle = night('#ffd43b', dark);
  circle(ctx, x0 + 53, y - 98, 6.5);
}

/** A bicycle, slung out of the way until the weather's better. Its wheels never quite stop. */
const drawBicycle: Artist = (ctx, g, { p, dark, now }) => {
  const y = g.y - BICYCLE.radius;
  const steel = night('#c9d2e8', dark);
  ctx.lineCap = 'butt';
  // Ropes and pulleys.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  for (const x of [g.x - 43, g.x + 55]) {
    line(ctx, [[x, CEILING], [x, y - 84]]);
    ctx.fillStyle = p.solid;
    box(ctx, x - 13, CEILING, 26, 12, [0, 0, 6, 6]);
    ctx.fill();
    circle(ctx, x, CEILING + 20, 10);
    ctx.fillStyle = steel;
    circle(ctx, x, CEILING + 20, 4);
  }
  bicycle(ctx, g.x, y, p, dark, now, p.accent);
};

/** Two bikes on their stands: a grown-up's, and a child's with a basket and streamers. */
const drawBikes: Artist = (ctx, g, { p, dark, now }) => {
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[g.x - 12, FLOOR - 55], [g.x - 32, FLOOR - 3]]);
  bicycle(ctx, g.x, FLOOR - BICYCLE.radius, p, dark, 0.3, p.accent);
  const { along, size } = SMALL_BIKE;
  ctx.save();
  ctx.translate(g.x + along, FLOOR - BICYCLE.radius * size);
  ctx.scale(size, size);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[-12, 0], [-32, BICYCLE.radius - 4]]);
  bicycle(ctx, 0, 0, p, dark, 0.8, night(p.bright, dark));
  // A basket, with somebody's bear in it.
  ctx.fillStyle = night('#a8703f', dark);
  circle(ctx, 102, -111, 19);
  for (const side of [-1, 1]) circle(ctx, 102 + side * 14, -128, 8);
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) circle(ctx, 102 + side * 7, -114, 3);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[67, -102], [139, -102], [129, -52], [77, -52]]);
  ctx.fillStyle = night('#e3b981', dark);
  polygon(ctx, [[74, -96], [132, -96], [124, -58], [82, -58]]);
  // Streamers from the handlebar.
  ctx.lineWidth = 5;
  for (const [i, color] of ['#ff6b6b', '#4dabf7', '#ffd43b'].entries()) {
    ctx.strokeStyle = night(color, dark);
    curve(ctx, [70, -88], [44 - i * 4, -88 + i * 7], [35 - i * 7 + Math.sin(now * 2 + i) * 4, -64 + i * 10]);
  }
  ctx.restore();
};

/** Two friends, a folding table, and a very long rally. */
const drawPingPong: Artist = (ctx, g, { p, dark, now, plane }) => {
  const { half, table, player, ball } = PING_PONG;
  const { x, y, paddles } = pingPong(g, now);
  const chest = FLOOR - 167;
  ([-1, 1] as const).forEach((side, i) => {
    const px = g.x + side * player;
    // Someone different in every way.
    const look = g.look + i * 106;
    const { shirt, skin } = features(look);
    const sleeve = clothIn(shirt, dark);
    const gaze = Math.atan2(y - (FLOOR - 262), x - px);
    drawPersonBody(ctx, figure({ x: px, y: chest, look, startledAt: -1 }), dark, plane, now, 7, { gaze, mouth: i ? 'grin' : 'open' });
    ctx.lineCap = 'round';
    // One arm out for balance, and the other with the paddle.
    drawArm(ctx, [px + side * 27, chest - 47], [px + side * 47, chest + 30], side * 14, 0, p.solid, sleeve, skinIn(skin, dark));
    const [bx, by] = paddles[i]!;
    const shoulder: Point = [px - side * 27, chest - 47];
    const angle = Math.atan2(by - shoulder[1], bx - shoulder[0]);
    const hand: Point = [bx - Math.cos(angle) * 27, by - Math.sin(angle) * 27];
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 9;
    line(ctx, [hand, [bx, by]]);
    ctx.fillStyle = p.solid;
    circle(ctx, bx, by, PING_PONG.paddle);
    ctx.fillStyle = night(i ? '#4dabf7' : '#ff5d5d', dark);
    circle(ctx, bx, by, PING_PONG.paddle - 5);
    drawArm(ctx, shoulder, hand, -side * 8, 0, p.solid, sleeve, skinIn(skin, dark));
  });
  // The table, on a folding frame that's boxed in.
  const top = FLOOR - table;
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half + 18, top + 10, (half - 18) * 2, table - 16, [0, 0, 8, 8]);
  ctx.fill();
  for (const side of [-1, 1]) circle(ctx, g.x + side * (half - 34), FLOOR - 7, 7);
  ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.14);
  for (const side of [-1, 1]) {
    box(ctx, g.x + (side < 0 ? -half + 28 : 6), top + 28, half - 34, table - 50, 6);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, top, half * 2, 20, 5);
  ctx.fill();
  ctx.fillRect(g.x - 4, top - 23, 8, 26);
  ctx.fillStyle = night('#2a9d6f', dark);
  ctx.fillRect(g.x - half + 5, top + 5, half * 2 - 10, 10);
  ctx.fillStyle = night('#ffffff', dark);
  ctx.fillRect(g.x - half + 5, top + 5, half * 2 - 10, 3.5);
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, ball + 1);
  ctx.fillStyle = moonlit('#ffb703', dark);
  circle(ctx, x, y, ball - 3);
};

/** Lies down whoever's under the car: everyone's usual shape and size, on their back with their head to the left. */
function drawMechanic(ctx: Ctx, g: Gadget, p: Palette, dark: boolean, now: number): void {
  const lit = (color: string) => (dark ? blend(color, INK, 0.35) : color);
  const { skin, hair, shirt, style } = features(g.look);
  const cloth = lit(OVERALLS[g.look % OVERALLS.length]!);
  ctx.save();
  // Drawn standing, with the middle of their chest at 0, 0, then tipped over.
  ctx.translate(g.x + MECHANIC.chest, FLOOR - MECHANIC.up);
  ctx.rotate(-Math.PI / 2);
  ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  // One foot's tapping along to something.
  for (const [side, tap] of [[1, 0], [-1, Math.max(0, Math.sin(now * 8.2)) * 0.3]] as const) {
    ctx.strokeStyle = side > 0 ? cloth : blend(cloth, INK, 0.2);
    ctx.lineWidth = 22;
    line(ctx, [[side * 13, 78], [side * 13, 150]]);
    ctx.save();
    ctx.translate(side * 13 + 8, 160);
    ctx.rotate(tap);
    ctx.fillStyle = lit('#5a3a2a');
    box(ctx, -20, -6, 33, 14, [9, 6, 3, 3]);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = lit(shirt);
  box(ctx, -33, -62, 66, 80, [26, 26, 8, 8]);
  ctx.fill();
  ctx.fillStyle = cloth;
  box(ctx, -31, -8, 62, 96, [6, 6, 14, 14]);
  ctx.fill();
  ctx.fillStyle = lit(skin);
  box(ctx, -10, -74, 20, 20, 6);
  ctx.fill();
  drawHead(ctx, -95 + Math.sin(now * 2.1) * 1.3, lit(skin), lit(hair), style === 1, { gaze: Math.PI, mouth: 'focus' });
  // Reaching past their head, where there's a bolt that won't budge.
  const turn = Math.sin(now * 8.2) * 4;
  const hand: Point = [-24, -148 + turn];
  for (const [color, width] of [[p.solid, 10], [night('#c9d2e8', dark), 5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    line(ctx, [hand, [hand[0] + 32, hand[1] + 8]]);
  }
  drawArm(ctx, [-27, -47], hand, -16, 0, p.solid, lit(blend(shirt, '#ffffff', 0.1)), lit(skin));
  ctx.restore();
}

/** A little round car, with one end on a stand and the other on a ramp, and whoever's underneath it. */
const drawRepair: Artist = (ctx, g, { p, dark, now }) => {
  const at = (dx: number, up: number): Point => [g.x + dx, FLOOR - up];
  const paint = night(p.bright, dark, 0.72);
  const steel = night('#c9d2e8', dark);
  const dome = (inset: number, bottom: number): Point[] => Array.from({ length: 31 }, (_, i): Point => {
    const u = Math.cos(Math.PI * (1 - i / 30));
    return at(17 + (159 - inset) * u, Math.max(bottom, 150 + (131 - inset) * Math.sqrt(1 - u * u)));
  });
  // A worklight on the floor under it, which spills out all round.
  const [lampX, lampY] = at(-42, 20);
  if (dark) {
    const glow = ctx.createRadialGradient(lampX, lampY, 6, lampX, lampY, 330);
    glow.addColorStop(0, 'rgba(255, 243, 176, 0.75)');
    glow.addColorStop(0.4, 'rgba(255, 243, 176, 0.32)');
    glow.addColorStop(1, 'rgba(255, 243, 176, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lampX - 330, FLOOR - 350, 660, 350);
  }
  ctx.fillStyle = p.solid;
  box(ctx, lampX - 15, FLOOR - 8, 30, 8, 3);
  ctx.fill();
  circle(ctx, lampX, lampY, 15);
  ctx.fillStyle = dark ? '#fffbe0' : '#fff3c4';
  circle(ctx, lampX, lampY, 11);
  ctx.fillStyle = p.solid;
  for (const dx of [-6, 3]) ctx.fillRect(lampX + dx, lampY - 12, 3, 24);
  // Whoever's mending it, on a board with castors, with a spanner in their hand.
  ctx.fillStyle = p.solid;
  box(ctx, g.x + 35, FLOOR - 13, 270, 7, 3);
  ctx.fill();
  for (const dx of [49, 110, 291]) circle(ctx, ...at(dx, 5), 5);
  drawMechanic(ctx, g, p, dark, now);
  // Its stand.
  ctx.fillStyle = p.solid;
  polygon(ctx, [at(-177, 86), at(-153, 86), at(-135, 0), at(-195, 0)]);
  ctx.fillStyle = night('#e63946', dark);
  polygon(ctx, [at(-172, 80), at(-158, 80), at(-142, 6), at(-188, 6)]);
  // Bonnet up, on a prop.
  ctx.lineCap = 'round';
  ctx.strokeStyle = steel;
  ctx.lineWidth = 4;
  line(ctx, [at(-216, 178), at(-198, 246)]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 15;
  line(ctx, [at(-125, 186), at(-230, 275)]);
  ctx.strokeStyle = paint;
  ctx.lineWidth = 7;
  line(ctx, [at(-125, 186), at(-230, 275)]);
  // What's under it.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 237, FLOOR - 207, 92, 40, [9, 9, 0, 0]);
  ctx.fill();
  ctx.fillStyle = steel;
  for (const dx of [-227, -211, -195, -179, -163]) ctx.fillRect(g.x + dx, FLOOR - 200, 8, 18);
  for (const [grow, color] of [[0, p.solid], [6, paint]] as const) {
    ctx.fillStyle = color;
    polygon(ctx, dome(grow, 118));
    box(ctx, g.x - 270 + grow, FLOOR - 182 + grow, 540 - grow * 2, 114 - grow * 2, [42 - grow, 56 - grow, 28 - grow, 28 - grow]);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  polygon(ctx, dome(19, 170));
  ctx.fillStyle = dark ? '#33406b' : '#d6f0ff';
  polygon(ctx, dome(25, 176));
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x + 12, FLOOR - 258, 10, 86);
  // Door, handle, lamp and bumpers.
  ctx.strokeStyle = blend(paint, INK, 0.28);
  ctx.lineWidth = 3;
  line(ctx, [at(-94, 166), at(-87, 88), at(82, 88), at(94, 166)]);
  ctx.fillStyle = p.solid;
  box(ctx, g.x + 46, FLOOR - 155, 30, 9, 4);
  ctx.fill();
  circle(ctx, ...at(-239, 134), 21);
  ctx.fillStyle = dark ? '#4a5a94' : '#fff3c4';
  circle(ctx, ...at(-239, 134), 15);
  ctx.fillStyle = steel;
  for (const dx of [-290, 242]) {
    box(ctx, g.x + dx, FLOOR - 100, 48, 19, 9.5);
    ctx.fill();
  }
  // The empty arch, then the back wheel on its ramp.
  ctx.fillStyle = p.solid;
  polygon(ctx, Array.from({ length: 13 }, (_, i): Point => at(-165 + Math.cos((i / 12) * Math.PI) * 60, 68 + Math.sin((i / 12) * Math.PI) * 60)));
  circle(ctx, ...at(185, 78), 59);
  polygon(ctx, [at(124, 0), at(147, 28), at(223, 28), at(246, 0)]);
  ctx.fillStyle = night('#e63946', dark);
  polygon(ctx, [at(135, 6), at(150, 22), at(220, 22), at(235, 6)]);
  wheel(ctx, ...at(185, 74), 47, 0.4, dark, steel);
};

/** The big door out, seen end on, coming down on its roller. */
const drawRollerdoor: Artist = (ctx, g, { p, dark, now }) => {
  const bottom = shutterY(g);
  const closing = g.t >= 0 && g.t < g.period + 0.35;
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x - 12, g.y, 24, bottom - g.y);
  ctx.fillStyle = night('#c9d2e8', dark);
  // Slats, which move with it.
  for (let y = bottom - 30; y > g.y - 10; y -= 13) {
    const top = Math.max(g.y, y);
    if (y + 10 > top) ctx.fillRect(g.x - 8, top, 16, y + 10 - top);
  }
  // A yellow edge, so it's never a surprise.
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(g.x - 12, bottom - 16, 24, 16);
  ctx.fillStyle = INK;
  for (const dx of [-12, 4]) polygon(ctx, [[g.x + dx, bottom], [g.x + dx + 8, bottom - 16], [g.x + dx + 14 > g.x + 12 ? g.x + 12 : g.x + dx + 14, bottom - 16], [g.x + dx + 6, bottom]]);
  // Its motor, and a warning light, on the inside.
  const [x, y] = [g.x - 17, g.y - 34];
  ctx.fillStyle = p.solid;
  box(ctx, x - 40, y - 22, 42, 44, 7);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, x - 33, y - 15, 28, 30, 4);
  ctx.fill();
  const flash = closing && (now * 4) % 1 < 0.55;
  if (flash) drawGlow(ctx, x - 20, y + 32, 90, '#ffb347');
  ctx.fillStyle = p.solid;
  box(ctx, x - 32, y + 20, 24, 8, 3);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffd88a' : night('#e8890c', dark);
  box(ctx, x - 29, y + 27, 18, 14, [2, 2, 8, 8]);
  ctx.fill();
};

export const GARAGE_ART = {
  car: drawCar,
  motorbike: drawMotorbike,
  tyre: drawTyre,
  engine: drawEngine,
  bicycle: drawBicycle,
  bikes: drawBikes,
  pingpong: drawPingPong,
  repair: drawRepair,
  rollerdoor: drawRollerdoor,
} satisfies GadgetArt;
