import { GARAGE_ART } from './draw-garage.ts';
import { WORKSHOP_ART } from './draw-workshop.ts';
import { drawOwlTree, drawPond, GARDEN } from './draw-garden.ts';
import { drawProjection, OVERHEAD } from './draw-overhead.ts';
import {
  blinking, crashFace, drawArm, drawHead, drawPersonBody, type Face, features, figure, GASP_SECONDS, hairIn, skinIn, type Watched,
} from './draw-people.ts';
import { DOG, drawCatHead, drawPupHead } from './draw-pets.ts';
import { SURPRISES } from './draw-surprises.ts';
import {
  AIRER, airerClothes, airerPose, AXE, axeAngle, axeGrip, balloonPose, BARK, barkPower, barkWaves, batPose, beePoses, BOWL, CANNON, cannonAim, cannonBall, cannonFuse, dronePose,
  fanPlanes, fishPose, type Gadget, ghostPose, HOOP, hoopsPose, jackPose, KID, kidSpeed, LADDER, metronomeAngle, mobilePoses, pancakePose, POOL, poolPose,
  rimY, sheepPoses, skipPose, skipRope, slideEnd, spiderY, SPRAY, sprinklerAim, TRAIN, trainX, type Trap, trapPoses, TREE, treePose, tubaBell,
  tubaPower, umbrellaPose, YOYO, yoyoPose,
} from './gadgets.ts';
import { clamp01 } from './maths.ts';
import { blend, CORD_IN_DARK, moonlit, type Palette } from './palettes.ts';
import { box, circle, type Ctx, curve, drawGlow, FONT, line, outline, oval, type Point, polygon } from './shapes.ts';
import { DARK_AIR, softSpray } from './soft.ts';
import { CEILING, CHILD, FLOOR } from './world.ts';

/** What the artwork needs to know about its surroundings. */
export interface Light {
  p: Palette;
  dark: boolean;
  plane: Watched;
  /** The world's clock, which everything dangerous follows. */
  now: number;
}

const INK = '#1b1b2f';
/** With the lights off, moving air is only just visible. */
const airIn = (dark: boolean) => (dark ? DARK_AIR : 1);

const night = (color: string, dark: boolean) => (dark ? blend(color, '#0a0d22', 0.8) : color);
const whiteIn = (dark: boolean) => (dark ? '#aab4dd' : '#ffffff');
const frightened = (g: Gadget, now: number) => now - g.startledAt < GASP_SECONDS;

/** A pair of eyes looking along an angle. */
function eyes(ctx: Ctx, x: number, y: number, apart: number, r: number, gaze: number): void {
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, x + side * apart, y, r);
    ctx.fillStyle = INK;
    circle(ctx, x + side * apart + Math.cos(gaze) * r * 0.4, y + Math.sin(gaze) * r * 0.4, r * 0.52);
  }
}

function star(ctx: Ctx, x: number, y: number, r: number, turn = 0): void {
  polygon(ctx, Array.from({ length: 10 }, (_, i): Point => {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 === 0 ? r : r * 0.48;
    return [x + Math.cos(a) * reach, y + Math.sin(a) * reach];
  }));
}

/** Someone's arm, in their own clothes. */
function limb(ctx: Ctx, g: Gadget, { p, dark }: Light, from: Point, to: Point, bend: number): void {
  const { shirt, skin } = features(g.look);
  ctx.lineCap = 'round';
  drawArm(ctx, from, to, bend, 0, p.solid, dark ? blend(shirt, '#0a0d22', 0.84) : shirt, skinIn(skin, dark));
}

function body(ctx: Ctx, g: Gadget, light: Light, lift = 0): void {
  ctx.save();
  ctx.translate(0, -lift);
  drawPersonBody(
    ctx,
    figure({ x: g.x, y: g.y, look: g.look, startledAt: frightened(g, light.now) ? g.startledAt : -1 }),
    light.dark, light.plane, light.now,
  );
  ctx.restore();
}

/** Whatever stands behind the furniture. */
export function drawGadgetBehind(ctx: Ctx, g: Gadget, light: Light, shift = 0): void {
  const { p, dark } = light;
  if (g.kind === 'chef') {
    body(ctx, g, light);
    // Apron, and a tall hat.
    ctx.fillStyle = whiteIn(dark);
    box(ctx, g.x - 25, g.y - 26, 50, 110, 8);
    ctx.fill();
    ctx.fillRect(g.x - 25, g.y - 146, 50, 26);
    for (const [dx, r] of [[-19, 17], [0, 21], [19, 17]] as const) circle(ctx, g.x + dx, g.y - 153, r);
    ctx.fillStyle = blend(whiteIn(dark), p.decor, 0.5);
    ctx.fillRect(g.x - 25, g.y - 126, 50, 5);
  } else if (g.kind === 'pond') drawPond(ctx, g, light);
  else if (g.kind === 'owl') drawOwlTree(ctx, g, light);
  else if (g.kind === 'screen') drawProjection(ctx, g, light, shift);
  else if (g.kind === 'disco') {
    // Spots of light wander over the wall. In the dark they stay faint and flat, so they aren't taken for bugs.
    ctx.fillStyle = p.decor2;
    for (let i = 0; i < 16; i++) {
      const a = light.now * 0.35 + i * 2.4;
      const reach = 95 + ((i * 67) % 210);
      const y = g.y + Math.sin(a) * reach * 0.75;
      if (y > CEILING + 14) oval(ctx, g.x + Math.cos(a) * reach, y, 12, 9, a);
    }
  }
}

export function drawGadget(ctx: Ctx, g: Gadget, light: Light): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ARTISTS[g.kind](ctx, g, light);
  ctx.restore();
}

type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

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
  if (dark && lamp > 0) drawGlow(ctx, Math.max(left, Math.min(right, front)), g.y - 22, 80 * lamp, '#ffe066');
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

