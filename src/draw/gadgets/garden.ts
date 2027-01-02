import { clamp, clamp01, mix } from '../../maths.ts';
import { airTime } from '../../world/fall.ts';
import { type Gadget, SPRAY } from '../../world/gadgets/gadget.ts';
import {
  BARK, barkPower, barkWaves, billow, binPose, geesePoses, hoseCurve, kitePose, LINE, MOLEHILL, mowerPose, owlPose, SHEET, TUBE_WAIST,
  tubeMan, umbrellaPose, waving,
} from '../../world/gadgets/garden.ts';
import { FLOOR } from '../../world/space.ts';
import { updraftSpin } from '../../world/weather.ts';
import { blend, INK } from '../palettes.ts';
import { drawPersonBody, features, figure } from '../people.ts';
import { DOG, drawCollar, tufts } from '../pets.ts';
import { box, circle, type Ctx, curve, line, outline, oval, type Point, polygon } from '../shapes.ts';
import { softAir, softSpray } from '../soft.ts';
import { type Artist, type GadgetArt, type Light, limb } from './kit.ts';

/** How everything that moves in the garden between houses looks. */

/** The dog's scruffy head: a tuft on top, and a ruff behind its cheek. */
const DOG_FLUFF = tufts(21, [
  [-2.05, 28, 0.28], [-1.6, 32, 0.28], [-1.15, 28, 0.28], [0.05, 28, 0.28], [0.5, 27, 0.28],
]);

/** Its tag's shaped like a bone. */
function drawTag(ctx: Ctx, x: number, y: number, solid: string): void {
  for (const [color, grow] of [[solid, 2.5], ['#ff8fab', 0]] as const) {
    ctx.fillStyle = color;
    ctx.fillRect(x - 4, y - 1.5 - grow, 8, 3 + grow * 2);
    for (const side of [-1, 1]) for (const dy of [-1.8, 1.8]) circle(ctx, x + side * 4.5, y + dy, 2.3 + grow);
  }
}

