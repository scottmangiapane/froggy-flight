import type { Light } from './draw-gadgets.ts';
import { drawArm, drawPersonBody, features, figure, skinIn } from './draw-people.ts';
import {
  alarmOn, BICYCLE, bikePose, ENGINE, engineAngle, type Gadget, PING_PONG, pingPong, shutterY, SMALL_BIKE, TYRE, tyrePose, WHEEL,
} from './gadgets.ts';
import { mix } from './maths.ts';
import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, curve, drawGlow, FONT, line, oval, type Point, polygon } from './shapes.ts';
import { type Bed, CEILING, CHILD, type ClutterKind, FLOOR, type Plant, type Solid } from './world.ts';

/** What's in the garage, along with its big door. */
type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

const INK = '#1b1b2f';
const RUBBER = '#23233a';
const night = (color: string, dark: boolean) => (dark ? blend(color, '#0a0d22', 0.8) : color);
/** What somebody wears to mend a car. */
const overalls = (look: number, dark: boolean) => ({ trousers: night(['#3d6fb4', '#4a7c59', '#7a5c99'][look % 3]!, dark) });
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

const CLUTTER: Record<ClutterKind, (ctx: Ctx, tint: (color: string) => string, p: Palette) => void> = {
  // Leaning on the wall, beside a bucket.
  broom: (ctx, tint, p) => {
    ctx.strokeStyle = tint('#b98a55');
    ctx.lineWidth = 8;
    line(ctx, [[-22, -36], [2, -208]]);
    ctx.fillStyle = tint('#d9534f');
    polygon(ctx, [[-42, -46], [-6, -41], [-8, -28], [-46, -33]]);
    ctx.fillStyle = tint('#e0b45c');
    polygon(ctx, [[-46, -33], [-8, -28], [-3, 0], [-60, 0]]);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 4;
    curve(ctx, [10, -48], [34, -92], [58, -48]);
    ctx.fillStyle = tint('#7fa3c7');
    polygon(ctx, [[8, -50], [60, -50], [52, 0], [16, 0]]);
    ctx.fillStyle = p.decor;
    box(ctx, 5, -54, 58, 9, 4);
    ctx.fill();
  },
  // Every colour the house has ever been.
  tins: (ctx, tint, p) => {
    for (const [x, y, color, drip] of [[-34, 0, '#e76f51', 14], [30, 0, '#2a9d8f', 24], [-4, -58, '#f2b84b', 18]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x - 29, y - 56, 58, 56, 5);
      ctx.fill();
      ctx.fillStyle = tint(color);
      ctx.fillRect(x - 29, y - 42, 58, 26);
      box(ctx, x - 20, y - 56, 13, drip, [0, 0, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x - 31, y - 58, 62, 7, 3);
      ctx.fill();
    }
  },
  // Nobody knows where these came from.
  cones: (ctx, tint, p) => {
    for (const [x, y] of [[-26, 0], [-26, -22], [-26, -44], [40, 0]] as const) {
      ctx.fillStyle = tint('#f0803c');
      polygon(ctx, [[x - 21, y - 8], [x - 6, y - 78], [x + 6, y - 78], [x + 21, y - 8]]);
      ctx.fillStyle = p.decor2;
      polygon(ctx, [[x - 15, y - 36], [x - 11, y - 54], [x + 11, y - 54], [x + 15, y - 36]]);
      ctx.fillStyle = tint('#d9662a');
      box(ctx, x - 30, y - 9, 60, 9, 3);
      ctx.fill();
    }
  },
  can: (ctx, tint) => {
    const green = tint('#4dba78');
    ctx.strokeStyle = green;
    ctx.lineWidth = 9;
    line(ctx, [[-26, -22], [-62, -70]]);
    curve(ctx, [30, -62], [70, -58], [32, -14]);
    ctx.lineWidth = 7;
    curve(ctx, [-24, -66], [2, -104], [28, -66]);
    ctx.fillStyle = green;
    polygon(ctx, [[-76, -66], [-54, -84], [-50, -72], [-68, -58]]);
    box(ctx, -32, -68, 64, 68, [6, 6, 10, 10]);
    ctx.fill();
    ctx.fillStyle = tint('#36995f');
    ctx.fillRect(-32, -48, 64, 6);
    ctx.fillRect(-32, -20, 64, 6);
  },
  // Outgrown, but nobody's admitted it.
  scooter: (ctx, tint, p) => {
    ctx.strokeStyle = tint('#4dabf7');
    ctx.lineWidth = 9;
    line(ctx, [[-52, -15], [30, -15], [44, -30], [28, -128]]);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 8;
    line(ctx, [[8, -126], [46, -132]]);
    for (const x of [-56, 48]) {
      ctx.fillStyle = p.decor;
      circle(ctx, x, -13, 13);
      ctx.fillStyle = p.decor2;
      circle(ctx, x, -13, 5);
    }
  },
  // Stood on end, wheels out.
  skateboard: (ctx, tint, p) => {
    ctx.rotate(0.13);
    ctx.fillStyle = tint('#7b4fa3');
    box(ctx, -19, -136, 38, 134, 19);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    polygon(ctx, [[4, -96], [-11, -66], [-1, -66], [-5, -42], [11, -74], [1, -74]]);
    ctx.fillStyle = p.decor;
    for (const y of [-112, -26]) {
      ctx.fillRect(-20, y - 3, 40, 6);
      for (const x of [-20, 20]) circle(ctx, x, y, 7);
    }
  },
};

export const isClutter = (plant: Plant): plant is Plant & { kind: ClutterKind } => plant.kind in CLUTTER;

/** What garages have where other rooms have plants. As faint as those are, as it's just as harmless. */
export function drawClutter(ctx: Ctx, plant: Plant & { kind: ClutterKind }, p: Palette, dark: boolean): void {
  ctx.save();
  ctx.translate(plant.x, FLOOR);
  ctx.scale(plant.size, plant.size);
  ctx.lineCap = ctx.lineJoin = 'round';
  CLUTTER[plant.kind](ctx, (color) => blend(p.decor, color, dark ? 0.12 : 0.42), p);
  ctx.restore();
}

const LABELS = ['XMAS', 'MISC', 'MISC 2', 'FRAGILE'] as const;
const LIGHTS = ['#ff4d4d', '#ffd43b', '#51cf66', '#4dabf7'] as const;

/** A cardboard box that nobody has opened in years. */
export function drawCarton(ctx: Ctx, s: Solid, p: Palette, dark: boolean, time: number): void {
  const card = night('#c98f55', dark);
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, s.h, 5);
  ctx.fill();
  ctx.fillStyle = card;
  ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
  ctx.fillStyle = night('#e3b981', dark);
  ctx.fillRect(s.x + s.w / 2 - 9, s.y + 4, 18, s.h * 0.3);
  ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, 7);
  const label = LABELS[(s.look ?? 0) % LABELS.length]!;
  ctx.fillStyle = dark ? '#8e98d8' : '#5a3a1e';
  ctx.font = `900 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, s.x + s.w / 2, s.y + s.h * 0.62);
  if (label !== 'XMAS') return;
  // The lights were never switched off.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  const at = (u: number): Point => [s.x + 10 + u * (s.w - 20), s.y + 12 + 34 * u * (1 - u) + Math.sin(u * 9) * 2];
  line(ctx, Array.from({ length: 11 }, (_, i) => at(i / 10)));
  for (let i = 0; i < 5; i++) {
    const [x, y] = at(0.08 + i * 0.21);
    const lit = Math.floor(time * 1.6 + i) % 2 === 0;
    if (lit && dark) drawGlow(ctx, x, y + 4, 26, LIGHTS[i % 4]!);
    ctx.fillStyle = lit ? LIGHTS[i % 4]! : blend(LIGHTS[i % 4]!, INK, 0.6);
    oval(ctx, x, y + 5, 4, 6);
  }
}

/** A mattress on a car's roof, tied down, with both ends hanging over. It sinks where it's landed on. */
export function drawMattress(ctx: Ctx, b: Bed, p: Palette, dark: boolean, squash: number): void {
  const thick = 34;
  const [cover, stripe] = dark ? ['#707bb8', '#4a5a94'] : ['#ffffff', '#8ec5ff'];
  /** How far down it's pushed at x, and how far the ends droop. */
  const sag = (x: number) => {
    const end = Math.max(0, Math.abs(x - b.x - b.w / 2) - b.w / 2 + 44) / 44;
    return end * end * 7 + squash * Math.exp(-(((x - b.hitX) / 60) ** 2));
  };
  const xs = Array.from({ length: 25 }, (_, i) => b.x + 9 + (i * (b.w - 18)) / 24);
  /** Along its length, this far down it. */
  const along = (down: number): Point[] => xs.map((x) => [x, b.y + down + sag(x) * (1 - (squash > 0 ? 0.6 * down / thick : 0))]);
  ctx.lineCap = ctx.lineJoin = 'round';
  // Filled as well as edged, so that it's plump all over.
  for (const [grow, color] of [[9, p.solid], [5, cover]] as const) {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = grow * 2;
    const [top, bottom] = [along(9), along(thick - 9)];
    polygon(ctx, [...top, ...bottom.reverse()]);
    line(ctx, [...along(9), ...along(thick - 9).reverse(), along(9)[0]!]);
  }
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'butt';
  for (const down of [9, thick - 9]) line(ctx, along(down));
  ctx.fillStyle = stripe;
  for (let i = 2; i < 24; i += 4) circle(ctx, ...along(thick / 2)[i]!, 3.5);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  for (const i of [6, 17]) line(ctx, [along(-1)[i]!, along(thick + 6)[i]!]);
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
  oval(ctx, x - 10, FLOOR + 1, 62, 5);
  // A long, square body with a cabin that goes right to the back.
  ctx.lineJoin = 'round';
  for (const [grow, color] of [[5, p.solid], [-1, paint]] as const) {
    ctx.fillStyle = ctx.strokeStyle = color;
    box(ctx, x - 200 - grow, FLOOR - 100 - grow, 398 + grow * 2, 76 + grow * 2, [20, 14, 12, 12]);
    ctx.fill();
    polygon(ctx, [at(-90 - grow, 96), at(-54 - grow, 167 + grow), at(176 + grow, 167 + grow), at(191 + grow, 96)]);
  }
  // Windows.
  ctx.fillStyle = p.solid;
  polygon(ctx, [at(-72, 102), at(-43, 160), at(168, 160), at(179, 102)]);
  ctx.fillStyle = dark ? '#33406b' : '#d6f0ff';
  polygon(ctx, [at(-63, 107), at(-39, 155), at(26, 155), at(26, 107)]);
  polygon(ctx, [at(36, 107), at(36, 155), at(102, 155), at(102, 107)]);
  polygon(ctx, [at(112, 107), at(112, 155), at(163, 155), at(172, 107)]);
  // A frog on the dashboard, nodding.
  const nod = Math.sin(now * 2.2) * 1.2 + (since < 2.5 ? Math.sin(since * 19) * 7 * (1 - since / 2.5) : 0);
  const [fx, fy] = at(-30, 123);
  ctx.fillStyle = dark ? '#3d7a4b' : '#4cb963';
  oval(ctx, fx, fy + 11, 9, 7);
  oval(ctx, fx + nod * 0.7, fy, 12, 9);
  for (const side of [-1, 1]) circle(ctx, fx + nod + side * 6, fy - 8, 4.5);
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) circle(ctx, fx + nod + side * 6 - 1, fy - 8, 2.2);
  // A headrest, and bags piled up in the back.
  ctx.fillStyle = p.solid;
  box(ctx, x + 6, FLOOR - 138, 17, 33, [7, 7, 0, 0]);
  ctx.fill();
  box(ctx, x + 72, FLOOR - 138, 17, 33, [7, 7, 0, 0]);
  ctx.fill();
  ctx.fillStyle = night('#c98f55', dark);
  ctx.fillRect(x + 116, FLOOR - 131, 30, 24);
  ctx.fillStyle = dark ? '#4a5a94' : p.bright;
  box(ctx, x + 140, FLOOR - 126, 27, 19, 7);
  ctx.fill();
  // Doors with handles, and a stripe.
  ctx.strokeStyle = blend(paint, INK, 0.28);
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  line(ctx, [at(-70, 98), at(-66, 36), at(31, 36), at(31, 98)]);
  line(ctx, [at(31, 36), at(84, 36), at(107, 66), at(107, 98)]);
  ctx.fillStyle = blend(paint, '#ffffff', dark ? 0.1 : 0.4);
  ctx.fillRect(x - 196, FLOOR - 72, 390, 7);
  ctx.fillStyle = p.solid;
  for (const dx of [3, 80]) {
    box(ctx, x + dx, FLOOR - 91, 21, 7, 3);
    ctx.fill();
  }
  // Bumpers and lights.
  ctx.fillStyle = steel;
  for (const dx of [-212, 176]) {
    box(ctx, x + dx, FLOOR - 46, 34, 14, 7);
    ctx.fill();
  }
  if (on) {
    drawGlow(ctx, x - 192, FLOOR - 80, 120, '#fff3b0');
    drawGlow(ctx, x + 192, FLOOR - 80, 80, '#ff6b6b');
  }
  ctx.fillStyle = p.solid;
  circle(ctx, x - 184, FLOOR - 80, 15);
  box(ctx, x + 178, FLOOR - 94, 17, 32, 5);
  ctx.fill();
  ctx.fillStyle = on ? '#fffbe0' : dark ? '#4a5a94' : '#fff3c4';
  circle(ctx, x - 184, FLOOR - 80, 10);
  ctx.fillStyle = on ? '#ff8787' : night('#e63946', dark);
  box(ctx, x + 182, FLOOR - 90, 9, 24, 3);
  ctx.fill();
  for (const dx of [-124, 128]) {
    ctx.fillStyle = p.solid;
    circle(ctx, x + dx, FLOOR - 36, 42);
    wheel(ctx, x + dx, FLOOR - 33, 33, 0.4, dark, steel);
  }
  if (!on) return;
  // Honk!
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  for (const [side, from] of [[-1, x - 214], [1, x + 208]] as const) {
    for (const a of [-0.6, 0, 0.6]) {
      line(ctx, [[from + side * Math.cos(a) * 12, FLOOR - 92 + Math.sin(a) * 24], [from + side * Math.cos(a) * 32, FLOOR - 92 + Math.sin(a) * 52]]);
    }
  }
};

const drawMotorbike: Artist = (ctx, g, { p, dark, now, plane }) => {
  const { up, revving, along, on, hip, shoulder, head, front, bar, peg, angle } = bikePose(g, now);
  const steel = night('#c9d2e8', dark);
  const { shirt } = features(g.look);
  const leathers = dark ? blend(shirt, '#0a0d22', 0.72) : shirt;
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
    circle(ctx, back[0] - 40 - u * 74, back[1] - 2 - u * 26, 6 + u * 13);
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
  thick([front, on(126, 60), bar], 12, p.solid);
  thick([front, on(126, 60)], 5, steel);
  thick([back, on(50, 12), on(100, 20), on(122, 62)], 15, p.solid);
  thick([on(48, 2), on(-26, 10)], 15, p.solid);
  thick([on(44, 2), on(-24, 10)], 7, steel);
  // Engine, with fins.
  thick([on(62, 22), on(90, 24)], 32, p.solid);
  for (const dy of [12, 22, 32]) thick([on(56, dy), on(94, dy + 1)], 4, steel);
  // Seat and tank.
  thick([on(-6, 54), on(48, 50)], 17, p.solid);
  thick([on(66, 54), on(104, 56)], 36, p.solid);
  thick([on(66, 54), on(104, 56)], 25, p.accent);
  thick([on(66, 50), on(102, 51)], 5, p.bright);
  // Headlamp.
  const lamp = on(142, 68);
  if (dark) drawGlow(ctx, ...lamp, 110, '#fff3b0');
  ctx.fillStyle = p.solid;
  circle(ctx, ...lamp, 13);
  ctx.fillStyle = '#fff3b0';
  circle(ctx, ...lamp, 8);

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
  const sleeve = dark ? blend(shirt, '#0a0d22', 0.84) : shirt;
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
      line(ctx, [[x - Math.cos(a) * 32, y - Math.sin(a) * 32], [x + Math.cos(a) * 32, y + Math.sin(a) * 32]]);
    }
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(x, y, radius - 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = p.solid;
    circle(ctx, x, y, 6);
  }
  ctx.lineCap = ctx.lineJoin = 'round';
  const crank: Point = [x0 - 4, y + 4];
  const seat: Point = [x0 - 26, y - 46];
  const neck: Point = [x0 + 36, y - 46];
  for (const [color, w] of [[p.solid, 13], [paint, 7]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[back, y], crank, neck, seat, crank]);
    line(ctx, [[back, y], seat]);
    line(ctx, [neck, [front, y]]);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [seat, [x0 - 29, y - 58]]);
  line(ctx, [neck, [x0 + 33, y - 62], [x0 + 52, y - 62]]);
  ctx.fillStyle = p.solid;
  box(ctx, x0 - 46, y - 66, 34, 11, 5);
  ctx.fill();
  // Pedals, and a bell.
  circle(ctx, ...crank, 9);
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    const [px, py] = [crank[0] + side * 9, crank[1] + side * 20];
    line(ctx, [crank, [px, py]]);
    box(ctx, px - 10, py - 3.5, 20, 7, 3);
    ctx.fill();
  }
  ctx.fillStyle = night('#ffd43b', dark);
  circle(ctx, x0 + 36, y - 68, 5);
}

/** A bicycle, slung out of the way until the weather's better. Its wheels never quite stop. */
const drawBicycle: Artist = (ctx, g, { p, dark, now }) => {
  const y = g.y - BICYCLE.radius;
  const steel = night('#c9d2e8', dark);
  ctx.lineCap = 'butt';
  // Ropes and pulleys.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  for (const x of [g.x - 30, g.x + 38]) {
    line(ctx, [[x, CEILING], [x, y - 58]]);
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
  line(ctx, [[g.x - 8, FLOOR - 38], [g.x - 22, FLOOR - 2]]);
  bicycle(ctx, g.x, FLOOR - BICYCLE.radius, p, dark, 0.3, p.accent);
  const { along, size } = SMALL_BIKE;
  ctx.save();
  ctx.translate(g.x + along, FLOOR - BICYCLE.radius * size);
  ctx.scale(size, size);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[-8, 0], [-22, BICYCLE.radius - 2]]);
  bicycle(ctx, 0, 0, p, dark, 0.8, night(p.bright, dark));
  // A basket, with somebody's bear in it.
  ctx.fillStyle = night('#a8703f', dark);
  circle(ctx, 70, -76, 13);
  for (const side of [-1, 1]) circle(ctx, 70 + side * 10, -88, 5.5);
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) circle(ctx, 70 + side * 5, -78, 2);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[46, -70], [96, -70], [89, -36], [53, -36]]);
  ctx.fillStyle = night('#e3b981', dark);
  polygon(ctx, [[52, -65], [90, -65], [85, -41], [57, -41]]);
  // Streamers from the handlebar.
  ctx.lineWidth = 4;
  for (const [i, color] of ['#ff6b6b', '#4dabf7', '#ffd43b'].entries()) {
    ctx.strokeStyle = night(color, dark);
    curve(ctx, [48, -60], [30 - i * 3, -60 + i * 5], [24 - i * 5 + Math.sin(now * 2 + i) * 3, -44 + i * 7]);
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
    const sleeve = dark ? blend(shirt, '#0a0d22', 0.84) : shirt;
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
  // Bright even in the dark, like anything else that's thrown.
  if (dark) drawGlow(ctx, x, y, 40, '#ffb703');
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, ball + 1);
  ctx.fillStyle = '#ffb703';
  circle(ctx, x, y, ball - 3);
};

/** A little round car up on a stand, and whoever's underneath it. */
const drawRepair: Artist = (ctx, g, { p, dark, now }) => {
  const at = (dx: number, up: number): Point => [g.x + dx, FLOOR - up];
  const paint = dark ? blend(p.bright, '#0a0d22', 0.72) : p.bright;
  const steel = night('#c9d2e8', dark);
  const dome = (inset: number, bottom: number): Point[] => Array.from({ length: 31 }, (_, i): Point => {
    const u = Math.cos(Math.PI * (1 - i / 30));
    return at(10 + (88 - inset) * u, Math.max(bottom, 100 + (84 - inset) * Math.sqrt(1 - u * u)));
  });
  // A worklight on the floor under it, which spills out all round.
  const [lampX, lampY] = at(-46, 20);
  if (dark) {
    const glow = ctx.createRadialGradient(lampX, lampY, 6, lampX, lampY, 250);
    glow.addColorStop(0, 'rgba(255, 243, 176, 0.75)');
    glow.addColorStop(0.4, 'rgba(255, 243, 176, 0.32)');
    glow.addColorStop(1, 'rgba(255, 243, 176, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lampX - 250, FLOOR - 270, 500, 270);
  }
  ctx.fillStyle = p.solid;
  box(ctx, lampX - 15, FLOOR - 8, 30, 8, 3);
  ctx.fill();
  circle(ctx, lampX, lampY, 15);
  ctx.fillStyle = dark ? '#fffbe0' : '#fff3c4';
  circle(ctx, lampX, lampY, 11);
  ctx.fillStyle = p.solid;
  for (const dx of [-6, 3]) ctx.fillRect(lampX + dx, lampY - 12, 3, 24);
  // Whoever's mending it, flat on their back on a board with castors, reaching up with a spanner.
  const { trousers } = overalls(g.look, false);
  const lit = (color: string) => (dark ? blend(color, INK, 0.35) : color);
  const { skin, hair } = features(g.look);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 10, FLOOR - 12, 216, 6, 3);
  ctx.fill();
  for (const dx of [4, 136, 192]) circle(ctx, ...at(dx, 4), 4.5);
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 31], [lit(trousers), 24]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [at(50, 27), at(130, 26)]);
  }
  const reach = Math.sin(now * 8.2) * 2;
  ctx.fillStyle = p.solid;
  circle(ctx, ...at(15, 30), 19);
  ctx.fillStyle = lit(hair);
  circle(ctx, ...at(15, 30), 15.5);
  ctx.fillStyle = lit(skin);
  circle(ctx, ...at(19, 31), 13);
  for (const up of [25, 36]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, ...at(17, up), 4.2);
    ctx.fillStyle = INK;
    circle(ctx, ...at(17.5, up + 1.5), 2.2);
  }
  ctx.strokeStyle = '#7a2331';
  ctx.lineWidth = 2.5;
  curve(ctx, at(25, 36), at(30, 31), at(25, 26));
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [at(39 + reach, 40), at(28 + reach, 56)]);
  ctx.strokeStyle = steel;
  ctx.lineWidth = 3;
  line(ctx, [at(39 + reach, 40), at(28 + reach, 56)]);
  for (const [color, w] of [[p.solid, 15], [lit(blend(trousers, '#ffffff', 0.16)), 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [at(54, 24), at(41 + reach, 37)]);
  }
  ctx.fillStyle = lit(skin);
  circle(ctx, ...at(40 + reach, 38), 5.5);
  // Its stand, and the wheel that's still on.
  ctx.fillStyle = p.solid;
  polygon(ctx, [at(-98, 62), at(-82, 62), at(-68, 0), at(-112, 0)]);
  ctx.fillStyle = night('#e63946', dark);
  polygon(ctx, [at(-94, 58), at(-86, 58), at(-76, 6), at(-104, 6)]);
  // Bonnet up, on a prop.
  ctx.strokeStyle = steel;
  ctx.lineWidth = 4;
  line(ctx, [at(-120, 118), at(-104, 172)]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 15;
  line(ctx, [at(-68, 124), at(-128, 196)]);
  ctx.strokeStyle = paint;
  ctx.lineWidth = 7;
  line(ctx, [at(-68, 124), at(-128, 196)]);
  // What's under it.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 130, FLOOR - 134, 48, 24, [7, 7, 0, 0]);
  ctx.fill();
  ctx.fillStyle = steel;
  for (const dx of [-122, -108, -94]) ctx.fillRect(g.x + dx, FLOOR - 128, 7, 12);
  for (const [grow, color] of [[0, p.solid], [6, paint]] as const) {
    ctx.fillStyle = color;
    polygon(ctx, dome(grow, 80));
    box(ctx, g.x - 148 + grow, FLOOR - 120 + grow, 296 - grow * 2, 72 - grow * 2, [26, 34, 18, 18]);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  polygon(ctx, dome(16, 112));
  ctx.fillStyle = dark ? '#33406b' : '#d6f0ff';
  polygon(ctx, dome(22, 117));
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x + 6, FLOOR - 166, 8, 52);
  // Door, handle, lamp and bumpers.
  ctx.strokeStyle = blend(paint, INK, 0.28);
  ctx.lineWidth = 3;
  line(ctx, [at(-52, 108), at(-48, 60), at(48, 60), at(54, 108)]);
  ctx.fillStyle = p.solid;
  box(ctx, g.x + 26, FLOOR - 102, 20, 7, 3);
  ctx.fill();
  circle(ctx, ...at(-130, 88), 13);
  ctx.fillStyle = dark ? '#4a5a94' : '#fff3c4';
  circle(ctx, ...at(-130, 88), 8);
  ctx.fillStyle = steel;
  for (const dx of [-160, 128]) {
    box(ctx, g.x + dx, FLOOR - 68, 32, 12, 6);
    ctx.fill();
  }
  // The empty arch, and the back wheel.
  ctx.fillStyle = p.solid;
  polygon(ctx, Array.from({ length: 13 }, (_, i): Point => at(-90 + Math.cos((i / 12) * Math.PI) * 36, 48 + Math.sin((i / 12) * Math.PI) * 36)));
  circle(ctx, ...at(94, 36), 40);
  wheel(ctx, ...at(94, 33), 32, 0.4, dark, steel);
  // Their legs, sticking out. One foot's tapping along to something.
  for (const [back, tap] of [[true, 0], [false, Math.max(0, Math.sin(now * 8.2)) * 0.28]] as const) {
    const up = back ? 27 : 21;
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 23;
    line(ctx, [at(126, up), at(214, up)]);
    ctx.strokeStyle = back ? blend(lit(trousers), INK, 0.3) : lit(trousers);
    ctx.lineWidth = 16;
    line(ctx, [at(126, up), at(214, up)]);
    ctx.save();
    ctx.translate(...at(220, up - 6));
    ctx.rotate(0.12 + tap);
    ctx.fillStyle = p.solid;
    box(ctx, -7, -36, 22, 43, [9, 9, 5, 5]);
    ctx.fill();
    ctx.fillStyle = night('#8a5a3c', dark);
    box(ctx, -3, -32, 11, 35, [6, 5, 3, 3]);
    ctx.fill();
    ctx.restore();
  }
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
} satisfies Partial<Record<Gadget['kind'], Artist>>;
