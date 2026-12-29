import type { Light } from './draw-gadgets.ts';
import { flapPose, type Gadget, LANTERNS, pinataAngle, RING, ringAngle } from './gadgets.ts';
import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, curve, drawGlow, line, oval, polygon } from './shapes.ts';
import { CEILING, FLOOR, type Solid, WALL_WIDTH } from './world.ts';

/** Things that hang down from the ceiling, so staying high isn't always the answer. */
type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

const INK = '#1b1b2f';
const night = (color: string, dark: boolean) => (dark ? blend(color, '#0a0d22', 0.8) : color);

/** Pipes and beams. */
export function drawOverheadSolid(ctx: Ctx, s: Solid, p: Palette, dark: boolean, time: number): void {
  const bottom = s.y + s.h;
  const middle = s.x + s.w / 2;
  ctx.fillStyle = p.solid;
  if (s.kind === 'pipes') {
    // Down, round and back up, with a tap that drips.
    const copper = night('#d98452', dark);
    const r = 17;
    const [l, right] = [s.x + r + 4, s.x + s.w - r - 4];
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [color, w] of [[p.solid, r * 2 + 8], [copper, r * 2 - 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, [[l, CEILING], [l, bottom - r - 4], [right, bottom - r - 4], [right, CEILING]]);
    }
    ctx.fillStyle = p.solid;
    for (const x of [l, right]) for (const y of [CEILING + 26, bottom - 74]) if (y > CEILING + 20) ctx.fillRect(x - r - 7, y, r * 2 + 14, 13);
    ctx.fillRect(middle - 5, bottom - 74, 10, 40);
    ctx.fillStyle = night('#e63946', dark);
    box(ctx, middle - 21, bottom - 80, 42, 12, 6);
    ctx.fill();
    ctx.fillStyle = dark ? '#5a78b8' : '#4c9be8';
    const u = (time * 0.7 + s.x) % 1;
    if (u < 0.45) oval(ctx, middle, bottom + 2 + u * 6, 4, 3 + u * 10);
    else oval(ctx, middle, bottom + 6 + ((u - 0.45) / 0.55) ** 2 * (FLOOR - bottom - 10), 4, 8);
  } else {
    // An old timber, with a cobweb in the corner.
    ctx.strokeStyle = dark ? p.decor2 : '#ffffff';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    for (const reach of [70, 48, 26]) curve(ctx, [s.x - reach, CEILING], [s.x - reach * 0.3, CEILING + reach * 0.3], [s.x, CEILING + reach]);
    line(ctx, [[s.x, CEILING], [s.x - 46, CEILING + 46]]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.solid;
    box(ctx, s.x, s.y, s.w, s.h, [0, 0, 5, 5]);
    ctx.fill();
    ctx.fillStyle = blend(night('#a0673c', dark), p.solid, 0.25);
    ctx.fillRect(s.x + 6, s.y, s.w - 12, s.h - 6);
    ctx.fillStyle = p.solid;
    for (let y = s.y + 24, i = 0; y < bottom - 40; y += 58, i++) ctx.fillRect(s.x + 14 + (i % 2) * (s.w - 34), y, 4, 34);
    for (const y of [bottom - 26, bottom - 44]) circle(ctx, middle, y, 4);
  }
}

const drawChandelier: Artist = (ctx, g, { p, dark, now }) => {
  const gold = night('#f2b632', dark);
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(Math.sin(now * 1.2 + g.phase * 6) * 0.012);
  const y = g.y - CEILING;
  if (!dark) for (const dx of [-78, 0, 78]) drawGlow(ctx, dx, y - 96, 62, '#fff3bf');
  ctx.lineCap = 'butt';
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  line(ctx, [[0, 0], [0, y - 50]]);
  for (const [color, w] of [[p.solid, 17], [gold, 8]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    for (const side of [-1, 1]) for (const reach of [80, 40]) curve(ctx, [0, y - 26], [side * reach, y - 14], [side * reach, y - 62]);
  }
  ctx.fillStyle = p.solid;
  circle(ctx, 0, y - 24, 23);
  ctx.fillStyle = gold;
  circle(ctx, 0, y - 24, 17);
  for (const dx of [-80, -40, 0, 40, 80]) {
    ctx.fillStyle = p.solid;
    box(ctx, dx - 15, y - 66, 30, 11, 5);
    ctx.fill();
    ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
    ctx.fillRect(dx - 6, y - 88, 12, 23);
    if (dark) continue;
    const lick = Math.sin(now * 11 + dx) * 2;
    ctx.fillStyle = '#ff9f1c';
    polygon(ctx, [[dx - 6, y - 90], [dx + lick, y - 111], [dx + 6, y - 90]]);
    circle(ctx, dx, y - 91, 6);
    ctx.fillStyle = '#ffe066';
    circle(ctx, dx, y - 91, 3.4);
  }
  // Crystal drops.
  ctx.fillStyle = dark ? '#7f8fd0' : '#d6f0ff';
  for (const dx of [-60, -22, 22, 60]) polygon(ctx, [[dx - 5, y - 16], [dx, y - 24], [dx + 5, y - 16], [dx, y - 3]]);
  ctx.restore();
};

const drawLanterns: Artist = (ctx, g, { p, dark, now }) => {
  const colors = [p.accent, night(p.bright, dark), night('#ffb703', dark)];
  LANTERNS.forEach(({ dx, up, r }, i) => {
    const y = g.y - up - r;
    ctx.save();
    ctx.translate(g.x + dx, CEILING);
    ctx.rotate(Math.sin(now * 1.5 + i * 2) * 0.02);
    ctx.translate(0, y - CEILING);
    if (!dark) drawGlow(ctx, 0, 0, r * 1.9, '#fff3bf');
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    line(ctx, [[0, CEILING - y], [0, -r]]);
    ctx.fillStyle = p.solid;
    circle(ctx, 0, 0, r);
    ctx.fillStyle = colors[(g.look + i) % 3]!;
    circle(ctx, 0, 0, r - 5);
    // Paper ribs, shorter towards the top and bottom.
    ctx.fillStyle = p.solid;
    for (const f of [-0.5, 0, 0.5]) {
      const half = Math.sqrt(1 - f * f) * (r - 4);
      ctx.fillRect(-half, f * r - 1.5, half * 2, 3);
    }
    box(ctx, -12, -r - 4, 24, 10, 3);
    ctx.fill();
    ctx.fillRect(-9, r - 5, 18, 7);
    ctx.restore();
  });
};

const drawFlowers: Artist = (ctx, g, { p, dark, now }) => {
  for (const [dx, up] of [[-62, 0], [62, 46]] as const) {
    const y = g.y - up;
    const sway = Math.sin(now * 1.3 + dx) * 3;
    ctx.save();
    ctx.translate(g.x + dx, 0);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    ctx.lineCap = 'butt';
    line(ctx, [[0, CEILING], [0, y - 112]]);
    line(ctx, [[-42, y - 48], [0, y - 112], [42, y - 48]]);
    ctx.fillStyle = p.solid;
    for (const [lx, ly, r] of [[-34, -58, 23], [0, -68, 26], [34, -58, 23]] as const) circle(ctx, lx, y + ly, r);
    ctx.fillStyle = night('#4cb963', dark);
    for (const [lx, ly, r] of [[-34, -58, 19], [0, -68, 22], [34, -58, 19]] as const) circle(ctx, lx, y + ly, r);
    ['#ff8fab', '#ffd43b', '#ffffff', '#ff8fab'].forEach((color, i) => {
      const [fx, fy] = [[-38, -62], [-12, -76], [14, -66], [38, -60]][i] as [number, number];
      ctx.fillStyle = night(color, dark);
      for (const [px, py] of [[-5, 0], [5, 0], [0, -5], [0, 5]] as const) circle(ctx, fx + px, y + fy + py, 5);
      ctx.fillStyle = night('#ff9f1c', dark);
      circle(ctx, fx, y + fy, 3.5);
    });
    ctx.fillStyle = p.solid;
    polygon(ctx, [[-48, y - 50], [48, y - 50], [30, y], [-30, y]]);
    ctx.fillStyle = night('#c98d5f', dark);
    polygon(ctx, [[-40, y - 44], [40, y - 44], [26, y - 6], [-26, y - 6]]);
    // Trailing over the edge.
    ctx.strokeStyle = night('#3f9b57', dark);
    ctx.lineWidth = 5;
    for (const [lx, h] of [[-38, 34], [40, 26]] as const) line(ctx, [[lx, y - 50], [lx + sway * 0.4, y - 50 + h * 0.6], [lx + sway, y - 50 + h]]);
    ctx.restore();
  }
};

const drawPinata: Artist = (ctx, g, { p, dark, now }) => {
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(-pinataAngle(g, now));
  const y = g.y - CEILING - 44;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  line(ctx, [[0, 0], [0, y - 20]]);
  ctx.translate(0, y);
  const parts = (grow: number) => {
    box(ctx, -40 - grow, -23 - grow, 80 + grow * 2, 44 + grow * 2, 9 + grow);
    ctx.fill();
    for (const x of [-36, -19, 9, 26]) ctx.fillRect(x - grow, 10, 12 + grow * 2, 34 + grow);
    // Neck, head and muzzle, facing you.
    polygon(ctx, [[-40 - grow, 6], [-20, -22 - grow], [-36, -48 - grow], [-56 - grow, -44 - grow]]);
    box(ctx, -76 - grow, -56 - grow, 44 + grow * 2, 25 + grow * 2, 8 + grow);
    ctx.fill();
    for (const x of [-46, -36]) polygon(ctx, [[x - 5 - grow, -50], [x - 1, -78 - grow * 2], [x + 6 + grow, -50]]);
  };
  ctx.fillStyle = p.solid;
  parts(5);
  ctx.fillStyle = night('#f15bb5', dark);
  parts(0);
  // Frills of paper, row by row.
  const frills = ['#ffd43b', '#2ec4b6', '#ffffff'];
  frills.forEach((color, row) => {
    ctx.fillStyle = night(color, dark);
    ctx.fillRect(-40, -17 + row * 13, 80, 7);
    for (let x = -36; x < 40; x += 8) polygon(ctx, [[x - 4, -10 + row * 13], [x + 4, -10 + row * 13], [x, -5 + row * 13]]);
  });
  ctx.fillStyle = night('#2ec4b6', dark);
  for (const x of [-36, -19, 9, 26]) ctx.fillRect(x, 32, 12, 7);
  ctx.fillStyle = '#ffffff';
  circle(ctx, -54, -46, 7);
  ctx.fillStyle = INK;
  circle(ctx, -56, -46, 3.6);
  circle(ctx, -71, -42, 2.4);
  // A tail of streamers.
  ctx.lineWidth = 4;
  [p.accent, '#ffd43b', '#2ec4b6'].forEach((color, i) => {
    ctx.strokeStyle = night(color, dark);
    line(ctx, [[42, -14], [56, -6 + i * 4], [60 + Math.sin(now * 6 + i) * 5, 12 + i * 7]]);
  });
  ctx.restore();
};

/** A crate on a chain hoist, left hanging over the lunch break. */
const drawHoist: Artist = (ctx, g, { p, dark, now }) => {
  const steel = night('#c9d2e8', dark);
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(Math.sin(now * 1.1 + g.phase * 6) * 0.014);
  const y = g.y - CEILING;
  ctx.fillStyle = p.solid;
  box(ctx, -34, 0, 68, 24, [0, 0, 8, 8]);
  ctx.fill();
  // Chain links, face on and edge on by turns.
  for (let at = 24, i = 0; at < y - 138; at += 11, i++) {
    ctx.fillStyle = p.solid;
    box(ctx, i % 2 ? -4 : -7, at, i % 2 ? 8 : 14, 15, 4);
    ctx.fill();
    if (i % 2) continue;
    ctx.fillStyle = steel;
    box(ctx, -3, at + 4, 6, 7, 3);
    ctx.fill();
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  line(ctx, [[-44, y - 80], [0, y - 124], [44, y - 80]]);
  ctx.fillStyle = p.solid;
  box(ctx, -15, y - 146, 30, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  box(ctx, -10, y - 141, 20, 13, 4);
  ctx.fill();
  box(ctx, -52, y - 84, 104, 84, 5);
  ctx.fillStyle = p.solid;
  ctx.fill();
  ctx.fillStyle = night('#c98d5f', dark);
  ctx.fillRect(-46, y - 78, 92, 72);
  ctx.fillStyle = night('#a86b43', dark);
  for (const dy of [-56, -32]) ctx.fillRect(-46, y + dy, 92, 4);
  ctx.fillStyle = p.solid;
  for (const x of [-46, 34]) ctx.fillRect(x, y - 78, 12, 72);
  // This way up. It isn't.
  ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
  for (const x of [-13, 13]) {
    polygon(ctx, [[x - 10, y - 38], [x + 10, y - 38], [x, y - 24]]);
    ctx.fillRect(x - 3.5, y - 60, 7, 24);
  }
  ctx.restore();
};

/** The way out, for frogs. */
const drawExitSign: Artist = (ctx, g, { p, dark, now }) => {
  const y = g.y - 82;
  // Lit even when nothing else is.
  drawGlow(ctx, g.x, y + 41, 120, '#6ff0a0');
  ctx.fillStyle = p.solid;
  for (const x of [-62, 56]) ctx.fillRect(g.x + x, CEILING, 6, y - CEILING + 4);
  box(ctx, g.x - 88, y, 176, 82, 10);
  ctx.fill();
  ctx.fillStyle = Math.sin(now * 2.1) > 0.995 ? '#137a45' : '#1fa75f';
  box(ctx, g.x - 81, y + 7, 162, 68, 6);
  ctx.fill();
  const white = dark ? '#d9ffe8' : '#ffffff';
  ctx.fillStyle = white;
  ctx.strokeStyle = white;
  // The doorway, with a frog dashing for it.
  ctx.fillRect(g.x + 38, y + 14, 32, 54);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  const [fx, fy] = [g.x - 2, y + 40];
  line(ctx, [[fx - 10, fy + 6], [fx - 24, fy + 2], [fx - 30, fy + 17]]);
  line(ctx, [[fx - 2, fy + 8], [fx + 9, fy + 14], [fx + 2, fy + 25]]);
  ctx.lineWidth = 6;
  line(ctx, [[fx + 4, fy - 2], [fx + 20, fy + 5]]);
  line(ctx, [[fx, fy - 4], [fx - 17, fy - 13]]);
  oval(ctx, fx - 3, fy + 1, 13, 10);
  oval(ctx, fx + 10, fy - 12, 13, 9);
  for (const dx of [5, 16]) circle(ctx, fx + dx, fy - 21, 5.5);
  ctx.fillStyle = '#1fa75f';
  for (const dx of [6, 17]) circle(ctx, fx + dx, fy - 21, 2.4);
  ctx.fillStyle = white;
  for (const [dx, dy, w] of [[-70, 24, 20], [-62, 38, 16], [-72, 52, 24]] as const) ctx.fillRect(g.x + dx, y + dy, w, 4);
};

/** Gymnastic rings, still swinging a little. */
const drawRings: Artist = (ctx, g, { p, dark, now }) => {
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(g.x + side * RING.apart, CEILING);
    ctx.rotate(-ringAngle(g, now));
    const y = g.y - CEILING - RING.r;
    ctx.fillStyle = p.solid;
    box(ctx, -16, 0, 32, 14, [0, 0, 6, 6]);
    ctx.fill();
    ctx.fillRect(-7, 0, 14, y - RING.r + 8);
    ctx.fillStyle = night(side < 0 ? '#e63946' : '#3a86ff', dark);
    ctx.fillRect(-3.5, 14, 7, y - RING.r - 12);
    ctx.fillStyle = p.solid;
    box(ctx, -11, y - RING.r - 14, 22, 15, 4);
    ctx.fill();
    for (const [color, w] of [[p.solid, 18], [night('#e0a96d', dark), 9]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, y, RING.r - 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
};

/** A cat's head, looking left. Gaze is -1 for up to 1 for down. */
export function drawCatFace(ctx: Ctx, p: Palette, gaze: number): void {
  ctx.fillStyle = p.cat;
  circle(ctx, 0, 0, 27);
  for (const side of [-1, 1]) polygon(ctx, [[side * 25, -6], [side * 24, -40], [side * 5, -24]]);
  const look = Math.max(-1, Math.min(1, gaze));
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffe066';
    circle(ctx, side * 10 - 3, -4, 7.5);
    ctx.fillStyle = INK;
    oval(ctx, side * 10 - 5, -4 + look * 3, 2.6, 6);
  }
  ctx.fillStyle = '#ff8fab';
  polygon(ctx, [[-7, 6], [1, 6], [-3, 11]]);
}

/** A door that's shut, but for the cat's own way through. */
const drawCatflap: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { angle, peek, cat } = flapPose(g, now);
  const bottom = g.y + g.size;
  if (cat > 0) {
    // Its owner looks out to see who's coming, and thinks better of it.
    ctx.save();
    ctx.globalAlpha = cat;
    ctx.translate(g.x + 26 - peek * 52, bottom - 62);
    drawCatFace(ctx, p, (plane.y - bottom + 62) / 260);
    ctx.restore();
  }
  // Hinged along the top.
  ctx.save();
  ctx.translate(g.x, g.y + 8);
  ctx.rotate(-angle);
  ctx.fillStyle = p.solid;
  box(ctx, -9, 0, 18, g.size - 14, 7);
  ctx.fill();
  ctx.fillStyle = dark ? '#33406b' : '#d6f0ff';
  box(ctx, -5, 6, 10, g.size - 46, 4);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, -5, g.size - 36, 10, 18, 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 34, g.y - 16, 68, 28, 9);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, g.x - 28, g.y - 10, 56, 16, 6);
  ctx.fill();
  // Whose door it is.
  const y = g.y - 66;
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, y, 34);
  ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
  circle(ctx, g.x, y, 28);
  ctx.fillStyle = p.solid;
  oval(ctx, g.x, y + 9, 12, 9.5);
  for (const [dx, dy] of [[-15, -3], [-6, -13], [6, -13], [15, -3]] as const) circle(ctx, g.x + dx, y + dy, 5);
  ctx.fillRect(g.x - WALL_WIDTH / 2, bottom, WALL_WIDTH, 4);
};

export const OVERHEAD = {
  chandelier: drawChandelier,
  lanterns: drawLanterns,
  flowers: drawFlowers,
  pinata: drawPinata,
  hoist: drawHoist,
  exitsign: drawExitSign,
  rings: drawRings,
  catflap: drawCatflap,
} satisfies Partial<Record<Gadget['kind'], Artist>>;
