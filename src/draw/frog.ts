import type { Plane } from '../flight/plane.ts';
import { recoveryPose } from '../flight/recovery.ts';
import { clamp } from '../maths.ts';
import { FLOOR } from '../world/space.ts';
import { drawBug } from './animals.ts';
import { blend, INK, type Palette } from './palettes.ts';
import { CHEER_SECONDS, type CrashPose, type Scene } from './scene.ts';
import { circle, type Ctx, line, outline, type Point, polygon } from './shapes.ts';

/** The frog and its paper plane, flying or crumpled. */

const TONGUE_SECONDS = 0.24;

/** How far the plane's drawn tipped, with any shaking. */
const tipOf = (plane: Plane, time: number): number =>
  -plane.angle + (plane.stalled ? Math.sin(time * 40) * 0.07 : 0) + Math.sin(time * 55) * 0.09 * plane.rattled;

/** The frog leans the way the plane's going. */
const leanOf = (plane: Plane): number => clamp(plane.angle * 1.8, -1, 1);

/** The middle of its head, and of its mouth when that's open, from where it sits. */
const headOf = (lean: number): Point => [7 + lean * 4, -23 + Math.abs(lean) * 2];
const mouthIn = ([x, y]: Point): Point => [x + 6, y + 3];

/** The middle of its mouth as drawn. What's in reach is measured from `mouthOf` instead, which keeps still as it leans. */
function drawnMouth(plane: Plane, time: number): { x: number; y: number } {
  const [x, y] = mouthIn(headOf(leanOf(plane)));
  const tip = tipOf(plane, time);
  return { x: plane.x + x * Math.cos(tip) - y * Math.sin(tip), y: plane.y + x * Math.sin(tip) + y * Math.cos(tip) };
}

/** Snaps out to where the bug was, then brings it back. */
export function drawTongue(ctx: Ctx, scene: Scene, p: Palette, dark: boolean): void {
  const caught = scene.popups.filter((p) => p.kind !== null).at(-1);
  if (!caught?.kind) return;
  const u = (scene.time - caught.t) / TONGUE_SECONDS;
  if (u >= 1) return;
  const mouth = drawnMouth(scene.run.plane, scene.time);
  const out = u < 0.35 ? u / 0.35 : (1 - u) / 0.65;
  const tip = { x: mouth.x + (caught.x - mouth.x) * out, y: mouth.y + (caught.y - mouth.y) * out };
  drawBug(ctx, caught.kind, u < 0.35 ? caught : tip, p, dark, scene.time);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ff5d8f';
  ctx.fillStyle = '#ff5d8f';
  ctx.lineWidth = 6;
  line(ctx, [[mouth.x, mouth.y], [tip.x, tip.y]]);
  circle(ctx, tip.x, tip.y, 7);
  ctx.restore();
}

export const FROG = '#58b368';
export const FROG_DARK = '#1f5c36';

/** The leg on the far side. */
const FROG_FAR = blend(FROG, FROG_DARK, 0.35);

const FROG_BELLY = '#c5e8a0';

interface FrogMood {
  /** -1 leaning back to 1 leaning forward. */
  lean: number;
  scared: boolean;
  /** Heavy eyelids and a frown, after a crash. */
  sad?: boolean;
  /** Eyebrows right down, when nothing's going to be forgiven. */
  cross?: boolean;
  blissful: boolean;
  /** 1 just after eating, fading to 0. */
  full: number;
  open: boolean;
  /** One arm in the air. */
  cheering?: boolean;
  time: number;
}