const drawTuba: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const power = tubaPower(g, now);
  const bell = tubaBell(g);
  const brass = night('#f2b632', dark);
  const shine = night('#ffd977', dark);
  if (power > 0) {
    // Its note rolls up to the ceiling.
    if (!dark) softSpray(ctx, bell.x, bell.y, [58, 92, bell.y - CEILING], 0.4 * power);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const u = (now * 1.6 + i / 4) % 1;
      ctx.globalAlpha = power * airIn(dark) * Math.sin(u * Math.PI);
      const y = bell.y - u * (bell.y - CEILING);
      curve(ctx, [bell.x - 40 - u * 16, y], [bell.x, y - 22], [bell.x + 40 + u * 16, y]);
    }
    ctx.globalAlpha = 1;
  }
  body(ctx, g, light);
  const puff = 1 + power * 0.09;
  // Wound tubing, then the bell.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 34;
  const tube = () => {
    ctx.beginPath();
    ctx.moveTo(bell.x, bell.y + 24);
    ctx.lineTo(bell.x + 6, g.y);
    ctx.quadraticCurveTo(bell.x + 14, g.y + 48, g.x - 6, g.y + 36);
    ctx.quadraticCurveTo(g.x + 32, g.y + 18, g.x + 8, g.y - 16);
    ctx.stroke();
  };
  tube();
  ctx.strokeStyle = brass;
  ctx.lineWidth = 26;
  tube();
  ctx.strokeStyle = shine;
  ctx.lineWidth = 6;
  line(ctx, [[bell.x - 6, bell.y + 40], [bell.x - 1, g.y - 4]]);
  ctx.fillStyle = brass;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(bell.x - 40 * puff, bell.y + 6);
  ctx.quadraticCurveTo(bell.x - 14, bell.y + 24, bell.x - 13, bell.y + 60);
  ctx.lineTo(bell.x + 14, bell.y + 60);
  ctx.quadraticCurveTo(bell.x + 14, bell.y + 24, bell.x + 40 * puff, bell.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = shine;
  oval(ctx, bell.x, bell.y + 6, 40 * puff, 9);
  ctx.stroke();
  ctx.fillStyle = p.solid;
  oval(ctx, bell.x, bell.y + 7, 22, 4);
  // Mouthpiece, valves, puffed-out cheeks.
  ctx.strokeStyle = brass;
  ctx.lineWidth = 7;
  curve(ctx, [g.x - 22, g.y - 10], [g.x - 36, g.y - 60], [g.x - 8, g.y - 74]);
  for (const i of [0, 1, 2]) {
    ctx.fillStyle = shine;
    const press = Math.sin(now * 6 + i * 2) > 0.2 && power > 0 ? 6 : 0;
    box(ctx, g.x - 22 + i * 15, g.y - 10 + press, 10, 22, 4);
    ctx.fill();
  }
  if (power > 0) {
    ctx.fillStyle = skinIn(features(g.look).skin, dark);
    for (const side of [-1, 1]) circle(ctx, g.x + side * 21, g.y - 80, 14 * power);
  }
  limb(ctx, g, light, [g.x - 27, g.y - 47], [bell.x + 8, g.y - 20], -12);
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x + 14, g.y - 6], 22);
};

const drawTrombone: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const end = slideEnd(g, now);
  const y = g.y - 82;
  const brass = night('#f2b632', dark);
  // One tube runs past the far side of their head, from the bell to the bend at the back.
  for (const [color, w] of [[p.solid, 16], [brass, 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[g.x - 52, y - 35], [g.x + 34, y - 37]]);
  }
  body(ctx, g, light);
  for (const [color, w] of [[p.solid, 15], [brass, 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[g.x - 12, y], [g.x - 98, y]]);
    // Up and over to the bell.
    ctx.beginPath();
    ctx.moveTo(g.x + 34, y - 10);
    ctx.bezierCurveTo(g.x + 66, y - 8, g.x + 62, y - 42, g.x + 30, y - 37);
    ctx.stroke();
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 17;
  line(ctx, [[end, y], [g.x - 86, y]]);
  ctx.strokeStyle = night('#ffd977', dark);
  ctx.lineWidth = 10;
  line(ctx, [[end, y], [g.x - 86, y]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  line(ctx, [[end + 4, y], [g.x - 86, y]]);
  // The bell points at you.
  ctx.fillStyle = brass;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(g.x - 118, y - 60);
  ctx.quadraticCurveTo(g.x - 98, y - 40, g.x - 44, y - 40);
  ctx.lineTo(g.x - 44, y - 30);
  ctx.quadraticCurveTo(g.x - 98, y - 30, g.x - 118, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night('#ffd977', dark);
  oval(ctx, g.x - 118, y - 36, 8, 24);
  ctx.stroke();
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x - 40, y + 4], 26);
  limb(ctx, g, light, [g.x - 27, g.y - 47], [Math.max(end + 42, g.x - 150), y + 6], 10);
  // Notes drift out.
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  for (const i of [0, 1]) {
    const u = (now * 0.55 + i / 2) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9 * airIn(dark);
    const [nx, ny] = [g.x - 140 - u * 70, y - 60 - u * 70 + Math.sin(u * 9) * 8];
    oval(ctx, nx, ny, 8, 6, -0.4);
    line(ctx, [[nx + 7, ny], [nx + 7, ny - 26], [nx + 17, ny - 20]]);
  }
};

const drawMetronome: Artist = (ctx, g, { p, dark, now }) => {
  const a = metronomeAngle(g, now);
  const pivot = g.y - 14;
  ctx.fillStyle = p.solid;
  polygon(ctx, [[g.x - 34, g.y], [g.x - 20, g.y - 92], [g.x + 20, g.y - 92], [g.x + 34, g.y]]);
  ctx.fillStyle = p.accent;
  polygon(ctx, [[g.x - 25, g.y - 10], [g.x - 14, g.y - 84], [g.x + 14, g.y - 84], [g.x + 25, g.y - 10]]);
  ctx.fillStyle = p.decor2;
  for (let i = 0; i < 5; i++) ctx.fillRect(g.x - 6, g.y - 76 + i * 11, 12, 3);
  ctx.save();
  ctx.translate(g.x, pivot);
  ctx.rotate(a);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  line(ctx, [[0, 0], [0, -g.size]]);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-17, -g.size * 0.74 - 17], [17, -g.size * 0.74 - 17], [12, -g.size * 0.74 + 17], [-12, -g.size * 0.74 + 17]]);
  ctx.fillStyle = night(p.bright, dark);
  polygon(ctx, [[-11, -g.size * 0.74 - 12], [11, -g.size * 0.74 - 12], [8, -g.size * 0.74 + 12], [-8, -g.size * 0.74 + 12]]);
  ctx.restore();
  // A tick at either end.
  if (Math.abs(a) > 0.56) {
    ctx.strokeStyle = whiteIn(dark);
    ctx.lineWidth = 4;
    const side = Math.sign(a);
    for (const spread of [0.16, 0.28]) {
      const at = side * (0.62 + spread);
      line(ctx, [
        [g.x + Math.sin(at) * g.size * 0.8, pivot - Math.cos(at) * g.size * 0.8],
        [g.x + Math.sin(at) * g.size * 0.93, pivot - Math.cos(at) * g.size * 0.93],
      ]);
    }
  }
};

const drawDisco: Artist = (ctx, g, { p, dark, now }) => {
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[g.x, CEILING], [g.x, g.y - g.size]]);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, g.y, g.size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.size - 4, 0, Math.PI * 2);
  ctx.clip();
  // Rows of mirrors, narrower towards the edges as it turns.
  const colors = ['#dfe7ff', '#b9c6f2', p.accent, '#ffffff', p.bright];
  const turn = (now * 0.8) % 1;
  for (let row = -4; row < 4; row++) {
    const y0 = row * 12;
    const half = Math.sqrt(Math.max(0, g.size ** 2 - Math.min(Math.abs(y0), Math.abs(y0 + 12)) ** 2));
    for (let k = -5; k < 5; k++) {
      const edge = (n: number) => Math.sin(Math.max(-1, Math.min(1, (n + turn) / 5)) * (Math.PI / 2)) * half;
      const tile = Math.floor(now * 0.8) - k;
      const color = colors[(((tile * 7 + row * 3) % 5) + 5) % 5]!;
      const glint = Math.sin(now * 5 + tile * 2 + row) > 0.86;
      ctx.fillStyle = glint ? '#ffffff' : dark ? blend(color, '#0a0d22', 0.6) : color;
      ctx.fillRect(g.x + edge(k) + 1, g.y + y0 + 1, Math.max(0, edge(k + 1) - edge(k) - 2), 10);
    }
  }
  ctx.restore();
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 11, g.y - g.size - 8, 22, 13, 4);
  ctx.fill();
};

