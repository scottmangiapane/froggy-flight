import { clamp01 } from '../../maths.ts';
import type { Gadget } from '../../world/gadgets/gadget.ts';
import { flapPose } from '../../world/gadgets/garden.ts';
import {
  fanPlanes, LADDER, ladderPose, LANTERNS, pinataAngle, PLANT, RING, ringAngle, SCREEN, screenY, YOYO, yoyoPose,
} from '../../world/gadgets/overhead.ts';
import { CEILING, CHILD } from '../../world/space.ts';
import { blend, CORD_IN_DARK, INK, moonlit, night, whiteIn } from '../palettes.ts';
import { blinking, drawArm, drawHead, features, hairIn, skinIn } from '../people.ts';
import { CAT, drawPupHead } from '../pets.ts';
import { box, circle, type Ctx, curve, drawGlow, line, outline, oval, type Point, polygon } from '../shapes.ts';
import { type Artist, frightened, type GadgetArt, inked, type Light, star } from './kit.ts';

/** What hangs from ceilings and fills doorways: how it looks. */

const PAPER = ['#ff6b6b', '#2ec4b6', '#5fa8ff'] as const;

/** A slow ceiling fan with a paper plane tied to each blade. */
const drawFanPlanes: Artist = (ctx, g, { p, dark, now }) => {
  const planes = fanPlanes(g, now).map((o, i) => ({ ...o, i })).sort((a, b) => a.depth - b.depth);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 3;
  // Paler than what they hold, as only the planes hurt.
  ctx.strokeStyle = blend(p.wall, p.solid, dark ? 0.75 : 0.5);
  for (const o of planes) line(ctx, [[o.x, g.y], [o.x, o.y - 6]]);
  ctx.fillStyle = p.accent;
  for (const o of planes) {
    // Seen from the side, turning blades grow and shrink.
    box(ctx, Math.min(g.x, o.x) - 7, g.y - 6, Math.abs(o.x - g.x) + 14, 11, 5);
    ctx.fill();
  }
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 24, g.y - 16, 48, 28, 12);
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  for (const o of planes) {
    // Never quite edge on, or it would vanish.
    const wide = (o.turn < 0 ? -1 : 1) * Math.max(0.3, Math.abs(o.turn));
    const at = (points: Point[]): Point[] => points.map(([x, y]) => [o.x + x * wide, o.y + y]);
    const wing = at([[29, 2], [-25, -13], [-14, 3]]);
    const keel = at([[29, 2], [-14, 3], [-18, 15]]);
    const color = moonlit(PAPER[o.i]!, dark);
    outline(ctx, wing);
    outline(ctx, keel);
    ctx.fillStyle = color;
    polygon(ctx, wing);
    ctx.fillStyle = blend(color, '#1d2140', 0.3);
    polygon(ctx, keel);
  }
};

/** Somebody lying on the floor of the loft, with their head and an arm out of the hatch. */
const drawYoyo: Artist = (ctx, g, light) => {
  const { p, dark, plane, now } = light;
  const { x, y, spin } = yoyoPose(g, now);
  const { skin, hair } = features(g.look);
  const { hatch } = LADDER;
  ctx.fillStyle = p.solid;
  box(ctx, g.x - hatch / 2 - 14, CEILING - 40, hatch + 28, 48, 6);
  ctx.fill();
  ctx.fillStyle = dark ? '#05060f' : '#2b2140';
  ctx.fillRect(g.x - hatch / 2 - 4, CEILING - 31, hatch + 8, 31);
  const shirt = night(features(g.look).shirt, dark);
  ctx.fillStyle = shirt;
  box(ctx, g.x - 33, CEILING - 31, 52, 38, [0, 0, 14, 14]);
  ctx.fill();
  // As dark as an outline, unlike a spider's thread, as a plane couldn't cut it.
  ctx.lineCap = 'butt';
  ctx.strokeStyle = dark ? CORD_IN_DARK : p.solid;
  ctx.lineWidth = 3.5;
  line(ctx, [[x, CEILING + YOYO.hand], [x, y]]);
  ctx.save();
  ctx.translate(g.x - 8, CEILING + 36);
  ctx.rotate(Math.PI);
  ctx.scale(CHILD, CHILD);
  const shocked = frightened(g, now);
  // Everything's upside down to them.
  const at: Point = shocked || plane.x > g.x - 420 ? [plane.x, plane.y] : [x, y];
  drawHead(ctx, 0, skinIn(skin, dark), hairIn(hair, dark), false, {
    gaze: Math.atan2(at[1] - CEILING - 36, at[0] - g.x) + Math.PI, mouth: shocked ? 'gasp' : 'grin', blink: blinking(g.look, now),
  });
  ctx.restore();
  ctx.save();
  ctx.translate(g.x + 14, CEILING + 2);
  ctx.scale(CHILD, CHILD);
  ctx.lineCap = 'round';
  drawArm(ctx, [0, 0], [(x - g.x - 14) / CHILD, (YOYO.hand - 2) / CHILD], 8, 0, p.solid, shirt, skinIn(skin, dark));
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, YOYO.r + 1);
  // Small and quick, so it stays easy to see in the dark.
  ctx.fillStyle = moonlit('#ff4d6d', dark);
  circle(ctx, 0, 0, YOYO.r - 4);
  ctx.fillStyle = whiteIn(dark);
  star(ctx, 0, 0, 12);
  ctx.restore();
};