/** The frog, sitting with its feet at the origin and facing right. */
export function drawFrog(ctx: Ctx, mood: FrogMood): void {
  const { lean, full, time } = mood;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The whole frog is drawn twice: first slightly larger, as its outline.
  const [headX, headY] = headOf(lean);
  const eye = mood.scared ? 8 : 6.5;
  const shapes = (grow: number) => {
    const oval = (x: number, y: number, rx: number, ry: number, tilt = 0) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx + grow, ry + grow, tilt, 0, Math.PI * 2);
      ctx.fill();
    };
    oval(-3, -10, 13, 11, -0.35);
    oval(-9, -4, 10, 6, 0.2);
    oval(headX, headY, 14 + full * 3, 10 + full * 1.5);
    circle(ctx, headX - 5, headY - 9, eye + 1 + grow);
    circle(ctx, headX + 7, headY - 9, eye + 1 + grow);
  };
  ctx.fillStyle = FROG_DARK;
  shapes(2.5);
  ctx.fillStyle = FROG;
  shapes(0);
  ctx.fillStyle = FROG_BELLY;
  ctx.beginPath();
  ctx.ellipse(3, -8, 6, 8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Arm holding on to the paper.
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = 7;
  const hand: Point = mood.cheering ? [-15 + Math.sin(time * 20) * 5, -33] : [10, -1];
  const shoulder: Point = mood.cheering ? [-6, -13] : [1, -11];
  line(ctx, [shoulder, hand]);
  ctx.strokeStyle = FROG;
  ctx.lineWidth = 4;
  line(ctx, [shoulder, hand]);

  const blink = !mood.scared && time % 3.4 < 0.12;
  for (const x of [headX - 5, headX + 7]) {
    const y = headY - 10;
    if (mood.blissful && !mood.scared) {
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y + 2, 4.5, Math.PI, 0);
      ctx.stroke();
      continue;
    }
    if (blink) {
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.2;
      line(ctx, [[x - 4, y], [x + 4, y]]);
      continue;
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, eye - 1);
    ctx.fillStyle = INK;
    circle(ctx, x + 1.6, y - lean + (mood.sad ? 2 : 0), mood.scared ? 2 : 3);
    if (mood.cross && !mood.scared && !mood.sad) {
      // Lids slope down towards the middle.
      const [from, to] = x < headX ? [0.9, 0.05] : [0.05, 0.9];
      ctx.beginPath();
      ctx.arc(x, y, eye - 0.5, Math.PI + from, Math.PI * 2 - to);
      ctx.closePath();
      ctx.fillStyle = FROG;
      ctx.fill();
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    if (mood.sad) {
      // Lids slope down towards the outside.
      const outer = x < headX ? -8 : 8;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, eye, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = FROG;
      polygon(ctx, [[x - outer, y - 12], [x + outer, y - 12], [x + outer, y + 1.5], [x - outer, y - 4]]);
      ctx.strokeStyle = FROG_DARK;
      ctx.lineWidth = 2;
      line(ctx, [[x + outer, y + 1.5], [x - outer, y - 4]]);
      ctx.restore();
    }
  }
  ctx.fillStyle = '#ff9aa8';
  if (full > 0) circle(ctx, headX + 1, headY + 3, 4 * full);
  ctx.strokeStyle = FROG_DARK;
  ctx.fillStyle = '#7a2331';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (mood.scared || mood.open) {
    ctx.ellipse(...mouthIn([headX, headY]), 4, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood.sad || (mood.cross && !mood.blissful && full === 0)) {
    ctx.moveTo(headX, headY + 6);
    ctx.quadraticCurveTo(headX + 6, headY + 1, headX + 11, headY + 5);
    ctx.stroke();
  } else {
    ctx.moveTo(headX - 4, headY + 2);
    ctx.quadraticCurveTo(headX + 5, headY + 8, headX + 12, headY);
    ctx.stroke();
  }
  ctx.restore();
}

const SEATED = { angle: 0, squash: 1 };

export function drawPlane(ctx: Ctx, scene: Scene, bob: number, rider: { angle: number; squash: number } | null = SEATED): void {
  const { time } = scene;
  const { plane } = scene.run;
  const cheering = (scene.cheer !== null && scene.cheer.since < CHEER_SECONDS) || (plane.resting > 0.25 && plane.resting < 3);
  const sinceCatch = time - (scene.popups.filter((p) => p.kind !== null).at(-1)?.t ?? -9);
  ctx.save();
  ctx.translate(plane.x, plane.y + bob);
  ctx.rotate(tipOf(plane, time));
  if (rider) {
    ctx.save();
    ctx.rotate(rider.angle);
    ctx.scale(2 - rider.squash, rider.squash);
    drawFrog(ctx, {
      lean: leanOf(plane),
      scared: plane.stalled || plane.rattled > 0.2,
      // Frogs love the rain, whatever it does to the plane.
      blissful: plane.wet > 0.25 || cheering || plane.resting > 0,
      cheering,
      cross: scene.mode.flatOut,
      full: sinceCatch > TONGUE_SECONDS ? Math.max(0, 1 - (sinceCatch - TONGUE_SECONDS) / 0.5) : 0,
      open: sinceCatch < TONGUE_SECONDS,
      time,
    });
    ctx.restore();
  }
  ctx.lineJoin = 'round';
  // A thin dark edge keeps white paper readable on every wall colour.
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  const wing: Point[] = [[31, 0], [-27, -17], [-15, 1]];
  const keel: Point[] = [[31, 0], [-15, 1], [-20, 14]];
  outline(ctx, wing);
  outline(ctx, keel);
  // Wet paper turns blue and drips.
  ctx.fillStyle = blend('#ffffff', '#86b4e6', plane.wet);
  polygon(ctx, wing);
  ctx.fillStyle = blend('#c3cee0', '#5b8cc7', plane.wet);
  polygon(ctx, keel);
  ctx.restore();
  if (plane.wet > 0.15) {
    ctx.fillStyle = '#4f9be8';
    for (let i = 0; i < 4; i++) {
      const u = (time * 1.6 + i * 0.27) % 1;
      circle(ctx, plane.x - 16 + i * 11 - u * 16, plane.y + bob + 14 + u * 44, 4 * plane.wet * (1 - u));
    }
  }
}

/** After a crash: the frog still sits in the plane, but neither looks its best. It gets over it. */
export function drawCrumple(ctx: Ctx, pose: CrashPose, time: number): void {
  const falling = pose.y < FLOOR - 20;
  const frog = recoveryPose(pose.rest);
  const { sad, beaming } = frog;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  if (frog.phase === 'aboard') {
    ctx.save();
    ctx.rotate(pose.angle);
    ctx.scale(2 - frog.squash, frog.squash);
    drawFrog(ctx, { lean: falling ? 0 : 0.35, scared: falling, sad: sad && !falling, blissful: beaming, full: 0, open: false, time });
    ctx.restore();
    drawCrumpledPlane(ctx, pose.angle);
  } else {
    drawCrumpledPlane(ctx, pose.angle);
    ctx.scale(pose.side, 1);
    ctx.translate(frog.x, frog.y);
    ctx.rotate(frog.angle);
    ctx.scale(2 - frog.squash, frog.squash);
    const jumping = frog.phase === 'jump';
    if (jumping) drawFrogLegs(ctx, frog.angle < -0.1 ? 1 : Math.max(0, 1 - (frog.angle + 0.1) * 2));
    drawFrog(ctx, { ...EAGER, blissful: beaming, open: jumping, time });
    if (!jumping) drawFrogHaunch(ctx);
  }
  ctx.restore();
}

function drawCrumpledPlane(ctx: Ctx, angle: number): void {
  ctx.save();
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#26324a';
  ctx.lineWidth = 5;
  // The usual shape with its nose concertinaed and a wing bent.
  const wing: Point[] = [[22, 3], [25, -5], [17, -3], [14, -9], [4, -5], [-14, -12], [-22, -21], [-25, -9], [-15, 1]];
  const keel: Point[] = [[22, 3], [24, 9], [15, 7], [11, 12], [2, 8], [-8, 14], [-20, 14], [-15, 1]];
  outline(ctx, wing);
  outline(ctx, keel);
  ctx.fillStyle = '#ffffff';
  polygon(ctx, wing);
  ctx.fillStyle = '#c3cee0';
  polygon(ctx, keel);
  // Creases.
  polygon(ctx, [[17, -3], [14, -9], [9, 2]]);
  polygon(ctx, [[4, -5], [-4, -8], [-3, 2]]);
  polygon(ctx, [[-14, -12], [-22, -21], [-17, -6]]);
  ctx.restore();
}

export function drawTrail(ctx: Ctx, trail: { x: number; y: number }[]): void {
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'butt';
  for (let i = 1; i < trail.length; i++) {
    const u = i / trail.length;
    ctx.globalAlpha = u * 0.7;
    ctx.lineWidth = 1 + u * 4;
    const a = trail[i - 1]!;
    const b = trail[i]!;
    line(ctx, [[a.x, a.y], [b.x, b.y]]);
  }
  ctx.restore();
}

/** What the frog looks like when it isn't flying. */
export const EAGER: FrogMood = { lean: 0.15, scared: false, blissful: false, full: 0, open: false, time: 0 };

/** Back legs in the air: tucked under at 0, stretched out behind at 1. They're hidden once it's in the plane. */
export function drawFrogLegs(ctx: Ctx, stretch: number): void {
  const toward = (from: Point, to: Point): Point => [
    from[0] + (to[0] - from[0]) * stretch,
    from[1] + (to[1] - from[1]) * stretch,
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The far leg trails a little higher than the near one.
  for (const far of [true, false]) {
    const hip: Point = [-9, far ? -9 : -4];
    const knee = toward([0, -1], far ? [-24, -7] : [-20, 4]);
    const heel = toward([-12, 2], far ? [-37, -3] : [-33, 11]);
    const angle = (far ? 0.1 : 0.5) * stretch;
    for (const outline of [true, false]) {
      ctx.fillStyle = ctx.strokeStyle = outline ? FROG_DARK : far ? FROG_FAR : FROG;
      ctx.lineWidth = outline ? 11.5 : 6.5;
      line(ctx, [hip, knee, heel]);
      // Webbed feet, with the toes pointing back.
      ctx.save();
      ctx.translate(heel[0], heel[1]);
      ctx.rotate(-angle);
      ctx.lineWidth = outline ? 7.5 : 2.5;
      const reach = 6 + 7 * stretch;
      polygon(ctx, [[0, -1.5], [-reach, -5], [-reach - 2, 0], [-reach, 5], [0, 1.5]]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const y of [-5, 0, 5]) {
        ctx.moveTo(0, 0);
        ctx.lineTo(-reach - (y === 0 ? 2 : 0), y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Sitting on the ground: a big thigh with the knee up, and a long foot flat beneath it. */
export function drawFrogHaunch(ctx: Ctx): void {
  ctx.lineCap = 'round';
  for (const outline of [true, false]) {
    const grow = outline ? 2.5 : 0;
    ctx.fillStyle = ctx.strokeStyle = outline ? FROG_DARK : FROG;
    ctx.lineWidth = 4.5 + grow * 2;
    line(ctx, [[-13, 2], [5, 2]]);
    ctx.beginPath();
    ctx.ellipse(-9, -5.5, 10.5 + grow, 7 + grow, -0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hides the outline between the thigh and the foot.
  ctx.beginPath();
  ctx.ellipse(-11, -1, 5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
}