/** Whether a place is inside a shape. */
const within = (shape: readonly Point[], x: number, y: number): boolean =>
  shape.reduce((inside, [x0, y0], i) => {
    const [x1, y1] = shape[(i + 1) % shape.length]!;
    return y0 > y !== y1 > y && x < x0 + ((x1 - x0) * (y - y0)) / (y1 - y0) ? !inside : inside;
  }, false);

const drawWashing: Artist = (ctx, g, light) => {
  const { p, plane, now } = light;
  // The line hangs from the ceiling between each garment.
  ctx.strokeStyle = p.decor;
  ctx.lineWidth = 3;
  for (const side of [-49, 49]) line(ctx, [[g.x + side, CEILING], [g.x + side, g.y]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 4;
  line(ctx, [[g.x - 49, g.y], [g.x + 49, g.y]]);
  // It flutters after the plane has gone by.
  const past = plane.x - g.x;
  const breeze = past > 0 && past < 700 ? Math.exp(-past / 220) * Math.sin(past / 30) * 10 : 0;
  const sway = Math.sin(now * 1.6 + g.phase * 6) * 2 + breeze;
  drawGarment(ctx, g, light, sway);
};

/** Pegged up by its top edge. */
function drawGarment(ctx: Ctx, g: Gadget, { p, dark }: Light, sway: number): void {
  const color = [p.accent, night(p.bright, dark), whiteIn(dark), night('#3a86ff', dark), night('#ff8fab', dark)][g.look % 5]!;
  const [x, y, h] = [g.x, g.y, g.size];
  const kind = g.look % 5;
  const shapeAt = (sway: number): Point[] => {
    const hem = (dx: number): Point => [x + dx + sway, y + h];
    const garments: Point[][] = [
      // T-shirt.
      [[x - 24, y], [x + 24, y], [x + 34, y + 34], [x + 23, y + 40], hem(23), hem(-23), [x - 23, y + 40], [x - 34, y + 34]],
      // Trousers.
      [[x - 25, y], [x + 25, y], hem(29), hem(6), [x, y + h * 0.42], hem(-6), hem(-29)],
      // Towel.
      [[x - 29, y], [x + 29, y], hem(29), hem(-29)],
      // Long johns.
      [[x - 24, y], [x + 24, y], hem(25), hem(5), [x, y + h * 0.5], hem(-5), hem(-25)],
      // Dress.
      [[x - 17, y], [x + 17, y], [x + 15, y + h * 0.4], hem(33), hem(-33), [x - 15, y + h * 0.4]],
    ];
    return garments[kind]!;
  };
  const shape = shapeAt(sway);
  ctx.fillStyle = color;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  outline(ctx, shape);
  polygon(ctx, shape);
  ctx.fillStyle = kind === 2 ? p.accent : dark ? p.decor2 : '#ffffff';
  if (kind === 0) star(ctx, x + sway * 0.5, y + h * 0.5, 13);
  else if (kind === 2) {
    // Stripes, following the towel as it swings.
    const [[left], [right], [hemRight], [hemLeft]] = shape as [Point, Point, Point, Point];
    for (const up of [18, 32]) {
      const across = (from: number, to: number, at: number): Point => [to + ((from - to) * at) / h, y + h - at];
      polygon(ctx, [
        across(left + 3, hemLeft + 3, up), across(right - 3, hemRight - 3, up),
        across(right - 3, hemRight - 3, up - 7), across(left + 3, hemLeft + 3, up - 7),
      ]);
    }
  }
  else if (kind === 4 || kind === 3) {
    const still = shapeAt(0);
    for (let r = 0; r < 9; r++) for (let k = -2; k <= 2; k++) {
      const dx = x + (k + (r % 2) / 2) * 20;
      const dy = y + 14 + r * 21;
      // Only whole dots, as cutting them off at the edges is slow to draw. Chosen as it hangs still, or they'd blink as it sways.
      if (![-7, 7].every((side) => within(still, dx + side, dy) && within(still, dx, dy + side))) continue;
      // The further down, the more they swing. A dress only does below its waist.
      const down = (dy - y) / h;
      circle(ctx, dx + sway * (kind === 4 ? Math.max(0, (down - 0.4) / 0.6) : down), dy, 3.6);
    }
  }
  ctx.fillStyle = night('#e0a860', dark);
  for (const side of [-15, 15]) {
    box(ctx, x + side - 3, y - 7, 6, 18, 2);
    ctx.fill();
  }
}

/** An old-fashioned airer on pulleys, balanced by a laundry basket. Somebody got in for a nap, and now neither end can settle. */
const drawAirer: Artist = (ctx, g, light) => {
  const { p, dark, plane, now } = light;
  const { half, ropes, drop, basket: across, wide, deep } = AIRER;
  const { clothes, basket, sway } = airerPose(g, now);
  const rail = clothes - drop;
  const bx = g.x + across;
  const rim = basket - deep;
  const cord = (points: Point[]) => {
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [color, w] of [[p.solid, 9], [night('#ecd2a0', dark), 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, points);
    }
  };
  for (const side of [-1, 1]) cord([[g.x + side * ropes, CEILING + 9], [g.x + side * ropes, rail]]);
  cord([[bx, CEILING + 9], [bx, rim - 62]]);
  cord([[bx - wide + 6, rim + 4], [bx, rim - 64], [bx + wide - 6, rim + 4]]);
  cord([[g.x - ropes, CEILING + 9], [bx, CEILING + 9]]);
  for (const x of [g.x - ropes, g.x + ropes, bx]) {
    ctx.fillStyle = p.solid;
    circle(ctx, x, CEILING + 13, 15);
    ctx.fillStyle = night('#c9d2e8', dark);
    circle(ctx, x, CEILING + 13, 6);
  }
  ctx.fillStyle = p.solid;
  box(ctx, g.x - half, rail - 8, half * 2, 16, 8);
  ctx.fill();
  ctx.fillStyle = night('#d9a066', dark);
  box(ctx, g.x - half + 5, rail - 3, half * 2 - 10, 6, 3);
  ctx.fill();
  for (const one of airerClothes(g, clothes)) drawGarment(ctx, one, light, sway);
  // The puppy, then the basket in front of it.
  ctx.save();
  ctx.translate(bx, rim - 23);
  drawPupHead(ctx, p, dark, [(plane.x - bx) / 150, (plane.y - rim) / 150], 0.15 + Math.sin(now * 2.6) * 0.1);
  ctx.restore();
  const sides: Point[] = [[bx - wide, rim], [bx + wide, rim], [bx + wide - 13, basket - 3], [bx - wide + 13, basket - 3]];
  ctx.fillStyle = night('#e0b070', dark);
  polygon(ctx, sides);
  // Woven, stopping short of the sides.
  ctx.fillStyle = night('#b57a45', dark);
  for (const [row, dy] of [18, 32, 46].entries()) {
    const reach = wide - 10 - (dy / deep) * 13;
    for (let dx = -reach + (row % 2) * 9; dx + 10 <= reach; dx += 18) ctx.fillRect(bx + dx, rim + dy - 2, 10, 5);
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  outline(ctx, sides);
  ctx.fillStyle = p.solid;
  box(ctx, bx - wide - 5, rim - 6, wide * 2 + 10, 14, 7);
  ctx.fill();
  ctx.fillStyle = night('#e0b070', dark);
  box(ctx, bx - wide, rim - 1, wide * 2, 4, 2);
  ctx.fill();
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

const drawWasher: Artist = (ctx, g, { p, dark, now }) => {
  // Suds stream up out of the top.
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    const u = (now * (0.3 + (i % 4) * 0.05) + i * 0.137) % 1;
    const y = FLOOR - 122 - u * (FLOOR - 122 - CEILING);
    const x = g.x + Math.sin(i * 5.1) * (34 + u * 38) + Math.sin(now * 2 + i) * 7;
    const r = 4 + ((i * 5) % 9);
    ctx.globalAlpha = dark ? 0 : 0.28 * Math.sin(u * Math.PI);
    circle(ctx, x, y, r);
    ctx.globalAlpha = 0.85 * airIn(dark) * Math.sin(u * Math.PI);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const rattle = Math.sin(now * 43) * 1.6;
  ctx.translate(g.x + rattle, 0);
  // Foam pushes up from inside.
  ctx.fillStyle = whiteIn(dark);
  for (let i = -2; i <= 2; i++) circle(ctx, i * 19, FLOOR - 120 + Math.sin(now * 3 + i * 2) * 2, 13);
  ctx.fillStyle = p.solid;
  box(ctx, -56, FLOOR - 121, 112, 121, 10);
  ctx.fill();
  ctx.fillStyle = dark ? p.decor2 : '#ffffff';
  box(ctx, -49, FLOOR - 114, 98, 107, 6);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, -49, FLOOR - 114, 98, 22, [6, 6, 0, 0]);
  ctx.fill();
  ctx.fillStyle = night(p.bright, dark);
  circle(ctx, 34, FLOOR - 103, 6);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, FLOOR - 49, 37);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, FLOOR - 49, 28, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? '#1c2a52' : '#8ed8f8';
  ctx.fillRect(-30, FLOOR - 80, 60, 64);
  for (const [i, color] of [p.accent, p.bright, '#7b4fa3'].entries()) {
    const a = now * 5 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = night(color, dark);
    oval(ctx, Math.cos(a) * 14, FLOOR - 49 + Math.sin(a) * 14, 15, 8, a + 1);
  }
  ctx.restore();
};

/** Two leaves hinged like a clam, pink inside, with stubby lashes that lock together as they shut. */
function drawTrap(ctx: Ctx, trap: Trap, p: Palette, dark: boolean, now: number): void {
  const { side, x, y, scale, out, shut, ready } = trap;
  ctx.save();
  ctx.translate(x, y);
  // As if it faced left.
  ctx.scale(-side * scale, scale);
  ctx.translate(32, 0);
  ctx.lineCap = 'round';
  ctx.rotate(0.28 + out * 0.4 + ready * 0.12 + Math.sin(now * 40) * 0.02 * ready);
  const gape = 0.07 + (0.42 + Math.sin(now * 2.2 + side) * 0.04) * (1 - shut) + ready * 0.14;
  const leaf = () => {
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.bezierCurveTo(-4, -32, -62, -40, -76, 0);
    ctx.closePath();
  };
  const each = (draw: (half: number) => void) => {
    for (const half of [1, -1]) {
      ctx.save();
      ctx.scale(1, half);
      ctx.rotate(gape);
      draw(half);
      ctx.restore();
    }
  };
  each(() => {
    // Rounded at the tips.
    ctx.lineJoin = 'round';
    leaf();
    for (const [color, w] of [[p.solid, 13], [night('#7cc95a', dark), 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.fillStyle = night('#7cc95a', dark);
    ctx.fill();
    // Its pink lining, showing along the edge.
    ctx.fillStyle = night('#ff8fa3', dark);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(-38, -20 + shut * 15, -72, 0);
    ctx.fill();
    // Freckles.
    ctx.fillStyle = night('#58a63f', dark);
    circle(ctx, -25, -18, 3);
    circle(ctx, -38, -22, 2.2);
    circle(ctx, -51, -19, 2.7);
  });
  each((half) => {
    for (let i = 0; i < 6; i++) {
      const at = -15 - i * 10.5 - (half > 0 ? 0 : 5.2);
      // They tuck in as it shuts.
      const long = (8 + i * 0.8) * (1 - shut * 0.6);
      for (const [color, w] of [[p.solid, 7.5], [dark ? '#aab4dd' : '#eef8c4', 4]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        curve(ctx, [at, -1], [at - 1, long * 0.6], [at - 3, long]);
      }
    }
  });
  ctx.restore();
}

const drawFlytrap: Artist = (ctx, g, { p, dark, now }) => {
  const green = night('#3f9b57', dark);
  const traps = trapPoses(g, now);
  for (const trap of traps) {
    const [from, c0, c1, to] = trap.stem;
    for (const [color, w] of [[p.solid, 9 + 8 * trap.scale], [green, 4 + 6 * trap.scale]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.bezierCurveTo(...c0, ...c1, ...to);
      ctx.stroke();
    }
    drawTrap(ctx, trap, p, dark, now);
  }
  // Leaves spilling over the pot.
  for (const [dx, up, long, tilt] of [[-30, 60, 31, 0.5], [32, 60, 31, -0.5], [2, 60, 20, 0.05]] as const) {
    ctx.fillStyle = p.solid;
    oval(ctx, g.x + dx, FLOOR - up, long + 4, 13, tilt);
    ctx.fillStyle = green;
    oval(ctx, g.x + dx, FLOOR - up, long, 9, tilt);
  }
  // Pot.
  ctx.fillStyle = p.solid;
  polygon(ctx, [[g.x - 38, FLOOR - 50], [g.x + 38, FLOOR - 50], [g.x + 28, FLOOR], [g.x - 28, FLOOR]]);
  ctx.fillStyle = p.accent;
  polygon(ctx, [[g.x - 29, FLOOR - 37], [g.x + 29, FLOOR - 37], [g.x + 22, FLOOR - 6], [g.x - 22, FLOOR - 6]]);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 42, FLOOR - 54, 84, 13, 5);
  ctx.fill();
};

const drawSprinkler: Artist = (ctx, g, { p, dark, now }) => {
  const aim = sprinklerAim(g, now);
  const nozzle = FLOOR - 26;
  ctx.save();
  ctx.translate(g.x, nozzle);
  ctx.rotate(aim);
  // Water, falling away at its far end.
  if (!dark) softSpray(ctx, 0, 0, [14, 26 + SPRAY * 0.2, SPRAY + 13], 0.4);
  ctx.strokeStyle = dark ? '#6f8fdc' : '#4c9be8';
  ctx.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const u = (now * 1.9 + i * 0.219) % 1;
    const lane = Math.sin(i * 7.3);
    ctx.globalAlpha = Math.min(1, 3 * (1 - u)) * 0.85;
    const at = (d: number): Point => [lane * (6 + d * 0.17), -d];
    line(ctx, [at(u * SPRAY), at(u * SPRAY + 13)]);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.accent;
  box(ctx, -8, -8, 16, 22, 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 26, FLOOR - 12, 52, 12, [6, 6, 0, 0]);
  ctx.fill();
  circle(ctx, g.x, FLOOR - 16, 11);
  // Its hose trails off along the floor.
  ctx.strokeStyle = night('#3f9b57', dark);
  ctx.lineWidth = 7;
  curve(ctx, [g.x + 24, FLOOR - 5], [g.x + 60, FLOOR - 26], [g.x + 104, FLOOR - 4]);
};

const drawBeehive: Artist = (ctx, g, { p, dark, now }) => {
  const swing = Math.sin(now * 1.4) * 0.025;
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(swing);
  ctx.translate(-g.x, -CEILING);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[g.x, CEILING], [g.x, g.y - 44]]);
  const honey = night('#f2a93b', dark);
  const layers = [[-37, 22], [-20, 33], [-1, 38], [18, 34], [35, 23]] as const;
  ctx.fillStyle = p.solid;
  for (const [dy, half] of layers) {
    box(ctx, g.x - half - 4, g.y + dy - 14, half * 2 + 8, 28, 14);
    ctx.fill();
  }
  for (const [i, [dy, half]] of layers.entries()) {
    ctx.fillStyle = i % 2 ? night('#ffc857', dark) : honey;
    box(ctx, g.x - half, g.y + dy - 9.5, half * 2, 19, 9.5);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  circle(ctx, g.x - 6, g.y + 12, 10);
  ctx.restore();
  for (const [i, bee] of beePoses(g, now).entries()) {
    ctx.save();
    ctx.translate(bee.x, bee.y);
    // Not for eating, so it doesn't glow like the ones that are.
    ctx.scale(bee.dir < 0 ? 1 : -1, 1);
    ctx.fillStyle = whiteIn(dark);
    ctx.globalAlpha = 0.85;
    const flap = Math.sin(now * 60 + i) * 0.4;
    oval(ctx, 2, -11, 6, 10, 0.3 + flap);
    oval(ctx, 9, -9, 5, 9, 0.9 + flap);
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    polygon(ctx, [[12, -4], [21, 0], [12, 4]]);
    oval(ctx, 0, 0, 15, 11);
    ctx.fillStyle = moonlit('#ffc300', dark);
    oval(ctx, 0, 0, 12.5, 8.5);
    ctx.fillStyle = INK;
    ctx.fillRect(-1, -8, 4, 16);
    ctx.fillRect(6, -6, 3.5, 12);
    circle(ctx, -7, -2, 2.4);
    // Cross eyebrow.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    line(ctx, [[-12, -5], [-5, -6]]);
    ctx.restore();
  }
};

const drawGnome: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { x } = g;
  const skin = skinIn('#f6c9a4', dark);
  const white = whiteIn(dark);
  if (g.look === 0) {
    // Fishing for flies.
    const bob = Math.sin(now * 1.8) * 4;
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 3;
    line(ctx, [[x - 92, FLOOR - 178 + bob], [x - 92, FLOOR - 120 + bob]]);
    ctx.lineWidth = 6;
    curve(ctx, [x - 24, FLOOR - 66], [x - 56, FLOOR - 160], [x - 92, FLOOR - 178 + bob]);
  }
  ctx.fillStyle = p.solid;
  box(ctx, x - 33, FLOOR - 84, 66, 84, [26, 26, 8, 8]);
  ctx.fill();
  ctx.fillStyle = night(['#3a6ea5', '#2a9d8f', '#7b4fa3', '#ef476f', '#3a6ea5'][g.look % 5]!, dark);
  box(ctx, x - 28, FLOOR - 78, 56, 68, [22, 22, 4, 4]);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 28, FLOOR - 32, 56, 8);
  ctx.fillStyle = night('#ffc300', dark);
  box(ctx, x - 7, FLOOR - 35, 14, 14, 2);
  ctx.fill();
  // Face, beard, nose and hat.
  ctx.fillStyle = skin;
  circle(ctx, x, FLOOR - 84, 23);
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.moveTo(x - 25, FLOOR - 84);
  ctx.quadraticCurveTo(x - 24, FLOOR - 50, x, FLOOR - 36);
  ctx.quadraticCurveTo(x + 24, FLOOR - 50, x + 25, FLOOR - 84);
  ctx.quadraticCurveTo(x, FLOOR - 70, x - 25, FLOOR - 84);
  ctx.fill();
  ctx.fillStyle = INK;
  const glance = Math.sign(plane.x - x) * 1.5;
  for (const side of [-1, 1]) circle(ctx, x + side * 9 + glance, FLOOR - 88, 3);
  ctx.fillStyle = night('#f4977a', dark);
  oval(ctx, x, FLOOR - 78, 8, 7);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[x - 31, FLOOR - 91], [x + 7, FLOOR - 160], [x + 31, FLOOR - 91]]);
  ctx.fillStyle = night('#e63946', dark);
  polygon(ctx, [[x - 24, FLOOR - 95], [x + 6, FLOOR - 149], [x + 24, FLOOR - 95]]);
};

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
  const [gx, gy] = [Math.sign(plane.x - x) * 4, Math.max(-4, Math.min(4, (plane.y - y) * 0.04))];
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

const drawFish: Artist = (ctx, g, { p, dark, now }) => {
  const pose = fishPose(g, now);
  const orange = night('#ff8c1a', dark);
  const goldfish = (fx: number, fy: number, angle: number, facing: number) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(facing, 1);
    ctx.rotate(angle);
    const flick = Math.sin(now * 18) * 6;
    const tail: Point[] = [[-10, 0], [-28, -12 + flick], [-22, 0], [-28, 12 + flick]];
    // The border goes all the way round the tail, however it bends.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    outline(ctx, tail);
    for (const [color, grow] of [[p.solid, 3], [orange, 0]] as const) {
      ctx.fillStyle = color;
      polygon(ctx, tail);
      oval(ctx, 0, 0, 18 + grow, 12 + grow);
    }
    ctx.fillStyle = night('#ffb54d', dark);
    oval(ctx, -2, 5, 9, 4);
    ctx.fillStyle = '#ffffff';
    circle(ctx, 9, -3, 5);
    ctx.fillStyle = INK;
    circle(ctx, 10.5, -3, 2.6);
    ctx.restore();
  };
  const cy = g.y - BOWL.radius + 4;
  const leaping = pose.f > 0 && pose.f < 1;
  const facing = -pose.from;
  for (const side of [-1, 1]) {
    const x = g.x + side * BOWL.apart;
    ctx.fillStyle = p.solid;
    ctx.fillRect(x - 36, g.y + 8, 72, FLOOR - g.y - 8);
    ctx.fillStyle = p.accent;
    box(ctx, x - 27, g.y + 26, 54, FLOOR - g.y - 38, 5);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, x - 54, g.y, 108, 16, 6);
    ctx.fill();
    // Water, then whoever's home, then the glass.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = whiteIn(dark);
    ctx.globalAlpha = dark ? 0.1 : 0.5;
    ctx.fillRect(x - 50, cy - 50, 100, 100);
    ctx.globalAlpha = 1;
    ctx.fillStyle = dark ? '#24407a' : '#5bc0eb';
    const splash = side === pose.from && pose.swim > 0 ? Math.exp(-pose.swim * 5) * 8 : 0;
    ctx.beginPath();
    ctx.moveTo(x - 50, cy + 50);
    for (let i = 0; i <= 10; i++) ctx.lineTo(x - 50 + i * 10, cy - 15 + Math.sin(i * 1.2 + now * 4) * (2 + splash));
    ctx.lineTo(x + 50, cy + 50);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(x - 50, cy + 29, 100, 14);
    if (!leaping && side === pose.from) {
      // It circles down, then lines up its run.
      const dip = Math.sin(pose.swim * Math.PI);
      goldfish(x - facing * 4 + Math.sin(pose.swim * Math.PI * 2) * 12, cy + 2 + dip * 12, pose.swim > 0.75 ? -0.6 : 0.1, facing);
    }
    ctx.restore();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 2, -1.0, Math.PI + 1.0);
    ctx.stroke();
    ctx.lineWidth = 7;
    line(ctx, [[x - 25, cy - 36], [x + 25, cy - 36]]);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = dark ? 0.25 : 0.8;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 13, Math.PI * 1.02, Math.PI * 1.25);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (leaping) {
    goldfish(pose.x, pose.y, pose.angle, facing);
    ctx.fillStyle = dark ? '#6f8fdc' : '#4c9be8';
    ctx.strokeStyle = p.solid;
    for (const i of [1, 2, 3]) {
      const f = pose.f - i * 0.045;
      if (f > 0) circle(ctx, g.x + facing * BOWL.apart * (2 * f - 1), g.y - 40 - g.size * 4 * f * (1 - f) + i * 7, 5.5 - i);
    }
  }
};