/** Things that hang down from the ceiling, so staying high isn't always the answer. */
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

/** Leaves growing out of the bowl, from the back to the front: where each starts, which way it points (0 is up), and how long it is. */
const LEAVES = [
  [-40, -4, -0.95, 54], [40, -4, 0.95, 52], [-22, -4, -0.42, 58], [24, -4, 0.46, 55], [1, -4, 0.03, 60],
  [-52, 0, -1.5, 44], [53, 0, 1.45, 42], [-33, 2, -0.72, 42], [33, 2, 0.78, 40], [-11, 2, -0.26, 43], [13, 2, 0.32, 41],
] as const;

/** A plant in a wide bowl. Its leaves are big and point every way, and its vines are different lengths: anything neat and round looked like hair. */
const drawHangingPlant: Artist = (ctx, g, { p, dark, now }) => {
  const rim = g.y - PLANT.rim;
  const greens = [night('#2f9152', dark), night('#4cb963', dark)] as const;
  const vein = night('#a5e08f', dark);
  const leaf = (x: number, y: number, angle: number, length: number, color: string) => {
    const half = length * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-half * 1.35, -length * 0.12, -half * 0.75, -length * 0.72, 0, -length);
    ctx.bezierCurveTo(half * 0.75, -length * 0.72, half * 1.35, -length * 0.12, 0, 0);
    ctx.closePath();
    inked(ctx, p, color);
    ctx.strokeStyle = vein;
    ctx.lineWidth = 2.5;
    line(ctx, [[0, -length * 0.2], [0, -length * 0.68]]);
    ctx.restore();
  };
  ctx.save();
  ctx.translate(g.x, rim);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  // Both cords go to one hook.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) line(ctx, [[0, CEILING - rim], [side * (PLANT.half - 6), 2]]);
  ctx.fillStyle = p.solid;
  box(ctx, -13, CEILING - rim, 26, 9, [0, 0, 5, 5]);
  ctx.fill();
  LEAVES.forEach(([x, y, angle, length], i) => leaf(x, y, angle + Math.sin(now * 1.1 + i * 1.7) * 0.03, length, greens[i < 5 ? 0 : 1]));
  // The bowl, with a plain stripe: a row of triangles looked like teeth.
  const { half } = PLANT;
  const bowl = (inset: number) => {
    ctx.beginPath();
    ctx.moveTo(-half + inset, 0);
    ctx.bezierCurveTo(-half + 4 + inset, 30 - inset, -36, 42 - inset, -20, 42 - inset);
    ctx.lineTo(20, 42 - inset);
    ctx.bezierCurveTo(36, 42 - inset, half - 4 - inset, 30 - inset, half - inset, 0);
    ctx.closePath();
  };
  ctx.fillStyle = p.solid;
  bowl(0);
  ctx.fill();
  ctx.fillStyle = night('#e08a5b', dark);
  bowl(6);
  ctx.fill();
  ctx.fillStyle = night('#fff3df', dark);
  polygon(ctx, [[-54, 17], [54, 17], [49, 24], [-49, 24]]);
  ctx.fillStyle = p.solid;
  box(ctx, -half - 5, -6, half * 2 + 10, 14, 6);
  ctx.fill();
  ctx.fillStyle = night('#f2a679', dark);
  box(ctx, -half, -2, half * 2, 5, 2.5);
  ctx.fill();
  // Vines trailing over the edge, with a leaf to each side in turn.
  PLANT.vines.forEach(({ from, to: [x, down] }, i) => {
    const sway = (Math.sin(now * 1.3 + i * 2) * 4 * down) / 66;
    const at = (t: number): Point => [from + (x + sway - from) * t * t, -2 + (down + 2) * t];
    for (const [color, w] of [[p.solid, 11], [greens[0], 4.5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, [0, 0.35, 0.7, 1].map(at));
    }
    const count = Math.round(down / 22);
    for (let k = 0; k < count; k++) {
      const side = (k + i) % 2 ? 1 : -1;
      leaf(...at((k + 0.35) / count), side * 2, 27, greens[k % 2]!);
    }
    leaf(...at(0.96), Math.PI - (x - from) * 0.012, 28, greens[1]);
  });
  ctx.restore();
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
  const open = clamp01(angle / 0.5);
  ctx.fillStyle = dark ? '#05060f' : '#2b2140';
  ctx.fillRect(g.x - 4, CEILING - 31, hatch + 8, 31);
  if (open > 0.4 && now % 3.1 > 0.14) {
    ctx.fillStyle = CAT.eye;
    for (const dx of [62, 80]) circle(ctx, g.x + dx, CEILING - 9, 6);
    ctx.fillStyle = INK;
    for (const dx of [62, 80]) circle(ctx, g.x + dx - 1, CEILING - 8, 3.6);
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

export const OVERHEAD_ART = {
  chandelier: drawChandelier,
  lanterns: drawLanterns,
  flowers: drawHangingPlant,
  pinata: drawPinata,
  exitsign: drawExitSign,
  rings: drawRings,
  screen: drawScreen,
  ladder: drawLadder,
  paperplanes: drawFanPlanes,
  yoyo: drawYoyo,
  catflap: drawCatflap,
} satisfies GadgetArt;