const drawDog: Artist = (ctx, g, { p, plane, now }) => {
  const top = FLOOR - g.size;
  const power = barkPower(g);
  // Its kennel.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 66, top + 8, 132, g.size - 8, 4);
  ctx.fill();
  ctx.fillStyle = '#c4573f';
  box(ctx, g.x - 59, top + 14, 118, g.size - 14, 2);
  ctx.fill();
  ctx.fillStyle = '#a84632';
  for (let y = top + 34; y < FLOOR - 8; y += 20) ctx.fillRect(g.x - 59, y, 118, 3);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 28, FLOOR - 72, 56, 72, [28, 28, 0, 0]);
  ctx.fill();
  box(ctx, g.x - 80, top, 160, 16, 6);
  ctx.fill();

  ctx.save();
  ctx.translate(g.x, top - power * 7);
  // It turns round to watch you go.
  if (plane.x > g.x + 20) ctx.scale(-1, 1);
  const { fur, tan, saddle, ear, fold, tongue } = DOG;
  const wag = Math.sin(now * 15) * 0.35;
  ctx.lineCap = ctx.lineJoin = 'round';
  const legs = () => {
    for (const x of [-22, -10, 26, 38]) line(ctx, [[x, -28], [x - 1, -5 + power * 7]]);
  };
  const tail = () => line(ctx, [[40, -44], [58 + wag * 6, -66 + wag * 14]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 18;
  legs();
  tail();
  ctx.fillStyle = p.solid;
  box(ctx, -38, -62, 84, 46, 23);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = saddle;
  tail();
  ctx.strokeStyle = tan;
  legs();
  ctx.fillStyle = tan;
  box(ctx, -34, -58, 76, 38, 19);
  ctx.fill();
  // Dark all along its back, with shaggy edges.
  ctx.fillStyle = saddle;
  box(ctx, -34, -58, 76, 22, [19, 19, 0, 0]);
  ctx.fill();
  for (const x of [-20, -6, 8, 22]) polygon(ctx, [[x - 8, -37], [x + 8, -37], [x + 3, -28]]);
  ctx.translate(-34, -66);
  // The collar stays on the neck, however far back the head goes.
  // Its body is a box with round ends, 76 by 38.
  drawCollar(ctx, '#e63946', 34, 0.9, (x, y) => Math.hypot(x - Math.min(57, Math.max(19, x)), y - 27) < 19);
  drawTag(ctx, 12, 39, p.solid);
  // Its head tips back to bark, and its jaw drops.
  ctx.rotate(power * 0.3);
  const jaw = (draw: () => void) => {
    ctx.save();
    ctx.translate(-6, 9);
    ctx.rotate(-power * 0.6);
    draw();
    ctx.restore();
  };
  // Its ear sticks up and folds over at the tip, and flies back as it barks.
  const [foldX, foldY] = [15 + power * 5, -36 + power * 3];
  const earShape: Point[] = [[1, -20], [foldX, foldY], [20, -9]];
  const earTip: Point[] = [[foldX - 6, foldY + 7], [foldX, foldY], [foldX + 15, foldY + 19 - power * 9], [foldX + 3, foldY + 15]];
  const beard: Point[] = [[-27, 4], [-9, 4], [-21, 15]];
  ctx.fillStyle = ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  circle(ctx, 0, 0, 27);
  for (const shape of [...DOG_FLUFF, earShape, earTip]) outline(ctx, shape);
  box(ctx, -44, -7, 40, 21, 10);
  ctx.fill();
  jaw(() => {
    box(ctx, -32, -4, 34, 15, 7);
    ctx.fill();
    outline(ctx, beard);
    // The inside of its mouth, back where the jaws meet.
    polygon(ctx, [[0, -6], [-24, -power * 14], [-24, 2], [0, 4]]);
    ctx.fillStyle = tongue;
    if (power > 0.15) polygon(ctx, [[-4, -3], [-23, 1 - power * 7], [-23, 1], [-4, 2]]);
  });
  ctx.fillStyle = fur;
  circle(ctx, 0, 0, 23);
  for (const shape of DOG_FLUFF) polygon(ctx, shape);
  jaw(() => {
    box(ctx, -28, 0, 26, 7, 3.5);
    ctx.fill();
    polygon(ctx, beard);
  });
  ctx.fillStyle = tan;
  box(ctx, -40, -3, 36, 13, 6);
  ctx.fill();
  // A dark smudge runs up from its nose.
  ctx.fillStyle = saddle;
  box(ctx, -38, -3, 17, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = INK;
  circle(ctx, -39, -2, 6.5);
  ctx.fillStyle = '#ffffff';
  circle(ctx, -8, -8, 7);
  ctx.fillStyle = INK;
  circle(ctx, -10, -8, 3.8);
  ctx.fillStyle = ear;
  polygon(ctx, earShape);
  ctx.fillStyle = fold;
  polygon(ctx, earTip);
  ctx.restore();

  // Each bark on its way: solid enough to dodge, and it hits only where it's drawn.
  ctx.lineCap = 'round';
  for (const { x, y, aim, r } of barkWaves(g)) {
    const fade = Math.min(1, (BARK.reach - r) / 70);
    for (const [back, w] of [[0, 9], [20, 6], [38, 4]] as const) {
      if (r - back < 14) continue;
      ctx.globalAlpha = fade * (1 - back / 70);
      for (const [color, extra] of [[p.solid, 5], ['#ffffff', 0]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w + extra;
        ctx.beginPath();
        ctx.arc(x, y, r - back, aim - BARK.spread, aim + BARK.spread);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
};

const drawUmbrella: Artist = (ctx, g, light) => {
  const { p, plane, now } = light;
  const { x, y, angle, held } = umbrellaPose(g, now);
  const color = ['#e63946', '#ffb703', '#2ec4b6', '#f783ac'][g.look % 4]!;
  const soaked = clamp01((g.t - 0.5) / 1.6);
  const hand: Point = held ? [g.x + 42, g.y - 52] : [g.x + 58, g.y - 92 + soaked * 78];
  drawPersonBody(ctx, figure({ x: g.x, y: g.y, look: g.look, startledAt: g.t >= 0 ? now - g.t : -1 }), false, plane, now);
  limb(ctx, g, light, [g.x - 27, g.y - 47], held ? [g.x - 34, g.y + 22] : [g.x - 58, g.y - 92 + soaked * 78], held ? -5 : -14);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  // Handle, with a hook at the end.
  for (const [ink, w] of [[p.solid, 10], ['#c9d2e8', 4]] as const) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 118);
    ctx.stroke();
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(-9, 118, 9, 0, Math.PI);
  ctx.stroke();
  // Canopy, in panels with a scalloped hem.
  ctx.beginPath();
  ctx.moveTo(-74, 8);
  ctx.bezierCurveTo(-62, -56, 62, -56, 74, 8);
  for (const cx of [37, 0, -37]) ctx.quadraticCurveTo(cx + 6, -8, cx - 37, 8);
  ctx.closePath();
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.fillStyle = blend(color, '#ffffff', 0.45);
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.quadraticCurveTo(-32, -28, -37, 7);
  ctx.quadraticCurveTo(-18, -7, 0, 7);
  ctx.quadraticCurveTo(18, -7, 37, 7);
  ctx.quadraticCurveTo(32, -28, 0, -40);
  ctx.fill();
  ctx.restore();
  limb(ctx, g, light, [g.x + 27, g.y - 47], hand, held ? 16 : 14);

  if (soaked > 0) {
    // Dripping wet, with a puddle to show for it.
    ctx.fillStyle = '#8ec5ff';
    ctx.globalAlpha = 0.85;
    oval(ctx, g.x, FLOOR - 1, 62 * soaked, 6);
    for (let i = 0; i < 7; i++) {
      const u = (now * 1.15 + i * 0.381) % 1;
      ctx.globalAlpha = soaked * Math.sin(u * Math.PI);
      const dx = [-34, 36, -20, 24, -46, 48, 2][i]!;
      oval(ctx, g.x + dx, g.y - 88 + u * 130, 4, 7);
    }
    // Hair plastered down.
    ctx.globalAlpha = 1;
    ctx.strokeStyle = features(g.look).hair;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const [dx, long] of [[-24, 20], [-11, 13], [3, 16], [17, 12]] as const) {
      line(ctx, [[g.x + dx, g.y - 116], [g.x + dx - 2, g.y - 116 + long * soaked]]);
    }
  }
};

/** The things that live in the garden. It's never dark out there, just stormy. */
const BRIGHTS = ['#e63946', '#ffb703', '#2ec4b6', '#f783ac'];

const bright = (i: number) => BRIGHTS[i % BRIGHTS.length]!;

const drawMower: Artist = (ctx, g, { p, now }) => {
  const { x, lean, lift, tilt } = mowerPose(g, now);
  const y = FLOOR - 26 + Math.sin(now * 43) * 1.2;
  // The molehill it leaps off.
  ctx.fillStyle = p.solid;
  ctx.beginPath();
  ctx.ellipse(g.x, FLOOR, 46, MOLEHILL, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#9c6b4a';
  ctx.beginPath();
  ctx.ellipse(g.x, FLOOR, 41, MOLEHILL - 5, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#7d5238';
  for (const [dx, dy] of [[-20, 6], [4, 13], [22, 5]] as const) circle(ctx, g.x + dx, FLOOR - dy, 3.5);
  ctx.save();
  ctx.translate(x, FLOOR - lift);
  ctx.rotate(tilt);
  ctx.translate(-x, -FLOOR);
  softAir(ctx, [x - 62, FLOOR - 330, 124, 300], 0.26, { left: 0.4, right: 0.4, top: 0.7, bottom: 0.05 });
  // Clippings fly up, then flutter.
  for (let i = 0; i < 14; i++) {
    const u = (now * 1.25 + i * 0.381) % 1;
    ctx.globalAlpha = Math.min(1, 2.5 * (1 - u));
    ctx.fillStyle = i % 2 ? '#6fcf6a' : '#3f9b57';
    ctx.save();
    ctx.translate(x + Math.sin(i * 7.3 + u * 4) * (14 + u * 46), FLOOR - 40 - u * 210);
    ctx.rotate(now * 6 + i);
    ctx.fillRect(-7, -2, 14, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 14], ['#c9d2e8', 6]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[x - lean * 20, y - 6], [x - lean * 78, FLOOR - 104]]);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 13;
  line(ctx, [[x - lean * 72, FLOOR - 98], [x - lean * 92, FLOOR - 106]]);
  ctx.fillStyle = p.solid;
  box(ctx, x - 52, y - 20, 104, 32, 14);
  ctx.fill();
  box(ctx, x - 27, y - 42, 54, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#e63946';
  box(ctx, x - 47, y - 15, 94, 22, 10);
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  box(ctx, x - 22, y - 37, 44, 22, 6);
  ctx.fill();
  // Nobody's pushing it. It seems happy enough.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, x + lean * 22 + side * 9, y - 5, 7);
    ctx.fillStyle = INK;
    circle(ctx, x + lean * 25 + side * 9, y - 5, 3.6);
  }
  for (const wx of [-34, 34]) {
    ctx.fillStyle = p.solid;
    circle(ctx, x + wx, FLOOR - 13, 13);
    ctx.fillStyle = '#c9d2e8';
    circle(ctx, x + wx, FLOOR - 13, 5);
  }
  ctx.restore();
};

const POND = { left: -215, right: 215 };

/** Behind the big lily pad: water, reeds, and the locals. */
export function drawPond(ctx: Ctx, g: Gadget, { p, now, plane }: Light): void {
  const middle = (POND.left + POND.right) / 2 + g.x;
  const half = (POND.right - POND.left) / 2;
  // Bulrushes.
  ctx.lineCap = 'round';
  for (const [dx, h, bend] of [[-196, 128, -8], [-178, 96, 5], [186, 112, 9], [204, 80, 14]] as const) {
    const sway = Math.sin(now * 2 + dx) * 5 + bend;
    ctx.strokeStyle = p.floor;
    ctx.lineWidth = 6;
    line(ctx, [[g.x + dx, FLOOR], [g.x + dx + sway, FLOOR - h]]);
    ctx.strokeStyle = '#8a5535';
    ctx.lineWidth = 13;
    line(ctx, [[g.x + dx + sway * 0.75, FLOOR - h * 0.75], [g.x + dx + sway, FLOOR - h]]);
  }
  ctx.fillStyle = p.solid;
  oval(ctx, middle, FLOOR + 2, half + 6, 17);
  ctx.fillStyle = '#3f8fd0';
  oval(ctx, middle, FLOOR + 2, half, 12);
  // Rings where the rain lands.
  ctx.strokeStyle = '#bfe3ff';
  // They have no ends, but asking for round ones is still slow.
  ctx.lineCap = 'butt';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    const u = (now * 0.9 + i * 0.37) % 1;
    ctx.globalAlpha = 1 - u;
    ctx.beginPath();
    ctx.ellipse(middle + Math.sin(i * 5.1) * half * 0.8, FLOOR + 3, 4 + u * 20, 1 + u * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1;
  const party = plane.resting >= 0 && plane.down === undefined && Math.abs(plane.x - g.x) < 140 ? plane.resting : -1;
  if (party > 0.2) for (const i of [0, 1, 2, 3]) drawTadpole(ctx, g.x, party - 0.2 - i * 0.17, i);
  for (const side of [-1, 1]) {
    const x = g.x + side * 158;
    const bob = Math.sin(now * 1.8 + side) * 2;
    ctx.fillStyle = p.solid;
    oval(ctx, x, FLOOR - 4 + bob, 37, 9);
    ctx.fillStyle = '#4cb963';
    oval(ctx, x, FLOOR - 5 + bob, 33, 5.5);
    drawLocal(ctx, x, FLOOR - 8 + bob, now + side * 0.4, party >= 0 ? 'party' : waving(g) ? 'wave' : 'sit', -side, plane.x > x ? 1 : -1, side < 0 ? '#57b368' : '#8cc152');
  }
}

/** Leaps out of the pond and back in, over and over, for as long as the party lasts. */
function drawTadpole(ctx: Ctx, middle: number, t: number, i: number): void {
  const rise = 4 * (120 + i * 22);
  const air = airTime(rise);
  const round = t / (air + 0.35);
  const f = ((round % 1) * (air + 0.35)) / air;
  if (t < 0 || f > 1) return;
  const way = i % 2 ? 1 : -1;
  // From just past the pad, outwards, clear of the grown-ups' heads.
  const x = middle + way * (112 + (i > 1 ? 82 : 0) + f * 22);
  const y = FLOOR - rise * f * (1 - f);
  ctx.save();
  // Hidden by the water until it's out.
  ctx.beginPath();
  ctx.rect(x - 60, FLOOR - 320, 120, 320);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(way, 1);
  ctx.rotate(Math.atan2(-rise * (1 - 2 * f), 160) * 0.8);
  ctx.lineCap = 'round';
  for (const [ink, grow] of [['#1f5a3a', 2.5], [i % 3 ? '#8cc152' : '#57b368', 0]] as const) {
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineWidth = 6 + grow * 2;
    curve(ctx, [-8, 0], [-20, 8 * Math.sin(t * 30)], [-30, -6 * Math.sin(t * 30)]);
    oval(ctx, 0, 0, 12 + grow, 10 + grow);
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, 5, -4, 4.5);
  ctx.fillStyle = INK;
  circle(ctx, 6.5, -4, 2.4);
  ctx.restore();
}

/** A frog on its lily pad, sitting just as the one in the plane does. It waves to a fellow frog, and leaps for joy if one drops in. */
function drawLocal(ctx: Ctx, x: number, y: number, now: number, mood: 'sit' | 'wave' | 'party', facing: number, look: number, color: string): void {
  const wave = mood !== 'sit';
  const party = mood === 'party';
  const dark = '#1f5a3a';
  ctx.save();
  const hop = party ? Math.abs(Math.sin(now * 5.5)) * 34 : wave ? Math.abs(Math.sin(now * 9)) * 7 : 0;
  ctx.translate(x, y - hop);
  ctx.scale(facing, 1);
  ctx.lineCap = 'round';
  // Its feet stay put until its legs are straight.
  const stretch = Math.min(1, hop / 18);
  const leg = (far: boolean) => {
    const at = (sit: Point, leap: Point): Point => [mix(sit[0], leap[0], stretch) + (far ? 10 * stretch : 0), mix(sit[1], leap[1], stretch)];
    const [hip, knee, heel] = [at([-16, -6], [-9, -8]), at([-7, -11], [-2, 5]), at([-17, -1], [-10, 17])];
    for (const [ink, grow] of [[dark, 6], [far ? blend(color, dark, 0.35) : color, 0]] as const) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = mix(15, 8, stretch) + grow;
      line(ctx, [hip, knee]);
      ctx.lineWidth = 7 + grow;
      line(ctx, [knee, heel]);
      ctx.lineWidth = 5 + grow;
      line(ctx, [heel, [heel[0] + mix(24, 15, stretch), heel[1]]]);
    }
  };
  const hand: Point = [27 + Math.sin(now * 16) * 8, -52];
  // Hidden behind the other one until it jumps.
  if (stretch > 0) leg(true);
  for (const [ink, grow, w] of [[dark, 3, 12], [color, 0, 6]] as const) {
    ctx.strokeStyle = ctx.fillStyle = ink;
    ctx.lineWidth = w;
    if (wave) line(ctx, [[10, -18], hand]);
    // Both arms up.
    if (party) line(ctx, [[-12, -18], [-27 + Math.sin(now * 16) * 8, -52]]);
    oval(ctx, 0, -14, 20 + grow, 14 + grow);
    oval(ctx, 2, -31, 18 + grow, 12 + grow);
    for (const ex of [-6, 10]) circle(ctx, ex, -42, 7.5 + grow);
  }
  ctx.fillStyle = '#e4f5c8';
  oval(ctx, 6, -17, 11, 9);
  leg(false);
  if (!wave) {
    // An arm down in front, on the pad.
    for (const [ink, w] of [[dark, 12], [color, 6]] as const) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = w;
      line(ctx, [[8, -17], [18, -2]]);
    }
  }
  for (const ex of [-6, 10]) {
    if (party) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 3;
      curve(ctx, [ex - 5, -40], [ex, -48], [ex + 5, -40]);
      continue;
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, ex, -42, 6);
    ctx.fillStyle = INK;
    circle(ctx, ex + 1.5 * look * facing, -43, 3.2);
  }
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  curve(ctx, [-5, -29], [4, -23], [13, -30]);
  ctx.restore();
}

const drawPinwheel: Artist = (ctx, g, { p, now }) => {
  const y = FLOOR - g.size;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  line(ctx, [[g.x, FLOOR], [g.x, y]]);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  line(ctx, [[g.x, FLOOR], [g.x, y]]);
  ctx.save();
  ctx.translate(g.x, y);
  ctx.rotate(updraftSpin(now) + g.phase * 6);
  // Small enough not to touch the next one along.
  const blade: Point[] = [[0, 0], [0, -26], [20, -22]];
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  for (let i = 0; i < 4; i++) {
    outline(ctx, blade);
    ctx.rotate(Math.PI / 2);
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = bright(g.look + i);
    polygon(ctx, blade);
    ctx.fillStyle = blend(bright(g.look + i), '#ffffff', 0.45);
    polygon(ctx, [[0, 0], [0, -26], [8, -13]]);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 5);
  ctx.restore();
};

const drawLine: Artist = (ctx, g, { p, now }) => {
  ctx.fillStyle = p.decor;
  for (const side of [-1, 1]) {
    ctx.fillRect(g.x + side * LINE - 6, g.y - 14, 12, FLOOR - g.y + 14);
    ctx.fillRect(g.x + side * LINE - 26, g.y - 6, 52, 9);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  ctx.lineCap = 'butt';
  line(ctx, [[g.x - LINE, g.y], [g.x + LINE, g.y]]);
  for (const i of [0, 1]) {
    const { x, shift, drop } = billow(g, now, i);
    const bottom = g.y + drop;
    const ripple = Math.sin(now * 9 + i * 2) * 6;
    const sheet = (grow: number) => {
      const [l, r] = [x - SHEET - grow, x + SHEET + grow];
      ctx.beginPath();
      ctx.moveTo(l, g.y - grow);
      ctx.lineTo(r, g.y - grow);
      ctx.quadraticCurveTo(r + shift * 0.2, g.y + drop * 0.6, r + shift, bottom + grow);
      ctx.quadraticCurveTo(x + shift, bottom + ripple + grow, l + shift, bottom + grow);
      ctx.quadraticCurveTo(l + shift * 0.2, g.y + drop * 0.6, l, g.y - grow);
      ctx.fill();
    };
    ctx.fillStyle = p.solid;
    sheet(5);
    const color = bright(g.look + i * 2);
    ctx.fillStyle = blend(color, '#ffffff', 0.78);
    sheet(0);
    // Two broad stripes, which lean with it.
    ctx.fillStyle = color;
    for (const v of [0.35, 0.68]) {
      const at = (u: number): Point => [x + shift * u * u, g.y + drop * u];
      const [a, b] = [at(v), at(v + 0.13)];
      polygon(ctx, [[a[0] - SHEET, a[1]], [a[0] + SHEET, a[1]], [b[0] + SHEET, b[1]], [b[0] - SHEET, b[1]]]);
    }
    ctx.fillStyle = '#ffb703';
    for (const px of [-SHEET + 14, SHEET - 14]) {
      box(ctx, x + px - 4, g.y - 12, 8, 22, 3);
      ctx.fill();
    }
  }
};

const drawBin: Artist = (ctx, g, { p, now }) => {
  const { x, lid, lean } = binPose(g, now);
  const color = ['#3f9b57', '#3a78c2', '#7b4fa3'][g.look % 3]!;
  ctx.save();
  ctx.translate(x, FLOOR - 12);
  ctx.rotate(lean);
  // Something's still in there.
  if (lid > 0.5) {
    ctx.fillStyle = '#f4f1e8';
    polygon(ctx, [[-22, -100], [-14, -122], [0, -112], [8, -126], [20, -100]]);
  }
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-39, -108], [39, -108], [31, 7], [-29, 7]]);
  ctx.fillStyle = color;
  polygon(ctx, [[-33, -102], [33, -102], [26, 1], [-24, 1]]);
  ctx.fillStyle = blend(color, '#ffffff', 0.25);
  for (const rib of [-14, 2, 18]) ctx.fillRect(rib - 3, -84, 6, 68);
  // The lid flaps on its hinge.
  ctx.save();
  ctx.translate(36, -106);
  ctx.rotate(lid);
  ctx.fillStyle = p.solid;
  box(ctx, -82, -9, 88, 17, 7);
  ctx.fill();
  ctx.fillStyle = blend(color, '#ffffff', 0.18);
  box(ctx, -77, -5, 78, 8, 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = p.solid;
  circle(ctx, 20, 0, 14);
  ctx.translate(20, 0);
  ctx.rotate((x - g.x) / 14);
  ctx.fillStyle = '#c9d2e8';
  ctx.fillRect(-8, -2, 16, 4);
  ctx.fillRect(-2, -8, 4, 16);
  ctx.restore();
};

/** The tree it sits in. */
export function drawOwlTree(ctx: Ctx, g: Gadget, { p }: Light): void {
  const x = g.x + 104;
  ctx.fillStyle = p.decor;
  polygon(ctx, [[x - 22, g.y - 60], [x + 24, g.y - 60], [x + 36, FLOOR], [x - 34, FLOOR]]);
  for (const [dx, dy, r] of [[-62, -58, 56], [10, -92, 66], [78, -50, 58], [30, -28, 52]] as const) circle(ctx, x + dx, g.y + dy - 24, r);
  ctx.fillStyle = p.decor;
  box(ctx, g.x - 48, g.y + 24, 138, 11, 5);
  ctx.fill();
}

const drawOwl: Artist = (ctx, g, { p, plane, now }) => {
  const { x, y, flying, stirring } = owlPose(g);
  const feather = '#9a6a45';
  const pale = '#f0d9b5';
  const flap = flying ? Math.sin(now * 17) : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  if (flying) {
    for (const side of [-1, 1]) {
      const wing: Point[] = [
        [side * 8, -14], [side * 66, -24 - flap * 34], [side * 74, -6 - flap * 32], [side * 46, 8 - flap * 12], [side * 10, 14],
      ];
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      outline(ctx, wing);
      ctx.fillStyle = feather;
      polygon(ctx, wing);
    }
  }
  ctx.fillStyle = p.solid;
  oval(ctx, 0, 4, 30, 34);
  ctx.fillStyle = feather;
  oval(ctx, 0, 4, 25, 29);
  ctx.fillStyle = pale;
  oval(ctx, 0, 12, 16, 18);
  ctx.fillStyle = feather;
  for (const [dx, dy] of [[-7, 6], [6, 6], [0, 14], [-6, 22], [6, 22]] as const) ctx.fillRect(dx - 3, dy, 6, 3);
  if (!flying) {
    // Folded wings, and toes round the branch.
    for (const [color, grow] of [[p.solid, 4.5], [blend(feather, INK, 0.3), 0]] as const) {
      ctx.fillStyle = color;
      for (const side of [-1, 1]) oval(ctx, side * 23, 6, 7 + grow, 21 + grow);
    }
    ctx.fillStyle = '#ffb703';
    for (const dx of [-13, -5, 5, 13]) circle(ctx, dx, 33, 4);
  } else {
    ctx.fillStyle = '#ffb703';
    for (const dx of [-12, -4, 6, 14]) polygon(ctx, [[dx - 4, 30], [dx + 4, 30], [dx - 1, 43]]);
  }
  // Its head turns to follow you, all the way round if need be.
  const dx = clamp((plane.x - x) / 220, -1, 1);
  const dy = clamp((plane.y - y) / 220, -1, 1);
  ctx.translate(dx * 5, -26 - stirring * 5);
  ctx.rotate(dx * dy * 0.35);
  ctx.fillStyle = p.solid;
  oval(ctx, 0, 0, 32, 26);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  const ears = [-1, 1].map((side): Point[] => [[side * 25, -8], [side * 27, -32], [side * 8, -18]]);
  for (const ear of ears) outline(ctx, ear);
  ctx.fillStyle = feather;
  oval(ctx, 0, 0, 27, 21);
  for (const ear of ears) polygon(ctx, ear);
  const wide = 11 + stirring * 3;
  for (const side of [-1, 1]) {
    const ex = side * 12 + dx * 4;
    ctx.fillStyle = pale;
    circle(ctx, ex, 0, wide + 3);
    ctx.fillStyle = '#ffd43b';
    circle(ctx, ex, 0, wide);
    ctx.fillStyle = INK;
    circle(ctx, ex + dx * 4, dy * 4, 5.5 + stirring * 2);
  }
  ctx.fillStyle = '#ff7b00';
  polygon(ctx, [[-5 + dx * 7, 5], [5 + dx * 7, 5], [dx * 9, 17]]);
  ctx.restore();
};

const drawHose: Artist = (ctx, g, { p, now }) => {
  const [a, b, c, d] = hoseCurve(g, now);
  const aim = Math.atan2(d[0] - c[0], c[1] - d[1]);
  ctx.save();
  ctx.translate(...d);
  ctx.rotate(aim);
  softSpray(ctx, 0, -14, [12, 50, SPRAY], 0.4);
  ctx.strokeStyle = '#4c9be8';
  ctx.lineWidth = 4;
  ctx.lineCap = 'butt';
  for (let i = 0; i < 18; i++) {
    const u = (now * 2.3 + i * 0.219) % 1;
    ctx.globalAlpha = Math.min(1, 3 * (1 - u)) * 0.85;
    const lane = Math.sin(i * 7.3);
    line(ctx, [[lane * (5 + u * 34), -16 - u * SPRAY], [lane * (6 + u * 34), -30 - u * SPRAY]]);
  }
  ctx.restore();
  // Coils on the grass, then up it rears.
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 21], ['#57c46b', 13]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(g.x + 118, FLOOR - 8);
    ctx.lineTo(a[0], a[1]);
    ctx.bezierCurveTo(...b, ...c, ...d);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(...d);
  ctx.rotate(aim);
  ctx.fillStyle = p.solid;
  box(ctx, -14, -20, 28, 32, 7);
  ctx.fill();
  ctx.fillStyle = '#ffb703';
  box(ctx, -9, -15, 18, 22, 4);
  ctx.fill();
  ctx.restore();
  // The tap nobody turned off.
  ctx.fillStyle = p.solid;
  box(ctx, g.x + 108, FLOOR - 62, 24, 62, 5);
  ctx.fill();
  ctx.fillStyle = '#e63946';
  box(ctx, g.x + 100, FLOOR - 74, 40, 11, 5);
  ctx.fill();
};

const drawTubeMan: Artist = (ctx, g, { p, now }) => {
  const { curve: [a, b, c, d], arms, shoulder } = tubeMan(g, now);
  const color = bright(g.look);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [ink, body, arm] of [[p.solid, 56, 25], [color, 45, 15]] as const) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = arm;
    for (const { elbow, hand } of arms) curve(ctx, shoulder, elbow, hand);
    ctx.lineWidth = body;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.bezierCurveTo(...b, ...c, ...d);
    ctx.stroke();
  }
  // Streamers for hair and fingers.
  ctx.lineWidth = 5;
  ctx.strokeStyle = blend(color, '#ffffff', 0.5);
  for (const i of [-1.5, -0.5, 0.5, 1.5]) {
    const sway = Math.sin(now * 13 + i * 2) * 9;
    line(ctx, [[d[0] + i * 10, d[1] - 20], [d[0] + i * 15 + sway, d[1] - 42]]);
  }
  for (const { elbow, hand } of arms) {
    const out = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
    for (const i of [-0.5, 0, 0.5]) line(ctx, [hand, [hand[0] + Math.cos(out + i) * 17, hand[1] + Math.sin(out + i) * 17]]);
  }
  // Always delighted.
  ctx.save();
  ctx.translate(d[0], d[1] + 4);
  ctx.rotate(Math.atan2(d[0] - c[0], c[1] - d[1]) * 0.8);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, side * 9, -6, 8.5);
    ctx.fillStyle = INK;
    circle(ctx, side * 9 - 2, -5, 4);
  }
  ctx.beginPath();
  ctx.arc(0, 6, 11, 0, Math.PI);
  ctx.fill();
  ctx.restore();
  // The blower at its feet.
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 42, FLOOR - TUBE_WAIST, 84, TUBE_WAIST, [14, 14, 4, 4]);
  ctx.fill();
  ctx.fillStyle = '#c9d2e8';
  circle(ctx, g.x, FLOOR - TUBE_WAIST / 2, 15);
  ctx.save();
  ctx.translate(g.x, FLOOR - TUBE_WAIST / 2);
  ctx.rotate(now * 22);
  ctx.fillStyle = p.solid;
  ctx.fillRect(-13, -3, 26, 6);
  ctx.fillRect(-3, -13, 6, 26);
  ctx.restore();
};