const drawChef: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { x, y, f, flick } = pancakePose(g, now);
  const panY = FLOOR - 138 - flick * 13 + (f > 0.96 ? 3 : 0);
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x + 40, g.y + 26], 14);
  // The pan, and a pancake that isn't always in it.
  ctx.save();
  ctx.translate(x, panY);
  ctx.rotate(flick * 0.16);
  ctx.fillStyle = p.solid;
  box(ctx, -38, -4, 76, 17, [3, 3, 14, 14]);
  ctx.fill();
  box(ctx, 34, -3, 42, 9, 4);
  ctx.fill();
  ctx.restore();
  limb(ctx, g, light, [g.x - 27, g.y - 47], [x + 72, panY + 2 + flick * 10], -8);
  const cakeY = f > 0 && f < 1 ? y : panY - 6;
  ctx.save();
  ctx.translate(x, cakeY);
  ctx.rotate(f * Math.PI * 4);
  ctx.fillStyle = moonlit('#8a4b20', dark);
  box(ctx, -25, -9, 50, 18, 9);
  ctx.fill();
  ctx.fillStyle = moonlit('#f0b768', dark);
  box(ctx, -21, -5.5, 42, 9, 5);
  ctx.fill();
  ctx.restore();
};

const drawHoops: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const ball = hoopsPose(g, now);
  const hoop = g.x - HOOP;
  const rim = rimY();
  // Pole and backboard, behind the ball.
  ctx.fillStyle = p.solid;
  ctx.fillRect(hoop - 52, rim - 22, 12, FLOOR - rim + 22);
  box(ctx, hoop - 82, FLOOR - 14, 70, 14, [8, 8, 0, 0]);
  ctx.fill();
  box(ctx, hoop - 40, rim - 62, 12, 68, 3);
  ctx.fill();
  const spin = ball.f > 0 ? -ball.f * 7 : 0;
  body(ctx, g, light);
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.globalAlpha = ball.there;
  ctx.rotate(spin);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 20);
  ctx.fillStyle = moonlit('#f4803a', dark);
  circle(ctx, 0, 0, 16.5);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 2.5;
  line(ctx, [[-16, 0], [16, 0]]);
  line(ctx, [[0, -16], [0, 16]]);
  ctx.restore();
  // The net, in front of it.
  const swish = ball.f > 0.97 ? Math.sin((ball.f - 0.97) * 30) * 5 * Math.max(0, 1.4 - ball.f) : 0;
  ctx.strokeStyle = whiteIn(dark);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const x = -24 + i * 16;
    line(ctx, [[hoop + x, rim], [hoop + x * 0.6 + 8 + swish, rim + 22], [hoop + x * 0.6 - 2 + swish, rim + 42]]);
    line(ctx, [[hoop + x, rim], [hoop + x * 0.6 - 8 + swish, rim + 22], [hoop + x * 0.6 + 2 + swish, rim + 42]]);
  }
  ctx.fillStyle = night('#e63946', dark);
  box(ctx, hoop - 32, rim - 4, 66, 8, 4);
  ctx.fill();
  // Both hands follow the ball until it's gone, then stay up to watch.
  const hand: Point = ball.f > 0 ? [g.x - 48, g.y - 116] : [ball.x + 8, Math.min(ball.y, g.y + 32) - 6];
  limb(ctx, g, light, [g.x - 27, g.y - 47], hand, -14);
  limb(ctx, g, light, [g.x + 27, g.y - 47], ball.f > 0 ? [g.x - 14, g.y - 128] : [g.x + 40, g.y + 40], ball.f > 0 ? -18 : 12);
};

