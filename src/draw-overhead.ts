import type { Light } from './draw-gadgets.ts';
import { drawPupHead } from './draw-pets.ts';
import { flapPose, type Gadget, LADDER, ladderPose, LANTERNS, pinataAngle, RING, ringAngle, SCREEN, screenY } from './gadgets.ts';
import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, curve, drawGlow, line, oval, type Point, polygon } from './shapes.ts';
import { CEILING, FLOOR, type Solid } from './world.ts';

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

/** Its candles stay lit when the lights are off, so the brass near them shows too. */
const drawChandelier: Artist = (ctx, g, { p, dark, now }) => {
  const gold = dark ? '#a8782f' : '#f2b632';
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(Math.sin(now * 1.2 + g.phase * 6) * 0.012);
  const y = g.y - CEILING;
  for (const dx of [-78, 0, 78]) drawGlow(ctx, dx, y - 96, dark ? 84 : 62, dark ? '#ffcf70' : '#fff3bf');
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
    ctx.fillStyle = dark ? '#e3c9a0' : '#fff8e6';
    ctx.fillRect(dx - 6, y - 88, 12, 23);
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
  // Lit from inside, whether or not the lights are on. Never yellow, as that's how bugs glow.
  const colors = ['#ff7f6e', '#4fc4b0', '#c08af0'];
  LANTERNS.forEach(({ dx, up, r }, i) => {
    const y = g.y - up - r;
    ctx.save();
    ctx.translate(g.x + dx, CEILING);
    ctx.rotate(Math.sin(now * 1.5 + i * 2) * 0.02);
    ctx.translate(0, y - CEILING);
    drawGlow(ctx, 0, 0, r * (dark ? 2.1 : 1.9), dark ? colors[(g.look + i) % 3]! : '#fff3bf');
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
  for (const [dx, up] of [[-62, 0], [62, 30]] as const) {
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
    for (const [lx, ly, r] of [[-27, -62, 21], [0, -68, 26], [27, -62, 21]] as const) circle(ctx, lx, y + ly, r);
    ctx.fillStyle = night('#4cb963', dark);
    for (const [lx, ly, r] of [[-27, -62, 17], [0, -68, 22], [27, -62, 17]] as const) circle(ctx, lx, y + ly, r);
    ctx.fillRect(-34, y - 60, 68, 14);
    ['#ff8fab', '#ffd43b', '#ffffff', '#ff8fab'].forEach((color, i) => {
      const [fx, fy] = [[-31, -64], [-11, -77], [11, -67], [31, -63]][i] as [number, number];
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
    ctx.lineCap = 'round';
    for (const [color, w] of [[p.solid, 12], [night('#4cb963', dark), 5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      for (const [lx, h] of [[-36, 30], [37, 22]] as const) line(ctx, [[lx, y - 52], [lx + sway * 0.4, y - 50 + h * 0.6], [lx + sway, y - 50 + h]]);
    }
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
  // A tail of streamers, from behind it.
  ctx.lineWidth = 4;
  [p.accent, '#ffd43b', '#2ec4b6'].forEach((color, i) => {
    ctx.strokeStyle = night(color, dark);
    line(ctx, [[38, -14], [56, -6 + i * 4], [60 + Math.sin(now * 6 + i) * 5, 12 + i * 7]]);
  });
  // One shape all the way round, so its outline is even. It's facing left.
  const body: Point[] = [
    [-78, -57], [-65, -57], [-60, -82], [-54, -57], [-52, -57], [-47, -82], [-41, -57], [-31, -57], [-31, -38], [-21, -25],
    [42, -25], [42, 46], [7, 46], [7, 23], [-5, 23], [-5, 46], [-41, 46], [-41, 4], [-55, -30], [-78, -30],
  ];
  const corners = [9, 1, 1, 1, 1, 1, 1, 9, 6, 6, 10, 2, 2, 2, 2, 2, 2, 8, 6, 9];
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-78, -44);
    body.forEach(([x, y], i) => ctx.arcTo(x, y, ...body[(i + 1) % body.length]!, corners[i]!));
    ctx.closePath();
  };
  ctx.fillStyle = night('#f15bb5', dark);
  trace();
  ctx.fill();
  // Frills of paper, row by row, from one side to the other.
  ['#ffd43b', '#2ec4b6', '#ffffff'].forEach((color, row) => {
    ctx.fillStyle = night(color, dark);
    const top = -17 + row * 13;
    const left = (y: number) => -41 - Math.max(0, 4 - y) * 0.41;
    const from = left(top + 7);
    polygon(ctx, [[left(top), top], [42, top], [42, top + 7], [from, top + 7]]);
    const step = (42 - from) / 11;
    for (let i = 0; i < 11; i++) {
      const x = from + i * step;
      polygon(ctx, [[x, top + 6.5], [x + step, top + 6.5], [x + step / 2, top + 12]]);
    }
  });
  ctx.fillStyle = night('#2ec4b6', dark);
  for (const [x, w] of [[-41, 36], [7, 35]] as const) ctx.fillRect(x, 32, w, 7);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  for (const x of [-23, 24.5]) line(ctx, [[x, 23], [x, 46]]);
  trace();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  circle(ctx, -54, -46, 7);
  ctx.fillStyle = INK;
  circle(ctx, -56, -46, 3.6);
  circle(ctx, -71, -42, 2.4);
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

/** A door that's shut, but for the puppy's own way through. */
const drawCatflap: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { angle, peek, pup } = flapPose(g, now);
  const bottom = g.y + g.size;
  if (pup > 0) {
    // It looks out to see who's coming, and thinks better of it.
    ctx.save();
    ctx.globalAlpha = pup;
    ctx.translate(g.x + 26 - peek * 52, bottom - 36);
    drawPupHead(ctx, p, dark, [-0.8, (plane.y - bottom + 36) / 260], Math.abs(Math.sin(g.t * 9)) * 0.35);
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
};

/** A talk on how to catch flies, wherever the projector's light lands. It keeps still as the screen comes down. */
function drawSlide(ctx: Ctx, g: Gadget, ink: string): void {
  const y = g.y - 44;
  ctx.fillStyle = '#4cb963';
  [34, 56, 84, 122].forEach((h, i) => ctx.fillRect(g.x - 84 + i * 44, y - h, 30, h));
  ctx.fillStyle = ink;
  ctx.fillRect(g.x - 94, y, 188, 6);
  ctx.fillStyle = '#ff7b00';
  polygon(ctx, [[g.x - 88, y - 74], [g.x + 22, y - 152], [g.x + 14, y - 163], [g.x + 58, y - 172], [g.x + 40, y - 131], [g.x + 31, y - 142], [g.x - 80, y - 64]]);
}

/** A projector's beam, and whatever of its picture still gets past the screen to the wall. That's further away, so it lands further on. */
export function drawProjection(ctx: Ctx, g: Gadget, { dark }: Light, shift: number): void {
  const screen = g.x - SCREEN.half + 14;
  const past = SCREEN.past + shift;
  const wall = screen + past;
  const [top, end] = [CEILING + SCREEN.case - 6, g.y - 12];
  const caught = Math.min(end, screenY(g) - 12);
  ctx.save();
  ctx.fillStyle = '#fff8e6';
  ctx.globalAlpha = dark ? 0.1 : 0.3;
  polygon(ctx, [[g.x - SCREEN.projector + 26, CEILING + 34], [screen, top], [screen, caught], [wall, caught], [wall, end]]);
  if (caught < end) {
    ctx.beginPath();
    ctx.rect(wall, caught, SCREEN.half * 2 - 28, end - caught);
    ctx.clip();
    ctx.globalAlpha = dark ? 0.2 : 0.45;
    ctx.fillRect(wall, caught, SCREEN.half * 2 - 28, end - caught);
    ctx.globalAlpha = dark ? 0.3 : 0.25;
    ctx.translate(past, 0);
    drawSlide(ctx, g, INK);
  }
  ctx.restore();
}

/** A projector and its screen. */
const drawScreen: Artist = (ctx, g, { p, dark }) => {
  const { half, case: high } = SCREEN;
  const bottom = screenY(g);
  const top = CEILING + high - 6;
  if (dark) drawGlow(ctx, g.x, (top + bottom) / 2, 90 + (bottom - top) * 0.5, '#fff3d0');
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x - half + 6, top, half * 2 - 12, bottom - top - 6);
  ctx.save();
  ctx.beginPath();
  ctx.rect(g.x - half + 14, top, half * 2 - 28, bottom - top - 12);
  ctx.clip();
  ctx.fillStyle = dark ? '#f4e8c8' : '#fff8e6';
  ctx.fillRect(g.x - half, top, half * 2, bottom - top);
  drawSlide(ctx, g, p.solid);
  ctx.restore();
  // The case it rolls out of, and the bar along the bottom.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, CEILING, half * 2, high, [0, 0, 9, 9]);
  ctx.fill();
  box(ctx, g.x - half, bottom - 15, half * 2, 15, 7);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, g.x - half + 7, CEILING + 7, half * 2 - 14, high - 14, 5);
  ctx.fill();
  // The projector, up on the ceiling.
  const x = g.x - SCREEN.projector;
  ctx.fillStyle = p.solid;
  ctx.fillRect(x - 6, CEILING, 12, 22);
  box(ctx, x - 31, CEILING + 15, 56, 36, 9);
  ctx.fill();
  box(ctx, x + 18, CEILING + 23, 14, 21, 4);
  ctx.fill();
  ctx.fillStyle = night('#dfe5f2', dark);
  box(ctx, x - 26, CEILING + 20, 46, 26, 5);
  ctx.fill();
  ctx.fillStyle = p.solid;
  for (const dx of [-18, -10, -2]) ctx.fillRect(x + dx, CEILING + 27, 4, 12);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(x + 26, CEILING + 27, 6, 13);
  if (dark) drawGlow(ctx, x + 30, CEILING + 34, 30, '#fff3b0');
};

/** A loft ladder. Somebody's up there. */
const drawLadder: Artist = (ctx, g, { p, dark, now }) => {
  const { angle, length } = ladderPose(g);
  const { hatch } = LADDER;
  const wood = night('#d9a066', dark);
  // The hatch, and whoever opened it.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 14, CEILING - 40, hatch + 28, 48, 6);
  ctx.fill();
  const open = Math.min(1, Math.max(0, angle / 0.5));
  ctx.fillStyle = dark ? '#05060f' : '#2b2140';
  ctx.fillRect(g.x - 4, CEILING - 31, hatch + 8, 31);
  if (open > 0.4 && now % 3.1 > 0.14) {
    ctx.fillStyle = '#ffe066';
    for (const dx of [62, 80]) circle(ctx, g.x + dx, CEILING - 9, 6);
    ctx.fillStyle = INK;
    for (const dx of [62, 80]) oval(ctx, g.x + dx - 1, CEILING - 8, 2, 4.5);
  }
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(angle);
  ctx.lineCap = 'butt';
  // Its lower half slides out from behind the upper one. Once it's out, the rungs are evenly spaced all the way
  // down, with the end of the upper half being one of them.
  const full = (g.y - CEILING) / Math.sin(LADDER.slope);
  const [margin, rung] = [20, 5];
  const count = Math.round((full - margin * 2 - rung) / 27);
  const step = (full - margin * 2 - rung) / count;
  const upper = margin + Math.ceil(count / 2) * step + rung;
  const part = (from: number, to: number, first: number) => {
    ctx.fillStyle = p.solid;
    box(ctx, from, -13, to - from, 26, 6);
    ctx.fill();
    ctx.fillStyle = wood;
    ctx.fillRect(from + 5, -8, to - from - 10, 16);
    ctx.fillStyle = p.solid;
    for (let x = first; x < to - 6; x += step) if (x > from) ctx.fillRect(x, -8, rung, 16);
  };
  if (angle > 0) {
    part(length - full + upper - step, length, length - full + margin);
    part(0, upper, margin);
  } else {
    // Shut, it's just a panel with a ring to pull.
    ctx.fillStyle = wood;
    ctx.fillRect(-4, -8, hatch + 8, 12);
  }
  ctx.restore();
};

export const OVERHEAD = {
  screen: drawScreen,
  ladder: drawLadder,
  chandelier: drawChandelier,
  lanterns: drawLanterns,
  flowers: drawFlowers,
  pinata: drawPinata,
  exitsign: drawExitSign,
  rings: drawRings,
  catflap: drawCatflap,
} satisfies Partial<Record<Gadget['kind'], Artist>>;