/** A kite that's got away from somebody. */
const drawKite: Artist = (ctx, g, { p, now }) => {
  const { x, y, tilt, tail } = kitePose(g, now);
  const [a, b] = [bright(g.look), bright(g.look + 2)];
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  line(ctx, [[x, y + 40], ...tail]);
  // Bows along its tail.
  for (const i of [1, 3, 5]) {
    const [tx, ty] = tail[i]!;
    const bow: Point[] = [[tx - 10, ty - 9], [tx + 10, ty + 9], [tx + 10, ty - 9], [tx - 10, ty + 9]];
    ctx.lineWidth = 6;
    outline(ctx, bow);
    ctx.fillStyle = i === 3 ? b : a;
    polygon(ctx, bow);
  }
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const [top, right, bottom, left]: Point[] = [[0, -46], [36, -8], [0, 48], [-36, -8]] as Point[];
  ctx.fillStyle = a;
  polygon(ctx, [top!, right!, bottom!, left!]);
  ctx.fillStyle = b;
  polygon(ctx, [[0, -46], [36, -8], [0, -8]]);
  polygon(ctx, [[0, 48], [-36, -8], [0, -8]]);
  ctx.lineWidth = 5;
  line(ctx, [top!, bottom!]);
  line(ctx, [left!, right!]);
  outline(ctx, [top!, right!, bottom!, left!]);
};