const drawCattree: Artist = (ctx, g, light) => {
  const { p, dark, plane, now } = light;
  const { out, wiggle, x, y, holeY } = treePose(g);
  const side = g.side ?? 1;
  const top = holeY - TREE.box / 2;
  const rope = night('#e0b98a', dark);
  // The post, wound with rope.
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x - 18, top + TREE.box - 6, 36, FLOOR - top - TREE.box);
  ctx.fillStyle = rope;
  ctx.fillRect(g.x - 13, top + TREE.box, 26, FLOOR - top - TREE.box - 14);
  ctx.fillStyle = night('#b98a5a', dark);
  for (let ry = top + TREE.box + 8; ry < FLOOR - 24; ry += 11) ctx.fillRect(g.x - 13, ry, 26, 3);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 62, FLOOR - 20, 124, 20, [9, 9, 3, 3]);
  ctx.fill();
  // A toy to bat about, when there are no planes.
  const swing = Math.sin(now * 2.2 + g.phase * 6) * 7;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  line(ctx, [[g.x - 42, top + TREE.box - 4], [g.x - 42 + swing, top + TREE.box + 34]]);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x - 42 + swing, top + TREE.box + 40, 10);
  ctx.fillStyle = night(p.bright, dark);
  circle(ctx, g.x - 42 + swing, top + TREE.box + 40, 7);

  // The box shivers as the cat gets ready.
  ctx.save();
  ctx.translate(Math.sin(now * 55) * 2.5 * wiggle, 0);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - TREE.half, top, TREE.half * 2, TREE.box, 18);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, g.x - TREE.half + 6, top + 6, TREE.half * 2 - 12, TREE.box - 12, 13);
  ctx.fill();
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, holeY, 35);
  ctx.fillStyle = '#0b0d1c';
  circle(ctx, g.x, holeY, 31);
  if (g.t < 0) {
    // Just two eyes in the dark, following you.
    const look = Math.atan2(plane.y - holeY, plane.x - g.x);
    const shut = (now + g.phase * 9) % 3.7 < 0.13;
    for (const eye of [-1, 1]) {
      ctx.fillStyle = '#ffe066';
      if (shut) ctx.fillRect(g.x + eye * 11 - 7, holeY - 1, 14, 3);
      else {
        circle(ctx, g.x + eye * 11, holeY, 7.5);
        ctx.fillStyle = INK;
        oval(ctx, g.x + eye * 11 + Math.cos(look) * 3, holeY + Math.sin(look) * 3, 2.6, 6);
      }
    }
  } else {
    if (out > 0) {
      const from: Point = [g.x + 17 * side, holeY + 12];
      ctx.lineCap = 'round';
      for (const [color, w] of [[whiteIn(dark), 27], [p.cat, 21]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        line(ctx, [from, [x, y]]);
      }
      // Claws.
      const aim = Math.atan2(y - from[1], x - from[0]);
      ctx.fillStyle = '#ffffff';
      for (const turn of [-0.55, 0, 0.55]) {
        const [cx, cy] = [Math.cos(aim + turn), Math.sin(aim + turn)];
        polygon(ctx, [[x + cx * 9 - cy * 3.5, y + cy * 9 + cx * 3.5], [x + cx * 20, y + cy * 20], [x + cx * 9 + cy * 3.5, y + cy * 9 - cx * 3.5]]);
      }
    }
    // Out it comes, looking whichever way you are.
    ctx.save();
    ctx.translate(g.x - 5 * side, holeY + 1);
    ctx.scale(-side, 1);
    drawCatHead(ctx, p, [-0.8, (plane.y - holeY) / 160]);
    ctx.restore();
  }
  ctx.restore();
};

const drawPool: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { x, y, f, draw } = poolPose(g, now);
  const [a, b] = [g.x - POOL.from, g.x - POOL.to];
  const top = FLOOR - POOL.height;
  // Bent on getting this one right, until it goes wrong.
  const headY = g.y - 95;
  const face: Face = {
    gaze: Math.atan2(y - headY, x - g.x),
    mouth: f === 0 ? 'focus' : f < 0.75 ? 'gasp' : 'frown',
  };
  drawPersonBody(ctx, figure({ x: g.x, y: g.y, look: g.look, startledAt: f > 0 && f < 1 ? now - f * GASP_SECONDS : -1 }), dark, light.plane, now, 7, face);

  // The cabinet reaches the floor, on stubby feet.
  ctx.fillStyle = p.solid;
  box(ctx, a, top, b - a, 34, 9);
  ctx.fill();
  ctx.fillRect(a + 14, top + 28, b - a - 28, POOL.height - 40);
  for (const foot of [a + 14, b - 48]) ctx.fillRect(foot, FLOOR - 16, 34, 16);
  ctx.fillRect(a + 48, FLOOR - 14, b - a - 96, 6);
  ctx.fillStyle = p.accent;
  box(ctx, a + 24, top + 42, b - a - 48, 42, 5);
  ctx.fill();
  // Felt along the top, with a pocket at each end and one in the middle.
  ctx.fillStyle = night('#2fa866', dark);
  box(ctx, a + 6, top + 4, b - a - 12, 10, 4);
  ctx.fill();
  ctx.fillStyle = INK;
  for (const px of [a + 20, (a + b) / 2, b - 20]) {
    box(ctx, px - 9, top + 4, 18, 13, 5);
    ctx.fill();
  }
  // What they were aiming for.
  const colors = ['#ffc300', '#e63946', '#3a86ff'];
  colors.forEach((color, i) => {
    ctx.fillStyle = INK;
    circle(ctx, a + 52 + i * 21, top - 8, 11);
    ctx.fillStyle = night(color, dark);
    circle(ctx, a + 52 + i * 21, top - 8, 8.5);
    ctx.fillStyle = whiteIn(dark);
    circle(ctx, a + 50 + i * 21, top - 10, 3);
  });

  // The cue slides through one hand, pushed by the other.
  const tip: Point = [g.x - POOL.spot + 15 + draw, top - 10 - (f > 0 ? Math.min(1, f * 6) * 16 : 0)];
  const butt: Point = [g.x + 78 + draw, g.y + 6];
  const along = (u: number): Point => [tip[0] + (butt[0] - tip[0]) * u, tip[1] + (butt[1] - tip[1]) * u];
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 10], [night('#d9a066', dark), 5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [tip, butt]);
  }
  ctx.strokeStyle = night('#7a3e1d', dark);
  ctx.lineWidth = 5;
  line(ctx, [along(0.72), butt]);
  ctx.strokeStyle = whiteIn(dark);
  line(ctx, [tip, along(0.03)]);
  const front = along((g.x - 74 - tip[0]) / (butt[0] - tip[0]));
  limb(ctx, g, light, [g.x - 27, g.y - 47], front, -10);
  limb(ctx, g, light, [g.x + 27, g.y - 47], along(0.86), 16);

  // The cue ball.
  ctx.save();
  ctx.globalAlpha = clamp01((1.3 - f) / 0.1);
  ctx.fillStyle = INK;
  circle(ctx, x, y, POOL.ball + 1.5);
  ctx.fillStyle = whiteIn(dark);
  circle(ctx, x, y, POOL.ball - 1.5);
  ctx.fillStyle = moonlit('#e63946', dark);
  circle(ctx, x + Math.cos(f * 11) * 5, y + Math.sin(f * 11) * 5, 2.4);
  ctx.restore();
};