/** Geese, heading left. */
const drawGeese: Artist = (ctx, g, { p, now }) => {
  const [feather, wing] = ['#e9edf7', '#b9c4dd'];
  for (const { x, y, flap } of geesePoses(g, now)) {
    ctx.save();
    ctx.translate(x, y);
    const tail: Point[] = [[20, -6], [44, -12], [38, 6], [18, 9]];
    const neck: Point[] = [[-16, -2], [-46, -14]];
    const near: Point[] = [[-8, -4], [16, -4], [26, -4 - flap * 40], [8, -6 - flap * 46]];
    const beak: Point[] = [[-54, -20], [-70, -13], [-54, -9]];
    ctx.strokeStyle = p.solid;
    // The outline of all of it, then all of it.
    ctx.lineWidth = 7;
    outline(ctx, beak);
    outline(ctx, tail);
    ctx.lineWidth = 19;
    line(ctx, neck);
    ctx.fillStyle = p.solid;
    oval(ctx, 3, 0, 29.5, 17.5);
    circle(ctx, -48, -15, 13.5);
    ctx.fillStyle = '#ff9f1c';
    polygon(ctx, beak);
    ctx.fillStyle = ctx.strokeStyle = feather;
    polygon(ctx, tail);
    ctx.lineWidth = 12;
    line(ctx, neck);
    oval(ctx, 3, 0, 26, 14);
    circle(ctx, -48, -15, 10);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    outline(ctx, near);
    ctx.fillStyle = wing;
    polygon(ctx, near);
    ctx.fillStyle = INK;
    circle(ctx, -51, -17, 2.8);
    ctx.restore();
  }
};

export const GARDEN_ART = {
  dog: drawDog,
  umbrella: drawUmbrella,
  mower: drawMower,
  pond: () => {},
  pinwheel: drawPinwheel,
  line: drawLine,
  bin: drawBin,
  owl: drawOwl,
  hose: drawHose,
  tubeman: drawTubeMan,
  kite: drawKite,
  geese: drawGeese,
} satisfies GadgetArt;