const drawCannon: Artist = (ctx, g, { p, dark, now }) => {
  const ball = cannonBall(g, now);
  const fuse = cannonFuse(g, now);
  const kick = ball ? Math.max(0, 1 - ball.f * 5) : 0;
  const aim = cannonAim(g);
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

const drawSkipper: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { hop, front } = skipPose(g, now);
  const [left, c0, c1, right] = skipRope(g, now);
  const swing = () => {
    for (const [color, w] of [[p.solid, 9], [p.accent, 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...left);
      ctx.bezierCurveTo(...c0, ...c1, ...right);
      ctx.stroke();
    }
  };
  if (!front) swing();
  body(ctx, g, light, hop);
  // A sweatband, for the serious skipper.
  ctx.fillStyle = night(p.bright, dark);
  box(ctx, g.x - 33, g.y - hop - 118, 66, 9, 4);
  ctx.fill();
  limb(ctx, g, light, [g.x - 27, g.y - 47 - hop], left, -18);
  limb(ctx, g, light, [g.x + 27, g.y - 47 - hop], right, 18);
  if (front) swing();
};

const drawSheep: Artist = (ctx, g, { p, dark, now, plane }) => {
  const look = features(g.look);
  // Fast asleep, with their head on the pillow.
  const breath = Math.sin(now * 1.6) * 2;
  // A crash opens one sleepy eye.
  const peek = crashFace(plane, g.x + 148, FLOOR - 70, g.look);
  const shut = peek ? [11] : [-12, 11];
  ctx.save();
  ctx.translate(g.x + 148, FLOOR - 70 - breath * 0.3);
  ctx.rotate(0.18);
  ctx.scale(0.78, 0.78);
  drawHead(ctx, 0, skinIn(look.skin, dark), hairIn(look.hair, dark), look.style === 1, { gaze: (peek?.gaze ?? 0) - 0.18, mouth: 'smile' });
  // Closed eyes over the open ones.
  ctx.fillStyle = skinIn(look.skin, dark);
  for (const ex of shut) circle(ctx, ex, 2, 8.6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  for (const ex of shut) {
    ctx.beginPath();
    ctx.arc(ex, 1, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
  // Tucked in.
  ctx.fillStyle = p.accent;
  box(ctx, g.x + 64, FLOOR - 92 - breath, 62, 64 + breath, [20, 26, 6, 6]);
  ctx.fill();
  ctx.fillStyle = whiteIn(dark);
  ctx.font = `800 22px ${FONT}`;
  ctx.textAlign = 'center';
  for (const i of [0, 1, 2]) {
    const u = (now * 0.32 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
    ctx.fillText('z', g.x + 176 + u * 34 + Math.sin(u * 8) * 5, FLOOR - 104 - u * 62);
  }
  for (const s of sheepPoses(g, now)) {
    if (s.there <= 0) continue;
    ctx.save();
    ctx.globalAlpha = s.there;
    ctx.translate(s.x, s.y);
    // They're heading left.
    ctx.scale(-1, 1);
    ctx.rotate(-s.angle);
    const kick = s.angle * 16;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    for (const [lx, dir] of [[-17, -1], [-9, -1], [11, 1], [19, 1]] as const) line(ctx, [[lx, 14], [lx + dir * 7 + kick, 30]]);
    for (const [color, grow] of [[INK, 3], [whiteIn(dark), 0]] as const) {
      // All in one go, or its lumps would show through each other as it fades.
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [cx, cy, r] of [[-20, 0, 13], [-9, -11, 14], [9, -11, 14], [19, 0, 13], [8, 9, 13], [-9, 9, 13], [0, 0, 16]] as const) {
        ctx.moveTo(cx + r + grow, cy);
        ctx.arc(cx, cy, r + grow, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.fillStyle = INK;
    oval(ctx, 32, -7, 11, 9, 0.35);
    oval(ctx, 24, -14, 7, 4, -0.5);
    ctx.fillStyle = '#ffffff';
    circle(ctx, 33, -9, 3.6);
    ctx.fillStyle = INK;
    circle(ctx, 34, -9, 1.8);
    ctx.restore();
  }
};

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
  const { fur, cream, ear } = DOG;
  const wag = Math.sin(now * 15) * 0.35;
  ctx.lineCap = 'round';
  const limbs = () => {
    for (const x of [-22, -10, 26, 38]) line(ctx, [[x, -28], [x - 1, -5 + power * 7]]);
    line(ctx, [[40, -44], [58 + wag * 6, -66 + wag * 14]]);
  };
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 18;
  limbs();
  ctx.fillStyle = p.solid;
  box(ctx, -38, -62, 84, 46, 23);
  ctx.fill();
  ctx.strokeStyle = fur;
  ctx.lineWidth = 10;
  limbs();
  ctx.fillStyle = fur;
  box(ctx, -34, -58, 76, 38, 19);
  ctx.fill();
  ctx.fillStyle = cream;
  circle(ctx, 14, -44, 11);
  ctx.translate(-34, -66);
  // The collar stays on the neck, however far back the head goes.
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 7;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0.4, 1.5);
  ctx.stroke();
  // Its head tips back to bark, and its jaw drops.
  ctx.rotate(power * 0.3);
  const jaw = (draw: () => void) => {
    ctx.save();
    ctx.translate(-6, 9);
    ctx.rotate(-power * 0.6);
    draw();
    ctx.restore();
  };
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 27);
  box(ctx, -44, -7, 40, 21, 10);
  ctx.fill();
  jaw(() => {
    box(ctx, -32, -4, 34, 15, 7);
    ctx.fill();
    // The inside of its mouth, back where the jaws meet.
    polygon(ctx, [[0, -6], [-24, -power * 14], [-24, 2], [0, 4]]);
    ctx.fillStyle = '#e4577a';
    if (power > 0.15) polygon(ctx, [[-4, -3], [-23, 1 - power * 7], [-23, 1], [-4, 2]]);
  });
  ctx.fillStyle = fur;
  circle(ctx, 0, 0, 23);
  ctx.fillStyle = cream;
  jaw(() => {
    box(ctx, -28, 0, 26, 7, 3.5);
    ctx.fill();
  });
  box(ctx, -40, -3, 34, 13, 6);
  ctx.fill();
  ctx.fillStyle = INK;
  circle(ctx, -39, -2, 5.5);
  ctx.fillStyle = '#ffffff';
  circle(ctx, -8, -8, 7);
  ctx.fillStyle = INK;
  circle(ctx, -10, -8, 3.8);
  // A floppy ear.
  ctx.fillStyle = ear;
  oval(ctx, 14, -2 - power * 4, 9, 19, -0.25 - power * 0.5);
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

const ARTISTS: Record<Gadget['kind'], Artist> = {
  ...GARDEN,
  ...OVERHEAD,
  ...GARAGE_ART,
  ...WORKSHOP_ART,
  ...SURPRISES,
  dog: drawDog,
  umbrella: drawUmbrella,
  train: drawTrain,
  jackbox: drawJackbox,
  balloon: drawBalloon,
  mobile: drawMobile,
  paperplanes: drawFanPlanes,
  block: drawBlock,
  tuba: drawTuba,
  trombone: drawTrombone,
  metronome: drawMetronome,
  disco: drawDisco,
  washing: drawWashing,
  washer: drawWasher,
  bubble: drawBubble,
  flytrap: drawFlytrap,
  sprinkler: drawSprinkler,
  beehive: drawBeehive,
  gnome: drawGnome,
  ghost: drawGhost,
  bat: drawBat,
  spider: drawSpider,
  yoyo: drawYoyo,
  airer: drawAirer,
  knight: drawKnight,
  fish: drawFish,
  chef: drawChef,
  drone: drawDrone,
  skipper: drawSkipper,
  sheep: drawSheep,
  hoops: drawHoops,
  cannon: drawCannon,
  pool: drawPool,
  cattree: drawCattree,
};
